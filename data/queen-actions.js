// Cast timing defaults (seconds) estimated from the two training-dummy runs.
// Durations include the swap/cancel into the next action. Impacts are timed
// from the button press and may outlast the actor's time on the field.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const actors = { queen: '10000149', odette: '10000150', danica: '10000147', alyosha: '10000148', diona: '10000039' };
  const { queen, odette, danica, alyosha, diona } = actors;
  // Use the actual Q talent curve (including C3). The 250% multiplier is
  // applied separately in characterEffects so the breakdown can show it.
  const sixHits = ['11495-8-0-0', '11495-8-1-0'].map(id => {
    const hit = D.characters[queen].hits.find(h => h.id === id);
    return { ...hit, id: 'queen-c6-' + hit.reaction, label: '六命强化裁三 · ' +
      (hit.reaction === 'stellarConduct' ? '星超导' : '星扩散'), requires: 'C6', queenSix: true };
  });
  const spec = (id, label, seconds, delay, cd = 0, burst = false) => ({
    id, label, seconds, delay, cd, cost: burst ? D.characters[id].energy : 0
  });
  const skills = {
    queenE: spec(queen, '长按 E', .63, .60, 15),
    queenCatch: spec(queen, '切入接球', 1.03, 0),
    queenSix: spec(queen, '点按 E · 六命强化裁三', 1.44, 1.02, 15),
    queenN1: spec(queen, '普攻 1A', .43, .18),
    queenN2: spec(queen, '普攻 2A', .89, .18),
    queenN3: spec(queen, '普攻 3A', 1.41, .18),
    // Neither dummy run contains a full 5A. Use the 3.2 s estimate paired
    // with 1.4 s 3A in the guide linked in examples/queen-rotation.md.
    queenN5: spec(queen, '普攻 5A', 3.20, .18),
    queenQ: spec(queen, 'Q 永夜将明', 1.63, 1.69, 18, true),
    queenX1: spec(queen, '裁灭一段', .72, .12),
    queenX2: spec(queen, '裁灭二段', .60, .30),
    queenX3: spec(queen, '裁灭三段', 1.37, .84),
    odetteE: spec(odette, 'E 幻灵夜舞', .60, .37, 15),
    odetteX: spec(odette, '特殊 E 破晓终奏', 1.57, .34, 15),
    odetteQ: spec(odette, 'Q 苍羽一梦', 1.55, .50, 15, true),
    danicaE: spec(danica, 'E 涤尘准锚', 1.10, .60, 18),
    danicaGuard: spec(danica, '切入 · 护持之志', .96, .64, 16),
    danicaQ: spec(danica, 'Q 净世卫仪', 1.74, 1.69, 18, true),
    alyoshaE: spec(alyosha, '点按 E', .41, .36, 15),
    alyoshaHold: spec(alyosha, '长按 E', 1.05, .93, 15),
    alyoshaN1: spec(alyosha, '普攻 1A', .72, .49),
    alyoshaN2: spec(alyosha, '普攻 2A', 1.25, .49),
    alyoshaQ: spec(alyosha, 'Q 守猎进踞', 1.05, 1.05, 18, true),
    dionaE: spec(diona, '长按 E', .95, .68, 15),
    dionaTap: spec(diona, '点按 E', .52, .18, 6),
    dionaQ: spec(diona, 'Q 最烈特调', 1.05, .96, 20, true),
    wait: spec('', '等待 / 接球', .50, 0)
  };

  function rotationTeam(party) {
    if (party[0] !== queen || !party.includes(alyosha) || !party.includes(danica)) return '';
    return party.includes(odette) ? 'odette' : party.includes(diona) ? 'diona' : '';
  }

  function castAction(key, seconds, count = 1, delay) {
    const spec = skills[key];
    return { key, seconds: seconds ?? spec.seconds, count, delay: delay ?? spec.delay };
  }

  // With only two N3 strings the final impact is required for unsealing.
  // The Diona recording cancels at 1.11 s, before the impact at 1.14 s.
  // Reserve one frame after it only when deriving a new shortened combo.
  function unsealN3(row) {
    return { ...row, seconds: Math.max(row.seconds, Math.round(row.delay * 1000 + 960 + 17) / 1000) };
  }

  // Keep the original actions for comparisons and for switching back to C0–5.
  // A custom C6 list (even one with the special removed) takes precedence.
  function sixActions(rows) {
    if (rows.some(r => r.key === 'queenSix')) return rows;
    const out = [];
    let armed = false;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      out.push(r);
      if (r.key === 'queenE') armed = true;
      if (!armed || r.key !== 'queenQ') continue;
      armed = false;
      // Q → 3A × 3 becomes Q → 3A → tap E → 3A. Shorter combos
      // need all their attacks for unsealing, so insert the tap before them.
      const first = rows[i + 1], next = rows[i + 2];
      if (first?.key === 'queenN3' && first.count >= 2 &&
          (first.count >= 3 || next?.key === 'queenN3')) {
        out.push({ ...first, count: 1 }, castAction('queenSix'));
        if (first.count > 2) {
          out.push(unsealN3({ ...first, count: first.count - 2 }));
          i++;
        } else {
          out.push(unsealN3(next));
          i += 2;
        }
      } else out.push(castAction('queenSix'));
    }
    return out.length <= 40 ? out : rows;
  }
  function forConstellation(config, cons) {
    if (cons < 6) return config;
    const result = { ...config };
    for (const part of ['opener', 'second', 'loop']) {
      result[part] = config.six?.[part] || sixActions(config[part]);
    }
    return result;
  }

  function newRotation(team) {
    const a = castAction;
    const attacks = (fast, repeating = false) => [
      a('queenE'), a('queenN3', fast ? 1.37 : repeating ? 1.38 : 1.31), a('queenQ', fast ? 1.66 : 1.63),
      a('queenN3', fast ? 1.35 : 1.41, 2), a('queenN3', fast ? 1.11 : 1.23),
      a('queenX1'), a('queenN3'), a('queenX2', fast ? .45 : .60, 1, fast ? .18 : .30),
      a('queenN3', repeating ? 1.52 : fast ? 1.40 : 1.53),
      ...(fast ? [a('queenX3', 1.40, 1, 1.02), a('queenN3', repeating ? 1.63 : 1.34)] : [])
    ];
    const dance = repeating => [
      repeating ? a('odetteE', .53, 1, .30) : a('odetteE'), a('odetteX'), a('alyoshaE'), a('alyoshaN1'),
      a('danicaGuard'), a('danicaQ'),
      repeating ? a('alyoshaQ', 1.33, 1, 1.42) : a('alyoshaQ', 1.42, 1, 1.42), ...attacks(false, repeating)
    ];
    const cat = team === 'diona';
    // In the Diona run the second round has an extra A1. Its timings fall
    // close to the 3.5 s coordinated-paw cooldown. Keep this round editable
    // separately from the repeating loop instead of fixing the aura on Q.
    const loop = cat
      ? [a('danicaGuard', .96, 1, .66), a('danicaQ', 1.77, 1, 1.68), a('alyoshaE', .82),
        a('alyoshaQ', .83), a('dionaE'), a('dionaQ'), ...attacks(true, true)]
      : dance(true);
    const second = cat
      ? [a('danicaGuard', .96, 1, .66), a('danicaQ', 1.77, 1, 1.68), a('alyoshaE'),
        a('alyoshaN1', .86, 1, .40), a('alyoshaQ', 1.11, 1, 1.29),
        a('dionaE', .92, 1, .70), a('dionaQ'), ...attacks(true), a('wait', .18)]
      : N.copy(loop);
    // In 奥不开大, Alyosha's E hits at 22.83 on the dummy. Danica takes
    // the field ~0.7 s later. Her Q fills during the guard animation, before
    // guard damage at 24.27. Travel is an editable close-range estimate.
    return {
      team, enabled: true, rounds: 3, ignoreEnergy: false, initial: 0, favonius: 'one', travel: 1.05, cryo: 'simulate',
      pawParticles: 4, preAnchor: cat, preParticles: cat, separateSecond: cat,
      opener: cat
        ? [a('alyoshaE', 1.25, 1, 1.05), a('alyoshaN2', 1.33), a('alyoshaQ', .73),
          a('dionaE', 1.37), ...attacks(true)]
        : [a('danicaE'), ...dance()],
      second, loop
    };
  }

  function restoreRotation(raw) {
    if (!raw || !['odette', 'diona'].includes(raw.team)) return null;
    const config = newRotation(raw.team);
    const allowed = Object.values(actors).filter(id => id !== actors[raw.team === 'diona' ? 'odette' : 'diona']);
    function restoreList(list) {
      if (!Array.isArray(list)) return;
      const rows = list.filter(r => Object.hasOwn(skills, r?.key) &&
        (r.key === 'wait' || allowed.includes(skills[r.key].id)));
      if (rows.length) return rows.slice(0, 40).map(r => castAction(r.key,
        N.clamp(N.num(r.seconds, skills[r.key].seconds), .1, 30), N.int(r.count, 1, 6, 1),
        N.clamp(N.num(r.delay, skills[r.key].delay), 0, 10)));
    }
    for (const part of ['opener', 'second', 'loop']) {
      config[part] = restoreList(raw[part]) || config[part];
      const edited = restoreList(raw.six?.[part]);
      if (edited) (config.six ??= {})[part] = edited;
    }
    if ([2, 3].includes(raw.finish)) config.finish = raw.finish;
    config.rounds = N.int(raw.rounds, 1, 6, config.rounds);
    config.ignoreEnergy = raw.ignoreEnergy === true;
    config.initial = N.clamp(N.num(raw.initial, config.initial), 0, 100);
    config.pawParticles = N.clamp(N.num(raw.pawParticles, 4), 0, 5);
    config.travel = N.clamp(N.num(raw.travel, config.travel), 0, 5);
    if (['one', 'none', 'each', ...allowed].includes(raw.favonius)) config.favonius = raw.favonius;
    if (typeof raw.preAnchor === 'boolean') config.preAnchor = raw.preAnchor;
    if (typeof raw.preParticles === 'boolean') config.preParticles = raw.preParticles;
    if (typeof raw.separateSecond === 'boolean') config.separateSecond = raw.separateSecond;
    if (['simulate', true, false, null].includes(raw.cryo)) config.cryo = raw.cryo;
    else config.cryo = 'simulate';
    config.enabled = raw.enabled !== false;
    return config;
  }

  N.queenActions = { actors, skills, sixHits, rotationTeam, castAction, newRotation, restoreRotation, forConstellation, unsealN3 };
})();
