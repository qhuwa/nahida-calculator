const test = require('node:test');
const assert = require('node:assert/strict');
const { N } = require('./load.cjs');
require('../data/anastasya.js');
require('../data/anastasya-diona.js');
const { actors, newRotation, castAction } = N.queenActions;
const { queen, odette, alyosha, danica } = actors;
const { candidates, makeScorer, search } = N.queenPlanner;

function sample(team) {
  const example = team === 'odette' ? N.anastasyaExample : N.anastasyaDionaExample;
  const state = example(0, true).state;
  state.rotation = newRotation(team);
  return state;
}
const duration = rows => rows.reduce((sum, a) => sum + Math.round(a.seconds * 1000) * a.count, 0);
const sequence = rows => rows.map(a => a.key).join(' ');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);

test('六命排轴比较 Q 前、Q 后和第一组 3A 后点按，使用修改的占场和命中时间', () => {
  for (const team of ['odette', 'diona']) {
    const s = sample(team);
    s.builds[queen].cons = 6;
    const loop = N.queenActions.forConstellation(s.rotation, 6).loop;
    const tap = loop.find(a => a.key === 'queenSix');
    Object.assign(tap, { seconds: 1.5, delay: 1.06 });
    s.rotation.six = { loop };
    const score = makeScorer(s), positions = new Set();
    for (const config of candidates(s.rotation, 6)) {
      const rows = config.six.loop;
      const idx = rows.findIndex(a => a.key === 'queenSix');
      const pos = idx - rows.findIndex(a => a.key === 'queenQ');
      assert.equal(rows.filter(a => a.key === 'queenSix').length, 1);
      assert.equal(rows[idx].seconds, 1.5);
      assert.equal(rows[idx].delay, 1.06);
      if (positions.has(pos)) continue;
      const fast = score(config);
      if (!fast) continue;
      const r = N.calculate(N.restore({ ...s, rotation: config }));
      near(fast.dps, r.dps);
      assert.equal(r.rows.filter(v => v.hit.queenSix).length, 3);
      positions.add(pos);
      if (positions.size === 3) break;
    }
    assert.deepEqual(positions, new Set([-1, 1, 2]));
  }
});

for (const team of ['odette', 'diona']) {
  test(team + ' · 同一配装生成不同站位、全部队友开大组合、两段或三段裁灭及跨轮冷却', () => {
    const s = sample(team), copy = N.copy(s);
    const bursts = new Set(), starts = new Set(), combos = new Set();
    let count = 0;
    for (const config of candidates(s.rotation)) {
      count++;
      const { opener, loop } = config;
      assert.ok(config.ignoreEnergy);
      assert.equal(config.rounds, s.rotation.rounds);
      assert.equal(config.separateSecond, false);
      assert.equal(opener[0].key === 'danicaE', !s.rotation.preAnchor);
      const group = loop.filter(a => a.key.endsWith('Q') && a.key !== 'queenQ');
      bursts.add(group.map(a => a.key).sort().join(' '));
      starts.add(N.queenActions.skills[loop[0].key].id);
      assert.ok(duration(loop) >= (loop.some(a => a.key === 'dionaQ') ? 20000 : 18000));
      for (const rows of [opener, loop]) {
        assert.equal(rows.filter(a => a.key === 'queenQ').length, 1);
        const part = rows.slice(rows.findIndex(a => a.key === 'queenE'));
        assert.match(sequence(part), /queenQ .*queenX1 .*queenX2/);
        combos.add(sequence(part.filter(a => a.key !== 'wait')));
      }
    }
    assert.equal(count, 2880);
    assert.equal(bursts.size, 8);
    assert.equal(starts.size, 3);
    assert.equal(combos.size, 24);
    assert.deepEqual(s, copy);
  });

  test(team + ' · 试算逐项匹配完整计算，覆盖不同轮数、辉域、冰底、手动条件与命座', () => {
    const s = sample(team);
    s.builds[danica].cons = 4;
    if (team === 'odette') {
      s.builds[odette].cons = 4;
      N.setWeapon(s.builds[odette], '11520');
    }
    s.builds[alyosha].options['char.stacks'] = 1;
    const score = makeScorer(s);
    const all = [...candidates(s.rotation)];
    let valid = 0;
    for (const [i, k] of [0, 31, 254, 423, 836, 1351, 2448, 2879].entries()) {
      const config = { ...all[k], rounds: [1, 2, 3, 6][i % 4], cryo: ['simulate', false, true, null][i % 4] };
      const fast = score(config);
      const r = N.calculate({ ...s, rotation: config });
      if (!r.rotation.feasible) {
        assert.equal(fast, null);
        continue;
      }
      valid++;
      near(fast.dps, r.dps);
      near(fast.duration, r.duration);
    }
    assert.ok(valid >= 5);
  });
}

test('三轮候选按有效附着更新女皇 Q 的辉域，命中前无冰仍然可以有高层数', () => {
  for (const team of ['odette', 'diona']) {
    const s = sample(team);
    const withOdette = team === 'odette';
    const leadIn = withOdette
      ? 'odetteE odetteX danicaGuard danicaQ alyoshaQ alyoshaE queenE'
      : 'alyoshaQ wait dionaE dionaQ danicaGuard danicaQ queenE queenN3';
    const combo = 'queenQ queenN3 queenN3 queenX1 queenN3 queenX2 queenN3 queenX3 queenN3';
    const rotation = [...candidates(s.rotation)].find(c => sequence(c.loop) === leadIn + ' ' + combo);
    const r = N.calculate({ ...s, rotation });
    assert.ok(r.rotation.feasible);
    near(makeScorer(s)(rotation).dps, r.dps);
    assert.equal(Math.round(r.dps), withOdette ? 502000 : 406563);
    const bursts = r.aura.events.filter(e => e.skill === '11495-4-0-0');
    assert.deepEqual(bursts.map(e => r.rows[e.index].hit.stacks), withOdette ? [11,12,11] : [8,11,11]);
    assert.equal(bursts.filter(e => e.before === 'Cryo').length, withOdette ? 3 : 0);
    if (withOdette) {
      assert.equal(bursts[0].at, 9960);
      const applied = r.aura.events.filter(e => e.at >= 5400 && e.at < 9400 && e.applied);
      assert.equal(applied.filter(e => e.element === 'Cryo').length, 3);
      assert.equal(applied.filter(e => e.element === 'Electro').length, 7);
      near(r.rows[bursts[0].index].factors.multiplier, 1.95);
    }
  }
});

test('候选重排时按前一招匹配各段 3A 的手动时间，保留取消前置普攻的 5A 手法', () => {
  const s = sample('odette');
  const config = [...candidates(s.rotation)].find(c =>
    /queenE queenQ queenN5 queenX1 queenN3 queenX2 queenN3 queenX3/.test(sequence(c.loop)));
  const after = (r, key) => r.loop[r.loop.findIndex(a => a.key === key) + 1];
  after(config, 'queenX1').seconds = 1.9;
  after(config, 'queenX2').delay = .22;
  after(config, 'queenQ').seconds = 3.1;
  const matched = [...candidates(config)].find(c => sequence(c.loop) === sequence(config.loop).replace(/ wait$/, ''));
  assert.equal(config.loop.at(-1).key, 'wait');
  assert.equal(matched.loop.at(-1).key, 'queenX3');
  assert.ok(duration(matched.loop) > 18000);
  assert.equal(after(matched, 'queenX1').seconds, 1.9);
  assert.equal(after(matched, 'queenX2').delay, .22);
  assert.equal(after(matched, 'queenQ').seconds, 3.1);
});

test('同一缓存中辉域层数仍按当击重算，轴长加权武器不会沿用上一条轴的面板', () => {
  const s = sample('odette');
  N.setWeapon(s.builds[danica], '12409');
  const score = makeScorer(s);
  const config = { ...s.rotation, ignoreEnergy: true };
  for (const second of [0, 1, 3, 0]) {
    const c = { ...config, loop: [...config.loop] };
    if (second) c.loop.push(castAction('wait', second));
    const r = N.calculate({ ...s, rotation: c });
    near(score(c).dps, r.dps);
  }
});

test('筛选不跳过施放条件，非法解封、切人冲突和预演的冷却问题均淘汰', () => {
  const s = sample('diona'), score = makeScorer(s);
  for (const keys of [['queenE', 'queenQ', 'queenX1'], ['alyoshaE', 'dionaE', 'queenE']]) {
    assert.equal(score({ ...s.rotation, ignoreEnergy: true, opener: keys.map(k => castAction(k)) }), null);
  }
  const bad = { ...s.rotation, rounds: 1, ignoreEnergy: true, loop: [castAction('dionaQ'), castAction('wait', 18)] };
  assert.equal(score(bad), null);
});

test('单轮搜索固定当前自动分配试算，取消后不改原轴', () => {
  const s = sample('odette');
  s.rotation.rounds = 1;
  const b = s.builds[queen];
  b.optimize = { mode: 'auto', budget: 35, locks: b.mains };
  const before = N.copy(s);
  const r = N.calculate(s), candidate = candidates(s.rotation).next().value;
  const fast = makeScorer(s, r.plan)(candidate);
  near(fast.dps, N.calculateFixed({ ...s, rotation: candidate }, r.plan).dps);
  const steps = search(s, r.plan);
  assert.equal(steps.next().value.phase, 'search');
  assert.equal(steps.return().done, true);
  assert.deepEqual(s, before);
});
