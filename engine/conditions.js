// Conditions available without simulating cooldowns or an elemental gauge.
// A custom axis supplies a prefix of lead actions. A support is assumed to
// use its enabled skill and burst once. Casts and damaging hits are distinct.
(() => {
  'use strict';
  const N = globalThis.Nahida;
  const defaultDuration = 18;
  // Time average of a linear ramp followed by a plateau. Short axes end
  // partway through the ramp and never get the full-strength segment.
  function averageBuff(max, secondsToFull, start = 0, duration = defaultDuration) {
    if (secondsToFull <= 0) return max;
    if (duration <= 0) return start;
    const ramp = Math.min(duration, secondsToFull);
    const end = start + (max - start) * ramp / secondsToFull;
    return ((start + end) / 2 * ramp + max * (duration - ramp)) / duration;
  }
  const auras = ['Pyro', 'Hydro', 'Electro', 'Cryo'];
  const shieldSkill = new Set(['钟离', '诺艾尔', '迪奥娜', '辛焱', '托马', '莱依拉', '绮良良', '茜特菈莉', '伊涅芙', '蓝砚', '尼可']);
  const shieldBurst = new Set(['托马', '白术', '塔利雅']);
  const healers = new Set([
    '琴', '芭芭拉', '班尼特', '诺艾尔', '七七', '迪奥娜', '早柚', '珊瑚宫心海',
    '久岐忍', '多莉', '瑶瑶', '米卡', '白术', '夏洛蒂', '芙宁娜', '夏沃蕾',
    '闲云', '希格雯', '希诺宁', '梦见月瑞希', '伊安珊', '爱可菲', '伊法', '雅珂达', '莉奈娅'
  ]);
  const heals = m => healers.has(m.name) || m.weapon?.id === '14406' ||
    (m.name === '五郎' && m.cons >= 4) || (m.name === '行秋' && (m.a1 ?? m.asc >= 1));
  const skillStates = new Set(['胡桃', '娜维娅', '艾尔海森', '宵宫', '流浪者', '阿蕾奇诺']);
  const burstStates = new Set(['纳西妲', '诺艾尔', '荒泷一斗', '迪卢克', '魈', '卡维', '珊瑚宫心海']);
  const auraByReaction = {
    vaporize: { Pyro: 'Hydro', Hydro: 'Pyro' }, melt: { Pyro: 'Cryo', Cryo: 'Pyro' },
    overload: { Pyro: 'Electro', Electro: 'Pyro' },
    superconduct: { Electro: 'Cryo', Cryo: 'Electro' },
    electroCharged: { Hydro: 'Electro', Electro: 'Hydro' },
    bloom: { Hydro: 'Dendro', Dendro: 'Hydro' }
  };

  function recordAction(history, hit, count) {
    if (hit.locked || !count) return;
    if (hit.group === 'E') history.skill = true;
    if (hit.group === 'Q') history.burst = true;
    const n = hit.hits * count;
    if (hit.kind === 'skill') history.skillHit = true;
    if (hit.kind === 'burst') history.burstHit = true;
    if (hit.kind === 'normal' && hit.element !== 'Physical') history.elementalNormal = true;
    const reaction = hit.reaction;
    if (reaction === 'none') return;
    const procs = N.reactions[reaction].type === 'special' ? n : hit.procs * count;
    if (!procs) return;
    history.reacted = true;
    history[reaction] = true;
    history.aura = reaction === 'swirl' ? hit.reactionElement : auraByReaction[reaction]?.[hit.element] || '';
  }

  function compatible(a, b) {
    if (a === b || a === 'Physical' || b === 'Physical') return false;
    if ([a, b].includes('Dendro') && [a, b].includes('Cryo')) return false;
    return auras.includes(a) || auras.includes(b);
  }

  function leadLow(m, hit) {
    if (m.name === '胡桃') return hit?.group === 'Q' ? /低血量/.test(hit.label) : m.settings['char.low'] !== false;
    if (m.name === '那维莱特') return N.num(m.settings['char.hp'], 80) < 50;
    return ['久岐忍', '魈'].includes(m.name) && m.settings['char.low'] === true;
  }

  function status(m, lead, team, hit, history) {
    const self = m === lead, { name, settings } = m;
    const skill = self && !!history.skill || (settings['char.skill'] ?? (!self || skillStates.has(name)));
    const burst = self && !!history.burst || (settings['char.burst'] ?? (!self || burstStates.has(name)));
    const skillHit = self ? !!history.skillHit :
      skill && m.hits.some(h => h.group === 'E' && h.kind === 'skill' && !N.locked(m, h, team));
    const burstHit = self ? !!history.burstHit :
      burst && m.hits.some(h => h.group === 'Q' && h.kind === 'burst' && !N.locked(m, h, team));
    const reacted = self ? !!history.reacted :
      (skillHit || burstHit) && team.some(ally => compatible(m.element, ally.element));
    const createdShield = settings['char.shield'] !== false && (
      ((skill || settings['char.skill'] !== false) && shieldSkill.has(name)) ||
      ((burst || settings['char.burst'] !== false) && (shieldBurst.has(name) ||
        (name === '烟绯' && m.cons >= 4) || (name === '北斗' && m.cons >= 1))));
    const natlan = m.region === 'ASSOC_TYPE_NATLAN' || (name === '旅行者' && m.element === 'Pyro');
    return {
      ...(self ? history : {}), skill, burst, skillHit, burstHit, reacted, aura: history.aura || '',
      createdShield, lowHp: leadLow(m, self ? hit : null),
      bond: N.num(settings['char.bond'], name === '阿蕾奇诺' || name === '克洛琳德' && m.cons >= 4 ? 200 : 0),
      nightsoul: natlan && (settings['char.blessing'] ?? (skill || burst)),
      nightBurst: natlan && hit.element !== 'Physical' && settings['char.night'] !== false
    };
  }

  function setConditions(team, hit, count, history, lead = team[0]) {
    recordAction(history, hit, count);
    for (const m of team) m.conditions = status(m, lead, team, hit, history);
    const shield = team.some(m => m.conditions.createdShield);
    const nightBurst = team.some(m => m.conditions.nightBurst);
    const present = el => team.some(m => m.element === el);
    const lunar = (el, names) => present('Hydro') && present(el) &&
      team.some(m => m.name === '哥伦比娅' || names.includes(m.name));
    const lunarBloom = history.lunarBloom || lunar('Dendro', ['菈乌玛', '奈芙尔']);
    const lunarCharged = history.lunarCharged || lunar('Electro', ['菲林斯', '伊涅芙']);
    const lunarCrystallize = history.lunarCrystallize || lunar('Geo', ['兹白', '莉奈娅']);
    const overload = history.overload || (present('Electro') && present('Pyro'));
    const electroCharged = history.electroCharged || (present('Electro') && present('Hydro'));
    for (const m of team) {
      Object.assign(m.conditions, { leadLowHp: lead.conditions.lowHp, shield, nightBurst, overload, electroCharged,
        lunarBloom, lunarCharged, lunarCrystallize, lunar: lunarBloom || lunarCharged || lunarCrystallize });
    }
  }

  function combatFor(config, flags = {}) {
    const catalyze = flags.spread || flags.aggravate;
    const bloom = flags.hyperbloom || flags.burgeon;
    return {
      duration: N.clamp(N.num(config.duration, defaultDuration), 0.1, 3600),
      fullBuffs: config.fullBuffs === true,
      resonance: config.resonance,
      geo: config.geo ?? !!(flags.shield || flags.lunarCrystallize),
      cryo: config.cryo === 'simulate' ? false : config.cryo ?? (flags.aura === 'Cryo'),
      dendro1: config.dendro1 ?? !!(flags.burning || flags.bloom || catalyze || bloom),
      dendro2: config.dendro2 ?? !!(catalyze || bloom),
      superconduct: config.superconduct ?? !!flags.superconduct
    };
  }

  // Both equipment modules allow preparation before the selected attack.
  // A cast can be prepared even if the current row is an A, but a heal-only
  // or non-damaging cast cannot supply hits for hit-triggered effects.
  function equipmentConditions(ctx) {
    const { owner, team, hit, isLead, conditions: c = {} } = ctx;
    const { element, settings = {} } = owner;
    const skill = !!c.skill || settings['char.skill'] !== false;
    const burst = !!c.burst || settings['char.burst'] !== false;
    const canHit = (group, kind, known, cast) => !!known || cast && (owner.hits
      ? owner.hits.some(h => h.group === group && h.kind === kind && !N.locked?.(owner, h, team))
      : known !== false);
    const skillHit = canHit('E', 'skill', c.skillHit, skill);
    const burstHit = canHit('Q', 'burst', c.burstHit, burst);
    const has = el => team.some(m => m.element === el) || c.aura === el;
    const elementalHit = (isLead && hit.element !== 'Physical') || skillHit || burstHit || owner.type === 'Catalyst';
    const reacted = !!c.reacted || (isLead && hit.reaction !== 'none') ||
      (elementalHit && team.some(m => compatible(m.element, element)));
    const crystal = has('Geo') && auras.some(has);
    const burning = hit.reaction === 'burning' || c.burning || has('Pyro') && has('Dendro');
    const nightsoul = !!c.nightsoul || (owner.region === 'ASSOC_TYPE_NATLAN' ||
      (owner.name === '旅行者' && element === 'Pyro')) && settings['char.blessing'] !== false && skill;
    const bond = c.bond > 0 || ['阿蕾奇诺', '克洛琳德', '希格雯'].includes(owner.name) ||
      ['11425', '14425', '13512'].includes(owner.weapon?.id);
    const active = (label, initial = true) => ctx.opt('active', label, !!initial);
    const stacks = (label, max, enabled = true) => ctx.opt('stacks', label, enabled ? max : 0, max);
    const timed = (label, max, seconds, enabled = true) => ctx.opt('stacks', ctx.combat?.fullBuffs ? label.replace('平均层数', '层数') : label,
      enabled ? (ctx.average || N.averageBuff)(max, seconds) : 0, max, 0, 0.01);
    return { skill, burst, skillHit, burstHit, has, elementalHit, reacted, crystal,
      burning, nightsoul, bond, active, stacks, timed, canHeal: heals(owner), healing: team.some(heals) };
  }
  Object.assign(N, { defaultDuration, recordAction, setConditions, combatFor, averageBuff, equipmentConditions });
})();
