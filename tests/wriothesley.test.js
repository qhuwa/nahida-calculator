const { test } = require('node:test');
const assert = require('node:assert/strict');
const { N } = require('./load.cjs');
require('../data/wriothesley.js');

test('跨轴 DPS 使用各自时长，切换满增益仍保留时间分母，单招不折算', () => {
  const a = N.wriothesleyExample(2).state;
  const b = N.copy(a);
  b.combat.duration *= 2;
  b.combat.fullBuffs = true;
  const one = N.calculate(a), two = N.calculate(b);
  assert.equal(one.dps, one.total / 20);
  assert.equal(two.dps, one.dps / 2);
  assert.equal(two.mainDps, two.main / 40);
  b.builds[b.party[0]].mode = 'single';
  const mixed = N.calculate(b);
  assert.equal(mixed.dps, mixed.total / 40);
  for (const id of b.party) b.builds[id].mode = 'single';
  assert.equal(N.calculate(b).dps, null);
});

test('莱欧斯利六轮命中、分轮合计、面板与逐项倍率', () => {
  const s = N.restore(JSON.parse(JSON.stringify(N.wriothesleyExample())).state);
  const r = N.calculate(s);
  assert.equal(r.duration, 119.97);
  assert.deepEqual(r.rows[0].team.map(m => m.cons), [2, 2, 2, 1]);
  assert.deepEqual(r.rows[0].team.map(m => m.refine), [1, 3, 2, 1]);
  assert.equal(r.count, 193);
  assert.deepEqual(r.members.map(m => m.count), [193, 152, 179, 7]);
  assert.equal(r.teamCount, 531);
  assert.deepEqual(r.members.map(m => m.rows.filter(row => row.hit.id === 'nicole-c1').length), [12, 2, 2, 1]);
  const [odette, yae, nicole] = r.teammates;
  assert.equal(yae.rows.filter(a => a.hit.group === 'E').length, 122);
  assert.equal(yae.rows.filter(a => a.hit.id === 'yae-a1-stellar').length, 15);
  assert.equal(yae.rows.filter(a => a.hit.id === 'passive-U-0').length, 40);
  assert.ok(Math.abs(yae.rows[0].nonCrit - 5563) < 2);
  assert.ok(Math.abs(odette.rows[0].critical - 7340) < 3);
  assert.equal(nicole.rows.filter(a => a.hit.reaction === 'melt').length, 6);
  assert.ok(r.rows.every(x => x.hit.hits === 1 && x.expected > 0));
  const count = re => r.rows.filter(x => re.test(x.hit.label)).length;
  assert.equal(count(/天辉/), 23);
  assert.equal(count(/五段伤害·星超导/), 24);
  assert.equal(count(/三段伤害·星超导/), 27);
  assert.equal(count(/四段伤害/), 48);
  assert.equal(count(/奥迹造影/), 12);
  assert.ok(Math.abs(r.rows[15].lead.panel.atk - 4347.64) < 1);
  assert.ok(Math.abs(r.rows[2].expected - 141947) < 50);
  assert.ok(Math.abs(Math.max(...r.rows.map(x => x.expected)) - 626982) < 100);
  assert.ok(Math.abs(r.dps / 451688 - 1) < 0.01);
  let seconds = 0, damage = 0;
  const totals = [0, 0, 0, 0];
  for (let i = 1; i <= 6; i++) {
    const segment = N.calculate(N.wriothesleyExample(i).state);
    seconds += segment.duration;
    damage += segment.total;
    segment.members.forEach(m => { totals[m.slot] += m.total; });
  }
  assert.ok(Math.abs(seconds - r.duration) < 1e-6);
  assert.ok(Math.abs(damage - r.total) < 0.01);
  for (const m of r.members) assert.ok(Math.abs(totals[m.slot] - m.total) < 0.01);
  s.builds[yae.id].talents.E = 1;
  const weaker = N.calculate(s);
  assert.ok(weaker.members[2].total < yae.total);
  assert.equal(weaker.main, r.main);
  assert.ok(Math.abs(r.total - weaker.total - (yae.total - weaker.members[2].total)) < 0.01);
});

test('尼可协同依赖一命和前台，辉映下的普通拳倍率可以独立关闭', () => {
  const s = N.wriothesleyExample(1).state;
  const lead = s.builds[s.party[0]];
  const before = N.calculate(s).rows;
  const idx = lead.axis.findIndex(row => row.skill === 'nicole-c1');
  const normal = lead.axis[6];
  normal.localOptions[s.party[0]]['char.ordinaryBonus'] = false;
  lead.axis[idx].offField = true;
  const after = N.calculate(s).rows;
  assert.equal(after[idx].expected, 0);
  assert.ok(Math.abs(before[6].expected / after[6].expected - 1.25) < 1e-6);
  lead.axis[idx].offField = false;
  s.builds[s.party[3]].cons = 0;
  assert.equal(N.calculate(s).rows[idx].expected, 0);
  N.setMember(s, 3, '');
  assert.equal(N.calculate(s).rows[idx].expected, 0);
});
