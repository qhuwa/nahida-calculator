const test = require('node:test');
const assert = require('node:assert/strict');
const { N } = require('./load.cjs');

function checkSplit(mains, rolls) {
  const expected = Object.fromEntries(Object.entries(rolls).filter(([, x]) => x > 0));
  assert.equal(N.canRoll(N.rollCapacity(mains), rolls), true);
  const pieces = N.splitRolls(mains, rolls);
  assert.equal(pieces.length, 5);
  const totals = {}, main = ['hp', 'atk', ...mains];
  for (const [i, piece] of pieces.entries()) {
    assert.ok(!Object.hasOwn(piece, main[i]));
    assert.ok(Object.keys(piece).length <= 4);
    let upgrades = 0;
    for (const [key, x] of Object.entries(piece)) {
      assert.ok(Number.isInteger(x) && x >= 1 && x <= 6);
      upgrades += x - 1;
      totals[key] = (totals[key] || 0) + x;
    }
    assert.ok(upgrades <= 5);
  }
  assert.deepEqual(totals, expected);
  return pieces;
}

function checkImpossible(mains, rolls) {
  assert.equal(N.canRoll(N.rollCapacity(mains), rolls), false);
  assert.equal(N.splitRolls(mains, rolls), null);
}

test('35 条常用配装按花羽沙杯冠分配，合计保持不变', () => {
  const mains = ['atkPct', 'Dendro', 'cr'];
  const pieces = checkSplit(mains, { cr: 13, cd: 14, atkPct: 8 });
  for (const piece of pieces) assert.equal(Object.values(piece).reduce((a, b) => a + b, 0), 7);
  checkSplit(['em', 'Dendro', 'cd'], { cr: 10, cd: 9, em: 8, er: 5, atkPct: 3 });
  checkSplit(mains, { cd: 30, em: 5 });
  checkImpossible(mains, { cd: 30, cr: 5 });
});

test('同主属性不可重复，单件最多 6 条同类，五件共 25 次强化', () => {
  const mains = ['em', 'em', 'em'];
  assert.deepEqual(N.rollCapacity(mains), {
    hp: 4, atk: 4, em: 2, er: 5, cr: 5, cd: 5, def: 5, hpPct: 5, atkPct: 5, defPct: 5
  });
  checkSplit(mains, { em: 12, cr: 20, cd: 3, er: 0 });
  for (const rolls of [{ em: 13 }, { hp: 25 }, { atk: 25 }, { cr: 31 }, { cr: 17, cd: 19 }]) {
    checkImpossible(mains, rolls);
  }
});

test('45 条时还须避免五种属性被迫同占一个部位', () => {
  const mains = ['atkPct', 'hpPct', 'cr'];
  const crowded = { hp: 24, cd: 5, atk: 4, atkPct: 4, hpPct: 4, cr: 4 };
  checkImpossible(mains, crowded);
  checkImpossible(['em', 'em', 'em'], { hp: 24, atk: 4, em: 2, cr: 5, cd: 5, er: 5 });
  checkSplit(mains, { ...crowded, hp: 23 });
  checkSplit(mains, { ...crowded, atk: 3, def: 1 });
  checkSplit(mains, { hp: 5, atk: 5, def: 5, em: 5, er: 5, cr: 4, cd: 4, hpPct: 4, atkPct: 4, defPct: 4 });
  checkImpossible(mains, { cr: 10, cd: 10, er: 9, em: 9, def: 8 });
});

test('仅接受已知副属性的非负整数，空分配保留五个部位', () => {
  const mains = ['er', 'Pyro', 'heal'];
  assert.deepEqual(checkSplit(mains, {}), [{}, {}, {}, {}, {}]);
  for (const rolls of [{ cr: -1 }, { cd: 0.5 }, { er: '2' }, { heal: 1 }, { def: NaN }]) {
    checkImpossible(mains, rolls);
  }
});
