const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const active = state => state.builds[state.party[0]];
const sum = values => Object.values(values).reduce((a, b) => a + b, 0);
function member(name) {
  return Object.values(D.characters).find(c => c.name === name);
}
function party(...names) {
  const state = N.defaultState();
  state.party.fill('');
  names.forEach((name, i) => N.setMember(state, i, member(name).id));
  return state;
}
function valid(plan) {
  assert.ok(plan.used <= plan.budget);
  assert.equal(sum(plan.rolls), plan.used);
  assert.equal(plan.pieces.length, 5);
  assert.ok(N.canRoll(N.rollCapacity(plan.mains), plan.rolls));
  const totals = {};
  plan.pieces.forEach((piece, i) => {
    assert.equal(piece[['hp', 'atk', ...plan.mains][i]], undefined);
    assert.ok(Object.keys(piece).length <= 4);
    assert.ok(sum(piece) - Object.keys(piece).length <= 5);
    for (const [k, n] of Object.entries(piece)) totals[k] = (totals[k] || 0) + n;
  });
  assert.deepEqual(totals, plan.rolls);
  for (const [key, n] of Object.entries(totals)) near(plan.sub[key], n * N.rollValues[key]);
}

test('正式角色、所有形态和预览角色两种定位的装备合法，自动分配回算与完整结算一致', () => {
  const s = N.defaultState();
  for (const c of Object.values(D.characters)) {
    for (const role of ['lead', 'support']) {
      const preset = N.presetFor(c.id, role);
      const build = N.newBuild(c.id, role);
      assert.equal(D.weapons[build.weaponId].type, c.type, c.display);
      assert.deepEqual(build.sets, preset.sets);
      assert.ok(build.sets.every(id => D.artifacts[id]), c.display);
      assert.ok(build.mains.every((k, i) => N.mains[i].includes(k)), c.display);
      assert.ok(preset.note && (!preset.source || preset.source.startsWith('https://')));
    }
    N.setMember(s, 0, c.id);
    const r = N.calculate(s);
    assert.ok(Number.isFinite(r.main), c.display);
    assert.equal(r.plan.budget, 35);
    valid(r.plan);
    near(r.main, r.plan.score);
    near(r.main, N.calculateFixed(s, r.plan).main);
  }
});

test('角色换位时分别记住主 C 与辅助的武器、套装和面板，存档恢复后仍可换回', () => {
  const s = N.defaultState(), id = member('钟离').id;
  const z = s.builds[id];
  assert.equal(z.weaponId, '13303');
  assert.deepEqual(z.sets, ['15017', '15017']);
  N.setWeapon(z, '13407');
  z.mains[1] = 'Geo';
  z.sub.hp = 321;
  z.damageEnabled = false;
  z.options['char.shield'] = false;
  N.setMember(s, 0, id);
  assert.equal(z.weaponId, '13501');
  assert.deepEqual(z.sets, ['15014', '15007']);
  assert.equal(N.calculate(s).plan.used, 35);
  z.optimize = { mode: 'auto', locks: ['hpPct', '', 'cd'], budget: 31 };
  const restored = N.restore(N.snapshot(s)), copy = restored.builds[id];
  N.setMember(restored, 0, '10000073');
  assert.equal(copy.weaponId, '13407');
  assert.equal(copy.mains[1], 'Geo');
  assert.equal(copy.sub.hp, 321);
  assert.equal(copy.damageEnabled, false);
  assert.equal(N.calculate(restored).members[3].total, 0);
  assert.equal(copy.options['char.shield'], false);
  N.setMember(restored, 0, id);
  assert.equal(copy.weaponId, '13501');
  assert.deepEqual(copy.optimize, z.optimize);
  const plan = N.calculate(restored).plan;
  assert.equal(plan.mains[0], 'hpPct');
  assert.equal(plan.mains[2], 'cd');
  assert.equal(plan.used, 31);
  valid(plan);
});

test('示例队伍合计 35 条，优化不会改写存档。改队友出招不换主 C 面板，关圣遗物和手动输入生效', () => {
  const s = N.defaultState(), b = active(s), before = N.snapshot(s);
  const r = N.calculate(s);
  assert.equal(r.plan.used, 35);
  assert.deepEqual(N.snapshot(s), before);
  assert.deepEqual(r.plan.mains, ['em', 'Dendro', 'cr']);
  assert.deepEqual(r.plan.rolls, { em: 1, cr: 12, cd: 22 });
  near(r.main, 68384.76276085214);
  assert.ok(r.main > N.calculateFixed(s).main);
  const ally = s.builds[s.party[2]];
  N.selectMode(ally, 'axis');
  ally.axis[0].count = 3;
  const plus = N.calculate(s);
  assert.equal(plus.plan, r.plan);
  near(plus.total, r.total + r.members[2].total * 2);
  assert.equal(plus.members[2].rows[0].team[0].artifactPlan, r.plan);
  assert.equal(plus.members[2].rows[0].lead.artifactPlan, undefined);
  b.optimize.mode = 'manual';
  b.mains = [...r.plan.mains];
  b.sub = { ...r.plan.sub };
  near(N.calculate(s).main, r.main);
  assert.equal(N.calculate(s).plan, null);
  b.optimize.mode = 'auto';
  b.artifacts = false;
  const bare = N.calculate(s);
  assert.equal(bare.plan, null);
  assert.ok(!bare.rows[0].lead.applied.some(a => a.source === '圣遗物'));
  assert.ok(bare.main < r.main);
});

test('旧存档保留手填值，恢复时限制预算和主词条范围', () => {
  const s = N.defaultState(), b = active(s);
  b.sub = { hpPct: 20, cr: 30, em: 61 };
  delete b.optimize;
  const old = N.restore(s);
  assert.equal(active(old).optimize.mode, 'manual');
  assert.deepEqual(active(old).sub, b.sub);
  near(N.calculate(old).main, N.calculateFixed(s).main);
  b.optimize = { mode: 'auto', budget: 99, locks: ['Pyro', 'cr', 'cd'] };
  assert.deepEqual(active(N.restore(s)).optimize, { mode: 'auto', budget: 45, locks: ['', '', 'cd'] });
  b.optimize.budget = -2;
  const zero = N.calculate(N.restore(s)).plan;
  assert.equal(zero.used, 0);
  valid(zero);
});

test('45 条满预算可以逐件复现，每件四种初始词条和五次强化', () => {
  const s = N.defaultState();
  active(s).optimize.budget = 45;
  const r = N.calculate(s);
  assert.equal(r.plan.used, 45);
  valid(r.plan);
  for (const piece of r.plan.pieces) {
    assert.equal(Object.keys(piece).length, 4);
    assert.equal(sum(piece), 9);
  }
  near(r.plan.score, r.main);
});

test('仅计超绽放时三精通主属性只留花羽共 12 条，锁精通后没有有效词条', () => {
  const s = party('雷电将军'), b = active(s);
  Object.assign(b.single, { reaction: 'hyperbloom', onlyReaction: true });
  const r = N.calculate(s);
  assert.deepEqual(r.plan.mains, ['em', 'em', 'em']);
  assert.deepEqual(r.plan.rolls, { em: 12 });
  valid(r.plan);
  b.overrides.em = 1000;
  const locked = N.calculate(s);
  assert.equal(locked.plan.used, 0);
  near(locked.rows[0].lead.panel.em, 1000);
  b.overrides = { cr: 100 };
  b.single.onlyReaction = false;
  const full = N.calculate(s);
  assert.equal(full.plan.rolls.cr, undefined);
  assert.ok(!full.plan.mains.includes('cr'));
  valid(full.plan);
});

test('同一自定义轴按次数合计，独立条件、双暴上限与零次数同时生效', () => {
  const s = N.defaultState(), b = active(s), c = D.characters[s.party[0]];
  N.selectMode(b, 'axis');
  b.axis.push({ ...N.newRow(c, 'custom'), rates: { atk: 220, hp: 2 }, reaction: 'vaporize',
    count: 2, hits: 3, procs: 2, element: 'Pyro', mods: { cr: 45 } });
  N.setIndependent(s, b.axis[1], true);
  b.axis[1].localOptions[c.id]['char.burst'] = false;
  b.axis[0].count = 3;
  const both = N.calculate(s);
  assert.equal(both.rows[0].lead.artifactPlan, both.rows[1].lead.artifactPlan);
  near(both.main, both.plan.score);
  valid(both.plan);
  const first = N.copy(s), second = N.copy(s);
  active(first).axis[1].count = 0;
  active(second).axis[0].count = 0;
  const a = N.calculate(first), d = N.calculate(second);
  for (const p of [a.plan, d.plan]) assert.ok(both.main >= N.calculateFixed(s, p).main - 1e-6);
  assert.ok(both.main <= a.main + d.main + 1e-6);
  b.axis.forEach(row => { row.count = 0; });
  const empty = N.calculate(s);
  near(empty.main, 0);
  near(empty.total, empty.support);
  assert.ok(empty.support > 0);
  assert.equal(empty.plan.used, 0);
});

test('独立穷举小预算下全部 420 种主词条和 10 种副属性，核对生命转攻击、蒸发与双暴', () => {
  const s = party('胡桃', '行秋'), b = active(s);
  b.single = { ...N.newRow(member('胡桃'), member('胡桃').hits[0].id), reaction: 'vaporize' };
  b.optimize.budget = 1;
  const auto = N.calculate(s);
  let best = 0;
  for (const sand of N.mains[0]) for (const cup of N.mains[1]) for (const hat of N.mains[2]) {
    for (const [key, value] of Object.entries(N.rollValues)) {
      const result = N.calculateFixed(s, { mains: [sand, cup, hat], sub: { [key]: value } });
      best = Math.max(best, result.main);
    }
  }
  near(auto.main, best);
});

test('35 条攻击直伤独立穷举攻百分比、固定攻击和双暴，含强化容量', () => {
  const s = party('迪卢克');
  let best = 0;
  for (const cup of ['Pyro', 'atkPct']) for (const hat of ['atkPct', 'cr', 'cd']) {
    const mains = ['atkPct', cup, hat];
    const { lead, hit } = N.calculateFixed(s, { mains, sub: {} }).rows[0];
    const cap = N.rollCapacity(mains), p = { ...lead.panel }, unit = N.rollValues;
    for (let atkPct = 0; atkPct <= cap.atkPct * 6; atkPct++) {
      for (let atk = 0; atk <= Math.min(35 - atkPct, cap.atk * 6); atk++) {
        p.atk = lead.panel.atk + atk * unit.atk + lead.panel.baseAtk * atkPct * unit.atkPct / 100;
        for (let cr = 0; cr <= 35 - atkPct - atk; cr++) {
          const cd = 35 - atkPct - atk - cr;
          if (!N.canRoll(cap, { atk, atkPct, cr, cd })) continue;
          p.cr = lead.panel.cr + cr * unit.cr;
          p.cd = lead.panel.cd + cd * unit.cd;
          best = Math.max(best, N.damage(hit, p, s.enemy, lead.level).expected);
        }
      }
    }
  }
  near(N.calculate(s).main, best);
});
