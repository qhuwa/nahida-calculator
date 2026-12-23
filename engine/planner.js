// Common queen teams. Each candidate runs the same timeline, aura and
// damage rules as an edited rotation. Search never modifies the user's axis.
(() => {
  'use strict';
  const N = globalThis.Nahida;
  const { skills, castAction: action, newRotation, forConstellation, actors } = N.queenActions;
  const ms = seconds => Math.round(seconds * 1000);

  // Match the successive 3A groups in the recorded loop. A hand-edited
  // duration/delay follows that action, without turning its count into a
  // multiplier on every generated combo.
  function timings(config) {
    const preset = newRotation(config.team);
    const find = (rows, key, after, i) => {
      if (!after) return rows.find(a => a.key === key);
      const start = rows.findIndex(a => a.key === after);
      if (start < 0) return;
      for (let j = start + 1; j < rows.length; j++) {
        if (rows[j].key === 'queenSix') continue;
        if (!rows[j].key.startsWith('queenN')) break;
        if (rows[j].key === key && i-- === 0) return rows[j];
      }
    };
    return (key, after, i = 0, count = 1) => {
      const part = key === 'danicaE' ? 'opener' : 'loop';
      const t = find(config[part], key, after, i) || find(preset[part], key, after, i) || skills[key];
      return action(key, t.seconds, count, t.delay);
    };
  }

  // A = Alyosha, D = Danica, C = the other Cryo teammate.
  // B denotes the second visit when Alyosha splits EA and Q.
  function* supports(team, cast) {
    const orders = ['ADC', 'ACD', 'DAC', 'DCA', 'CAD', 'CDA'];
    const split = ['ADBC', 'ACBD', 'ADCB', 'ACDB', 'DACB', 'CADB'];
    const e = cast('alyoshaE'), q = cast('alyoshaQ'), ea = [e, cast('alyoshaN1')];
    const ally = team === 'odette'
      ? [[cast('odetteE'), cast('odetteX')], [cast('odetteQ'), cast('odetteX')]]
      : [[cast('dionaE'), cast('dionaQ')], [cast('dionaE')]];
    for (const C of ally) {
      for (const D of [[cast('danicaGuard'), cast('danicaQ')], [cast('danicaGuard')]]) {
        for (const sequence of orders) {
          for (const A of [[e, q], [q, e], [q], ea]) yield { sequence, blocks: { A, C, D } };
        }
        for (const sequence of split) yield { sequence, blocks: { A: ea, B: [q], C, D } };
      }
    }
  }

  function* combos(cast) {
    const two = cast('queenN3', 'queenQ', 0, 2);
    const five = cast('queenN5', 'queenQ'), afterX1 = cast('queenN3', 'queenX1');
    const pairs = [
      [[two, cast('queenN3', 'queenQ', 1)], afterX1], [[two], afterX1],
      [[five], afterX1], [[five], cast('queenN5', 'queenX1')]
    ];
    for (const before of [[cast('queenN3', 'queenE')], []]) {
      for (const [unseal, follow] of pairs) {
        const main = [cast('queenE'), ...before, cast('queenQ'), ...unseal,
          cast('queenX1'), follow, cast('queenX2'), cast('queenN3', 'queenX2')];
        yield main;
        yield [...main, cast('queenX3')];
        yield [...main, cast('queenX3'), cast('queenN3', 'queenX3')];
      }
    }
  }

  const duration = rows => rows.reduce((sum, a) => sum + ms(a.seconds) * a.count, 0);
  // Wait explicitly when necessary. A sub-0.1s remainder is shorter than an
  // editable wait, so leave that much additional recovery on the last cast.
  function pad(rows, gap) {
    if (gap <= 0) return rows;
    const last = rows.at(-1);
    if (gap >= 100) return [...rows, action('wait', gap / 1000)];
    return [...rows.slice(0, -1), { ...last, seconds: (ms(last.seconds) + gap) / 1000 }];
  }

  function supportActions(sequence, blocks) {
    return [...sequence].flatMap(key => pad(blocks[key], 1000 - duration(blocks[key])));
  }

  // Find the earliest next round for the selected order, including cooldowns
  // whose buttons move earlier in round 2. Check the final result again via
  // compileRotation (switch locks, anchors, seal progress, forecast, etc.).
  function connect(rows, next) {
    const ready = new Map();
    let end = 0, start = 0;
    for (const a of rows) {
      const cd = skills[a.key].cd;
      if (cd) ready.set(a.key, end + ms(cd));
      end += ms(a.seconds) * a.count;
    }
    let gap = 0;
    for (const a of next) {
      gap = Math.max(gap, (ready.get(a.key) || 0) - end - start);
      start += ms(a.seconds) * a.count;
    }
    return pad(rows, gap);
  }

  function* sixCombos(base, tap) {
    const q = base.findIndex(a => a.key === 'queenQ');
    if (base[q - 1].key === 'queenN3') yield [...base.slice(0, q - 1), tap, ...base.slice(q)];
    const head = base.slice(0, q + 1), tail = base.slice(q + 1);
    if (tail[0].key === 'queenN3' && tail[1].key === 'queenN3') {
      // Trade one N3 string for the tap, retaining two for unsealing.
      const one = { ...tail[0], count: 1 };
      const rest = [N.queenActions.unsealN3(tail[1]), ...tail.slice(2)];
      yield [...head, one, tap, ...rest];
      yield [...head, tap, one, ...rest];
    } else yield [...head, tap, ...tail];
  }

  function* candidates(config, cons = 0) {
    const cast = timings(forConstellation(config, cons)), attacks = [...combos(cast)];
    const base = { ...config, enabled: true, ignoreEnergy: true, separateSecond: false };
    delete base.six;
    delete base.finish;
    const anchor = config.preAnchor ? [] : [cast('danicaE')];
    for (const { sequence, blocks } of supports(config.team, cast)) {
      const team = supportActions(sequence, blocks);
      // Before the very first action there is no will from the previous
      // rotation. Move guard behind the other supports on a cold start.
      const order = sequence.startsWith('D') || sequence.startsWith('AD')
        ? sequence.replace('D', '') + 'D' : sequence;
      const first = [...anchor, ...supportActions(order, blocks)];
      for (const attack of attacks) {
        const repeat = [...team, ...attack];
        const loop = connect(repeat, repeat);
        const opener = connect([...first, ...attack], loop);
        if (cons < 6) yield { ...base, opener, loop };
        else for (const variant of sixCombos(attack, cast('queenSix'))) {
          const repeatSix = [...team, ...variant];
          const loopSix = connect(repeatSix, repeatSix);
          const openerSix = connect([...first, ...variant], loopSix);
          yield { ...base, opener, loop, six: { opener: openerSix, loop: loopSix } };
        }
      }
    }
  }

  // A search has one fixed team, enemy and artifact allocation. Reuse the
  // damage of identical hits across candidates. History, aura, snapshot
  // modifiers and the actor's position all affect the hit.
  function makeScorer(source, artifacts) {
    const cache = new Map();
    return rotation => {
      const ice = new Map();
      const plan = N.compileRotation({ ...source, rotation }, ice);
      if (plan.problems.length) return null;
      const { state, config } = plan;
      const { duration, cryo } = state.combat;
      const endpoints = [N.withCryo(state, false), N.withCryo(state, true)];
      const total = state.party.reduce((sum, id, slot) => {
        let history = {}, damage = 0;
        for (const row of state.builds[id].axis) {
          if (!row.count) continue;
          const covered = cryo === 'simulate' && ice.get(row);
          // Stellar Conduct applies field stacks inside damage(), after the
          // panel is built. Ordinary Cryo/Electro hits need separate panels.
          const star = row.reaction === 'stellarConduct';
          const key = JSON.stringify([slot, row.skill, row.offField, row.stellarField, star ? null : row.stacks,
            row.odetteTransfers, row.localOptions, history, cryo, covered]);
          let entry = cache.get(key);
          if (!entry || entry.duration && entry.duration !== duration) {
            const context = cryo === 'simulate' ? endpoints[+covered] : state;
            const result = N.evaluate(context, row, 1, artifacts, null, history, slot);
            entry = { damage: result.total, after: { ...history }, duration: result.usesDuration && duration };
            if (star) {
              entry.byStack = { [row.stacks]: result.total };
              entry.hit = result.hit;
              entry.panel = result.lead.panel;
              entry.level = result.lead.level;
            }
            cache.set(key, entry);
          } else history = { ...entry.after };
          if (star) {
            entry.byStack[row.stacks] ??= N.damage({ ...entry.hit, stacks: row.stacks },
              entry.panel, state.enemy, entry.level).expected;
            damage += entry.byStack[row.stacks];
          } else damage += entry.damage;
        }
        return sum + damage;
      }, 0);
      return { config, total, duration, dps: total / duration };
    };
  }

  const compare = (a, b) => b.dps - a.dps || a.duration - b.duration;
  const teamBursts = config => (config.rounds === 1 ? config.opener : config.loop)
    .filter(a => skills[a.key].cost && a.key !== 'queenQ').map(a => a.key).sort();

  // Yield between candidates so the same search can run offline, report
  // progress, and be stopped without applying a partially scored rotation.
  function* search(source, artifacts) {
    if (!N.enabledRotation(source)) throw new Error('请先启用女皇主动技能轴');
    if (artifacts === undefined && source.builds[source.party[0]].optimize.mode === 'auto')
      artifacts = N.calculate(source).plan;
    const config = N.queenActions.restoreRotation(source.rotation);
    const pool = [...candidates(config, source.builds[actors.queen].cons)];
    const score = makeScorer(source, artifacts);
    const seen = new Set(), leaders = [], groups = new Map();
    let valid = 0, duplicates = 0;
    for (const [index, rotation] of pool.entries()) {
      const rank = score(rotation);
      if (rank) {
        valid++;
        // Only use the opener to distinguish single-round results. The
        // following loop has already passed the cooldown forecast.
        const actions = rotation.six || rotation;
        const key = JSON.stringify(config.rounds === 1 ? actions.opener : [actions.opener, actions.loop]);
        if (seen.has(key)) duplicates++;
        else {
          seen.add(key);
          // Keep both versions so applying a result preserves C0–5 actions.
          rank.config = rotation;
          leaders.push(rank);
          leaders.sort(compare);
          if (leaders.length > 5) leaders.pop();
          const group = teamBursts(rotation).join('/');
          if (!groups.has(group) || compare(rank, groups.get(group)) < 0) groups.set(group, rank);
        }
      }
      yield { phase: 'search', done: index + 1, total: pool.length, valid };
    }
    const finalists = [...new Set([...leaders, ...groups.values()])];
    const results = [];
    for (const [index, candidate] of finalists.entries()) {
      // Shortlist on identical gear. Restore the original artifact mode
      // here so that applying a result reproduces exactly the displayed DPS.
      const r = N.calculate({ ...source, rotation: candidate.config });
      if (r.rotation.feasible) {
        const bursts = r.aura?.events.filter(e => e.skill === '11495-4-0-0');
        const stacks = r.rows.filter(row => row.hit.id === '11495-4-0-0').map(row => row.hit.stacks);
        results.push({ config: candidate.config, total: r.total, dps: r.dps, mainDps: r.mainDps, stacks,
          duration: r.duration, bursts: teamBursts(candidate.config),
          ice: bursts && bursts.filter(e => e.before === 'Cryo').length });
      }
      yield { phase: 'verify', done: index + 1, total: finalists.length, valid };
    }
    results.sort(compare);
    return { count: pool.length, valid, duplicates, results };
  }

  N.queenPlanner = { makeScorer, candidates, search };
})();
