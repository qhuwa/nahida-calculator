// One target, Cryo/Electro. Keep the clock in milliseconds so equal timestamps
// and an application exactly at the end of a cooldown are deterministic.
(() => {
  'use strict';
  const N = globalThis.Nahida;
  const ms = seconds => Math.round(seconds * 1000);
  const elements = ['Cryo', 'Electro'];
  const icdRules = {
    every: [0, 1], standard: [2500, 3], pair: [2500, 2],
    timer: [2500, Infinity], hunt: [1600, 2]
  };
  const icdNames = { every: '每击', standard: '2.5 秒或 3 击', pair: '2.5 秒或 2 击',
    timer: '每 2.5 秒', hunt: '1.6 秒或 2 击', second: '仅第 2 段' };
  const timingKeys = ['hitTime', 'hitInterval', 'repeatInterval', 'hitOffsets', 'hitOrder', 'gauge', 'icd', 'icdGroup'];

  // Rules describe applications, never a desired aura or reaction outcome.
  // The training log labels the elemental and Stellar parts separately.
  function auraRule(hit) {
    const id = hit.id;
    const rule = (icd, group = id, gauge = 1, gap = 0, repeat = 0) =>
      ({ icd, group, gauge, gap, repeat });
    if (!elements.includes(hit.element) || N.reactions[hit.reaction]?.type === 'special' ||
        hit.onlyReaction && N.reactions[hit.reaction]?.type === 'transform') return rule('every', id, 0);
    if (/^11492-[4-8]-/.test(id)) return rule('pair', 'queen-normal', 1, .1);
    if (id === '11495-5-0-0') return rule('standard', id, 1, .1);
    if (/^11492-[01]-|^11495-0-|^11502-[035]-|^11472-[03]-|^11482-/.test(id)) return rule('every');
    if (id === '11502-1-0-0') return rule('standard', id, 1, .12, .12);
    if (id.startsWith('11485-')) return rule('hunt', 'alyosha-burst');
    if (id === '10392-0-0-0') return rule('standard', 'paws', 1, .02, .02);
    if (id.startsWith('10395-')) return rule('standard', 'diona-burst', 1, 2, 2);
    if (id === '11475-1-0-0') return rule('second', id, 1, .15);
    if (id.startsWith('11475-')) return rule('every');
    if (hit.group === 'A' && hit.kind === 'charged') return rule('every');
    return { ...rule('standard', hit.group === 'A' ? 'normal' : id, 1, .1), estimated: true };
  }

  function timingFor(row, hit, cursor = 0) {
    const rule = auraRule(hit);
    // Legacy exported axes stored absolute dummy times only in the label.
    const stamp = /^第\d+轮 · (\d+(?:\.\d+)?)s · /.exec(row.name || '');
    const start = row.hitTime ?? (stamp ? +stamp[1] : null);
    const gap = row.hitInterval ?? rule.gap;
    const repeat = row.repeatInterval ?? (row.castTime || rule.repeat || gap * hit.hits);
    const offsets = row.hitInterval == null && row.repeatInterval == null ? row.hitOffsets : null;
    return {
      time: start ?? cursor, implicit: start == null, gap, repeat,
      offsets,
      order: row.hitOrder || 0, group: row.icdGroup || rule.group,
      gauge: row.gauge ?? rule.gauge, icd: row.icd || rule.icd,
      estimated: !!rule.estimated && row.icd == null && row.gauge !== 0
    };
  }

  function schedule(state) {
    const { combat } = state;
    const start = combat.auraStart || 0, end = start + combat.duration;
    const events = [], rows = new Map(), unsupported = new Set();
    let implicit = 0, estimated = 0, outside = 0;
    for (const [slot, id] of state.party.entries()) {
      if (!id) continue;
      const build = state.builds[id], history = {};
      if (slot && !build.damageEnabled) continue;
      let cursor = start;
      for (const [index, row] of N.editableRows(build).entries()) {
        const count = build.mode === 'axis' ? N.int(row.count, 0, 999, 1) : 1;
        if (!count) continue;
        const team = state.party.map((k, i) => k && N.member(state, k, i, row)).filter(Boolean);
        const actor = team.find(m => m.slot === slot);
        const hit = N.resolveHit(actor, row, team, history);
        if (hit.locked) continue;
        N.recordAction(history, hit, count);
        const timing = timingFor(row, hit, cursor);
        const { time, gap, repeat, gauge, order, group, icd, offsets } = timing;
        if (timing.implicit) implicit++;
        if (timing.estimated) estimated++;
        if (!elements.includes(hit.element) && hit.element !== 'Physical' && row.gauge !== 0 &&
            N.reactions[hit.reaction]?.type !== 'special') unsupported.add(hit.element);
        if (events.length + hit.hits * count > 50000) return { error: '超过 5 万段命中，请分轮计算。' };
        const info = { ...timing, events: [], covered: 0, hits: count * hit.hits };
        rows.set(row, info);
        for (let cast = 0; cast < count; cast++) {
          for (let part = 0; part < hit.hits; part++) {
            const offset = offsets?.[cast * hit.hits + part] ?? (cast * repeat + part * gap);
            const at = ms(time + offset);
            if (at < ms(start) || at > ms(end)) outside++;
            const event = { at, time: at / 1000, slot, index, id, skill: hit.id, cast, part, order,
              element: hit.element, gauge, icd, key: id + '/' + group };
            events.push(event);
            info.events.push(event);
          }
        }
        cursor = Math.max(cursor, time + (count - 1) * repeat + (row.castTime || 0), info.events.at(-1).time);
      }
    }
    if (unsupported.size) return { error: '轴中有' + [...unsupported].map(x => N.elements[x]).join('、') +
      '元素伤害，暂不支持这些元素的消耗和共存。无附着的招式可把附着量设为 0。' };
    events.sort((a, b) => a.at - b.at || a.order - b.order || a.slot - b.slot || a.index - b.index);
    return { events, rows, start, end, implicit, estimated, outside };
  }

  function applies(event, clocks) {
    if (!event.gauge || !elements.includes(event.element)) return false;
    if (event.icd === 'second') return event.part === 1;
    const [duration, hits] = icdRules[event.icd];
    if (!duration) return true;
    const prev = clocks.get(event.key);
    // A hit-count reset leaves the timer intact. A timer reset resets both.
    if (!prev || event.at - prev[0] >= duration) {
      clocks.set(event.key, [event.at, 0]);
      return true;
    }
    if (++prev[1] < hits) return false;
    prev[1] = 0;
    return true;
  }

  // The cast scheduler feeds this same clock incrementally so a reaction can
  // schedule a later coordinated attack without replaying the entire prefix.
  function auraClock({ auraInitial, auraSeed } = {}, start = 0, end = Infinity) {
    const seed = auraInitial === 'carry' ? auraSeed : null;
    const clocks = new Map((seed?.clocks || []).map(([k, t, n]) => [k, [t, n]]));
    let element = seed?.element || (elements.includes(auraInitial) ? auraInitial : '');
    let amount = seed?.amount ?? (element ? .8 : 0), rate = seed?.rate || .8 / 9.5;
    let previous = ms(start), seconds = 0, reactions = 0;
    const windows = [];
    function decay(at) {
      if (at <= previous) return;
      const elapsed = (at - previous) / 1000;
      if (element === 'Cryo') {
        const from = previous / 1000, to = Math.min(end, from + Math.min(elapsed, amount / rate));
        if (to > from) {
          seconds += to - from;
          if (Math.abs((windows.at(-1)?.[1] ?? -1) - from) < 1e-8) windows.at(-1)[1] = to;
          else windows.push([from, to]);
        }
      }
      amount = Math.max(0, amount - rate * elapsed);
      if (amount < 1e-9) { element = ''; amount = 0; }
      previous = at;
    }
    function apply(event) {
      decay(event.at);
      event.before = element;
      event.beforeU = amount;
      if (applies(event, clocks)) {
        event.applied = event.gauge;
        if (element && element !== event.element) {
          // Superconduct consumes 1:1. Excess trigger gauge does not linger.
          reactions++;
          event.reacted = true;
          amount = Math.max(0, amount - event.gauge);
          if (amount < 1e-9) { element = ''; amount = 0; }
        } else {
          const incoming = .8 * event.gauge;
          if (!element) rate = incoming / (7 + 2.5 * event.gauge);
          element = event.element;
          amount = Math.max(amount, incoming);
        }
      }
      event.after = element;
      event.afterU = amount;
    }
    function finish(until) {
      decay(ms(until ?? end));
      if (until != null) return { element, amount, rate,
        clocks: [...clocks].filter(([, [t]]) => ms(until) - t < 2500).map(([key, pair]) => [key, ...pair]) };
      return { windows, seconds, reactions };
    }
    return { apply, finish };
  }

  function simulateAura(state, until) {
    const timeline = schedule(state);
    if (timeline.error) return timeline;
    const { events, rows, start, end } = timeline;
    const clock = auraClock(state.combat, start, end);
    for (const event of events) {
      if (until != null && event.at >= ms(until)) break;
      clock.apply(event);
    }
    if (until != null) return clock.finish(until);
    for (const info of rows.values()) {
      info.covered = info.events.filter(e => e.before === 'Cryo').length;
      info.fraction = info.covered / info.hits;
    }
    return { ...timeline, ...clock.finish() };
  }

  Object.assign(N, { auraRule, timingFor, timingKeys, icdNames, auraClock, simulateAura });
})();
