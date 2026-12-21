const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../engine/weapons.js');
require('../engine/artifacts.js');
require('../engine/conditions.js');

// Exercise the module contract directly. Check the requested scopes and keys
// before the team engine applies its phase filters and non-stacking rules.
function run(id, params, {
  opts = {}, elements = ['Dendro', 'Dendro', 'Electro', 'Hydro'], index = 0,
  kind = 'skill', element = elements[0], reaction = 'none', reactionElement,
  field = true, type = 'Catalyst', pieces = 4, refine = 1, panel = {}, moonsign = 0,
  conditions, name, settings = {}, seconds
} = {}) {
  const entries = [];
  const controls = {};
  const team = elements.map((el, i) => ({
    name: '成员' + i, element: el, onField: i === 0 && field, type, refine, energy: 80,
    panel: { hp: 30000, atk: 2000, def: 1200, em: 600, er: 240, ...panel }
  }));
  const read = (key, label, initial) => {
    assert.notEqual(initial, undefined, key);
    if (typeof initial === 'number') assert.ok(Number.isFinite(initial), key);
    controls[key] = initial;
    return opts[key] ?? initial;
  };
  const equipment = { id: String(id), rank: 5 };
  team[index].settings = settings;
  if (name) team[index].name = name;
  const ctx = {
    lead: team[0], owner: team[index], isLead: !index, team, moonsign, conditions,
    set: equipment, pieces, weapon: equipment, refinement: { params },
    hit: { kind, element, reaction, reactionElement }, opt: read, pick: read, note() {},
    average: (max, duration, start) => Nahida.averageBuff(max, duration, start, seconds),
    add(label, stats, { target = 'self', phase = 'base', unique = '' } = {}) {
      for (const [stat, value] of Object.entries(stats)) {
        assert.ok(Number.isFinite(value), id + ' ' + stat);
        if (value) entries.push({ stat, value, target, phase, unique });
      }
    }
  };
  const supported = params ? Nahida.weaponEffects(ctx) : Nahida.artifactEffects(ctx);
  const matching = (stat, target = 'self') => entries.filter(r => r.stat === stat && r.target === target);
  const sum = (...args) => +matching(...args).reduce((acc, r) => r.value + acc, 0).toFixed(8);
  const first = (...args) => matching(...args)[0];
  return { supported, entries, sum, first, controls };
}
const set = (id, options) => run(id, null, options);
const active = { active: true };

test('肇史之遗按冰伤和星烁分配暴击，手动熄灭或两件套只保留攻击', () => {
  const cryo = { element: 'Cryo', field: false };
  assert.equal(set(15049, cryo).sum('atkPct'), 18);
  assert.equal(set(15049, cryo).sum('cr'), 20);
  assert.equal(set(15049, { ...cryo, reaction: 'stellarConduct' }).sum('cr'), 40);
  assert.equal(set(15049, { ...cryo, reaction: 'stellarSwirl' }).sum('cr'), 40);
  assert.equal(set(15049, { element: 'Electro', reaction: 'stellarConduct' }).sum('cr'), 0);
  assert.equal(set(15049, { element: 'Electro', reaction: 'superconduct' }).sum('cr'), 0);
  assert.equal(set(15049, { ...cryo, reaction: 'superconduct' }).sum('cr'), 20);
  assert.equal(set(15049, { ...cryo, opts: { active: false } }).sum('cr'), 0);
  assert.equal(set(15049, { ...cryo, pieces: 2 }).sum('cr'), 0);
  assert.equal(set(15049, { ...cryo, index: 1 }).sum('cr'), 0);
});

test('千夜浮梦按其他角色人数计数，异色重复也逐人算，队友精通可叠加', () => {
  const p = [32, 0.1, 40];
  const r = run(14511, p, { elements: ['Dendro', 'Dendro', 'Hydro', 'Hydro'] });
  assert.equal(r.sum('em'), 32);
  assert.equal(r.sum('Dendro'), 20);
  assert.equal(r.sum('elemental'), 0);
  assert.equal(r.sum('em', 'others'), 40);
  assert.equal(r.first('em', 'others').unique, '');
  const solo = run(14511, p, { elements: ['Dendro'] });
  assert.equal(solo.sum('em'), 0);
  assert.equal(solo.sum('Dendro'), 0);
});

test('护摩与薙草按前一阶段面板转换，薙草与绝缘分别封顶', () => {
  const p = [0.2, 0.008, 0.01];
  const homa = run(13501, p);
  assert.equal(homa.sum('hpPct'), 20);
  assert.equal(homa.sum('atk'), 240);
  assert.equal(homa.first('atk').phase, 'convert');
  assert.equal(run(13501, p, { opts: active }).sum('atk'), 540);
  const eng = [0.28, 0.8, 0.3, 12];
  const r = run(13509, eng, { opts: active });
  assert.equal(r.sum('er'), 30);
  assert.equal(r.sum('atkPct'), 39.2);
  assert.equal(run(13509, eng, { panel: { er: 500 } }).sum('atkPct'), 80);
  assert.equal(run(13509, eng, { panel: { er: 90 } }).sum('atkPct'), 0);
  const emblem = set(15020, { kind: 'burst' });
  assert.equal(emblem.sum('er'), 20);
  assert.equal(emblem.sum('burst'), 60);
  assert.equal(emblem.first('burst').phase, 'final');
  assert.equal(set(15020, { kind: 'burst', panel: { er: 340 } }).sum('burst'), 75);
  assert.equal(set(15020, { kind: 'burst', opts: { active: false } }).sum('burst'), 0);
  assert.equal(set(15020, { kind: 'normal', opts: active }).sum('burst'), 0);
});

test('万世流涌按精炼读取常驻生命与重击层数，流浪乐章随机主题曲互斥', () => {
  assert.equal(run(14514, [4, 0.3, 0.14]).sum('hpPct'), 16);
  const r = run(14514, [4, 0.3, 0.3], { refine: 5, opts: { stacks: 3 } });
  assert.equal(r.sum('hpPct'), 32);
  assert.equal(r.sum('charged'), 90);
  assert.equal(r.sum('normal'), 0);
  const p = [0.6, 0.48, 240];
  assert.equal(run(14402, p).entries.length, 0);
  const em = run(14402, p, { opts: { song: 'em' } });
  assert.equal(em.sum('em'), 240);
  assert.equal(em.entries.length, 1);
});

test('讨龙只给切入的主 C，千年的大乐章共用去重键，西福斯允许多把叠加', () => {
  assert.equal(run(14302, [0.48], { opts: active }).entries.length, 0);
  const tales = run(14302, [0.48], { index: 1, opts: active });
  assert.equal(tales.sum('atkPct', 'lead'), 48);
  assert.equal(tales.sum('atkPct'), 0);
  const oath = run(11503, [0.1, 0.5, 12, 0.16, 0.2], { opts: active });
  const elegy = run(15503, [60, 0.2, 12, 100, 0.2], { opts: active });
  const key = oath.first('atkPct', 'team').unique;
  assert.ok(key);
  assert.equal(key, elegy.first('atkPct', 'team').unique);
  assert.equal(oath.sum('charged', 'team'), 16);
  assert.equal(elegy.sum('em', 'team'), 100);
  const xiphos = run(11418, [10, 0.036, 12, 0.3]);
  assert.equal(xiphos.sum('er'), 21.6);
  assert.equal(xiphos.sum('er', 'others'), 6.48);
  assert.equal(xiphos.first('er', 'others').unique, '');
});

test('限定攻击类型的附加值和暴击率不会泄漏，额外独立伤害不并入技能', () => {
  const foliar = [0.04, 1.2];
  const skill = run(11512, foliar, { opts: active });
  assert.equal(skill.sum('flat'), 720);
  assert.equal(skill.first('flat').phase, 'final');
  assert.equal(run(11512, foliar, { opts: active, kind: 'charged' }).sum('flat'), 0);
  assert.equal(run(13415, [0.16, 0.06]).sum('cr'), 0);
  assert.equal(run(13415, [0.16, 0.06], { kind: 'burst' }).sum('cr'), 6);
  assert.equal(run(13403, [0.2], { kind: 'normal', opts: active }).entries.length, 0);
  assert.equal(set(15024, { kind: 'normal' }).sum('flat'), 0);
  assert.equal(set(15024, { kind: 'normal', opts: active }).sum('flat'), 1400);
});

test('宗室与千岩可以并存，深林、风套与勇者只作用于相关元素', () => {
  const support = { index: 1, opts: active };
  const keys = [15007, 15017].map(id => set(id, support).first('atkPct', 'team').unique);
  assert.ok(keys.every(Boolean));
  assert.notEqual(keys[0], keys[1]);
  assert.equal(set(15025, support).sum('DendroShred', 'team'), 30);
  assert.equal(set(15025, { ...support, pieces: 2 }).sum('DendroShred', 'team'), 0);
  const vv = set(15002, { index: 1, reactionElement: 'Hydro', opts: { swirlDendro: true, swirlHydro: true } });
  assert.equal(vv.sum('HydroShred', 'team'), 40);
  assert.equal(vv.sum('DendroShred', 'team'), 0);
  const opts = { reactionHydro: true, soulHydro: true };
  assert.equal(set(15037, { index: 2, element: 'Hydro', opts }).sum('Hydro', 'team'), 40);
  assert.equal(set(15037, { index: 2, element: 'Hydro', opts: { reactionHydro: false, soulHydro: true } }).sum('Hydro', 'team'), 28);
  assert.equal(set(15037, { index: 2, element: 'Physical', opts }).entries.length, 0);
});

test('黄金剧团区分登场窗口与后台，饰金只统计实际出战队友', () => {
  assert.equal(set(15032, { pieces: 2 }).sum('skill'), 20);
  assert.equal(set(15032).sum('skill'), 45);
  assert.equal(set(15032, { opts: active }).sum('skill'), 70);
  assert.equal(set(15032, { field: false }).sum('skill'), 70);
  const gilded = set(15026, { elements: ['Pyro', 'Pyro', 'Cryo'], opts: active });
  assert.equal(gilded.sum('atkPct'), 14);
  assert.equal(gilded.sum('em'), 130);
});

test('治疗加成与受治疗加成分开，不灭月华只给普通攻击附加生命值伤害', () => {
  for (const id of [14004, 15022, 15033]) assert.equal(set(id, { opts: active }).sum('heal'), 15);
  assert.equal(set(10013).sum('heal'), 0);
  const p = [0.125, 0.015, 12, 0.6, 0.1];
  assert.equal(run(14506, p).sum('heal'), 12.5);
  assert.equal(run(14506, p).sum('flat'), 0);
  assert.equal(run(14506, p, { kind: 'normal' }).sum('flat'), 450);
  const hymn = run(14524, [0.04, 40000, 0.004, 0.08, 10, 3, 5, 0.75], {
    index: 1, opts: { stacks: 3, active: true }, panel: { hp: 75000 }
  });
  assert.equal(hymn.sum('heal'), 4);
  assert.equal(hymn.sum('hpPct'), 21);
  assert.equal(hymn.sum('atkPct', 'lead'), 42);
});

test('月曜和星烁反应增伤按反应类别筛选，两种月辉明光各自去重', () => {
  const moon = { opts: active, moonsign: 2, reaction: 'lunarBloom' };
  const night = set(15041, moon);
  const song = set(15042, moon);
  assert.equal(night.sum('cr'), 30);
  assert.equal(song.sum('em', 'team'), 120);
  assert.notEqual(night.first('reaction', 'team').unique, song.first('reaction', 'team').unique);
  assert.equal(set(15048, moon).sum('reaction', 'team'), 0);
  assert.equal(set(15048, { ...moon, reaction: 'stellarSwirl' }).sum('reaction', 'team'), 50);
  const flower = reaction => set(15028, { reaction, opts: { stacks: 4 } }).sum('reaction');
  assert.equal(flower('bloom'), 80);
  assert.equal(flower('lunarBloom'), 20);
  assert.equal(flower('spread'), 0);
});

test('深林、宗室、千岩区分施放与命中，开关不会覆盖手动关闭', () => {
  const q = { index: 1, conditions: { burst: true, burstHit: false, skillHit: false } };
  assert.equal(set(15007, q).sum('atkPct', 'team'), 20);
  assert.equal(set(15025, q).sum('DendroShred', 'team'), 0);
  assert.equal(set(15017, q).sum('atkPct', 'team'), 0);
  const e = { index: 1, conditions: { skill: true, skillHit: true } };
  assert.equal(set(15025, e).sum('DendroShred', 'team'), 30);
  assert.equal(set(15017, e).sum('atkPct', 'team'), 20);
  const disabled = set(15025, { ...e, opts: { active: false } });
  assert.equal(disabled.controls.active, true);
  assert.equal(disabled.sum('DendroShred', 'team'), 0);
  assert.equal(set(15025, { kind: 'normal' }).controls.active, true);
  assert.equal(set(15025, { kind: 'normal', opts: active }).sum('DendroShred', 'team'), 30);
});

test('反应、前后台与夜魂状态联动，手动关闭仅影响选定增益', () => {
  assert.equal(set(15026, { reaction: 'spread' }).sum('em'), 180);
  assert.equal(set(15026, { reaction: 'none', elements: ['Dendro', 'Geo'] }).sum('em'), 80);
  assert.equal(set(15026, { reaction: 'spread', opts: { active: false } }).sum('em'), 80);
  assert.equal(set(15032, { field: false, opts: { active: false } }).sum('skill'), 45);
  const wind = { index: 1, elements: ['Hydro', 'Anemo'], conditions: { skillHit: true, reacted: true } };
  assert.equal(set(15002, wind).sum('HydroShred', 'team'), 40);
  assert.equal(set(15002, { ...wind, opts: { swirlHydro: false } }).sum('HydroShred', 'team'), 0);
  assert.equal(set(15002, { ...wind, elements: ['Hydro', 'Dendro'] }).sum('HydroShred', 'team'), 0);
  const soul = { conditions: { nightsoul: true, reacted: true } };
  assert.equal(set(15038, soul).sum('cr'), 40);
  assert.equal(set(15038, { ...soul, field: false }).sum('dmg'), 0);
  assert.equal(set(15037, { ...soul, index: 1, elements: ['Hydro', 'Geo'] }).sum('Hydro', 'team'), 40);
  assert.equal(set(15037, { ...soul, index: 1, elements: ['Dendro', 'Geo'] }).sum('Dendro', 'team'), 0);
});

test('施放、命中与生命变化按已准备满层，手动设零可取消', () => {
  const multi = { conditions: { skill: true, skillHit: true } };
  assert.equal(set(15006, multi).controls.stacks, 3);
  assert.equal(set(15018, multi).controls.stacks, 2);
  assert.equal(set(15006, { ...multi, opts: { stacks: 0 } }).sum('Pyro'), 15);
  assert.equal(run(13505, [0.032, 0.12], multi).controls.stacks, 7);
  const hp = { conditions: { hpChanged: true } };
  assert.equal(set(15031, hp).sum('cr'), 36);
  assert.equal(set(15031, { ...hp, opts: { stacks: 0 } }).sum('cr'), 0);
  const p = [4, 0.3, 0.14];
  assert.equal(run(14514, p, hp).sum('charged'), 42);
  assert.equal(run(14514, p, { ...hp, opts: { stacks: 0 } }).sum('charged'), 0);
  assert.equal(run(14514, p).sum('charged'), 42);
});

test('护摩、薙草、讨龙和千年的大乐章检查装备者的血量与队伍条件', () => {
  const homa = [0.2, 0.008, 0.01];
  const low = { name: '胡桃', conditions: { lowHp: true } };
  assert.equal(run(13501, homa, low).sum('atk'), 540);
  assert.equal(run(13501, homa, { ...low, opts: { active: false } }).sum('atk'), 240);
  const engulfing = [0.28, 0.8, 0.3, 12];
  assert.equal(run(13509, engulfing, { kind: 'burst' }).sum('er'), 30);
  assert.equal(run(13509, engulfing, { kind: 'normal' }).sum('er'), 30);
  assert.equal(run(13509, engulfing, { settings: { 'char.burst': false } }).sum('er'), 0);
  assert.equal(run(14302, [0.48], { index: 1 }).sum('atkPct', 'lead'), 48);
  assert.equal(run(14302, [0.48], { index: 1, field: false }).sum('atkPct', 'lead'), 0);
  const elegy = [60, 0.2, 12, 100, 0.2];
  assert.equal(run(15503, elegy).sum('em', 'team'), 100);
  assert.equal(run(15503, elegy, { conditions: { skillHit: false, burstHit: false } }).sum('em', 'team'), 0);
  const support = { index: 1, name: '夜兰', conditions: { burstHit: true } };
  assert.equal(run(15503, elegy, support).sum('em', 'team'), 100);
  assert.equal(run(15503, elegy, { ...support, opts: { active: false } }).sum('em', 'team'), 0);
  const oath = [0.1, 0.5, 12, 0.16, 0.2];
  assert.equal(run(11503, oath, { elements: ['Geo', 'Dendro'] }).sum('atkPct', 'team'), 0);
  assert.equal(run(11503, oath, { elements: ['Geo', 'Hydro'] }).sum('atkPct', 'team'), 20);
});

test('时间叠层在轴长短于、等于和长于爬升时间时分别加权，允许小数和手动归零', () => {
  const winds = [0.1, 0.08];
  assert.equal(run(14502, winds).controls.stacks, 4 * 10 / 18);
  assert.equal(run(14502, winds).sum('elemental'), 17.77777778);
  assert.equal(run(14502, winds, { seconds: 15 }).sum('elemental'), 15);
  assert.equal(run(14502, winds, { seconds: 16 }).sum('elemental'), 16);
  assert.equal(run(14502, winds, { seconds: 32 }).sum('elemental'), 24);
  assert.equal(run(14502, winds, { opts: { stacks: 1.75 } }).sum('elemental'), 14);
  assert.equal(run(14502, winds, { field: false, opts: { stacks: 4 } }).sum('elemental'), 0);
  assert.equal(run(12409, [4, 0.06, 0.03]).sum('dmg'), 13.5);
  assert.equal(run(12409, [4, 0.06, 0.03], { opts: { stacks: 0 } }).sum('dmg'), 0);
  const queller = [0.12, 1, 0.032, 6, 20];
  assert.equal(run(13507, queller).sum('atkPct'), 16);
  assert.equal(run(13507, queller, { field: false }).sum('atkPct'), 32);
  assert.equal(run(15410, [0.02, 4], { field: false }).sum('dmg'), 14.44444444);
  assert.equal(run(15410, [0.02, 4]).sum('dmg'), 0);
  assert.equal(set(15021, { field: false }).sum('Geo'), 16);
  assert.equal(set(15021, { elements: ['Geo'] }).sum('Geo'), 24);
  assert.equal(set(15036, { elements: ['Dendro', 'Pyro'] }).sum('dmg'), 43.05555556);
  assert.equal(set(15036, { elements: ['Dendro', 'Geo'] }).sum('dmg'), 0);
});

test('命中叠层、固定附加与概率独立伤害不套用时间均值', () => {
  const jade = [0.032, 0.12];
  assert.equal(run(13505, jade, { seconds: 2 }).sum('atkPct'), 22.4);
  assert.equal(run(13505, jade).sum('dmg'), 12);
  assert.equal(run(13505, jade, { opts: { stacks: 6 } }).sum('dmg'), 0);
  assert.equal(run(12510, [0.28, 0.4], { kind: 'normal' }).sum('flat'), 480);
  assert.equal(run(12510, [0.28, 0.4], { kind: 'skill' }).sum('flat'), 0);
  assert.equal(run(14412, [0.6, 0.8, 2, 10], { kind: 'normal' }).entries.length, 0);
});
