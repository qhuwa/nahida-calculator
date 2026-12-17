const { test } = require('node:test');
const assert = require('node:assert/strict');
const { N } = require('./load.cjs');
require('../data/varesa-teams.js');

const hitCount = (rows, skill) => rows.reduce((n, r) => n + (r.hit.id === skill ? r.count : 0), 0);
const effect = (row, label) => row.lead.applied.find(a => a.label === label)?.stats;
const restore = (i, round) => N.restore(JSON.parse(JSON.stringify(N.varesaTeamExample(i, round))).state);

const cases = [
  { cons: 0, seconds: 120, plunges: 43, skills: 31, bursts: [3, 3, 3, 3, 3, 3], ticks: 112 },
  { cons: 2, seconds: 120.03, plunges: 36, skills: 31, bursts: [6, 5, 6, 5, 6, 7], ticks: 109 },
  { cons: 0, seconds: 117.33, plunges: 43, skills: 33, bursts: [3, 2, 3, 2, 2, 3], ticks: 0 }
];

for (const [i, c] of cases.entries()) {
  test(N.varesaTeams[i].name + ' · 命中数、四人独立伤害、六轮与单轮存档', () => {
    const state = restore(i);
    const result = N.calculate(state);
    const { rows, members } = result;
    assert.deepEqual(members.map(m => m.name), ['瓦雷莎', '夏沃蕾', '伊安珊', c.ticks ? '杜林' : '班尼特']);
    assert.deepEqual(rows[0].team.map(m => m.cons), [c.cons, 6, 6, c.ticks ? 2 : 6]);
    assert.deepEqual(rows[0].team.map(m => m.refine), [1, 5, 5, 5]);
    assert.equal(result.duration, c.seconds);
    assert.equal(hitCount(rows, '11115-4-0-0'), N.varesaTeams[i].bursts);
    assert.equal(hitCount(rows, '11112-0-0-0') + hitCount(rows, '11112-1-0-0'), c.skills);
    assert.equal(hitCount(rows, '11111-5-0-0') + hitCount(rows, '11111-12-0-0'), c.plunges);
    assert.equal(hitCount(rows, '11111-6-1-0') + hitCount(rows, '11111-13-1-0'), c.plunges);
    for (const [j, row] of rows.entries()) {
      if (row.hit.group !== 'Q') continue;
      assert.equal(row.hit.id, '11115-4-0-0');
      if (!c.cons) assert.equal(rows[j - 1].hit.id, '11111-13-1-0');
      assert.equal(row.lead.panel.atkRate, c.cons ? 180 : 0);
    }
    assert.equal(rows.filter(r => !r.count).length, c.cons ? 3 : 0);
    assert.ok(members.every(m => m.mode === 'axis' && m.total > 0 &&
      m.rows.every(row => row.lead.id === m.id && !row.hit.locked && row.expected > 0)));
    const fourth = members[3].rows;
    if (c.ticks) {
      assert.equal(hitCount(fourth, '11235-2-0-0'), c.ticks);
      assert.equal(fourth.filter(r => r.lead.panel.power === 75).length, 60);
      assert.equal(rows.filter(r => effect(r, '轮变启迪')).length, 120);
    } else {
      assert.equal(hitCount(fourth, '10322-0-0-0'), 9);
      assert.equal(hitCount(fourth, '10323-0-0-0'), 6);
      assert.equal(fourth.filter(r => r.extra > 0).length, 7);
    }
    const totals = [0, 0, 0, 0];
    let seconds = 0;
    for (let k = 1; k <= 6; k++) {
      const segment = N.calculate(restore(i, k));
      seconds += segment.duration;
      assert.equal(hitCount(segment.rows, '11115-4-0-0'), c.bursts[k - 1]);
      assert.equal(segment.members.flatMap(m => m.rows).filter(r => effect(r, '彼时的浪潮')).length, 10);
      segment.members.forEach(m => { totals[m.slot] += m.total; });
    }
    assert.ok(Math.abs(seconds - c.seconds) < 1e-7);
    members.forEach(m => assert.ok(Math.abs(totals[m.slot] - m.total) < 0.01));
    state.builds[members[3].id].damageEnabled = false;
    const muted = N.calculate(state);
    assert.equal(muted.main, result.main);
    assert.ok(Math.abs(result.total - muted.total - members[3].total) < 0.01);
  });
}

test('零命推算轴 · 杜林一命仅覆盖前 20 段，短增益按触发和命中分开', () => {
  const { rows } = N.calculate(restore(0, 2));
  assert.equal(rows.length, 29);
  assert.ok(rows.slice(0, 20).every(row => effect(row, '轮变启迪')));
  assert.ok(rows.slice(20).every(row => !effect(row, '轮变启迪')));
  assert.equal(rows[19].hit.kind, 'charged');
  assert.equal(rows[22].hit.group, 'Q');
  assert.equal(rows[22].lead.panel.flat, 1200);
  assert.ok(rows[21].lead.panel.atk > rows[22].lead.panel.atk);
  assert.ok(rows[12].lead.panel.Electro > rows[0].lead.panel.Electro);
  assert.ok(rows.at(-1).lead.panel.Electro < rows[12].lead.panel.Electro);
  assert.ok(!effect(rows.at(-1), '极限发力'));
  assert.equal(rows.at(-1).lead.panel.atkRate, 0);
  assert.ok(Math.abs(rows[12].lead.panel.cd - rows.at(-1).lead.panel.cd - 40) < 1e-7);
});

test('动能标示计入超量装药加攻，保留手动关闭、攻击锁定和上限', () => {
  const state = restore(0, 2);
  const [v, c, i] = state.party;
  const row = state.builds[v].axis[0];
  const scale = () => effect(N.evaluate(state, row, 1), '动能标示').atk;
  assert.equal(scale(), 810);
  row.localOptions[c]['char.shot'] = false;
  const before = scale();
  assert.ok(Math.abs(before - 780.25) < 0.1);
  row.localOptions[c]['char.shot'] = true;
  row.localOptions[c]['char.a4'] = false;
  assert.equal(scale(), before);
  row.localOptions[c]['char.a4'] = true;
  state.builds[i].overrides.atk = 2000;
  assert.equal(scale(), 540);
  const bennett = N.calculate(restore(2, 1));
  assert.ok(Math.abs(bennett.rows[7].lead.panel.atk - 5532.17) < 0.1);
  const durin = N.calculate(restore(1, 1));
  assert.ok(Math.abs(durin.rows[7].critical - 305728) < 100);
});
