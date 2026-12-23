// 女皇5金无奥.mp4. Seconds on the dummy, not the media clock.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const party = ['10000149', '10000147', '10000148', '10000039'];
  const [queen, danica, alyosha, diona] = party;
  const cuts = [0, 19.1, 40.55, 61.35, 82.3, 103.45, 119.88];
  // Hold E, pre-Q N3, Q, three N3s, execution 1, N3, execution 2, N3,
  // execution 3, N3. Only the first normal after execution 2 fits in round 6.
  const attacks = [
    [5.28, 5.49, 8.37, 8.52, 9.87, 11.19, 12.75, 13.02, 14.43, 14.88, 17.13, 17.70],
    [26.55, 26.73, 29.61, 29.70, 31.05, 32.40, 33.93, 34.26, 35.76, 36.21, 38.52, 39.15],
    [47.28, 47.49, 50.37, 50.49, 51.87, 53.19, 54.75, 55.02, 56.46, 56.94, 59.28, 59.88],
    [68.04, 68.25, 71.10, 71.31, 72.63, 74.04, 75.60, 75.93, 77.40, 77.94, 80.28, 80.91],
    [88.95, 89.13, 92.19, 92.31, 93.69, 95.13, 96.78, 97.11, 98.58, 99.12, 101.49, 102.03],
    [110.01, 110.19, 113.10, 113.22, 114.63, 115.98, 117.60, 117.84, 119.28, 119.88]
  ];
  const fields = [
    [0, 0], [3.99, 1], [8.15, 9], [20.1, 6], [28.7, 10], [31.8, 8], [36.1, 10], [39.95, 9],
    [44.1, 9], [48.55, 10], [52.06, 7], [55.9, 10], [60.1, 8], [64.1, 7], [68.04, 10],
    [79.1, 8], [83.25, 9], [87, 10], [91.9, 8], [95.85, 10], [104, 8], [112.1, 11], [116.25, 7]
  ];
  const shields = [null, 19.53, 40.98, 61.71, 82.68, 103.86];
  const strikes = [null, 21.51, 42.96, 63.72, 84.66, 105.87];
  const anchors = [
    1.14, 4.11, 5.88, 8.52, 9.99, 11.55, 13.14, 15, 17.28,
    21.78, 24.78, 26.64, 29.79, 31.47, 33.03, 34.71, 36.36, 38.67, 40.29,
    43.56, 45.54, 47.37, 50.55, 52.26, 54.24, 56.10, 58.05, 60.03,
    64.32, 66.24, 68.13, 71.22, 73.05, 74.64, 76.41, 78.06, 80.43, 82.05,
    85.26, 87.15, 89.01, 92.37, 94.11, 95.79, 97.53, 99.27, 101.64,
    106.35, 108.21, 110.10, 113.28, 115.08, 117.09, 118.92
  ];
  const hunt = [1.05, 21.96, 43.47, 64.17, 85.17, 106.26];
  const pulses = [3.63, 24.21, 44.94, 65.67, 86.76, 107.76];
  // The clock advances in ~30 ms steps. Across ten waves a fixed 2.01 s
  // interval can put the last hit on the wrong side of a coordinated attack.
  const pulseHits = [
    [3.63,5.64,7.65,9.66,11.64,13.65,15.66,17.67,19.68,21.69],
    [24.21,26.22,28.17,30.18,32.16,34.17,36.18,38.19,40.17,42.21],
    [44.94,46.95,48.93,50.94,52.95,54.93,56.91,58.95,60.99,62.97],
    [65.67,67.71,69.66,71.67,73.65,75.66,77.70,79.71,81.72,83.70],
    [86.76,88.74,90.72,92.73,94.74,96.75,98.76,100.74,102.78,104.79],
    [107.76,109.74,111.72,113.73,115.74,117.75,119.76]
  ];
  const normalIce = [
    [5.73,8.76,10.11,11.43,13.32,15.18,18.00], [27.00,29.97,31.29,32.64,34.56,36.51,39.45],
    [47.76,50.79,52.11,53.40,55.32,57.24,60.18], [68.52,71.55,72.93,74.25,76.23,78.24,81.18],
    [89.40,92.58,93.93,95.40,97.41,99.42,102.30], [110.46,113.46,114.90,116.25,118.08]
  ];
  const execution = [
    [12.27,12.36,12.45,12.54,12.66], [33.42,33.54,33.63,33.75,33.84],
    [54.24,54.36,54.45,54.57,54.66], [75.15,75.24,75.33,75.42,75.51],
    [96.30,96.39,96.48,96.57,96.66], [117.09,117.21,117.30,117.42,117.51]
  ];
  const claws = [3.99, 24.66, 45.39, 66.12, 87.06, 108.09];
  const drinks = [null, 25.86, 46.59, 67.35, 88.26, 109.32];
  const clawOffsets = [[0,0,.09,.09,.09], [0,.03,.09,.09,.09], [0,0,.03,.03,.03],
    [0,0,.06,.06,.06], [0,.06,.06,.09,.09], [0,.06,.12,.12,.12]];
  const follow = [
    [4.26, 8.88, 13.23, 18.09], [24.96, 29.97, 33.54, 38.28],
    [45.63, 49.05, 53.55, 57.39], [66.39, 69.78, 74.40, 78.36],
    [87.30, 90.87, 95.52, 99.66], [108.33, 111.87, 116.34]
  ];
  const pawDelay = [[.06,.06,.09,.06], [.03,.03,.06,.03], [.06,.03,0,.03],
    [.03,.06,.03,.03], [.03,.03,.06,.03], [.09,.03,.09]];
  const drinkHits = [[],
    [27.87,29.85,31.83,33.84,35.85,37.86], [48.57,50.58,52.56,54.57,56.58,58.59],
    [69.33,71.31,73.29,75.30,77.31,79.35], [90.27,92.28,94.29,96.27,98.25,100.29],
    [111.30,113.31,115.29,117.30,119.34]
  ];
  // Estimate expiry from ATK changes and the same hit before/after each change.
  // Diona refreshes the set in round 2. Her weapon has a separate lockout.
  const noblesseEnd = [14.95, 35.7, 55.46, 77.34, 98.43, 119.14];
  const bowStart = follow.map(group => group[0]);
  const bowEnd = [16.25, 37.6, 58.32, 79.07, 99.76, 120.3];
  const hearthEnd = [16.25, 41.6, 58.32, 79.07, 99.76, 120.3];
  const drinkEnd = [0, 40.02, 60.72, 81.67, 102.45, 123];
  const during = (time, starts, ends) => starts.some((start, i) => start != null && time >= start && time < ends[i]);
  const fieldAt = t => fields.findLast(([time]) => time <= t)[1];

  N.anastasyaDionaExample = function (round = 0, crowned = false) {
    const state = N.defaultState();
    const start = round ? cuts[round - 1] : 0, end = round ? cuts[round] : cuts.at(-1);
    state.party = [...party];
    state.builds = {};
    state.enemy.level = 110;
    state.combat.duration = +(end - start).toFixed(2);
    state.combat.cryo = 'simulate';
    if (start) {
      state.combat.auraStart = start;
      state.combat.auraInitial = 'carry';
      state.combat.auraSeed = N.simulateAura(N.anastasyaDionaExample(0, crowned).state, start);
    }
    // Equivalent gear inferred from HUD stats. The recording has no gear showcase.
    function equip(id, level, cons, weaponId, refine, set, mains, E, Q, artifactTotals) {
      const b = N.newBuild(id, id === queen ? 'lead' : 'support');
      b.optimize.mode = 'manual';
      state.builds[id] = Object.assign(b, { level, cons, weaponId, weaponLevel: 90, refinements: { [weaponId]: refine },
        sets: [set, set], mains, sub: {}, artifactTotals, talents: { A: 1, E, Q }, mode: 'axis', axis: [] });
    }
    equip(queen, 90, 2, '15517', 1, '15046', ['atkPct', 'atkPct', 'cd'], 10, crowned ? 10 : 7,
      { hp: 5819.25, atk: 1638.15, def: 105.56, cr: 65.71, cd: 101, er: 13.59, em: 62.93 });
    equip(danica, 90, 0, '12426', 5, '15017', ['atkPct', 'atkPct', 'atkPct'], 6, 10,
      { hp: 5995.72, atk: 1847.56, def: 121.40, cr: 30.33, cd: 27.20, er: 74.47 });
    equip(alyosha, 80, 6, '13407', 5, '15007', ['er', 'atkPct', 'cr'], 10, 1,
      { hp: 7289.05, atk: 674.87, def: 505.46, cr: 68.43, cd: 6.22, er: 91.94 });
    equip(diona, 89, 6, '15437', 3, '15048', ['er', 'hpPct', 'cr'], 9, 7,
      { hp: 10739.84, atk: 574.69, def: 20.83, cr: 31.49, cd: 55.17, er: 119.81 });
    Object.assign(state.builds[diona], { weaponLevel: 40, weaponBefore: true });

    const times = new Map();
    function hit(id, skill, time, label, off = false, count = 1) {
      const t = +time.toFixed(2);
      if (t < start || t > end || (t === end && end < cuts.at(-1))) return;
      const i = Math.min(5, cuts.findLastIndex(x => x <= t));
      const row = N.newRow(D.characters[id], skill);
      row.hitTime = t;
      if (id === diona && [29.97, 33.54, 87.06, 108.09, 99.66].includes(t)) row.hitOrder = -1;
      if (skill === '11475-0-1-0' || skill === '11475-2-1-0' || id === danica && t === 8.52) row.hitOrder = -1;
      row.name = '第' + (i + 1) + '轮 · ' + t.toFixed(2) + 's · ' + label;
      row.offField = off;
      row.count = count;
      row.stacks = fieldAt(t);
      row.stellarField = t >= claws[0];
      N.setIndependent(state, row, true);
      const opts = row.localOptions, q = attacks[i][2];
      opts[queen] = { 'char.mode': t >= attacks[0][0] ? 'glory' : 'none',
        'char.sealed': id === queen && t >= q ? 3 : 0, 'w15517.active': true };
      if (id !== queen) opts[queen]['char.shared'] = attacks.some(a => t >= a[2] && t < a[6] + 7.6);
      opts[danica] = { 'char.mode': t >= shields[1] ? 'guard' : 'none', 'char.anchor': true,
        'char.burst': t >= strikes[1] + .5, 'char.glow': row.stellarField,
        'set15017.active': anchors.some(a => t > a && t <= a + 3) || t === q ||
          (t > q && t <= attacks[i][3] && i !== 4) };
      opts[alyosha] = { 'char.stacks': t < hunt[0] ? 0 : 2,
        'set15007.active': pulses.some((p, j) => t >= p - .6 && t < noblesseEnd[j]) };
      opts[diona] = { 'char.burst': during(t, drinks, drinkEnd), 'char.glow': row.stellarField,
        'w15437.active': during(t, bowStart, bowEnd),
        'set15048.active': during(t, claws, hearthEnd) };
      times.set(row, t);
      state.builds[id].axis.push(row);
      return row;
    }

    attacks.forEach(([e, pre, q, n1, n2, n3, first, n4, second, n5, third, n6], i) => {
      let sequence = 0;
      function normal(t, label) {
        hit(queen, '11492-9-0-0', t, label + ' · A1');
        const ice = hit(queen, '11492-5-0-0', normalIce[i][sequence++], label + ' · A2 冰伤');
        if (ice) ice.hits = 1;
        hit(queen, '11492-10-0-0', t + .51, label + ' · A2 星超导');
        hit(queen, '11492-11-0-0', t + .96, label + ' · A3');
      }
      hit(queen, '11492-1-0-0', e, '长按 E');
      normal(pre, '开大前');
      hit(queen, '11495-4-0-0', q, 'Q 永夜将明');
      [n1, n2, n3].forEach((n, j) => normal(n, '第' + (j + 1) + '组'));
      const ticks = execution[i];
      const ice = hit(queen, '11495-5-0-0', ticks[0], '裁灭一段 · 五次冰伤');
      if (ice) ice.hitOffsets = ticks.map(t => +(t - ticks[0]).toFixed(2));
      hit(queen, '11495-6-0-0', first, '裁灭一段 · 星超导');
      normal(n4, '裁灭一段后');
      hit(queen, '11495-7-0-0', second, '裁灭二段');
      if (third) {
        normal(n5, '裁灭二段后');
        hit(queen, '11495-8-0-0', third, '裁灭三段');
        normal(n6, '裁灭三段后');
      } else hit(queen, '11492-9-0-0', n5, '收尾 · A1');

      if (i) {
        hit(danica, '11472-1-0-0', shields[i], '登场 · 护持之志');
        const last = [0,22.53,43.98,64.68,85.71,106.86][i];
        const middle = [null, [21.66,21.78,22.02], [43.08,43.23,43.44], [63.84,63.96,64.23],
          [84.81,84.93,85.17], [105.99,106.14,106.32]][i];
        ['0-0', '0-1', '1-0', '2-0', '2-1'].forEach((part, k) => {
          const v = hit(danica, '11475-' + part + '-0', [strikes[i],strikes[i],middle[0],last,last][k], 'Q 净世卫仪', k >= 3);
          if (k === 2 && v) v.hitOffsets = middle.map(t => +(t - middle[0]).toFixed(2));
        });
      }
      hit(alyosha, '11482-0-0-0', hunt[i], '点按 E');
      if (i < 2) hit(alyosha, '11481-0-0-0', i ? 22.41 : 1.74, '普攻一段');
      if (!i) hit(alyosha, '11481-1-0-0', 2.13, '普攻二段');
      for (const wave of pulseHits[i]) {
        for (const k of [0, 1]) {
          const pulse = wave + k * .63;
          const v = hit(alyosha, '11485-' + k + '-0-0', pulse, k ? '图加林' : '轰霆猎场', true);
          if (!v) continue;
          v.localOptions[queen]['char.mode'] = i ? 'glory' : 'none';
          v.localOptions[queen]['char.shared'] = false;
          v.localOptions[alyosha]['char.snapshot'] = !!i;
          v.localOptions[danica]['set15017.active'] = true;
          v.localOptions[alyosha]['set15007.active'] = true;
          v.localOptions[danica]['char.burst'] = !!i;
          v.stacks = fieldAt(pulses[i]);
        }
      }
      const paws = hit(diona, '10392-0-0-0', claws[i], '长按 E · 五枚猫爪', false, 5);
      if (paws) paws.hitOffsets = clawOffsets[i];
      follow[i].forEach((t, j) => {
        const v = hit(diona, '10392-0-0-0', t, '珍选秘藏 · 协同三爪', true, 3);
        if (v) v.hitOffsets = [0, pawDelay[i][j], pawDelay[i][j]];
      });
      if (i) {
        hit(diona, '10395-0-0-0', drinks[i], 'Q 最烈特调');
        for (const t of drinkHits[i]) hit(diona, '10395-1-0-0', t, '最烈特调 · 领域持续伤害', true);
      }
    });
    for (const t of anchors) hit(danica, '11472-3-0-0', t, '准雷定锚协同', true);
    for (const id of party) state.builds[id].axis.sort((a, b) => times.get(a) - times.get(b));
    return { format: 'nahida-1', name: '女皇五金无奥 · ' + (crowned ? '女皇满天赋' : '录像天赋') +
      ' · ' + (round ? '第' + round + '轮' : '完整六轮'), state };
  };
})();
