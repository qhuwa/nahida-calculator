const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');
require('../ui/common.js');
require('../ui/reports.js');
const U = globalThis.NahidaUI;

test('手填圣遗物合计含主词条，套装另算，主辅各自保存', () => {
  const s = N.defaultState(), [id, other] = s.party, b = s.builds[id];
  b.optimize.mode = 'manual';
  const before = N.calculate(s);
  for (const m of before.rows[0].team) m.config.artifactTotals = N.artifactTotals(m);
  assert.ok(Math.abs(before.total - N.calculate(s).total) < 1e-5);
  b.artifactTotals = {};
  const empty = N.calculate(s).rows[0].lead.panel;
  const stats = { hp: 7155, atk: 1734, def: 23, em: 128, cr: 69.6, cd: 69.9, er: 9.1, Dendro: 46.6 };
  b.artifactTotals = stats;
  const result = N.calculate(s).rows[0].lead;
  assert.deepEqual(result.applied.filter(v => v.source === '圣遗物').map(v => v.stats), [stats]);
  assert.ok(Math.abs(result.panel.atk - empty.atk - 1734) < 1e-6);
  N.setMember(s, 0, other);
  assert.equal(b.artifactTotals, undefined);
  const loaded = N.restore(s);
  N.setMember(loaded, 0, id);
  assert.deepEqual(loaded.builds[id].artifactTotals, stats);
});

test('词条收益将通用增伤加进所选角色的增伤区，不改动配装或副词条池', () => {
  const state = N.defaultState();
  const build = state.builds[state.party[0]];
  build.buffs.dmg = 25;
  build.mode = 'axis';
  build.axis = [{ ...build.single, count: 3 }];
  const result = N.calculate(state);
  Object.assign(U, { state, result, compare: 'stats', compareSlot: 0 });
  const row = U.comparison().match(/<tr><td>通用增伤 \+4\.96%<\/td>([\s\S]*?)<\/tr>/);
  assert.ok(row);
  const expected = result.main * (1 + 0.0496 / result.rows[0].factors.bonus);
  const cells = [...row[1].matchAll(/<td>([\d,]+)<\/td>/g)].map(m => m[1]);
  assert.deepEqual(cells, [U.fmt(expected), U.fmt(result.support)]);
  assert.equal(build.buffs.dmg, 25);
  assert.equal(N.rollValues.dmg, undefined);
});

// Read the visible arithmetic, excluding the separate source and axis tables.
function breakdown(state, split = true) {
  U.state = state;
  U.result = N.calculate(state);
  U.splitBonuses = split;
  const markup = U.breakdown().split('<details')[0];
  const text = markup.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  const labels = [...markup.matchAll(/<strong>([^<]+)<\/strong>/g)].map(match => match[1]);
  assert.equal(labels.length, new Set(labels).size, text);
  assert.doesNotMatch(text, /反应系数及专属提升|精通与反应增伤|面板 × 倍率|NaN|undefined/);
  return { text, labels, row: U.current() };
}

test('攻击力按白值、百分比折算和固定值拆分，锁定面板与合并模式使用最终值', () => {
  const state = N.defaultState();
  N.setMember(state, 1, '10000032');
  const build = state.builds[state.party[0]];
  Object.assign(build.buffs, { atk: 100, atkPct: -10 });
  const { text, row } = breakdown(state);
  const p = row.lead.panel;
  assert.match(text, /白值 角色基础 .*角色突破 .*千夜浮梦 /);
  assert.match(text, /百分比攻击 − 纳西妲 · 自定义增益 10%.*班尼特 · 昔日宗室之仪 · 四件套 20%/);
  assert.ok(text.includes('20%（折合 ' + U.fmt(p.baseAtk * 0.2, 2) + '）'));
  assert.match(text, /固定攻击 主词条 311.*自定义增益 100.*班尼特 · 美妙旅程/);
  assert.ok(text.includes('最终攻击力 ' + U.fmt(p.atk, 2) + ' × '));
  const merged = breakdown(state, false);
  assert.doesNotMatch(merged.text, /白值|折合|固定攻击/);
  assert.equal(merged.row.expected, row.expected);
  build.overrides.atk = 2222;
  const locked = breakdown(state);
  assert.match(locked.text, /锁定攻击力 2,222 × /);
  assert.doesNotMatch(locked.text, /白值|折合|固定攻击/);
});

test('蔓激化仅在加算行展开，按来源拆分与同类合并得到相同的乘数', () => {
  const state = N.defaultState();
  const detailed = breakdown(state);
  assert.match(detailed.text, /蔓激化附加.*等级基数 1,446.853 × 反应系数 1.25.*精通收益 220.13%.*\+5,789.79/);
  assert.match(detailed.text, /芙宁娜 75%.*纳西妲 74.39%.*千夜浮梦 30%.*深林的记忆 15%.*×3.40987/);
  assert.doesNotMatch(detailed.text, /149.39%|91.6%|反应基础系数/);
  assert.equal(detailed.text.match(/精通收益/g).length, 1);
  const merged = breakdown(state, false);
  assert.match(merged.text, /通用增伤 149.39%.*草伤 91.6%.*×3.40987/);
  assert.equal(merged.row.expected, detailed.row.expected);
  assert.deepEqual(merged.labels, detailed.labels);
});

test('月曜和星烁直伤分别列出反应系数、基础提升和精通与专属加成，固定附加在后', () => {
  const state = N.defaultState();
  state.party.fill('');
  N.setMember(state, 0, '10000133');
  N.setMember(state, 1, '10000058');
  state.builds['10000058'].cons = 1;
  const c = D.characters[state.party[0]];
  const b = state.builds[c.id];
  b.single = N.newRow(c, c.hits.find(x => x.label === '棱晶弹星超导伤害').id);
  state.tweaks.specialFlat = 200;
  const star = breakdown(state);
  assert.match(star.text, /反应基础系数.*极星辉域 12 层.*×2.*星烁基础提升.*×1.14.*反应增伤.*精通收益.*超越之匙 48%.*影中沉凝的幻灭 40%.*八重神子 50%.*专属附加.*\+200/);
  assert.doesNotMatch(star.text, /138%|敌人防御|伤害加成/);
  const simple = breakdown(state, false);
  assert.match(simple.text, /反应专属增伤 138%/);
  assert.doesNotMatch(simple.text, /八重神子 50%/);
  b.single.reaction = 'lunarCharged';
  state.tweaks.specialBase = 10;
  const moon = breakdown(state);
  assert.match(moon.text, /反应基础系数.*×3.*月曜基础提升.*×1.1/);
  assert.doesNotMatch(moon.text, /极星辉域|星烁基础提升|敌人防御/);
});

test('三段两蒸发合并一次计数，零次反应不显示增幅，面板锁定和减防上限按结算值显示', () => {
  const state = N.defaultState(), b = state.builds[state.party[0]];
  Object.assign(b.single, { element: 'Pyro', hits: 3, reaction: 'vaporize', procs: 2 });
  Object.assign(b.overrides, { cr: 125, cd: 150, em: 0 });
  Object.assign(state.tweaks, { defShred: 95, ignore: 30, reaction: 10, atkRate: 45 });
  const wet = breakdown(state);
  assert.match(wet.text, /倍率加算.*45%.*蒸发 · 分段合计.*未触发 1 段.*触发 2 段.*反应系数 1.5.*×4.3/);
  assert.match(wet.text, /减防 90%.*无视防御.*30%.*暴击率 125% → 100%.*暴击伤害 150%/);
  assert.doesNotMatch(wet.text, /命中段数|反应触发次数/);
  b.single.procs = 0;
  const dry = breakdown(state);
  assert.match(dry.text, /命中段数.*×3.*蒸发触发 0 次/);
  assert.doesNotMatch(dry.text, /精通收益|反应系数/);
});

test('直伤和剧变同属性共用一行抗性，异属性分别列出，仅计剧变时隐藏直伤', () => {
  const state = N.defaultState(), b = state.builds[state.party[0]];
  Object.assign(b.single, { reaction: 'bloom', hits: 2, procs: 3 });
  Object.assign(state.tweaks, { transformFlat: 500, transformCr: 20, transformCd: 100 });
  const mixed = breakdown(state);
  assert.match(mixed.text, /技能直伤.*草抗 · 两项共用.*剧变伤害 · 绽放.*剧变附加.*\+500.*反应触发次数.*×3.*剧变暴击期望.*×1.2/);
  assert.equal(mixed.labels.filter(label => label.includes('抗')).length, 1);
  b.single.element = 'Hydro';
  const distinct = breakdown(state);
  assert.deepEqual(distinct.labels.filter(label => label.includes('抗')), ['水抗', '草抗']);
  b.single.onlyReaction = true;
  const only = breakdown(state);
  assert.doesNotMatch(only.text, /水抗|敌人防御|攻击力倍率|伤害加成|命中段数/);
  assert.ok(only.labels.includes('草抗'));
  assert.equal(only.row.expected, distinct.row.extra);
});
