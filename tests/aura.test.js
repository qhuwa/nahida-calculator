const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');
require('../data/anastasya.js');
require('../data/anastasya-diona.js');

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, actual + ' vs ' + expected);
const { queen, odette, danica } = N.queenActions.actors;

// Reaction timestamps and owners from the same two dummy runs used to tune
// application groups. A regression fixture, not a second validation sample.
const recorded = [
  [N.anastasyaExample, '女奥达阿', 34.98, 80, 201, '111111', [
    '1.47奥 2.04奥 3.72奥 5.61奥 7.71奥 9.12女 9.57女 10.50阿 12.33达 12.54女 14.07达 15.39女 15.75达 16.50阿 17.43达 18.48阿 19.32女',
    '20.49阿 20.82达 22.53阿 22.98奥 24.84奥 26.97奥 28.26女 28.71女 29.70阿 31.53达 31.74女 33.06达 34.59女 34.95奥 35.67阿 36.42达 37.65阿 38.52女',
    '39.63阿 40.53达 42.06奥 43.95奥 46.08奥 47.43女 47.94女 49.53阿 50.76达 51.54阿 52.53达 53.70女 54.09达 55.50阿 55.92奥 57.60女',
    '59.07达 59.55阿 61.17奥 63.06奥 65.19奥 66.63女 67.05奥 68.10阿 69.96达 70.14女 71.49达 72.93女 73.17奥 74.10阿 74.73达 76.08阿 76.92女',
    '78.09阿 78.36达 80.07阿 80.49奥 82.38奥 84.48奥 85.77女 86.28女 87.27阿 89.07达 89.28阿 90.60达 92.16女 92.49奥 93.27阿 93.96达 95.25阿 96.15女',
    '97.26阿 97.56达 99.27阿 99.72奥 101.58奥 103.68奥 105.15女 105.54奥 107.16阿 108.48达 109.17阿 110.22达 111.45女 111.84达 113.19阿 113.52奥 115.41女 117.15阿 117.66达 119.13阿 119.31达',
  ]],
  [N.anastasyaDionaExample, '女达阿猫', 34.71, 69, 220, '001111', [
    '3.99猫 4.11达 5.64阿 5.88达 8.76女 9.66阿 11.43女 12.27女 13.14达 13.65阿 15.18女 18.00女',
    '19.68阿 24.66猫 24.78达 26.22阿 26.64达 28.17阿 29.85猫 30.18阿 32.64女 33.42女 34.17阿 36.51女 38.19阿 38.67达 40.17阿',
    '45.39猫 45.54达 46.95阿 47.37达 48.93阿 50.55达 50.94阿 53.40女 54.24达 54.93阿 57.24女 58.05达 58.95阿 60.18女',
    '66.12猫 66.24达 67.71阿 68.13达 69.66阿 71.22达 71.67阿 74.25女 74.64达 75.66阿 78.24女 79.71阿 81.18女',
    '87.06猫 87.15达 88.74阿 89.01达 90.72阿 92.37达 92.73阿 95.40女 95.79达 96.75阿 99.42女 100.74阿 102.30女',
    '108.09猫 108.21达 109.74阿 110.10达 111.72阿 113.28达 113.73阿 116.25女 117.09达 117.75阿',
  ]]
];

for (const [make, names, seconds, covered, hits, q, log] of recorded) {
  test(names + ' · 六轮反应时刻、触发者、Q 前冰底和分轮继承', () => {
    const s = make(0, true).state;
    const result = N.calculate(s);
    const { aura, members } = result;
    const reactions = aura.events.filter(e => e.reacted);
    assert.equal(aura.implicit + aura.estimated + aura.outside, 0);
    assert.equal(aura.reactions, reactions.length);
    assert.equal(reactions.map(e => e.time.toFixed(2) + names[e.slot]).join(' '), log.join(' '));
    assert.equal(aura.events.filter(e => e.skill === '11495-4-0-0')
      .map(e => +(e.before === 'Cryo')).join(''), q);
    near(aura.seconds, seconds);
    const m = members[0].coverage;
    assert.deepEqual([m.covered, m.hits], [covered, hits]);
    near(m.weighted, names === '女奥达阿' ? .52115176 : .36468168);
    const split = Array.from({ length: 6 }, (_, i) => N.simulateAura(N.restore(make(i + 1, true).state)));
    const record = e => [e.at, e.skill, e.before, !!e.applied, !!e.reacted, e.after];
    assert.deepEqual(split.flatMap(a => a.events.map(record)), aura.events.map(record));
    near(split.reduce((total, a) => total + a.seconds, 0), seconds);
    s.combat.cryo = false;
    const dry = N.calculate(s);
    s.combat.cryo = true;
    const ice = N.calculate(s);
    for (const member of members) {
      near(member.total - dry.members[member.slot].total, member.coverage.gain);
      near(ice.members[member.slot].total - dry.members[member.slot].total, member.coverage.possible);
    }
  });
}

function hit(clock, at, element = 'Cryo', gauge = 1, icd = 'every', key = 'test') {
  const event = { at, element, gauge, icd, key };
  clock.apply(event);
  return event;
}

test('附着以毫秒为单位，按命中前状态判定，反应溢出的元素不会残留', () => {
  const clock = N.auraClock({}, 0, 30);
  const first = hit(clock, 0, 'Cryo', 2);
  assert.equal(first.before, '');
  near(first.afterU, 1.6);
  const weak = hit(clock, 1500, 'Cryo');
  near(weak.beforeU, 1.4);
  near(weak.afterU, 1.4);
  const reaction = hit(clock, 3000, 'Electro');
  assert.ok(reaction.reacted);
  assert.equal(reaction.before, 'Cryo');
  near(reaction.afterU, .2);
  assert.equal(hit(clock, 3100, 'Electro', 2).after, '');
  assert.equal(hit(clock, 4000, 'Cryo').before, '');
  assert.equal(hit(clock, 13500, 'Electro').before, '');
  const completed = clock.finish();
  assert.equal(completed.reactions, 2);
  near(completed.seconds, 3.1 + 9.5);
  assert.deepEqual(completed.windows, [[0, 3.1], [4, 13.5]]);
  for (const gauge of [1, 2, 4]) {
    const one = N.auraClock({}, 0, 25);
    hit(one, 0, 'Cryo', gauge);
    near(one.finish().seconds, 7 + 2.5 * gauge);
  }
});

test('附着冷却的命中重置不影响时间重置，同毫秒按序结算', () => {
  const clock = N.auraClock();
  const sequence = (icd, times) => times.map(t => !!hit(clock, t, 'Cryo', 1, icd, icd).applied);
  assert.deepEqual(sequence('standard', [0, 10, 20, 30, 2499, 2500, 2600, 2700, 2800]),
    [true, false, false, true, false, true, false, false, true]);
  assert.deepEqual(sequence('hunt', [3000, 3100, 3200, 4600]), [true, false, true, true]);
  assert.deepEqual(sequence('timer', [5000, 5000, 7499, 7500]), [true, false, false, true]);
  assert.equal(hit(clock, 7600, 'Electro', 0).after, 'Cryo');
  assert.equal(hit(clock, 7600, 'Electro').after, '');
});

function fixture() {
  const s = N.anastasyaExample(1, true).state;
  for (const id of s.party) {
    s.builds[id].axis = [{ ...N.newRow(D.characters[id], 'custom'), count: 0 }];
  }
  s.builds[queen].artifactTotals = { cr: 71 };
  Object.assign(s.builds[queen].axis[0], { count: 1, hits: 2, hitTime: 0, hitInterval: .1,
    element: 'Cryo', icd: 'every', rates: { atk: 100 } });
  return s;
}

test('一项多段在无冰 92% 和有冰 107% 两端各自封顶后，再平均为 96%', () => {
  const s = fixture();
  const r = N.calculate(s);
  const row = r.rows[0];
  near(row.aura.dryCr, .92);
  near(row.aura.iceCr, 1);
  near(row.factors.cr, .96);
  near(row.aura.gain, row.aura.possible / 2);
  near(row.expected, row.nonCrit + (row.critical - row.nonCrit) * .96);
  s.combat.resonance = false;
  near(N.calculate(s).members[0].coverage.gain, 0);
  s.combat.resonance = true;
  s.builds[queen].overrides.cr = 89;
  near(N.calculate(s).rows[0].factors.cr, .89);
});

test('同刻优先级、前后间隔与共享冷却组可编辑，锁定、零次和停用的伤害不附着', () => {
  const s = fixture(), lead = s.builds[queen].axis[0];
  Object.assign(lead, { hitTime: 1, hitOrder: 1, icdGroup: 'A', icd: 'standard',
    count: 2, repeatInterval: .5 });
  Object.assign(s.builds[danica].axis[0], { count: 1, element: 'Electro', icd: 'every', hitTime: 1 });
  s.builds[odette].axis.push({ ...N.newRow(D.characters[odette], 'passive-C1-0'), hitTime: .1, gauge: 1 });
  const timeline = N.simulateAura(N.restore(N.snapshot(s)));
  assert.deepEqual(timeline.events.map(e => e.time), [1, 1, 1.1, 1.5, 1.6]);
  assert.ok(timeline.events[1].reacted);
  assert.equal(timeline.events[1].key, queen + '/A');
  lead.hitOrder = -1;
  assert.ok(N.simulateAura(s).events[1].reacted);
  assert.equal(N.simulateAura(s).events[1].id, danica);
  s.builds[danica].damageEnabled = false;
  assert.equal(N.simulateAura(s).events.length, 4);
  lead.element = 'Pyro';
  const unsupported = N.calculate(s);
  assert.match(unsupported.aura.error, /火/);
  s.combat.cryo = false;
  near(N.calculate(s).total, unsupported.total);
});

test('共享伤害缓存保留各自的附着判定，优化器随队友附着时刻更新', () => {
  const s = fixture(), lead = s.builds[queen], row = lead.axis[0];
  delete lead.artifactTotals;
  lead.optimize = { mode: 'auto', budget: 35, locks: lead.mains };
  Object.assign(row, { hits: 1, hitTime: 1, gauge: 0 });
  lead.axis.push({ ...N.copy(row), hitTime: 5 });
  const other = s.builds[odette].axis[0];
  Object.assign(other, { count: 1, element: 'Cryo', hitTime: 2, icd: 'every' });
  for (const [time, mask] of [[2, [0, 1]], [0, [1, 1]], [6, [0, 0]]]) {
    other.hitTime = time;
    const r = N.calculate(s);
    assert.deepEqual(r.rows.map(x => x.aura.covered), mask);
    near(r.main, r.plan.score);
    near(r.main, N.calculateFixed(s, r.plan).main);
  }
});
