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

test('女皇六金冷启动的首轮接球、封存加成和末轮收尾', () => {
  const s = N.anastasyaExample().state;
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
  const cold = N.calculate(N.anastasyaExample(1).state);
  assert.ok(!cold.members[2].rows.some(v => v.hit.group === 'Q'));
  assert.ok(r.members.every(m => m.rows.every(v => v.hit.locked
    ? v.hit.id === 'passive-C1-0' && v.expected === 0 : v.expected > 0)));
  s.builds[s.party[3]].cons = 5;
  assert.ok(N.calculate(s).main < r.main);
});

test('女皇轴 · 奥黛塔命座动态转移、追击、减抗和达妮卡加攻', () => {
  const s = N.anastasyaExample().state;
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
  const s = N.anastasyaExample(1).state;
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
  test(file + ' 单轮合计、录像暴击对照和离线方案导入', () => {
    const example = N.anastasyaExample(0, crowned);
    const parsed = JSON.parse(readFileSync(__dirname + '/../dist/' + file + '.json', 'utf8'));
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(example)));
    const r = N.calculate(N.restore(parsed.state));
    const totals = [0, 0, 0, 0];
    let seconds = 0, replay = 0;
    nonCritHits.forEach((indices, i) => {
      const round = N.calculate(N.anastasyaExample(i + 1, crowned).state);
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
    const state = N.anastasyaExample(i + 1).state;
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
