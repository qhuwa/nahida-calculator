// BV1ryeg6QE4Y. Times use the target dummy's clock, not the video player.
(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const party = ['10000111', '10000090', '10000110', '10000079'];
  const [varesa, chevreuse, iansan, dehya] = party;

  // Round start, sequence, ground impact times. H/N = enhanced/normal EC,
  // J = jump plunge, C = charged attack without a preceding skill.
  const examples = [
    {
      name: '瓦雷莎 P1 · 卡帧跳', duration: 119.91,
      lingeringFieldRound: 3, healedBursts: [1, 2, 3, 4, 5], burstCarry: [],
      firstHeal: [7.5, 26.6, 45.1, 67.2, 86.5, 106.8],
      firstSong: [11.2, 27.1, 47.8, 71.1, 88.5, 110.4],
      rounds: [
        [0, 'HNHNHJJ', [8.0, 10.1, 12.3, 14.3, 16.6, 18.5, 20.1]],
        [21, 'HNHNHJJ', [26.4, 28.4, 30.9, 32.9, 35.2, 37.1, 38.9]],
        [39.7, 'HNHNHJJH', [45.6, 47.8, 50.0, 52.2, 54.5, 56.2, 57.8, 60.2]],
        [61.3, 'NHNHJJH', [66.8, 69.0, 71.2, 73.6, 75.4, 77.0, 79.4]],
        [80.4, 'NHNHJJHN', [86.2, 88.6, 90.8, 93.2, 94.8, 96.6, 98.8, 100.8]],
        [101.6, 'HNHNHJJ', [107.2, 109.4, 111.8, 114.0, 116.2, 118.0, 119.9]]
      ]
    },
    {
      name: '瓦雷莎 P2 · 无卡帧跳', duration: 119.31,
      lingeringFieldRound: 5, healedBursts: [1, 2, 4, 5], burstCarry: [2, 3, 5],
      firstHeal: [7.5, 26.4, 45.7, 67.1, 85.6, 106.3],
      firstSong: [11.5, 28.9, 48.5, 70.8, 88.5, 110.6],
      rounds: [
        [0, 'HNHNHC', [8.04, 10.17, 12.51, 14.61, 16.92, 19.68]],
        [20.5, 'CHNHNH', [27.69, 30, 32.10, 34.41, 36.48, 38.79]],
        [39.7, 'NHCCHNH', [45.27, 47.58, 50.37, 53.07, 55.41, 57.57, 59.85]],
        [60.7, 'NHNHCC', [66.72, 69.06, 71.10, 73.38, 76.23, 78.93]],
        [79.7, 'HNHNHCC', [86.10, 88.17, 90.39, 92.49, 94.77, 97.50, 100.23]],
        [101, 'HNHNHNH', [106.71, 108.81, 111.12, 113.22, 115.50, 117.90, null]]
      ]
    }
  ];

  function build(id, level, cons, talents, weaponId, set, mains, sub) {
    const b = N.newBuild(id, id === varesa ? 'lead' : 'support');
    const [A, E, Q] = talents;
    b.optimize.mode = 'manual';
    return Object.assign(b, { level, cons, talents: { A, E, Q }, weaponId, sets: [set, set], mains, sub, mode: 'axis' });
  }

  // Each support owns its hits. Conditions describe the instant of the hit
  // (or the cast for a snapshot), including buffs left by the previous round.
  function addSupportRound(state, round, charged, chevreuseFirst, video) {
    const tag = '第' + round + '轮 · ';
    function add(id, skill, name, {
      count = 1, offField = false, reaction = 'none', onlyReaction = false,
      shred = true, shot = true, heals = 0, scroll = 0,
      form = false, burst = false, overflow = false, tenacity = true, flower = true
    } = {}) {
      const row = N.newRow(D.characters[id], skill);
      Object.assign(row, { name: tag + name, count, offField, reaction, onlyReaction });
      N.setIndependent(state, row, true);
      const opts = row.localOptions;
      opts[chevreuse] = { 'char.overload': shred, 'char.shot': shot, 'char.heals': heals, 'set15033.healed': 0 };
      opts[iansan] = { 'char.form': form, 'char.burst': burst, 'char.overflow': overflow };
      for (const element of ['Electro', 'Pyro']) {
        opts[iansan]['set15037.reaction' + element] = scroll === 40;
        opts[iansan]['set15037.soul' + element] = scroll > 0;
      }
      opts[dehya] = { 'set15017.active': tenacity, 'w12418.active': flower };
      state.builds[id].axis.push(row);
    }

    const first = round === 1;
    const lingering = round === video.lingeringFieldRound;
    const scroll = first ? 0 : 28;
    const heals = [2, 3, 5].includes(round) ? 1 : 0;
    const previousBurst = video.burstCarry.includes(round);
    const gun = { scroll, heals, overflow: !first && round !== 4,
      burst: chevreuseFirst && previousBurst, form: chevreuseFirst && previousBurst };
    add(chevreuse, '10902-2-0-0', '长 E · 超量装药弹头', {
      ...gun, reaction: chevreuseFirst ? 'overload' : 'none'
    });
    add(chevreuse, '10901-0-0-0', '普攻一段', { ...gun, overflow: round !== 6 && gun.overflow });
    add(chevreuse, '10902-5-0-0', '流涌之刃', { ...gun, offField: !gun.burst });
    add(chevreuse, 'passive-C2-0', '二命 · 连锁殉爆两段', { ...gun, offField: true });

    add(iansan, '11102-0-0-0', '战技', {
      reaction: 'overload', scroll: round === 4 ? 0 : scroll,
      heals: round === 2 && charged ? 1 : 0, overflow: round === 2 && !charged
    });
    if (charged) add(iansan, '11101-4-0-0', '重击 · 雷霆飞缒', { heals, scroll: 40 });
    add(iansan, '11105-0-0-0', '爆发', {
      form: true, burst: true, overflow: true, scroll: 40, heals: video.healedBursts.includes(round) ? 1 : 0,
      reaction: chevreuseFirst ? 'overload' : 'none'
    });

    const field = '10792-2-0-0';
    // A final tick of the previous field hits after Chevreuse swaps in.
    if (lingering) add(dehya, field, '上轮领域 · 末次协同', { offField: true, scroll, heals: round === 3 ? 1 : 0 });
    const cast = { scroll, heals: heals + Number(chevreuseFirst), shot: !first, shred: !first };
    add(dehya, '10792-0-0-0', '战技 · 施放', {
      ...cast, heals: round === 5 && lingering ? 2 : heals, tenacity: lingering || !first && round % 2 === 0,
      flower: false, overflow: !first && round !== 6,
      burst: !chevreuseFirst && previousBurst, form: !chevreuseFirst && previousBurst,
      reaction: !first && !chevreuseFirst ? 'overload' : 'none'
    });
    add(dehya, '10792-1-0-0', '战技 · 再次施放', { ...cast, overflow: gun.overflow && round !== 6 });
    // Field damage snapshots the recast. Overloaded uses mastery when
    // triggered, so count reactions separately on either side of the 8 s buff.
    if (first) add(dehya, field, '领域 · 首次减抗前', { ...cast, offField: true });
    const extraTick = round === 3 || round === 5;
    add(dehya, field, '领域 · 后台协同', { ...cast, offField: true, shred: true, count: extraTick ? 7 : 6 });
    const overload = { offField: true, reaction: 'overload', onlyReaction: true };
    add(dehya, field, '领域超载 · 饰铁之花生效', { ...overload, count: first ? 1 : 2 });
    add(dehya, field, '领域超载 · 饰铁之花结束', { ...overload, count: first || extraTick ? 4 : 3, flower: false });
  }

  function varesaExample(part, round = 0) {
    const video = examples[part];
    const state = N.defaultState();
    state.party = [...party];
    state.enemy.level = 110;
    state.combat.duration = round
      ? +((video.rounds[round]?.[0] ?? video.duration) - video.rounds[round - 1][0]).toFixed(2)
      : video.duration;
    // Approximate displayed artifact totals. Keep stats editable and allow
    // weapon, constellation and teammate swaps to change the actual panel.
    state.builds = {
      [varesa]: build(varesa, 95, 2, [10, 9, 10], '14519', '15039', ['atkPct', 'Electro', 'cr'],
        { cr: 44.71, cd: 104.9, atkPct: 41.4, atk: 25, em: 35, hp: 508, def: 53 }),
      [chevreuse]: build(chevreuse, 90, 6, [1, 10, 7], '13407', '15033', ['hpPct', 'hpPct', 'hpPct'],
        { hpPct: 35, hp: 1342, atkPct: 15, atk: 27, cr: 33, cd: 25, def: 132, er: 32.4, em: 16 }),
      [iansan]: build(iansan, 90, 6, [1, 1, 10], '13407', '15037', ['er', 'atkPct', 'atkPct'],
        { atkPct: 35, atk: 48, er: 42.6, cr: 44, cd: 52, hp: 870 }),
      [dehya]: build(dehya, 90, 3, [1, 8, 2], '12418', '15017', ['em', 'em', 'em'],
        { hpPct: 35, hp: 951, em: 98, def: 106, atkPct: 22, atk: 36, cr: 24, cd: 40 })
    };
    Object.assign(state.builds[dehya], { weaponLevel: 80, weaponBefore: true });
    const lead = state.builds[varesa];
    const add = (skill, name, count = 1) => {
      const row = N.newRow(D.characters[varesa], skill);
      Object.assign(row, { name, count });
      N.setIndependent(state, row, true);
      row.localOptions[varesa]['char.stacks'] = 1;
      row.localOptions[chevreuse]['set15033.healed'] = 0;
      lead.axis.push(row);
      return row;
    };

    // Opening E and ground impact each trigger an Overloaded reaction.
    if (!round || round === 1) {
      const opener = ['11112-0-0-0', '11111-3-0-0', '11111-5-0-0', '11111-6-1-0'];
      opener.forEach((skill, i) => {
        const row = add(skill, '起手 · 迪希雅 EE → 瓦雷莎 E重下');
        if (i === 0 || i === 3) row.reaction = 'overload';
        const opts = row.localOptions;
        opts[chevreuse] = { 'char.overload': i > 0, 'char.shot': false, 'char.heals': 0, 'set15033.healed': 0 };
        opts[iansan] = { 'char.form': false, 'char.burst': false, 'set15037.reactionElectro': false,
          'set15037.soulElectro': false };
        if (i === 2) opts[varesa]['set15039.stacks'] = 4;
      });
    }

    video.rounds.forEach(([, sequence, times], index) => {
      if (round && index + 1 !== round) return;
      const chevreuseFirst = [3, 5, 6].includes(index + 1);
      const pyro = index === 0 ? '夏长EA' : chevreuseFirst ? '夏长EA → 迪EE' : '迪EE → 夏长EA';
      const charged = index === 0 || (part === 1 && index === 1);
      addSupportRound(state, index + 1, charged, chevreuseFirst, video);
      const prep = pyro + (charged ? ' → 伊E重Q' : ' → 伊EQ');
      // Approximate heal ticks from the support order. Each Song of Days
      // Past recording only strengthens the next five damaging hits.
      const charges = [5, 5];
      for (const [j, move] of [...sequence].entries()) {
        const enhanced = move === 'H', dash = enhanced || move === 'N';
        const final = index === 5 && j === sequence.length - 1;
        const landed = times[j] !== null;
        const time = times[j] ?? video.duration + 0.8;
        const tag = '第' + (index + 1) + '轮 · ' + (j + 1) + ' ' +
          ({ H: '强化 E重下', N: '普通 E重下', C: '重下', J: '卡帧跳低空下落' })[move];
        const hits = [];
        if (dash) hits.push(['E', enhanced ? '11112-1-0-0' : '11112-0-0-0', -1.45]);
        if (move !== 'J') hits.push(['重', enhanced ? '11111-10-0-0' : '11111-3-0-0', -0.85]);
        hits.push(['擦', enhanced ? '11111-12-0-0' : '11111-5-0-0', -0.12],
          ['落', enhanced ? '11111-13-1-0' : move === 'J' ? '11111-6-0-0' : '11111-6-1-0', 0],
          ['小Q', '11115-4-0-0', 0.8]);
        for (const [k, [phase, skill, offset]] of hits.entries()) {
          const plunge = phase === '擦' || phase === '落';
          const skipped = final && (phase === '小Q' || (!landed && plunge));
          const note = !j && !k ? prep + ' → ' + tag : skipped ? tag + ' · 截止未命中' : tag;
          const row = add(skill, note, skipped ? 0 : 1);
          const opts = row.localOptions;
          const at = time + offset;
          const age = at - video.firstHeal[index];
          opts[chevreuse]['char.heals'] = Math.max(0, Math.min(3, Math.floor(age / 2) + 1));
          const wave = Math.floor((at - video.firstSong[index]) / 6);
          if (!skipped && charges[wave] > 0) {
            opts[chevreuse]['set15033.healed'] = 15000;
            charges[wave]--;
          }
          opts[iansan]['char.overflow'] = true;
          if (at - times[0] > 12) opts[iansan]['set15037.reactionElectro'] = false;
          if (at - times[0] > 13.6) {
            Object.assign(opts[iansan], { 'char.burst': false, 'char.overflow': false, 'char.form': false });
            opts[dehya]['set15017.active'] = false;
            opts[chevreuse]['char.heals'] = 2;
          }
          if (plunge && !dash) {
            opts[varesa]['w14519.skillBurst'] = false;
            opts[varesa]['char.skill'] = false;
          }
          if (!j && index && plunge) opts[varesa]['set15039.stacks'] = (dash ? 4 : 2) + (phase === '落' ? 1 : 0);
        }
      }
    });
    return { format: 'nahida-1', name: video.name + (round ? ' · 第' + round + '轮' : ' · 完整六轮'), state };
  }
  Object.assign(N, { varesaExamples: examples, varesaExample });
})();
