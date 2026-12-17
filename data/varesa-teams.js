// Overload with Durin or Bennett. Times are seconds on the training dummy.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const varesa = '10000111', chev = '10000090', iansan = '10000110';
  const durin = '10000123', bennett = '10000032';

  // Estimated healing recorded before Bennett's mid-rotation E. In rounds
  // 2–6 it consumes the fifth hit of the batch shared with Varesa.
  const midSong = [0, 4, 1, 3, 1, 1].map(ticks => 3497 * ticks);

  // [start, moves, impact times]. H/N = enhanced/ordinary E + charged + plunge,
  // C = charged + plunge without E, q = short burst after the preceding plunge.
  const teams = [
    {
      name: '瓦雷莎 0 命 · 杜林 2 命', fourth: durin, cons: 0, duration: 120,
      note: '推算 · 不限回能，强化下落后接小 Q', bursts: 18,
      rounds: Array.from({ length: 6 }, (_, i) => [
        i ? 22.6 + (i - 1) * 19.48 : 0, 'HqNHqNHqCC',
        [0, 2.20, 3.69, 5.88, 7.38, 10.18, 12.23].map(t => 10.22 + 19.48 * i + t)
      ])
    },
    {
      name: '瓦雷莎 2 命 · 杜林 2 命', fourth: durin, cons: 2, duration: 120.03,
      note: '录像 · 回场后每次下落接小 Q', bvid: 'BV1QBEY6cExS', bursts: 35,
      rounds: [
        [0,    'HqNqHqNqHqNq', [10.22, 12.15, 14.55, 16.65, 18.75, 21.45]],
        [22.5, 'HqNqHqCqCq',   [29.40, 31.35, 33.75, 36.60, 39.45]],
        [40.5, 'HqNqHqNqHqNq', [47.55, 49.65, 51.75, 54, 56.25, 58.65]],
        [59.7, 'HqNqHqCqCq',   [66.75, 68.85, 70.95, 73.80, 76.65]],
        [77.7, 'HqNqHqNqHqNq', [84.75, 87, 89.25, 91.20, 93.45, 96]],
        // The last E and charged hit land before cutoff. Its plunge and q do not.
        [97.1, 'HqNqHqCqCqHqNqHq', [103.95, 106.20, 108.45, 111.15, 114, 116.28, 118.35, 120.85]]
      ]
    },
    {
      name: '瓦雷莎 0 命 · 班尼特 6 命', fourth: bennett, cons: 0, duration: 117.33,
      note: '录像 · 每轮中途切班尼特补 E', bvid: 'BV1WSwEzUEeS', bursts: 15,
      rounds: [
        [0,     'HqNHqNHqCC', [9.93, 12.15, 13.65, 17.16, 18.72, 21.54, 23.58]],
        [23.7,  'HNHqNHqCC',  [29.79, 31.29, 32.85, 36.45, 37.95, 40.74, 42.81]],
        [43,    'HqNHqNHqCC', [48.30, 50.58, 52.02, 55.65, 57.12, 59.94, 61.89]],
        [62.1,  'HNHqNHqCC',  [67.38, 68.91, 70.38, 74.13, 75.57, 78.39, 80.43]],
        [80.6,  'HqNHqNHCC',  [85.95, 88.35, 89.73, 93.27, 94.80, 96.87, 98.91]],
        [99.1,  'HqNHqNHqNH', [104.52, 106.80, 108.24, 111.93, 113.37, 115.83, 117.33]]
      ]
    }
  ];

  // Reconstruct the two recordings' panels with editable equipment. The C0
  // Durin estimate uses the C2 recording's artifacts at the same level.
  function builds({ fourth, cons }) {
    const ben = fourth === bennett;
    const result = {};
    function equip(id, constellation, [A, E, Q], weaponId, set, mains, sub) {
      const b = N.newBuild(id, id === varesa ? 'lead' : 'support');
      b.optimize.mode = 'manual';
      result[id] = Object.assign(b, { cons: constellation, talents: { A, E, Q }, mode: 'axis',
        weaponId, sets: [set, set], mains, sub });
    }
    equip(varesa, cons, [10, 10, 10], '14519', '15039', ['atkPct', 'Electro', 'cr'], ben
      ? { cr: 40.45, cd: 121.22, atkPct: 13.1, atk: 33.2, hpPct: 15.5, hp: 478, def: 18.5, er: 34.33, em: 18.65 }
      : { cr: 42.4, cd: 126.7, atkPct: 27.36, atk: 14, hp: 209, def: 74, em: 58, er: 10.4 });
    equip(chev, 6, [1, 10, 8], '13407', '15033', ['hpPct', 'hpPct', 'hpPct'], ben
      ? { cr: 25.28, cd: 15.54, atkPct: 5.25, atk: 32.17, er: 43.39, hp: 2070, hpPct: 23.33, def: 42, defPct: 15.1, em: 83.94 }
      : { cr: 25.3, atkPct: 19.2, atk: 41, er: 28.5, hp: 1361, hpPct: 30, def: 110, em: 140 });
    equip(iansan, 6, [1, ben ? 8 : 9, 10], '13407', '15037', ['er', 'atkPct', 'atkPct'], ben
      ? { cr: 68.82, cd: 35.74, atkPct: 18.1, atk: 49.73, er: 31.73, hp: 1021, hpPct: 22.83, def: 53, defPct: 21.87, em: 44.3 }
      : { cr: 45.9, cd: 59.8, atkPct: 26.8, atk: 39.5, hp: 644, er: 36.87, em: 23, def: 65 });
    if (ben) equip(bennett, 6, [1, 8, 10], '11401', '15007', ['er', 'Pyro', 'cr'],
      { cr: 57.16, cd: 35.74, atkPct: 18.07, atk: 54.9, er: 29.15, hp: 508, def: 30, defPct: 17.5, em: 16.32 });
    else equip(durin, 2, [1, 10, 10], '11424', '15007', ['atkPct', 'atkPct', 'cd'],
      { cr: 59.54, cd: 59.1, atkPct: 19.8, atk: 49, hp: 478, er: 32.4, em: 21, def: 21 });
    return result;
  }

  // Keep an independent copy of the conditions at each hit. Nobody's
  // damage depends on a fixed share of the team's total.
  function add(state, id, skill, name, {
    field = true, count = 1, overload = false, shred = true, shot = true, heals = 0, song = 0,
    scroll = 40, form = false, burst = false, overflow = false, noblesse = false, circle = false,
    dragon = false, pyroReaction = dragon, quill = dragon, alchemy = true, fang = 0
  } = {}) {
    const row = N.newRow(D.characters[id], skill);
    Object.assign(row, { name, count, offField: !field });
    if (overload) row.reaction = 'overload';
    N.setIndependent(state, row, true);
    const opts = row.localOptions, fourth = state.party[3];
    opts[chev] = { 'char.shot': shot, 'char.overload': shred, 'char.heals': heals, 'set15033.healed': song };
    opts[iansan] = { 'char.form': form, 'char.burst': burst, 'char.overflow': overflow };
    for (const el of ['Electro', 'Pyro']) {
      opts[iansan]['set15037.reaction' + el] = scroll === 40;
      opts[iansan]['set15037.soul' + el] = scroll > 0;
    }
    opts[fourth] = { 'set15007.active': noblesse };
    if (fourth === bennett) opts[bennett]['char.burst'] = circle;
    else Object.assign(opts[durin], {
      'char.form': dragon ? 'white' : 'none', 'char.trigger': pyroReaction ? 'Electro' : 'none',
      'char.charges': quill, 'char.melt': alchemy, 'w11424.skill': 0, 'w11424.burst': fang
    });
    state.builds[id].axis.push(row);
    return row;
  }

  // Restore the conditions of each hit, including the independently timed
  // Chevreuse C6 stacks and both Song of Days Past windows.
  function addVaresa(state, team, index, prep) {
    const ben = team.fourth === bennett;
    if (!index) {
      const start = ben ? '起手 · 班 E → 瓦 E重下' : '起手 · 瓦 E重下挂雷';
      ['11112-0-0-0', '11111-3-0-0', '11111-5-0-0', '11111-6-1-0'].forEach((skill, i) => {
        const row = add(state, varesa, skill, start, {
          shot: false, scroll: 0, shred: ben && i > 0, overload: ben && (i === 0 || i === 3)
        });
        row.localOptions[varesa]['char.stacks'] = ben || i ? 1 : 0;
        if (i === 2) row.localOptions[varesa]['set15039.stacks'] = 4;
      });
    }

    const [, moves, times] = team.rounds[index];
    const first = times[0];
    const firstHeal = ben ? [0.23, 0.23, 0.35, 0.28, 0.21, 0.21][index]
      : [0.28, -1.09, -1.28, -1.2, -1.28, -1.2][index];
    const heals = (ben || !index ? [0, 2, 4, 4.1] : [0, 2, 4, 6, 6.1]).map(t => t + firstHeal);
    const firstSong = ben ? [0.92, 2.1, 2.65, 2.1, 2.62, 2.65][index]
      : [0.3, 0.96, -1.2, 0.84, -1.16, -1.1][index];
    const sharedSong = ben && midSong[index];
    const songHits = [sharedSong ? 4 : 5, 5];
    const recorded = [sharedSong || 10460, 15000];
    let charges = 20;
    const groups = moves.match(/[HNC]q?/g);
    groups.forEach((group, j) => {
      const dash = group[0] !== 'C', hot = group[0] === 'H';
      const label = hot ? '强化 E重下' : dash ? '普通 E重下' : '重下';
      const prefix = j === 0 ? prep + ' → ' : ben && j === 3 ? '班 E → ' : '';
      const phases = [];
      if (dash) phases.push(['E', hot ? '11112-1-0-0' : '11112-0-0-0',
        !j ? -1.27 : groups[j - 1].endsWith('q') ? -1.03 : -1.29]);
      phases.push(['重击', hot ? '11111-10-0-0' : '11111-3-0-0', dash ? -0.83 : -0.69],
        ['擦伤', hot ? '11111-12-0-0' : '11111-5-0-0', -0.1],
        ['落地', hot ? '11111-13-1-0' : '11111-6-1-0', 0]);
      if (group.endsWith('q')) phases.push(['小 Q', '11115-4-0-0', 0.82]);
      for (const [k, [part, skill, offset]] of phases.entries()) {
        const at = times[j] + offset, t = at - first;
        const active = at <= team.duration;
        const wave = Math.floor((t - firstSong) / 6);
        const song = active && songHits[wave] > 0 ? recorded[wave] : 0;
        if (song) songHits[wave]--;
        const quill = active && charges > 0;
        if (quill) charges--;
        // Relative to the first enhanced impact, not to the first support cast.
        const ian = t < (ben ? (index ? 13.98 : 11.69) : 13.7);
        const mid = times[3] - first - 1.92;
        const name = '第' + (index + 1) + '轮 · ' + (!k ? prefix : '') + (j + 1) + ' ' + label +
          ' · ' + part + (active ? ' ' + at.toFixed(2) + ' 秒' : ' · 截止未命中');
        const row = add(state, varesa, skill, name, {
          count: Number(active), dragon: !ben, quill,
          heals: Math.min(3, heals.filter(h => t >= h && t < h + 8).length), song,
          form: ian, burst: ian, overflow: ian && (ben || team.cons === 2 || t < 11.2),
          noblesse: t < (ben ? (index ? 8.94 : 9.14) : 7.78),
          scroll: t < (ben ? (index ? 12.3 : 9.62) : 12.88) ? 40 : 28,
          circle: ben && (index > 0 || t >= -0.95) && t < (index ? 10.82 : 11.69),
          shred: !ben || t < (index ? 5.01 : 5.11) || (t > mid && t < mid + 7.8)
        });
        const opts = row.localOptions[varesa];
        opts['char.stacks'] = 1;
        if (!j && part === '擦伤') opts['set15039.stacks'] = 4;
        if (!dash && (part === '擦伤' || part === '落地')) {
          opts['char.skill'] = false;
          opts['w14519.skillBurst'] = false;
        }
      }
    });
  }

  function addSupports(state, team, i) {
    const tag = '第' + (i + 1) + '轮 · ';
    const ben = team.fourth === bennett;
    const first = i === 0;
    const hit = (id, skill, label, flags) => add(state, id, skill, tag + label, flags);
    const lastScroll = first ? 0 : 28;
    const gun = ben
      ? { scroll: first || i === 2 ? 0 : 28, overflow: i >= 2, heals: Number(i >= 3) }
      : { scroll: lastScroll, dragon: !first, heals: Number(!first), overflow: !first };
    hit(chev, '10902-2-0-0', '长 E · 超量装药弹头', { ...gun, overload: true, shred: ben ? first : !first });
    if (first) hit(chev, '10901-0-0-0', '普攻一段', gun);
    hit(chev, '10902-5-0-0', '流涌之刃', gun);
    hit(chev, 'passive-C2-0', '二命 · 连锁殉爆两段', { ...gun, field: ben && i === 5, overflow: ben && i === 5 });

    // Iansan triggers Scroll on entry. In the Bennett recording she acts
    // before his first Q and after it on subsequent rotations.
    hit(iansan, '11102-0-0-0', '战技', {
      scroll: ben && i === 1 ? 0 : lastScroll, dragon: !ben, pyroReaction: !ben && !first,
      noblesse: !ben || !first, heals: Number(ben && i >= 4), overload: true
    });
    if (ben && first) hit(iansan, '11101-4-0-0', '重击 · 雷霆飞缒', {});
    hit(iansan, '11105-0-0-0', '爆发', {
      form: true, burst: true, overflow: true, dragon: !ben, heals: Number(!ben || i !== 1),
      noblesse: !ben || !first, circle: ben && !first, overload: !ben || !first
    });

    if (ben) {
      const skill = '10322-0-0-0';
      if (first) hit(bennett, skill, '起手 E 挂火', { shot: false, shred: false, scroll: 0 });
      if (i === 1) hit(bennett, skill, '开大前点按 E', { scroll: 0 });
      const cast = { circle: true, noblesse: true, form: first, burst: first,
        scroll: first ? 40 : i === 1 ? 0 : 28, overflow: i !== 1 && i !== 3, heals: Number(i === 1 || i === 4) };
      hit(bennett, '10323-0-0-0', '爆发', { ...cast, overload: first });
      if (first) hit(bennett, skill, '爆发后补 E', { ...cast, heals: 1 });
      hit(bennett, skill, '瓦雷莎第 3 组后补 E', {
        form: true, burst: true, overflow: true, circle: [2, 4, 5].includes(i),
        noblesse: true, overload: true, shred: [0, 1, 3].includes(i), heals: Number(i < 2), song: midSong[i]
      });
      return first ? '夏长 EA → 伊 E重Q → 班 QE' : '夏长 E → 班 ' + (i === 1 ? 'EQ' : 'Q') + ' → 伊 EQ';
    }

    // The white form of EE has one damaging hit. The three opening Q hits
    // straddle Iansan's first Overloaded reaction and the Scroll activation.
    const layers = [1, 1, 2, 1, 2, 2][i];
    hit(durin, '11232-0-0-0', 'EE · 转变为白化之是', { scroll: lastScroll, dragon: !first, heals: layers });
    for (let k = 0; k < 3; k++) {
      hit(durin, '11235-0-0-' + k, '白化法 · 第 ' + (k + 1) + ' 击', {
        dragon: true, pyroReaction: !first || k > 0, scroll: k ? 40 : lastScroll,
        noblesse: true, heals: layers, field: false, fang: first ? 0 : 1
      });
    }
    // Count the tail of each dragon on the cast that created it, including
    // hits after the next swap. End at the next Q or at the dummy cutoff.
    const ticks = (team.cons ? [19, 17, 18, 17, 18, 20] : [19, 19, 19, 19, 19, 17])[i];
    const lastProc = team.cons ? [17, 15, 15, 15, 15, 19][i] : i === 5 ? 15 : 17;
    for (let n = 1; n <= ticks; n++) {
      const tail = n >= 17;
      const heals = n <= (first ? 7 : 6) ? layers : n <= 9 ? layers - 1 : Number(!tail);
      hit(durin, '11235-2-0-0', '白焰之龙 · 第 ' + n + ' 击', {
        field: i < 5 && n === ticks, dragon: true, alchemy: n <= 10, noblesse: n <= (first ? 10 : 11),
        overload: n >= 3 && n <= lastProc && n % 2 === 1, scroll: tail ? 28 : 40,
        heals, fang: !first && n < 10 ? 1 : 0
      });
    }
    return '夏长 E' + (first ? 'A' : '') + ' → 杜 EEQ → 伊 EQ';
  }

  function varesaTeamExample(part, round = 0) {
    const team = teams[part];
    const state = N.defaultState();
    state.party = [varesa, chev, iansan, team.fourth];
    state.builds = builds(team);
    state.enemy.level = 110;
    state.combat.duration = round
      ? +((team.rounds[round]?.[0] ?? team.duration) - team.rounds[round - 1][0]).toFixed(2)
      : team.duration;
    team.rounds.forEach((_, i) => {
      if (round && i + 1 !== round) return;
      const prep = addSupports(state, team, i);
      addVaresa(state, team, i, prep);
    });
    const name = team.name + (team.bvid ? ' · 录像' : ' · 推算') + (round ? ' · 第' + round + '轮' : ' · 完整六轮');
    return { format: 'nahida-1', name, state };
  }
  Object.assign(N, { varesaTeams: teams, varesaTeamExample });
})();
