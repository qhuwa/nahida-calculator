(() => {
  'use strict';
  const N = globalThis.Nahida;
  const rollValues = {
    cr: 3.31, cd: 6.62, atkPct: 4.96, hpPct: 4.96, defPct: 6.20,
    em: 19.82, er: 5.51, atk: 16.54, hp: 253.94, def: 19.68
  };

  function rollCapacity(mains) {
    if (!Array.isArray(mains) || mains.length !== 3 || !N.mains.every((list, i) => list.includes(mains[i]))) return null;
    const capacity = Object.fromEntries(N.subStats.map(key => [key, 5]));
    for (const key of ['hp', 'atk', ...mains]) {
      if (Object.hasOwn(capacity, key)) capacity[key]--;
    }
    return capacity;
  }

  function canRoll(capacity, rolls) {
    if (!capacity || !rolls || typeof rolls !== 'object' || Array.isArray(rolls)) return false;
    let total = 0, upgrades = 0, full = false, singles = 0;
    for (const key in rolls) {
      const x = rolls[key], a = capacity[key];
      if (!Number.isInteger(x) || x < 0 || !Number.isInteger(a) || x > 6 * a) return false;
      total += x;
      upgrades += Math.max(0, x - a);
      if (a === 4 && x === 24) full = true;
      if (x === a) singles++;
    }
    // 四件的强化全给同一属性时，另外五种各占满可用件数，就会挤到剩下那一件上。
    return total <= 45 && upgrades <= 25 && !(total === 45 && full && singles === 5);
  }

  function nearAverage(min, max, average) {
    const choices = [];
    for (let x = min; x <= max; x++) choices.push(x);
    return choices.sort((a, b) => Math.abs(a - average) - Math.abs(b - average));
  }

  function splitRolls(mains, rolls) {
    const capacity = rollCapacity(mains);
    if (!canRoll(capacity, rolls)) return null;
    const main = ['hp', 'atk', ...mains], left = { ...rolls };
    const keys = N.subStats.filter(key => left[key] > 0);
    const pieces = main.map(() => ({}));
    // 先处理主属性限制较多的部位，返回时保留花、羽、沙、杯、冠的顺序。
    const order = main.map((_, i) => i).sort((i, j) => (left[main[j]] || 0) - (left[main[i]] || 0));

    function place(index, total) {
      if (!total) return true;
      const count = 5 - index;
      if (total > 9 * count) return false;
      let upgrades = 0, types = 0;
      for (const key of keys) {
        if (left[key] > capacity[key] * 6) return false;
        if (left[key]) types++;
        upgrades += Math.max(0, left[key] - capacity[key]);
      }
      if (types > count * 4 || upgrades > count * 5) return false;
      const slot = order[index], piece = pieces[slot];
      if (count === 1) {
        for (const key of keys) if (left[key]) piece[key] = left[key];
        return true;
      }
      const available = keys.filter(key => left[key] && key !== main[slot]);
      available.sort((a, b) => left[b] / capacity[b] - left[a] / capacity[a]);
      for (const key of available) capacity[key]--;

      // 每件至多四种初始词条，额外共享五次强化。优先让各件及各属性分布均匀。
      function assign(i, needed, slots, extra, remainder) {
        if (!needed) return place(index + 1, remainder);
        if (i === available.length || !slots || needed > extra + Math.min(slots, available.length - i)) return false;
        const key = available[i];
        const min = Math.max(0, left[key] - 6 * capacity[key]);
        const max = Math.min(needed, left[key], 1 + extra);
        for (const take of nearAverage(min, max, left[key] / (capacity[key] + 1))) {
          left[key] -= take;
          if (take) piece[key] = take;
          if (assign(i + 1, needed - take, slots - (take > 0), extra - Math.max(0, take - 1), remainder)) return true;
          left[key] += take;
          delete piece[key];
        }
        return false;
      }
      const min = Math.max(0, total - 9 * (count - 1));
      for (const n of nearAverage(min, Math.min(9, total), total / count)) {
        if (assign(0, n, 4, 5, total - n)) return true;
      }
      for (const key of available) capacity[key]++;
      return false;
    }
    return place(0, keys.reduce((sum, key) => sum + left[key], 0)) ? pieces : null;
  }

  Object.assign(N, { rollValues, rollCapacity, canRoll, splitRolls });
})();
