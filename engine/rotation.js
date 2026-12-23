// Compile action lists into ordinary editable rows. One chronological queue is
// shared by the four actors, including effects still active across a swap.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const { actors, skills, rotationTeam, restoreRotation, forConstellation, castAction } = N.queenActions;
  const { queen, odette, danica, alyosha, diona } = actors;
  const ms = n => Math.round(n * 1000);
  const ready = (timers, key, at, interval) => {
    if (timers[key] > at) return false;
    timers[key] = at + interval;
    return true;
  };
  const enabledRotation = state => state.rotation?.enabled &&
    rotationTeam(state.party) === state.rotation.team;

  function planCasts(config) {
    const casts = [], swaps = [], rounds = [], problems = [], cooldowns = {};
    const report = (cast, text) => problems.push({ at: cast.at, key: cast.key, id: cast.id, round: cast.round, text });
    let at = 0, current = '', limit = 0;
    // The extra loop(s) check the next Q and recurring cooldowns. They are
    // never included in damage, in uptime or in the DPS denominator.
    const n = Math.max(config.separateSecond ? 4 : 3, config.rounds + 1);
    for (let round = 1; round <= n; round++) {
      const start = at, part = round === 1 ? 'opener' : round === 2 && config.separateSecond ? 'second' : 'loop';
      let actions = config[part];
      // The two 120 s dummy examples spend the last swap on normal attacks.
      // Do not change an edited end combo or any following forecast loop.
      const finish = round === 6 && config.rounds === 6 && config.finish &&
        actions.at(-2)?.key === 'queenX3' && actions.at(-1)?.key === 'queenN1';
      if (finish) actions = [...actions.slice(0, -1), castAction('queenN3', 1.52),
        castAction('queenN3', 1.41, config.finish - 1)];
      for (const [index, action] of actions.entries()) {
        const { key, seconds, delay, count } = action, spec = skills[key];
        for (let repeat = 0; repeat < count; repeat++) {
          const id = spec.id || current;
          const cast = { id, at, end: at + ms(seconds), hit: at + ms(delay), delay: ms(delay),
            key, round, part, index, repeat, cost: spec.cost, swapped: id !== current };
          if (cast.swapped) {
            const last = swaps.at(-1);
            if (last && swaps.length > 1 && cast.at < last.at + 1000)
              report(cast, '切人冷却还差 ' + (last.at + 1000 - at) / 1000 + ' 秒');
            swaps.push({ at, id });
            current = id;
          }
          const cdKey = ({ dionaTap: 'dionaE', alyoshaHold: 'alyoshaE' })[key] || key;
          if (spec.cd) {
            const left = (cooldowns[cdKey] || 0) - at;
            if (left > 0) report(cast, '技能冷却还差 ' + left / 1000 + ' 秒');
            cooldowns[cdKey] = at + ms(spec.cd);
          }
          casts.push(cast);
          at = cast.end;
        }
      }
      rounds.push({ start, end: at, round, part });
      if (round === config.rounds) {
        limit = finish ? 120000 : at;
        if (finish) at = Math.max(limit, at);
      }
    }
    return { casts, rounds, swaps, limit, problems, report, config, gains: [] };
  }

  function compileRotation(source, cryoBefore) {
    const config = forConstellation(restoreRotation(source.rotation), source.builds[queen].cons);
    const plan = planCasts(config);
    const { casts, report, limit, gains, swaps } = plan;
    const state = { ...source, builds: { ...source.builds }, combat: { ...source.combat,
      autoDuration: false, duration: limit / 1000, auraStart: 0, auraInitial: 'empty', cryo: config.cryo } };
    delete state.rotation;
    delete state.combat.auraSeed;
    const members = {}, party = state.party;
    for (const [i, id] of party.entries()) {
      // This axis models actual casts by all four characters. A support's
      // manual-axis "buffs only" setting is restored when leaving this mode.
      state.builds[id] = { ...source.builds[id], mode: 'axis', axis: [], damageEnabled: true };
      // The old single-hit editor can have its own talent switches. Use the
      // same party-wide settings as the generated hits for all cast triggers.
      members[id] = N.member(state, id, i);
    }
    const clock = N.auraClock(), timers = {};
    const horizon = plan.rounds.at(-1).end;
    const queue = casts.map(cast => ({ at: cast.at, cast }));
    let index = 0, active = '', round = 1, last = -1, order = 0;
    function enqueue(event) {
      if (event.at >= horizon) return;
      let lo = index, hi = queue.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (queue[mid].at <= event.at) lo = mid + 1;
        else hi = mid;
      }
      queue.splice(lo, 0, event);
    }
    function emit(id, skill, at, label, more = {}) {
      enqueue({ id, skill, at, label, ...more });
    }
    function particles(at, label, element, count) {
      if (!config.ignoreEnergy && count)
        gains.push({ at: at + ms(config.travel), created: at, label, element, particles: count });
    }
    function refund(at, label, target, flat) {
      if (!config.ignoreEnergy) gains.push({ at, label, target, flat });
    }
    let anchor = config.preAnchor ? 24400 : 0, will = 0, guard = 0, danicaBuff = 0;
    // The pre-cast in 女皇5金无奥 lands at the start of the challenge.
    // Its damage is outside the log but the purple particles are in flight.
    if (config.preAnchor && config.preParticles) {
      timers['particles-' + danica] = 16000;
      particles(0, '达妮卡 · 开场定锚', 'Electro', 5);
    }
    const song = {}, constellation = id => members[id]?.cons || 0;
    const fillSong = () => { for (const id of party) song[id] = 10; };
    if (anchor) fillSong();
    let glory = 0, medal = 0, releaseAt = 0, execution = 0, progress = 0, sealTime = 0;
    let sixArmedAt = null;
    let shadow = 0, shadowStart = 0, special = 0, dance = 0, dream = 0;
    let hunt = 0, marked = 0, hunter = 0, huntStacks = 0, snapshot;
    let cat = 0, drink = 0, bow = 0, bowStacks = 0;
    let field = 0, fieldTick = 0, stacks = 0, applications = 0;
    let silver = 0, extensions = 0;
    const feather = [], noblesse = {}, tenacity = {}, hearth = {};
    const timedSets = [], overrides = [];
    for (const id of party) {
      const m = members[id];
      if (m.sets.get('15007') === 4) timedSets.push([id, 'set15007.active', noblesse]);
      if (m.sets.get('15017') === 4) timedSets.push([id, 'set15017.active', tenacity]);
      if (m.sets.get('15048') === 4) timedSets.push([id, 'set15048.active', hearth]);
      if (Object.keys(m.config.options).length) overrides.push([id, m.config.options]);
    }
    const bowOwners = party.filter(id => members[id].weapon.id === '15437');
    const winterFeather = members[odette]?.weapon.id === '11520';
    const addField = members[queen].a4 ? 1 : 0;
    let offAt = null, transferred = 0;
    const hunterStacks = at => at < hunter ? huntStacks : 0;
    function transferAt(at) {
      if (at >= shadow) return -1;
      const elapsed = transferred + (offAt == null ? 0 : at - offAt);
      return Math.min(4, Math.floor(elapsed / 1000));
    }
    function conditions(at, id, isHunter) {
      const opts = {};
      const share = releaseAt > 0 && at < releaseAt + 8000;
      opts[queen] = { 'char.mode': at < medal ? 'glory' : 'none', 'char.sealed': share ? 3 : 0,
        'char.shared': share, 'w15517.active': at < silver };
      opts[danica] = { 'char.anchor': at < anchor, 'char.mode': at < guard ? 'guard' : 'none',
        'char.glow': at < field, 'char.burst': at < danicaBuff, 'char.song': song[id] > 0 };
      opts[alyosha] = { 'char.stacks': hunterStacks(at), 'char.snapshot': !!(isHunter && hunterStacks(at)) };
      if (members[odette]) opts[odette] = { 'char.burst': at < dream,
        'char.mode': at < shadow && at < field ? 'stellarConduct' : 'none' };
      if (members[diona]) opts[diona] = { 'char.burst': at < drink, 'char.glow': at < field };
      for (const [owner, key, times] of timedSets) opts[owner][key] = at < times[owner];
      for (const owner of bowOwners) opts[owner]['w15437.active'] = at < bow;
      for (const [owner, values] of overrides) Object.assign(opts[owner], values);
      return opts;
    }

    function summon(at, refresh) {
      const old = at < shadow && refresh;
      shadow = at + 20000;
      if (!old) {
        shadowStart = at;
        offAt = active === odette ? null : at;
        transferred = 0;
        dance = 0;
        enqueue({ at: at + 2250, step: 0, shadowStart });
      }
    }
    function rotate(c) {
      const { id, key, at, hit } = c;
      round = c.round;
      if (key === 'wait') return;
      if (c.swapped) {
        if (active === odette && at < shadow) offAt = at;
        if (id === odette && offAt != null) { transferred += at - offAt; offAt = null; }
        if (active === queen) {
          if (releaseAt > at) report(c, '队友尚未解封，还差 ' + (releaseAt - at) / 1000 + ' 秒');
          glory = 0;
        }
        active = id;
      }
      if (c.cost) noblesse[id] = at + 12000;
      if (id === queen && (key === 'queenE' || key === 'queenQ' || key.startsWith('queenX'))) {
        silver = at + 6000;
        extensions = 0;
      }
      if (key === 'danicaGuard' || (key === 'danicaQ' && c.swapped)) {
        const available = (at < anchor && will >= 100) || (constellation(danica) >= 2 && !guard);
        if (available && c.swapped && ready(timers, 'guard', at, 16000)) {
          if (key === 'danicaQ') report(c, '切入会自动护持，请在 Q 前加入「切入 · 护持之志」以计入动作占场和接球时间');
          will = 0;
          anchor = guard = at + 25000;
          fillSong();
          emit(id, '11472-1-0-0', key === 'danicaGuard' ? hit : at + ms(skills.danicaGuard.delay), '护持之志', { particle: 5 });
          if (constellation(id) && ready(timers, 'maid-c1', at, 14000)) refund(at, '达妮卡一命', id, 20);
        } else if (key === 'danicaGuard') report(c, '护持需要有效定锚、100 心意和重新切入');
      }
      switch (key) {
        case 'danicaE':
          if (at >= anchor) { will = 0; anchor = at + 25000; fillSong(); }
          emit(id, '11472-0-0-0', hit, '涤尘准锚', { particle: 5 });
          break;
        case 'danicaQ':
          if (at >= guard) report(c, '施放 Q 时未进入御前护卫');
          else danicaBuff = at + 20000;
          for (const [part, dt, middle] of [['0-1',0], ['0-0',0], ['1-0',120,0], ['1-0',270,1],
            ['1-0',480,2], ['2-1',1020], ['2-0',1020]]) {
            emit(id, '11475-' + part + '-0', hit + dt, '净世卫仪', { middle, needsField: part.endsWith('-1') });
          }
          break;
        case 'odetteE':
          special = at + 6000;
          enqueue({ at: hit, summon: true });
          emit(id, '11502-0-0-0', hit, '幻灵夜舞', { particle: 5 });
          break;
        case 'odetteQ':
          special = at + 6000;
          enqueue({ at: hit, summon: true, refresh: true });
          dream = at + 20000;
          for (let j = 0; j < 3; j++) emit(id, '11505-0-0-0', hit + j * 160, '苍羽一梦 · 斩击');
          emit(id, '11505-1-0-0', hit + 630, '苍羽一梦 · 终段');
          break;
        case 'odetteX':
          if (at >= special || at >= shadow) { report(c, '特殊 E 需要在普通 E 或 Q 召唤倒影后 6 秒内施放'); break; }
          special = 0;
          dance = hit + 840;
          for (const dt of [0, 120, 270]) emit(id, '11502-1-0-0', hit + dt, '破晓终奏 · 持续冰伤', { particle: 5 });
          emit(id, '11502-2-0-0', dance, '破晓终奏 · 星超导');
          if (constellation(id)) emit(id, 'passive-C1-0', dance, '共舞结束 · 一命追击');
          break;
        case 'alyoshaE': case 'alyoshaHold':
          emit(id, key === 'alyoshaE' ? '11482-0-0-0' : '11482-1-0-0', hit, '伏袭霆击', { particle: 5, mark: true });
          break;
        case 'alyoshaN1': case 'alyoshaN2':
          emit(id, '11481-0-0-0', hit, '普攻 A1');
          if (key === 'alyoshaN2') emit(id, '11481-1-0-0', hit + 390, '普攻 A2');
          break;
        case 'alyoshaQ':
          hunt++;
          snapshot = { opts: conditions(at, id, true), stacks, transfers: transferAt(at) };
          for (let j = 0; j < (constellation(id) >= 2 ? 10 : 7); j++) {
            emit(id, '11485-0-0-0', hit + j * 2000, '轰霆猎场', { hunt });
            emit(id, '11485-1-0-0', hit + j * 2000 + 630, '图加林', { hunt, bite: true });
          }
          break;
        case 'dionaE': case 'dionaTap': {
          cat = at + 20000;
          const hold = key === 'dionaE';
          const offsets = hold ? [0, 0, 60, 60, 60] : [0, 30];
          offsets.forEach((dt, j) => emit(id, '10392-0-0-0', hit + dt, '冻冻猫猫爪',
            { particle: j ? 0 : config.pawParticles * offsets.length / 5 }));
          break;
        }
        case 'dionaQ':
          drink = hit + 12000;
          emit(id, '10395-0-0-0', hit, '最烈特调');
          for (let j = 1; j <= 6; j++) emit(id, '10395-1-0-0', hit + j * 2000, '领域持续伤害');
          if (constellation(id)) refund(at + 15180, '迪奥娜一命', id, 15);
          break;
        case 'queenE':
          glory = at + 15000;
          medal = at + 20000;
          sixArmedAt = constellation(queen) >= 6 ? at : null;
          emit(id, '11492-1-0-0', hit, '长按 E', { particle: 5 });
          break;
        case 'queenSix':
          // This tap spends the C6 proc, never a normal execution stage.
          if (sixArmedAt == null || at >= glory || (releaseAt && sealTime >= sixArmedAt && at >= releaseAt)) {
            report(c, '六命强化裁三需在长按 E 后、队友解封前点按一次 E');
            break;
          }
          sixArmedAt = null;
          silver = at + 6000;
          extensions = 0;
          emit(id, 'queen-c6-stellarConduct', hit, '六命强化裁三');
          break;
        case 'queenQ':
          if (at >= glory) report(c, '永夜将明需要先长按 E 进入荣耀');
          sealTime = at;
          progress = execution = 0;
          releaseAt = at + 14000;
          if (glory > at) glory += 14000;
          emit(id, '11495-4-0-0', hit, 'Q 永夜将明');
          break;
        default:
          if (key.startsWith('queenN')) {
            if (at >= glory) report(c, '当前普攻未获得荣耀加护');
            const count = Number(key.at(-1));
            // Measured 3A, then approximate the two triple-hit attacks of
            // 5A. Keep the last impact distinct from the recovery animation.
            const offsets = [[0], [250, 500], [960], [1330, 1560, 1820], [2160, 2490, 2780]];
            const endHit = hit + offsets[count - 1].at(-1);
            if (endHit > c.end + 50) report(c, '普攻末段晚于下一动作 ' + (endHit - c.end) / 1000 + ' 秒，请检查占场或首击延迟');
            for (let j = 0; j < count; j++) {
              const parts = offsets[j];
              parts.forEach((dt, p) => emit(id, '11492-' + (4 + j) + '-0-0', hit + dt, '普攻 A' + (j + 1),
                { normal: j, last: p === parts.length - 1, source: c }));
            }
          } else if (key.startsWith('queenX')) {
            const stage = Number(key.at(-1));
            if (!releaseAt || at >= sealTime + 14000 || stage !== execution + 1) {
              report(c, '需按 Q → 裁灭一段 → 二段 → 三段的顺序，且在 14 秒内完成');
              break;
            }
            if (stage === 1 && at < releaseAt)
              report(c, '解封进度不足 120，请先补普攻或等待 ' + (releaseAt - at) / 1000 + ' 秒');
            execution = stage;
            if (stage === 1) {
              for (let j = 0; j < 5; j++) emit(id, '11495-5-0-0', hit + j * 100, '裁灭一段 · 冰伤');
            }
            emit(id, '11495-' + (5 + stage) + '-0-0', hit + (stage === 1 ? 480 : 0), skills[key].label);
          }
      }
    }

    function gainsOnHit(e, skill, star) {
      const { id, at, reacted } = e, m = members[id];
      const weapon = m.weapon.id, params = m.refinement?.params || [];
      // The two signature weapons have damage effects on the same trigger
      // as their refunds. Keep those effects even when skipping particles.
      if (config.ignoreEnergy && weapon !== '11520' && weapon !== '15517') return;
      if (e.particle) {
        const icd = ({ [queen]: 14000, [odette]: 12000, [danica]: 16000 })[id] || 0;
        if (ready(timers, 'particles-' + id, at, icd))
          particles(at, m.display + ' · ' + e.label, m.element, e.particle);
      }
      if (reacted && state.combat.resonance && ready(timers, 'electro', at, 5000))
        particles(at, '双雷共鸣', 'Electro', 1);
      if (reacted && constellation(alyosha) && ready(timers, 'hunter-c1', at, 18000))
        refund(at, '阿罗夏一命', alyosha, 15);
      const fav = config.favonius;
      if (id === active && (m.config.overrides.cr ?? 1) > 0 && ['11401', '12401', '13407', '15401'].includes(weapon) &&
          (fav === 'one' || fav === 'each' || fav === id) &&
          (fav !== 'one' || timers.favRound !== round) && ready(timers, 'fav-' + id, at, ms(params[1]))) {
        timers.favRound = round;
        particles(at, m.display + ' · 西风', 'clear', 3);
      }
      if (id === odette && weapon === '11520') {
        while (feather[0] <= at) feather.shift();
        if (skill.group === 'E' && ready(timers, 'feather', at, 100)) {
          if (feather.length === 3) feather.shift();
          feather.push(at + 8000);
        }
        if (feather.length === 3 && (star || reacted) && ready(timers, 'winter', at, 3500))
          refund(at, '白湖冬羽', id, params[0]);
      }
      if (id === queen && weapon === '15517' && (star || reacted)) {
        if (at < silver && extensions < 8 && ready(timers, 'silver-extension', at, 100)) {
          silver += 3000;
          extensions++;
        }
        if (ready(timers, 'silver', at, 18000)) refund(at, '银昼', id, params[5]);
      }
      if (star && id === active && at < guard && constellation(danica) >= 4 && ready(timers, 'guard-c4', at, 3500))
        for (const k of party) if (k !== danica) refund(at, '达妮卡四命', k, 3);
    }

    function onImpact(e) {
      const { at, id } = e;
      if (e.hunt && e.hunt !== hunt || e.needsField && at >= field) return;
      if (e.normal != null) {
        if (active !== queen) {
          if (!e.source.cancelled) report(e.source, '切人时普攻还没命中，已取消未命中的段数');
          e.source.cancelled = true;
          return;
        }
        if (at >= glory) {
          if (!e.last) return;
          e.skill = '11491-' + e.normal + '-0-0';
        } else if (e.last && at < field) {
          e.skill = '11492-' + (9 + e.normal) + '-0-0';
          e.label += ' · 星超导';
        } else e.label += ' · 冰伤';
        // A multi-hit attack contributes once, after its last hit. Reaching
        // 120 releases the team even when the player never uses execution.
        if (e.last && at < releaseAt && at < glory && e.source.at >= sealTime) {
          progress += [10, 20, 20, 30, 30][e.normal];
          releaseAt = Math.max(at, Math.min(releaseAt, sealTime + (120 - progress) * 200));
        }
      }
      const skill = N.skillFor(D.characters[id], e.skill);
      const star = skill.reaction === 'stellarConduct';
      const rule = N.auraRule(skill);
      e.element = skill.element;
      e.key = id + '/' + rule.group;
      e.icd = e.middle == null ? rule.icd : 'every';
      e.gauge = e.middle == null ? rule.gauge : +(e.middle === 1);
      clock.apply(e);
      if (at < limit) {
        const v = N.newRow(D.characters[id], e.skill);
        if (!cryoBefore)
          v.name = '第' + round + '轮 · ' + (at / 1000).toFixed(3).replace(/0$/, '') + 's · ' + e.label;
        v.hitTime = at / 1000;
        // Candidate scoring can use the pre-hit aura from this very pass.
        // The editable calculator also builds the complete timeline and log.
        cryoBefore?.set(v, e.before === 'Cryo');
        if (last === at) v.hitOrder = ++order;
        else { last = at; order = 0; }
        v.hits = 1;
        if (e.middle != null) { v.gauge = e.gauge; v.icd = e.icd; }
        v.offField = id !== active;
        v.stellarField = at < field;
        v.stacks = e.hunt ? snapshot.stacks : stacks;
        v.odetteTransfers = e.hunt ? snapshot.transfers : transferAt(at);
        v.independent = true;
        // The search never edits per-hit options. Ordinary exported rows
        // still get independent copies, including the weapon's live stacks.
        v.localOptions = e.hunt ? (cryoBefore && !winterFeather ? snapshot.opts : N.copy(snapshot.opts))
          : conditions(at, id, false);
        if (winterFeather)
          v.localOptions[odette]['w11520.stacks'] ??= feather.filter(end => end > at).length;
        state.builds[id].axis.push(v);
      }
      gainsOnHit(e, skill, star);
      if (e.reacted && !field) {
        stacks = addField;
        applications = 0;
        fieldTick = at + 4000;
      } else if (field && e.applied) applications++;
      if (e.reacted) field = at + 6000;
      if (star || e.reacted) hearth[id] = at + 12000;
      if (skill.kind === 'skill' && ready(timers, 'tenacity-' + id, at, 500)) tenacity[id] = at + 3000;
      if (members[id].weapon.id === '15437' && ['E', 'Q'].includes(skill.group) && at >= bow &&
          ready(timers, 'bow', at, 30) && ++bowStacks === 3) {
        bow = at + 12000;
        bowStacks = 0;
      }
      if ((e.mark || e.bite) && (at < marked || e.bite && constellation(alyosha) >= 2)) {
        huntStacks = Math.min(constellation(alyosha) >= 6 ? 2 : 1, hunterStacks(at) + 1);
        hunter = at + 15000;
        marked = 0;
      } else if (e.mark) marked = at + 15000;
      if (star && song[id]) song[id]--;
      // Coordinated attacks are scheduled by their actual trigger, never by
      // assuming a periodic stream when the player is idle or off the field.
      if (id === active && id !== danica && at < anchor && ['Cryo', 'Electro'].includes(e.element)) {
        if (ready(timers, 'will', at, 100)) will = Math.min(100, will + 50);
        if (ready(timers, 'anchor', at, 1500)) emit(danica, '11472-3-0-0', at + 120, '准雷定锚协同');
      }
      if (e.reacted && at < cat && members[diona]?.unlocked && ready(timers, 'cat', at, 3500))
        for (const dt of [240, 270, 270]) emit(diona, '10392-0-0-0', at + dt, '珍选秘藏 · 协同猫爪');
      if (star && constellation(odette) >= 4 && ready(timers, 'dance-c4', at, 3500))
        emit(odette, 'passive-C4-2', at + 120, '雪鹄之梦 · 四命协同');
    }

    while (index < queue.length) {
      const e = queue[index++], { at } = e;
      while (field && fieldTick <= at && fieldTick < field) {
        stacks = Math.min(12, applications + addField);
        fieldTick += 4000;
        applications = 0;
      }
      if (at >= field) field = stacks = 0;
      if (e.cast) rotate(e.cast);
      else if (e.summon) summon(at, e.refresh);
      else if (e.step != null) {
        if (at >= shadow || e.shadowStart !== shadowStart) continue;
        const part = e.step % 2 ? 5 : 3;
        const name = (part === 3 ? '拂羽' : '旋翼') + (e.step + 1);
        emit(odette, '11502-' + part + '-0-0', at, name + ' · 冰伤');
        if (dance && at >= dance && at < field) emit(odette, '11502-' + (part + 1) + '-0-0', at, name + ' · 星超导');
        // Alternating cadence from the dummy log. The tenth hit is just
        // inside the 20 s lifetime if the shadow is allowed to finish.
        enqueue({ at: at + (part === 3 ? 1870 : 2090), step: e.step + 1, shadowStart });
      } else onImpact(e);
    }
    for (const id of party) {
      const b = state.builds[id];
      // The editor always needs a selectable row, including an idle support.
      if (!b.axis.length) b.axis.push({ ...N.newRow(D.characters[id]), count: 0, name: '本轴未命中' });
    }
    gains.sort((a, b) => a.at - b.at);
    plan.problems.sort((a, b) => a.at - b.at);
    delete plan.report;
    plan.state = state;
    return plan;
  }

  function scoreRotation(state, calculate) {
    const plan = compileRotation(state);
    const result = calculate(plan.state);
    // Keep the same cast times, weapon effects and damage. Only the energy
    // requirement for a burst is optional, even in the extra loop.
    plan.energy = plan.config.ignoreEnergy ? [] : N.auditEnergy(result, plan);
    plan.feasible = plan.problems.length === 0 && plan.energy.every(m => m.worst < 1e-7);
    result.rotation = plan;
    return result;
  }
  Object.assign(N, { enabledRotation, compileRotation, scoreRotation });
})();
