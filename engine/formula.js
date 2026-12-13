// Percentages in the model are percentage points. Round only at display time.
(() => {
  'use strict';
  const N = globalThis.Nahida ||= {};
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const num = (v, fallback = 0) => v != null && v !== '' && Number.isFinite(+v) ? +v : fallback;
  const pct = value => Math.max(0, 1 + num(value) / 100);
  const elements = { Pyro: '火', Hydro: '水', Anemo: '风', Electro: '雷', Dendro: '草', Cryo: '冰', Geo: '岩', Physical: '物理' };
  const kinds = { normal: '普通攻击', charged: '重击', plunge: '下落攻击', skill: '元素战技', burst: '元素爆发', other: '其他' };
  const reactions = {
    none:           { name: '不触发反应', type: 'direct' },
    vaporize:       { name: '蒸发', type: 'amplify', by: { Pyro: 1.5, Hydro: 2 } },
    melt:           { name: '融化', type: 'amplify', by: { Pyro: 2, Cryo: 1.5 } },
    aggravate:      { name: '超激化', type: 'add', by: { Electro: 1.15 } },
    spread:         { name: '蔓激化', type: 'add', by: { Dendro: 1.25 } },
    overload:       { name: '超载', type: 'transform', factor: 2.75, res: 'Pyro', from: ['Electro', 'Pyro'] },
    electroCharged: { name: '感电', type: 'transform', factor: 2, res: 'Electro', from: ['Hydro', 'Electro'] },
    superconduct:   { name: '超导', type: 'transform', factor: 1.5, res: 'Cryo', from: ['Cryo', 'Electro'] },
    swirl:          { name: '扩散', type: 'transform', factor: 0.6, from: ['Anemo'] },
    burning:        { name: '燃烧', type: 'transform', factor: 0.25, res: 'Pyro', from: ['Dendro', 'Pyro'] },
    bloom:          { name: '绽放', type: 'transform', factor: 2, res: 'Dendro', from: ['Dendro', 'Hydro'] },
    hyperbloom:     { name: '超绽放', type: 'transform', factor: 3, res: 'Dendro', from: ['Electro'] },
    burgeon:        { name: '烈绽放', type: 'transform', factor: 3, res: 'Dendro', from: ['Pyro'] },
    shatter:        { name: '碎冰', type: 'transform', factor: 3, res: 'Physical', from: ['Physical', 'Geo', 'Cryo', 'Electro', 'Hydro', 'Pyro', 'Anemo', 'Dendro'] },
    lunarCharged:   { name: '月感电直伤', type: 'special', factor: 3, res: 'Electro' },
    lunarBloom:     { name: '月绽放直伤', type: 'special', factor: 1, res: 'Dendro' },
    lunarCrystallize: { name: '月结晶直伤', type: 'special', factor: 1.6, res: 'Geo' },
    stellarConduct: { name: '星超导直伤', type: 'special', factor: 1 },
    stellarSwirl:   { name: '星扩散直伤', type: 'special', factor: 1 }
  };

  // Player reaction constants at 1–90 (Genshin SRI) and 95/100 (HoYoWiki + KQM).
  // Character ascension beyond 90 occurs in steps of five.
  const levels = [
    0, 17.165, 18.535, 19.904, 21.274, 22.645, 24.649, 26.640, 28.868, 31.367, 34.143,
    37.201, 40.659, 44.446, 48.563, 53.748, 59.081, 64.420, 69.724, 75.123, 80.584,
    86.112, 91.703, 97.244, 102.812, 108.409, 113.201, 118.102, 122.979, 129.727, 136.292,
    142.670, 149.029, 155.416, 161.825, 169.106, 176.518, 184.072, 191.709, 199.556, 207.382,
    215.398, 224.165, 233.502, 243.350, 256.063, 268.543, 281.526, 295.013, 309.067, 323.601,
    336.757, 350.530, 364.482, 378.619, 398.600, 416.398, 434.386, 452.951, 472.606, 492.884,
    513.568, 539.103, 565.510, 592.538, 624.443, 651.470, 679.496, 707.794, 736.671, 765.640,
    794.773, 824.677, 851.157, 877.742, 914.229, 946.746, 979.411, 1011.223, 1044.791, 1077.443,
    1109.997, 1142.976, 1176.369, 1210.184, 1253.835, 1288.952, 1325.484, 1363.456, 1405.097, 1446.853
  ];
  levels[95] = 1561.47;
  levels[100] = 1674.81;

  function available(element, special = false) {
    return Object.keys(reactions).filter(key => {
      const rule = reactions[key];
      return key === 'none' || rule.from?.includes(element) || rule.by?.[element] ||
        (special && rule.type === 'special');
    });
  }

  function resist(value) {
    const r = value / 100;
    return r < 0 ? 1 - r / 2 : r < 0.75 ? 1 - r : 1 / (1 + 4 * r);
  }

  function defense(level, enemyLevel, defShred, ignore) {
    const reduced = (1 - Math.min(0.9, defShred / 100)) * (1 - clamp(ignore / 100, 0, 1));
    return (level + 100) / (level + 100 + (enemyLevel + 100) * reduced);
  }

  function rawResistance(enemy, panel, element) {
    return num(enemy.resists?.[element], num(enemy.res, 10)) - num(panel.shred) - num(panel[element + 'Shred']);
  }

  function reactionElement(key, element, swirlElement) {
    if (key === 'swirl') return ['Pyro', 'Hydro', 'Electro', 'Cryo'].includes(swirlElement) ? swirlElement : 'Pyro';
    return reactions[key]?.res || element;
  }

  function damage(hit, p, enemy, level, trial) {
    const { kind, element, rates } = hit;
    const rule = reactions[hit.reaction] || reactions.none;
    const special = rule.type === 'special';
    const transform = rule.type === 'transform';
    const onlyReaction = transform && hit.onlyReaction;
    const em = Math.max(0, num(p.em));
    const hits = hit.hits;
    const procs = ['direct', 'special'].includes(rule.type) ? 0
      : clamp(num(hit.procs, 1), 0, transform ? 999 : hits);
    const cr = clamp(num(p.cr), 0, 100) / 100;
    const cd = Math.max(0, num(p.cd)) / 100;
    const crit = 1 + cr * cd;
    const normalRes = rawResistance(enemy, p, special ? hit.reactionElement : element);
    const res = resist(normalRes);
    const def = special ? 1 : defense(level, num(enemy.level, 100), num(p.defShred), num(p.ignore));
    const bonus = special ? 1 : pct(num(p.dmg) + num(p[element]) + num(p[kind]) +
      (element === 'Physical' ? 0 : num(p.elemental)));
    const power = pct(p.power);
    const elevation = pct(p.elevation);
    const contribution = trial ? null : {};
    let talent = num(rates.flat);
    for (const stat of ['atk', 'hp', 'def', 'em']) {
      const rate = num(rates[stat]) + num(p[stat + 'Rate']);
      if (rate) {
        const base = rate * num(p[stat]) / 100;
        talent += base;
        if (contribution) contribution[stat] = base;
      }
    }
    const levelFactor = levels[level];
    let multiplier = rule.by?.[element] ?? rule.factor ?? 1;
    if (hit.reaction === 'stellarConduct' && hit.stacks > 0) multiplier = 1.4 + Math.min(12, hit.stacks) * 0.05;
    const mastery = {
      direct: 0, add: 5 * em / (1200 + em), amplify: 2.78 * em / (1400 + em),
      transform: 16 * em / (2000 + em), special: 6 * em / (2000 + em)
    }[rule.type];
    const reactionBonus = Math.max(0, 1 + mastery + num(p.reaction) / 100);
    const amplification = rule.type === 'amplify' ? multiplier * reactionBonus : 1;
    const additive = rule.type === 'add' ? multiplier * levelFactor * reactionBonus : 0;
    const specialFactor = special ? multiplier * pct(p.specialBase) * reactionBonus : 1;
    const flat = special ? num(p.specialFlat) : num(p.flat);
    const base = Math.max(0, talent * power * specialFactor + flat);
    const directFactor = bonus * res * def * elevation;
    // A multi-hit cast can have fewer elemental applications than hits.
    const weightedBase = base * (hits - procs) + (base + additive) * amplification * procs;
    const directRaw = onlyReaction || hit.locked ? 0 : (transform ? base * hits : weightedBase) * directFactor;
    const transformRes = rawResistance(enemy, p, hit.reactionElement);
    const transformBase = transform ? Math.max(0, levelFactor * multiplier * reactionBonus + num(p.transformFlat)) : 0;
    const transformRaw = hit.locked ? 0 : transformBase * resist(transformRes) * procs;
    const tcr = clamp(num(p.transformCr), 0, 100) / 100;
    const tcd = tcr > 0 ? Math.max(0, num(p.transformCd)) / 100 : 0;
    const direct = directRaw * crit;
    const extra = transformRaw * (1 + tcr * tcd);
    const expected = direct + extra;
    if (trial) {
      trial.raw = directRaw;
      trial.extra = extra;
      trial.cr = p.cr;
      trial.cd = p.cd;
      return expected;
    }
    return {
      expected, direct, extra, nonCrit: directRaw + transformRaw,
      critical: directRaw * (1 + cd) + transformRaw * (1 + tcd),
      factors: { contribution, talent, levelFactor, power, flat, base, additive, amplification, bonus,
        def, res, normalRes, elevation, crit, cr, cd, procs, hits, multiplier, mastery, reactionBonus,
        specialFactor, special, transform, onlyReaction, transformBase, transformRes, tcr, tcd }
    };
  }

  Object.assign(N, { clamp, num, elements, kinds, reactions, levels, available, resist, defense, reactionElement, damage });
})();
