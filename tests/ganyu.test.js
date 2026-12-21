const { test } = require('node:test');
const assert = require('node:assert/strict');
const { N } = require('./load.cjs');
require('../data/ganyu.js');

test('甘钟杜纳保留四人配置、20 秒占场时间和后台伤害', () => {
  const state = N.restore(JSON.parse(JSON.stringify(N.ganyuExample())).state);
  const { duration, members, rows, dps } = N.calculate(state);
  const team = rows[0].team;
  assert.deepEqual(team.map(m => m.name), ['甘雨', '杜林', '纳西妲', '钟离']);
  assert.deepEqual(team.map(m => m.cons), [1, 3, 6, 0]);
  assert.deepEqual(team.map(m => m.weapon.name), ['冬极白星', '狼牙', '千夜浮梦', '西风长枪']);
  assert.deepEqual(team.map(m => m.refine), [1, 5, 5, 5]);
  assert.equal(duration, 20);
  assert.ok(members.every(m => m.total > 0 && m.rows.every(r => !r.hit.locked)));
  const hits = id => members.flatMap(m => m.rows).filter(r => r.hit.id === id && !r.hit.onlyReaction)
    .reduce((n, r) => n + r.count, 0);
  assert.deepEqual(['11235-2-0-0', '10732-2-0-0', 'qx-pillar'].map(hits), [20, 8, 9]);
  assert.equal(N.calculate(N.restore(N.snapshot(state))).dps, dps);
});

test('甘雨两次冰莲强化，五枚巨大冰棱三融，逐箭可改漏融', () => {
  const state = N.ganyuExample().state;
  const { rows, dps } = N.calculate(state);
  const ice = rows.filter(r => r.hit.group === 'Q');
  assert.equal(ice.length, 5);
  assert.ok(ice.every(r => r.hit.label.includes('巨大冰棱')));
  assert.equal(ice.filter(r => r.hit.reaction === 'melt').length, 3);
  const blooms = rows.filter(r => r.hit.id === '10371-9-0-0');
  assert.deepEqual(blooms.map(r => r.factors.power), [3, 1, 1, 3, 1]);
  assert.deepEqual(blooms.map(r => r.hit.reaction), ['melt', 'melt', 'none', 'melt', 'melt']);
  assert.ok(blooms[0].lead.panel.cr < 100 && blooms[1].lead.panel.cr >= 100);
  state.builds[state.party[0]].axis[rows.indexOf(blooms[2])].reaction = 'melt';
  assert.ok(N.calculate(state).dps > dps);
});
