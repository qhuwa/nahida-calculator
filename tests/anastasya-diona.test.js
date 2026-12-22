const test = require('node:test');
const assert = require('node:assert/strict');
const { N } = require('./load.cjs');
require('../data/anastasya.js');
require('../data/anastasya-diona.js');

test('五金无奥保留计时前定锚，首轮不开双大，末轮仅补 A1', () => {
  const s = N.anastasyaDionaExample().state;
  const [q, d, a, t] = s.party.map(id => s.builds[id]);
  const count = (b, id) => b.axis.filter(v => v.skill === id).reduce((sum, v) => sum + v.count, 0);
  assert.deepEqual(s.party, ['10000149', '10000147', '10000148', '10000039']);
  assert.deepEqual([q.cons, d.cons, a.cons, t.cons], [2, 0, 6, 6]);
  assert.equal(count(d, '11472-0-0-0'), 0);
  assert.equal(count(d, '11475-0-0-0'), 5);
  assert.equal(count(t, '10395-0-0-0'), 5);
  assert.equal(count(t, '10392-0-0-0'), 6 * 5 + 23 * 3);
  assert.equal(count(q, '11492-11-0-0'), 40);
  assert.equal(count(q, '11495-8-0-0'), 5);
  assert.equal(q.axis.at(-1).skill, '11492-9-0-0');
  assert.match(q.axis.at(-1).name, /119\.88s/);
  const bursts = q.axis.filter(v => v.skill === '11495-4-0-0');
  assert.deepEqual(bursts.map(v => parseFloat(v.name.split(' · ')[1])), [8.37, 29.61, 50.37, 71.10, 92.19, 113.10]);
  for (const [i, v] of bursts.entries()) {
    assert.equal(v.localOptions[s.party[1]]['char.burst'], i > 0);
    assert.equal(v.localOptions[s.party[3]]['char.burst'], i > 0);
  }
  const end = q.axis.filter(v => v.skill === '11495-8-0-0').map(v => v.localOptions[s.party[3]]);
  assert.ok(end.every(opts => !opts['w15437.active']));
  assert.deepEqual(end.map(opts => opts['set15048.active']), [false, true, false, false, false]);
});

// Each index represents one non-critical hit, not an entire multi-hit row.
const misses = [[6, 12, 14, 24], [6, 9, 14, 20, 22], [1, 10, 21], [0, 1, 6, 18], [15], []];
const observed = [5242694, 12582995, 20387328, 28341838, 36408576, 42938572];
for (const crowned of [false, true]) {
  const file = 'anastasya-diona' + (crowned ? '-crowned' : '');
  test(file + ' 方案导入、六轮合计和逐轮录像对照', () => {
    const example = N.anastasyaDionaExample(0, crowned);
    const saved = require('../dist/' + file + '.json');
    assert.deepEqual(saved, JSON.parse(JSON.stringify(example)));
    const full = N.calculate(N.restore(saved.state));
    const sums = [0, 0, 0, 0];
    let seconds = 0, replay = 0;
    misses.forEach((indices, i) => {
      const r = N.calculate(N.anastasyaDionaExample(i + 1, crowned).state);
      seconds += r.duration;
      r.members.forEach(m => { sums[m.slot] += m.total; });
      replay += r.members[0].critical;
      for (const index of indices) {
        const v = r.rows[index];
        replay -= (v.critical - v.nonCrit) / v.hit.hits;
      }
      if (!crowned) assert.ok(Math.abs(replay / observed[i] - 1) < .002);
    });
    assert.equal(full.duration, 119.88);
    assert.ok(Math.abs(seconds - full.duration) < 1e-8);
    full.members.forEach(m => assert.ok(Math.abs(m.total - sums[m.slot]) < .01));
    assert.equal(Math.round(full.dps), crowned ? 374951 : 350930);
  });
}
