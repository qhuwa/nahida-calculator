const test = require('node:test');
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');

test('全部正式和预览角色可换作主 C 或队友，所有多等级条目可结算', () => {
  const s = N.defaultState();
  for (const c of Object.values(D.characters)) {
    N.setMember(s, 1, c.id);
    assert.equal(s.party[1], c.id);
    assert.equal(s.builds[c.id].cons, c.rank === 4 ? 6 : 0, c.display);
    const party = N.calculate(s);
    assert.ok(Number.isFinite(party.main), c.display);
    const support = party.members.find(m => m.slot === 1);
    assert.equal(support.rows[0].lead.id, c.id);
    assert.ok(Number.isFinite(support.total) && support.total > 0, c.display + ' · 队友默认招式');
    N.setMember(s, 0, c.id);
    assert.equal(s.party[0], c.id);
    assert.equal(N.calculateFixed(s).rows[0].lead.cons, c.rank === 4 ? 6 : 0, c.display);
    const b = s.builds[c.id], ids = new Set();
    b.optimize.mode = 'manual';
    for (const h of c.hits) {
      assert.ok(!ids.has(h.id), c.display + h.id);
      ids.add(h.id);
      for (const a of Object.values(h.rates)) {
        assert.equal(a.length, h.group === 'P' ? 1 : 15);
        assert.ok(a.every(Number.isFinite));
      }
      b.single = N.newRow(c, h.id);
      if (h.requires) {
        b.cons = 0;
        b.level = 1;
        b.options['char.unlocked'] = false;
        assert.equal(N.calculate(s).main, 0, c.display + h.label);
        b.cons = c.constellations.length;
        b.level = 90;
        b.options['char.unlocked'] = true;
        if (h.hexerei) {
          N.setMember(s, 1, '10000043');
          s.builds['10000043'].options['char.unlocked'] = true;
        }
      }
      const r = N.calculate(s);
      assert.ok(Number.isFinite(r.main) && r.main > 0, c.display + h.label);
      assert.equal(r.rows[0].hit.id, h.id);
    }
    assert.equal(N.calculate(s).total, N.calculate(N.restore(N.snapshot(s))).total, c.display);
  }
});

test('全武器按对应类型装备，所有精炼数值有限，套装均能识别', () => {
  const s = N.defaultState();
  const users = Object.values(D.characters).filter(c => !c.preview);
  for (const w of Object.values(D.weapons)) {
    const c = users.find(c => c.type === w.type);
    N.setMember(s, 0, c.id);
    const b = s.builds[c.id];
    b.optimize.mode = 'manual';
    N.setWeapon(b, w.id);
    const equipped = N.calculateFixed(s).rows[0].lead;
    const defaultRank = w.rank === 4 && w.refinements.length > 1 ? 5 : 1;
    assert.equal(equipped.refine, defaultRank, w.name);
    assert.equal(equipped.refinement, w.refinements[defaultRank - 1], w.name);
    for (let i = 1; i <= Math.max(1, w.refinements.length); i++) {
      b.refinements[w.id] = i;
      const r = N.calculate(s).rows[0];
      assert.equal(r.lead.weapon.id, w.id);
      assert.equal(r.lead.refine, i);
      assert.ok(r.lead.effects['w' + w.id].modeled, w.name + ' 精' + i);
      assert.ok(Number.isFinite(r.expected) && r.expected > 0, w.name);
    }
  }
  for (const set of Object.values(D.artifacts)) {
    s.builds[s.party[0]].sets = [set.id, set.id];
    const r = N.calculate(s).rows[0];
    assert.ok(r.lead.effects['set' + set.id].modeled, set.name);
    assert.ok(Number.isFinite(r.expected), set.name);
  }
});
