// Effects are evaluated against a single snapshot of the party at each stage.
(() => {
  'use strict';
  const N = globalThis.Nahida;
  const D = globalThis.NahidaData;
  const { num, int, clamp, ascension } = N;
  const curve = (key, level) => D.curves[key][level];
  const emptyPanel = Object.fromEntries(Object.keys(N.statNames).map(k => [k, 0]));

  function gearStats(build) {
    const weapon = D.weapons[build.weaponId];
    const level = int(build.weaponLevel, 1, N.maxWeaponLevel(weapon), N.maxWeaponLevel(weapon));
    const asc = ascension(level, build.weaponBefore, weapon.ascension.length - 1);
    const stats = { baseAtk: weapon.base * curve(weapon.curve, level) + weapon.ascension[asc] };
    for (const [stat, value] of Object.entries(weapon.sub.base || {})) stats[stat] = value * curve(weapon.sub.curve, level);
    return { stats, asc, level, weapon };
  }

  function mainStats(build) {
    const stats = { hp: N.mainStats.hp, atk: N.mainStats.atk };
    for (const key of build.mains) stats[key] = (stats[key] || 0) + N.mainStats[key];
    return stats;
  }

  // Existing builds retain their original scaling until the user edits the totals.
  function artifactTotals(m) {
    if (m.config.artifactTotals) return m.config.artifactTotals;
    const main = mainStats(m.config), sub = m.config.sub;
    const sum = key => (main[key] || 0) + (sub[key] || 0);
    const totals = Object.fromEntries(N.artifactStats.map(key => [key, sum(key)]));
    for (const [key, base] of [['hp', 'baseHp'], ['atk', 'baseAtk'], ['def', 'baseDef']]) {
      totals[key] += m.panel[base] * sum(key + 'Pct') / 100;
    }
    return totals;
  }

  function settingsFor(state, id, row) {
    return (row?.independent && row.localOptions?.[id]) || state.builds[id].options;
  }
  function cryoHydro(team) {
    const elements = new Set(team.map(m => m.element));
    return elements.size === 2 && elements.has('Cryo') && elements.has('Hydro');
  }
  function member(state, id, slot, row) {
    const c = D.characters[id], config = state.builds[id];
    const settings = settingsFor(state, id, row);
    const preview = state.combat.liyue && D.liyue?.[id];
    const upgradeLabel = preview ? '已解锁' + preview.passives.at(-1)[0] + ' · ' + preview.side :
      c.hexerei ? '已完成魔女的课业' :
      c.name === '旅行者' || c.constellations.some(a => a[2]) ? '已解锁' + c.passives.at(-1)[0] : '';
    const unlocked = !!upgradeLabel && settings['char.unlocked'] !== false;
    const level = N.characterLevel(config.level);
    const asc = ascension(level, config.before);
    const a1 = asc >= 1 && settings['char.a1'] !== false;
    const a4 = asc >= 4 && settings['char.a4'] !== false;
    const cons = N.constellationFor(c, config.cons);
    const gear = gearStats(config);
    const weapon = gear.weapon;
    const refine = N.refinementFor(weapon, config.refinements[weapon.id]);
    const boosts = { A: 0, E: 0, Q: 0 };
    for (const [rank, key] of Object.entries(c.boosts)) if (cons >= rank) boosts[key] += 3;
    const teaches = id => state.party.includes(id) && settingsFor(state, id, row)['char.teach'] !== false;
    if (teaches('10000033')) boosts.A++;
    if (teaches('10000114') && cryoHydro(state.party.filter(Boolean).map(id => D.characters[id]))) boosts.E++;
    if (c.name === '洛恩' && settings['char.momentum'] !== false) boosts.E++;
    const talents = {};
    const talentMax = [1, 1, 2, 4, 6, 8, 10][asc];
    for (const key of Object.keys(boosts)) talents[key] = Math.min(15, Math.min(talentMax, config.talents[key]) + boosts[key]);
    const sets = new Map();
    if (config.artifacts) {
      for (const key of config.sets) if (D.artifacts[key]) sets.set(key, (sets.get(key) || 0) + 2);
    }
    return {
      ...c, unlocked, upgradeLabel, a1, a4, hexerei: c.hexerei && unlocked,
      ...(preview && { passives: preview.passives, constellations: preview.constellations,
        hits: c.hits.concat(preview.extra), previewSkills: preview.skills }),
      qixuan: preview && unlocked ? preview.side : '',
      accordEnabled: state.combat.minorAccord !== false,
      config, settings, slot, level, asc, cons, weapon, gear, refine, sets, boosts, talents, talentMax,
      refinement: weapon.refinements[refine - 1], onField: false, panel: {},
      sources: [], applied: [], effects: {}, options: {}, notes: {}
    };
  }

  function record(subject, source, label, stats, unique = '') {
    const filtered = {};
    for (const [key, value] of Object.entries(stats)) {
      if (!Number.isFinite(value) || !Object.hasOwn(N.statNames, key)) {
        throw Error(`${source}·${label} 的 ${key} 数值无效`);
      }
      if (value) filtered[key] = value;
    }
    if (Object.keys(filtered).length) subject.sources.push({ source, label, stats: filtered, unique });
  }

  function updatePanel(m) {
    const p = { ...emptyPanel };
    const highest = new Map();
    for (const row of m.sources) {
      if (!row.unique) continue;
      for (const [key, value] of Object.entries(row.stats)) {
        const name = row.unique + '/' + key;
        if (!highest.has(name) || value > highest.get(name).stats[key]) highest.set(name, row);
      }
    }
    m.applied = [];
    for (const row of m.sources) {
      const active = {};
      for (const [key, value] of Object.entries(row.stats)) {
        if (row.unique && highest.get(row.unique + '/' + key) !== row) continue;
        if (key === 'power') p.power = (100 + p.power) * (1 + value / 100) - 100;
        else p[key] += value;
        active[key] = value;
      }
      if (Object.keys(active).length) m.applied.push({ source: row.source, label: row.label, stats: active });
    }
    for (const [key, base] of [['atk', 'baseAtk'], ['def', 'baseDef'], ['hp', 'baseHp']]) {
      p[key] = Math.max(0, p[base] * (1 + p[key + 'Pct'] / 100) + p[key]);
    }
    // A locked combat stat replaces this stat only, including for conversions.
    for (const key of N.finalStats) {
      if (m.config.overrides[key] != null) p[key] = num(m.config.overrides[key]);
    }
    p.em = Math.max(0, p.em);
    m.panel = p;
  }

  function foundation(m) {
    const c = D.characters[m.id];
    record(m, m.display, '角色基础', {
      baseAtk: c.base.atk * curve(c.curve.atk, m.level),
      baseDef: c.base.def * curve(c.curve.def, m.level),
      baseHp: c.base.hp * curve(c.curve.hp, m.level), ...c.innate
    });
    record(m, m.display, '角色突破', c.ascension[m.asc]);
    record(m, m.weapon.name, '武器面板', m.gear.stats);
    if (m.config.artifacts) {
      const gear = m.artifactPlan || m.config;
      if (gear.artifactTotals) {
        record(m, '圣遗物', '主副词条合计', gear.artifactTotals);
        return;
      }
      record(m, '圣遗物', '主词条', mainStats(gear));
      record(m, '圣遗物', '副词条', gear.sub);
    }
  }

  function resonance(team, combat, field, stacks, lead) {
    const list = [];
    const elements = team.map(m => m.element);
    if (team.length === 4 && combat.resonance) {
      for (const el of new Set(elements)) {
        if (elements.filter(x => x === el).length < 2) continue;
        const effects = {
          Pyro: ['热诚之火', { atkPct: 25 }], Hydro: ['愈疗之水', { hpPct: 25 }],
          Dendro: ['蔓生之草', { em: 50 + (combat.dendro1 ? 30 : 0) + (combat.dendro2 ? 20 : 0) }],
          Geo: ['坚定之岩', combat.geo ? { dmg: 15, GeoShred: 20 } : {}],
          Cryo: ['粉碎之冰', combat.cryo ? { cr: 15 } : {}],
          Anemo: ['迅捷之风', {}], Electro: ['强能之雷', {}]
        };
        const [name, stats] = effects[el];
        list.push({ el, name, stats });
        for (const target of team) record(target, '元素共鸣', name, stats);
      }
      if (new Set(elements).size === 4) list.push({ el: '', name: '交织之护', stats: {} });
    }
    if (field) {
      const bonus = stacks > 0 ? 28 + stacks : 20;
      record(lead, '极星辉域', stacks + ' 层', { Cryo: bonus, Electro: bonus, PhysicalShred: 40 });
    } else if (combat.superconduct) record(lead, '目标状态', '超导减抗', { PhysicalShred: 40 });
    return list;
  }

  function moonBonus(m) {
    const { element: el, panel: p } = m;
    const value = el === 'Hydro' ? p.hp * 0.0006 : el === 'Geo' ? p.def * 0.01
      : ['Dendro', 'Anemo'].includes(el) ? p.em * 0.0225 : p.atk * 0.009;
    return clamp(value, 0, 36);
  }

  const hasHexerei = team => team.filter(m => m.hexerei).length >= 2;

  function accordFor(team, major = true) {
    const yang = team.filter(m => m.accordEnabled && m.qixuan?.includes('显阳'));
    const yin = team.filter(m => m.accordEnabled && m.qixuan?.includes('洞阴'));
    // A dual character has both traits. The second cast requires another actor.
    const minor = yang.length > 0 && yin.length > 0;
    return { minor, major: major && yang.some(a => yin.some(b => b !== a)) };
  }

  function parameters(owner, group, index) {
    if (owner.qixuan && group === 'Q' && D.liyue[owner.id].burst)
      return D.liyue[owner.id].burst[owner.talents.Q - 1][index - 1] || 0;
    return D.characters[owner.id].talents[group].params[owner.talents[group] - 1][index - 1] || 0;
  }

  function effectTargets(team, owner, target = 'self', lead = team[0]) {
    return target === 'team' ? team : target === 'others' ? team.filter(x => x !== owner)
      : [target === 'self' ? owner : target === 'lead' ? lead : target];
  }

  function source(ctx, owner, key, title, apply, extras = {}, trace) {
    const { lead, team, phase } = ctx;
    const settings = owner.settings;
    const opt = (id, label, initial, max = 1, min = 0, step = 1) => {
      const path = key + '.' + id;
      const raw = settings[path];
      const type = typeof initial === 'boolean' ? 'checkbox' : 'number';
      let value = type === 'checkbox' ? (typeof raw === 'boolean' ? raw : initial) : clamp(num(raw, initial), min, max);
      if (type === 'number' && step === 1) value = Math.round(value);
      owner.options[path] = { key, path, title, type, label, max, min, step, initial, value };
      return value;
    };
    const pick = (id, label, initial, choices) => {
      const path = key + '.' + id;
      const raw = settings[path];
      const value = String(Object.hasOwn(choices, raw) ? raw : initial);
      owner.options[path] = { key, path, title, type: 'select', label, choices, initial, value };
      return value;
    };
    const note = text => {
      owner.notes[key] ??= [];
      if (!owner.notes[key].includes(text)) owner.notes[key].push(text);
    };
    const add = (label, stats, options = {}) => {
      if ((options.phase || 'base') !== phase) return;
      const targets = effectTargets(team, owner, options.target, lead);
      const provider = owner.display + (key === 'char' ? '' : ' · ' + title);
      for (const m of targets) record(m, provider, label, stats, options.unique);
    };
    if (key === 'char') {
      if (owner.asc >= 1) opt('a1', '突破 1 · ' + owner.passives[0][0], true);
      if (owner.asc >= 4) opt('a4', '突破 4 · ' + owner.passives[1][0], true);
      if (owner.upgradeLabel) opt('unlocked', owner.upgradeLabel, true);
      if (owner.name === '达达利亚') opt('teach', '诸武精通 · 全队普攻等级 +1', true);
      if (owner.name === '丝柯克' && cryoHydro(team)) opt('teach', '诸武相授 · 全队战技等级 +1', true);
      if (owner.name === '洛恩') opt('momentum', '乘兴状态 · 战技等级 +1', true);
    }
    const args = {
      ...ctx, owner, conditions: owner.conditions, isLead: owner === lead, weapon: owner.weapon, refinement: owner.refinement,
      unlocked: owner.unlocked, hexerei: ctx.hexerei && (key !== 'char' || owner.hexerei),
      add, opt, pick, note, param: (group, index) => parameters(owner, group, index), ...extras
    };
    const modeled = apply(args);
    if (trace && phase === 'convert') trace.rules.push({ apply, args, key });
    owner.effects[key] = { title, modeled: !!modeled };
  }

  function panelFor(state, team, hit, trace, lead = team[0]) {
    lead.onField = !hit.offField;
    for (const m of team) {
      foundation(m);
      record(m, m.display, '自定义增益', m.config.buffs);
      if (m.slot) record(team[0], m.display, '自定义辅助增益', m.config.mainBuffs);
    }
    const canStellar = hit.canStellar;
    const field = canStellar && hit.stellarField && N.reactions[hit.reaction].type !== 'special';
    const combat = N.combatFor(state.combat, lead.conditions);
    const resonances = resonance(team, combat, field, hit.stacks, lead);
    record(lead, '战斗条件', '全局调节', state.tweaks);
    record(lead, '本次技能', '单招调节', hit.mods || {});
    for (const m of team) updatePanel(m);
    const ctx = {
      team, lead, hit, resonances, canStellar, combat,
      // Change only the automatic value. Eligibility and explicit overrides
      // still apply, and switching back never rewrites saved axis settings.
      average(max, secondsToFull, start = 0) {
        if (combat.fullBuffs) return max;
        // Only these hits need a separate damage calculation for each
        // duration when the rotation planner compares the same equipment.
        ctx.usesDuration = true;
        return N.averageBuff(max, secondsToFull, start, combat.duration);
      },
      moonsign: Math.min(2, team.filter(m => m.moonsign).length),
      hexerei: hasHexerei(team), liyue: !!state.combat.liyue,
      accord: accordFor(team, state.combat.majorAccord !== false)
    };
    for (const phase of ['base', 'convert', 'final']) {
      ctx.phase = phase;
      if (phase === 'final' && ctx.moonsign === 2 && hit.reaction.startsWith('lunar')) {
        const provider = team.find(m => m.id === hit.moonSource && !m.moonsign);
        if (trace) trace.moon = provider;
        if (provider) record(lead, provider.display, '满辉 · 月曜反应增伤', { reaction: moonBonus(provider) });
      }
      for (const m of team) {
        source(ctx, m, 'char', '角色天赋与命座', N.characterEffects, {}, trace);
        source(ctx, m, 'w' + m.weapon.id, m.weapon.name, N.weaponEffects, {}, trace);
        for (const [id, pieces] of m.sets) {
          const set = D.artifacts[id];
          source(ctx, m, 'set' + id, set.name, N.artifactEffects, { set, pieces }, trace);
        }
      }
      for (const m of team) updatePanel(m);
      if (trace && phase === 'base') trace.sources = team.map(m => m.sources.slice());
    }
    return ctx;
  }

  Object.assign(N, { gearStats, getMainStats: mainStats, artifactTotals, member, parameters, panelFor, moonBonus, hasHexerei, accordFor, effectTargets });
})();
