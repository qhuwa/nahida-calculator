const { test } = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');
require('../data/varesa.js');

test('虹色坠击只在一命及以上强化小 Q，普通飞踢和擦伤不加倍率', () => {
  const { state } = N.varesaExample(0);
  const b = state.builds[state.party[0]];
  b.mode = 'single';
  const rate = skill => {
    b.single = N.newRow(D.characters[state.party[0]], skill);
    return N.calculate(state).rows[0].lead.panel.atkRate;
  };
  b.cons = 0;
  assert.equal(rate('11115-4-0-0'), 0);
  b.cons = 1;
  assert.equal(rate('11115-4-0-0'), 180);
  assert.equal(rate('11115-0-0-0'), 0);
  assert.equal(rate('11111-12-0-0'), 0);
  b.options['char.skill'] = false;
  assert.equal(rate('11115-4-0-0'), 0);
});

for (const [part, attacks, bursts, jumps, missed] of [[0, 201, 43, 12, 1], [1, 190, 38, 0, 3]]) {
  test('瓦雷莎 P' + (part + 1) + ' 还原、命中、增益与分轮合计', () => {
    const item = N.varesaExample(part);
    const s = N.restore(JSON.parse(JSON.stringify(item)).state);
    const b = s.builds[s.party[0]], result = N.calculate(s);
    assert.equal(b.mode, 'axis');
    assert.equal(s.enemy.level, 110);
    assert.equal(result.rows[0].lead.cons, 2);
    assert.deepEqual(result.rows[0].team.map(m => m.refine), [1, 5, 5, 5]);
    assert.deepEqual(result.rows[0].team.map(m => Math.round(m.panel.hp)), [18438, 41866, 16307, 37676]);
    assert.equal(result.count, attacks - 2);
    const summed = test => result.members.map(m => m.rows.reduce((sum, row) => sum + row.count * test(row.hit), 0));
    assert.deepEqual(summed(h => h.onlyReaction ? 0 : h.hits), [attacks - 2, 30, 13 + part, 52]);
    assert.deepEqual(summed(h => h.reaction === 'overload' ? h.procs : 0), [2, 3, 9, 34]);
    assert.ok(result.members.every(m => m.total > 0 && m.rows.every(row => row.lead.id === m.id)));
    assert.ok(Math.abs(result.dps / [246683, 226997][part] - 1) < 0.01);
    assert.deepEqual(result.rows.filter(r => r.extra > 0).map(r => r.hit.reaction), ['overload', 'overload']);
    assert.equal(result.rows.filter(r => r.count && r.hit.group === 'Q').length, bursts);
    assert.equal(result.rows.filter(r => !r.count).length, missed);
    const low = result.rows.filter(r => r.hit.label.includes('低空'));
    assert.equal(low.length, jumps);
    assert.ok(low.every(r => !r.lead.panel.atkRate));
    assert.equal(result.rows[0].lead.panel.ElectroShred, 0);
    assert.equal(result.rows[1].lead.panel.ElectroShred, 40);
    assert.equal(result.rows.at(-1).total, 0);
    assert.ok(result.rows.at(-1).expected > 0);
    assert.ok(result.rows.every(r => r.expected > 0 && Number.isFinite(r.expected)));
    let duration = 0, total = 0;
    const totals = [0, 0, 0, 0];
    for (let round = 1; round <= 6; round++) {
      const segment = N.varesaExample(part, round).state;
      duration += segment.combat.duration;
      const score = N.calculate(segment);
      total += score.total;
      score.members.forEach(m => { totals[m.slot] += m.total; });
    }
    assert.ok(Math.abs(duration - s.combat.duration) < 1e-6);
    assert.ok(Math.abs(total - result.total) < 0.01);
    for (const m of result.members) assert.ok(Math.abs(totals[m.slot] - m.total) < 0.01);
    b.axis.at(-1).count = 1;
    assert.ok(N.calculate(s).total > result.total);
    assert.equal(N.varesaExample(part).state.builds[s.party[0]].axis.at(-1).count, 0);
  });
}
