const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');
require('../data/anastasya.js');
require('../data/anastasya-diona.js');
const { actors, newRotation, castAction: action, skills, rotationTeam } = N.queenActions;
const { queen, odette, danica, alyosha, diona } = actors;
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' vs ' + y);
const sample = (team, rounds = 3) => {
  const make = team === 'odette' ? N.anastasyaExample : N.anastasyaDionaExample;
  const s = make(0, true).state;
  s.rotation = { ...newRotation(team), rounds };
  return s;
};
const axis = (p, id) => p.state.builds[id].axis.filter(x => x.count > 0);
const energy = (p, id) => p.energy.find(m => m.id === id);
const q = r => r.aura.events.filter(e => e.skill === '11495-4-0-0');
const ice = r => q(r).map(e => +(e.before === 'Cryo')).join('');

test('六命快速轴保留普通裁三，逐击计算全队荣勋、辉域和限时套装，低命可还原', () => {
  for (const [first, expected] of [[true, [629447, 767767, 980083]], [false, [628261, 766437, 980893]]]) {
    const s = N.restore(N.queenFastExample(first).state);
    const before = N.copy(s.rotation);
    for (const cons of [6, 5, 2, 6]) {
      s.builds[queen].cons = cons;
      const r = N.calculate(s), p = r.rotation;
      assert.ok(p.feasible);
      assert.equal(r.duration, 120);
      assert.equal(Math.round(r.dps), expected[[2, 5, 6].indexOf(cons)]);
      const catchBall = energy(p, queen).receipts.find(e => e.label.includes('幻灵夜舞'));
      assert.equal(catchBall.active, queen);
      near(catchBall.add, 17.04);
      const basic = r.rows.filter(x => x.hit.id === '11495-8-0-0');
      assert.equal(basic.length, 6);
      near(basic[0].factors.power, 1.3);
      const strikes = r.rows.filter(x => x.hit.queenSix);
      assert.equal(strikes.length, cons === 6 ? 6 : 0);
      if (cons < 6) continue;
      for (const hit of strikes) {
        assert.equal(hit.hit.level, 13);
        near(hit.factors.power, 2.5);
        near(hit.factors.elevation, 1.25);
        near(hit.hit.rates.atk, basic[0].hit.rates.atk);
        const medal = hit.lead.sources.find(v => v.label.startsWith('荣勋'));
        near(medal.stats.atkPct, 39);
        near(medal.stats.em, 156);
        near(medal.stats.cd, 62.4);
        for (const set of ['15048', '15017', '15007'])
          assert.ok(hit.lead.sources.some(v => v.unique === 'set-' + set));
      }
      near(N.calculate(N.restore(N.snapshot(p.state))).dps, r.dps);
    }
    assert.deepEqual(s.rotation, before);
  }
});

test('六命点按允许提前，重复、未长按、已解封、低命不可偷加额外伤害', () => {
  const s = sample('odette', 1);
  const hit = N.queenActions.sixHits[0].id;
  s.builds[queen].cons = 6;
  const simulate = (...rows) => {
    s.rotation.six = { opener: [...rows.map(k => action(k)), action('wait', 22)] };
    return N.calculate(s);
  };
  const early = simulate('queenE', 'queenSix', 'queenSix');
  assert.equal(axis(early.rotation, queen).filter(r => r.skill === hit).length, 1);
  assert.equal(early.rows.find(r => r.hit.queenSix).lead.sources.find(v => v.label.startsWith('荣勋')).stats.em, 156);
  assert.ok(early.rotation.problems.some(c => c.key === 'queenSix'));
  for (const order of [['queenSix'], ['queenE', 'queenQ', 'queenN3', 'queenN3', 'queenN3', 'queenSix']]) {
    const r = simulate(...order);
    assert.ok(r.rotation.problems.some(c => c.key === 'queenSix'));
    assert.ok(!r.rows.some(v => v.hit.queenSix));
  }
  s.builds[queen].cons = 5;
  assert.equal(N.evaluate(s, N.newRow(D.characters[queen], hit), 1).total, 0);
});

for (const [team, duration, first, loop, pattern] of [
  ['odette', 58.8, 20400, 19200, '111111'], ['diona', 61.3, 18870, 20980, '001111']
]) {
  test(team + ' · 占场和释放次数决定轴长，跨轮命中按时刻归属，原轴与自动轴独立恢复', () => {
    const s = sample(team);
    const before = JSON.stringify(s);
    const r = N.calculate(s), plan = r.rotation;
    assert.equal(JSON.stringify(s), before);
    assert.equal(rotationTeam(s.party), team);
    assert.equal(r.duration, duration);
    assert.equal(plan.rounds[0].end, first);
    assert.equal(plan.rounds.at(-1).end - plan.rounds.at(-1).start, loop);
    assert.equal(plan.casts.filter(c => c.at < plan.limit).reduce((n, c) => n + c.end - c.at, 0), plan.limit);
    assert.deepEqual(plan.problems, []);
    assert.equal(plan.rounds.length, 4);
    assert.equal(q(r).length, 3);
    assert.equal(ice(r), pattern.slice(0, 3));
    assert.equal(r.teamCount, r.aura.events.length);
    assert.ok(r.aura.events.every(e => e.at < plan.limit));
    assert.ok(axis(plan, alyosha).some(v => v.hitTime * 1000 > first &&
      v.hitTime * 1000 < first + 2300 && v.offField && v.skill.startsWith('11485-')));
    assert.ok(!plan.feasible);
    for (const state of [N.restore(N.snapshot(s)), N.restore(N.snapshot(plan.state))]) {
      const restored = N.calculate(state);
      near(restored.dps, r.dps);
      assert.equal(ice(restored), ice(r));
    }
    near(N.calculateFixed(s).total, r.total);
    s.rotation.rounds = 6;
    const six = N.calculate(s);
    assert.equal(ice(six), pattern);
    assert.equal(six.rotation.energy[0].checks.length, 7);
    const replayQ = q(N.calculate({ ...s, rotation: null }));
    q(six).forEach((e, i) => assert.ok(Math.abs(e.at - replayQ[i].at) <= 300));
    s.rotation.enabled = false;
    assert.equal(N.calculate(s).rotation, undefined);
    assert.equal(N.calculate(s).aura.events.length, N.simulateAura(s).events.length);
  });
}

test('改动后台技能的触发条件和首击延迟会改变协同与女皇 Q 的冰底', () => {
  const s = sample('diona');
  const full = N.calculate(s);
  const paws = p => axis(p, diona).filter(v => v.skill === '10392-0-0-0');
  const follow = p => paws(p).filter(v => v.name.includes('协同'));
  assert.equal(paws(full.rotation).length - follow(full.rotation).length, 15);
  assert.equal(follow(full.rotation).length, 36);
  assert.equal(full.rotation.gains.filter(e => e.created < full.rotation.limit && e.label.includes('猫爪')).length, 3);
  assert.equal(axis(full.rotation, danica).filter(v => v.skill === '11472-1-0-0').length, 2);
  assert.equal(full.rotation.rounds[1].part, 'second');
  assert.ok(full.rotation.casts.some(c => c.round === 2 && c.key === 'alyoshaN1'));
  s.rotation.loop.find(x => x.key === 'alyoshaQ').delay -= .30;
  assert.equal(ice(N.calculate(s)), '000');
  s.rotation = newRotation('diona');
  s.builds[diona].options['char.unlocked'] = false;
  const disabled = N.calculate(s);
  assert.equal(follow(disabled.rotation).length, 0);
  assert.equal(ice(disabled), '000');
  s.rotation.preAnchor = false;
  const p = N.compileRotation(s);
  assert.ok(!axis(p, danica).some(v => v.hitTime < 19.1));
  assert.ok(p.problems.some(x => x.key === 'danicaGuard' && /定锚/.test(x.text)));
});

test('奥黛塔双 E、QE、命座追击和倒影自然结束按动作展开', () => {
  const s = sample('odette', 1);
  const count = (p, skill) => axis(p, odette).filter(v => v.skill === skill).length;
  const original = N.compileRotation(s);
  assert.equal(count(original, '11502-1-0-0'), 3);
  assert.equal(count(original, '11502-2-0-0'), 1);
  assert.equal(count(original, '11502-3-0-0'), 5);
  assert.equal(count(original, '11502-5-0-0'), 4);
  assert.equal(count(original, 'passive-C1-0'), 0);
  s.builds[odette].cons = 2;
  s.rotation.opener[1] = action('odetteQ');
  const qe = N.calculate(s).rotation;
  assert.equal(count(qe, '11505-0-0-0'), 3);
  assert.equal(count(qe, '11505-1-0-0'), 1);
  assert.equal(count(qe, '11502-2-0-0'), 1);
  assert.equal(count(qe, 'passive-C1-0'), 1);
  assert.equal(energy(qe, odette).checks[0].cost, 60);
  assert.ok(!qe.problems.some(x => x.key === 'odetteX'));
  assert.equal(qe.gains.filter(g => g.created < qe.limit && g.label.includes('奥黛塔')).length, 1);
  s.rotation.opener = [action('odetteE'), action('wait', 22)];
  const solo = N.compileRotation(s);
  assert.equal(axis(solo, odette).length, 11);
  assert.ok(axis(solo, odette).every(v => v.reaction === 'none'));
  assert.equal(axis(solo, danica).length, 0);
});

test('猎场和图加林按命座改变次数，只有撕咬激活已有印记，六命叠两层', () => {
  const s = sample('odette', 1);
  s.rotation.opener = [action('alyoshaE'), action('alyoshaQ'), action('queenE'), action('queenN3', 1.4, 3), action('wait', 20)];
  const full = N.compileRotation(s);
  assert.equal(axis(full, alyosha).length, 21);
  const rows = axis(full, queen);
  assert.ok(rows[0].hitTime > 1.46 && rows[0].hitTime < 2.09);
  assert.equal(rows[0].localOptions[alyosha]['char.stacks'], 0);
  assert.equal(rows[1].localOptions[alyosha]['char.stacks'], 1);
  assert.equal(rows.at(-1).localOptions[alyosha]['char.stacks'], 2);
  s.builds[alyosha].cons = 0;
  const base = N.compileRotation(s);
  assert.equal(axis(base, alyosha).length, 15);
  assert.equal(axis(base, queen).at(-1).localOptions[alyosha]['char.stacks'], 1);
  assert.ok(base.gains.every(g => g.label !== '阿罗夏一命'));
});

test('技能冷却、点长按共用、切人、特殊 E、女皇封存和裁灭顺序均有诊断', () => {
  const s = sample('diona', 1);
  s.rotation.opener = [action('alyoshaE'), action('alyoshaHold'), action('dionaTap'), action('queenX2'), action('queenN3', .2)];
  const bad = N.compileRotation(s).problems.filter(p => p.round === 1);
  for (const note of ['技能冷却', '切人冷却', '需按 Q', '荣耀', '普攻末段']) {
    assert.ok(bad.some(p => p.text.includes(note)), note);
  }
  s.rotation.loop = [action('dionaE'), action('dionaQ'), action('wait', 16)];
  const forecast = N.compileRotation(s);
  assert.ok(forecast.problems.some(p => p.round === 4 && p.key === 'dionaQ' && p.at >= forecast.limit));
  const o = sample('odette', 1);
  o.rotation.opener = [action('odetteE'), action('wait', 5.5), action('odetteX'), action('queenE'),
    action('queenQ'), action('queenN1'), action('queenX1'), action('alyoshaE')];
  const blocked = N.compileRotation(o);
  assert.ok(blocked.problems.some(p => p.key === 'odetteX' && /6 秒/.test(p.text)));
  assert.ok(blocked.problems.some(p => /解封进度/.test(p.text)));
  assert.ok(blocked.problems.some(p => /尚未解封/.test(p.text)));
  o.rotation.opener = [action('queenE'), action('queenQ'), action('queenN5'), action('alyoshaE')];
  assert.deepEqual(N.compileRotation(o).problems.filter(p => p.round === 1), []);
});

test('按到账时的前台分球，白球、同色和异色微粒分开，固定回能不吃充能', () => {
  near(N.particleEnergy('Cryo', 'Cryo', true), 3);
  near(N.particleEnergy('Cryo', 'Electro', false), .6);
  near(N.particleEnergy('Cryo', 'clear', false), 1.2);
  const plan = { config: { initial: 0 }, limit: 3000, swaps: [{ at: 0, id: queen }, { at: 500, id: odette }],
    casts: [1000, 2000, 3000].map((at, i) => ({ id: queen, at, round: 1 + i, cost: 50 })),
    gains: [{ at: 200, particles: 3, element: 'Cryo' }, { at: 500, particles: 5, element: 'Cryo' },
      { at: 700, target: queen, flat: 10 }, { at: 900, target: danica, flat: 20 },
      { at: 1000, created: 750, particles: 4, element: 'Cryo' }, { at: 1200, particles: 20, element: 'clear' }] };
  const score = { members: Object.values(actors).slice(0, 4).map(id => ({
    id, name: D.characters[id].display, rows: [{ lead: { panel: { er: 200 } } }]
  })) };
  const m = N.auditEnergy(score, plan)[0];
  const [first, second, next] = m.checks;
  near(first.raw, 18);
  near(first.flat, 10);
  near(first.before, 46);
  near(first.threshold, 4000 / 18);
  near(first.missing, 4);
  assert.equal(first.late.delay, 0);
  near(second.before, 50);
  near(second.overflow, 12.4);
  near(next.before, 0);
  assert.equal(next.threshold, Infinity);
  assert.ok(next.forecast);
});

test('奥不开大第 2 轮，达妮卡在切入护持时接到阿罗夏的球，直接开大', () => {
  const s = sample('odette', 6);
  const plan = N.calculate(s).rotation;
  const m = energy(plan, danica), check = m.checks[1];
  assert.equal(plan.config.initial, 0);
  near(m.er, 204.92);
  near(m.required, 200);
  near(m.worst, 0);
  assert.equal(m.checks.length, 7);
  assert.ok(m.checks.at(-1).forecast);
  const guard = plan.casts.find(c => c.round === 2 && c.key === 'danicaGuard');
  assert.equal(guard.at, 23630);
  assert.equal(check.entered, guard.at);
  assert.equal(check.handoff, undefined);
  assert.equal(guard.end, check.at);
  assert.equal(check.at, 24590);
  assert.deepEqual(check.full, { at: 23910, label: '阿罗夏 · 伏袭霆击', active: danica });
  assert.ok(guard.at < check.full.at && check.full.at < guard.hit);
  const ownParticles = m.receipts.find(e => e.label.endsWith('护持之志'));
  assert.equal(ownParticles.at, 25320);
  assert.equal(ownParticles.created, guard.hit);
  assert.ok(ownParticles.at > check.at);
  near(check.raw, 30);
  near(check.before, 60);
  near(check.overflow, 1.476);
  assert.equal(energy(plan, odette).checks.length, 0);
  assert.ok(energy(plan, queen).worst > 0);
  for (const [id, er] of [[queen, 114.89], [danica, 205.10], [alyosha, 249.24]]) {
    s.builds[id].overrides.er = er;
  }
  assert.ok(N.calculate(s).rotation.feasible);
  s.rotation.loop = s.rotation.loop.filter(a => a.key !== 'danicaGuard');
  assert.ok(N.compileRotation(s).problems.some(c => c.key === 'danicaQ' && /切入会自动护持/.test(c.text)));
});

test('改变飞行时间会改变接球人，不能把晚到的护持微粒借给本次 Q', () => {
  const s = sample('odette', 1);
  s.rotation.travel = .75;
  const p = N.calculate(s).rotation;
  const m = energy(p, danica), check = m.checks[1];
  assert.ok(check.forecast);
  assert.equal(m.receipts.find(e => e.at === 23610 && e.label.includes('伏袭')).active, alyosha);
  assert.equal(check.full, null);
  near(check.raw, 24);
  near(check.missing, 10.8192);
  near(check.threshold, 250);
  assert.equal(check.handoff.early, 20);
  assert.equal(check.handoff.active, alyosha);
  assert.match(check.handoff.label, /伏袭霆击/);
  near(check.handoff.extra, 12.2952);
  assert.equal(check.late.delay, 430);
  assert.match(check.late.label, /护持/);
  s.rotation.travel = 1.05;
  s.rotation.favonius = 'none';
  assert.ok(energy(N.calculate(s).rotation, danica).worst > 0);
});

test('无奥队预布锚只带入开场飞来的雷微粒，不补计场外伤害', () => {
  const s = sample('diona', 6);
  const r = N.calculate(s), m = energy(r.rotation, danica);
  assert.equal(m.receipts[0].label, '达妮卡 · 开场定锚');
  assert.equal(m.receipts[0].active, alyosha);
  assert.equal(m.receipts[0].particles, 5);
  assert.equal(m.checks[0].round, 2);
  near(m.worst, 0);
  near(m.required, 6000 / 32.4);
  assert.ok(!axis(r.rotation, danica).some(v => v.skill === '11472-0-0-0'));
  s.rotation.preParticles = false;
  const dry = N.calculate(N.restore(N.snapshot(s)));
  near(dry.total, r.total);
  assert.ok(energy(dry.rotation, danica).checks[0].missing > 12);
  assert.ok(energy(dry.rotation, alyosha).checks[0].missing > 17);
});

test('西风限制全队触发数、前台、冷却与指定角色，银昼按精炼回能', () => {
  const s = sample('odette', 1);
  N.setWeapon(s.builds[danica], '12401');
  const fav = () => {
    const p = N.compileRotation(s);
    return p.gains.filter(e => e.created < p.limit && e.label.includes('西风'));
  };
  assert.equal(fav().length, 1);
  s.rotation.favonius = 'each';
  assert.ok(fav().length > 1);
  s.rotation.favonius = alyosha;
  assert.deepEqual(fav().map(g => g.label), ['阿罗夏 · 西风']);
  s.builds[alyosha].overrides.cr = 0;
  assert.equal(fav().length, 0);
  s.rotation.favonius = 'none';
  assert.equal(fav().length, 0);
  const silver = () => N.compileRotation(s).gains.filter(g => g.label === '银昼');
  assert.equal(silver()[0].flat, 10);
  s.builds[queen].refinements['15517'] = 5;
  assert.equal(silver()[0].flat, D.weapons['15517'].refinements[4].params[5]);
  N.setWeapon(s.builds[queen], '15501');
  assert.equal(silver().length, 0);
});

test('主动轴更换武器和命座、切换双冰模式和词条寻优时仍重算', () => {
  for (const k of Object.keys(skills).filter(k => k.endsWith('Q'))) {
    assert.equal(skills[k].cost, D.characters[skills[k].id].energy);
  }
  const s = sample('odette', 1);
  for (const id of s.party) s.builds[id].overrides.er = 300;
  const original = N.calculate(s);
  assert.ok(original.rotation.feasible);
  s.rotation.cryo = false;
  const dry = N.calculate(s);
  assert.equal(dry.aura, null);
  assert.ok(dry.main < original.main);
  assert.deepEqual(dry.rotation.gains, original.rotation.gains);
  s.rotation.cryo = 'simulate';
  s.builds[odette].cons = 2;
  assert.ok(N.calculate(s).main > original.main);
  const b = s.builds[queen];
  b.optimize = { mode: 'auto', locks: b.mains, budget: 35 };
  const r = N.calculate(s);
  near(r.main, r.plan.score);
  near(N.optimizeArtifacts(s).score, r.main);
  N.setMember(s, 1, '');
  assert.ok(!N.enabledRotation(s));
  assert.equal(N.calculate(s).rotation, undefined);
});

test('无视回能只解除开大能量要求，保留伤害、附着、充能配置和预演冷却', () => {
  for (const team of ['odette', 'diona']) {
    const s = sample(team);
    s.rotation.favonius = 'none';
    s.rotation.travel = .75;
    const old = N.snapshot(s);
    delete old.rotation.ignoreEnergy;
    assert.equal(N.restore(old).rotation.ignoreEnergy, false);
    const normal = N.calculate(s);
    assert.ok(!normal.rotation.feasible);
    assert.ok(normal.rotation.energy.some(m => m.worst > 0));
    const before = N.snapshot(s);
    s.rotation.ignoreEnergy = true;
    const loaded = N.restore(N.snapshot(s));
    assert.equal(loaded.rotation.ignoreEnergy, true);
    const free = N.calculate(loaded);
    assert.ok(free.rotation.feasible);
    assert.deepEqual(free.rotation.energy, []);
    assert.deepEqual(free.rotation.gains, []);
    assert.equal(free.duration, normal.duration);
    near(free.dps, normal.dps);
    assert.deepEqual(q(free), q(normal));
    assert.deepEqual(free.members.map(m => m.total), normal.members.map(m => m.total));
    loaded.rotation.ignoreEnergy = false;
    assert.deepEqual(loaded.rotation, before.rotation);
    assert.deepEqual(N.calculate(loaded).rotation.energy, normal.rotation.energy);
    loaded.rotation.ignoreEnergy = true;
    loaded.rotation.rounds = 1;
    loaded.rotation.loop.push(action('queenQ'));
    const bad = N.calculate(loaded).rotation;
    assert.ok(!bad.feasible);
    assert.ok(bad.problems.some(p => p.at >= bad.limit && p.text.includes('技能冷却')));
  }
});

test('主动轴和排轴只读全队的女皇天赋设置，单招独立条件不会增减辉域层数', () => {
  const s = sample('odette');
  const build = s.builds[queen], row = build.single;
  N.setIndependent(s, row, true);
  for (const active of [true, false]) {
    build.options['char.a4'] = active;
    row.localOptions[queen]['char.a4'] = !active;
    const r = N.calculate(s);
    const q = r.rows.filter(e => e.hit.id === '11495-4-0-0');
    assert.deepEqual(q.map(e => e.hit.stacks), active ? [9, 10, 11] : [8, 9, 10]);
    assert.ok(q.every(e => e.lead.a4 === active));
    near(N.queenPlanner.makeScorer(s)({ ...s.rotation, ignoreEnergy: true }).dps, r.dps);
    assert.equal(N.member(s, queen, 0, row).a4, !active);
  }
});

test('极星辉域按 4 秒内有效附着计数，生成辉域的首击除外，女皇天赋加一层，逐击封顶', () => {
  for (const team of ['odette', 'diona']) {
    const s = sample(team, 6);
    for (const active of [true, false]) {
      s.builds[queen].options['char.a4'] = active;
      const r = N.calculate(s);
      let start, expires, previous;
      const events = r.aura.events;
      const seen = [];
      for (const [i, e] of events.entries()) {
        if (e.at >= expires) start = undefined;
        const row = r.members[e.slot].rows[e.index], hit = row.hit;
        const bonus = row.lead.applied.find(v => v.source === '极星辉域');
        if (hit.reaction === 'stellarConduct') {
          const tick = start == null ? null : start + 4000 * Math.floor((e.at - start) / 4000);
          const count = tick == null || tick === start ? 0 : events.slice(previous + 1, i)
            .filter(a => a.at >= tick - 4000 && a.at < tick && a.applied).length;
          const stacks = tick == null ? 0 : Math.min(12, count + Number(active));
          assert.equal(hit.stacks, stacks, team + ' ' + e.time + ' ' + e.skill);
          near(row.factors.multiplier, stacks ? 1.4 + .05 * stacks : 1);
          assert.equal(bonus, undefined);
          if (e.skill === '11495-4-0-0') seen.push(stacks);
        } else if (hit.stellarField) {
          const expected = hit.stacks ? 28 + hit.stacks : 20;
          assert.equal(bonus.stats.Cryo, expected);
          assert.equal(bonus.stats.Electro, expected);
        } else assert.equal(bonus, undefined);
        if (e.reacted) {
          if (start == null) { start = e.at; previous = i; }
          expires = e.at + 6000;
        }
      }
      if (active) assert.deepEqual(seen, team === 'odette' ? [9, 10, 11, 9, 8, 9] : [9, 11, 11, 11, 11, 11]);
    }
  }
});
