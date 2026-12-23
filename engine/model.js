(() => {
  'use strict';
  const N = globalThis.Nahida;
  const D = globalThis.NahidaData;
  const { clamp, num, elements, kinds, reactions } = N;
  const types = { Sword: '单手剑', Polearm: '长柄武器', Claymore: '双手剑', Bow: '弓', Catalyst: '法器' };
  const groups = { A: '普通攻击', E: '元素战技', Q: '元素爆发' };
  const statNames = {
    baseHp: '基础生命', baseAtk: '基础攻击', baseDef: '基础防御',
    hp: '生命值', atk: '攻击力', def: '防御力', em: '元素精通', hpPct: '生命值', atkPct: '攻击力', defPct: '防御力',
    cr: '暴击率', cd: '暴击伤害', er: '元素充能效率', heal: '治疗加成',
    dmg: '通用增伤', elemental: '全元素增伤', shred: '全属性减抗', defShred: '降低防御', ignore: '无视防御',
    flat: '基础伤害附加', power: '倍率独立提升', elevation: '擢升', reaction: '反应增伤',
    specialBase: '月星基础提升', specialFlat: '月星伤害附加', transformFlat: '剧变伤害附加',
    transformCr: '剧变暴击率', transformCd: '剧变暴伤', atkRate: '攻击倍率', hpRate: '生命倍率', defRate: '防御倍率', emRate: '精通倍率'
  };
  for (const [el, name] of Object.entries(elements)) {
    statNames[el] = name + '伤加成';
    statNames[el + 'Shred'] = name + '抗降低';
  }
  for (const [key, name] of Object.entries(kinds)) statNames[key] = name + '增伤';
  const absolute = ['baseHp', 'baseAtk', 'baseDef', 'hp', 'atk', 'def', 'em', 'flat', 'specialFlat', 'transformFlat'];
  const subStats = ['cr', 'cd', 'em', 'er', 'atkPct', 'hpPct', 'defPct', 'atk', 'hp', 'def'];
  const artifactStats = ['hp', 'atk', 'def', 'em', 'cr', 'cd', 'heal', 'er', ...Object.keys(elements)];
  const mainStats = {
    hp: 4780, atk: 311, atkPct: 46.6, hpPct: 46.6, defPct: 58.3, em: 187,
    cr: 31.1, cd: 62.2, heal: 35.9, er: 51.8, ...Object.fromEntries(Object.keys(elements).map(x => [x, x === 'Physical' ? 58.3 : 46.6]))
  };
  const mains = [
    ['atkPct', 'hpPct', 'defPct', 'em', 'er'],
    [...Object.keys(elements), 'atkPct', 'hpPct', 'defPct', 'em'],
    ['cr', 'cd', 'atkPct', 'hpPct', 'defPct', 'em', 'heal']
  ];
  const customStats = ['atkPct', 'hpPct', 'defPct', 'atk', 'hp', 'def', 'em', 'er', 'cr', 'cd', 'heal',
    'dmg', 'elemental', 'shred', 'defShred', 'ignore', 'flat', 'power', 'elevation', 'reaction',
    'specialBase', 'specialFlat', 'transformFlat', 'transformCr', 'transformCd'];
  const finalStats = ['atk', 'hp', 'def', 'em', 'er', 'cr', 'cd'];
  const breakpoints = [20, 40, 50, 60, 70, 80];
  const presets = { ...globalThis.NahidaPresets, ...globalThis.NahidaPresetsNew };
  const initialParty = ['10000073', '10000052', '10000089', '10000030'];
  const customHit = {
    id: 'custom', label: '自定义伤害', talent: '手动倍率', group: 'X',
    kind: 'skill', rates: { atk: [100] }, hits: 1
  };
  const int = (v, min, max, fallback) => clamp(Math.floor(num(v, fallback)), min, max);
  const object = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  const copy = data => JSON.parse(JSON.stringify(data));
  const known = (options, key, fallback) => Object.hasOwn(options, key) ? key : fallback;
  function ascension(level, before, max = 6) {
    return Math.min(max, breakpoints.filter(point => level > point || (level === point && !before)).length);
  }
  function characterLevel(value) {
    const n = int(value, 1, 100, 90);
    return n > 90 && n < 95 ? 90 : n > 95 && n < 100 ? 95 : n;
  }
  function maxWeaponLevel(weapon) {
    return weapon.rank < 3 ? 70 : 90;
  }
  function constellationFor(character, value) {
    const max = character.constellations.length;
    return int(value, 0, max, character.rank === 4 ? max : 0);
  }
  function refinementFor(weapon, value) {
    const max = weapon.refinements.length || 1;
    return int(value, 1, max, weapon.rank === 4 ? max : 1);
  }
  function skillFor(char, id) {
    const actions = N.queenActions;
    if (actions && char.id === actions.actors.queen && id?.startsWith?.('queen-c6-')) {
      const hit = actions.sixHits.find(h => h.id === id);
      if (hit) return hit;
    }
    // Nicole's C1 is attributed to the active attacker, with their element and ATK.
    if (id === 'nicole-c1') return {
      id, label: '奥迹造影·合一', talent: '尼可一命', provider: '10000131', requires: 'C1',
      group: 'P', kind: 'other', element: char.element, rates: { atk: [600] }, hits: 1
    };
    if (id === 'custom') return { ...customHit, element: char.element };
    // Keep preview-only rows intact even when their damage is switched off.
    return char.hits.find(x => x.id === id) || D.liyue?.[char.id]?.extra.find(x => x.id === id)
      || char.hits.find(x => x.group === 'E') || char.hits[0];
  }
  function newRow(char, id) {
    const skill = skillFor(char, id);
    return { skill: skill.id, count: 1, castTime: 0, reaction: skill.reaction || 'none', rates: {}, mods: {} };
  }
  function presetFor(id, role) {
    const c = D.characters[id];
    const key = c.name === '旅行者' ? 'traveler' + c.element :
      c.name.startsWith('奇偶') ? 'mannequin' + c.element : Number(id) - 10000000;
    const info = presets[key];
    const [weapon, set, ...mains] = info[role] || info.lead || info.support;
    return { weaponId: String(weapon), sets: (Array.isArray(set) ? set : [set, set]).map(String),
      mains, source: info.source, note: info.note, shared: !info.lead || !info.support };
  }

  function newGear(id, role) {
    const { weaponId, sets, mains } = presetFor(id, role);
    // Starting manual panels are retained when switching to auto or changing
    // roles. Support panels prioritize the stat used by their team bonus.
    const focus = ['em', 'hpPct', 'atkPct', 'defPct'].find(k => mains.filter(x => x === k).length >= 2);
    const sub = role === 'support' && focus
      ? { [focus]: focus === 'em' ? 158.56 : focus === 'defPct' ? 49.6 : 39.68, cr: 16.55, cd: 33.1, er: 38.57 }
      : { cr: 23, cd: 66, atkPct: 15, em: 60, er: 22 };
    return {
      weaponId, weaponLevel: maxWeaponLevel(D.weapons[weaponId]), weaponBefore: false, refinements: {},
      artifacts: true, sets, mains, sub, optimize: { mode: 'auto', budget: 35, locks: ['', '', ''] }
    };
  }
  // One representative hit, without assuming a rotation, reaction or uptime.
  const offFieldSkills = {
    香菱: '10235-3-0-0', 行秋: '10385-0-0-0', 钟离: '10302-0-1-0', 菲谢尔: '10312-0-0-0',
    雷电将军: '10522-1-0-0', 八重神子: '10582-2-0-0', 夜兰: '10610-1-0-0',
    纳西妲: '10732-2-0-0', 芙宁娜: '10892-2-0-0'
  };
  function newBuild(id, gearRole = 'lead') {
    const c = D.characters[id];
    const offField = gearRole === 'support' && offFieldSkills[c.name];
    const single = newRow(c, offField || (gearRole === 'support' && !c.hits.some(h => h.group === 'E')
      ? c.hits.find(h => h.group === 'Q')?.id : undefined));
    if (offField) single.offField = true;
    return {
      level: 90, before: false, cons: constellationFor(c), talents: { A: 10, E: 10, Q: 10 },
      gearRole, ...newGear(id, gearRole),
      overrides: {}, buffs: {}, mainBuffs: {}, options: {}, damageEnabled: true,
      mode: 'single', single, axis: [], savedAxis: []
    };
  }
  function defaultState() {
    const builds = Object.fromEntries(initialParty.map((id, i) => [id, newBuild(id, i ? 'support' : 'lead')]));
    const nahida = builds[initialParty[0]];
    nahida.single = { ...newRow(D.characters[initialParty[0]], '10732-2-0-0'), reaction: 'spread' };
    return { party: [...initialParty], builds, enemy: { level: 100, res: 10, resists: {} },
      combat: { duration: N.defaultDuration, autoDuration: false, fullBuffs: false, resonance: true, cryo: null, geo: null,
        dendro1: null, dendro2: null, superconduct: null, liyue: false, minorAccord: true, majorAccord: true },
      tweaks: {} };
  }
  function identity(id) {
    if (/^1000000[57]-/.test(id)) return 'traveller';
    if (/^1000011[78]-/.test(id)) return 'mannequin';
    return id;
  }
  function selectGear(id, build, role) {
    if (build.gearRole === role) return;
    const gear = build.otherGear || newGear(id, role);
    build.otherGear = Object.fromEntries(Object.keys(gear).filter(k => k !== 'artifactTotals').map(k => [k, build[k]]));
    if (build.artifactTotals) build.otherGear.artifactTotals = build.artifactTotals;
    delete build.artifactTotals;
    Object.assign(build, gear, { gearRole: role });
  }
  function setMember(state, slot, id) {
    if (slot < 0 || slot > 3 || (!slot && !id) || (id && !D.characters[id])) return;
    if (id) {
      const previous = state.party.findIndex(key => identity(key) === identity(id));
      if (previous >= 0 && previous !== slot) {
        if (previous === 0 && !state.party[slot]) return;
        state.party[previous] = state.party[slot];
      }
      state.builds[id] ??= newBuild(id, slot ? 'support' : 'lead');
    }
    state.party[slot] = id;
    state.party.forEach((key, i) => {
      if (!key) return;
      const build = state.builds[key];
      selectGear(key, build, i ? 'support' : 'lead');
      for (const row of [build.single, ...build.axis]) {
        if (row.independent) setIndependent(state, row, true);
      }
    });
  }
  function setWeapon(build, id) {
    if (!D.weapons[id] || D.weapons[build.weaponId]?.type !== D.weapons[id].type) return;
    const wasMax = build.weaponLevel === maxWeaponLevel(D.weapons[build.weaponId]);
    build.weaponId = id;
    const max = maxWeaponLevel(D.weapons[id]);
    build.weaponLevel = wasMax ? max : Math.min(build.weaponLevel, max);
    if (build.weaponLevel === max) build.weaponBefore = false;
  }
  // A role preset can recommend a stat stick or a team's buff weapon.
  // The signature stays the same in both slots.
  const signatureWeapons = {
    神里绫华: 11509, 迪卢克: 12502, 温迪: 15515, 魈: 13505, 可莉: 14413, 钟离: 13504,
    达达利亚: 15507, 甘雨: 15502, 阿贝多: 11415, 胡桃: 13501, 枫原万叶: 11503,
    宵宫: 15509, 优菈: 12503, 雷电将军: 13509, 珊瑚宫心海: 14506, 荒泷一斗: 12510,
    八重神子: 14509, 夜兰: 15508, 埃洛伊: 15415, 申鹤: 13507, 神里绫人: 11510,
    提纳里: 15511, 妮露: 11511, 赛诺: 13511, 纳西妲: 14511, 流浪者: 14512,
    艾尔海森: 11512, 迪希雅: 12511, 白术: 14505, 林尼: 15512, 莱欧斯利: 14513,
    那维莱特: 14514, 芙宁娜: 11513, 娜维娅: 12512, 闲云: 14515, 千织: 11514,
    希格雯: 15513, 阿蕾奇诺: 13512, 克洛琳德: 11515, 艾梅莉埃: 13513, 基尼奇: 12513,
    玛拉妮: 14516, 希诺宁: 11516, 恰斯卡: 15514, 玛薇卡: 12514, 茜特菈莉: 14517,
    梦见月瑞希: 14518, 瓦雷莎: 14519, 爱可菲: 13514, 丝柯克: 11517, 伊涅芙: 13515,
    菈乌玛: 14520, 菲林斯: 13516, 奈芙尔: 14521, 杜林: 11518, 哥伦比娅: 14522,
    兹白: 11519, 法尔伽: 12515, 洛恩: 13517, 莉奈娅: 15516, 尼可: 14523,
    桑多涅: 12516, 米提亚: 14525, 沃雅妮莎: 14524, 萍末: 13518, 薇斯纳: 11522,
    达妮卡: 12517, 安娜丝塔夏: 15517, 奥黛塔: 11520, 旅行者: 11521, 菲谢尔: 15412
  };
  function signatureFor(id) {
    return D.weapons[signatureWeapons[D.characters[id].name]];
  }
  function maxBuild(id, build) {
    const c = D.characters[id], weapon = signatureFor(id) || D.weapons[build.weaponId];
    build.level = 100;
    build.before = false;
    build.cons = c.constellations.length;
    setWeapon(build, weapon.id);
    build.weaponLevel = maxWeaponLevel(weapon);
    build.weaponBefore = false;
    build.refinements[weapon.id] = weapon.refinements.length || 1;
  }
  function selectSkill(row, char, id) {
    const prev = { count: row.count, castTime: row.castTime ?? 0, offField: !!row.offField };
    if (row.hitTime != null) prev.hitTime = row.hitTime;
    if (row.hitOrder != null) prev.hitOrder = row.hitOrder;
    if (row.odetteTransfers != null) prev.odetteTransfers = row.odetteTransfers;
    if (row.localOptions) Object.assign(prev, { independent: !!row.independent, localOptions: row.localOptions });
    for (const key of Object.keys(row)) delete row[key];
    Object.assign(row, newRow(char, id), prev);
  }
  function editableRows(build) {
    return build.mode === 'axis' ? build.axis : [build.single];
  }
  function selectMode(build, mode) {
    if (mode === 'axis' && !build.axis.length) build.axis = [copy(build.single)];
    build.mode = mode;
  }
  function setIndependent(state, row, enabled) {
    row.independent = !!enabled;
    if (!row.independent) return;
    row.localOptions ??= {};
    for (const id of state.party.filter(Boolean)) {
      row.localOptions[id] ??= copy(state.builds[id].options);
    }
  }
  function optionStore(state, row, id) {
    if (!row.independent) return state.builds[id].options;
    return row.localOptions[id] ??= copy(state.builds[id].options);
  }
  function numericMap(source, keys, limit = 1e6) {
    const result = {};
    for (const key of keys) {
      const val = source?.[key];
      if (val !== '' && val != null && Number.isFinite(+val)) result[key] = clamp(+val, -limit, limit);
    }
    return result;
  }
  function restoreOptions(raw) {
    return Object.fromEntries(Object.entries(object(raw)).filter(([key, v]) =>
      /^[\w-]+\.[\w-]+$/.test(key) && ['boolean', 'number', 'string'].includes(typeof v)));
  }
  function restoreRow(char, raw) {
    const x = object(raw);
    const row = newRow(char, x.skill);
    row.count = int(x.count, 0, 999, 1);
    row.castTime = clamp(num(x.castTime), 0, 3600);
    for (const key of ['hitTime', 'hitInterval', 'repeatInterval']) {
      if (Number.isFinite(x[key])) row[key] = clamp(x[key], 0, 3600);
    }
    if (Array.isArray(x.hitOffsets) && x.hitOffsets.every(Number.isFinite))
      row.hitOffsets = x.hitOffsets.map(v => clamp(v, 0, 3600));
    if (Number.isFinite(x.hitOrder)) row.hitOrder = int(x.hitOrder, -99, 99, 0);
    if ([0, 1, 2, 4].includes(x.gauge)) row.gauge = x.gauge;
    if (Object.hasOwn(N.icdNames, x.icd)) row.icd = x.icd;
    if (typeof x.icdGroup === 'string' && /^[\w-]{1,32}$/.test(x.icdGroup)) row.icdGroup = x.icdGroup;
    row.reaction = known(reactions, x.reaction, row.reaction);
    row.rates = numericMap(x.rates, ['atk', 'hp', 'def', 'em', 'flat']);
    row.mods = numericMap(x.mods, Object.keys(statNames));
    if (x.element) row.element = known(elements, x.element, char.element);
    if (x.kind && Object.hasOwn(kinds, x.kind)) row.kind = x.kind;
    if (x.swirl) row.swirl = known(elements, x.swirl, 'Pyro');
    if (x.hits != null) row.hits = int(x.hits, 1, 999, 1);
    if (x.procs != null) row.procs = int(x.procs, 0, 999, 1);
    if (x.stacks != null) row.stacks = int(x.stacks, 0, 12, 0);
    if (x.odetteTransfers != null) row.odetteTransfers = int(x.odetteTransfers, -1, 4, -1);
    if (typeof x.stellarField === 'boolean') row.stellarField = x.stellarField;
    if (x.moonSource === '' || D.characters[x.moonSource]?.id) row.moonSource = String(x.moonSource);
    if (x.name) row.name = String(x.name).slice(0, 60);
    row.offField = !!x.offField;
    row.onlyReaction = !!x.onlyReaction;
    if (x.localOptions || x.independent) {
      row.independent = !!x.independent;
      row.localOptions = Object.fromEntries(Object.entries(object(x.localOptions))
        .filter(([id]) => Object.hasOwn(D.characters, id))
        .map(([id, opts]) => [id, restoreOptions(opts)]));
    }
    return row;
  }
  function restoreGear(id, x, role) {
    const c = D.characters[id], b = newGear(id, role);
    if (D.weapons[x.weaponId]?.type === c.type) b.weaponId = String(x.weaponId);
    const max = maxWeaponLevel(D.weapons[b.weaponId]);
    b.weaponLevel = int(x.weaponLevel, 1, max, max);
    b.weaponBefore = !!x.weaponBefore;
    b.refinements = numericMap(x.refinements, Object.keys(D.weapons), 5);
    b.artifacts = x.artifacts !== false;
    b.sets = [0, 1].map(i => known(D.artifacts, x.sets?.[i], ''));
    b.mains = mains.map((keys, i) => keys.includes(x.mains?.[i]) ? x.mains[i] : b.mains[i]);
    b.sub = numericMap(x.sub, subStats);
    if (x.artifactTotals) b.artifactTotals = numericMap(x.artifactTotals, artifactStats);
    // Teams saved before automatic distribution used the recorded totals.
    b.optimize = {
      mode: x.optimize?.mode === 'auto' ? 'auto' : 'manual',
      budget: int(x.optimize?.budget, 0, 45, 35),
      ...(x.optimize?.queenEnergy === false && { queenEnergy: false }),
      locks: mains.map((keys, i) => keys.includes(x.optimize?.locks?.[i]) ? x.optimize.locks[i] : '')
    };
    return b;
  }
  function restoreBuild(id, raw, slot) {
    const x = object(raw), c = D.characters[id];
    const role = slot >= 0 ? (slot ? 'support' : 'lead') : x.gearRole === 'support' ? 'support' : 'lead';
    const b = newBuild(id, role);
    b.level = characterLevel(x.level);
    b.before = !!x.before;
    b.cons = constellationFor(c, x.cons);
    for (const g of Object.keys(groups)) b.talents[g] = int(x.talents?.[g], 1, 10, 10);
    Object.assign(b, restoreGear(id, x, role));
    if (x.otherGear?.weaponId) b.otherGear = restoreGear(id, x.otherGear, role === 'lead' ? 'support' : 'lead');
    b.overrides = numericMap(x.overrides, finalStats);
    // Older support builds offered only a manual bonus for the main DPS.
    const forMain = role === 'support' && !Object.hasOwn(x, 'mainBuffs');
    b.buffs = numericMap(forMain ? null : x.buffs, Object.keys(statNames));
    b.mainBuffs = numericMap(forMain ? x.buffs : x.mainBuffs, Object.keys(statNames));
    b.options = restoreOptions(x.options);
    b.damageEnabled = x.damageEnabled !== false;
    if (x.single?.skill) b.single = restoreRow(c, x.single);
    for (const key of ['axis', 'savedAxis']) {
      if (Array.isArray(x[key])) b[key] = x[key].map(r => restoreRow(c, r));
      N.upgradeAnastasyaAxis?.(id, b[key]);
    }
    selectMode(b, x.mode === 'axis' ? 'axis' : 'single');
    return b;
  }
  function restore(raw) {
    const x = object(raw);
    if (!Array.isArray(x.party) || !D.characters[x.party[0]]?.id || !x.builds?.[x.party[0]]) throw Error('没有有效主 C');
    const state = defaultState();
    state.party = ['', '', '', ''];
    state.builds = {};
    for (const [key, b] of Object.entries(object(x.builds))) {
      if (Object.hasOwn(D.characters, key)) state.builds[key] = restoreBuild(key, b, x.party.indexOf(key));
    }
    x.party.slice(0, 4).forEach((id, i) => { if (D.characters[id]?.id) setMember(state, i, String(id)); });
    state.enemy.level = int(x.enemy?.level, 1, 300, 100);
    state.enemy.res = clamp(num(x.enemy?.res, 10), -500, 500);
    state.enemy.resists = numericMap(x.enemy?.resists, Object.keys(elements), 500);
    for (const key of Object.keys(state.combat)) {
      if (typeof x.combat?.[key] === 'boolean') state.combat[key] = x.combat[key];
    }
    state.combat.duration = clamp(num(x.combat?.duration, N.defaultDuration), 0.1, 3600);
    const combat = x.combat || {};
    if (combat.cryo === 'simulate') state.combat.cryo = 'simulate';
    if (Number.isFinite(combat.auraStart)) state.combat.auraStart = clamp(combat.auraStart, 0, 3600);
    if (['Cryo', 'Electro', 'empty', 'carry'].includes(combat.auraInitial)) state.combat.auraInitial = combat.auraInitial;
    const seed = combat.auraSeed;
    if (seed && ['', 'Cryo', 'Electro'].includes(seed.element) && Array.isArray(seed.clocks)) {
      state.combat.auraSeed = {
        element: seed.element, amount: clamp(num(seed.amount), 0, 3.2), rate: clamp(num(seed.rate), .01, 1),
        clocks: seed.clocks.filter(entry => Array.isArray(entry) && typeof entry[0] === 'string' &&
          Number.isFinite(entry[1]) && Number.isFinite(entry[2])).map(([k, t, n]) => [k, t, n])
      };
    }
    state.tweaks = numericMap(x.tweaks, Object.keys(statNames));
    const rotation = N.queenActions.restoreRotation(x.rotation);
    if (rotation) state.rotation = rotation;
    return state;
  }
  function snapshot(state) {
    // A named team stores that team's builds only. Loading it preserves other characters.
    return copy({ ...state, builds: Object.fromEntries(state.party.filter(Boolean).map(id => [id, state.builds[id]])) });
  }

  Object.assign(N, {
    types, groups, statNames, absolute, subStats, artifactStats, mainStats, mains, customStats, finalStats, breakpoints,
    int, copy, ascension, characterLevel, maxWeaponLevel, constellationFor, refinementFor,
    skillFor, newRow, newBuild, defaultState, identity, presetFor, signatureFor, maxBuild,
    setMember, setWeapon, selectSkill, editableRows, selectMode, setIndependent, optionStore, restore, snapshot
  });
})();
