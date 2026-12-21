const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');

test('施放耗时按次数合计，保留手填轴长并同步伤害、优化和增益加权', () => {
  const s = N.defaultState(), [id, helper] = s.party, b = s.builds[id];
  N.setWeapon(b, '14502');
  N.selectMode(b, 'axis');
  s.combat.duration = 20;
  s.combat.autoDuration = true;
  assert.equal(N.calculate(s).duration, 20);
  Object.assign(b.axis[0], { castTime: 1.35, hits: 3, count: 4 });
  b.axis.push({ ...b.axis[0], castTime: 0, offField: true }, { ...b.axis[0], count: 0 });
  b.savedAxis = N.copy(b.axis);
  s.builds[helper].damageEnabled = false;
  s.builds[helper].single.castTime = 2.6;
  const restored = N.restore(N.snapshot(s));
  assert.equal(restored.builds[id].savedAxis[0].castTime, 1.35);
  const r = N.calculate(restored);
  assert.equal(r.duration, 8);
  assert.equal(r.dps, r.total / 8);
  assert.equal(r.rows[0].lead.options['w14502.stacks'].value, 1);
  assert.equal(restored.combat.duration, 20);
  restored.builds[helper].single.castTime = 14.6;
  const longer = N.calculate(restored);
  assert.equal(longer.duration, 20);
  assert.notEqual(longer.plan.score, r.plan.score);
  restored.combat.autoDuration = false;
  restored.builds[helper].single.castTime = 0;
  assert.equal(N.calculate(restored).dps, longer.dps);
});

function near(actual, expected, eps = 1e-7) {
  assert.ok(Math.abs(actual - expected) <= eps, `${actual} ≠ ${expected}`);
}
const rawHit = {
  element: 'Pyro', reaction: 'none', kind: 'skill', rates: { atk: 200 }, hits: 1, procs: 1
};
const panel = { atk: 2000, em: 0, cr: 50, cd: 100 };
const target = { level: 90, res: 10 };
function hit(row = {}, p = {}, enemy = {}, level = 90) {
  const spec = { ...rawHit, ...row };
  spec.reactionElement = N.reactionElement(spec.reaction, spec.element, spec.swirl);
  return N.damage(spec, { ...panel, ...p }, { ...target, ...enemy }, level);
}

test('米游社 80099828 玛薇卡普攻算例，区分暴击和期望', () => {
  const result = hit({ rates: { atk: 158.2 }, kind: 'normal', element: 'Physical' },
    { atk: 2517, cd: 262.5 }, { level: 85 }, 100);
  near(result.critical, 2517 * 1.582 * 3.625 * 0.9 * 200 / 385);
  assert.ok(Math.abs(result.critical - 6747) / 6747 < 0.001);
  near(result.expected, (result.nonCrit + result.critical) / 2);
});
test('负抗减半、高抗分支与减防、无视防御的独立上限', () => {
  near(N.resist(-30), 1.15);
  near(N.resist(0), 1);
  near(N.resist(74.9), 0.251);
  near(N.resist(75), 0.25);
  near(N.resist(100), 0.2);
  near(N.defense(90, 90, 0, 0), 0.5);
  near(N.defense(90, 100, 99, 60), 190 / 198);
  near(N.defense(80, 125, 30, 200), 1);
  near(hit({}, { cr: -10 }).expected, 1800);
  near(hit({}, { cr: 150 }).expected, 3600);
});
test('混合倍率、倍率提升与羽毛相互独立，增伤加算，擢升外乘', () => {
  const result = hit({ rates: { atk: 60, hp: 4, def: 20, em: 200 } },
    { hp: 20000, def: 1000, em: 200, cr: 100, power: 60, flat: 333,
      atkRate: 10, dmg: 10, elemental: 5, skill: 30, Pyro: 40, normal: 99, elevation: 10 });
  near(result.expected, ((1400 + 800 + 200 + 400) * 1.6 + 333) * 1.85 * 0.9 * 0.5 * 2 * 1.1);
});
test('蒸发、融化按触发元素区分 1.5/2 倍与多段触发数', () => {
  for (const [reaction, element, coeff] of [['melt', 'Cryo', 1.5], ['melt', 'Pyro', 2],
    ['vaporize', 'Pyro', 1.5], ['vaporize', 'Hydro', 2]]) {
    const result = hit({ reaction, element, hits: 4, procs: 2 }, { em: 200, reaction: 15 });
    near(result.expected, 2700 * (2 + 2 * coeff * (1 + 2.78 * 200 / 1600 + 0.15)));
  }
});
test('激化仅附加在触发段，受直伤乘区但不吃大权', () => {
  for (const [reaction, element, factor] of [['spread', 'Dendro', 1.25], ['aggravate', 'Electro', 1.15]]) {
    const result = hit({ reaction, element, hits: 3 }, { em: 300, power: 50, dmg: 50, flat: 100 });
    near(result.expected, (6100 * 3 + 1446.853 * factor * 2) * 1.5 * 1.5 * 0.5 * 0.9);
  }
});
test('剧变按独立抗性，独立暴击只对特定反应生效，能只计反应', () => {
  const p = { em: 1000, dmg: 150, ignore: 100, DendroShred: 30, transformCr: 20, transformCd: 100 };
  const row = { reaction: 'hyperbloom', element: 'Electro', procs: 2 };
  const both = hit(row, p, { resists: { Dendro: 0 } });
  const only = hit({ ...row, onlyReaction: true }, p, { resists: { Dendro: 0 }, level: 200 });
  near(both.extra, 2 * 1446.853 * 3 * (1 + 16 / 3) * 1.15 * 1.2);
  near(both.direct, 4000 * 2.5 * 0.9 * 1.5);
  near(only.expected, both.extra);
  near(hit({ reaction: 'swirl', element: 'Anemo', swirl: 'Hydro' }, {}, { resists: { Hydro: 90 } }).extra,
    1446.853 * 0.6 / 4.6);
});
test('月星天赋直伤绕开通用增伤、防御和普通附加，星超导区分层数', () => {
  for (const [reaction, multiplier] of [['lunarCharged', 3], ['lunarBloom', 1], ['lunarCrystallize', 1.6],
    ['stellarConduct', 1.6], ['stellarSwirl', 1]]) {
    const r = hit({ reaction, stacks: 4 }, { dmg: 120, Pyro: 100, em: 500, specialBase: 15, reaction: 40,
      specialFlat: 200, flat: 900, elevation: 10 }, { level: 200 });
    near(r.expected, (4000 * multiplier * 1.15 * (1 + 6 * 500 / 2500 + 0.4) + 200) * 0.9 * 1.1 * 1.5);
  }
});

function team(...ids) {
  const s = N.defaultState();
  s.party = ['', '', '', ''];
  for (const [i, id] of ids.entries()) N.setMember(s, i, id);
  // Isolate individual multipliers from automatic gear changes.
  s.builds[ids[0]].optimize.mode = 'manual';
  return s;
}

test('实际技能行解析重云四柄灵刃、闲云步天梯层数和雷泽狼魂', () => {
  function evaluate(id, match, cons, overrides = {}) {
    const s = team(id), c = D.characters[id];
    s.builds[id].cons = cons;
    s.builds[id].options['char.unlocked'] = true;
    const skill = c.hits.find(match);
    assert.ok(skill);
    return N.evaluate(s, { ...N.newRow(c, skill.id), ...overrides }, 1);
  }
  const Q = h => h.group === 'Q';
  assert.equal(evaluate('10000036', Q, 5).hit.hits, 3);
  assert.equal(evaluate('10000036', Q, 6).hit.hits, 4);
  assert.equal(evaluate('10000036', Q, 6, { hits: 2 }).hit.hits, 2);
  for (const [n, bonus] of [[1, 15], [2, 35], [3, 70]]) {
    const step = h => h.label.includes(n + '次步天梯');
    near(evaluate('10000093', step, 6).lead.panel.cd - evaluate('10000093', step, 5).lead.panel.cd, bonus);
  }
  const razor = evaluate('10000020', h => h.label.includes('狼魂'), 0).lead.panel;
  near(razor.flat, razor.atk * 0.7);
});

test('瓦雷莎特殊爆发按下落攻击结算，包含四命增伤和溢彩心念两项独立被动', () => {
  const id = '10000111', s = team(id), c = D.characters[id], b = s.builds[id];
  N.setWeapon(b, '14519');
  b.cons = 4;
  const skill = c.hits.find(h => h.label.includes('大火山崩落'));
  b.single = N.newRow(c, skill.id);
  const full = N.calculate(s).rows[0];
  b.options = { 'w14519.active': false, 'w14519.skillBurst': false };
  const first = N.calculate(s).rows[0];
  near(full.lead.panel.cd - first.lead.panel.cd, 68);
  assert.equal(first.hit.kind, 'plunge');
  near(first.lead.panel.dmg, 100);
  near(first.lead.panel.atkRate, 180);
  for (const [sunrise, dusk, cd] of [[true, false, 28], [false, true, 40], [true, true, 68]]) {
    b.options = { 'w14519.active': sunrise, 'w14519.skillBurst': dusk };
    near(N.calculate(s).rows[0].lead.panel.cd - first.lead.panel.cd, cd);
  }
});

test('满辉月曜增益由最近一次施法者决定，单招独立保存，移出队伍即失效', () => {
  const s = team('10000119', '10000125', '10000073', '10000016');
  const lead = s.builds[s.party[0]], c = D.characters[s.party[0]];
  lead.single = N.newRow(c, c.hits.find(h => h.reaction === 'lunarBloom').id);
  s.builds['10000073'].overrides.em = 800;
  s.builds['10000016'].overrides.atk = 4500;
  const auto = N.calculate(s).rows[0];
  assert.equal(auto.hit.moonSource, '10000016');
  lead.single.moonSource = '';
  const original = N.calculate(s).rows[0].lead.panel.reaction;
  near(auto.lead.panel.reaction - original, 36);
  N.selectMode(lead, 'axis');
  lead.axis[0].moonSource = '10000073';
  lead.axis.push({ ...lead.axis[0], moonSource: '10000016' });
  const pair = N.calculate(N.restore(N.snapshot(s))).rows;
  near(pair[0].lead.panel.reaction - original, 18);
  near(pair[1].lead.panel.reaction - original, 36);
  N.setMember(s, 2, '');
  const next = N.calculate(s).rows;
  near(next[1].lead.panel.reaction - next[0].lead.panel.reaction, 36);
  N.setMember(s, 1, '');
  const lone = N.calculate(s).rows;
  near(lone[0].lead.panel.reaction, lone[1].lead.panel.reaction);
  near(N.moonBonus({ element: 'Hydro', panel: { hp: 40000 } }), 24);
  near(N.moonBonus({ element: 'Geo', panel: { def: 3000 } }), 30);
});

test('极星辉域的冰雷增伤按层数生效，物理减抗只计一次', () => {
  const s = team('10000052', '10000133'), b = s.builds[s.party[0]];
  const auto = N.calculate(s).rows[0];
  assert.equal(auto.hit.stellarField, true);
  assert.equal(auto.hit.stacks, 12);
  b.single.stellarField = false;
  const base = N.calculate(s).rows[0];
  near(auto.factors.bonus - base.factors.bonus, 0.4);
  assert.equal(N.restore(N.snapshot(s)).builds[s.party[0]].single.stellarField, false);
  assert.ok(base.canStellar);
  b.single.stellarField = true;
  for (const [stacks, bonus] of [[0, 20], [1, 29], [12, 40]]) {
    b.single.stacks = stacks;
    const r = N.calculate(N.restore(N.snapshot(s))).rows[0];
    near(r.factors.bonus - base.factors.bonus, bonus / 100);
  }
  b.single.element = 'Physical';
  s.combat.superconduct = true;
  near(N.calculate(s).rows[0].factors.normalRes, -30);
  s.combat.superconduct = false;
  near(N.calculate(s).rows[0].factors.normalRes, -30);
  N.setMember(s, 1, '');
  near(N.calculate(s).rows[0].factors.normalRes, 10);
});

test('角色强化、队友附魔和逐招手动属性按顺序解析，切换条件不改原始倍率', () => {
  const s = team('10000046', '10000032'), b = s.builds['10000046'];
  const char = D.characters['10000046'];
  b.single = N.newRow(char, char.hits.find(h => h.kind === 'charged').id);
  b.single.reaction = 'vaporize';
  const row = () => N.calculate(s).rows[0];
  const infused = row();
  assert.equal(infused.hit.element, 'Pyro');
  assert.equal(infused.hit.reaction, 'vaporize');
  b.options['char.skill'] = false;
  assert.equal(row().hit.infusion.reason, '烈火与勇气');
  s.builds['10000032'].cons = 5;
  assert.equal(row().hit.element, 'Physical');
  assert.equal(row().hit.reaction, 'none');
  assert.equal(b.single.reaction, 'vaporize');
  s.builds['10000032'].cons = 6;
  assert.equal(row().hit.element, 'Pyro');
  assert.equal(row().hit.infusion.reason, '烈火与勇气');
  b.single.element = 'Hydro';
  assert.equal(row().hit.element, 'Hydro');
  assert.equal(row().hit.reaction, 'vaporize');
  assert.deepEqual(row().hit.rates, infused.hit.rates);
  delete b.single.element;
  N.setMember(s, 0, '10000026');
  const xiao = s.builds[s.party[0]];
  const x = D.characters[s.party[0]];
  assert.equal(x.name, '魈');
  xiao.single = N.newRow(x, x.hits.find(h => h.kind === 'plunge').id);
  assert.equal(row().hit.element, 'Anemo');
  xiao.options['char.burst'] = false;
  assert.equal(row().hit.element, 'Pyro');
  N.setMember(s, 2, '10000036');
  s.builds['10000036'].options['char.infusion'] = true;
  assert.ok(row().hit.infusion.conflict);
  N.setMember(s, 1, '');
  assert.equal(row().hit.element, 'Cryo');
  xiao.single.offField = true;
  assert.equal(row().hit.element, 'Physical');
});

test('独立触发条件随招式保存，涵盖主 C、队友、武器与套装，仍共用实际配装', () => {
  const s = team('10000046', '10000032'), b = s.builds['10000046'];
  const c = D.characters[s.party[0]];
  b.single = N.newRow(c, c.hits.find(h => h.kind === 'charged').id);
  b.options['w13501.active'] = true;
  N.selectMode(b, 'axis');
  const second = N.copy(b.axis[0]);
  b.axis.push(second);
  N.setIndependent(s, second, true);
  Object.assign(N.optionStore(s, second, c.id), {
    'char.skill': false, 'w13501.active': false, 'set15006.stacks': 1
  });
  N.optionStore(s, second, s.party[1])['char.burst'] = false;
  assert.ok(b.options['w13501.active']);
  assert.equal(b.options['char.skill'], undefined);
  let [first, last] = N.calculate(s).rows;
  assert.ok(first.lead.panel.atk > last.lead.panel.atk);
  assert.equal(first.hit.element, 'Pyro');
  assert.equal(last.hit.element, 'Physical');
  assert.equal(first.lead.config, last.lead.config);
  assert.equal(last.lead.settings['set15006.stacks'], 1);
  assert.equal(N.calculate(N.restore(N.snapshot(s))).main, first.total + last.total);
  N.setIndependent(s, second, false);
  near(N.calculate(s).main, first.total * 2);
  N.setIndependent(s, second, true);
  near(N.calculate(s).main, first.total + last.total);
  N.setMember(s, 2, '10000030');
  s.builds['10000030'].options['char.shield'] = false;
  [first, last] = N.calculate(s).rows;
  near(last.factors.normalRes, first.factors.normalRes - 20);
  N.selectSkill(second, c, 'custom');
  assert.equal(second.localOptions[c.id]['char.skill'], false);
});

test('命座追加伤害独立结算，降低命座后保留条目、伤害归零', () => {
  const s = N.defaultState(), c = D.characters[s.party[0]], b = s.builds[c.id];
  b.cons = 6;
  const parent = N.calculate(s).rows[0], extra = c.hits.find(h => h.requires === 'C6');
  b.single = N.newRow(c, extra.id);
  const proc = N.calculate(s).rows[0];
  near(proc.factors.talent, proc.lead.panel.atk * 2 + proc.lead.panel.em * 4);
  near(proc.factors.bonus, parent.factors.bonus);
  near(proc.factors.cr, parent.factors.cr);
  assert.deepEqual(proc.hit.rates, { atk: 200, em: 400 });
  b.cons = 5;
  b.single.reaction = 'bloom';
  const locked = N.calculate(N.restore(N.snapshot(s)));
  assert.equal(locked.main, 0);
  assert.ok(locked.support > 0);
  assert.equal(locked.total, locked.support);
  assert.ok(locked.rows[0].hit.locked);
  assert.equal(locked.rows[0].hit.id, extra.id);
  assert.equal(locked.extra, 0);
});

test('魔导角色需分别完成课业，秘仪由同队人数触发', () => {
  const s = team('10000029', '10000020'), a = s.builds[s.party[0]], b = s.builds[s.party[1]];
  assert.equal(N.calculate(s).rows[0].hexerei, true);
  a.options['char.unlocked'] = false;
  b.options['char.unlocked'] = false;
  assert.equal(N.calculate(s).rows[0].hexerei, false);
  a.options['char.unlocked'] = true;
  assert.equal(N.calculate(s).rows[0].hexerei, false);
  b.options['char.unlocked'] = true;
  assert.equal(N.calculate(N.restore(N.snapshot(s))).rows[0].hexerei, true);
  N.setMember(s, 1, '');
  assert.equal(N.calculate(s).rows[0].hexerei, false);
});

test('洛恩争胜按命座限制上限，四命在奇谋状态下施放爆发时补满', () => {
  const id = '10000129', s = team(id), b = s.builds[id], c = D.characters[id];
  b.single = N.newRow(c, c.hits.find(h => h.group === 'Q').id);
  b.options['char.points'] = 9999;
  near(N.calculate(s).rows[0].factors.power, 1.4);
  b.cons = 1;
  near(N.calculate(s).rows[0].factors.power, 2.2);
  b.options['char.points'] = 0;
  b.cons = 4;
  near(N.calculate(s).rows[0].factors.power, 2.2);
  b.options['char.scheme'] = false;
  near(N.calculate(s).rows[0].factors.power, 1);
});
test('纳西妲固定配装的实际基础面板、千夜浮梦、深林、精通、激化和多段结算', () => {
  const s = N.defaultState();
  s.builds[s.party[0]].optimize.mode = 'manual';
  s.builds[s.party[1]].overrides.em = 100;
  N.setWeapon(s.builds[s.party[2]], '11513');
  const a = N.calculate(s), lead = a.rows[0].lead;
  near(lead.panel.baseAtk, 23.275 * 8.739 + 95.57275 + 44.3358 * 8.01 + 186.7);
  const em = (115.2 + 57.6 * 4.594 + 187 + 60) * 1.25;
  near(lead.panel.em, em);
  near(a.rows[0].factors.normalRes, -40);
  const base = lead.panel.atk * 1.8576 + em * 3.7152;
  const add = 1446.853 * 1.25 * (1 + 5 * em / (em + 1200));
  const bonus = 1 + 0.466 + 0.15 + 0.3 + (em - 200) * 0.001 + 0.75;
  const crit = 1 + (0.05 + 0.311 + 0.23 + (em - 200) * 0.0003) * 1.16;
  near(a.main, (base + add) * bonus * 1.2 * 190 / 390 * crit);
  s.builds[s.party[0]].single.offField = true;
  near(N.calculate(s).rows[0].lead.panel.em, em / 1.25);
});
test('班尼特按白字加攻，命座等级和天赋参数来自当前数据', () => {
  const s = team('10000016', '10000032'), b = s.builds['10000032'];
  b.cons = 5;
  b.sets = ['', ''];
  b.sub.atk = 220;
  const result = N.calculate(s).rows[0], bennett = result.team[1];
  assert.equal(bennett.talents.Q, 13);
  const expected = bennett.panel.baseAtk * (D.characters[bennett.id].talents.Q.params[12][3] + 0.2);
  b.options['char.burst'] = false;
  near(result.lead.panel.atk - N.calculate(s).rows[0].lead.panel.atk, expected);
});
test('共鸣须满队，同种套装减抗只取一份，支持 2+2', () => {
  const s = team('10000073', '10000082');
  s.builds['10000082'].options['set15025.active'] = true;
  const first = N.calculate(s).rows[0];
  assert.equal(first.resonances.length, 0);
  near(first.lead.panel.DendroShred, 30);
  N.setMember(s, 2, '10000016');
  N.setMember(s, 3, '10000021');
  // Isolate Pyro resonance from Elegy, Noblesse and Amber's C6.
  N.setWeapon(s.builds['10000021'], '15401');
  s.builds['10000021'].artifacts = false;
  near(N.calculate(s).rows[0].lead.panel.atkPct - first.lead.panel.atkPct, 25 + 15);
  s.builds['10000021'].options['char.burst'] = false;
  const second = N.calculate(s).rows[0];
  assert.equal(second.resonances.length, 2);
  near(second.lead.panel.atkPct - first.lead.panel.atkPct, 25);
  s.builds['10000073'].sets = ['15025', '15026'];
  s.builds['10000082'].artifacts = false;
  near(N.calculate(s).rows[0].lead.panel.DendroShred, 0);
});
test('切换主 C 保留各人招式，空位不贡献伤害或增益', () => {
  const s = N.defaultState();
  let a = N.calculate(s);
  assert.equal(a.members.length, 4);
  assert.ok(a.teammates.every(t => t.total > 0));
  near(a.total, a.main + a.teammates.reduce((sum, t) => sum + t.rows[0].expected, 0));
  const prev = a.members.map(m => m.rows[0].hit.id);
  N.setMember(s, 0, '10000052');
  assert.equal(s.party[1], '10000073');
  assert.deepEqual(N.calculate(s).members.map(m => m.rows[0].hit.id), [prev[1], prev[0], prev[2], prev[3]]);
  N.setMember(s, 3, '');
  a = N.calculate(s);
  assert.equal(a.teammates.length, 2);
  near(a.support, a.teammates[0].total + a.teammates[1].total);
  near(a.rows[0].lead.panel.shred, 0);
  N.setMember(s, 1, '10000005-3');
  N.setMember(s, 2, '10000007-2');
  assert.equal(s.party.filter(id => N.identity(id) === 'traveller').length, 1);
});
test('队友使用自己的面板、反应与次数，主 C 为零且中间有空位时仍计入队伍', () => {
  const s = team('10000016', '', '10000021');
  const a = s.builds[s.party[0]], b = s.builds[s.party[2]];
  s.enemy = { level: 90, res: 0, resists: {} };
  a.artifacts = b.artifacts = false;
  b.cons = 0;
  N.setWeapon(b, '15101');
  b.overrides = { atk: 2000, em: 0, cr: 50, cd: 100 };
  b.single = { ...N.newRow(D.characters[s.party[2]], 'custom'), reaction: 'vaporize', hits: 2, procs: 1 };
  N.selectMode(a, 'axis');
  a.axis[0].count = 0;
  N.selectMode(b, 'axis');
  b.axis[0].count = 3;
  const r = N.calculate(s), ally = r.members[1];
  assert.deepEqual(r.members.map(x => x.slot), [0, 2]);
  assert.equal(ally.rows[0].lead.slot, 2);
  assert.equal(ally.rows[0].team[0].slot, 0);
  assert.equal(ally.rows[0].lead.config.gearRole, 'support');
  near(ally.total, 2000 * (1 + 1.5) * 0.5 * 1.5 * 3);
  near(r.main, 0);
  near(r.total, ally.total);
  near(r.dps, ally.total / 18);
  b.overrides.atk *= 2;
  near(N.calculate(s).support, 2 * r.support);
  a.axis[0].count = 6;
  near(N.calculate(s).support, 2 * r.support);
  s.combat.duration = 23;
  const longer = N.calculate(s);
  near(longer.dps, longer.total / 23);
  near(longer.dps, longer.members.reduce((t, m) => t + m.dps, 0));
});

test('不计伤害的班尼特仍为前台出招者加攻，独立条件、后台和仅给主 C 的手调增益各自生效', () => {
  const s = team('10000016', '10000032', '10000021');
  const bennett = s.builds[s.party[1]], amber = s.builds[s.party[2]];
  bennett.damageEnabled = false;
  N.selectMode(amber, 'axis');
  const row = amber.axis[0];
  amber.axis.push({ ...N.copy(row), offField: true }, N.copy(row));
  N.setIndependent(s, amber.axis[2], true);
  N.optionStore(s, amber.axis[2], s.party[1])['char.burst'] = false;
  const first = N.calculate(s), [front, back, outside] = first.members[2].rows;
  const source = front.team[1];
  const expected = source.panel.baseAtk * (N.parameters(source, 'Q', 4) + 0.2);
  near(front.lead.panel.atk - back.lead.panel.atk, expected);
  near(back.lead.panel.atk, outside.lead.panel.atk);
  assert.equal(first.members[1].total, 0);
  near(first.support, front.total + back.total + outside.total);
  bennett.mainBuffs.dmg = 40;
  const corrected = N.calculate(s);
  assert.ok(corrected.main > first.main);
  near(corrected.support, first.support);
  bennett.damageEnabled = true;
  const both = N.calculate(s);
  near(both.main, corrected.main);
  near(both.total - corrected.total, both.members[1].total);
  assert.ok(both.members[1].total > 0);
  amber.buffs.dmg = 25;
  const own = N.calculate(s);
  near(own.main, both.main);
  near(own.members[1].total, both.members[1].total);
  assert.ok(own.members[2].total > both.members[2].total);
  near(N.calculate(N.restore(N.snapshot(s))).total, own.total);
});

test('队友轴的战技、反应历史按角色隔离，零次跳过，切换计伤保留原轴', () => {
  const s = N.defaultState(), b = s.builds[s.party[1]], c = D.characters[s.party[1]];
  const plain = { ...N.newRow(c, 'custom'), kind: 'normal' };
  N.selectMode(b, 'axis');
  b.axis = [plain, { ...N.copy(b.single), count: 0, reaction: 'overload' }, N.copy(plain)];
  const result = () => N.calculateFixed(s);
  const skipped = result().members[1];
  assert.equal(skipped.rows[2].lead.conditions.skillHit, false);
  assert.equal(skipped.rows[2].lead.conditions.overload, false);
  b.axis[1].count = 2;
  const r = result();
  assert.equal(r.members[1].rows[2].lead.conditions.skillHit, true);
  assert.equal(r.members[1].rows[2].lead.conditions.overload, true);
  assert.ok(!r.members[1].rows[0].lead.conditions.spread);
  assert.ok(!r.members[2].rows[0].lead.conditions.overload);
  near(r.extra, r.members[1].rows[1].extra * 2);
  near(r.total, r.extra + r.direct);
  assert.equal(r.duration, 18);
  b.damageEnabled = false;
  const rest = result();
  assert.equal(rest.duration, null);
  near(rest.total, r.total - r.members[1].total);
  const copy = N.restore(N.snapshot(s));
  assert.equal(copy.builds[c.id].axis[1].count, 2);
  assert.equal(N.calculateFixed(copy).total, rest.total);
  copy.builds[c.id].damageEnabled = true;
  near(N.calculateFixed(copy).total, r.total);
});

test('旧系数不参与结算，保留已存的技能、配装和独立条件，缺少动作时采用新队友默认单招', () => {
  const s = N.defaultState(), b = s.builds[s.party[2]];
  b.single = N.newRow(D.characters[s.party[2]], '10892-4-0-0');
  b.mainBuffs.dmg = 22;
  N.setIndependent(s, b.single, true);
  b.single.localOptions[s.party[2]]['char.a4'] = false;
  const previous = N.calculate(s);
  const legacy = N.snapshot(s);
  for (const [id, build] of Object.entries(legacy.builds)) {
    if (id !== s.party[0]) build.buffs = build.mainBuffs;
    delete build.mainBuffs;
    delete build.damageEnabled;
    build.coefficient = 82;
  }
  delete legacy.builds[s.party[1]].single;
  const restored = N.restore(legacy);
  const recalculated = N.calculate(restored);
  assert.deepEqual(restored.builds[s.party[2]].mainBuffs, { dmg: 22 });
  assert.deepEqual(restored.builds[s.party[2]].buffs, {});
  assert.deepEqual(recalculated.members.map(m => m.total), previous.members.map(m => m.total));
  assert.equal(restored.builds[s.party[2]].single.localOptions[s.party[2]]['char.a4'], false);
  assert.ok(!JSON.stringify(N.snapshot(restored)).includes('coefficient'));
  assert.ok(!('factor' in recalculated));
});

test('自定义轴从单招复制，次数与手动倍率独立，可保存、还原和往返序列化', () => {
  const s = N.defaultState(), b = s.builds[s.party[0]];
  const before = N.calculate(s);
  N.selectMode(b, 'axis');
  b.axis[0].count = 3;
  b.axis.push({ ...N.newRow(D.characters[s.party[0]], 'custom'), count: 2, rates: { em: 250, atk: 0 } });
  const result = N.calculate(s);
  near(result.main, before.main * 3 + result.rows[1].expected * 2);
  near(result.rows[1].factors.talent, result.rows[1].lead.panel.em * 2.5);
  b.savedAxis = N.copy(b.axis);
  b.axis[1].count = 0;
  near(N.calculate(s).main, before.main * 3);
  const restored = N.restore(N.snapshot(s));
  restored.builds[s.party[0]].axis = N.copy(restored.builds[s.party[0]].savedAxis);
  near(N.calculate(restored).main, result.main);
  N.selectMode(b, 'single');
  near(N.calculate(s).main, before.main);
});
test('各阶段突破、低阶武器等级上限、天赋增益与 95/100 级反应值', () => {
  const s = team('10000002', '10000033', '10000114');
  const b = s.builds['10000002'];
  N.setWeapon(b, '11101');
  assert.equal(b.weaponLevel, 70);
  b.level = 80;
  b.before = true;
  const m = N.member(s, '10000002', 0);
  assert.equal(m.asc, 5);
  assert.equal(m.talents.A, 9);
  assert.equal(m.talents.E, 9);
  b.before = false;
  assert.equal(N.member(s, '10000002', 0).talents.E, 11);
  N.setWeapon(b, '11509');
  assert.equal(b.weaponLevel, 90);
  near(N.levels[95], 1561.47);
  near(N.levels[100], 1674.81);
});
