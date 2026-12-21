// Estimated sustained single-target rotation. Each missed Melt is editable.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const party = ['10000037', '10000123', '10000073', '10000030'];
  const [ganyu, durin, nahida, zhongli] = party;

  N.ganyuExample = function () {
    const state = N.defaultState();
    state.party = [...party];
    state.builds = {};
    Object.assign(state.combat, { liyue: true, duration: 20, autoDuration: true });
    function equip(id, cons, weaponId, refine, set, mains, rolls) {
      const b = N.newBuild(id, id === ganyu ? 'lead' : 'support');
      const sub = Object.fromEntries(Object.entries(rolls).map(([key, n]) =>
        [key, Math.round(N.rollValues[key] * n * 100) / 100]));
      b.optimize.mode = 'manual';
      state.builds[id] = Object.assign(b, { cons, weaponId, weaponLevel: 90, refinements: { [weaponId]: refine },
        sets: [set, set], mains, sub, mode: 'axis', axis: [], damageEnabled: true });
    }
    equip(ganyu, 1, '15507', 1, '15003', ['atkPct', 'Cryo', 'cd'], { cr: 13, cd: 15, atkPct: 7 });
    equip(durin, 3, '11424', 5, '15007', ['atkPct', 'Pyro', 'cd'], { cr: 10, cd: 12, atkPct: 3, er: 10 });
    equip(nahida, 6, '14511', 5, '15050', ['em', 'em', 'cr'], { cr: 8, cd: 15, em: 8, atkPct: 4 });
    equip(zhongli, 0, '13407', 5, '15017', ['hpPct', 'hpPct', 'cr'], { hpPct: 10, cr: 10, cd: 10, er: 5 });

    // t selects the buff window. Only the cast itself occupies field time.
    function hit(id, skill, name, t, { castTime = 0, count = 1, offField = false,
      melt = false, g = {}, d = {}, n = {} } = {}) {
      const row = N.newRow(D.characters[id], skill);
      Object.assign(row, { name, castTime, count, offField, reaction: melt ? 'melt' : 'none' });
      N.setIndependent(state, row, true);
      row.localOptions[ganyu] = { 'char.arrow': t > 11, 'char.hit': t > 9, 'char.burst': t >= 7,
        'w15507.stacks': t > 18 ? 3 : 4, ...g };
      row.localOptions[durin] = { 'char.trigger': id === ganyu && t > 9 ? 'Cryo' : t > 4 ? 'Dendro' : 'none',
        'char.form': t >= 3 ? 'white' : 'none', 'set15007.active': t >= 2.5 && t < 14.5,
        'w11424.skill': 0, 'w11424.burst': 3, ...d };
      row.localOptions[nahida] = { 'char.burst': t > 4.6 && t < 19.9, 'char.marks': 1, 'set15050.active': t >= 4, ...n };
      row.localOptions[zhongli] = { 'char.resonated': t > 2, 'set15017.active': t > 0 };
      state.builds[id].axis.push(row);
      return row;
    }

    hit(zhongli, '10302-2-0-0', '0s · 长E开盾', 0, { castTime: 1.5 });
    hit(zhongli, '10302-0-0-0', '生成岩脊', 0);
    for (const [t, count] of [[2, 1], [4, 1], [6, 5], [16, 2]]) {
      const opts = { count, offField: true, d: { 'char.trigger': 'Geo' } };
      hit(zhongli, '10302-0-1-0', t + 's 起 · 岩脊共鸣', t, opts);
      hit(zhongli, 'qx-pillar', t + 's 起 · 天极共鸣', t, opts);
    }

    hit(durin, '11232-0-0-0', '1.5s · EE 白化', 1.9, { castTime: 1 });
    for (let i = 0; i < 3; i++) {
      hit(durin, '11235-0-0-' + i, '2.5s · Q 第' + (i + 1) + '段', 2.6 + i * 0.2,
        { castTime: i ? 0 : 1.5, d: { 'w11424.burst': i } });
    }
    for (const [i, count] of [[0, 1], [1, 9], [10, 1], [11, 9]]) {
      hit(durin, '11235-2-0-0', '白龙第' + (i + 1) + '击起' + (i < 10 ? ' · 肇象' : ' · 无肇象'),
        3.7 + i, { offField: true, count, d: { 'char.melt': i < 10 } });
    }
    hit(nahida, '10732-0-0-0', '4s · 点E接Q', 4, { castTime: 2 });
    for (const [i, count] of [[0, 1], [1, 4], [5, 2], [7, 1]]) {
      hit(nahida, '10732-2-0-0', '灭净三业第' + (i + 1) + '次起', 4.2 + 2.25 * i,
        { count, offField: i > 0, n: { 'char.burst': i > 0 && i < 7 } });
    }
    for (const [id, skill] of [[durin, '11235-2-0-0'], [nahida, '10732-2-0-0']]) {
      const burn = hit(id, skill, '仅燃烧 · 估算归属', 11, { offField: true });
      Object.assign(burn, { reaction: 'burning', onlyReaction: true, procs: 20 });
    }

    hit(ganyu, '10371-0-0-0', '6s · 普攻叠冬极', 6, { castTime: 0.4, g: { 'w15507.stacks': 0 } });
    // Snapshot the opening stats for Q, but apply C1 resistance reduction after arrow one.
    for (let i = 0; i < 5; i++) {
      hit(ganyu, '10373-0-0-0', (i ? '' : '6.4s · Q ') + '巨大冰棱' + (i + 1), 8.4,
        { castTime: i ? 0 : 1.75, melt: i > 0 && i < 4,
          g: { 'w15507.stacks': 1, 'char.hit': i > 0 }, d: { 'char.trigger': 'none' } });
    }
    [10.5, 12.7, 14.9, 17.6, 19.8].forEach((t, i) => {
      const lotus = i === 0 || i === 3;
      if (lotus) hit(ganyu, '10372-1-0-0', i ? '15.3s · 第二朵冰莲' : '8.2s · 第一朵冰莲',
        t - 2.35, { castTime: 0.5, melt: !i, g: { 'w15507.stacks': i ? 4 : 1 } });
      const tag = t + 's · 第' + (i + 1) + '箭';
      hit(ganyu, '10371-8-0-0', tag + ' · 命中', t, { castTime: 2.17, melt: i !== 2,
        g: { 'char.hit': i > 0, 'w15507.stacks': i === 0 || i === 4 ? 3 : 4 } });
      hit(ganyu, '10371-9-0-0', tag + (lotus ? ' · 三倍绽发' : ' · 普通绽发'), t + 0.2,
        { melt: i !== 2, g: { 'char.lotus': lotus } });
    });
    return { format: 'nahida-1', name: '甘钟杜纳 · 燃融 20 秒五箭', state };
  };
})();
