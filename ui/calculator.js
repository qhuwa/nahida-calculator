(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData, U = globalThis.NahidaUI;
  const { ic, esc, fmt, pct, sign, diff, unit, icon, elIcon, avatar, title, btn, mini, hint, field, input, option,
    number, select, choice, toggle, section, seg, current, lead, acting, scoreFor, getMember, role, short, statsInput, effectInput, version, weaponName } = U;
  const share = amount => U.result.total ? amount / U.result.total * 100 : 0;
  const attrs = { atk: '攻击力', hp: '生命值', def: '防御力', em: '元素精通', flat: '固定值' };
  const factors = rates => Object.entries(attrs).filter(([k]) => rates[k]).map(([k, label]) =>
    k === 'flat' ? fmt(rates[k], 2) : pct(rates[k]) + ' ' + label).join(' + ') || '0';

  function hero() {
    const r = U.result, m = r.rows[0].lead, base = U.baseline;
    const axis = r.duration != null;
    const byDps = axis && base?.dps != null;
    const metric = byDps ? 'dps' : 'total';
    const comparison = base ? `<div class="baseline" title="基线 ${fmt(base[metric])}"><span class="${r[metric] >= base[metric] ? 'positive' : 'negative'}">${byDps ? '秒伤 ' : '伤害 '}${diff(r[metric], base[metric])}</span>
      <span>基线 ${fmt(base.total)}</span>${mini('clearBase', 'close', '取消基线')}</div>` : '';
    const title = r.rotation?.config.ignoreEnergy
      ? (r.rotation.feasible ? '理论伤害 · 无视回能' : '无视回能 · 动作有冲突')
      : r.rotation && !r.rotation.feasible ? '计划伤害 · 循环有缺口' : '全队期望伤害';
    return `<div class="hero-content">
      <div class="hero-title">${ic('spark', 20)}<h2>${title}</h2>
        <span class="hero-label">${axis ? r.duration + ' 秒 · DPS ' + fmt(r.dps) : '每人单招'}</span></div>
      <div class="total-line"><strong id="total" style="--digits:${fmt(r.total).length}" aria-live="polite">${fmt(r.total)}</strong>
        ${comparison || btn('baseline', '设为基线', 'flag', 'baseline-btn')}</div>
      <div class="hero-meta ${r.total >= 1e6 ? 'large' : ''}">
        <div><span>主 C 期望</span><b>${fmt(r.main)}</b></div>
        <div><span>队友合计</span><b>${fmt(r.support)}</b></div>
        <div><span>主 C 占比</span><b>${pct(share(r.main))}</b></div>
      </div>
    </div><div class="hero-decor" aria-hidden="true"></div>
    <div class="hero-context">${elIcon(m.element)}${m.display} <i></i> ${r.members[0].mode === 'axis' ? r.rows.length + ' 项招式' : esc(short(r.rows[0].hit))}</div>`;
  }

  function teamCard(id, slot) {
    if (!id) return `<div class="team-card empty">${btn('choose:' + slot, '添加队友', 'plus', 'empty-button')}</div>`;
    const m = getMember(slot);
    const w = m.weapon, b = m.config;
    const set = b.artifacts && D.artifacts[b.sets[0] || b.sets[1]];
    const isLead = slot === 0;
    const label = role(slot);
    const pickerLabel = '更换' + label + ' · ' + m.display;
    return `<article class="team-card ${isLead ? 'lead-card' : ''}" data-el="${m.element}">
      <button type="button" class="portrait" data-action="choose:${slot}" aria-label="${pickerLabel}" title="${pickerLabel}">
        <span class="role">${isLead ? ic('crown', 13) : ''}${label}</span>
        ${elIcon(m.element)}${avatar(m, 'card-image')}
        <span class="portrait-foot ${m.display.length >= 5 ? 'long' : ''}"><strong>${m.display}</strong><span>Lv.${m.level} · ${m.cons}命</span>${version(m)}</span>
        <span class="swap-cue">${ic('swap', 15)}更换</span>
      </button>
      <button type="button" class="weapon-line" data-action="weapon:${slot}" aria-label="更换${m.display}的武器" title="${esc(weaponName(w))} · 精炼 ${m.refine} 阶">
        ${icon('items', w.icon)}<span>${esc(weaponName(w))}</span><small>精${m.refine}</small>${ic('right', 13)}
      </button>
      <div class="card-controls">${btn('edit:' + slot, '配置', 'tune', 'gear-btn', `aria-label="编辑${m.display}的角色与装备" title="角色与装备"`)}
        ${isLead ? btn('edit:0:artifacts', (set ? icon('items', set.icon) : '') + '圣遗物', set ? '' : 'spark', 'config-btn') :
          btn('actor:' + slot + ':skill', U.result.rotation || b.damageEnabled ? '技能' : '仅增益', 'swords', 'config-btn',
            `aria-label="编辑${m.display}的技能与伤害"`)}
      </div>
    </article>`;
  }

  function liyueOptions() {
    const { team, liyue, accord } = current();
    const { minorAccord, majorAccord } = U.state.combat;
    const active = team.filter(m => m.qixuan).map(m => m.display + ' · ' + m.qixuan);
    const status = accord.major ? '小合仪＋大合仪' : accord.minor ? '小合仪' : '未触发合仪';
    const controls = toggle('state:combat:liyue', '璃月加强（测试服 ' + D.preview + '）', liyue);
    if (!liyue) return `<div class="axis-duration spaced">${controls}</div>`;
    return `<div class="axis-duration spaced">${controls}<b>${status}</b>
      <span>${active.join('　') || '当前队伍没有已解锁启玄的角色'}</span>
      ${toggle('state:combat:minorAccord', '启用小合仪', minorAccord)}
      ${minorAccord ? toggle('state:combat:majorAccord', '启用大合仪', majorAccord) : ''}
      <span>小合仪需要显阳和洞阴，暂按钟离、萍末可独自满足计算。大合仪默认两名不同角色分别以显阳、洞阴在 8 秒内先后施放战技或爆发，持续 30 秒。可在角色配置中单独关闭启玄。</span>
      <span>新增独立伤害请在「伤害条目」中选择，按实际触发次数加入技能轴。</span></div>`;
  }

  function party() {
    const plan = U.result.plan, b = lead();
    const mains = !plan && b.artifactTotals ? '圣遗物加成合计' :
      (plan || b).mains.map((k, i) => U.mainLabel(k) + '沙杯冠'[i]).join(' · ');
    const gearMode = plan ? `自动 · ${plan.used}${plan.used !== plan.budget ? '/' + plan.budget : ''} 词条` : '手动';
    const active = b.artifacts ? gearMode : '未计入';
    return title('users', '队伍配置', `<div class="actions">
        ${btn('swap', '切换主 C', 'swap', 'text-btn', U.result.rows[0].team.length < 2 ? 'disabled' : '')}
        ${btn('resetTeam', '恢复示例', 'reset', 'text-btn subtle', 'title="恢复示例队伍与配装"')}
      </div>`) +
      `<div class="team-grid">${U.state.party.map(teamCard).join('')}</div>
      <button type="button" class="artifact-brief" data-action="edit:0:artifacts">
        ${ic('spark', 15)}<b>主 C 圣遗物</b><span>${b.artifacts ? mains : ''}</span><em>${active}</em>${ic('right', 14)}
      </button>
      ${U.rotationPanel()}
      ${U.auraSummary()}
      ${liyueOptions()}
      <div class="party-note">${ic('info', 14)}<span>每人按自己的面板和招式结算。${U.result.rotation ? '点「技能」查看自动生成的命中。' : '点「技能」编辑队友的伤害或设为仅提供增益。'}</span></div>`;
  }

  function requirement(h) {
    if (h.accord) return '璃月加强 · 小合仪' + (h.id === 'qx-bloom' ? ' + 双冰' : '')
      + (h.requires === 'C6' ? ' + 6 命' : h.requires === 'A4' ? ' + 突破 4 阶' : '');
    if (h.provider) return h.talent;
    if (h.requires === 'U') return h.hexerei ? '魔导·秘仪' : '特殊强化';
    const text = h.requires[0] === 'C' ? h.requires.slice(1) + ' 命' : '突破 ' + h.requires.slice(1) + ' 阶';
    return text + (h.minAsc ? ' + 突破 ' + h.minAsc + ' 阶' : '') + (h.hexerei ? ' + 魔导·秘仪' : h.upgrade ? ' + 强化' : '');
  }
  function skillOptions(c, id, m) {
    const team = current().team;
    const list = m.hits.slice();
    if (c.id === N.queenActions.actors.queen) list.push(...N.queenActions.sixHits);
    if (!current().liyue && id.startsWith('qx-')) list.push(N.skillFor(c, id));
    const passive = list.filter(h => h.group === 'P');
    if (id === 'nicole-c1' || team.some(m => m.id === '10000131')) passive.push(N.skillFor(c, 'nicole-c1'));
    const extras = passive.length ? '<optgroup label="固有天赋与命座 · 独立伤害">' + passive.map(h => {
      const locked = N.locked(m, h, team);
      return option(h.id, id, requirement(h) + ' · ' + h.label + (locked ? '（未解锁）' : ''), locked);
    }).join('') + '</optgroup>' : '';
    return Object.entries(N.groups).map(([group, name]) => {
      const hits = list.filter(h => h.group === group);
      return `<optgroup label="${group} · ${name} · ${esc(c.talents[group].name)}">${hits.length
        ? hits.map(h => {
          const locked = N.locked(m, h, team);
          const label = h.id === '10373-0-0-0' && m.qixuan && team.filter(t => t.element === 'Cryo').length === 1
            ? D.liyue[m.id].large.label : h.label;
          return option(h.id, id, group + ' · ' + label + (locked ? '（需' + requirement(h) + '）' : ''), locked);
        }).join('')
        : option('', id, '该天赋无独立伤害', true)}</optgroup>`;
    }).join('') + extras + option('custom', id, '自定义伤害');
  }
  function axis() {
    const b = acting(), score = scoreFor();
    const size = 8, start = Math.floor(U.row / size) * size, rows = score.rows;
    const duration = current().combat.duration;
    const nav = rows.length <= size ? '' : `<div class="axis-nav">
      ${mini('row:' + (start - 1), 'up', '上一页招式', start === 0 ? 'disabled' : '')}
      ${select('ui:row', '定位招式', U.row, rows.map((r, i) =>
        option(i, U.row, [i + 1, b.axis[i].skill !== 'custom' && b.axis[i].name, short(r.hit)].filter(Boolean).join(' · '))).join(''))}
      ${mini('row:' + (start + size), 'down', '下一页招式', start + size >= rows.length ? 'disabled' : '')}
    </div>`;
    return `<p class="help">当前角色耗时 ${fmt(N.castSeconds(b), 3)} 秒，全队轴长 ${duration} 秒。单次耗时乘以释放次数，多段技能只填一次，后台追加伤害填 0。可在「队伍增益」开启自动轴长。</p>
      ${nav}<div class="axis-rows">
      ${rows.slice(start, start + size).map((row, index) => {
        const i = start + index, note = b.axis[i].skill !== 'custom' && b.axis[i].name;
        return `<div class="axis-row ${i === U.row ? 'selected' : ''}">
        <button type="button" data-action="row:${i}" class="row-name" aria-pressed="${i === U.row}">
          <span>${String(i + 1).padStart(2, '0')}</span>${elIcon(row.hit.element)}
          <span>${note ? '<small>' + esc(note) + '</small>' : ''}<b>${row.hit.requires ? requirement(row.hit) : row.hit.group} · ${esc(short(row.hit))}</b><small>${row.hit.locked ? '未解锁' : N.reactions[row.hit.reaction].name} · ${row.hit.hits} 段 · ${fmt(b.axis[i].castTime || 0, 3)} 秒/次${b.axis[i].independent ? ' · 独立条件' : ''}</small></span>
        </button>
        <label class="count">${input(`row:${i}:count`, '第' + (i + 1) + '项次数', b.axis[i].count, { max: 999, step: 1 })} 次</label>
        <strong>${fmt(row.total)}</strong>
        <div class="row-actions">
          ${mini('moveUp:' + i, 'up', '上移', i === 0 ? 'disabled' : '')}
          ${mini('moveDown:' + i, 'down', '下移', i === b.axis.length - 1 ? 'disabled' : '')}
          ${mini('duplicate:' + i, 'copy', '复制招式')}
          ${mini('removeRow:' + i, 'trash', '删除招式', b.axis.length === 1 ? 'disabled' : '')}
        </div>
      </div>`; }).join('')}
    </div><div class="axis-actions">
      ${btn('addRow', '添加招式', 'plus', 'outline-btn')}
      ${btn('saveAxis', '保存自定义轴', 'bookmark')}
      ${btn('loadAxis', '载入自定义轴', 'folder', 'text-btn', b.savedAxis.length ? '' : 'disabled')}
      ${mini('resetAxis', 'reset', '按当前单招重置技能轴')}
    </div><h3 class="subhead">编辑第 ${U.row + 1} 项</h3>`;
  }

  function actorTabs() {
    return `<div class="actor-tabs" role="group" aria-label="选择出招角色">${U.result.members.map(a => {
      const detail = U.result.rotation ? '自动展开 · ' + a.count + ' 段' :
        !a.enabled ? '仅提供增益' : a.mode === 'axis' ? '自定义轴 · ' + a.count + ' 次' : short(a.rows[0].hit);
      return btn('actor:' + a.slot, avatar(D.characters[a.id], 'mini-avatar') +
        `<span><b>${a.name}</b><small>${esc(detail)}</small></span>`, '', 'actor-tab',
        `aria-pressed="${U.actorSlot === a.slot}" aria-label="编辑${a.name}的技能" title="${a.name} · ${esc(detail)}"`);
    }).join('')}</div>`;
  }

  function skill() {
    const b = acting(), selected = current(), m = selected.lead, hit = selected.hit, score = scoreFor();
    if (U.result.rotation) {
      const a = selected.aura;
      return title('swords', '自动展开的命中', '<a class="text-btn" href="#cast-box">编辑主动技能轴</a>') +
        actorTabs() + `<p class="help">${m.display} · ${score.count} 段 · 期望 ${fmt(score.total)}。在上方调整动作后，命中和附着会重新生成。</p>
        <div class="axis-nav">${mini('row:' + (U.row - 1), 'up', '上一次命中', U.row ? '' : 'disabled')}
        ${select('ui:row', '定位招式', U.row, score.rows.map((r, i) =>
          option(i, U.row, (i + 1) + ' · ' + b.axis[i].name + ' · ' + fmt(r.total))).join(''))}
        ${mini('row:' + (U.row + 1), 'down', '下一次命中', U.row + 1 < score.rows.length ? '' : 'disabled')}</div>
        <div id="hit-timing">${section('generated-hit', esc(hit.label) + ' · ' + fmt(selected.total),
        `<p class="help">${esc(b.axis[U.row].name)} · ${hit.offField ? '后台' : '前台'} · ${N.reactions[hit.reaction].name} · 辉域 ${hit.stacks} 层
        ${a ? ' · 命中前' + (a.covered ? '有冰' : '无冰') : ''}</p>
        <a class="text-btn" href="#breakdown">查看倍率与增益来源</a>`, true)}</div>`;
    }
    const row = N.editableRows(b)[U.row], c = D.characters[m.id];
    const info = N.skillFor(c, row.skill);
    const prefix = 'row:' + U.row + ':';
    const rule = N.reactions[hit.reaction];
    const custom = row.skill === 'custom';
    const axisMode = b.mode === 'axis';
    const passive = hit.group === 'P';
    const before = custom ? ic('edit', 18) : passive ? ic('spark', 18) : icon('icons', c.talents[hit.group].icon, 'skill-icon');
    const level = custom ? '' : `<span class="talent-level">${passive ? requirement(hit) : 'Lv.' + hit.level}</span>`;
    const triggerOptions = N.available(hit.element, custom || !!info.reaction).map(key => {
      const name = N.reactions[key].name;
      const reaction = N.reactions[key], factor = reaction.by?.[hit.element];
      return option(key, hit.reaction, name + (reaction.type === 'add' ? '（加算）' : factor ? ' ×' + factor : ''));
    }).join('');
    const overrides = Object.entries(attrs).map(([k, name]) => number(prefix + 'rates:' + k,
      name + (k === 'flat' ? '' : '倍率'), row.rates[k],
      { placeholder: fmt(hit.natural[k] || 0, 4), suffix: k === 'flat' ? '' : '%' })).join('');
    const adjustable = section(`custom-${m.id}-${U.row}-${info.id}`, '倍率与单招修正', `
      <p class="help">每段倍率按百分点填写。清空输入框即可恢复天赋原值，填 0 会覆盖原值。</p>
      <div class="fields stats-fields">${overrides}
        ${choice(prefix + 'kind', '增伤类型', hit.kind, N.kinds)}</div>
      <h4>本项额外增益</h4>${statsInput(prefix + 'mods', row.mods, ['power', rule.type === 'special' ? 'specialFlat' : 'flat',
        'dmg', 'cr', 'cd', 'reaction', 'shred', 'elevation'])}
      ${btn('clearRow', '清空单招修正', 'reset')}`, custom);
    const talentLevel = custom || passive ? '' : `<div class="level-input">
      ${choice('build:' + m.slot + ':talents:' + hit.group, '天赋等级', Math.min(m.talentMax, b.talents[hit.group]),
        Array.from({ length: m.talentMax }, (_, i) => option(i + 1, Math.min(m.talentMax, b.talents[hit.group]),
          i + 1 + (m.boosts[hit.group] ? ' + ' + m.boosts[hit.group] : ''))).join(''))}</div>`;
    const procs = ['add', 'amplify', 'transform'].includes(rule.type);
    const showField = selected.canStellar && rule.type !== 'special' && ['Cryo', 'Electro', 'Physical'].includes(hit.element);
    const moonCasters = selected.moonsign === 2 && hit.reaction.startsWith('lunar')
      ? selected.team.filter(m => !m.moonsign) : [];
    const moonSource = row.moonSource == null ? 'auto' : moonCasters.find(m => m.id === hit.moonSource)?.id || '';
    const autoMoon = moonCasters.find(m => m.id === hit.autoMoon)?.display || '未触发';
    const elementalNames = Object.fromEntries(Object.entries(N.elements).map(([k, v]) => [k, v + (k === 'Physical' ? '伤害' : '元素')]));
    const canInfuse = info.group === 'A' && info.element === 'Physical';
    const elementOptions = canInfuse
      ? option('', row.element || '', '自动 · ' + N.elements[hit.infusion?.element || info.element]) +
        Object.entries(elementalNames).map(([el, text]) => option(el, row.element, text)).join('')
      : elementalNames;
    const infusionHint = hit.infusion && !row.element ? hit.infusion.conflict
      ? `${hit.infusion.reason} 同时存在。暂按${N.elements[hit.element]}元素计算，请按实际附魔指定属性。`
      : `${hit.infusion.reason} 生效，已按${N.elements[hit.element]}元素计算。可在伤害属性中手动指定。` : '';
    return title('swords', '角色技能', seg({ single: '单次技能', axis: '自定义轴' }, b.mode, 'mode', '计算方式')) +
      actorTabs() + `<div class="actor-summary"><span>${elIcon(m.element)}${m.display} · 期望 <b>${fmt(score.total)}</b>${score.dps == null ? '' : ' · DPS ' + fmt(score.dps)}</span>
        ${m.slot ? toggle('build:' + m.slot + ':damageEnabled', '计入伤害', score.enabled) : ''}</div>` +
      (!score.enabled ? '<p class="notice">仅提供增益。招式可以继续编辑，伤害不计入全队。</p>'
        : !axisMode && U.result.duration ? '<p class="help">此招在全队轴内计 1 次。切到「自定义轴」可设置次数和多种招式。</p>' : '') +
      (axisMode ? axis() : '') +
      `<div class="skill-fields ${custom || passive ? 'custom' : ''}">
        ${choice(prefix + 'skill', '伤害条目', hit.id, skillOptions(c, hit.id, m), before)}
        ${talentLevel}
        ${choice(prefix + 'element', '伤害属性', canInfuse ? row.element || '' : hit.element, elementOptions, elIcon(hit.element))}
        ${choice(prefix + 'reaction', '元素反应', hit.reaction, triggerOptions)}
      </div>
      ${custom || axisMode ? field(custom ? '自定义名称' : '招式备注', `<input type="text" data-bind="${prefix}name" maxlength="60" placeholder="${custom ? '自定义伤害' : '可填写轮次、手法或切人顺序'}" value="${esc(row.name)}">`, 'custom-name') : ''}
      <div class="multiplier-preview">
        <span>${esc(info.talent)} ${level}<small class="talent-level">· ${N.kinds[hit.kind]}</small></span>
        <b>${factors(hit.rates)}</b>${hit.hits > 1 ? `<em>× ${hit.hits} 段</em>` : ''}
      </div>
      <div class="skill-controls">
        <label class="inline-input">单次耗时${input(prefix + 'castTime', '单次耗时（秒）', row.castTime ?? 0, { max: 3600, suffix: '秒', cls: 'duration-input' })}</label>
        <label class="inline-input">命中段数${input(prefix + 'hits', '命中段数', hit.hits, { step: 1, min: 1, max: 999, cls: 'small-input' })}</label>
        ${procs ? `<label class="inline-input">反应次数${input(prefix + 'procs', '每次释放的反应次数', hit.procs, { step: 1, max: hit.maxProcs, cls: 'small-input' })}</label>` : ''}
        ${hit.reaction === 'swirl' ? choice(prefix + 'swirl', '扩散元素', hit.reactionElement, { Pyro: '火', Hydro: '水', Cryo: '冰', Electro: '雷' }) : ''}
        ${showField ? toggle(prefix + 'stellarField', '处于极星辉域', hit.stellarField) : ''}
        ${hit.reaction === 'stellarConduct' || (showField && hit.stellarField) ? number(prefix + 'stacks', '极星辉域层数', hit.stacks, { step: 1, max: 12 }) : ''}
        ${rule.type === 'transform' ? toggle(prefix + 'onlyReaction', '仅计剧变', hit.onlyReaction) : ''}
        ${toggle(prefix + 'offField', '后台伤害', hit.offField)}
        ${toggle(prefix + 'independent', '本招独立触发条件', row.independent)}
      </div>
      ${U.timingEditor(row, hit, prefix)}
      ${moonCasters.length ? choice(prefix + 'moonSource', '满辉 · 最近施放战技或爆发的非月兆角色', moonSource,
        option('auto', moonSource, '自动 · ' + autoMoon) + option('', moonSource, '未触发') +
        moonCasters.map(x => option(x.id, moonSource, x.display + ' · 月曜增伤 ' + pct(N.moonBonus(x)))).join('')) : ''}
      ${hit.note ? `<p class="help">${esc(hit.note)}</p>` : ''}
      ${rule.type === 'add' && !hit.locked ? `<p class="help">${rule.name}每次在基础伤害上加 ${fmt(selected.factors.additive, 2)}，再计算增伤、暴击、防御和抗性。</p>` : ''}
      ${hit.id === 'nicole-c1' && hit.offField ? '<p class="notice">尼可一命的协同攻击归前台触发者。请在该角色的招式里关闭「后台伤害」，本项当前计 0。</p>'
        : hit.locked ? `<p class="notice">需要${requirement(hit)}，当前未解锁，本项伤害按 0 计算。${hit.hexerei ? '请为队中至少两名魔导角色开启「已完成魔女的课业」。' : ''}</p>`
        : passive ? '<p class="help">仅计算本次独立伤害。触发它的攻击可在自定义轴中另加一项。</p>' : ''}
      ${infusionHint ? `<p class="${hit.infusion.conflict ? 'notice' : 'help'}">${esc(infusionHint)}</p>` : ''}
      ${hit.reaction !== row.reaction ? '<p class="notice">原选反应与当前属性不匹配，本项暂按无反应计算。</p>' : ''}
      ${hit.factor ? `<p class="help">已乘入 ${hit.factor.group} 天赋 Lv.${m.talents[hit.factor.group]} 的强化倍率。</p>` : ''}
      ${hit.reaction === 'shatter' ? '<p class="help">仅在攻击具有钝击等碎冰能力且敌人已冻结时使用。</p>' : ''}
      ${rule.type === 'special' ? '<p class="help">只结算此天赋的月曜或星烁直伤。按技能实际伤害类型选择。</p>' : ''}
      ${adjustable}`;
  }

  function effects() {
    const r = current();
    const target = r.lead.display + ' · ' + esc(short(r.hit));
    const scope = U.result.rotation ? '自动跟随主动技能轴。这里的手动设置覆盖整轴。'
      : N.editableRows(acting())[U.row].independent ? target + ' 使用独立条件，其他招式不受影响。'
      : '当前招式为「' + target + '」。手动设置由全队共用，需要单独调整时请开启「本招独立触发条件」。';
    const rows = r.team.map(m => {
      const visible = Object.values(m.options);
      const names = Object.entries(m.effects).filter(([key, e]) => !e.modeled).map(([, e]) => e.title);
      const groups = Object.entries(m.effects).map(([key, e]) => {
        const choices = visible.filter(opt => opt.key === key);
        const notes = m.notes[key] || [];
        if (!choices.length && !notes.length) return '';
        return `<div class="effect-set"><h4>${esc(e.title)}</h4>
          <div class="effects-list">${choices.map(opt => effectInput(m, opt)).join('')}</div>
          ${notes.map(x => `<p class="help">${esc(x)}</p>`).join('')}</div>`;
      }).join('');
      const notice = names.length ? `<p class="notice">${names.map(esc).join('、')} 仅计基础数值，可在角色配置内手动追加。</p>` : '';
      const status = visible.length ? `${visible.length} 项条件` : '查看增益';
      return section(`effects-${r.lead.id}-${m.id}`, `<span class="member-title">${avatar(m, 'mini-avatar')}${m.display}${elIcon(m.element)}
        <small>${status}</small></span>`, notice + (groups || '<p class="help">当前技能没有可切换的触发条件。</p>') +
        `<div class="actions">${btn('edit:' + m.slot + ':manual', m.slot ? '手动追加辅助增益' : '手动追加自身增益', 'plus')}
        ${btn('clearOpts:' + m.slot, '恢复触发条件', 'reset', 'text-btn subtle')}</div>`, m === r.lead, 'member-fold');
    }).join('');
    const auto = U.state.combat.autoDuration, seconds = N.teamSeconds(U.state);
    return title('spark', '队伍增益', `<a class="text-btn" href="#breakdown">查看来源 ${ic('down', 14)}</a>`) +
      (U.result.rotation ? `<div class="axis-duration">全队轴长 ${r.combat.duration} 秒 · 来自主动技能轴
        ${toggle('state:combat:fullBuffs', '增益直接满层', r.combat.fullBuffs)}</div>` :
      `<div class="axis-duration"><label class="inline-input">全队轴长${input('state:combat:duration', '全队轴长', r.combat.duration, { min: 0.1, max: 3600, suffix: '秒', cls: 'duration-input', disabled: (auto && seconds > 0) || (r.combat.fullBuffs && !U.result.duration) })}</label>
        ${toggle('state:combat:autoDuration', '自动轴长', auto)}
        ${toggle('state:combat:fullBuffs', '增益直接满层', r.combat.fullBuffs)}
        <span>全队施放耗时合计 ${fmt(seconds, 3)} 秒，含仅提供增益的队友。单招按 1 次计。自动轴长在合计为 0 时沿用手填值。</span>
        <span>${r.combat.fullBuffs ? '全队自动增益直接取满值，仍检查触发条件并保留手动设置。' : '可提前准备的增益默认满层，随时间增长的效果按轴长加权。'}</span></div>
      `) + `<p class="help">${scope} 手动调整后可逐项恢复自动。</p>${rows}`;
  }

  function results() {
    const r = scoreFor(), row = current(), m = row.lead, p = m.panel;
    const vals = [
      ['未暴击', r.nonCrit, 'normal'], ['暴击', r.critical, 'critical'], ['期望', r.total, 'average']
    ];
    const bars = vals.map(([label, value, kind]) => `<div class="damage-line ${kind}">
      <span>${label}</span><span class="bar"><i style="width:${100 * value / (r.critical || 1)}%"></i></span><b>${fmt(value)}</b></div>`).join('');
    const ice = row.aura, partial = ice && ice.fraction > 0 && ice.fraction < 1;
    const panel = [
      ['atk', 'sword', '攻击力'], ['hp', 'heart', '生命值'], ['def', 'shield', '防御力'], ['em', 'em', '元素精通'],
      ['cr', 'target', '暴击率'], ['cd', 'spark', '暴击伤害'], ['er', 'bolt', '充能效率'], ['dmg', 'layers', '适用增伤']
    ].map(([key, name, label]) => {
      const value = key === 'dmg' ? (row.factors.bonus - 1) * 100 :
        key === 'cr' && partial ? row.factors.cr * 100 : p[key];
      const locked = m.config.overrides[key] != null;
      return `<div class="stat ${locked ? 'locked' : ''}"><span>${ic(name, 16)}${label}</span>
        <b>${unit(key) ? pct(value) : fmt(value)}</b></div>`;
    }).join('');
    const shares = U.result.members;
    const split = shares.length > 1 ? `<div class="share-bar">${shares.filter(a => a.total).map(a =>
      `<i data-el="${D.characters[a.id].element}" style="width:${share(a.total)}%"></i>`).join('')}</div>
      <div class="share-legend">${shares.map(a =>
        `<button type="button" data-action="actor:${a.slot}:skill" data-el="${D.characters[a.id].element}" aria-pressed="${a === r}">
          <span>${a.name}</span><b>${fmt(a.total)}</b><small>${a.enabled ? pct(share(a.total)) : '仅增益'}</small>
          ${a.dps != null ? `<small>${fmt(a.dps)} DPS</small>` : ''}</button>`).join('')}</div>
      <div class="inner-rule"></div>` : '';
    const scope = !r.enabled ? '仅增益' : r.mode === 'axis' ? '整轴' : '单次';
    return title('chart', '伤害明细', `<span class="tag">${m.display} · ${scope}</span>`) +
      `${split}<div class="damage-chart">${bars}</div>
      <div class="sub-title"><h3>${elIcon(m.element)}${m.display} <span>战斗面板</span></h3>${btn('edit:' + m.slot + ':manual', '调整', 'edit')}</div>
      <p class="help">${r.mode === 'axis' ? '第 ' + (U.row + 1) + ' 项 · ' : ''}${esc(short(row.hit))} · ${row.hit.offField ? '后台' : '前台'}</p>
      <div class="stat-grid">${panel}</div>
      ${ice ? `<p class="help">命中前有冰 ${ice.covered}/${ice.hits} 段。${partial ? '无冰 ' + pct(ice.dryCr * 100) + '，有冰 ' + pct(ice.iceCr * 100) + '，面板显示逐段封顶后的平均暴击率。' : ''}本项双冰增加 ${fmt(ice.gain)} 期望伤害。</p>` : ''}
      ${!partial && (p.cr > 100 || p.cr < 0) ? `<p class="help">当前暴击率按 ${pct(row.factors.cr * 100)} 结算。</p>` : ''}
      <a class="more" href="#breakdown">查看伤害乘区 ${ic('right', 15)}</a>`;
  }

  function battle() {
    const { enemy } = U.state;
    const r = current(), res = r.resonances, combat = r.combat;
    const present = key => res.some(a => a.el === key);
    const options = `<div class="effects-list">
      ${toggle('state:combat:resonance', '启用满队共鸣', combat.resonance)}
      ${present('Cryo') ? '<a class="text-btn" href="#aura">冰附着与双冰覆盖设置</a>' : ''}
      ${present('Geo') ? toggle('state:combat:geo', '护盾或月笼 · 已命中', combat.geo) : ''}
      ${present('Dendro') ? toggle('state:combat:dendro1', '已燃烧、原激化或绽放 +30 精通', combat.dendro1) +
        toggle('state:combat:dendro2', '已激化或超、烈绽放 +20 精通', combat.dendro2) : ''}
      ${toggle('state:combat:superconduct', '超导降低物抗 40%', combat.superconduct)}
      ${['cryo', 'geo', 'dendro1', 'dendro2', 'superconduct'].some(k => U.state.combat[k] != null)
        ? btn('autoCombat', '共鸣与状态恢复自动', 'reset') : ''}
    </div>`;
    const types = Object.keys(N.elements).map(el =>
      number('state:enemy:resists:' + el, N.elements[el] + '抗', enemy.resists[el], { min: -500, max: 500, suffix: '%', placeholder: enemy.res })).join('');
    const summary = res.map(x => `<span class="tag">${elIcon(x.el)}${x.name}</span>`);
    if (r.moonsign) summary.push(`<span class="tag">月兆 · ${r.moonsign === 2 ? '满辉' : '初辉'}</span>`);
    if (r.hexerei) summary.push('<span class="tag">魔导秘仪</span>');
    return title('target', '战斗条件', mini('resetEnemy', 'reset', '重置敌人与共鸣设置')) +
      `<div class="fields two">${number('state:enemy:level', '敌人等级', enemy.level, { min: 1, max: 300, step: 1 })}
      ${number('state:enemy:res', '基础抗性', enemy.res, { min: -500, max: 500, suffix: '%' })}</div>
      <div class="fields two spaced">${number('state:tweaks:defShred', '额外减防', U.state.tweaks.defShred, { min: -100, max: 90, suffix: '%', placeholder: '0' })}
      ${number('state:tweaks:ignore', '额外无视防御', U.state.tweaks.ignore, { max: 100, suffix: '%', placeholder: '0' })}</div>
      ${section('resists', '分属性抗性' + (Object.keys(enemy.resists).length ? ' · 已覆盖' : ''), '<p class="help">留空沿用基础抗性，填入 0 也会覆盖。</p><div class="fields two">' + types + '</div>')}
      ${section('resonance', '共鸣与状态', `<div class="tag-list">${summary.join('') || '<small>四人出战后启用元素共鸣</small>'}</div>${options}`, true)}
      ${section('tweaks', '全局增益与修正', `<p class="help">可填负数，对所有招式生效。与角色及装备效果相加。</p>
        ${statsInput('state:tweaks', U.state.tweaks, N.customStats.filter(k => !['defShred', 'ignore'].includes(k)))}
        ${btn('resetTweaks', '清空全局增益', 'reset')}`)}`;
  }

  Object.assign(U, { hero, party, skill, effects, results, battle, factors });
})();
