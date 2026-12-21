(() => {
  'use strict';
  const engine = globalThis.Nahida ||= {};
  const twoPiece = {
    10001: { atkPct: 18 }, 10002: { atkPct: 18 }, 10003: { defPct: 30 },
    10005: { cr: 12 }, 10006: { normal: 15, charged: 15 }, 10007: { em: 80 },
    10008: { skill: 20 }, 10009: { er: 20 }, 10010: { hp: 1000 },
    10011: { def: 100 }, 10012: { er: 20 }, 14001: { Cryo: 15 }, 14004: { heal: 15 },
    15001: { atkPct: 18 }, 15002: { Anemo: 15 }, 15003: { em: 80 },
    15004: { Cryo: 15 }, 15005: { Electro: 15 }, 15006: { Pyro: 15 },
    15007: { burst: 20 }, 15008: { Physical: 25 }, 15014: { Geo: 15 },
    15016: { Hydro: 15 }, 15017: { hpPct: 20 }, 15018: { Physical: 25 },
    15019: { atkPct: 18 }, 15020: { er: 20 }, 15021: { defPct: 30 },
    15022: { heal: 15 }, 15023: { atkPct: 18 }, 15024: { atkPct: 18 }, 15025: { Dendro: 15 },
    15026: { em: 80 }, 15027: { Anemo: 15 }, 15028: { em: 80 },
    15029: { Hydro: 15 }, 15030: { hpPct: 20 }, 15031: { normal: 15, charged: 15 },
    15032: { skill: 20 }, 15033: { heal: 15 }, 15034: { atkPct: 18 }, 15035: { atkPct: 18 },
    15036: { atkPct: 18 }, 15039: { plunge: 25 }, 15040: { Cryo: 15 },
    15041: { em: 80 }, 15042: { er: 20 }, 15043: { em: 80 },
    15044: { atkPct: 18 }, 15045: { er: 20 }, 15046: { atkPct: 18 },
    15047: { atkPct: 18 }, 15048: { atkPct: 18 }, 15049: { atkPct: 18 }, 15050: { er: 20 }
  };
  const aura = { Pyro: '火', Hydro: '水', Cryo: '冰', Electro: '雷' };
  const elements = { ...aura, Anemo: '风', Geo: '岩', Dendro: '草' };
  // A reaction must involve the wearer's element. Anemo, Geo and Dendro
  // cannot react with one another, and Cryo cannot react with Dendro.
  function canReact(a, b) {
    return a !== b && (a in aura || b in aura) &&
      !([a, b].includes('Cryo') && [a, b].includes('Dendro'));
  }

  engine.artifactEffects = ctx => {
    const { owner, lead, team, isLead, set, pieces, hit, opt, pick, add, moonsign } = ctx;
    const id = Number(set.id);
    const front = isLead && lead.onField;
    const lunar = hit.reaction.startsWith('lunar');
    const stellar = hit.reaction.startsWith('stellar');
    const { conditions: c = {} } = ctx;
    const { skill, burst, skillHit, burstHit, has, elementalHit, reacted, crystal,
      burning, nightsoul, bond, active, stacks, timed, canHeal } = engine.equipmentConditions(ctx);
    const self = stats => add('四件套', stats);
    const party = (stats, label = '四件套') =>
      add(label, stats, { target: 'team', unique: 'set-' + id });
    const reaction = values => {
      if (isLead && values[hit.reaction] && opt('reaction', '当前反应增伤', true)) {
        self({ reaction: values[hit.reaction] });
      }
    };

    if (twoPiece[id]) add('两件套', twoPiece[id]);
    else if (id === 15038) {
      if (front && opt('nightsoul', '处于夜魂加持状态', nightsoul)) add('两件套', { dmg: 15 });
    } else if (![10004, 10013, 14002, 14003, 15009, 15010, 15011, 15012, 15013, 15015, 15037].includes(id)) return false;
    if (pieces < 4) return true;

    switch (id) {
      case 10001:
        if (isLead && hit.kind === 'charged') self({ cr: 30 });
        break;
      case 10002:
        if (active('敌人生命值高于 50%', false)) self({ dmg: 30 });
        break;
      case 10005:
        if (active('生命值低于 70%', !!c.lowHp)) self({ cr: 24 });
        break;
      case 10006:
        if (active('施放战技后 8 秒内', skill)) self({ normal: 25, charged: 25 });
        break;
      case 10007:
        if (active('在场触发元素反应后 8 秒内', reacted && (!isLead || front))) party({ em: 120 });
        break;
      case 14001: {
        if (!isLead) break;
        const state = pick('aura', '目标状态', c.aura === 'Cryo' ? 'cryo' : 'none', { none: '无冰', cryo: '冰附着', frozen: '冻结' });
        if (state !== 'none') self({ cr: state === 'frozen' ? 40 : 20 });
        break;
      }
      case 14002: case 14003:
        if (active(id === 14002 ? '敌人受雷元素影响' : '敌人受火元素影响',
          c.aura === (id === 14002 ? 'Electro' : 'Pyro'))) self({ dmg: 35 });
        break;
      case 15001:
        if (['Sword', 'Claymore', 'Polearm'].includes(owner.type)) self({ normal: 35 });
        break;
      case 15002:
        reaction({ swirl: 60, stellarSwirl: 20 });
        // Only resistances entering this hit (including transformative damage) matter.
        for (const el of new Set([hit.element, hit.reactionElement])) {
          const swirl = owner.element === 'Anemo' && (isLead
            ? front && ((hit.reaction === 'swirl' && el === hit.reactionElement) ||
              (hit.reaction === 'stellarSwirl' && el === 'Cryo'))
            : (skillHit || burstHit) && (team.some(m => m.element === el) || c.aura === el));
          if (el in aura && opt('swirl' + el,
            '在场扩散' + aura[el] + (el === 'Cryo' ? '或触发星扩散' : '') + '后 10 秒内', swirl)) {
            party({ [el + 'Shred']: 40 }, '扩散减抗');
          }
        }
        break;
      case 15003:
        if (['Bow', 'Catalyst'].includes(owner.type)) self({ charged: 35 });
        break;
      case 15004:
        reaction({ superconduct: 100, melt: 15 });
        if (active('施放爆发后 10 秒内', burst)) self({ Cryo: 30 });
        break;
      case 15005:
        reaction({ overload: 40, electroCharged: 40, superconduct: 40, hyperbloom: 40,
          aggravate: 20, lunarCharged: 20, stellarConduct: 20 });
        break;
      case 15006:
        reaction({ overload: 40, burning: 40, burgeon: 40, vaporize: 15, melt: 15 });
        self({ Pyro: 7.5 * stacks('10 秒内施放战技层数', 3, skill) });
        break;
      case 15007:
        if (active('施放爆发后 12 秒内', burst)) party({ atkPct: 20 });
        break;
      case 15008:
        if (active('击败敌人后 10 秒内', false)) self({ charged: 50 });
        break;
      case 15014: {
        const el = pick('crystal', '晶片或月结晶加成元素',
          hit.reaction === 'lunarCrystallize' && reacted ? 'Hydro' :
          crystal && hit.element in aura && has(hit.element) ? hit.element : 'none', { none: '未触发', ...aura });
        if (el !== 'none') party({ [el]: 35 });
        break;
      }
      case 15015:
        if (active('护盾庇护中', !!c.shield)) self({ normal: 40, charged: 40 });
        break;
      case 15016:
        if (active('施放战技后 15 秒内', skill)) self({ normal: 30, charged: 30 });
        break;
      case 15017:
        if (active('战技命中后 3 秒内', skillHit)) party({ atkPct: 20 });
        break;
      case 15018: {
        const n = stacks('战技命中层数', 2, skillHit);
        self({ atkPct: 9 * n, Physical: n === 2 ? 25 : 0 });
        break;
      }
      case 15019:
        if (active('战技消耗 15 能量后 10 秒内', skill && owner.energy >= 15)) self({ normal: 50, charged: 50, plunge: 50 });
        break;
      case 15020:
        if (isLead && hit.kind === 'burst' && active('充能转爆发增伤', true)) {
          add('充能转爆发增伤', { burst: Math.min(75, owner.panel.er / 4) }, { phase: 'final' });
        }
        break;
      case 15021: {
        const n = front
          ? stacks('问答层数', 4, owner.element === 'Geo' || hit.element === 'Geo')
          : timed('后台问答平均层数（每 3 秒一层）', 4, 12);
        self({ defPct: 6 * n, Geo: 6 * n });
        break;
      }
      case 15022:
        ctx.note('海染泡沫为独立伤害，未计入本次技能。');
        break;
      case 15023:
        if (front && active('爆发后潜光生效中', burst)) self({ atkPct: 8 + 10 * stacks('生命值降低层数', 4) });
        break;
      case 15024:
        if (isLead && hit.kind === 'normal' && active('本次普攻触发幽谷祝祀', false)) {
          add('幽谷祝祀', { flat: owner.panel.atk * 0.7 }, { phase: 'final' });
        }
        break;
      case 15025:
        if (active('战技或爆发命中后 8 秒内', skillHit || burstHit)) party({ DendroShred: 30 });
        break;
      case 15026:
        if (active('触发元素反应后 8 秒内', reacted)) {
          const same = team.filter(m => m !== owner && m.element === owner.element).length;
          self({ atkPct: 14 * same, em: 50 * (team.length - 1 - same) });
        }
        break;
      case 15027:
        if (active('重击命中后 15 秒内')) self({ normal: 40, charged: 40, plunge: 40 });
        break;
      case 15028: {
        const factor = 1 + stacks('绽放类反应层数', 4,
          isLead && ['bloom', 'hyperbloom', 'burgeon', 'lunarBloom'].includes(hit.reaction)) * 0.25;
        reaction({ bloom: 40 * factor, hyperbloom: 40 * factor, burgeon: 40 * factor, lunarBloom: 10 * factor });
        break;
      }
      case 15029: {
        const n = stacks('镜中水仙层数（3 层及以上填 3）', 3);
        self({ atkPct: [0, 7, 16, 25][n], Hydro: [0, 4, 9, 15][n] });
        break;
      }
      case 15030: {
        const pct = 10 + 8 * stacks('受到伤害层数', 5);
        self({ skill: pct, burst: pct });
        break;
      }
      case 15031:
        self({ cr: 12 * stacks('生命值变化层数', 3) });
        break;
      case 15032:
        self({ skill: active('处于后台或登场未满 2 秒', !front) ? 50 : 25 });
        break;
      case 15033:
        if (lead.onField && ['normal', 'charged', 'plunge', 'skill', 'burst'].includes(hit.kind)) {
          const healed = opt('healed', '彼时的浪潮生效中 · 全队合计记录治疗量', canHeal ? 15000 : 0, 15000);
          add('彼时的浪潮', { flat: healed * 0.08 }, { target: 'lead', unique: 'set-15033' });
        }
        break;
      case 15034:
        if (active('施放战技后 10 秒内', skill)) self({ Geo: opt('crystal', '结晶盾或月笼加成中', crystal || hit.reaction === 'lunarCrystallize') ? 50 : 20 });
        break;
      case 15035:
        self({ dmg: 18 * stacks('生命之契变化层数', 3, bond) });
        break;
      case 15036:
        self({ dmg: 10 * timed('燃烧增伤平均层数（每秒一层）', 5, 5, burning) });
        break;
      case 15037: {
        const el = hit.element;
        if (el !== owner.element && !canReact(el, owner.element)) break;
        if (!elements[el]) break;
        // The base and Nightsoul windows have different durations.
        const trigger = reacted && (el === owner.element || team.some(m => m.element === el) || c.aura === el);
        const pct = (opt('reaction' + el, '已触发涉及' + elements[el] + '的反应（15 秒）', trigger) ? 12 : 0)
          + (opt('soul' + el, '夜魂加持下触发涉及' + elements[el] + '的反应（20 秒追加）', trigger && nightsoul) ? 28 : 0);
        if (pct) party({ [el]: pct });
        break;
      }
      case 15038:
        if (active('在场消耗夜魂值后 6 秒内', front && nightsoul)) self({ cr: 40 });
        break;
      case 15039:
        self({ plunge: 15 * stacks('永照的流辉层数', 5) });
        break;
      case 15040:
        if (active('能量为零', owner.energy === 0 || !!c.burst)) {
          if (!opt('afterBurst', '6 秒内已造成爆发伤害', false)) self({ normal: 60 });
          if (!opt('afterNormal', '6 秒内已造成普攻伤害', false)) self({ burst: 60 });
        }
        break;
      case 15041: case 15042:
        if (active(id === 15041 ? '在场获得蓄念后 4 秒内' : '元素伤害获得崇信后 8 秒内',
          moonsign > 0 && (id === 15041 ? front && (lunar || !!c.lunar) : elementalHit))) {
          if (id === 15041) self({ cr: 15 * moonsign });
          else party({ em: 60 * moonsign });
          if (lunar) party({ reaction: 10 }, '月辉明光');
        }
        break;
      case 15043:
        if (lunar && active('处于后台或登场未满 3 秒', !front)) self({ reaction: moonsign >= 2 ? 60 : 20 });
        break;
      case 15044:
        if (active('普攻、重击、战技或爆发命中后 6 秒内')) self({ atkPct: 25, cr: owner.hexerei ? 20 : 0 });
        break;
      case 15045:
        if (owner.hexerei && active('施放战技后 20 秒内', skill)) {
          const stats = { [owner.element]: ctx.hexerei ? 40 : 20 };
          if (ctx.hexerei && lead.onField) stats[lead.element] = 40;
          party(stats);
        }
        break;
      case 15046:
        reaction({ superconduct: 80, stellarConduct: 40 });
        if (isLead && active('目标受超导或星超导影响', ['superconduct', 'stellarConduct'].includes(hit.reaction) || has('Cryo') && has('Electro'))) self({ cr: 16 });
        break;
      case 15047:
        if (active('触发星扩散后 10 秒内', isLead && hit.reaction === 'stellarSwirl')) self({ cr: 16, reaction: hit.reaction === 'stellarSwirl' ? 40 : 0 });
        break;
      case 15048:
        if (active('触发星烁或造成星烁伤害后 12 秒内', stellar && (isLead || reacted && ['Cryo', 'Electro', 'Anemo'].includes(owner.element)))) {
          self({ atkPct: 12 });
          if (stellar) party({ reaction: 50 });
        }
        break;
      case 15049:
        // Both sparks give the same bonus. Only the remaining duration changes.
        if (active('仍持有星火（在场每 3 秒消耗一枚）') && isLead &&
            !lunar && hit.element === 'Cryo') {
          self({ cr: stellar ? 40 : 20 });
        }
        break;
      case 15050:
        self({ skill: 25, burst: 25 });
        if (ctx.liyue && active('战技或爆发命中后 10 秒内（后台可触发）', skillHit || burstHit)) {
          for (const target of team) {
            if (target.qixuan) add('四件套 · 启玄', { elemental: 30 }, { target, unique: 'set-' + id });
          }
        }
        break;
    }
    return true;
  };
})();
