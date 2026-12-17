// BV1x7ay6HESU. Each group is one N5 string followed by an optional uppercut.
// Entries give Polar Field stacks at N3, N5 and C, inferred from the hit log.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const party = ['10000086', '10000150', '10000058', '10000131'];
  const [wrio, odette, yae, nicole] = party;
  const rounds = [
    // Start, four N5 strings, last partial string, Nicole C1 proc positions.
    [0,    [[4,4,null], [4,6,6], [6,6,6], [6,6,5]], [5],     ['2.3', '4.4']],
    [19.3, [[5,5,5],    [5,5,5], [5,7,7], [7,7,5]], [5,5,5], ['2.4', '4.7']],
    [39.3, [[5,5,5],    [5,5,5], [5,7,7], [7,5,5]], [5,5,5], ['2.7', '5.2']],
    [59.4, [[6,6,6],    [6,6,6], [6,5,5], [5,6,6]], [6,6,6], ['1.3', '3.5']],
    [79.7, [[5,5,6],    [6,6,6], [5,5,5], [6,6,6]], [6,6],   ['1.3', '3.5']],
    [100,  [[5,5,5],    [5,5,6], [6,6,6], [5,5,5]], [5,5],   ['1.5', '3.7']]
  ];
  const end = 119.97;
  const skills = [0, 1, 2, 3, 3, 4].map(i => '10862-0-0-0-10861-' + i + '-0-0' +
    (i === 2 || i === 4 ? '-stellar' : ''));
  skills.push('10861-5-0-0-stellar');

  // Hit order from the dummy log, split at the same swap times as Wriothesley.
  // [Polar Field stacks, Cadenza stacks on Yae, events]. S = Sakura, E = enhanced
  // Sakura, T = its 200% follow-up, A = three-Sakura cast proc, C = Nicole C1.
  // E and T can straddle a stack change or even the end of a round.
  const sakura = [
    [[0,0,'SETSS'], [0,4,'ETS'], [4,6,'SETS'], [6,6,'SETSSETSSET'], [5,6,'S']],
    [[5,6,'AAS'], [5,0,'AETSSE'], [5,2,'T'], [5,4,'S'], [5,6,'SETSSETSSE'], [7,6,'TSSETS'], [5,6,'S']],
    [[5,6,'ETSAAS'], [4,0,'AETSS'], [4,4,'ET'], [5,4,'S'], [5,6,'SETSSETSS'], [7,6,'ETSSET'], [5,6,'SS']],
    [[5,6,'ETSA'], [4,6,'A'], [4,0,'SAETSS'], [6,4,'ETS'], [6,6,'SETSSETS'], [5,6,'SETSS'], [6,6,'ETSSE']],
    [[6,6,'TCS'], [5,6,'AAS'], [5,0,'AETSS'], [5,4,'ETS'], [5,6,'SE'], [6,6,'TSSETSS'], [5,6,'ETSS'], [6,6,'ETSSE']],
    [[6,6,'TCSAAS'], [6,0,'ASET'], [5,0,'S'], [5,2,'S'], [5,4,'ET'], [5,6,'SSETSS'], [6,6,'ETSSETS'], [5,6,'SETS'], [6,6,'S']]
  ];
  // Each dance step deals two separate hits. A remaining projection may still
  // land a step before the next E. Odd steps are Feather, even steps Wing.
  const dance = [
    // E field, carry-over [step number, field, on field], new steps' fields
    [0, [],                        [0,4,4,6,6,6,6,5]],
    [5, [[9,5]],                   [5,5,5,5,5,5,7,7]],
    [4, [[9,5]],                   [4,5,5,5,5,7,7,5]],
    [4, [[9,5], [10,4,true]],      [4,6,6,6,6,5,5,6,6]],
    [5, [[10,5]],                  [5,5,5,6,6,5,5,6,6]],
    [6, [[10,6,true]],             [5,5,5,5,6,6,5,5,6]]
  ];

  function teammateHits(state, index) {
    const tag = '第' + (index + 1) + '轮 · ';
    function hit(id, skill, label, field, stacks, offField = false, beforeNicole = false) {
      const row = N.newRow(D.characters[id], skill);
      row.name = tag + label;
      row.offField = offField;
      row.stacks = field;
      row.stellarField = true;
      N.setIndependent(state, row, true);
      const opts = row.localOptions;
      opts[odette] = { 'char.stacks': stacks, 'char.burst': false, 'set15048.active': true };
      opts[yae] = { 'char.superconduct': false };
      opts[nicole] = { 'char.observed': id === nicole, 'char.promoted': false };
      if (beforeNicole) Object.assign(opts[nicole], { 'char.skill': false, 'set15045.active': false });
      state.builds[id].axis.push(row);
      return row;
    }

    const [opening, previous, steps] = dance[index];
    function step(n, field, stacks, onField = false) {
      const label = '独舞' + n + (n % 2 ? ' · 拂羽' : ' · 旋翼');
      const k = n % 2 ? 3 : 5;
      hit(odette, '11502-' + k + '-0-0', label + '冰伤', field, stacks, !onField);
      hit(odette, '11502-' + (k + 1) + '-0-0', label + '星超导', field, stacks, !onField);
    }
    previous.forEach(([n, field, onField]) => step(n, field, 0, onField));
    const start = (skill, label) => hit(odette, skill, label, opening, 6, false, !index);
    const first = start('11502-0-0-0', '幻灵夜舞');
    if (!index) {
      // The first E summons the projection before its hit opens Polar Field.
      first.stellarField = false;
      first.localOptions[odette]['char.mode'] = 'none';
      start('nicole-c1', '尼可一命协同');
    }
    start('11502-1-0-0', '破晓终奏 · 持续').count = 3;
    start('11502-2-0-0', '破晓终奏 · 星超导');
    start('passive-C1-0', '共舞结束 · 一命');
    if (index === 1) start('nicole-c1', '尼可一命协同');
    steps.forEach((field, i) => step(i + 1, field, Math.max(0, 4 - 2 * i)));

    let n = 0;
    const events = {
      S: ['10582-3-0-0', '杀生樱'], E: ['10582-3-0-0', '杀生樱 · 强化'],
      A: ['yae-a1-stellar', '三株杀生樱 · 额外雷击'],
      T: ['passive-U-0', '强化后 · 额外落雷'], C: ['nicole-c1', '尼可一命协同']
    };
    for (const [field, stacks, sequence] of sakura[index]) {
      for (const event of sequence) {
        const [skill, label] = events[event];
        const offField = ++n > [0, 2, 5, 5, 5, 6][index];
        const row = hit(yae, skill, n + ' · ' + label, field, stacks, offField, !index && n <= 4);
        row.localOptions[yae]['char.superconduct'] = event === 'E';
        if (!index && n === 1) {
          // First turret hit at 1.95s, before Polar Field. The HUD already
          // displays a 50% bonus here, modeled as Yae's C1.
          row.stellarField = false;
          row.localOptions[yae]['char.trigger'] = true;
          row.localOptions[yae]['set15046.active'] = false;
          row.localOptions[odette]['set15048.active'] = false;
        }
      }
    }
    const field = steps[0];
    hit(nicole, '11312-0-0-0', '未现之光 · 融化', field, 0).reaction = 'melt';
    if (index === 2) hit(nicole, 'nicole-c1', '尼可一命协同', field, 0);
  }

  function gear(i, weaponId, refinement, set, talents, crown, sub) {
    const b = N.newBuild(party[i], i ? 'support' : 'lead');
    b.optimize.mode = 'manual';
    if (!i) b.optimize.budget = 31;
    const [A, E, Q] = talents;
    return Object.assign(b, { cons: i === 3 ? 1 : 2, weaponId, refinements: { [weaponId]: refinement },
      talents: { A, E, Q }, sets: [set, set], mains: ['atkPct', 'atkPct', crown], sub,
      mode: 'axis' });
  }

  function wriothesleyExample(round = 0) {
    const state = N.defaultState();
    state.party = [...party];
    state.enemy.level = 110;
    state.combat.cryo = true;
    state.combat.duration = round ? +((rounds[round]?.[0] ?? end) - rounds[round - 1][0]).toFixed(2) : end;
    state.builds = {
      [wrio]: gear(0, '14513', 1, '15046', [10, 10, 10], 'cd',
        { cr: 45.89, cd: 78.49, atkPct: 11.7, atk: 101, hp: 3485, def: 139 }),
      [odette]: gear(1, '11521', 3, '15048', [1, 10, 8], 'cd',
        { cr: 45.49, cd: 48.96, atkPct: 10, atk: 40, em: 51, er: 29.2, hp: 1963, def: 58 }),
      [yae]: gear(2, '14509', 2, '15046', [1, 10, 10], 'cr',
        { cr: 24.5, cd: 94.85, atkPct: 10, atk: 39, em: 63, er: 27.9, hp: 538, def: 108 }),
      [nicole]: gear(3, '14501', 1, '15045', [1, 10, 6], 'atkPct',
        { cr: 13.2, atkPct: 39.6, atk: 39, em: 23, er: 49.9, hp: 2114, def: 207 })
    };
    const lead = state.builds[wrio];
    rounds.forEach(([, strings, tail, assists], index) => {
      if (round && index + 1 !== round) return;
      teammateHits(state, index);
      function add(skill, label, field, combo, step) {
        const row = N.newRow(D.characters[wrio], skill);
        row.name = label;
        row.stacks = field;
        row.stellarField = true;
        // N4's two hits can have different weapon stacks.
        if (skill === skills[3]) row.hits = 1;
        N.setIndependent(state, row, true);
        const opts = row.localOptions;
        const n = combo ? 5 : Math.min(step, 5);
        opts[wrio] = { 'char.stacks': n, 'w14513.stacks': combo ? 3 : [0, 1, 1, 2, 3, 3, 3][step],
          'char.ordinaryBonus': true };
        if (skill === skills[5]) opts[wrio]['char.follow'] = combo > 0 && strings[combo - 1][2] != null;
        if (skill === skills[6]) opts[wrio]['char.follow'] = true;
        opts[odette]['char.stacks'] = !combo && step < 2 ? 4 : 6;
        // E snapshots Nicole's attack before promotion. The active carry
        // receives the extra 300 only after staying on field for three seconds.
        opts[nicole] = { 'char.observed': false, 'char.promoted': combo > 1 || (combo === 1 && (index > 0 || step > 0)) };
        lead.axis.push(row);
      }
      [...strings, tail].forEach((values, combo) => {
        const [third, fifth, charged] = values;
        const fields = combo === 4 ? values : [third, third, third, third, third, fifth, charged];
        // Field stacks occasionally change between the punches of one string.
        if (index === 4 && combo === 3) fields[0] = 5;
        if (index === 3 && combo === 3) fields[3] = fields[4] = 6;
        const tag = '第' + (index + 1) + '轮 · ' + (combo === 4 ? '收尾' : '第' + (combo + 1) + '组');
        fields.forEach((field, step) => {
          if (field == null) return;
          if (index === 0 && !combo && step <= 1) field = 0;
          const note = !combo && !step ? '八重 EEE → 奥黛塔 E 接破晓终奏 → 尼可 E → 莱欧 E' :
            ['普攻一', '普攻二', '普攻三', '普攻四①', '普攻四②', '普攻五', '重击'][step];
          add(skills[step], tag + ' · ' + note, field, combo, step);
          if (assists.includes((combo + 1) + '.' + (step + 1))) {
            const afterHpLoss = !combo && index >= 4;
            const assistField = combo && index >= 3 ? 5 : field;
            add('nicole-c1', tag + ' · 尼可一命协同', assistField, combo, step + Number(afterHpLoss));
          }
        });
      });
    });
    return { format: 'nahida-1', name: '莱欧斯利星超导 · ' + (round ? '第' + round + '轮' : '完整六轮'), state };
  }
  N.wriothesleyExample = wriothesleyExample;
})();
