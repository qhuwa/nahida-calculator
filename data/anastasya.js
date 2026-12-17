// BV1CLmUzVEVP. Times below are on the training dummy's clock, in seconds.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const party = ['10000149', '10000150', '10000147', '10000148'];
  const [queen, odette, danica, alyosha] = party;
  const cuts = [0, 21.8, 40.7, 60.35, 79.75, 98.45, 120];

  // Long E, pre-burst N3, Q, three N3 cancels, E1, N3, E2, N3.
  // E1's five Cryo hits occur once even when two Stellar hits appear in the log.
  const attacks = [
    [9.81, 10.05, 13.08, 13.29, 14.79, 16.20, [17.85], 18.12, 19.59, 20.04],
    [29.28, 29.49, 32.37, 32.58, 34.11, 35.58, [37.41], 37.59, 39.06, 39.57],
    [48.45, 48.69, 51.60, 51.75, 53.22, 54.69, [55.89, 56.43], 56.61, 58.17, 58.68],
    [67.89, 68.10, 71.07, 71.28, 72.75, 74.19, [75.93], 76.08, 77.64, 78.09],
    [86.94, 87.15, 90.03, 90.27, 91.71, 93.12, [94.23, 94.77], 94.98, 96.42, 96.90],
    [105.90, 106.14, 109.17, 109.38, 110.82, 112.20, [113.34, 113.85], 114.09, 115.71, 116.19]
  ];
  // Stack changes read from the HUD and from the same attack at different multipliers.
  const fields = [
    [0, 0], [1.83, 1], [5.85, 5], [9.87, 8], [17.95, 10],
    [22, 8], [25.3, 10], [30.04, 9], [33.8, 7], [38.3, 11],
    [41.9, 7], [46.1, 9], [50, 10], [54.1, 8], [58, 10],
    [62, 9], [66, 10], [67.8, 11], [69.24, 10], [74, 8], [78.25, 11], [81.8, 7],
    [86.4, 10], [90.2, 8], [94.1, 10], [98.2, 11],
    [105.99, 6], [110.1, 9], [114.4, 10], [118.4, 8]
  ];
  // E, special E, then the surviving off-field dance steps. The first E is
  // interrupted by a switch to the Queen to catch particles before returning.
  const dances = [
    [1.83, 4.53, [4.92, 6.27, 8.10, 10.05, 12.18, 14.13, 16.20, 18.15, 20.22, 22.11]],
    [24.84, 26.22, [27.09, 28.95, 31.11, 33.03, 35.13, 36.99, 39.12, 40.98, 43.11]],
    [44.01, 45.42, [46.26, 48.12, 50.25, 52.14, 54.24, 56.10, 58.20, 60.09, 62.22]],
    [63.51, 64.89, [65.73, 67.62, 69.72, 71.67, 73.77, 75.60, 77.76, 79.62, 81.75]],
    [82.53, 83.82, [84.78, 86.67, 88.77, 90.66, 92.79, 94.68, 96.75, 98.61, 100.77]],
    [101.37, 102.72, [103.59, 105.45, 107.58, 109.50, 111.60, 113.46, 115.59, 117.45, 119.58]]
  ];
  // The first transfer happens during the particle catch. Transfer pauses
  // while Odette returns for her special E, then resumes once per second.
  const transfers = [
    [3.18, 5.15, 6.15, 7.15],
    ...[27.03, 46.35, 65.62, 84.70, 103.50].map(t => [t, t + 1, t + 2, t + 3])
  ];
  function transferCount(t) {
    const dance = dances.findLastIndex(([start]) => start <= t);
    if (dance < 0 || t >= dances[dance][0] + 20) return -1;
    return transfers[dance].filter(time => time <= t).length;
  }
  const encore = 'passive-C1-0';
  const encoreName = '共舞结束 · 一命追击';

  // Old copies of this recording saved C0 stacks as manual overrides.
  // Only migrate matching timed rows, leaving custom axes and edits intact.
  function upgradeAnastasyaAxis(id, rows) {
    if (!party.includes(id)) return;
    const hasEncore = id === odette && rows.some(row => row.skill === encore);
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i], opts = row.localOptions?.[odette];
      if (row.odetteTransfers != null || !opts || !row.localOptions[queen] ||
          !Object.hasOwn(opts, 'set15048.active')) continue;
      const match = /^第[1-6]轮 · (\d+\.\d{2})s · /.exec(row.name);
      if (!match) continue;
      const t = Number(match[1]);
      row.odetteTransfers = transferCount(t);
      // The previous recording kept all four transfers through the brief
      // gap between the first reflection expiring and the second summon.
      const n = row.odetteTransfers < 0 ? 4 : row.odetteTransfers;
      const old = t < dances[0][0] ? 0 : id === odette ? 4 - n : n;
      if (opts['char.stacks'] === old) delete opts['char.stacks'];
      if (id === odette && !hasEncore && row.skill === '11502-2-0-0') {
        const proc = N.copy(row);
        Object.assign(proc, N.newRow(D.characters[odette], encore), { count: row.count });
        delete proc.hits;
        delete proc.procs;
        proc.name = match[0] + encoreName;
        rows.splice(i + 1, 0, proc);
      }
    }
  }
  const shields = [5.64, 22.32, 40.98, 60.39, 80.13, 98.79];
  const lightning = [
    [1.92, 3.87, 6.87, 9.93, 13.23, 14.91, 16.59, 18.27, 20.19],
    [24.99, 28.05, 29.67, 31.38, 32.82, 34.23, 35.94, 37.71, 39.69],
    [43.11, 44.13, 47.16, 48.81, 50.49, 51.9, 53.37, 55.05, 56.76, 58.32, 60.24],
    [63.45, 65.19, 66.69, 68.49, 70, 71.25, 72.90, 74.46, 76.2, 77.76, 79.35],
    [82.29, 83.07, 85.80, 87.51, 88.9, 90.18, 91.86, 93.48, 95.1, 97.05],
    [101.46, 102.88, 104.61, 106.26, 107.88, 109.29, 111.06, 112.56, 114.21, 115.83, 117.45, 118.68]
  ];
  const hunts = [6.72, 27.90, 47.04, 66.57, 85.65, 104.49];
  const bursts = [8.6, 27.25, 46.78, 66.16, 85.16, 103.97];
  const pulses = [9.33, 27.99, 47.29, 67.11, 85.65, 104.55];
  const strikes = [0, 24.33, 43.50, 63.00, 82.02, 100.80];

  function gear(slot, level, cons, weapon, refine, set, mains, sub, E, Q) {
    const build = N.newBuild(party[slot], slot ? 'support' : 'lead');
    build.optimize.mode = 'manual';
    return Object.assign(build, { level, cons, weaponId: weapon, refinements: { [weapon]: refine },
      sets: [set, set], mains, sub, talents: { A: 1, E, Q }, mode: 'axis', axis: [] });
  }

  function anastasyaExample(round = 0, crowned = false) {
    const state = N.defaultState();
    const start = round ? cuts[round - 1] : 0, end = round ? cuts[round] : 120;
    state.party = [...party];
    state.enemy.level = 110;
    state.combat.cryo = true;
    state.combat.duration = +(end - start).toFixed(2);
    state.builds = {
      [queen]: gear(0, 95, 2, '15517', 1, '15046', ['atkPct', 'atkPct', 'cd'],
        { hp: 1921, def: 18.52, atkPct: 11.49, atk: 33.08, cr: 60.28, cd: 85.47, em: 149.18 },
        crowned ? 10 : 7, crowned ? 10 : 9),
      [odette]: gear(1, 90, 0, '11521', 5, '15048', ['atkPct', 'atkPct', 'cd'],
        { hp: 1286, def: 39.35, atkPct: 10.3, atk: 33.01, cr: 52.88, cd: 75.37, em: 81.6, er: 18.79 }, 10, 9),
      [danica]: gear(2, 90, 0, '12502', 1, '15017', ['er', 'atkPct', 'atkPct'],
        { hp: 3442, def: 319.43, atkPct: 56.38, atk: 33.05, cr: 7.78, er: 53.12 }, 10, 10),
      [alyosha]: gear(3, 81, 6, '13407', 5, '15007', ['er', 'atkPct', 'cr'],
        { hp: 1240, def: 146.67, atkPct: 6.47, atk: 33.07, cr: 37.32, cd: 47.4, er: 56.35 }, 10, 1)
    };
    const times = new Map();
    // Time is absolute so a single round keeps the previous rotation's active effects.
    function hit(id, skill, t, label, off = false) {
      t = +t.toFixed(2);
      if (t < start || t > end || (t === end && end < 120)) return;
      const index = Math.min(cuts.findLastIndex(bound => t >= bound), attacks.length - 1);
      const v = N.newRow(D.characters[id], skill);
      v.name = '第' + (index + 1) + '轮 · ' + t.toFixed(2) + 's · ' + label;
      v.offField = off;
      v.stacks = fields.findLast(([time]) => t >= time)[1];
      v.stellarField = t > 1.83;
      N.setIndependent(state, v, true);
      const opts = v.localOptions;
      v.odetteTransfers = transferCount(t);
      const q = attacks[index][2];
      opts[queen] = { 'char.mode': t >= 9.81 ? 'glory' : 'none',
        'char.sealed': id === queen && t >= q ? 3 : 0, 'w15517.active': true };
      opts[odette] = { 'char.burst': false, 'set15048.active': t > 1.83 };
      // The first burst lands just before Tenacity lapses. The next N1
      // lands during the gap, then a coordinated hit refreshes the set.
      opts[danica] = { 'char.mode': t >= 5.64 ? 'guard' : 'none', 'char.glow': t > 1.83,
        'char.anchor': t >= 0.57, 'char.burst': t >= 24.8 && t < 119.4,
        'set15017.active': t > 0.57 && !(t > 13.08 && t < 13.31) &&
          !dances.slice(1).some(([e]) => t >= e - .3 && t <= e) };
      const stacks = t < 10.2 ? 0 : t < 11.8 ? 1 : 2;
      opts[alyosha] = { 'char.stacks': stacks,
        'set15007.active': bursts.some((b, i) => {
          const cast = id !== queen && !i ? 8.10 : b;
          return t >= cast && t < cast + 12;
        }) };
      times.set(v, t);
      state.builds[id].axis.push(v);
      return v;
    }

    attacks.forEach(([e, pre, q, n1, n2, n3, first, n4, second, n5], i) => {
      const normal = (t, note) => {
        hit(queen, '11492-9-0-0', t, note + ' · A1');
        const ice = hit(queen, '11492-5-0-0', t + .24, note + ' · A2 冰伤');
        if (ice) ice.hits = 1;
        hit(queen, '11492-10-0-0', t + .47, note + ' · A2 星超导');
        hit(queen, '11492-11-0-0', t + .93, note + ' · A3');
      };
      hit(queen, '11492-1-0-0', e, '长按 E');
      normal(pre, '开大前');
      hit(queen, '11495-4-0-0', q, 'Q 永夜将明');
      [n1, n2, n3].forEach((t, j) => normal(t, '第' + (j + 1) + '组'));
      hit(queen, '11495-5-0-0', first.at(-1) - .4, '裁灭一段 · 五次冰伤');
      first.forEach(t => hit(queen, '11495-6-0-0', t, '裁灭一段 · 星超导'));
      normal(n4, '裁灭一段后');
      hit(queen, '11495-7-0-0', second, '裁灭二段');
      normal(n5, '裁灭二段后');
      if (i === 0 || i === 2) {
        const extra = hit(queen, '11492-7-0-0', i ? 60.09 : 21.45, '收尾 · A4 冰伤');
        if (extra) extra.hits = i ? 2 : 1;
      }
      if (i === 5) {
        hit(queen, '11495-8-0-0', 118.53, '收尾 · 裁灭三段');
        normal(119.07, '收尾');
      }
    });
    dances.forEach(([e, special, steps], i) => {
      hit(odette, '11502-0-0-0', e, i ? '幻灵夜舞' : 'E → 女皇接球 → 奥黛塔再 E');
      const dot = hit(odette, '11502-1-0-0', special - .7, '破晓终奏 · 持续冰伤');
      if (dot) dot.count = 3;
      hit(odette, '11502-2-0-0', special, '破晓终奏 · 星超导');
      hit(odette, encore, special, encoreName);
      steps.forEach((t, j) => {
        const k = j % 2 ? 5 : 3, name = (j % 2 ? '旋翼' : '拂羽') + (j + 1);
        hit(odette, '11502-' + k + '-0-0', t, name + ' · 冰伤', true);
        hit(odette, '11502-' + (k + 1) + '-0-0', t, name + ' · 星超导', true);
      });
    });
    hit(danica, '11472-0-0-0', .57, 'E 涤尘准锚');
    shields.forEach((t, i) => {
      hit(danica, '11472-1-0-0', t, '登场 · 护持之志');
      if (i) ['0-0', '0-1', '1-0', '2-0', '2-1'].forEach((part, k) =>
        hit(danica, '11475-' + part + '-0', strikes[i] + [0, 0, .42, 1.02, 1.02][k], 'Q 净世卫仪', k >= 3));
      lightning[i].forEach(time => hit(danica, '11472-3-0-0', time, '准雷定锚协同', true));
    });
    hunts.forEach((t, i) => {
      hit(alyosha, '11482-0-0-0', t, i ? 'Q 后点按 E' : '点按 E 后 Q');
      if (i) hit(alyosha, '11481-0-0-0', t + .54, '普攻一段');
      for (let j = 0; j < 10; j++) {
        const pulse = pulses[i] + j * 2.01;
        if (pulse >= (bursts[i + 1] ?? 120)) break;
        // Both parts retain the cast's offensive stats even after switching.
        for (const k of [0, 1]) {
          const v = hit(alyosha, '11485-' + k + '-0-0', pulse + k * .63,
            k ? '图加林' : '轰霆猎场', j > 0 || !i);
          if (!v) continue;
          const opts = v.localOptions;
          opts[alyosha]['set15007.active'] = true;
          opts[queen]['char.mode'] = i ? 'glory' : 'none';
          opts[danica]['char.burst'] = !!i;
          v.stacks = [5, 10, 9, 9, 7, 11][i];
          opts[alyosha]['char.snapshot'] = i > 0;
        }
      }
    });
    for (const id of party) {
      state.builds[id].axis.sort((a, b) => times.get(a) - times.get(b));
    }
    return { format: 'nahida-1', name: '女皇星超导 · ' + (crowned ? '满天赋推算' : '录像天赋') +
      ' · ' + (round ? '第' + round + '轮' : '冷启动六轮'), state };
  }
  N.anastasyaExample = anastasyaExample;
  N.upgradeAnastasyaAxis = upgradeAnastasyaAxis;
})();
