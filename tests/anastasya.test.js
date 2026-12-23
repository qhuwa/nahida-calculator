const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { N, D } = require('./load.cjs');
require('../data/anastasya.js');

test('安娜丝塔夏、达妮卡和默认专武使用正式服数据', () => {
  for (const [id, weapon, energy, hits] of [
    ['10000149', '15517', 50, 44], ['10000147', '12517', 60, 22]
  ]) {
    const c = D.characters[id];
    assert.ok(!c.preview && !D.weapons[weapon].preview);
    assert.equal(N.newBuild(id, 'lead').weaponId, weapon);
    assert.equal(c.energy, energy);
    assert.equal(c.hits.length, hits);
  }
  assert.equal(D.characters['10000149'].talents.Q.params[9][6], 5.6112);
  assert.deepEqual(D.characters['10000147'].talents.Q.params[9].slice(5, 7), [0.1, 400]);
});

test('女皇荣勋按来源分配，零命分享者暂失荣勋，一命保留', () => {
  const s = N.anastasyaExample(1).state;
  const [q, o] = s.party, b = s.builds[q];
  const medal = r => r.lead.applied.find(x => x.label.startsWith('荣勋'))?.stats;
  const donor = s.builds[o].axis.find(r => r.localOptions[q]['char.shared']);
  const ally = () => medal(N.evaluate(s, donor, 1, null, null, {}, 1));
  const burst = N.newRow(D.characters[q], '11495-4-0-0');
  const hit = () => medal(N.evaluate(s, burst, 1));
  b.cons = 0;
  assert.deepEqual(hit(), { cd: 48 });
  assert.equal(ally(), undefined);
  b.cons = 1;
  assert.deepEqual(hit(), { cd: 48, atkPct: 30, em: 120 });
  assert.deepEqual(ally(), { cd: 12, atkPct: 15 });
  b.options['char.sealed'] = 0;
  assert.deepEqual(hit(), { cd: 12, atkPct: 15 });
  delete b.options['char.sealed'];
  b.cons = 4;
  assert.deepEqual(hit(), { cd: 48 * 1.3, atkPct: 39, em: 156 });
  delete donor.localOptions[q]['char.shared'];
  const saved = N.restore(s).builds[o].axis.find(r => r.name === donor.name);
  assert.equal(saved.localOptions[q]['char.shared'], true);
  donor.localOptions[q]['char.shared'] = false;
  assert.equal(N.restore(s).builds[o].axis.find(r => r.name === donor.name).localOptions[q]['char.shared'], false);
});

test('女皇自定义轴开大前后、慈爱封存和手动关闭', () => {
  const s = N.anastasyaExample(1).state;
  const q = s.party[0], b = s.builds[q];
  b.cons = 1;
  b.axis = ['11492-9-0-0', '11495-4-0-0', '11492-9-0-0'].map(id => N.newRow(D.characters[q], id));
  const medal = r => r.lead.applied.find(x => x.label.startsWith('荣勋'))?.stats;
  assert.deepEqual(N.calculate(s).rows.map(r => medal(r).cd), [12, 48, 48]);
  b.options['char.mode'] = 'love';
  const row = N.newRow(D.characters[s.party[2]]);
  const relay = () => medal(N.evaluate(s, row, 1, null, null, {}, 2));
  assert.deepEqual(relay(), { cd: 24, atkPct: 15, em: 60 });
  b.options['char.selfSealed'] = false;
  assert.deepEqual(relay(), { cd: 12, em: 60 });
  b.options['char.a1'] = false;
  assert.equal(relay(), undefined);
});

test('银昼节省四条充能，自动分配不超预算，手动面板保持原值', () => {
  const s = N.anastasyaExample(1).state;
  const id = s.party[0], b = s.builds[id], original = N.copy(b.sub);
  b.mode = 'single';
  b.single = N.newRow(D.characters[id], '11495-4-0-0');
  b.optimize.mode = 'auto';
  const plan = () => N.calculate(s).plan;
  const silver = plan();
  assert.equal(silver.rolls.er, undefined);
  assert.equal(silver.used, 35);
  N.setWeapon(b, '15501');
  const harp = plan();
  assert.equal(harp.used, 35);
  assert.equal(harp.rolls.er, 4);
  assert.equal(harp.sub.er, 22.04);
  b.optimize.budget = 2;
  assert.deepEqual(plan().rolls, { er: 2 });
  b.optimize.queenEnergy = false;
  assert.equal(plan().rolls.er, undefined);
  assert.equal(N.restore(s).builds[id].optimize.queenEnergy, false);
  assert.deepEqual(b.sub, original);
});

test('一键满配只调整当前角色等级、命座与武器，保留手动轴和装备词条', () => {
  const s = N.anastasyaExample(1).state;
  const [q, o, d, a] = s.party, saved = N.copy(s);
  N.maxBuild(o, s.builds[o]);
  assert.deepEqual(s.builds[q], saved.builds[q]);
  for (const [id, w] of [[q, '15517'], [o, '11520'], [d, '12517'], [a, '13407']]) {
    const b = s.builds[id];
    N.maxBuild(id, b);
    assert.deepEqual([b.level, b.cons, b.weaponId, b.weaponLevel, b.refinements[w]], [100, 6, w, 90, 5]);
    for (const key of ['sub', 'sets', 'mains', 'talents', 'axis']) assert.deepEqual(b[key], saved.builds[id][key]);
  }
  for (const c of Object.values(D.characters)) {
    const b = N.newBuild(c.id);
    N.maxBuild(c.id, b);
    assert.equal(D.weapons[b.weaponId].type, c.type);
    assert.equal(b.cons, c.constellations.length);
  }
});

test('女皇六金冷启动的首轮接球、封存加成和末轮收尾', () => {
  const s = N.legacyAnastasyaExample().state;
  const r = N.calculate(s);
  assert.equal(r.duration, 120);
  assert.deepEqual(r.members.map(m => m.count), [184, 140, 94, 123]);
  assert.deepEqual(r.rows[0].team.map(m => m.cons), [2, 0, 0, 6]);
  assert.deepEqual(r.rows[0].team.map(m => m.refine), [1, 5, 1, 5]);
  assert.deepEqual(r.rows[0].team.map(m => m.talents.E), [7, 10, 10, 13]);
  assert.deepEqual(r.rows[0].team.map(m => m.talents.Q), [9, 9, 10, 4]);
  const [first, second, third] = r.rows.filter(v => v.hit.id === '11495-4-0-0');
  assert.ok(Math.abs(first.lead.panel.atk - 4442.28) < .1);
  assert.ok(Math.abs(second.lead.panel.atk - 4842.28) < .1);
  assert.equal(third.lead.panel.em, 369.18);
  assert.equal(third.lead.panel.reaction, 190);
  assert.ok(Math.abs(third.critical - 1866435) < 15);
  assert.ok(Math.abs(r.members[1].rows[2].critical - 321234) < 15);
  assert.equal(r.rows.filter(v => v.hit.id === '11495-8-0-0').length, 1);
  assert.equal(r.rows.at(-1).hit.id, '11492-11-0-0');
  assert.equal(r.rows.filter(v => v.hit.id === '11492-11-0-0').length, 37);
  const cold = N.calculate(N.legacyAnastasyaExample(1).state);
  assert.ok(!cold.members[2].rows.some(v => v.hit.group === 'Q'));
  assert.ok(r.members.every(m => m.rows.every(v => v.hit.locked
    ? v.hit.id === 'passive-C1-0' && v.expected === 0 : v.expected > 0)));
  s.builds[s.party[3]].cons = 5;
  assert.ok(N.calculate(s).main < r.main);
});

test('女皇轴 · 奥黛塔命座动态转移、追击、减抗和达妮卡加攻', () => {
  const s = N.legacyAnastasyaExample().state;
  const [, odette, danica] = s.party;
  const o = s.builds[odette];
  const base = N.calculate(s);
  const stacks = v => v.team[1].options['char.stacks'].value;
  const encore = r => r.members[1].rows.filter(v => v.hit.id === 'passive-C1-0' && v.total > 0);
  assert.equal(encore(base).length, 0);
  assert.equal(stacks(base.rows[5]), 4);
  assert.equal(stacks(base.members[1].rows[2]), 3);
  o.cons = 1;
  const one = N.calculate(s);
  assert.equal(Math.round(one.dps), 498898);
  assert.equal(stacks(one.members[1].rows[2]), 4);
  assert.equal(stacks(one.rows[5]), 6);
  assert.equal(encore(one).length, 6);
  assert.ok(encore(one).every(v => v.hit.rates.atk === 300));
  o.cons = 2;
  const two = N.calculate(s);
  assert.equal(Math.round(two.dps), 594425);
  assert.equal(two.rows[5].lead.panel.reaction - base.rows[5].lead.panel.reaction, 30);
  assert.equal(two.rows[5].factors.normalRes, base.rows[5].factors.normalRes - 20);
  assert.equal(two.rows[5].lead.applied.find(x => x.label === '华彩 · 二命').stats.atkPct, 42);
  const gap = two.members[2].rows.filter(v => v.hit.id === '11472-1-0-0')[1];
  assert.equal(stacks(gap), 0);
  assert.ok(!gap.lead.applied.some(x => x.label === '独舞倒影'));
  o.cons = 0;
  assert.equal(N.calculate(s).dps, base.dps);
  N.setWeapon(s.builds[danica], '12426');
  o.cons = 2;
  const sword = N.calculate(s);
  const q = sword.rows.filter(v => v.hit.id === '11495-4-0-0')[1];
  assert.equal(q.lead.applied.find(x => x.label === '净世卫仪 · 御前护卫').stats.atk, 400);
  assert.equal(Math.round(sword.dps), 593046);
});

test('旧版女皇轴只补一次共舞追击，并保留手动层数和装备', () => {
  const s = N.legacyAnastasyaExample(1).state;
  const [queen, odette, danica] = s.party;
  s.builds[odette].cons = 2;
  N.setWeapon(s.builds[danica], '12426');
  const expected = N.calculate(s);
  for (const id of s.party) {
    const b = s.builds[id];
    b.axis = b.axis.filter(row => row.skill !== 'passive-C1-0');
    for (const row of b.axis) {
      const n = row.odetteTransfers;
      row.localOptions[odette]['char.stacks'] = n < 0 ? 0 : id === odette ? 4 - n : n;
      delete row.odetteTransfers;
    }
  }
  const restored = N.restore(s);
  assert.equal(N.calculate(restored).total, expected.total);
  assert.equal(N.calculate(N.restore(restored)).total, expected.total);
  s.builds[queen].axis[5].localOptions[odette]['char.stacks'] = 2;
  assert.equal(N.calculate(N.restore(s)).rows[5].team[1].options['char.stacks'].value, 2);
});

test('奥不开大 · 临时还原录像面板对照六次 Q 和末轮裁灭', () => {
  const s = N.anastasyaExample().state;
  const [q, o] = s.party, build = s.builds[q];
  s.builds[o].cons = 2;
  build.level = 90;
  build.talents = { A: 1, E: 9, Q: 7 };
  // Equivalent stats under the preset mains, with flat attack folded into ATK%.
  build.sub = { atkPct: 30.47, cr: 72.71, cd: 24.82, em: 23.31, er: 14.89 };
  const rows = N.calculate(s).rows;
  const bursts = rows.filter(v => v.hit.id === '11495-4-0-0');
  const values = [1668513, 1713608, 1758703, 1668513, 1623418, 1713608];
  assert.equal(bursts.length, values.length);
  bursts.forEach((v, i) => assert.ok(Math.abs(v.critical - values[i]) < 20));
  assert.ok(Math.abs(rows.at(-2).critical - 780044) < 10);
});

// The video logs display the Queen's cumulative damage at each swap.
// Only this independent check replays non-crits. Each index represents one
// non-critical hit, including two separate ticks of E1 in the third round.
const observed = [0, 6476587, 12792879, 19893264, 27009292, 34567500, 42468584];
const nonCritHits = [
  [7, 18], [3, 4, 7, 10, 17, 18, 21, 25, 26], [0, 10, 11, 13, 14, 19, 19, 30],
  [0, 4, 21], [16], [4, 11, 13, 30, 32]
];
for (const crowned of [false, true]) {
  const file = crowned ? 'anastasya-crowned' : 'anastasya';
  test(file + ' 奥不开大保留原装备、分轮加总和离线导入', () => {
    const example = N.anastasyaExample(0, crowned);
    const parsed = JSON.parse(readFileSync(__dirname + '/../dist/' + file + '.json', 'utf8'));
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(example)));
    const r = N.calculate(N.restore(parsed.state));
    const old = N.legacyAnastasyaExample(0, crowned).state;
    for (const id of old.party) {
      const { axis, ...build } = example.state.builds[id];
      assert.deepEqual({ ...build, axis: old.builds[id].axis }, old.builds[id]);
    }
    assert.deepEqual(r.members.map(m => m.count), [177, 145, 89, 120]);
    assert.equal(Math.round(r.dps), crowned ? 476602 : 427998);
    assert.equal(r.rows.at(-1).hit.id, '11492-9-0-0');
    assert.equal(r.rows.filter(v => v.hit.id === '11495-6-0-0').length, 7);
    assert.equal(r.members[1].rows.filter(v => v.hit.id === '11502-2-0-0').length, 7);
    const rounds = Array.from({ length: 6 }, (_, i) => N.calculate(N.anastasyaExample(i + 1, crowned).state));
    assert.ok(rounds.every(x => x.members[2].rows.some(v => v.hit.group === 'Q')));
    assert.ok(Math.abs(rounds.reduce((s, v) => s + v.duration, 0) - 120) < 1e-6);
    r.members.forEach((m, i) => assert.ok(Math.abs(rounds.reduce((s, v) => s + v.members[i].total, 0) - m.total) < .01));
  });
  test(file + ' 旧轴单轮合计和原录像暴击对照', () => {
    const r = N.calculate(N.legacyAnastasyaExample(0, crowned).state);
    const totals = [0, 0, 0, 0];
    let seconds = 0, replay = 0;
    nonCritHits.forEach((indices, i) => {
      const round = N.calculate(N.legacyAnastasyaExample(i + 1, crowned).state);
      seconds += round.duration;
      round.members.forEach(m => { totals[m.slot] += m.total; });
      let damage = round.members[0].critical;
      for (const index of indices) {
        const v = round.rows[index];
        damage -= (v.critical - v.nonCrit) / v.hit.hits;
      }
      if (!crowned) assert.ok(Math.abs(damage - (observed[i + 1] - observed[i])) < 60);
      replay += damage;
    });
    assert.ok(Math.abs(seconds - r.duration) < 1e-6);
    r.members.forEach(m => assert.ok(Math.abs(m.total - totals[m.slot]) < .01));
    assert.ok(Math.abs(replay - (crowned ? 48353092 : observed.at(-1))) < 150);
    assert.equal(Math.round(r.dps), crowned ? 495300 : 443613);
  });
}

// Approximate pre-hit Cryo windows reconstructed from BV1CLmUzVEVP's reaction log.
// The last window remains open at the 120 s cutoff. Exclude ambiguous boundary hits.
test('女皇录像双冰覆盖 · 命中前判定和暴击收益加权', () => {
  const windows = [
    [[10.29, 11.37], [12.18, 13.23], [14.13, 14.91], [16.44, 16.59], [17.34, 17.40], [17.67, 18.27], [20.28, 21.42]],
    [[29.28, 29.67], [29.76, 29.94], [31.11, 31.98], [33.03, 33.99], [35.82, 35.94], [36.99, 37.71]],
    [[48.45, 48.81], [48.93, 49.2], [50.25, 51.21], [52.14, 53.22], [54.93, 55.05], [56.10, 56.76]],
    [[67.89, 68.49], [71.67, 72.90], [74.46, 74.61], [75.60, 76.20]],
    [[86.94, 87.51], [90.66, 91.68], [93.36, 93.48], [94.56, 95.10]],
    [[105.9, 106.26], [106.38, 106.53], [107.58, 108.54], [109.62, 110.55], [112.44, 112.53], [113.46, 114.21], [119.58, Infinity]]
  ];
  const ticks = [
    [17.40, 17.46, 17.55, 17.67, 17.79], [36.90, 36.99, 37.08, 37.20, 37.29],
    [55.89, 56.04, 56.10, 56.22, 56.31], [75.39, 75.50, 75.60, 75.69, 75.78],
    [94.23, 94.35, 94.47, 94.56, 94.68], [113.34, 113.46, 113.58, 113.70, 113.76]
  ];
  let seconds = 0, ice = 0, hits = 0, covered = 0, weight = 0, bonus = 0;
  const bursts = [];
  const rounds = windows.map((intervals, i) => {
    const state = N.legacyAnastasyaExample(i + 1).state;
    const times = state.builds[state.party[0]].axis.map(row => parseFloat(row.name.split(' · ')[1]));
    seconds += times.at(-1) - times[0];
    for (const [lo, hi] of intervals) ice += Math.min(hi, times.at(-1)) - lo;
    let full = 0, active = 0;
    N.calculate(state).rows.forEach((row, j) => {
      const n = row.hit.hits;
      // Both A4 ticks in round 3 land outside any Cryo window.
      const moments = n === 5 ? ticks[i] : Array(n).fill(times[j]);
      const count = moments.filter(t => intervals.some(([lo, hi]) => lo < t && t < hi)).length;
      if (row.hit.id === '11495-4-0-0') bursts.push(count);
      hits += n;
      covered += count;
      full += row.critical - row.nonCrit;
      active += (row.critical - row.nonCrit) * count / n;
    });
    weight += full;
    bonus += active;
    return { full, active };
  });
  const pct = (a, b) => +(100 * a / b).toFixed(1);
  assert.deepEqual(bursts, [1, 0, 0, 0, 0, 0]);
  assert.deepEqual([hits, covered], [209, 51]);
  assert.equal(pct(ice, seconds), 28.4);
  assert.deepEqual(rounds.map(r => pct(r.active, r.full)), [52.8, 18, 19.5, 21.4, 17.2, 17.2]);
  assert.equal(pct(bonus, weight), 23.5);
  assert.equal(pct(bonus - rounds[0].active, weight - rounds[0].full), 18.6);
});
