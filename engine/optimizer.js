// Optimize the active character for one hit or the weighted sum of a custom axis.
(() => {
  'use strict';
  const N = globalThis.Nahida;
  const { rollValues: unit, mainStats, int } = N;
  const plans = new Map();

  function cacheKey(state, aura) {
    const members = state.party.map((id, i) => {
      if (!id) return null;
      const { savedAxis, single, axis, mode, damageEnabled, optimize, sub, mains, otherGear, ...gear } = state.builds[id];
      return i === 0 ? [id, gear, optimize, mains, mode, mode === 'axis' ? axis : single] : [id, gear, mains, sub];
    });
    // A teammate's timing or ICD can change the optimal crit distribution.
    const coverage = aura?.rows && N.editableRows(state.builds[state.party[0]]).map(r => aura.rows.get(r)?.fraction);
    return JSON.stringify([members, state.enemy, state.combat, state.tweaks, coverage]);
  }

  function totalStats(mains, sub) {
    const result = { ...sub };
    for (const k of mains) result[k] = (result[k] || 0) + mainStats[k];
    return result;
  }

  function amounts(rolls) {
    return Object.fromEntries(Object.entries(rolls).filter(([, n]) => n > 0)
      .map(([k, n]) => [k, Math.round(unit[k] * n * 100) / 100]));
  }

  // Remove attributes that cannot affect this hit. Test both ends of other
  // attributes' domains to include secondary conversions and capped bonuses.
  function candidates(rows, build) {
    const maxima = {};
    for (const k of [...N.subStats, 'heal']) {
      maxima[k] = (unit[k] || 0) * 30 + N.mains.filter(list => list.includes(k)).length * (mainStats[k] || 0);
    }
    const useful = new Set();
    for (const r of rows) {
      const high = {};
      const upper = r.score(maxima, high);
      const test = input => r.score(input, {});
      if (high.raw > 0 && N.reactions[r.hit.reaction].type !== 'special') useful.add(r.hit.element);
      for (const key of Object.keys(maxima)) {
        if (useful.has(key) || build.overrides[key] != null) continue;
        const others = { ...maxima, [key]: 0 };
        const low = { cr: maxima.cr, cd: maxima.cd, [key]: 0 };
        if (upper > test(others) || test({ ...low, [key]: maxima[key] }) > test(low)) useful.add(key);
      }
    }
    // A conversion cap can hide the weaker member of a pair in a probe.
    // Keep it for distributions that exhaust the stronger stat's slots.
    for (const k of ['atk', 'def', 'hp']) {
      if (useful.has(k) || useful.has(k + 'Pct')) {
        useful.add(k);
        useful.add(k + 'Pct');
      }
    }
    return useful;
  }

  function mainChoices(build, useful) {
    const slots = N.mains.map((keys, i) => {
      const fixed = build.optimize.locks[i];
      if (keys.includes(fixed)) return [fixed];
      const possible = keys.filter(k => useful.has(k));
      return possible.length ? possible : [build.mains[i]];
    });
    const choices = new Map();
    for (const s of slots[0]) for (const g of slots[1]) for (const c of slots[2]) {
      const mains = [s, g, c], key = [...mains].sort().join('/');
      // A permutation has the same main totals and substat capacities.
      if (!choices.has(key)) choices.set(key, mains);
    }
    return [...choices.values()];
  }

  // Percent and flat rolls enter the same combat stat. Use the stronger one
  // first, keeping every weaker split that frees a shared upgrade. If rows
  // disagree about which is stronger, keep both as independent dimensions.
  function groupsFor(rows, useful) {
    const groups = [];
    for (const k of ['em', 'er']) if (useful.has(k)) groups.push([k]);
    for (const k of ['atk', 'hp', 'def']) {
      const pct = k + 'Pct', base = 'base' + k[0].toUpperCase() + k.slice(1);
      const pair = [pct, k].filter(key => useful.has(key));
      if (!pair.length) continue;
      const stronger = rows.map(r => r[base] * unit[pct] / 100 >= unit[k]);
      if (pair.length === 1 || stronger.every(Boolean)) groups.push(pair);
      else if (!stronger.some(Boolean)) groups.push(pair.reverse());
      else groups.push([pct], [k]);
    }
    return groups;
  }

  function splits(group, capacity, budget) {
    const [k, alt] = group;
    const a = capacity[k], b = alt ? capacity[alt] : 0;
    const choices = [];
    for (let n = 0; n <= Math.min(budget, 6 * (a + b)); n++) {
      const list = [];
      let cost = Infinity;
      for (let x = Math.min(6 * a, n); x >= Math.max(0, n - 6 * b); x--) {
        const y = n - x;
        const upgrades = Math.max(0, x - a) + Math.max(0, y - b);
        if (upgrades >= cost) {
          // A dominated split can resolve the 45-roll exception only
          // where the preceding pair filled every initial slot.
          if (budget === 45 && b && y === b + 1 && (x + 1 === a || (a === 4 && x === 23))) {
            list.push({ x, y, upgrades });
          }
          break;
        }
        if (upgrades <= 25) list.push({ x, y, upgrades });
        cost = upgrades;
      }
      if (!list.length) break;
      choices.push(list);
    }
    return { k, alt, choices };
  }

  const better = (score, top) => score > top + Math.max(1, Math.abs(top)) * 1e-12;
  function search(state, build, aura) {
    const budget = int(build.optimize.budget, 0, 45, 35);
    const actions = N.mapActions(build, true, (item, count, history, cryo) =>
      count ? N.projectHit(N.withCryo(state, cryo), item, count, history) : null,
    aura, (dry, ice, info) => ({ dry, ice, fraction: info.fraction }));
    const weights = new Map();
    const add = (row, f) => {
      if (row && f && !row.hit.locked) weights.set(row, (weights.get(row) || 0) + row.count * f);
    };
    for (const action of actions) {
      if (action?.ice) { add(action.ice, action.fraction); add(action.dry, 1 - action.fraction); }
      else add(action, 1);
    }
    const rows = [...weights].map(([row, count]) => ({ ...row, count }));
    const useful = candidates(rows, build);
    // Silver Day restores flat energy. Credit the four-roll allowance once,
    // without adding fictitious ER to the panel or exceeding the roll budget.
    const reserve = state.party[0] === '10000149' && build.optimize.queenEnergy !== false &&
      build.weaponId !== '15517' && build.optimize.locks[0] !== 'er' ? Math.min(4, budget) : 0;
    const groups = groupsFor(rows, useful);
    if (reserve && !useful.has('er')) groups.push(['er']);
    const monotone = rows.every(r => !['atk', 'def', 'hp', 'em'].some(k =>
      r.hit.rates[k] < 0 || state.tweaks[k + 'Rate'] < 0 || r.hit.mods?.[k + 'Rate'] < 0 ||
      build.buffs[k + 'Rate'] < 0 || state.party.slice(1).some(id => id && state.builds[id].mainBuffs[k + 'Rate'] < 0)));
    const choices = mainChoices(build, useful);
    let best = -1, bestMains, bestRolls;
    const results = rows.map(() => ({}));
    let crBest = 0, cdBest = 0;
    // For fixed non-crit stats enumerate the exact legal integer splits. Clipping
    // happens per hit, so different crit buffs in the axis are respected.
    function bestCrit(input, a, b, remaining, room, allowed) {
      const maxC = Math.min(a * 6, a + room), maxD = Math.min(b * 6, b + room);
      const n = Math.min(remaining, maxC + maxD, a + b + room);
      let fixed = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = results[i];
        rows[i].score(input, r);
        r.raw *= rows[i].count;
        fixed += r.extra * rows[i].count + r.raw;
      }
      let top = -1;
      for (let c = Math.max(0, n - maxD); c <= Math.min(maxC, n); c++) {
        const d = n - c;
        if (allowed && !allowed(c, d)) continue;
        let total = fixed;
        for (const r of results) {
          const cr = r.cr + c * unit.cr;
          // The projection already includes conversion from the circlet.
          const extra = r.overflow ? 1.5 * (N.clamp(cr, 100, 200) - N.clamp(r.cr, 100, 200)) : 0;
          total += r.raw * Math.max(0, Math.min(100, cr)) * Math.max(0, r.cd + d * unit.cd + extra) * 0.0001;
        }
        if (total > top) { top = total; crBest = c; cdBest = d; }
      }
      return top;
    }

    for (const mains of choices) {
      const capacity = N.rollCapacity(mains);
      const a = useful.has('cr') ? capacity.cr : 0, b = useful.has('cd') ? capacity.cd : 0;
      const stats = totalStats(mains, {});
      const input = { ...stats }, rolls = {};
      const axes = groups.map(pair => splits(pair, capacity, budget));
      function set(g, entry) {
        input[g.k] = (stats[g.k] || 0) + unit[g.k] * entry.x;
        rolls[g.k] = entry.x;
        if (g.alt) {
          input[g.alt] = (stats[g.alt] || 0) + unit[g.alt] * entry.y;
          rolls[g.alt] = entry.y;
        }
      }
      function accept(score, remaining, room) {
        if (!better(score, best)) return;
        rolls.cr = crBest;
        rolls.cd = cdBest;
        if (!N.canRoll(capacity, rolls)) {
          // At 45 rolls one exceptional shape leaves a fifth initial
          // substat on a single piece. Check the other crit splits, then
          // the best attainable smaller budget if every split is blocked.
          const legal = (cr, cd) => N.canRoll(capacity, { ...rolls, cr, cd });
          score = bestCrit(input, a, b, remaining, room, legal);
          if (score < 0 && remaining) score = bestCrit(input, a, b, remaining - 1, room);
          if (!better(score, best)) return;
          rolls.cr = crBest;
          rolls.cd = cdBest;
        }
        best = score;
        bestRolls = { ...rolls };
        bestMains = mains;
      }
      function refine(index, remaining, room) {
        if (room < 0) return;
        if (index === axes.length) {
          accept(bestCrit(input, a, b, remaining, room), remaining, room);
          return;
        }
        const g = axes[index];
        for (const option of g.list) {
          if (option.upgrades > room) continue;
          set(g, option);
          refine(index + 1, remaining, room - option.upgrades);
        }
        set(g, g.list[0]);
      }
      // For any box of non-crit allocations, combining its largest possible
      // stats with the crit budget at its lower corner is an upper bound.
      // Split the widest interval until the bound is beaten or the box is a
      // single integer allocation. Never prune by that bound for signed rates.
      for (const g of axes) {
        g.low = g.k === 'er' ? reserve : 0;
        g.high = g.k === 'er' && !useful.has('er') ? reserve : g.choices.length - 1;
        g.cost = g.choices.map(list => Math.min(...list.map(x => x.upgrades)));
      }
      function visit(remaining, room) {
        if (room < 0) return;
        let split, width = 0, exactRoom = 25;
        for (const g of axes) {
          const span = Math.min(remaining, g.high - g.low);
          if (span > width) { split = g; width = span; }
          g.list = g.choices[g.low + span];
          set(g, g.list[0]);
          exactRoom -= g.list[0].upgrades;
        }
        if (monotone || !split) {
          const score = bestCrit(input, a, b, remaining, room);
          if (!better(score, best)) return;
          if (!split) {
            if (budget === 45) refine(0, remaining, 25);
            else if (exactRoom >= Math.max(0, crBest - a) + Math.max(0, cdBest - b)) accept(score, remaining, exactRoom);
            else refine(0, remaining, 25);
            return;
          }
        }
        const { low, high } = split;
        const next = low + Math.ceil(width / 2);
        split.high = next - 1;
        visit(remaining, room);
        split.high = high;
        split.low = next;
        visit(remaining - (next - low), room - (split.cost[next] - split.cost[low]));
        split.low = low;
      }
      visit(budget - reserve, 25);
    }

    // Do not count rolls with no marginal benefit (e.g. capped crit, pure
    // transformative damage or a locked combat stat) as effective rolls.
    for (const k of N.subStats) {
      while (bestRolls[k] > (k === 'er' ? reserve : 0)) {
        bestRolls[k]--;
        const trial = totalStats(bestMains, amounts(bestRolls));
        const score = rows.reduce((sum, r) => sum + r.score(trial, {}) * r.count, 0);
        if (better(best, score)) { bestRolls[k]++; break; }
        best = score;
      }
      if (!bestRolls[k]) delete bestRolls[k];
    }
    const used = Object.values(bestRolls).reduce((sum, n) => sum + n, 0);
    return { mains: bestMains, rolls: bestRolls, sub: amounts(bestRolls), budget, used,
      pieces: N.splitRolls(bestMains, bestRolls), score: best };
  }

  function optimizeArtifacts(state, aura) {
    if (N.enabledRotation(state)) return optimizeArtifacts(N.compileRotation(state).state);
    state = N.timedState(state);
    if (aura === undefined) aura = N.prepareAura(state);
    const key = cacheKey(state, aura);
    if (plans.has(key)) return plans.get(key);
    const plan = search(state, state.builds[state.party[0]], aura);
    // Keep one comparison table, including the largest weapon class.
    if (plans.size >= 96) plans.delete(plans.keys().next().value);
    plans.set(key, plan);
    return plan;
  }
  Object.assign(N, { optimizeArtifacts });
})();
