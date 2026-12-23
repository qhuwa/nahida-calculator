// Each actor has a separate action history. Team slots and equipment stay fixed.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;

  // Only ordinary weapon hits need an infusion. Stances with their own
  // multiplier tables (e.g. Raiden's burst) already supply an element.
  function infusionFor(lead, skill, row, team, history) {
    if (skill.group !== 'A' || skill.element !== 'Physical' || row.offField) return null;
    const { name, a1, cons, settings: opts } = lead;
    const active = key => opts['char.' + key] !== false;
    const own = reason => ({ element: lead.element, reason });
    // These conversions cannot be overridden by another party member.
    if (name === '赛索斯' && skill.kind === 'normal' && (opts['char.burst'] ?? history.burst))
      return { ...own('寂想瞑影 · 瞑弦矢'), kind: 'charged' };
    if (name === '枫原万叶' && skill.kind === 'plunge' && (opts['char.midare'] ?? history.skill)) return own('乱岚拨止');
    if (name === '旅行者') {
      if (lead.unlocked && skill.kind === 'charged' && opts['char.blade'] === true) return own('异邦天赋 · 特殊重击');
      if (lead.element === 'Pyro' && cons >= 6 && active('night')) return own('永燃的圣火');
      if (lead.element === 'Cryo' && a1 && (opts['char.cold'] ?? (history.skill && row.stellarField))) return own('自锐的凛冰');
    }
    if (name === '胡桃' && active('skill')) return own('彼岸蝶舞');
    if (name === '阿蕾奇诺' && N.num(opts['char.bond'], 200) >= 30) return own('红死之宴');
    if (name === '艾尔海森' && active('mirror')) return own('琢光镜');
    if (name === '魈' && active('burst')) return own('靖妖傩舞');
    if (name === '卡维' && active('burst')) return own('繁绘隅穹');
    if (name === '诺艾尔' && active('burst')) return own('大扫除');
    if (name === '荒泷一斗' && active('burst')) return own('怒目鬼王');
    if (name === '娜维娅' && a1 && active('skill')) return own('不明流通渠道');
    if (name === '芙宁娜' && cons >= 6 && opts['char.alignment'] !== 'none') return own('万众瞩目');
    if (name === '艾梅莉埃' && cons >= 6 && skill.kind !== 'plunge' && active('infused')) return own('茉洁香迹');
    if (name === '埃洛伊' && skill.kind === 'normal' && (opts['char.coils'] ?? 4) === 4) return own('冰驰');
    if (name === '薇斯纳' && active('mode')) return own('巡风列装');
    if (!['Sword', 'Polearm', 'Claymore'].includes(lead.type)) return null;

    const sources = [];
    if (name === '迪卢克' && active('burst')) sources.push(own('黎明'));
    if (name === '神里绫华' && active('infusion')) sources.push(own('神里流·霰步'));
    if (name === '刻晴' && a1 && active('infusion')) sources.push(own('抵天雷罚'));
    if (name === '千织' && a1 && active('infusion')) sources.push(own('量体裁衣 · 裁锦'));
    if (name === '枫原万叶' && cons >= 6 && active('infused')) sources.push(own('血赤叶红'));
    if (name === '琳妮特' && cons >= 6 && active('thrust')) sources.push(own('示辨真意的眼'));
    if (name === '多莉' && cons >= 6 && active('infusion')) sources.push(own('漫掷万镒'));
    if (name === '萍末' && cons >= 6 && active('burst')) sources.push(own('郁仪结璘照古今'));
    for (const m of team) {
      const o = m.settings;
      if (m.name === '班尼特' && m.cons >= 6 && o['char.burst'] !== false)
        sources.push({ element: 'Pyro', reason: '烈火与勇气' });
      if (m.name === '坎蒂丝' && o['char.burst'] !== false)
        sources.push({ element: 'Hydro', reason: '赤冕祝祷' });
      if (m.name === '重云' && (o['char.infusion'] ?? (m === lead ? history.skill : o['char.skill'] !== false)))
        sources.push({ element: 'Cryo', reason: '重华叠霜领域' });
    }
    if (new Set(sources.map(o => o.element)).size > 1)
      return { ...sources[0], conflict: true, reason: sources.map(o => o.reason).join('、') };
    return sources[0] || null;
  }

  function locked(lead, skill, team = [lead]) {
    if (skill.accord && (!lead.qixuan || !N.accordFor(team).minor)) return true;
    if (skill.id === 'qx-bloom' && team.filter(m => m.element === 'Cryo').length < 2) return true;
    if (skill.provider) return !team.some(m => m.id === skill.provider && m.cons >= Number(skill.requires.slice(1)));
    if (skill.upgrade && !lead.unlocked) return true;
    if (skill.hexerei && !N.hasHexerei(team)) return true;
    if (skill.minAsc && lead.asc < skill.minAsc) return true;
    if ((skill.requires === 'A1' || skill.minAsc === 1) && lead.a1 === false) return true;
    if ((skill.requires === 'A4' || skill.minAsc === 4) && lead.a4 === false) return true;
    if (!skill.requires || skill.requires === 'U') return false;
    const needed = Number(skill.requires.slice(1));
    return (skill.requires[0] === 'C' ? lead.cons : lead.asc) < needed;
  }
  function resolveHit(lead, row, team = [lead], history = lead.conditions || {}) {
    let skill = N.skillFor(D.characters[lead.id], row.skill);
    if (lead.qixuan && skill.id === '10373-0-0-0' && team.filter(m => m.element === 'Cryo').length === 1) {
      skill = { ...D.liyue[lead.id].large, id: skill.id };
    }
    const level = lead.talents[skill.group] || 1;
    const factor = skill.factor;
    const multiplier = factor ? factor.values[lead.talents[factor.group] - 1] / 100 : 1;
    const natural = {};
    for (const [key, values] of Object.entries(skill.rates)) natural[key] = values[level - 1] * multiplier;
    const rates = { ...natural, ...row.rates };
    const canStellar = team.some(m => m.passives.some(([name, desc]) =>
      name.includes('星耀祝礼') && desc.includes('星超导')));
    const charged = canStellar && team.some(m => m.element === 'Cryo') && team.some(m => m.element === 'Electro');
    const stellarField = canStellar && (row.stellarField ?? charged);
    const infusion = infusionFor(lead, skill, { ...row, stellarField }, team, history);
    const element = row.element || infusion?.element || skill.element;
    const kind = row.kind || infusion?.kind || skill.kind;
    const reaction = N.available(element, true).includes(row.reaction) ? row.reaction : 'none';
    const defaultHits = lead.id === '10000036' && lead.cons >= 6 && skill.group === 'Q' ? 4 : skill.hits;
    const hits = N.int(row.hits, 1, 999, defaultHits);
    const maxProcs = N.reactions[reaction].type === 'transform' ? 999 : hits;
    let autoMoon = '';
    if (reaction.startsWith('lunar') && team.filter(m => m.moonsign).length >= 2) {
      // Prefer a known cast by the lead. Otherwise the last eligible support
      // in party order represents the most recent pre-cast.
      const source = !lead.moonsign && (['E', 'Q'].includes(skill.group) || history.skill || history.burst)
        ? lead : team.filter(m => !m.moonsign && (m.settings['char.skill'] !== false || m.settings['char.burst'] !== false)).at(-1);
      autoMoon = source?.id || '';
    }
    return {
      ...skill, level, natural, rates, element, infusion, kind, reaction, hits, defaultHits, maxProcs, mods: row.mods,
      locked: locked(lead, skill, team) || (skill.id === 'nicole-c1' && !!row.offField),
      label: skill.id === 'custom' && row.name ? row.name : skill.label,
      reactionElement: N.reactionElement(reaction, element, row.swirl),
      offField: !!row.offField, onlyReaction: !!row.onlyReaction,
      moonSource: row.moonSource ?? autoMoon, autoMoon, canStellar, stellarField,
      odetteTransfers: row.odetteTransfers,
      procs: N.int(row.procs, 0, maxProcs, 1), stacks: N.int(row.stacks, 0, 12, stellarField ? 12 : 0)
    };
  }

  function evaluate(state, row, count, plan, trace, history = {}, slot = 0) {
    const team = state.party.map((id, i) => id ? N.member(state, id, i, row) : null).filter(Boolean);
    const lead = team.find(m => m.slot === slot);
    // The optimized artifacts still belong to the main DPS during a teammate's hit.
    if (plan) team[0].artifactPlan = plan;
    const hit = resolveHit(lead, row, team, history);
    if (lead.type === 'Sword') {
      const normal = lead.hits.find(h => h.group === 'A' && h.kind === 'normal');
      const infusion = normal && infusionFor(lead, normal, { stellarField: hit.stellarField }, team, history);
      lead.elementalNormal = !!(infusion || history.elementalNormal ||
        (hit.kind === 'normal' && hit.element !== 'Physical') ||
        lead.hits.some(h => h.kind === 'normal' && h.element !== 'Physical' && !locked(lead, h, team)));
    }
    N.setConditions(team, hit, count, history, lead);
    const context = N.panelFor(state, team, hit, trace, lead);
    const result = N.damage(hit, lead.panel, state.enemy, lead.level);
    return { ...context, count, ...result, total: result.expected * count };
  }

  // A long rotation often repeats the same hits across several rounds. Reuse
  // only within this actor and calculation, including the action prefix in the
  // key. A custom name can affect a skill rule, a catalog hit's note cannot.
  function mapActions(build, enabled, run, aura, merge) {
    const history = {}, seen = new Map();
    return N.editableRows(build).map(row => {
      const info = aura?.rows?.get(row);
      const action = { ...row };
      if (row.skill !== 'custom') delete action.name;
      for (const field of N.timingKeys) delete action[field];
      const key = JSON.stringify([history, action, !!info]);
      let cached = seen.get(key);
      if (!cached) {
        const count = !enabled ? 0 : build.mode === 'axis' ? N.int(row.count, 0, 999, 1) : 1;
        // Resolve the two endpoints with the same history. Reuse the panels
        // across the axis, never the fraction of hits that had a Cryo aura.
        const ice = info && run(row, count, { ...history }, true);
        const result = run(row, count, history, info ? false : undefined);
        cached = { result, ice, after: { ...history } };
        seen.set(key, cached);
      } else {
        Object.assign(history, cached.after);
      }
      return info ? merge(cached.result, cached.ice, info) : cached.result;
    });
  }

  function withCryo(state, cryo) {
    return cryo == null ? state : { ...state, combat: { ...state.combat, cryo } };
  }

  function mergeHits(dry, ice, info) {
    const f = info.fraction, result = { ...(f === 1 ? ice : dry) };
    if (f > 0 && f < 1) {
      // Both branches have already applied crit caps and combat overrides.
      const mix = (a, b) => a + (b - a) * f;
      for (const k of ['expected', 'direct', 'extra', 'critical', 'nonCrit', 'total']) result[k] = mix(dry[k], ice[k]);
      result.factors = { ...dry.factors, cr: mix(dry.factors.cr, ice.factors.cr), crit: mix(dry.factors.crit, ice.factors.crit) };
    }
    result.aura = { ...info, dryCr: dry.factors.cr, iceCr: ice.factors.cr,
      gain: result.total - dry.total, possible: ice.total - dry.total };
    return result;
  }

  function calculateMember(state, id, slot, plan, aura) {
    const build = state.builds[id];
    const enabled = slot === 0 || build.damageEnabled !== false;
    const rows = mapActions(build, enabled, (row, count, history, cryo) =>
      evaluate(withCryo(state, cryo), row, count, plan, null, history, slot), aura, mergeHits);
    const sum = key => rows.reduce((total, row) => total + row[key] * row.count, 0);
    let coverage;
    if (aura?.rows) {
      const sumAura = k => rows.reduce((total, row) => total + (row.aura?.[k] || 0), 0);
      const weight = row => (row.critical - row.nonCrit) * row.count;
      const total = rows.reduce((n, r) => n + weight(r), 0);
      const weighted = rows.reduce((n, r) => n + weight(r) * (r.aura?.fraction || 0), 0);
      coverage = { hits: sumAura('hits'), covered: sumAura('covered'), gain: sumAura('gain'),
        possible: sumAura('possible'), weighted: total ? weighted / total : null };
    }
    return {
      id, slot, name: D.characters[id].display, enabled, mode: build.mode, rows, coverage, total: sum('expected'),
      direct: sum('direct'), extra: sum('extra'), critical: sum('critical'), nonCrit: sum('nonCrit'),
      count: rows.reduce((sum, r) => sum + (r.hit.locked ? 0 : r.count), 0)
    };
  }

  // Count occupied time once per cast, even for a support whose damage is muted.
  function castSeconds(build) {
    return N.editableRows(build).reduce((sum, row) => sum + N.clamp(N.num(row.castTime), 0, 3600)
      * (build.mode === 'axis' ? N.int(row.count, 0, 999, 1) : 1), 0);
  }

  function teamSeconds(state) {
    const total = state.party.reduce((sum, id) => sum + (id ? castSeconds(state.builds[id]) : 0), 0);
    return Math.round(total * 1000) / 1000;
  }

  function timedState(state) {
    if (!state.combat.autoDuration) return state;
    const duration = teamSeconds(state);
    if (!duration) return state;
    return { ...state, combat: { ...state.combat, duration: N.clamp(duration, 0.1, 3600) } };
  }

  function prepareAura(state) {
    return state.combat.cryo === 'simulate' ? N.simulateAura(state) : null;
  }

  function calculateFixed(state, plan = null, aura) {
    if (N.enabledRotation(state)) return N.scoreRotation(state, compiled => calculateFixed(compiled, plan));
    state = timedState(state);
    if (aura === undefined) aura = prepareAura(state);
    const members = state.party.map((id, slot) => id && calculateMember(state, id, slot, plan, aura)).filter(Boolean);
    const [primary, ...teammates] = members;
    const { rows, count, total: main } = primary;
    const support = teammates.reduce((sum, m) => sum + m.total, 0);
    const total = main + support;
    // All actors share the same elapsed time, including off-field attacks.
    const duration = members.some(m => m.enabled && m.mode === 'axis') ? rows[0].combat.duration : null;
    for (const m of members) m.dps = duration ? m.total / duration : null;
    const sum = key => members.reduce((value, m) => value + m[key], 0);
    return {
      rows, count, main, teammates, members, plan, support, total, duration, aura,
      dps: duration ? total / duration : null, mainDps: primary.dps, teamCount: sum('count'),
      direct: sum('direct'), extra: sum('extra'), critical: sum('critical'), nonCrit: sum('nonCrit')
    };
  }

  function calculate(state) {
    if (N.enabledRotation(state)) return N.scoreRotation(state, calculate);
    state = timedState(state);
    const lead = state.builds[state.party[0]];
    const aura = prepareAura(state);
    const plan = lead.artifacts && lead.optimize?.mode === 'auto' ? N.optimizeArtifacts(state, aura) : null;
    return calculateFixed(state, plan, aura);
  }

  Object.assign(N, { locked, resolveHit, evaluate, mapActions, withCryo, prepareAura,
    castSeconds, teamSeconds, timedState, calculateFixed, calculate });
})();
