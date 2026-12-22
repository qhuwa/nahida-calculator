(() => {
  'use strict';
  const engine = globalThis.Nahida ||= {};
  // These passives restore energy/HP or change cooldowns only.
  const utility = new Set([
    11303, 11401, 11403, 11414, 12303, 12401, 12403, 13407, 13425, 13426,
    14303, 14401, 14403, 14406, 15303, 15401, 15403
  ]);
  // Independent hits must never be added to the talent's base damage.
  const separateOnly = new Set([
    11305, 11402, 11428, 12305, 12406, 12411, 13302, 13403, 13409, 14409, 14412,
    14427, 15305, 15409, 15418, 15432
  ]);
  const separateAlso = new Set([
    11412, 11416, 11501, 11502, 12412, 12438, 12501, 13502, 14501, 15417, 15424, 15501
  ]);
  // Each of these constant bonuses is specified in the five refinement
  // descriptions but has no dedicated slot in the passive's param_list.
  const intrinsic = {
    11519: ['defPct', 20, 25, 30, 35, 40],
    12512: ['atkPct', 20, 25, 30, 35, 40],
    14513: ['atkPct', 16, 20, 24, 28, 32],
    14514: ['hpPct', 16, 20, 24, 28, 32],
    14517: ['em', 100, 125, 150, 175, 200],
    14522: ['hpPct', 10, 12, 14, 16, 18],
    14525: ['cd', 24, 30, 36, 42, 48],
    15437: ['er', 20, 25, 30, 35, 40]
  };
  const normalCharged = pct => ({ normal: pct, charged: pct });
  const skillBurst = pct => ({ skill: pct, burst: pct });
  const isLiyue = member => member.region === 'ASSOC_TYPE_LIYUE';
  const auras = ['Pyro', 'Hydro', 'Electro', 'Cryo'];

  engine.weaponEffects = ctx => {
    const { owner, lead, isLead, team, weapon, refinement, hit, opt, pick, add, moonsign, hexerei } = ctx;
    const id = Number(weapon.id);
    if (weapon.rank <= 2 || utility.has(id)) return true;
    if (separateOnly.has(id) || separateAlso.has(id)) {
      ctx.note('武器独立追加伤害未计入本次技能。');
      if (separateOnly.has(id)) return true;
    }
    if (!refinement?.params?.length) return false;
    const p = refinement.params;
    // Nanoka's param_list mixes fractions, percentage points and flat amounts.
    // Keep the original zero-based indices and only convert fractional values.
    const pct = i => p[i] * 100;
    const refine = owner.refine || 1;
    const name = refinement.name || '武器被动';
    const { panel, element } = owner;
    const front = isLead && lead.onField;
    const kind = isLead ? hit.kind : '';
    const lunar = hit.reaction.startsWith('lunar');
    const stellar = hit.reaction.startsWith('stellar');
    const count = el => team.filter(m => m.element === el).length;
    const same = count(element) - 1;
    const different = team.length - same - 1;
    const { conditions: c = {} } = ctx;
    const { skill, burst, skillHit, burstHit, has, elementalHit, reacted, crystal,
      burning, nightsoul, bond, active, stacks, timed, canHeal, healing } = engine.equipmentConditions(ctx);
    const isReaction = (...keys) => keys.includes(hit.reaction);
    const swirl = isReaction('swirl', 'stellarSwirl');
    const electro = isReaction('overload', 'superconduct', 'stellarConduct', 'electroCharged',
      'aggravate', 'hyperbloom', 'lunarCharged') || (swirl && hit.reactionElement === 'Electro');
    const hydro = isReaction('vaporize', 'electroCharged', 'bloom', 'lunarCharged', 'lunarBloom') ||
      (swirl && hit.reactionElement === 'Hydro');
    const allySkills = team.filter(m => m !== owner && m.settings?.['char.skill'] !== false).length;
    const wearerSwirl = element === 'Anemo' && reacted && (swirl || auras.some(has));
    const affected = (...elements) => c.aura ? elements.includes(c.aura) : elements.some(has);
    const withElectro = electro || has('Electro') && reacted;
    const withHydro = hydro || has('Hydro') && reacted;
    const self = (stats, phase = 'base') => add(name, stats, { phase });
    const buff = (stats, target = 'team', phase = 'base', unique = 'weapon-' + id) =>
      add(name, stats, { target, phase, unique });
    const on = (label, stats, initial = true) => { if (active(label, initial)) self(stats); };
    const traveler = /旅行者|^空$|^荧$/.test(owner.name) || ['10000005', '10000007'].includes(owner.id);
    const constant = intrinsic[id];
    if (constant) self({ [constant[0]]: constant[refine] });
    switch (id) {
      // Shared series and weapons with equivalent mechanics.
      case 11301: on('敌人受水或冰元素影响', { dmg: pct(0) }, affected('Hydro', 'Cryo')); break;
      case 11405: case 12302: on('敌人受火或雷元素影响', { dmg: pct(0) }, affected('Pyro', 'Electro')); break;
      case 12405: case 14301: on('敌人受水或雷元素影响', { dmg: pct(0) }, affected('Hydro', 'Electro')); break;
      case 13401: case 15301: on('敌人受水或火元素影响', { dmg: pct(0) }, affected('Hydro', 'Pyro')); break;
      case 11404: case 12404: case 13408: case 14404: case 15404:
        self({ cr: pct(0) * stacks('未暴击累积的专注层数', 5) });
        break;
      case 11406: case 12407: case 12306: case 15407: {
        const bonus = pct(0) * stacks('普攻或重击命中层数', 4);
        self({ atkPct: bonus, defPct: [11406, 12407].includes(id) ? bonus : 0 });
        break;
      }
      case 11408: case 12408: case 13404: case 14408: case 15408:
        self({ atkPct: pct(0) * stacks('击败敌人层数', 3) });
        break;
      case 11417: case 12417: case 13417: {
        const leaf = id === 13417 ? '苏生之叶' : '种识之叶';
        const receiver = pick('receiver', leaf + '拾取者',
          (reacted && (has('Dendro') || isReaction('bloom', 'lunarBloom', 'aggravate', 'spread', 'burning', 'hyperbloom', 'burgeon'))) ? '0' : 'none', {
          none: '无', ...team.map(m => m.name)
        });
        if (team[receiver]) buff(id === 13417 ? { atkPct: pct(0) } : { em: p[0] }, team[receiver], 'base', leaf);
        break;
      }
      case 11418: case 12415: case 14416: {
        const stat = id === 11418 ? 'er' : 'atk';
        const amount = panel.em * p[1];
        self({ [stat]: amount }, 'convert');
        buff({ [stat]: amount * p[3] }, 'others', 'convert', '');
        break;
      }
      case 11427: case 12427:
        self({ em: p[4] * stacks('消耗的坚忍标记数', 3, healing && (skill || burst)) });
        break;
      case 13427: case 15427: {
        const n = stacks('消耗的团结标记数', 3, healing && (skill || burst));
        self({ atkPct: pct(3) * n, elemental: pct(4) * n });
        break;
      }
      case 11431: case 13431: on('施放战技后 15 秒内', { defPct: pct(0) }, skill); break;
      case 11433: case 12433: case 15433: {
        const amount = p[0] + (moonsign >= 2 ? p[2] : 0);
        on('触发反应后 12 秒内', id === 11433 ? { hpPct: 100 * amount } : { em: amount }, reacted);
        break;
      }
      case 11436: case 12436: case 14436: {
        const star = opt('stellar', '触发星烁反应后 12 秒内', stellar && reacted);
        if (active('触发元素反应后 12 秒内', reacted || star)) self(id === 11436 ? { atkPct: pct(0) } : { em: p[0] });
        if (star && id === 12436) self({ atkPct: pct(2) });
        if (star && stellar && id !== 12436) self({ reaction: pct(id === 11436 ? 2 : 1) });
        break;
      }
      case 11503: case 12503: case 15503: {
        self(id === 11503 ? { dmg: pct(0) } : id === 12503 ? { atkPct: pct(0) } : { em: p[0] });
        const ready = id === 11503 ? reacted : id === 12503 || skillHit || burstHit;
        if (active('千年的大乐章生效中（12 秒）', ready)) {
          const stats = { atkPct: pct(4) };
          if (id === 11503) Object.assign(stats, normalCharged(pct(3)), { plunge: pct(3) });
          if (id === 15503) stats.em = p[3];
          buff(stats, 'team', 'base', '千年的大乐章');
        }
        break;
      }
      case 11504: case 12504: case 13504: case 14504:
        self({ atkPct: pct(1) * stacks('命中层数', 5) * (active('护盾庇护中', !!c.shield) ? 2 : 1) });
        break;
      case 11505: case 13501: {
        const low = id === 13501 && active('生命值低于 50%', !!c.lowHp);
        self({ hpPct: pct(0) });
        self({ atk: panel.hp * (p[1] + (low ? p[2] : 0)) }, 'convert');
        break;
      }
      case 12410: case 13406: {
        const n = team.filter(isLiyue).length;
        self({ atkPct: pct(0) * n, cr: pct(1) * n });
        break;
      }
      case 12414: case 13414: self({ skill: pct(0) }); break;
      case 12416: case 13416: case 15416:
        self({ burst: Math.min(pct(1), p[0] * team.reduce((sum, m) => sum + (m.energy || 0), 0)) });
        break;
      case 13433: case 14433: {
        const [basic, special] = id === 13433 ? ['electroCharged', 'lunarCharged'] : ['bloom', 'lunarBloom'];
        if (hit.reaction === basic) self({ reaction: pct(0) });
        if (hit.reaction === special) self({ reaction: pct(1) + (moonsign >= 2 ? pct(2) : 0) });
        break;
      }

      // Swords
      case 11302: on('生命值高于 90%', { cr: pct(0) }, false); break;
      case 11304: on('触发指定雷相关反应后 12 秒内', { atkPct: pct(0) }, withElectro); break;
      case 11306: on('施放爆发后 15 秒内', { atkPct: pct(0) }, burst); break;
      case 11407: self({ dmg: pct(0) * stacks('造成元素伤害层数', 2, elementalHit) }); break;
      case 11409: self(normalCharged(pct(0))); break;
      case 11410:
        if (!active('5 秒内受到伤害', false)) self({ dmg: pct(0) });
        break;
      case 11412:
        if (traveler && active('PlayStation 平台', false)) self({ atk: p[3] });
        break;
      case 11413: self({ skill: pct(0), cr: kind === 'skill' ? pct(1) : 0 }); break;
      case 11415:
        if (kind === 'skill' && active('本段触发战技附加值（间隔 1.5 秒）', skillHit)) self({ flat: panel.def * p[0] }, 'final');
        break;
      case 11416: on('切落风触发后 8 秒内', { atkPct: pct(1) }); break;
      case 11422: on('目标处于纸伞作祟状态', { dmg: pct(1) }); break;
      case 11424:
        self(skillBurst(pct(0)));
        if (kind === 'skill') self({ cr: pct(3) * opt('skill', '战技命中层数', p[2], p[2]) });
        if (kind === 'burst') self({ cr: pct(6) * opt('burst', '爆发命中层数', p[5], p[5]) });
        break;
      case 11425:
        on('施放战技后 15 秒内', { atkPct: pct(0) }, skill);
        self({ atk: Math.min(p[4], opt('cleared', '已清除的生命之契数值', 0, 200000) * p[3]) });
        break;
      case 11426:
        if (kind === 'skill') self({ cr: pct(0) });
        on('施放战技后 5 秒内', { er: pct(1) }, skill);
        break;
      case 11430:
        if (kind === 'normal' && active('冲刺后普攻附加值生效中')) self({ flat: panel.atk * p[1] }, 'final');
        break;
      case 11432:
        on('护盾庇护中', { ...normalCharged(pct(0)), cr: ['normal', 'charged'].includes(kind) ? pct(1) : 0 }, !!c.shield);
        break;
      case 11434: self({ burst: pct(0) + (owner.energy <= 40 ? pct(2) : owner.energy <= 60 ? pct(1) : 0) }); break;
      case 11435:
        if (front && active('映落瞳中的初光生效中', skill)) {
          self({ atkPct: opt('bonus', '移动获得的攻击力加成（%）', pct(2), pct(3), pct(2), 0.1) });
        }
        break;
      case 11437: {
        const n = stacks('蓊郁层数', 3, skill);
        self(active('辉映·星烁', !!ctx.canStellar) ? { atkPct: n * pct(4), reaction: stellar ? n * pct(6) : 0 }
          : { atkPct: n * pct(3), em: n * p[5] });
        break;
      }
      case 11438: self({ em: p[0] * stacks('施放战技层数', 2, skill) }); break;
      case 11501: self({ atkPct: pct(0) }); break;
      case 11502: case 13502: self({ cr: pct(0) }); break;
      case 11509: {
        const n = opt('stacks', '雾切之巴印层数', Number(!!owner.elementalNormal) + Number(burst) + Number(owner.energy > 0), 3);
        self({ elemental: pct(0), [element]: n ? pct(n) : 0 });
        break;
      }
      case 11510: self({ elemental: pct(0), normal: pct(3) * stacks('消耗的波穗层数', 2, skill && allySkills > 0) }); break;
      case 11511: {
        const n = stacks('宏大诗篇层数', 3, skillHit);
        self({ hpPct: pct(0) });
        self({ em: panel.hp * p[1] * n }, 'convert');
        if (n === 3) buff({ em: panel.hp * p[4] }, 'team', 'convert');
        break;
      }
      case 11512:
        self({ cr: pct(0) });
        if (['normal', 'skill'].includes(kind) && active('裁叶生效中', !!owner.elementalNormal)) self({ flat: panel.em * p[1] }, 'final');
        break;
      case 11513:
        self({ skill: pct(0) * stacks('自身生命值变化层数', 3),
          hpPct: pct(3) * opt('ally', '队友生命值变化层数', team.length > 1 ? 2 : 0, 2) });
        break;
      case 11514: {
        const mul = active('队伍在场造成岩伤后 15 秒内', has('Geo') || (lead.onField && hit.element === 'Geo')) ? 1 + p[3] : 1;
        self({ defPct: pct(0), normal: pct(1) * mul, skill: pct(2) * mul });
        break;
      }
      case 11515: self({ cd: pct(0), dmg: pct(1) * stacks('生命之契增加层数', 3, bond) }); break;
      case 11516: {
        const n = stacks('荣花之歌层数', 2);
        self({ defPct: n * pct(0), elemental: n * pct(3) });
        if (active('已叠满层且团队增伤仍在 15 秒内', n === 2)) {
          buff({ elemental: Math.min(p[7], panel.def) / 1000 * pct(5) }, 'team', 'final');
        }
        break;
      }
      case 11517:
        if (active('施放战技后 12 秒内', skill)) {
          self({ atkPct: pct(0) });
          if (opt('empty', '元素能量为零', owner.energy === 0 || !!c.burst)) self({ atkPct: pct(2), cd: pct(3) });
        }
        break;
      case 11518: {
        if (kind === 'burst') self({ cd: pct(0) });
        if (active('爆发命中后 3 秒内', burstHit)) {
          const mul = hexerei ? 1 + p[4] : 1;
          self({ atkPct: pct(2) * mul });
          if (!isLead && lead.onField) buff({ atkPct: pct(3) * mul }, 'lead');
        }
        break;
      }
      case 11519:
        if (hit.reaction === 'lunarCrystallize') on('施放战技后 5 秒内', { reaction: pct(0) }, skill);
        break;
      case 11520: {
        const n = stacks('湖色的哀告层数', 3, skillHit);
        self({ atkPct: pct(1) * n, cd: n === 3 && stellar ? pct(4) : 0 });
        break;
      }
      case 11521:
        if (traveler) on('攻击命中后 8 秒内', { atkPct: pct(0) });
        break;
      case 11522:
        if (front) {
          on('忠忱之风生效中', { cd: pct(0) }, skill || burst);
          if (hit.reaction === 'stellarSwirl' && opt('swirl', '叛弃之风生效中', skill && burst)) self({ reaction: pct(1) });
        }
        break;
      // Claymores
      case 12301: on('生命值低于 ' + pct(0) + '%', { charged: pct(1) }, !!c.lowHp); break;
      case 12402: on('护盾庇护中', { dmg: pct(2) }, !!c.shield); break;
      case 12409: self({ dmg: pct(1) * timed('在场平均层数（每 4 秒一层）', 5, 20, front) }); break;
      case 12412: self({ burst: pct(0) }); break;
      case 12418: on('战技命中或触发反应后 8 秒内', { atkPct: pct(1), em: p[2] }, skillHit || reacted); break;
      case 12424:
        on('承受火附着后 15 秒内', { atkPct: pct(4) }, false);
        if (opt('nonPyro', '承受水冰雷草附着后 15 秒内', false)) self({ elemental: pct(5) });
        break;
      case 12425: on('受治疗后 8 秒内', { atkPct: pct(0) }, healing); break;
      case 12426:
        self({ atkPct: pct(0) + Math.min(pct(2), pct(1) * stacks('帮助的美露莘数量（满加成填 6）', 6)) });
        break;
      case 12430:
        if (kind === 'plunge') self({ cr: pct(0) });
        on('下落攻击命中后 10 秒内', { ...normalCharged(pct(1)), plunge: pct(1) });
        break;
      case 12431: on('队伍触发火相关反应后 8 秒内', { skill: pct(0) }, has('Pyro') && reacted || isReaction('vaporize', 'melt', 'overload', 'burgeon', 'burning') || (swirl && hit.reactionElement === 'Pyro')); break;
      case 12432: on('触发感电、绽放、结晶或对应月曜反应后 15 秒内', { em: p[1] }, reacted && (lunar || isReaction('electroCharged', 'bloom') || crystal || (has('Hydro') && (has('Electro') || has('Dendro'))))); break;
      case 12435: {
        const choices = { atk: '攻击力', em: '元素精通', stellar: '星烁增伤' };
        const song = pick('song', '谐律乐章', 'atk', choices);
        const echo = pick('echo', '复调', 'none', { none: '未触发', ...choices });
        for (const s of [song, echo]) {
          if (s === 'atk') self({ atkPct: pct(0) });
          if (s === 'em') self({ em: p[1] });
          if (s === 'stellar' && stellar) self({ reaction: pct(2) });
        }
        break;
      }
      case 12438: on('后台满 5 秒获得焕生星火', { atkPct: pct(1) }, !front); break;
      case 12501: self({ dmg: pct(0) }); break;
      case 12502:
        self({ atkPct: pct(0) });
        if (active('命中生命值低于 30% 的敌人后 12 秒内', false)) buff({ atkPct: pct(1) });
        break;
      case 12510:
        self({ defPct: pct(0) });
        if (['normal', 'charged'].includes(kind)) self({ flat: panel.def * p[1] }, 'final');
        break;
      case 12511:
        on('战技命中后 8 秒内', { atkPct: pct(0) }, skillHit);
        if (opt('hurt', '受到伤害后 8 秒内', false)) self({ atkPct: pct(2) });
        if (!opt('shield', '护盾庇护中', !!c.shield)) self({ hpPct: pct(4) });
        break;
      case 12512:
        self({ skill: pct(0) * stacks('约印层数', 2, crystal || hit.reaction === 'lunarCrystallize') });
        break;
      case 12513: self(skillBurst(pct(2) * stacks('悬木祝赐层数', 6, skillHit || burning || hit.reaction === 'burgeon'))); break;
      case 12514:
        if (active('战技或爆发触发焚光', skill || burst)) {
          const mul = opt('soul', '夜魂加持中', nightsoul) ? 1 + p[2] : 1;
          self({ cd: pct(0) * mul, atkPct: pct(1) * mul });
        }
        break;
      case 12515: {
        const n = stacks('四风诗系层数', 4);
        self({ dmg: n * pct(1), cd: hexerei ? n * pct(2) : 0 });
        break;
      }
      case 12516:
        self({ atkPct: pct(0) });
        if (stellar) self({ reaction: pct(1) * stacks('超越层数', 3) });
        break;
      case 12517:
        self({ atkPct: pct(2) });
        if (active('雷元素攻击命中后 15 秒内', isLead ? hit.element === 'Electro' : element === 'Electro' && elementalHit)) {
          const enhanced = opt('enhanced', '侍者的律准已强化', hit.reaction === 'stellarConduct');
          if (enhanced) self({ atkPct: pct(2) });
          if (lead.onField && hit.reaction === 'stellarConduct') {
            buff({ reaction: pct(1) + (enhanced ? pct(3) : 0) }, 'lead');
          }
        }
        break;

      // Polearms
      case 13301: self({ normal: pct(0) }); break;
      case 13303: on('目标为史莱姆', { dmg: pct(0) }); break;
      case 13402: self(normalCharged(pct(0) * stacks('施放战技层数', 2, skill))); break;
      case 13405:
        self(active('附近至少 2 个敌人', false) ? { atkPct: pct(2), defPct: pct(3) } : { atkPct: pct(1) });
        break;
      case 13415: self({ burst: pct(0), cr: kind === 'burst' ? pct(1) : 0 }); break;
      case 13419: on('触发反应后 10 秒内', { atkPct: pct(0), em: p[1] }, reacted); break;
      case 13424:
        if (new Set(team.map(m => m.element)).size >= 3) self({ em: p[0] });
        break;
      case 13430:
        self({ skill: pct(1) + (active('队友施放战技后 8 秒内', allySkills > 0) ? pct(2) : 0) });
        break;
      case 13432: on('施放战技后 10 秒内', { atkPct: pct(0) }, skill); break;
      case 13434: {
        const n = stacks('战技命中层数', 3, skillHit);
        self({ atkPct: pct(1) * n, er: pct(2) * n });
        break;
      }
      case 13435: on('触发冰或水相关反应后 15 秒内', { atkPct: pct(0) }, reacted && (withHydro || has('Cryo') || isReaction('melt', 'superconduct', 'stellarConduct', 'stellarSwirl', 'lunarCrystallize') || (swirl && hit.reactionElement === 'Cryo'))); break;
      case 13436: on('触发星烁反应后 12 秒内', { atkPct: pct(1) }, stellar && reacted); break;
      case 13505: {
        const n = stacks('命中层数', 7);
        self({ atkPct: pct(0) * n, dmg: n === 7 ? pct(1) : 0 });
        break;
      }
      case 13507:
        self({ elemental: pct(0), atkPct: pct(2) * timed('圆顿平均层数（每秒一层）', 6, 6, skill) * (front ? 1 : 2) });
        break;
      case 13509:
        on('施放爆发后 12 秒内', { er: pct(2) }, burst);
        self({ atkPct: Math.min(pct(1), Math.max(0, panel.er - 100) * p[0]) }, 'convert');
        break;
      case 13511: self({ atk: panel.em * (p[0] + p[1] * stacks('赤沙之梦层数', 3, skillHit)) }, 'convert'); break;
      case 13512: {
        const initial = c.bond >= 30 ? 'high' : c.bond > 0 || owner.name !== '阿蕾奇诺' ? 'low' : 'none';
        const state = pick('bond', '生命之契', initial, { none: '无', low: '低于 30%', high: '至少 30%' });
        if (state !== 'none') self({ dmg: pct(2) + (state === 'high' ? pct(4) : 0) });
        break;
      }
      case 13513: self({ atkPct: pct(0), dmg: pct(1) * stacks('燃烧增伤层数', 2, burning) }); break;
      case 13514:
        self({ atkPct: pct(0) + (!front && opt('offField', '后台攻击力加成', true) ? pct(1) : 0) });
        if (active('进行治疗后 3 秒内', canHeal)) {
          buff({ atkPct: pct(2) }, 'self');
          if (!isLead && opt('lead', '主 C 受到此治疗', lead.onField)) buff({ atkPct: pct(2) }, 'lead');
        }
        break;
      case 13515:
        on('施放战技或爆发后 20 秒内', { atkPct: pct(0) }, skill || burst);
        if (hit.reaction === 'lunarCharged' && opt('shield', '创盾后流电圣敕生效中', !!c.createdShield && (skill || burst))) buff({ reaction: pct(2) });
        break;
      case 13516:
        if (hit.reaction === 'lunarCharged') on('施放爆发后 3.5 秒内', { reaction: pct(1) }, burst);
        if (opt('lunar', '触发月感电后 6 秒内', reacted && hit.reaction === 'lunarCharged')) self({ cd: pct(3) });
        break;
      case 13517: {
        const mul = hexerei ? 1 + p[5] : 1;
        if (front && active('无赦生效中', skill)) self(normalCharged(pct(2) * mul));
        if (front && opt('skillBurst', '无愈生效中', skill)) self(skillBurst(pct(3) * mul));
        break;
      }
      case 13518: {
        const target = isLiyue(owner) ? 'team' : 'self';
        if (active('依永生效中（20 秒）', skill || burst)) buff({ atkPct: pct(0) }, target);
        if (opt('melody', '和声生效中（4 秒）', true)) buff({ elemental: pct(3) }, target);
        break;
      }
      case 13519:
        self({ hpPct: pct(0) });
        if (active('创造护盾后 20 秒内', !!c.createdShield)) {
          const dmg = Math.min(pct(3), pct(2) * panel.hp / 1000) * (isLiyue(owner) ? 1 + p[4] : 1);
          buff({ dmg }, 'self', 'final');
          if (!isLead && lead.onField) buff({ dmg }, 'lead', 'final');
        }
        break;
      // Catalysts
      case 14302:
        if (!isLead && active('从装备者切换到主 C 后 10 秒内', lead.onField)) buff({ atkPct: pct(0) }, 'lead');
        break;
      case 14304: on('触发指定水相关反应后 12 秒内', { atkPct: pct(0) }, withHydro); break;
      case 14305: on('击败敌人后 15 秒内', { atkPct: pct(0) }, false); break;
      case 14402: {
        const song = pick('song', '登场随机主题曲', 'none', {
          none: '未触发', atk: '宣叙调 · 攻击', elemental: '咏叹调 · 元素增伤', em: '间奏曲 · 精通'
        });
        if (song === 'atk') self({ atkPct: pct(0) });
        if (song === 'elemental') self({ elemental: pct(1) });
        if (song === 'em') self({ em: p[2] });
        break;
      }
      case 14405:
        on('普攻命中后 6 秒内', skillBurst(pct(0)));
        if (opt('skillBurst', '战技或爆发命中后 6 秒内', skillHit || burstHit)) self({ normal: pct(0) });
        break;
      case 14407: self({ elemental: pct(0) * stacks('触发反应层数', 2, reacted) }); break;
      case 14410: on('冲刺后 5 秒内', { atkPct: pct(0) }); break;
      case 14413:
        on('普攻命中后 6 秒内', { charged: pct(0) });
        if (opt('charged', '重击命中后 6 秒内', true)) self({ atkPct: pct(2) });
        break;
      case 14414:
        if (lead.element === hit.element && active('6 秒内触发涉及主 C 元素的雷相关反应', withElectro && (element === 'Electro' || lead.element === 'Electro'))) {
          buff({ [lead.element]: pct(0) }, 'lead');
        }
        break;
      case 14415: on('施放战技后 10 秒内', { er: pct(0) }, skill); break;
      case 14417: {
        const n = stacks('盈缺层数', 5, reacted);
        self({ atkPct: n * pct(0), em: n * p[1] });
        break;
      }
      case 14424: on('后台超过 5 秒且登场未满 10 秒', { hpPct: pct(2), em: p[3] }, !front); break;
      case 14425:
        on('施放战技后 15 秒内', { elemental: pct(0) }, skill);
        self({ elemental: Math.min(pct(4), opt('cleared', '已清除的生命之契数值', 0, 200000) / 1000 * pct(3)) });
        break;
      case 14426: {
        const n = stacks('普攻或重击命中层数', 3);
        self({ normal: n * pct(2), charged: n * pct(3) });
        break;
      }
      case 14430:
        on('施放战技后 10 秒内', { hpPct: pct(1) + pct(4) * Math.min(p[5], count('Hydro')) }, skill);
        break;
      case 14431:
        if (active('战技触发玉锻之冕', skill)) self({ normal: Math.min(pct(1), panel.hp / 1000 * pct(0)) }, 'final');
        break;
      case 14432: on('施放战技后 20 秒内', { em: p[0] }, skill); break;
      case 14434:
        on('重击命中后 10 秒内', { em: p[0] });
        if (opt('skill', '战技命中后 10 秒内', skillHit)) self({ em: p[2] });
        break;
      case 14435: on('战技触发棋中法度', { atkPct: pct(0), em: p[1] }, skill); break;
      case 14437: {
        const ice = count('Cryo');
        const thunder = count('Electro');
        self(active('辉映·星烁', !!ctx.canStellar)
          ? { em: p[2] * (ice + thunder), reaction: stellar ? pct(3) * (ice + thunder) : 0 }
          : { em: p[0] * ice, atkPct: pct(1) * thunder });
        break;
      }
      case 14501: self({ elemental: pct(0) }); break;
      case 14502:
        if (front) self({ elemental: pct(1) * timed('在场平均层数（每 4 秒一层）', 4, 16) });
        break;
      case 14505:
        if (active('施放爆发或创造护盾后 3 秒内', burst || c.createdShield)) {
          self({ [element]: Math.min(pct(1), pct(0) * panel.hp / 1000) }, 'final');
        }
        break;
      case 14506:
        self({ heal: pct(0) });
        if (kind === 'normal') self({ flat: panel.hp * p[1] }, 'final');
        break;
      case 14509: {
        const n = stacks('神乐舞层数', 3, skill);
        self({ skill: n * pct(0), elemental: n === 3 ? pct(2) : 0,
          reaction: hit.reaction === 'stellarConduct' ? n * pct(3) : 0 });
        break;
      }
      case 14511:
        self({ em: p[0] * same, [element]: pct(1) * different });
        buff({ em: p[2] }, 'others', 'base', '');
        break;
      case 14512:
        // The per-second component has a known ramp. The additional hit
        // component depends on attack cadence. Allow an explicit override.
        if (front) self({ normal: pct(1) * timed('普攻增伤平均层数（自然增长，命中可额外加层）', 10, 10, skill) });
        break;
      case 14513: {
        const n = stacks('生命值变化层数', 3);
        self({ normal: n * pct(2), charged: n * pct(3),
          reaction: hit.reaction === 'stellarConduct' ? n * pct(5) : 0 });
        break;
      }
      case 14514:
        self({ charged: pct(2) * stacks('生命值变化层数', 3) });
        break;
      case 14515:
        if (active('下落攻击命中后 20 秒内')) buff({ plunge: pct(2) });
        break;
      case 14516: self({ hpPct: pct(0), normal: pct(4) * stacks('炽夏层数', 4, skill) }); break;
      case 14517:
        if (lead.onField && active('创造护盾后 15 秒内', !!c.createdShield)) buff({ dmg: pct(0) }, 'lead');
        break;
      case 14518:
        on('扩散或星扩散后 6 秒内', { em: p[0] }, wearerSwirl);
        if (opt('skill', '战技命中后 9 秒内', skillHit)) self({ em: p[1] });
        if (opt('burst', '爆发命中后 30 秒内', burstHit)) self({ em: p[2] });
        break;
      case 14519:
        self({ atkPct: pct(0) });
        if (kind === 'plunge') {
          on('下落攻击触发初霞之彩', { cd: pct(2) });
          if (opt('skillBurst', '战技或爆发触发苍暮之辉', skill || burst)) self({ cd: pct(3) });
        }
        break;
      case 14520: {
        const waterGrass = active('战技水或草伤触发终北圣言', skillHit && ['Hydro', 'Dendro'].includes(element));
        const moon = opt('moon', '队伍月绽放触发朔月诗篇', hit.reaction === 'lunarBloom' || !!c.lunarBloom);
        self({ em: (waterGrass ? p[0] : 0) + (moon ? p[2] : 0) });
        const value = { bloom: pct(4), hyperbloom: pct(5), burgeon: pct(5), lunarBloom: pct(6) }[hit.reaction];
        if (waterGrass && moon && value) buff({ reaction: value });
        break;
      }
      case 14521: {
        const secret = active('战技触发伪言之秘', skill);
        const moon = opt('moon', '月绽放触发真识之月', isLead && hit.reaction === 'lunarBloom');
        const mul = secret && moon ? 1 + p[4] : 1;
        self({ cr: pct(5), em: secret ? p[0] * mul : 0, cd: moon ? pct(1) * mul : 0 });
        break;
      }
      case 14522:
        on('触发月曜或造成月曜伤害后 12 秒内', { hpPct: pct(0), cd: lunar ? pct(1) : 0 }, lunar && reacted);
        break;
      case 14523:
        self({ atkPct: pct(0) });
        if (active('创造护盾后 20 秒内', !!c.createdShield) && (lead.onField || (hexerei && lead.hexerei))) {
          const dmg = Math.min(pct(3), panel.atk / p[1] * pct(2));
          buff({ dmg: lead.onField ? dmg : dmg * p[7] }, 'lead', 'final');
        }
        break;
      case 14524: {
        const n = stacks('告真的蜜酿层数', 3, canHeal);
        const mul = n * (active('队伍冻结或星扩散后 5 秒内', hit.reaction === 'stellarSwirl') ? 1 + p[7] : 1);
        self({ heal: pct(0), hpPct: pct(0) * mul });
        const bonus = Math.min(pct(3), Math.max(0, panel.hp - p[1]) / 1000 * pct(2));
        if (lead.onField) buff({ atkPct: bonus * mul }, 'lead', 'convert');
        break;
      }
      case 14525:
        if (active('战技触发晶质调合', skill)) {
          const n = stacks('炬中法度层数', 3, reacted);
          self({ em: p[0] + n * p[1] });
          if (hit.reaction === 'stellarConduct' && opt('stellar', '辉映·星超导', true)) self({ cd: n * pct(2) });
        }
        break;
      // Bows
      case 15302: on('本次命中要害', { dmg: pct(0) }, false); break;
      case 15304: {
        const arrow = pick('flight', '普攻或重击箭矢飞行', 'none', {
          none: '非箭矢', fast: '不超过 0.3 秒', slow: '超过 0.3 秒'
        });
        if (arrow !== 'none') self(normalCharged(arrow === 'fast' ? pct(1) : -pct(2)));
        break;
      }
      case 15402: self(skillBurst(pct(0))); break;
      case 15405: self({ normal: pct(0), charged: -pct(1) }); break;
      case 15406: on('重击命中要害后 10 秒内', { atkPct: pct(1) }, false); break;
      case 15410: self({ dmg: pct(0) * timed('后台增伤平均层数（每秒一层）', 10, 10, !front) }); break;
      case 15411: {
        const state = pick('state', '当前状态', '1', { 1: '夕暮', 2: '流霞', 3: '朝晖' });
        self({ dmg: pct(state) });
        break;
      }
      case 15412:
        on('普攻命中后 5 秒内', { skill: pct(0) });
        if (opt('skill', '战技命中后 5 秒内', skillHit)) self({ normal: pct(2) });
        break;
      case 15413: on('施放战技后 6 秒内', { atkPct: pct(0) }, skill); break;
      case 15414: {
        const mul = active('元素能量已满', !c.burst && owner.energy > 0) ? 1 + p[2] : 1;
        self({ normal: pct(0) * mul, charged: pct(1) * mul });
        break;
      }
      case 15415:
        if (active('PlayStation 平台', false)) {
          self(normalCharged(pct(0) * stacks('造成冰伤层数', 2, isLead && hit.element === 'Cryo')));
          if (owner.name === '埃洛伊') self({ atk: p[2] });
        }
        break;
      case 15417:
        if (front) on('战技或爆发触发森林教诲', { em: p[0] }, skill || burst);
        break;
      case 15419: self({ em: p[0] * stacks('重击命中层数', 2) }); break;
      case 15424: on('目标处于灼心状态', { charged: pct(3) }); break;
      case 15425: on('受治疗后 8 秒内', { dmg: pct(0) }, healing); break;
      case 15426: self({ em: p[0] * stacks('能量减少层数', 2, burst && owner.energy > 0) }); break;
      case 15430: self({ charged: pct(2) * timed('瞄准射击平均层数（每 0.5 秒一层）', 6, 3, front) }); break;
      case 15431: {
        const n = team.filter(m => m.region === 'ASSOC_TYPE_NATLAN' || m.element !== element).length;
        self({ atkPct: n * pct(0), em: n >= 3 ? p[1] : 0 });
        break;
      }
      case 15434: on('后台攻击命中后 8 秒内', { atkPct: pct(1) }, !front); break;
      case 15435: self({ em: same * p[1], atkPct: different * pct(0) }); break;
      case 15436: on('施放战技后 12 秒内', { em: p[0] }, skill); break;
      case 15437:
        if (stellar && active('三层圣咏触发蛇信的死毒', skillHit || burstHit)) buff({ reaction: pct(0) });
        break;
      case 15501: self({ cd: pct(0) }); break;
      case 15502: self(normalCharged(pct(0) + pct(1) * stacks('箭矢飞行层数（每 0.1 秒一层）', 5))); break;
      case 15507: {
        const n = opt('stacks', '白夜极星层数', 2 + Number(skillHit) + Number(burstHit), 4);
        self({ ...skillBurst(pct(0)), atkPct: n ? pct(n + 1) : 0 });
        break;
      }
      case 15508:
        self({ hpPct: pct(0) });
        on('周围存在敌人', { dmg: pct(1) });
        break;
      case 15509: {
        const n = stacks('飞雷之巴印层数', 3, skill && owner.energy > 0);
        self({ atkPct: pct(0), normal: n ? pct(n) : 0 });
        break;
      }
      case 15511:
        self({ elemental: pct(0) });
        if (kind === 'charged' && active('无休止的狩猎生效中')) self({ flat: panel.em * p[1] }, 'final');
        break;
      case 15512: self({ charged: pct(0), atkPct: pct(Math.min(3, same + 1)) }); break;
      case 15513: {
        const n = stacks('疗护层数', 3, skill && bond && canHeal);
        self({ hpPct: n ? pct(n - 1) : 0 });
        if (kind === 'burst' && active('满层或失去满层疗护未满 4 秒', n === 3)) self({ cr: pct(6) });
        break;
      }
      case 15514:
        on('扩散或星扩散后 12 秒内', { atkPct: pct(0) }, wearerSwirl);
        if (different) self({ charged: pct(different >= 2 ? 3 : 2), burst: pct(different >= 2 ? 5 : 4) });
        break;
      case 15515:
        if (['normal', 'skill', 'burst'].includes(kind)) {
          self({ [kind]: opt(kind, '渐起的晓风 · 本类招式当前增伤（%）', pct(1), pct(1), 0, pct(2)) });
        }
        break;
      case 15516:
        self({ defPct: pct(4) });
        if (active('战技或月结晶命中后 6 秒内', skillHit || (reacted && hit.reaction === 'lunarCrystallize'))) {
          const reaction = hit.reaction === 'lunarCrystallize' ? pct(2) : 0;
          self({ Geo: pct(1), reaction });
          if (opt('moon', '附近存在月笼', hit.reaction === 'lunarCrystallize' || !!c.lunarCrystallize)) buff({ Geo: pct(1) * p[3], reaction: reaction * p[3] }, 'others');
        }
        break;
      case 15517: on('白冕的遗礼生效中', { atkPct: pct(0), cd: stellar ? pct(1) : 0 }, skill || burst); break;
      default: return false;
    }
    return true;
  };
})();
