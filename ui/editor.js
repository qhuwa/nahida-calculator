(() => {
  'use strict';
  const U = globalThis.NahidaUI, N = globalThis.Nahida, D = globalThis.NahidaData;
  const { ic, esc, fmt, pct, unit, avatar, elIcon, icon, btn, mini, field, input, number, option, select,
    choice, toggle, section, seg, getMember, role, statsInput, effectInput, version, weaponName } = U;

  function shell(label, body, foot = '', back = false) {
    return `<div class="dialog-bar">${back ? mini('back', 'left', '返回角色配置') : ''}
      <h2 id="dialog-title">${label}</h2>${mini('close', 'close', '关闭')}</div>
      <div class="dialog-body">${body}</div>${foot ? `<div class="dialog-foot">${foot}</div>` : ''}`;
  }
  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\s·・•‧「」]/g, '');
  const setEffectsFor = set => U.state.combat.liyue && set.liyueEffects ? set.liyueEffects : set.effects;
  const aliases = {
    纳西妲: '草神 小草神 草王', 钟离: '岩神 帝君 老爷子 岩王爷', 芙宁娜: '水神 芙芙',
    雷电将军: '雷神 影 奶香一刀', 巴巴托斯: '风神', 温迪: '风神 巴巴托斯',
    枫原万叶: '叶天帝', 那维莱特: '那维 龙王 水龙 水龙王', 胡桃: '胡堂主',
    玛薇卡: '火神', 班尼特: '班神 点赞哥', 达达利亚: '公子', 哥伦比娅: '少女',
    阿蕾奇诺: '仆人', 流浪者: '散兵', 迪卢克: '卢姥爷', 菲谢尔: '皇女', 夜兰: '夜天后',
    荒泷一斗: '一斗', 八重神子: '狐狸', 甘雨: '椰羊', 神里绫华: '神里大小姐',
    闲云: '留云 借风', 申鹤: '小姨', 桑多涅: '木偶',
    珊瑚宫心海: '心海', 旅行者: '主角'
  };
  function pickerList() {
    const key = normalize(U.search || '');
    const character = U.dialog === 'choose';
    const weapon = U.dialog === 'weapon';
    const m = getMember(U.slot);
    let entries = Object.values(character ? D.characters : weapon ? D.weapons : D.artifacts);
    if (weapon) entries = entries.filter(w => w.type === m.type);
    const current = character ? m?.id : weapon ? m.weapon.id : m.config.sets[U.setIndex];
    entries = entries.filter(item => {
      if (character && U.filter && item.element !== U.filter) return false;
      if (weapon && U.filter && String(item.rank) !== U.filter) return false;
      const extras = character ? [item.display, N.types[item.type], N.elements[item.element], aliases[item.name],
        item.name === '旅行者' ? N.elements[item.element] + '主' : ''] : weapon ? [N.types[item.type], ...Object.keys(item.sub.base || {}).map(k => N.statNames[k])] : setEffectsFor(item);
      const target = normalize([item.id, item.name, item.en, ...extras].filter(Boolean).join(' '));
      return target.includes(key);
    });
    entries.sort((a, b) => {
      if (key) {
        const byMatch = Number(normalize(b.name) === key) - Number(normalize(a.name) === key);
        if (byMatch) return byMatch;
      }
      return Number(b.id === current) - Number(a.id === current) ||
        Number(a.id.includes('-')) - Number(b.id.includes('-')) ||
        Number(!!a.preview) - Number(!!b.preview) || (b.rank || 0) - (a.rank || 0) ||
        parseInt(b.id, 10) - parseInt(a.id, 10);
    });
    const empty = !key && ((character && U.slot) || U.dialog === 'set');
    const html = entries.map(item => {
      const occupied = character ? U.state.party.findIndex(id => N.identity(id) === N.identity(item.id)) : -1;
      const active = current === item.id;
      const label = character ? item.display : weapon ? weaponName(item) : item.name;
      const tag = active ? ic('check', 14) : occupied >= 0 && occupied !== U.slot ? role(occupied) : '';
      const sub = character ? N.types[item.type] : weapon ? (N.statNames[Object.keys(item.sub.base || {})[0]] || '基础攻击力') : '两件 / 四件';
      const disabled = occupied === 0 && !m;
      return `<button type="button" class="pick-card ${active ? 'picked' : ''}" data-action="pick:${item.id}"
        ${disabled ? 'disabled' : ''} data-el="${item.element || ''}" aria-label="${esc(label)}${active ? ' · 当前' : ''}" aria-pressed="${active}">
        <span class="pick-image star${item.rank || 5}">${character ? avatar(item) + elIcon(item.element) : icon('items', item.icon)}
        ${tag ? `<span class="picked-mark">${tag}</span>` : ''}${version(item)}</span>
        <b>${esc(label)}</b><small>${item.rank ? item.rank + '★ · ' : ''}${sub}</small>
      </button>`;
    }).join('');
    return (empty ? btn('pick:', character ? '移出队伍' : '不装备套装', 'minus', 'pick-card remove-pick') : '') +
      (html || '<p class="no-match">没有匹配项，试试其他名称或筛选条件。</p>');
  }

  function picker() {
    const m = getMember(U.slot), char = U.dialog === 'choose', weapon = U.dialog === 'weapon';
    const label = char ? '选择' + role(U.slot) : weapon ? `${m.display} · 选择${N.types[m.type]}` : '选择圣遗物套装';
    const filters = char ? { '': '全部', ...Object.fromEntries(Object.entries(N.elements).filter(([k]) => k !== 'Physical')
      .map(([k, v]) => [k, elIcon(k) + v])) } : { '': '全部', 5: '五星', 4: '四星', 3: '三星', 2: '二星', 1: '一星' };
    const sort = Object.keys(filters).sort((a, b) => a === '' ? -1 : b === '' ? 1 : weapon ? b - a : 0);
    const toolbar = U.dialog === 'set' ? '' : `<div class="filter-buttons">${sort.map(key =>
      btn('filter:' + key, filters[key], '', key === U.filter ? 'active' : '', `data-el="${key}" aria-pressed="${U.filter === key}"`)).join('')}</div>`;
    return shell(label, `<div class="picker-head"><label class="search">${ic('search', 18)}
      <input type="search" autocomplete="off" id="search" aria-label="搜索" value="${esc(U.search)}" placeholder="${char ? '搜索角色、元素、武器类型或英文名' : weapon ? '搜索武器名称或副属性' : '搜索套装名称或效果'}"></label>
      ${toolbar}
      ${char ? '<small>选择已在队的角色可交换位置，换人后保留各自配装。</small>' : ''}</div>
      <div id="picker-list" class="picker-list">${pickerList()}</div>`, '', U.fromEditor);
  }

  function levelFields(m, weapon = false) {
    const b = m.config, pre = `build:${m.slot}:`;
    const level = weapon ? m.gear.level : m.level;
    const max = weapon ? N.maxWeaponLevel(m.weapon) : 100;
    const before = weapon ? b.weaponBefore : b.before;
    const asc = weapon ? m.gear.asc : m.asc;
    const prefix = weapon ? '武器' : '角色';
    const options = [];
    for (let i = 1; i <= Math.min(90, max); i++) options.push(i);
    if (!weapon) options.push(95, 100);
    return choice(pre + (weapon ? 'weaponLevel' : 'level'), prefix + '等级', level,
      options.reverse().map(i => option(i, level, 'Lv. ' + i)).join('')) +
      (N.breakpoints.includes(level) && level < max
        ? choice(pre + (weapon ? 'weaponBefore' : 'before'), '突破状态', before,
          { false: '已突破', true: '未突破' }) : `<div class="field"><span class="field-title">${prefix}突破</span><b class="readout">${asc} 阶</b></div>`);
  }
  function recommendation(m) {
    const preset = N.presetFor(m.id, m.slot ? 'support' : 'lead');
    const active = m.config.weaponId === preset.weaponId && m.config.artifacts &&
      preset.sets.every((key, i) => key === m.config.sets[i]);
    const sets = [...new Set(preset.sets)].map(id => D.artifacts[id].name).join(' + ');
    const label = preset.shared ? '通用推荐' : m.slot ? '辅助推荐' : '主 C 推荐';
    const link = preset.source ? `<a href="${esc(preset.source)}" target="_blank" rel="noopener noreferrer">攻略参考${ic('right', 12)}</a>`
      : '<span>按机制推定</span>';
    return `<div class="recommendation"><div class="sub-title"><b>${label}</b>${link}
        ${active ? '<span class="preset-current">正在使用</span>' : btn('applyPreset:' + m.slot, '套用武器和套装', 'reset')}</div>
      <strong>${esc(weaponName(D.weapons[preset.weaponId]))} · ${esc(sets)}</strong>
      <p>${esc(preset.note)}</p></div>`;
  }
  function gear(m) {
    const b = m.config, w = m.weapon, pre = `build:${m.slot}:`;
    const cons = m.constellations.map(([name], i) => option(i + 1, m.cons, (i + 1) + ' 命 · ' + name)).join('');
    const talents = Object.entries(N.groups).map(([key, label]) => {
      const value = Math.min(b.talents[key], m.talentMax);
      const levels = Array.from({ length: m.talentMax }, (_, i) =>
        option(i + 1, value, 'Lv.' + (i + 1) + (m.boosts[key] ? ' + ' + m.boosts[key] : ''))).join('');
      return choice(pre + 'talents:' + key, label, value, levels);
    }).join('');
    const secondary = Object.entries(m.gear.stats).filter(([key]) => key !== 'baseAtk')
      .map(([k, v]) => N.statNames[k] + ' +' + fmt(v, 2) + unit(k)).join(' ');
    const passive = m.refinement ? `<div class="description"><b>${esc(m.refinement.name)}</b><p>${esc(m.refinement.desc)}</p></div>` : '';
    const refine = w.refinements.length > 1 ? choice(pre + 'refinements:' + w.id, '精炼等级', m.refine,
      w.refinements.map((x, i) => option(i + 1, m.refine, '精炼 ' + (i + 1) + ' 阶')).join('')) : '';
    const conditions = Object.values(m.options).filter(o => o.key === 'w' + w.id).map(o => effectInput(m, o)).join('');
    const signature = N.signatureFor(m.id);
    const target = signature || w;
    const maxLabel = ['100 级', m.constellations.length ? '满命' : '',
      (signature ? esc(weaponName(target)) : '保留当前武器') + (target.refinements.length > 1 ? '满精' : '')].filter(Boolean).join(' · ');
    return `<div class="sub-title"><span class="help">${maxLabel}</span>
        ${btn('maxBuild:' + m.slot, '一键满配', 'crown', 'outline-btn')}</div>
      <div class="fields three">${levelFields(m)}
        ${choice(pre + 'cons', '命之座', m.cons, option(0, m.cons, '0 命') + cons)}</div>
      <div class="fields three spaced">${talents}</div>
      <p class="help">天赋按突破阶段限制，额外等级已计入命座与队伍天赋。</p>
      <div class="effects-list">${['char.a1', 'char.a4', 'char.unlocked'].filter(k => m.options[k]).map(k => effectInput(m, m.options[k])).join('')}</div>
      ${recommendation(m)}
      <div class="sub-title separated"><h3>${ic('sword')}武器</h3>${btn('weapon:' + m.slot, '更换武器', 'swap')}</div>
      <button class="gear-line" data-action="weapon:${m.slot}" type="button">
        ${icon('items', w.icon)}<span><b>${esc(weaponName(w))} ${version(w)}</b>
        <small>基础攻击力 ${fmt(m.gear.stats.baseAtk, 1)}　${secondary}</small></span>${ic('right')}</button>
      <div class="fields three spaced">${levelFields(m, true)}${refine}</div>
      ${passive}${conditions ? `<div class="effects-list">${conditions}</div>` : ''}
      ${m.notes['w' + w.id]?.map(t => `<p class="help">${esc(t)}</p>`).join('') || ''}
      ${section('descriptions' + m.id, '固有天赋与命座说明', `<p class="help">以下为资料文本，实际计入的数值可在「增益」和「伤害乘区」中核对。</p>
        ${m.qixuan ? m.previewSkills.map(([name, desc]) =>
          `<div class="description"><b>${esc(name)} · 启玄</b><p>${esc(desc)}</p></div>`).join('') : ''}
        ${[...m.passives, ...m.constellations].map(([name, desc, upgraded], i) =>
          `<div class="description"><b>${i >= m.passives.length ? (i - m.passives.length + 1) + ' 命 · ' : ''}${esc(name)}</b>
            <p>${esc(upgraded && m.unlocked ? upgraded : desc)}</p></div>`).join('')}`)}`;
  }

  const mainNames = ['时之沙', '空之杯', '理之冠'];
  const mainValue = key => U.mainLabel(key) + ' ' + N.mainStats[key] + unit(key);
  function distribution(m, plan) {
    const settings = m.config.optimize;
    const selector = N.mains.map((keys, i) => {
      const lock = settings.locks[i];
      return choice('build:0:optimize:locks:' + i, mainNames[i], lock, option('', lock, '自动 · ' + U.mainLabel(plan.mains[i])) +
        keys.map(k => option(k, lock, mainValue(k))).join(''));
    }).join('');
    const rows = N.subStats.filter(key => plan.rolls[key]).map(key =>
      `<div class="roll-line"><span>${U.subLabel(key)}</span>
        <span class="roll-meter"><i style="width:${100 * plan.rolls[key] / plan.used}%"></i></span>
        <b>${plan.rolls[key]} 条</b><strong>+${fmt(plan.sub[key], 2)}${unit(key)}</strong></div>`).join('');
    const mains = ['hp', 'atk', ...plan.mains];
    const parts = ['生之花', '死之羽', ...mainNames].map((name, i) => {
      const key = mains[i], main = i < 2 ? N.statNames[key] + ' ' + fmt(N.mainStats[key]) : mainValue(key);
      const subs = Object.entries(plan.pieces[i]).map(([k, n]) => `<span>${U.subLabel(k)} <b>×${n}</b></span>`).join('');
      return `<div class="piece"><b>${name}</b><span>${main}</span><div class="stat-pills">${subs || '—'}</div></div>`;
    }).join('');
    return `<div class="sub-title artifact-budget">
        <label class="inline-input">有效副词条${input('build:0:optimize:budget', '有效副词条预算', plan.budget, { min: 0, max: 45, step: 1, cls: 'small-input' })} 条</label>
        ${btn('resetPlan', '恢复自动 35 条', 'reset')}
      </div>
      <div class="fields three">${selector}</div>
      ${m.id === '10000149' ? `<div class="effects-list">${toggle('build:0:optimize:queenEnergy', '预留 4 条充能，银昼回能抵扣 4 条', settings.queenEnergy !== false)}</div>
        <p class="help">仅调整自动分配的预算。银昼每次恢复 10 点能量，按节省 4 条充能估算，不额外增加充能面板。充能沙已满足预留。</p>` : ''}
      <p class="help">按${m.config.mode === 'axis' ? '整轴期望伤害选一套，所有招式共用' : '当前单招的期望伤害选配'}。选定某个主词条可锁定该部位。</p>
      <div class="roll-summary"><div class="sub-title"><h3>有效副词条 <span>${plan.used} / ${plan.budget} 条</span></h3>
        ${btn('copyPlan', '转为手动微调', 'edit')}</div>${rows}
        ${plan.used < plan.budget ? '<p class="help">受本招有效属性、面板上限或可用部位限制，剩余词条无法继续提高期望伤害。</p>' : ''}
      </div>
      ${section('pieces:' + m.id, '逐件分配示例', parts + '<p class="help">仅列有效副词条。同件主副属性互斥，副属性最多四种，强化共五次。</p>')}
      <p class="help">五星 +20，花羽固定。每条取五星平均值，例如暴击率 3.31%、暴击伤害 6.62%、精通 19.82。仅优化主副词条，保留选中的套装。</p>`;
  }

  function manualArtifacts(m) {
    const totals = N.artifactTotals(m);
    return `<div class="sub-title separated"><h3>圣遗物加成合计</h3>${btn('clearArtifactTotals', '清空加成', 'reset')}</div>
      <p class="help">照游戏「圣遗物 → 详细信息」填写五件合计，含主词条和副词条。攻击力 +1,734 填 1734，充能 +9.1% 填 9.1。套装效果另算。</p>
      <div class="fields stats-fields">${N.artifactStats.map(key => number(
        `build:${m.slot}:artifactTotals:${key}`, key === 'hp' ? '生命值上限' : N.statNames[key],
        totals[key] == null ? '' : +totals[key].toFixed(2), { suffix: unit(key), placeholder: '0' }
      )).join('')}</div>
      <p class="help">手填后按固定合计计算。更换武器或升级角色后，请核对游戏中的生命、攻击和防御加成。</p>`;
  }

  function artifacts(m) {
    const b = m.config, pre = `build:${m.slot}:`;
    const setButtons = b.sets.map((id, i) => {
      const s = D.artifacts[id];
      return `<button type="button" class="gear-line" data-action="set:${i}">
        ${s ? icon('items', s.icon) : ic('plus', 28)}
        <span><small>第 ${i + 1} 组 · 两件</small><b>${esc(s?.name || '散件')}</b></span>${ic('right', 16)}</button>`;
    }).join('');
    const setEffects = [...m.sets].map(([id, count]) => {
      const set = D.artifacts[id];
      const controls = Object.values(m.options).filter(o => o.key === 'set' + id).map(o => effectInput(m, o)).join('');
      return `<div class="description"><b>${esc(set.name)} · ${count} 件</b><p>${esc(setEffectsFor(set).slice(0, count / 2).join('\n'))}</p></div>
        ${set.liyueEffects && count === 4 ? '<p class="help">' + (U.state.combat.liyue ? '已启用璃月加强，额外增伤仅适用于已解锁启玄的角色。' : '在队伍配置开启「璃月加强」可计算测试服的启玄增伤。') + '</p>' : ''}
        ${controls ? `<div class="effects-list">${controls}</div>` : ''}`;
    }).join('');
    return `<div class="sub-title"><h3>套装效果</h3>${toggle(pre + 'artifacts', '计入圣遗物', b.artifacts)}</div>
      ${b.artifacts ? `<p class="help">同一套选两组即为四件套。不同套装按 2 + 2 结算。</p>
      <div class="fields two">${setButtons}</div>
      ${m.slot ? '' : `<div class="sub-title separated"><h3>主副词条</h3>
        ${seg({ auto: '自动分配', manual: '手动填写' }, b.optimize.mode, 'artifactMode', '圣遗物词条模式')}</div>`}
      <div class="scan-entry">${btn('scan', '截图识别', 'upload', 'outline-btn')}<span>选择图片、粘贴或拖入圣遗物详情截图</span></div>
      ${!m.slot && U.result.plan ? distribution(m, U.result.plan) : manualArtifacts(m)}
      ${recommendation(m)}
      ${setEffects ? '<h3 class="subhead">套装说明与条件</h3>' + setEffects : ''}` :
      '<p class="notice">已停用圣遗物主副词条与套装效果，原配置仍保留。</p>'}`;
  }

  function manual(m) {
    const b = m.config, pre = `build:${m.slot}:`;
    const keys = N.finalStats;
    const fields = keys.map(k => number(pre + 'overrides:' + k, N.statNames[k], b.overrides[k], {
      min: k === 'cr' ? -100 : 0, suffix: unit(k), placeholder: fmt(m.panel[k], 2)
    })).join('');
    const additional = [...N.customStats, ...Object.keys(N.elements), ...Object.keys(N.kinds)];
    return `<div class="sub-title"><h3>${m.display} · 锁定战斗面板</h3>${btn('clearOverrides', '全部解锁', 'reset')}</div>
      <p class="help">参考值为${U.current().lead.display}出招时${m.display}的面板。锁定后，该项取代配装和增益的合计值，也会用于后续换算。清空恢复自动值。</p>
      <div class="fields stats-fields">${fields}</div>
      <div class="sub-title separated"><h3>追加自身增益</h3>${btn('clearBuffs', '清空', 'reset')}</div>
      <p class="help">只加到${m.display}的面板，参与属性换算。百分比填百分点，允许负值。</p>
      ${statsInput(pre + 'buffs', b.buffs, additional)}
      ${m.slot ? section('main-buffs-' + m.id, '追加给主 C 的增益', `<p class="help">${m.display}担任队友时，只加给当前主 C。关闭个人伤害时仍然生效。</p>
        ${statsInput(pre + 'mainBuffs', b.mainBuffs, additional)}${btn('clearMainBuffs', '清空辅助增益', 'reset')}`, !!Object.keys(b.mainBuffs).length) : ''}`;
  }

  function conditions(m) {
    const { hit, combat } = U.current();
    const mode = combat.fullBuffs ? '全队自动增益直接取满值' : `随时间增长的增益按 ${fmt(combat.duration, 1)} 秒加权`;
    return `<p class="help">当前招式为${U.current().lead.display}的${esc(hit.label)}。满足条件时默认触发，${mode}。可手动关闭或调整层数，恢复自动后随配队更新。</p>` +
      Object.entries(m.effects).map(([key, e]) => {
        const inputs = Object.values(m.options).filter(o => o.key === key).map(o => effectInput(m, o)).join('');
        const notes = (m.notes[key] || []).map(note => `<p class="help">${esc(note)}</p>`).join('');
        return `<h3 class="subhead">${esc(e.title)}</h3>${inputs ? `<div class="effects-list">${inputs}</div>` : ''}
          ${notes}${!e.modeled ? '<p class="notice">当前只读取基础数值，需要的加成请手动追加。</p>'
            : !inputs && !notes ? '<p class="help">没有需要切换的条件。</p>' : ''}`;
      }).join('') + btn('clearOpts:' + m.slot, '恢复触发条件', 'reset') +
      `<h3 class="subhead">已计入${m.display}的属性</h3>${U.sourceTable(m)}`;
  }
  function editor() {
    const m = getMember(U.slot);
    const preview = [(m.preview || m.qixuan) && '角色「' + m.display + '」', m.weapon.preview && '武器「' + weaponName(m.weapon) + '」']
      .filter(Boolean).join('、');
    const independent = !U.result.rotation && N.editableRows(U.acting())[U.row].independent;
    const top = `<div class="profile">
      <button type="button" class="profile-avatar" data-el="${m.element}" data-action="choose:${m.slot}" aria-label="更换${m.display}">${avatar(m)}${elIcon(m.element)}</button>
      <div><h3>${m.display} ${version(m)}</h3>
      <span>${N.elements[m.element]}元素 · ${N.types[m.type]} · ${m.rank} 星${m.qixuan ? ' · 启玄 · ' + m.qixuan : m.preview ? '' : ' · 正式服'}</span></div>
      <div class="actions">${btn('choose:' + m.slot, '换人', 'swap')}
      ${m.slot ? btn('promote:' + m.slot, '设为主 C', 'crown', 'outline-btn') : ''}</div></div>`;
    const detail = { build: gear, artifacts, manual, conditions }[U.tab](m);
    const bottom = `<div>全队期望 <strong id="dialog-total">${fmt(U.result.total)}</strong></div>
      ${m.slot ? btn('removeMember:' + m.slot, '移出队伍', 'minus', 'text-btn subtle') : ''}
      ${btn('close', '完成', 'check', 'primary-btn')}`;
    return shell(role(m.slot) + '配置', top +
      seg({ build: '角色与武器', artifacts: '圣遗物', conditions: '增益', manual: '面板修正' }, U.tab, 'tab', '配置项目') +
      (preview ? `<p class="notice">${esc(preview)}使用 ${D.preview} 预览数据，数值可能调整。</p>` : '') +
      `<div class="edit-content">${independent ? '<p class="notice">触发条件只改' + U.current().lead.display + '的第 ' + (U.row + 1) + ' 项。角色、装备和面板仍由全轴共用。</p>' : ''}${detail}</div>`, bottom);
  }

  function swap() {
    return shell('切换主 C', '<p class="help">与当前主 C 交换位置。各人保留自己的招式，装备按主 C 和队友分别记忆。</p>' +
      currentMembers().map(m => `<button type="button" class="gear-line" data-action="promote:${m.slot}" ${!m.slot ? 'disabled' : ''}>
        ${avatar(m)}<span><small>${role(m.slot)}</small><b>${m.display} · Lv.${m.level}</b></span>
        ${m.slot ? ic('swap') : ic('crown')}</button>`).join(''));
  }
  function currentMembers() { return U.current().team; }
  function save() {
    const m = getMember(0), caption = m.display + ' · ' + (U.result.duration
      ? m.cons + ' 命 · ' + U.result.duration + ' 秒' : U.short(U.result.rows[0].hit));
    return shell('保存方案', `<div class="save-form">
      <label class="field">方案名称<input id="save-name" type="text" maxlength="60" value="${esc(caption)}"></label>
      <div class="saved-party">${currentMembers().map(m => avatar(m, 'mini-avatar')).join('')} <strong>${fmt(U.result.total)}</strong></div>
      <p class="help">保存队伍、配装、技能和战斗条件。同名会另存一份，已保存的方案可随时载入或对比。</p></div>`,
      btn('close', '取消', '', 'outline-btn') + btn('saveNow', '确认保存', 'bookmark', 'primary-btn'));
  }
  function library() {
    const rounds = id => `<label class="field">选取轮次<select id="${id}-round">
      <option value="0">完整六轮</option>${Array.from({ length: 6 }, (_, i) =>
        option(i + 1, 0, '第 ' + (i + 1) + ' 轮' + (i === 0 ? ' · 含起手' : i === 5 ? ' · 含收尾' : ''))).join('')}
    </select></label>`;
    const examples = `<h3 id="built-in-examples" tabindex="-1">内置示例</h3>
      <p class="help">载入会替换当前队伍和配装，请先保存改动。载入后在「角色技能」切换查看四人的轴。</p>
      <h3>女皇主动技能轴</h3>
      <p class="help">使用下方对应队伍的女皇满天赋配装。默认 3 轮，按动作生成命中，检查冷却和回能。可点「自动排轴 · 无视回能」比较不同手法。保留自己的装备请在「队伍配置」点「使用主动技能轴」。</p>
      <div class="actions">${btn('castExample:odette', '奥黛塔队', 'clock', 'outline-btn')}
        ${btn('castExample:diona', '迪奥娜队', 'clock', 'outline-btn')}</div>
      <h3 class="subhead">六命女皇 · 强化裁三快速轴</h3>
      <p class="help">120 秒冷启动 · 6 命精 1 女皇、2 命奥黛塔、0 命达妮卡、6 命西风阿罗夏。女皇、达妮卡和阿罗夏的充能分别设为 113.6%、205% 和 250%。首轮女皇切入接奥黛塔的冰微粒，后续达妮卡只触发护持。</p>
      <div class="actions">${btn('castFast:first', '达妮卡仅首轮开 Q', 'clock', 'outline-btn')}
        ${btn('castFast:skip', '达妮卡全程不开 Q', 'clock', 'outline-btn')}</div>
      <h3 class="subhead">甘钟杜纳 · 燃融 20 秒五箭</h3>
      <div class="saved-line"><div><strong>1 命冬极甘雨 · 璃月加强</strong>
        <p class="help">0 命钟离长 E → 3 命杜林 EEQ → 6 命纳西妲 EQ → 甘雨 A Q E 三箭 E 两箭</p></div>
        ${btn('ganyu', '载入示例', '', 'outline-btn', 'aria-label="载入甘钟杜纳"')}</div>
      <p class="help">持续循环推算，不计回能。第 1、4 箭消耗冰莲，第 3 箭两段漏融，巨大冰棱按 5 次命中、3 次融化估算。可逐招修改反应和独立条件。</p>
      <h3 class="subhead">女皇星超导 · 奥不开大</h3>
      <p class="help">120 秒六轮，沿用<a href="https://www.bilibili.com/video/BV1CLmUzVEVP/" target="_blank" rel="noopener noreferrer">原示例</a>的装备和命座。2 命女皇精 1 银昼、0 命奥黛塔、0 命达妮卡、6 命阿罗夏。双冰按每次命中前的附着模拟。</p>
      <p class="help">切换奥黛塔命座会重算华彩转移和共舞追击。二命的华彩加攻也计入达妮卡的爆发加成。</p>
      <details class="help"><summary>查看起手和每轮手法</summary>
        <p>首轮先达妮卡 E。每轮奥黛塔 EE → 阿罗夏 EA → 达妮卡登场开盾接 Q → 阿罗夏 Q。</p>
        <p>女皇长 E → 3A → Q → 三组 3A → 裁灭一段 → 3A → 裁灭二段 → 3A。末轮补裁灭三段、A1，切奥黛塔 EE 收尾。</p>
      </details>
      ${rounds('anastasya')}
      ${['录像天赋 · 1 / 7 / 9', '满天赋推算 · 1 / 10 / 10'].map((name, i) => `<div class="saved-line">
        ${avatar(D.characters['10000149'], 'mini-avatar')}
        <div><b>${name}</b><small>${i ? '只提升女皇战技和爆发，保持同轴同装备' : '女皇 95 级 · 幻灭四件套 · 银昼'}</small></div>
        ${btn('anastasya:' + i, '载入示例', '', 'outline-btn', `aria-label="载入女皇${name}"`)}</div>`).join('')}
      <details class="help"><summary>旧轴对照 · 首轮女皇接球</summary>
        <p>沿用上方轮次选择，旧轴首轮达妮卡不开大，末轮女皇打完最后一组 3A。</p>
        ${btn('anastasya:2', '旧轴 · 1 / 7 / 9', '', 'outline-btn')}
        ${btn('anastasya:3', '旧轴 · 1 / 10 / 10', '', 'outline-btn')}
      </details>
      <h3 class="subhead">女皇五金无奥 · 迪奥娜</h3>
      <p class="help">2 命女皇精 1 银昼、0 命达妮卡、6 命阿罗夏、6 命迪奥娜。木桩 119.88 秒实测 369,407 DPS。配装和部分增益时点由录像反推，双冰按每次命中前的附着模拟。</p>
      <details class="help"><summary>查看起手和每轮手法</summary>
        <p>计时前达妮卡 E。首轮阿罗夏 E 两下普攻接 Q → 迪奥娜长 E → 女皇。首轮达妮卡和迪奥娜均不开大。</p>
        <p>后五轮达妮卡登场开盾接 Q → 阿罗夏 EQ（第二轮 E 后补一下普攻）→ 迪奥娜长 E 接 Q。</p>
        <p>女皇长 E → 3A → Q → 三组 3A → 裁灭一段 → 3A → 裁灭二段 → 3A → 裁灭三段 → 3A。末轮打到裁灭二段后补 A1。</p>
      </details>
      ${rounds('anastasya-diona')}
      ${['录像推算 · 1 / 10 / 7', '女皇满天赋 · 1 / 10 / 10'].map((name, i) => `<div class="saved-line">
        ${avatar(D.characters['10000039'], 'mini-avatar')}
        <div><b>${name}</b><small>迪奥娜精 3 柔风 · 炉火四件套</small></div>
        ${btn('anastasyaDiona:' + i, '载入示例', '', 'outline-btn', `aria-label="载入女皇无奥${name}"`)}</div>`).join('')}
      <h3 class="subhead">瓦雷莎超载 · 杜林或班尼特</h3>
      <p class="help">瓦雷莎精 1 溢彩心念，夏沃蕾和伊安珊均为 6 命。杜林用精 5 狼牙。推算轴沿用杜林队面板，两套录像按实际出招录入。</p>
      ${rounds('varesa-team')}
      ${N.varesaTeams.map((team, i) => `<div class="saved-line">
        ${avatar(D.characters[team.fourth], 'mini-avatar')}
        <div><b>${team.name}</b><small>${team.note}</small>
          <small>完整轴 ${team.duration} 秒 · ${team.bursts} 次小 Q${team.bvid ? ` · <a href="https://www.bilibili.com/video/${team.bvid}/" target="_blank" rel="noopener noreferrer">原视频</a>` : ''}</small></div>
        ${btn('varesaTeam:' + i, '载入示例', '', 'outline-btn', `aria-label="载入${team.name}"`)}</div>`).join('')}
      <h3 class="subhead">莱欧斯利星超导 · 视频示例</h3>
      <p class="help">莱欧斯利、奥黛塔、八重神子、尼可，命座依次为 2 / 2 / 2 / 1。载入会替换当前配置，请先保存自己的队伍。</p>
      <p class="help">八重三 E → 奥黛塔 E 接破晓终奏 → 尼可 E → 莱欧斯利 E，打四套五拳接重击。首轮第一套省略重击。按视频面板手填，双冰共鸣默认开启。</p>
      ${rounds('wrio')}
      <div class="saved-line">${avatar(D.characters['10000086'], 'mini-avatar')}
        <div><b>莱欧斯利 · 星超导</b><small>完整轴 119.97 秒 · <a href="https://www.bilibili.com/video/BV1x7ay6HESU/" target="_blank" rel="noopener noreferrer">原视频</a></small></div>
        ${btn('wrio', '载入示例', '', 'outline-btn')}</div>
      <h3 class="subhead">瓦雷莎超载 · 迪希雅</h3>
      <p class="help">二命瓦雷莎、夏沃蕾、伊安珊、迪希雅。示例会载入整队配置，请先保存需要保留的改动。末轮未命中项默认 0 次。</p>
      <p class="help">首轮先迪希雅双 E，瓦雷莎 E 重下挂雷，再夏沃蕾长 E 接普攻、伊安珊 E 重 Q。瓦雷莎回场后每次落地接小 Q。每轮第一项备注标有辅助顺序。</p>
      ${rounds('varesa')}
      ${N.varesaExamples.map((v, i) => `<div class="saved-line">
        ${avatar(D.characters['10000111'], 'mini-avatar')}
        <div><b>${v.name}</b><small>完整轴 ${v.duration} 秒 · <a href="https://www.bilibili.com/video/BV1ryeg6QE4Y/?p=${i + 1}" target="_blank" rel="noopener noreferrer">原视频</a></small></div>
        ${btn('varesa:' + i, '载入示例', '', 'outline-btn')}</div>`).join('')}`;
    const heading = `<div class="library-heading"><h3>本地方案 <span>${U.saved.length}</span></h3>
      ${btn('examples', '内置示例', 'down', 'text-btn', 'aria-controls="built-in-examples"')}</div>`;
    return shell('我的方案', heading + (U.saved.length ? U.saved.map((item, i) => {
      const score = N.calculate(item.state);
      return `<div class="saved-line">
        ${avatar(D.characters[item.state.party[0]], 'mini-avatar')}
        <div><b>${esc(item.name)}</b><small>${esc(item.date)}${item.state.combat.liyue ? ' · 璃月加强' : ''} · ${score.duration ? score.duration + ' 秒 · DPS ' + fmt(score.dps) : '单招 ' + fmt(score.total)}</small>
          ${U.rotationStatus(score.rotation, true)}
          ${item.migrated ? '<small>旧方案已重算，请核对队友招式</small>' : ''}</div>
        ${btn('load:' + i, '载入', '', 'outline-btn')}${mini('export:' + i, 'download', '导出方案')}
        ${mini('delete:' + i, 'trash', '删除方案')}</div>`; }).join('') :
      '<div class="library-empty">还没有保存方案。' + btn('save', '保存当前方案', 'bookmark') + '</div>') +
      '<p class="help">本地方案保存在当前浏览器。可导出 JSON 备份或在其他设备导入。</p>' + examples,
      btn('import', '导入方案', 'upload', 'outline-btn') + btn('export', '导出当前配置', 'download', 'outline-btn'));
  }
  function renderDialog() {
    switch (U.dialog) {
      case 'scan': return scanDialog();
      case 'choose': case 'weapon': case 'set': return picker();
      case 'edit': return editor();
      case 'swap': return swap();
      case 'save': return save();
      case 'library': return library();
      case 'confirm': return shell(esc(U.question.title), `<p class="confirm-text">${esc(U.question.message)}</p>`,
        btn('cancel', '取消', '', 'outline-btn') + btn('confirm', '确认', 'check', 'primary-btn'));
      default: return '';
    }
  }
  function scanDialog() {
    const { rows, busy, message, mains, weights, clear } = U.scan;
    const m = getMember(U.slot), names = U.artifactLabels;
    const values = U.scanValues(rows), missing = N.artifactStats.filter(k => !Object.hasOwn(values, k));
    const preview = rows.map(({ key, value, crop, unsure }, i) => {
      const prefix = 'scan:rows:' + i + ':';
      const duplicate = key && rows.some((r, j) => j > i && r.key === key && r.value != null);
      return `<div class="scan-row"><img src="${crop}" alt="原图第 ${i + 1} 行">
        ${select(prefix + 'key', '第 ' + (i + 1) + ' 行属性', key, { '': '忽略此行', ...names })}
        ${input(prefix + 'value', '第 ' + (i + 1) + ' 行数值', value, { suffix: unit(key) })}
        <small>${duplicate ? '后图覆盖' : !key || value == null ? '未采用' : unsure ? '请核对' : '已识别'}</small></div>`;
    }).join('');
    const controls = N.mains.map((keys, i) => choice('scan:mains:' + i, mainNames[i], mains[i],
      keys.map(k => option(k, mains[i], mainValue(k))).join(''))).join('');
    const stats = Object.keys(weights).map(k => toggle('scan:weights:' + k, N.statNames[k], weights[k])).join('');
    const rolls = U.estimateRolls(values, mains, weights, m.panel);
    const body = `<div class="scan-drop">${btn('scanFiles', rows.length ? '追加截图' : '选择截图', 'upload', 'outline-btn', busy ? 'disabled' : '')}
      <p>也可拖入图片或按 Ctrl + V 粘贴</p>
      <small>请截取中文圣遗物详情，保留左侧名称和右侧 + 数值。可多图补齐元素加成。图片只在本机处理。</small></div>
      <p class="help" role="status">${busy ? '正在识别…' : esc(message)}</p>
      ${rows.length ? `<div class="sub-title"><h3>核对识别结果</h3>${btn('scan', '重新识别', 'reset')}</div>
        <p class="help">可修改属性和数值，或选择忽略。重复属性采用最后一条有效记录。</p>
        ${preview}
        <p class="help">未录入 · ${missing.map(k => N.statNames[k]).join('、') || '无'}</p>
        ${toggle('scan:clear', '未录入的属性清零（默认保留当前值）', clear)}
        <h3 class="subhead">有效副词条估算 · ${rolls == null ? '待核对' : '约 ' + rolls.toFixed(1) + ' 条'}</h3>
        <p class="help">请核对沙杯冠和有效属性。按五星 +20 扣除主词条，固定生命、攻击和防御按白值折算。仅估算已识别项，设置不影响录入。</p>
        <div class="fields three">${controls}</div><div class="scan-weights">${stats}</div>
        ${rolls == null ? '<p class="help">所选主词条与录入数值不符，请核对。</p>' : ''}` : ''}`;
    return shell('截图识别 · ' + m.display, body, btn('back', '取消', '', 'outline-btn') +
      btn('applyScan', '应用到手动面板', 'check', 'primary-btn', busy || !Object.keys(values).length ? 'disabled' : ''), true);
  }
  Object.assign(U, { pickerList, renderDialog });
})();
