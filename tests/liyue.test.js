const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');

function party(...names) {
  const s = N.defaultState();
  s.combat.liyue = true;
  s.party = ['', '', '', ''];
  names.forEach((name, slot) => {
    const id = Object.keys(D.characters).find(id => D.characters[id].name === name);
    assert.ok(id, name);
    N.setMember(s, slot, id);
  });
  return s;
}
const build = (s, i = 0) => s.builds[s.party[i]];
function row(s, skill, slot = 0) {
  if (skill) build(s, slot).single = N.newRow(D.characters[s.party[slot]], skill);
  return N.calculateFixed(s).members[slot].rows[0];
}
const bonus = (r, name, key) => r.lead.applied.filter(x => x.label === name)
  .reduce((v, x) => v + (x.stats[key] || 0), 0);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' ≠ ' + y);

test('遥天奉翠华引区分正式与加强，后台触发只增益启玄角色，同套不叠加', () => {
  const s = party('魈', '闲云', '杜林', '珐露珊');
  const set = D.artifacts['15050'];
  assert.match(set.liyueEffects[1], /启玄角色.*30%/);
  assert.doesNotMatch(set.effects[1], /启玄角色/);
  build(s, 2).sets = [set.id, set.id];
  build(s, 2).single.offField = true;
  const gain = r => bonus(r, '四件套 · 启玄', 'elemental');
  s.combat.liyue = false;
  const live = row(s, null, 2);
  const stats = live.lead.applied.filter(x => x.source.includes(set.name)).map(x => x.stats);
  assert.deepEqual(stats, [{ er: 20 }, { skill: 25, burst: 25 }]);
  assert.equal(gain(row(s)), 0);
  s.combat.liyue = true;
  s.combat.minorAccord = false;
  assert.equal(gain(row(s)), 30);
  assert.equal(gain(row(s, null, 1)), 30);
  assert.equal(gain(row(s, null, 2)), 0);
  assert.equal(gain(row(s, null, 3)), 0);
  build(s, 2).options['set15050.active'] = false;
  assert.equal(gain(row(s)), 0);
  build(s, 2).options['set15050.active'] = true;
  build(s, 1).sets = [set.id, set.id];
  assert.equal(gain(row(s)), 30);
  build(s).options['char.unlocked'] = false;
  assert.equal(gain(row(s)), 0);
  assert.equal(gain(row(N.restore(N.snapshot(s)), null, 1)), 30);
});

test('旧方案默认关闭，启玄随配队判定，独立条件可关闭单个角色', () => {
  const s = party('魈', '闲云');
  delete s.combat.liyue;
  const base = N.restore(N.snapshot(s));
  assert.equal(base.combat.liyue, false);
  const live = row(base);
  assert.equal(live.lead.passives.length, 3);
  base.combat.liyue = true;
  const preview = row(base);
  assert.equal(preview.lead.passives.at(-1)[0], '启玄·青金');
  assert.deepEqual(preview.accord, { minor: true, major: true });
  assert.equal(bonus(preview, '坏劫·国土碾尘', 'power'), 50);
  base.combat.majorAccord = false;
  const restored = N.restore(N.snapshot(base));
  assert.deepEqual(row(restored).accord, { minor: true, major: false });
  const hit = build(restored).single;
  N.setIndependent(restored, hit, true);
  hit.localOptions[restored.party[1]]['char.unlocked'] = false;
  assert.equal(row(restored).accord.minor, false);
  assert.equal(row(party('魈', '甘雨')).accord.minor, false);
  assert.equal(row(party('夜兰', '闲云')).accord.minor, false);
  assert.deepEqual(row(party('钟离')).accord, { minor: true, major: false });
  base.combat.liyue = false;
  near(row(base).expected, live.expected);
});

test('八条独立伤害可选，切回正式数据后保留轴且伤害归零', () => {
  let n = 0;
  for (const [id, q] of Object.entries(D.liyue)) {
    if (!q.extra.length) continue;
    const s = party(D.characters[id].name, '萍末', '申鹤');
    const b = build(s);
    b.cons = 6;
    b.mode = 'axis';
    b.axis = q.extra.map(h => N.newRow(D.characters[id], h.id));
    n += b.axis.length;
    const enabled = N.calculateFixed(s);
    assert.ok(enabled.rows.every(r => r.expected > 0));
    s.combat.liyue = false;
    const off = N.restore(N.snapshot(s));
    assert.equal(N.calculate(off).main, 0);
    off.combat.liyue = true;
    near(N.calculateFixed(off).main, enabled.main);
  }
  assert.equal(n, 8);
});

test('闲云风翎与减抗按前台处理，二命只加攻其他启玄角色', () => {
  const s = party('魈', '闲云', '瓦雷莎');
  build(s, 1).cons = 2;
  const plunge = row(s, '10261-9-1-0');
  assert.equal(bonus(plunge, '启玄·青金', 'power'), 20);
  assert.equal(bonus(plunge, '风翎', 'cd'), 40);
  build(s, 1).options['char.stacks'] = 1;
  assert.equal(bonus(row(s), '风翎', 'cd'), 32);
  assert.equal(bonus(plunge, '启玄·栖云', 'AnemoShred'), 40);
  assert.equal(bonus(plunge, '鹤唳远人间 · 其他启玄角色', 'atkPct'), 50);
  const feather = row(s, 'qx-feather');
  assert.equal(feather.hit.rates.atk, 450);
  assert.equal(bonus(feather, '细想应是洞中仙', 'flat'), 0);
  const varesa = row(s, null, 2);
  assert.equal(bonus(varesa, '启玄·栖云', 'ElectroShred'), 40);
  assert.equal(bonus(varesa, '鹤唳远人间 · 其他启玄角色', 'atkPct'), 0);
  s.combat.majorAccord = false;
  assert.equal(bonus(row(s), '启玄·栖云', 'AnemoShred'), 0);
});

test('钟离天极共鸣单独计伤，二命护盾与生命减抗可关闭', () => {
  const s = party('魈', '钟离');
  const z = build(s, 1);
  z.cons = 2;
  z.overrides.hp = 50000;
  assert.equal(bonus(row(s), '天极共鸣', 'shred'), 10);
  assert.equal(bonus(row(s), '石者，八荒韫玉而明', 'dmg'), 50);
  const pillar = row(s, 'qx-pillar', 1);
  assert.equal(pillar.hit.rates.hp, 25.9);
  near(pillar.factors.talent, 12950);
  near(pillar.factors.power, 1.3);
  z.options['char.shield'] = false;
  z.options['char.resonated'] = false;
  assert.equal(bonus(row(s), '天极共鸣', 'shred'), 0);
  assert.equal(bonus(row(s), '石者，八荒韫玉而明', 'dmg'), 0);
});

test('甘雨单冰自动替换冰棱，双冰解锁额外绽发，申鹤二命增伤替换原值', () => {
  const s = party('甘雨', '钟离');
  near(row(s, '10373-0-0-0').hit.rates.atk, 758.88);
  assert.ok(row(s, 'qx-bloom').hit.locked);
  near(row(s, '10371-9-0-0').factors.power, 3);
  N.setMember(s, 2, '10000063');
  build(s, 2).cons = 2;
  near(row(s, '10373-0-0-0').hit.rates.atk, 126.4896);
  const bloom = row(s, 'qx-bloom');
  near(bloom.hit.rates.atk, 783.36);
  assert.equal(bonus(bloom, '缚灵通真法印', 'charged'), 60);
  assert.equal(bonus(bloom, '启玄·晓角', 'cd'), 40);
});

test('夜兰后台妙转随心、申鹤水伤冰翎与萍末涤尘检查受益对象', () => {
  const s = party('魈', '夜兰', '申鹤', '萍末');
  build(s, 1).cons = 2;
  s.combat.fullBuffs = true;
  const y = row(s, null, 1);
  near(bonus(y, '妙转随心', 'dmg'), 54);
  assert.ok(bonus(y, '冰翎', 'flat') > 0);
  assert.ok(bonus(y, '涤尘', 'flat') > 0);
  assert.equal(bonus(y, '直符避凶', 'atkPct'), 30);
  assert.equal(bonus(row(s, 'passive-C2-0', 1), '启玄·掷玉', 'dmg'), 60);
  N.setMember(s, 1, '10000025');
  const x = row(s, null, 1);
  assert.equal(bonus(x, '冰翎', 'flat'), 0);
  assert.equal(bonus(x, '涤尘', 'flat'), 0);
  build(s, 3).cons = 2;
  assert.ok(bonus(row(s, null, 1), '涤尘', 'flat') > 0);
});

test('重云、烟绯、刻晴与青枰按招式及不同合仪分别结算', () => {
  const s = party('重云', '烟绯', '刻晴', '青枰');
  const blade = row(s, 'qx-blade');
  near(blade.hit.rates.atk, row(s, '10402-0-0-0').hit.rates.atk * 0.4);
  assert.equal(bonus(blade, '启玄·越衡', 'skill'), 100);
  assert.equal(bonus(blade, '咸临', 'cr'), 27);
  const seal = row(s, '10481-3-4-0', 1);
  near(seal.factors.power, 2.4);
  assert.equal(bonus(seal, '是额外条款', 'cr'), 20);
  near(row(s, 'qx-slash', 2).factors.power, 1.25);
  near(row(s, '10421-0-0-0', 2).factors.power, 1.15);
  s.combat.minorAccord = false;
  assert.equal(row(s, 'qx-slash', 2).expected, 0);
  assert.equal(bonus(row(s), '咸临', 'cr'), 0);
});

test('青枰击蒙在白子提子原倍率上增加 444%，不改动其他战技伤害', () => {
  const s = party('青枰', '刻晴');
  const b = build(s);
  for (const cons of [0, 6]) {
    b.cons = cons;
    b.options['char.next'] = false;
    const regular = row(s, '11442-1-0-0');
    b.options['char.next'] = true;
    const boosted = row(s, '11442-1-0-0');
    near(boosted.factors.talent - regular.factors.talent, 4.44 * boosted.lead.panel.atk);
    assert.equal(bonus(row(s, '11442-0-0-0'), '击蒙', 'atkRate'), 0);
  }
});

test('胡桃六命溢出双暴转换与自动词条搜索一致', () => {
  const s = party('胡桃', '夜兰');
  build(s).cons = 6;
  const r = row(s, '10461-6-0-0');
  near(bonus(r, '蝶影', 'flat'), 5 * r.lead.panel.atk);
  near(bonus(r, '幽蝶能留一缕芳 · 溢出暴击', 'cd'), Math.min(150, (r.lead.panel.cr - 100) * 1.5));
  const auto = N.calculate(s);
  near(auto.plan.score, auto.main);
  build(s).options['char.saved'] = false;
  assert.equal(bonus(row(s), '幽蝶能留一缕芳 · 溢出暴击', 'cd'), 0);
});
