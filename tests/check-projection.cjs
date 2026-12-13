// Optional catalog-wide consistency check for the optimizer's cached evaluator.
// Use two different panels per projection to reveal stale conversions and caps.
// The panels test the evaluator, not the legality of particular artifact rolls.
const assert = require('node:assert/strict');
const { N, D } = require('./load.cjs');
const characters = Object.values(D.characters);
const reactions = { Pyro: 'vaporize', Hydro: 'vaporize', Cryo: 'melt', Electro: 'aggravate', Anemo: 'swirl', Dendro: 'spread' };
const panels = [
  { cr: 10.1, cd: 20.2, Dendro: 46.6, em: 850, atkPct: 51, defPct: 37, hpPct: 31, er: 54, heal: 35.9 },
  { em: 19, er: 25, def: 97, atk: 199, hp: 2781, atkPct: 15.7, cr: 72, cd: 132, Electro: 46.6 }
];

for (const fullBuffs of [false, true]) {
  const state = N.defaultState();
  state.combat.fullBuffs = fullBuffs;
  const mode = fullBuffs ? '直接满层' : '轴长加权';
  let checked = 0;
  function select(c) {
    N.setMember(state, 0, c.id);
    return state.builds[c.id];
  }
  function verify(row, name) {
    const projection = N.projectHit(state, row, 1);
    for (const sub of panels) {
      const trial = projection.score(sub);
      const actual = N.evaluate(state, row, 1, { mains: [], sub });
      for (const key of ['expected', 'critical', 'nonCrit', 'extra']) {
        assert.ok(Math.abs(trial[key] - actual[key]) < 1e-6,
          `${mode} ${actual.lead.display} ${name} ${row.skill} ${key} ${trial[key]} ≠ ${actual[key]}`);
      }
      checked++;
    }
  }
  for (const c of characters) {
    const b = select(c);
    b.cons = c.constellations.length;
    for (const hit of c.hits) {
      const row = N.newRow(c, hit.id);
      if (!hit.reaction && reactions[hit.element]) row.reaction = reactions[hit.element];
      verify(row, hit.label);
    }
    b.cons = 0;
  }
  for (const w of Object.values(D.weapons)) {
    const c = characters.find(m => m.type === w.type);
    N.setWeapon(select(c), w.id);
    verify(N.newRow(c), w.name);
  }
  const c = D.characters[state.party[0]];
  for (const set of Object.values(D.artifacts)) {
    state.builds[c.id].sets = [set.id, set.id];
    verify(N.newRow(c), set.name);
  }
  console.log(`${mode} · ${checked} 次试算与完整结算一致`);
}
