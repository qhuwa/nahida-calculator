// Prepare a hit once for many artifact trials. Party membership, buffs and
// switches stay fixed. Only conversions whose inputs move have to run again.
(() => {
  'use strict';
  const N = globalThis.Nahida;
  const attributes = ['atk', 'hp', 'def', 'em', 'er', 'heal', 'atkPct', 'hpPct', 'defPct'];
  const baseStats = { atk: 'baseAtk', hp: 'baseHp', def: 'baseDef' };
  const value = term => typeof term === 'function' ? term() : term;

  function projectHit(state, row, count, history) {
    const trace = { rules: [] };
    const { team, lead, hit } = N.evaluate(state, row, count, { mains: [], sub: {} }, trace, history);
    const { sources } = trace;
    const steps = [];
    let trial = {};
    const overflow = lead.name === '胡桃' && lead.qixuan && lead.options['char.saved']?.value &&
      N.accordFor(team).minor && lead.config.overrides.cd == null && lead.config.overrides.cr == null;
    const inputs = overflow ? [...attributes, 'cr'] : attributes;
    sources[0].push({ stats: Object.fromEntries(inputs.map(k => [k, () => trial[k] || 0])) });

    // Fold constant terms once per phase. Keep grouped bonuses (highest wins),
    // independent multipliers and combat stat overrides in the same order as
    // updatePanel. The previous phase remains immutable during conversions.
    function panel(member, i) {
      const raw = {}, stats = {}, variable = new Set();
      const terms = new Map(), unique = new Map();
      const put = (k, v) => {
        if (!terms.has(k)) terms.set(k, []);
        terms.get(k).push(v);
      };
      for (const row of sources[i]) {
        for (const [k, v] of Object.entries(row.stats)) {
          if (!row.unique) put(k, v);
          else {
            const id = row.unique + '/' + k;
            if (!unique.has(id)) unique.set(id, { k, values: [] });
            unique.get(id).values.push(v);
          }
        }
      }
      for (const { k, values } of unique.values()) {
        put(k, values.some(v => typeof v === 'function')
          ? () => Math.max(...values.map(value)) : Math.max(...values));
      }
      for (const k of Object.keys(N.statNames)) {
        const list = terms.get(k) || [];
        const sum = () => {
          let total = 0;
          for (const term of list) total = k === 'power'
            ? (100 + total) * (1 + value(term) / 100) - 100 : total + value(term);
          return total;
        };
        raw[k] = sum();
        if (list.some(v => typeof v === 'function')) {
          variable.add(k);
          steps.push(() => { raw[k] = sum(); });
        }
      }
      for (const k of Object.keys(raw)) {
        const base = baseStats[k], pct = k + 'Pct';
        if (base && (variable.has(base) || variable.has(pct))) variable.add(k);
        if (N.finalStats.includes(k) && member.config.overrides[k] != null) {
          variable.delete(k);
          stats[k] = N.num(member.config.overrides[k]);
          if (k === 'em') stats.em = Math.max(0, stats.em);
          continue;
        }
        const assign = base ? () => { stats[k] = Math.max(0, raw[base] * (1 + raw[pct] / 100) + raw[k]); }
          : k === 'em' ? () => { stats.em = Math.max(0, raw.em); }
          : () => { stats[k] = raw[k]; };
        assign();
        if (variable.has(k)) steps.push(assign);
      }
      return { stats, variable };
    }

    // Track reads on the initial pass only. Active effects have fixed targets
    // and labels for a hit. Their amounts are computed by the original rules,
    // including team maxima, caps and saturation at a talent threshold.
    function phase(name) {
      const panels = team.map(panel);
      const reads = new Map();
      const members = team.map((m, i) => {
        const { stats, variable } = panels[i];
        return { ...m, panel: new Proxy(stats, {
          get(target, k) {
            if (variable.has(k)) reads.set(i + '/' + k, () => stats[k]);
            return target[k];
          }
        }) };
      });
      function register(owner, callback) {
        reads.clear();
        const outputs = [];
        let amounts = [];
        let recording = true;
        const add = (label, stats, options = {}) => {
          if ((options.phase || 'base') !== name) return;
          if (recording) outputs.push({ stats, options });
          for (const v of Object.values(stats)) amounts.push(v);
        };
        const run = callback(add);
        run();
        recording = false;
        if (!outputs.length) return;
        const dependencies = [...reads.values()];
        if (dependencies.length) {
          // Most conversions depend on one value, e.g. Nahida's mastery.
          // A bounded lookup avoids rerunning talent code for every crit split.
          const cache = new Map();
          steps.push(() => {
            const key = dependencies.length === 1 ? dependencies[0]() : dependencies.map(read => read()).join('/');
            const prior = cache.get(key);
            if (prior) { amounts = prior; return; }
            amounts = [];
            run();
            if (cache.size < 2048) cache.set(key, amounts);
          });
        }
        let offset = 0;
        for (const { stats, options } of outputs) {
          const terms = {};
          for (const k of Object.keys(stats)) {
            const index = offset++;
            terms[k] = dependencies.length ? () => amounts[index] : amounts[index];
          }
          for (const m of N.effectTargets(members, owner, options.target)) {
            sources[members.indexOf(m)].push({ stats: terms, unique: options.unique });
          }
        }
      }
      if (name === 'final' && trace.moon) {
        const provider = members[team.indexOf(trace.moon)];
        register(provider, add => () => add('', { reaction: N.moonBonus(provider) }, { target: 'lead', phase: name }));
      }
      for (const rule of trace.rules) {
        const owner = members[team.indexOf(rule.args.owner)];
        const read = (id, label, initial) => owner.options[rule.key + '.' + id]?.value ?? initial;
        const callback = add => {
          const args = { ...rule.args, owner, team: members, lead: members[0], phase: name, add,
            opt: read, pick: read, note: () => {} };
          return () => rule.apply(args);
        };
        register(owner, callback);
      }
      for (let i = 0; i < members.length; i++) members[i].panel = panels[i].stats;
    }

    phase('convert');
    phase('final');
    const output = panel(lead, 0).stats;
    const element = hit.element;
    const canCrit = lead.config.overrides.cr == null;
    const canDmg = lead.config.overrides.cd == null;
    // Hu Tao C6 needs crit rate before the final conversion phase.
    function score(input, trialResult) {
      trial = input;
      for (const step of steps) step();
      const cr = output.cr, cd = output.cd, bonus = output[element];
      if (canCrit && !overflow) output.cr += input.cr || 0;
      if (canDmg) output.cd += input.cd || 0;
      output[element] += input[element] || 0;
      const result = N.damage(hit, output, state.enemy, lead.level, trialResult);
      if (trialResult) trialResult.overflow = overflow;
      output.cr = cr;
      output.cd = cd;
      output[element] = bonus;
      return result;
    }
    return { hit, count, score, baseAtk: output.baseAtk, baseHp: output.baseHp, baseDef: output.baseDef };
  }

  Object.assign(N, { projectHit });
})();
