(() => {
  'use strict';
  const U = globalThis.NahidaUI, N = globalThis.Nahida, D = globalThis.NahidaData;
  const { ic, esc, fmt, pct, sign, diff, unit, avatar, icon, elIcon, title, btn, choice, option, section, current,
    acting, scoreFor, role, short, weaponName } = U;
  function table(head, rows, cls = '') {
    return `<div class="table-scroll"><table class="${cls}"><thead><tr>${head.map(k => '<th>' + k + '</th>').join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody></table></div>`;
  }

  function sourceTable(m) {
    const rows = m.applied.map(entry => {
      const stats = Object.entries(entry.stats).map(([key, value]) =>
        `<span>${N.statNames[key]} <b>${sign(value)}${unit(key)}</b></span>`).join('');
      return `<tr><td>${esc(entry.source)}<small>${esc(entry.label)}</small></td><td><div class="stat-pills">${stats}</div></td></tr>`;
    });
    for (const [key, value] of Object.entries(m.config.overrides)) {
      rows.push(`<tr><td>最终面板锁定</td><td>${N.statNames[key]} 取 ${fmt(value, 2)}${unit(key)}</td></tr>`);
    }
    return table(['提供者与效果', '面板与加成'], rows, 'sources');
  }

  // One operation per row. Its inputs stay inside the expression, so a
  // combined multiplier never appears as another step beside its factors.
  function damageSteps(r) {
    const { hit: h, lead: m, factors: f } = r, p = m.panel;
    const rule = N.reactions[h.reaction], enemy = U.state.enemy;
    const blocks = [], lines = [];
    const term = (label, value, hint = '') =>
      `<span${hint ? ` title="${esc(hint)}"` : ''}>${esc(label)} <em>${esc(value)}</em></span>`;
    // Use only effects retained by the party's non-stacking rules. Replace
    // a percentage with its sources rather than adding an extra subtotal.
    function bonus(key, label, effective = p[key]) {
      if (!U.splitBonuses || m.config.overrides[key] != null || effective !== p[key]) return term(label, pct(effective));
      const sources = m.applied.filter(s => s.stats[key]);
      if (!sources.length) return term(label, pct(effective));
      const parts = sources.map(({ source, label: effect, stats }, index) => {
        const name = source === '圣遗物' || effect === '角色基础' || effect === '角色突破'
          ? effect : source.split(' · ').at(-1);
        const value = stats[key];
        return (value < 0 ? ' − ' : index ? ' + ' : '') + term(name, pct(Math.abs(value)), source + ' · ' + effect);
      });
      return esc(label) + '（' + parts.join('') + '）';
    }
    function attack() {
      const total = fmt(p.atk, 2);
      if (!U.splitBonuses) return total;
      if (m.config.overrides.atk != null) return term('锁定攻击力', total);
      const groups = [];
      for (const [key, label] of [['baseAtk', '白值'], ['atkPct', '百分比攻击'], ['atk', '固定攻击']]) {
        const parts = [];
        for (const { source, label: effect, stats } of m.applied) {
          const value = stats[key];
          if (!value) continue;
          const name = effect === '武器面板' ? source : source === '圣遗物' || effect === '角色基础' ||
            effect === '角色突破' ? effect : source + ' · ' + effect;
          const amount = Math.abs(value);
          const display = key === 'atkPct' ? pct(amount) + '（折合 ' + fmt(p.baseAtk * amount / 100, 2) + '）' : fmt(amount, 2);
          parts.push((value < 0 ? ' − ' : parts.length ? ' + ' : '') + term(name, display));
        }
        if (parts.length) groups.push(`<div>${label}　${parts.join('')}</div>`);
      }
      return groups.join('') + term('最终攻击力', total);
    }
    const step = (label, expression, result, op = '×') => {
      const resultText = op === '+' ? sign(result) : op + fmt(result, 5);
      lines.push(`<div class="factor-row"><strong>${esc(label)}</strong>
        <div class="factor-terms">${expression}</div><b>${resultText}</b></div>`);
    };
    const mixed = f.transform && !f.onlyReaction && f.procs > 0;
    const sharedRes = mixed && h.element === h.reactionElement;
    function block(name, expected) {
      const header = mixed ? `<h4>${name}<span>期望 ${fmt(expected, 2)}</span></h4>` : '';
      blocks.push(`<div class="factor-grid">${header}${lines.join('')}</div>`);
      lines.length = 0;
    }
    function resistance(el, effective, factor) {
      const base = N.num(enemy.resists[el], enemy.res);
      const name = N.elements[el] + '抗';
      const items = [term('基础', pct(base))];
      if (p.shred) items.push(bonus('shred', '全抗降低'));
      if (p[el + 'Shred']) items.push(bonus(el + 'Shred', name + '降低'));
      step(name + (sharedRes ? ' · 两项共用' : ''), items.join(' − ') +
        (items.length > 1 ? ' = ' + term('实际', pct(effective)) : ''), factor);
    }
    function critical(rate, damage, transform = false) {
      const cr = transform ? 'transformCr' : 'cr', cd = transform ? 'transformCd' : 'cd';
      const raw = p[cr];
      const capped = raw < 0 || raw > 100;
      const ice = !transform && r.aura;
      const chance = ice && ice.fraction > 0 && ice.fraction < 1
        ? term('逐段暴击率', '（' + pct(ice.iceCr * 100) + ' × ' + ice.covered + ' + ' +
          pct(ice.dryCr * 100) + ' × ' + (ice.hits - ice.covered) + '）÷ ' + ice.hits + ' = ' + pct(rate * 100))
        : capped ? term('暴击率', pct(raw) + ' → ' + pct(rate * 100)) : bonus(cr, '暴击率');
      step(transform ? '剧变暴击期望' : '暴击期望', '1 + ' + chance + ' × ' + bonus(cd, '暴击伤害', Math.max(0, p[cd])),
        1 + rate * damage);
    }
    function additions(key, label, amount) {
      if (!amount) return;
      const sources = m.applied.filter(s => s.stats[key]);
      const expression = sources.map(s => {
        const effect = s.source + ' · ' + s.label;
        return sources.length === 1 ? esc(effect) : term(effect, sign(s.stats[key]));
      }).join(' ');
      step(label, expression, amount, '+');
    }
    const reactionTerms = '1 + ' + term('精通收益', pct(f.mastery * 100)) + ' + ' + bonus('reaction', '反应专属增伤');
    const coefficient = term('反应系数', fmt(f.multiplier, 3));
    const level = term('等级基数', fmt(f.levelFactor, 3));
    function reactionSteps() {
      const stacked = h.reaction === 'stellarConduct' && h.stacks > 0;
      step('反应基础系数', stacked ? '1.4 + 0.05 × ' + term('极星辉域', h.stacks + ' 层') : esc(rule.name), f.multiplier);
      if (f.special) {
        const kind = h.reaction.startsWith('lunar') ? '月曜' : '星烁';
        step(kind + '基础提升', '1 + ' + bonus('specialBase', '基础伤害提升'), Math.max(0, 1 + p.specialBase / 100));
      }
      step('反应增伤', reactionTerms, f.reactionBonus);
    }

    if (!f.onlyReaction) {
      for (const [key, value] of Object.entries(f.contribution)) {
        const extra = p[key + 'Rate'];
        const rate = extra ? '（' + term('技能倍率', pct(N.num(h.rates[key]))) + ' + ' + bonus(key + 'Rate', '倍率加算') + '）'
          : pct(h.rates[key]);
        const panel = key === 'atk' ? attack() : fmt(p[key], 2);
        step(N.statNames[key] + '倍率', panel + ' × ' + rate, value, '+');
      }
      if (h.rates.flat) step('固定基础值', '技能固定伤害', h.rates.flat, '+');
      if (f.power !== 1) {
        const boosts = m.applied.filter(s => s.stats.power);
        step('倍率独立提升', boosts.map(s => '（1 + ' + term(s.label, pct(s.stats.power)) + '）').join(' × '), f.power);
      }
      if (f.special) reactionSteps();
      additions(f.special ? 'specialFlat' : 'flat', f.special ? '专属附加' : '每段伤害附加', f.flat);
      if (rule.type === 'amplify' && f.procs) {
        const plain = f.hits - f.procs;
        const segments = (plain ? term('未触发', plain + ' 段') + ' + ' : '') +
          (f.hits > 1 ? term('触发', f.procs + ' 段') + ' × ' : '');
        step(rule.name + (f.hits > 1 ? ' · 分段合计' : '增幅'), segments + coefficient + ' × （' + reactionTerms + '）',
          plain + f.procs * f.amplification);
      } else {
        if (f.hits > 1) step('命中段数', '每段基础伤害相同', f.hits);
        if (rule.type === 'add' && f.procs) {
          const times = f.hits > 1 ? term('触发', f.procs + ' 次') + ' × ' : '';
          step(rule.name + '附加', times + level + ' × ' + coefficient + ' × （' + reactionTerms + '）', f.additive * f.procs, '+');
        }
      }
      if (!f.special) {
        const bonuses = [['dmg', '通用增伤'], [h.element, N.elements[h.element] + '伤'],
          [h.kind, N.kinds[h.kind] + '增伤']];
        if (h.element !== 'Physical') bonuses.push(['elemental', '全元素增伤']);
        const terms = bonuses.filter(([key]) => p[key]).map(([key, label]) => bonus(key, label));
        if (terms.length) step('伤害加成', '1 + ' + terms.join(' + '), f.bonus);
        step('敌人防御', [term('角色', 'Lv.' + m.level), term('敌人', 'Lv.' + enemy.level),
          bonus('defShred', '减防', Math.min(90, p.defShred)), bonus('ignore', '无视防御', N.clamp(p.ignore, 0, 100))].join(' · '), f.def);
      }
      resistance(f.special ? h.reactionElement : h.element, f.normalRes, f.res);
      critical(f.cr, f.cd);
      if (f.elevation !== 1) step('擢升', '1 + ' + bonus('elevation', '擢升加成'), f.elevation);
      block('技能直伤', r.direct);
    }
    if (f.transform && f.procs) {
      step('等级基数', '角色 Lv.' + m.level, f.levelFactor, '');
      reactionSteps();
      additions('transformFlat', '剧变附加', p.transformFlat);
      if (f.procs > 1) step('反应触发次数', esc(rule.name), f.procs);
      if (!sharedRes) resistance(h.reactionElement, f.transformRes, N.resist(f.transformRes));
      if (f.tcr) critical(f.tcr, f.tcd, true);
      block('剧变伤害 · ' + rule.name, r.extra);
    }
    if (!f.special && h.reaction !== 'none' && !f.procs) {
      blocks.push(`<p class="help">${rule.name}触发 0 次，本招未计入反应伤害。</p>`);
    }
    return blocks.join('');
  }

  function breakdown() {
    const r = current(), m = r.lead, h = r.hit;
    const score = scoreFor(), b = acting(), mode = b.mode === 'axis';
    const note = i => mode && b.axis[i].skill !== 'custom' && b.axis[i].name || '';
    const member = U.result.members.length > 1 ? U.select('ui:actorSlot', '查看角色', m.slot,
      U.result.members.map(a => option(a.slot, m.slot, a.name)).join('')) : '';
    const selector = mode ? choice('ui:row', '查看招式', U.row,
      score.rows.map((a, i) => option(i, U.row, [i + 1, note(i), short(a.hit)].filter(Boolean).join(' · '))).join('')) : '';
    const rows = score.rows.map((a, i) =>
      `<tr><td>${mode ? i + 1 + ' · ' : ''}${esc(a.hit.label)}<small>${note(i) ? esc(note(i)) + ' · ' : ''}${N.elements[a.hit.element]} · ${N.reactions[a.hit.reaction].name}</small></td>
        <td>${a.hit.hits} × ${a.count}</td><td>${fmt(a.direct)}</td><td>${fmt(a.extra)}</td>
        <td>${fmt(a.total)}</td><td>${U.result.total ? pct(a.total / U.result.total * 100) : '—'}</td></tr>`);
    const tools = `<div class="actions">${U.toggle('ui:splitBonuses', '按来源拆分', U.splitBonuses)}${member}${selector}</div>`;
    return title('layers', '伤害乘区', tools) +
      `<div class="breakdown-name">${elIcon(h.element)}<h3>${m.display} · ${esc(h.label)}</h3>
        <span class="tag">${N.reactions[h.reaction].name}</span><b>单次期望 ${fmt(r.expected, 2)}</b></div>
      ${h.locked ? '<p class="notice">此项未解锁。以下乘区仅供参考，本项不计入总伤害。</p>' : ''}
      ${!score.enabled ? '<p class="notice">此角色仅提供增益。下列数值为单次预览，计入全队的次数为 0。</p>' : ''}
      ${damageSteps(r)}
      ${section('row-table-' + m.id, m.display + ' · 各招伤害与占比', table(['招式', '段数 × 次数', '单次直伤', '单次剧变', '合计期望', '占全队'], rows) +
        '<p class="help">占比以全队期望为分母。增幅与激化并入直伤，剧变另计。</p>', mode)}
      ${section('source-table', '属性与增益来源', `<p class="help">面板先汇总固定加成，再处理属性转换和技能加成。表中包括当前持有的其他类型增益，只有匹配本招的部分进入上方乘区。锁定面板以手动值为准。</p>${sourceTable(m)}`)}
      <div class="end-note">结果按当前条件估算，持续伤害、附魔和命中次数请按实战调整。<a href="#guide">查看计算范围 ${ic('right', 14)}</a></div>`;
  }

  function variantRows() {
    const s = N.snapshot(U.state), r = U.result, category = U.compare;
    const rows = [];
    if (category === 'saved') {
      for (const [i, item] of U.saved.entries()) {
        const { main, support, total, duration, dps, mainDps, rotation } = N.calculate(item.state);
        rows.push({ item, index: i, title: esc(item.name) + (item.state.combat.liyue ? ' · 璃月加强' : ''), subtitle: item.state.party.filter(Boolean).map(id => D.characters[id].display).join(' · '),
          score: { main, support, total, duration, dps, mainDps, status: U.rotationStatus(rotation) }, action: btn('load:' + i, '载入', '', 'outline-btn') });
      }
      return rows;
    }
    const id = s.party[U.compareSlot || 0], b = s.builds[id], c = D.characters[id], weapon = D.weapons[b.weaponId];
    const optimize = !!r.plan && category !== 'stats' && U.compareOptimized;
    const add = (label, subtitle, action = '') => {
      const score = optimize ? N.calculate(s) : N.calculateFixed(s, r.plan);
      const summary = optimize ? score.plan.mains.map(U.mainLabel).join(' / ') + ' · ' + score.plan.used + ' 条' : '';
      rows.push({ title: label, subtitle, score: { main: score.main, support: score.support, total: score.total,
        personal: score.members.find(m => m.id === id).total, status: U.rotationStatus(score.rotation),
        duration: score.duration, dps: score.dps, mainDps: score.mainDps }, action, summary });
    };
    if (category === 'cons') {
      for (let i = 0; i <= c.constellations.length; i++) {
        b.cons = i;
        add(i + ' 命', esc(c.constellations[i - 1]?.[0] || '初始'), btn('useCons:' + i, '应用', '', 'outline-btn'));
      }
    } else if (category === 'refine') {
      for (let i = 1; i <= (weapon.refinements.length || 1); i++) {
        b.refinements[b.weaponId] = i;
        add('精炼 ' + i + ' 阶', esc(weapon.name), btn('useRefine:' + i, '应用', '', 'outline-btn'));
      }
    } else if (category === 'weapons') {
      for (const w of Object.values(D.weapons).filter(x => x.type === c.type)) {
        const original = { ...b };
        N.setWeapon(b, w.id);
        const level = b.weaponLevel;
        const label = icon('items', w.icon, 'table-weapon') + esc(weaponName(w)) + U.version(w);
        add(label, `Lv.${level} · 精炼 ${N.refinementFor(w, b.refinements[w.id])} 阶`, btn('useWeapon:' + w.id, '应用', '', 'outline-btn'));
        Object.assign(b, original);
      }
      rows.sort((a, b) => b.score.total - a.score.total);
    } else if (category === 'stats') {
      // 增伤杯与攻击杯的主属性数值相同，仅在对比时按一条攻击百分比折算。
      const reference = { ...N.rollValues, dmg: N.rollValues.atkPct };
      for (const [key, value] of Object.entries(reference)) {
        const original = b.buffs[key] || 0;
        b.buffs[key] = original + value;
        add(U.subLabel(key) + ' +' + value + unit(key), '');
        b.buffs[key] = original;
      }
      rows.sort((a, b) => b.score.total - a.score.total);
    }
    return rows;
  }
  function compareDps(variants) {
    const axes = variants.filter(v => v.score.duration);
    if (U.result.duration) axes.unshift({ title: U.state.combat.liyue ? '当前配置 · 璃月加强' : '当前配置', index: -1, score: U.result });
    const base = axes.find(v => U.dpsBase && v.item === U.dpsBase) || axes[0];
    if (!base) return '<p class="help">切到「自定义轴」，填好整轮用时并保存方案，即可对比秒伤。</p>';
    const rows = axes.sort((a, b) => b.score.dps - a.score.dps).map(v => {
      const { score: s } = v;
      const state = v.item?.state ?? U.state;
      const team = state.party.filter(Boolean).map(id => esc(D.characters[id].display) + state.builds[id].cons + '命').join(' · ');
      const delta = s.dps - base.score.dps;
      const color = Math.abs(delta) < 1e-6 ? '' : delta > 0 ? 'positive' : 'negative';
      return `<tr><td>${v.title}<small>${team}</small>${s.status ?? U.rotationStatus(s.rotation)}</td><td>${s.duration} 秒</td>
        <td><b>${fmt(s.dps)}</b></td><td class="${color}">${sign(delta)}</td>
        <td class="${color}">${v === base ? '基准' : diff(s.dps, base.score.dps)}</td>
        <td>${fmt(s.mainDps)}</td><td>${fmt(s.support / s.duration)}</td><td>${fmt(s.total)}</td>
        <td>${v === base ? '' : btn('dpsBase:' + v.index, '设为基准', '', 'text-btn')} ${v.action || ''}</td></tr>`;
    });
    const baseEnemy = base.item?.state.enemy ?? U.state.enemy;
    const mismatch = axes.some(v => {
      const enemy = v.item?.state.enemy ?? U.state.enemy;
      return enemy.level !== baseEnemy.level || Object.keys(N.elements).some(el =>
        (enemy.resists[el] ?? enemy.res) !== (baseEnemy.resists[el] ?? baseEnemy.res));
    });
    return `<p class="help">按各自的全队期望 ÷ 轴长降序排列。对照基准为「${base.title}」。单次技能仅在「总伤害」中显示。</p>
      ${mismatch ? '<p class="notice">部分方案的敌人等级或抗性不同，比较时请核对战斗条件。</p>' : ''}
      ${table(['方案与命座', '轴长', '全队 DPS', 'DPS 差', '相对基准', '主 C DPS', '队友 DPS', '全队总伤害', ''], rows, 'variants')}`;
  }

  function comparison() {
    const current = U.result;
    const tabs = { saved: '已保存方案', cons: '命之座', weapons: '武器', refine: '精炼', stats: '词条收益' };
    const notes = {
      saved: '与当前方案对比，保留每份方案的队伍、战斗条件和技能设置。',
      cons: '此表固定当前手法，只改变命座。瓦雷莎二命等会改变手法的命座，请分别配置并保存各自的轴，再到「已保存方案 → 跨轴 DPS」比较。',
      weapons: '保留套装，替换武器。四星武器默认满精炼，其他武器默认精炼 1 阶。手动设置的精炼和触发条件优先。',
      refine: '只改变已装备武器的精炼等级，层数和触发开关不变。',
      stats: '只给所选角色增加一条参考词条，保持配装和锁定面板不变。全队期望包含由该属性换算的辅助增益。通用增伤按一条攻击百分比等值折算，仅用于比较，不参与圣遗物分配。'
    };
    if (!U.state.party[U.compareSlot]) U.compareSlot = 0;
    const queenCompare = U.compare === 'cons' && !U.compareSlot && !!current.rotation;
    if (queenCompare) notes.cons = '六命使用独立的主动连段，其余命座使用原动作。按各自轴长比较全队 DPS，强化裁三的耗时可在主动轴修改。';
    else if (!U.compareSlot && N.queenActions.rotationTeam(U.state.party)) {
      notes.cons = '逐击轴只计算已录入的命中。要比较包含六命强化裁三的连段，请返回计算，在「队伍配置」点「使用主动技能轴」。';
    }
    const canOptimize = current.plan && ['cons', 'refine', 'weapons'].includes(U.compare);
    const optimal = canOptimize && U.compareOptimized;
    if (canOptimize) notes[U.compare] += optimal ? ' 每行按相同预算和部位锁定分别优化。'
      : ' 表内固定当前主副词条，应用改动后会重新分配。';
    const members = current.rows[0].team.map(m => option(m.slot, U.compareSlot, role(m.slot) + ' · ' + m.display)).join('');
    const variants = variantRows();
    const saved = U.compare === 'saved';
    const personal = !saved && U.compareSlot;
    const hasAxis = current.duration || variants.some(item => item.score.duration);
    const byDps = saved && (U.metric ? U.metric === 'dps' : hasAxis);
    const rows = byDps ? [] : variants.map(item => {
      const score = item.score;
      const metric = queenCompare ? 'dps' : 'total';
      const delta = score[metric] - current[metric];
      const color = Math.abs(delta) < 1e-6 ? '' : delta > 0 ? 'positive' : 'negative';
      return `<tr><td>${item.title}${item.subtitle ? `<small>${item.subtitle}</small>` : ''}${score.status}</td>
        ${optimal ? `<td>${item.summary}</td>` : ''}
        <td>${fmt(queenCompare ? score.mainDps : score.main)}</td><td>${queenCompare ? fmt(score.duration, 2) : fmt(personal ? score.personal : score.support)}</td>
        <td><b>${fmt(score[metric])}</b></td><td class="${color}">${sign(delta)}</td>
        <td class="${color}">${diff(score[metric], current[metric])}</td><td>${item.action || ''}</td></tr>`;
    });
    const columns = queenCompare ? ['女皇 DPS', '轴长（秒）', '全队 DPS', 'DPS 差'] :
      ['主 C 期望', personal ? scoreFor(U.compareSlot).name + '期望' : '队友合计', '全队期望', '伤害差'];
    const content = rows.length ? table(['配置', ...(optimal ? ['主 C 沙 / 杯 / 冠'] : []), ...columns, '相对当前', ''], rows, 'variants')
      : `<div class="empty-state">${ic('bookmark', 34)}<h3>还没有对照方案</h3><p>保存当前配置，换一把武器或更换队友后再来对比。</p>
        ${btn('save', '保存当前方案', 'bookmark', 'primary-btn')}</div>`;
    return `<div class="page-heading"><h2>方案对比</h2><a class="text-btn" href="#calc">返回计算 ${ic('right', 16)}</a></div>
      <div class="panel compare-panel">
        <div class="compare-header"><div class="saved-party">${current.rows[0].team.map(m => avatar(m, 'mini-avatar')).join('')}
          <span>${queenCompare ? '当前全队 DPS' : '当前全队期望'}</span><strong>${fmt(queenCompare ? current.dps : current.total)}</strong></div>
          ${btn('library', '管理方案', 'folder', 'outline-btn')}</div>
        <div class="compare-tools">${U.seg(tabs, U.compare, 'compare', '比较内容')}
          ${!saved ? U.select('ui:compareSlot', '对照角色', U.compareSlot, members) : ''}</div>
        ${canOptimize ? U.toggle('ui:compareOptimized', '各方案分别优化主 C 词条', U.compareOptimized) : ''}
        ${saved ? U.seg({ dps: '跨轴 DPS', total: '总伤害' }, byDps ? 'dps' : 'total', 'metric', '比较指标') : ''}
        ${byDps ? compareDps(variants) : `<p class="help">${notes[U.compare]}</p>${content}`}
        ${byDps ? btn('save', '保存当前方案', 'bookmark', 'outline-btn') : ''}</div>`;
  }

  function guide() {
    const characters = Object.values(D.characters), weapons = Object.values(D.weapons);
    const links = [
      ['Nanoka · 角色、武器、圣遗物', 'https://gi.nanoka.cc/'],
      ['KQM · 角色配装', 'https://keqingmains.com/'],
      ['Genshin.gg · 武器与套装推荐', 'https://genshin.gg/builds/'],
      ['KQM · 五星副词条均值', 'https://compendium.keqingmains.com/'],
      ['KQM · 圣遗物强化规则', 'https://keqingmains.com/misc/artifacts/'],
      ['强度研究院 · 词条分配', 'https://cs.gensri.wiki/study/'],
      ['米游社 · V7.2 伤害计算解析', 'https://www.miyoushe.com/ys/article/80099828'],
      ['KQM · 直伤与元素反应', 'https://library.keqingmains.com/combat-mechanics/damage/damage-formula'],
      ['KQM · 月曜反应', 'https://keqingmains.com/misc/lunar-reactions/'],
      ['KQM · 班尼特六命实测', 'https://library.keqingmains.com/evidence/characters/pyro/bennett'],
      ['KQM · 纳西妲', 'https://library.keqingmains.com/characters/dendro/nahida'],
      ['KQM · 菲谢尔', 'https://library.keqingmains.com/evidence/characters/electro/fischl'],
      ['KQM · 菲谢尔伤害类型', 'https://keqingmains.com/fischl/'],
      ['KQM · 诺艾尔', 'https://library.keqingmains.com/characters/geo/noelle'],
      ['KQM · 久岐忍', 'https://library.keqingmains.com/evidence/characters/electro/kuki-shinobu'],
      ['KQM · 重云', 'https://library.keqingmains.com/evidence/characters/cryo/chongyun'],
      ['KQM · 可莉', 'https://library.keqingmains.com/characters/pyro/klee'],
      ['KQM · 柯莱', 'https://library.keqingmains.com/evidence/characters/dendro/collei'],
      ['KQM · 刻晴', 'https://library.keqingmains.com/characters/electro/keqing'],
      ['KQM · 莫娜', 'https://library.keqingmains.com/characters/hydro/mona'],
      ['米游社 · 沃雅妮莎', 'https://www.miyoushe.com/ys/article/78353018'],
      ['原神 Wiki · 奥黛塔', 'https://wiki.biligame.com/ys/奥黛塔/攻略'],
      ['原神 Wiki · 赛诺', 'https://wiki.biligame.com/ys/赛诺/攻略'],
      ['梅信心 · 莱欧斯利', 'https://meropide.com/chs/characters/莱欧斯利/'],
      ['BitTopup Wiki · 洛恩', 'https://wiki.bittopup.com/zh-CN/genshin/characters/10000129'],
      ['HoYoWiki · 反应系数', 'https://wiki.hoyolab.com/pc/genshin/entry/5654'],
      ['强度研究院 · 等级系数', 'https://www.gensri.wiki/wiki/'],
      ['梅信心 · 星烁反应', 'https://meropide.cn/chs/reference/伤害公式/'],
      ['挽昼计算器 · 原项目', 'https://github.com/qhuwa/sunbringer-calculator']
    ];
    return `<div class="page-heading"><h2>公式说明</h2><a class="text-btn" href="#calc">返回计算 ${ic('right', 16)}</a></div>
      <div class="guide-grid">
      <section class="panel prose">${title('users', '计算范围')}
        <p>在「角色技能」切换出招角色。每招按该角色的等级、天赋、命座、配装、反应和当次可获得的增益计算。切换编辑对象会保留主 C 和全队装备。关闭队友的「计入伤害」可只保留辅助效果。</p>
        <div class="formula">个人期望 = Σ（单招期望 × 次数）<br>全队期望 = 主 C 期望 + 各队友期望之和</div>
        <p>单招模式每人计一次。只要有一名计入伤害的角色使用自定义轴，全队就按同一轴长计算 DPS。手填轴的四人出招顺序独立，后台攻击可与前台动作同时发生。协同攻击、持续伤害和反应请按实际触发次数填写，避免重复录入。</p>
        <h3>女皇主动技能轴</h3>
        <p>女皇主 C，队友为达妮卡、阿罗夏和奥黛塔或迪奥娜时，可在「队伍配置」开启。编辑首轮、后续轮的动作、占场和首击延迟，可单独设置第 2 轮。按整队时间自动展开命中和协同，检查技能与切人冷却、封存进度、开大时的能量。原逐击轴保留。另存展开结果后可在「我的方案」重新载入逐击编辑。</p>
        <p>「当前轴无视回能」只跳过能量检查。「自动排轴 · 无视回能」比较队友出场顺序、开大组合与女皇连段。按当前配装和轮数计算全队 DPS，保留冷却、护持和解封检查。候选使用首轮和一套后续动作，5A 默认估计 3.2 秒。可点「另存此轴」保留当前动作，或应用后关闭无视回能检查循环。</p>
        <p>极星辉域和双冰共鸣分开结算。开域后每 4 秒按上一段内有效冰、雷附着次数更新层数，女皇「未挽的悼亡」额外加 1 层，最多 12 层。反应刷新 6 秒持续时间。候选逐轮显示女皇 Q 的辉域层数，自动模拟时另列命中前有冰的次数。手录逐击轴按填写的层数计算。</p>
        <p>默认空能量开局，全队西风每轮按一次成功触发估计。达妮卡的「切入 · 护持之志」已含自动护持的动作时间，后面直接接 Q。回能按微粒到账时的前台角色分配，固定回能不乘充能效率。展开「回能假设与逐次记录」可查看每次充满的时刻与来源。额外预演只检查循环，若有缺口，DPS 仍按计划动作计算。</p>
        <h3>单次技能和自定义轴</h3>
        <p>伤害条目来自天赋倍率表。混合属性同击相加，倍率不同的分段分别选择。持续伤害、命中段数和实际反应次数请按战况填写。没有伤害倍率的治疗、护盾和纯辅助技能不作为攻击。</p>
        <p>部分固有天赋和命座的独立伤害可单独选择。固定倍率列在「固有天赋与命座」中。跟随天赋等级的追加攻击列在对应天赋下，例如神里绫华的小型霜见雪关扉。解锁条件不满足时保留条目，按零伤害结算。随机追击按实际触发次数填写。</p>
        <p>倍率旁会显示实际的增伤类型。例如神里绫人的瞬水剑随战技等级变化，适用普通攻击增伤。可展开「倍率与单招修正」手动调整。</p>
        <p>普通武器攻击可自动跟随彼岸蝶舞、靖妖傩舞等状态和队友附魔。多个附魔冲突时会提示手动指定。雷电将军的梦想一心等有独立倍率的强化攻击，请选对应天赋下的招式。</p>
        <p>自定义轴逐项相加，伤害属性、前后台、反应和单招修正逐项保存。触发条件默认共用。首次启用「本招独立触发条件」会复制当前各角色和装备的条件，重新开启会保留之前的独立设置。配装与敌人参数仍为全轴共用。</p>
        <p>在「我的方案」点击「内置示例」，可载入完整六轮或单轮。瓦雷莎超载有杜林、班尼特和迪希雅队。莱欧斯利星超导的强化普攻第三、五段和天辉·凌跃拳按星超导直伤结算。第四段拆为两击，尼可一命的协同伤害归触发角色。</p>
        <h3>跨轴比较 DPS</h3>
        <p>给每个命座分别排轴，在「队伍增益」填入包含切人的整轴用时，点「保存方案」。打开「方案对比 → 已保存方案 → 跨轴 DPS」，可在任一行设为基准。快捷对比可直接在计算页「设为基线」，两边都是自定义轴时按秒伤比较。「命之座」页固定同一套动作。</p>
        <h3>自动触发</h3>
        <p>新加入的四星角色默认满命，五星角色默认零命。四星武器默认取最高可用精炼，其他武器默认精炼 1 阶。已保存的命座和手动精炼优先。</p>
        <p>已解锁的突破天赋、魔女课业和特殊强化默认开启。两名已完成课业的魔导角色同时入队后启用魔导秘仪。可在「队伍增益」逐项关闭，或恢复自动。</p>
        <p>满足配队、前后台和技能限制时，可提前准备的叠层默认满层。血量、击杀、随机效果等请按实战调整。满辉默认优先采用出招角色的战技或爆发，未确定时采用队伍顺序靠后的非月兆施法者，可手动指定或关闭。</p>
        <p>全队轴长默认 ${N.defaultDuration} 秒。按线性增长估算，先对增长阶段的起点和终点取平均，剩余时间按满值加权。轴长短于叠满时间时只计实际增长部分。四风原典按 16 秒到 4 层，默认平均约 ${fmt(N.averageBuff(4, 16), 2)} 层。夜兰的「妙转随心」默认平均增伤约 ${pct(N.averageBuff(50, 14, 1))}。</p>
        <p>在「队伍增益」开启「增益直接满层」后，满足条件的角色、武器和圣遗物自动增益从一开始就取满值。手动设定的层数和开关优先，关闭满层模式后恢复按原轴长加权。</p>
        <p>自定义轴的秒伤估算为全队期望总伤害除以全队轴长。手填逐击轴需要自行计入切人和辅助技能用时，核对冷却、快照和能量循环。</p>
        <p>在「队伍配置 → 冰附着模拟」选择「按轴模拟」后，全队按命中时刻共用一个目标。先按冰底判定双冰，再检查附着冷却和冰雷消耗。1U 初次附着留下 0.8U，9.5 秒自然衰减。超导按 1 比 1 消耗，触发元素的余量不留底。星超导直伤默认不附着。手填轴的触发次数与辉域层数沿用招式设置，主动轴按附着和触发事件更新。</p>
        <p>瓦雷莎 0 命配 2 命杜林为推算轴，不限制回能，六轮共 18 次小 Q。2 命杜林队录像中瓦雷莎为 2 命，打了 35 次小 Q。班尼特队录像保留了 15 次小 Q 和中途换人。各段按命中顺序预设独立增益，改动顺序、次数或命座后需手动复核。打不出擦伤时将「下坠期间伤害」设为 0 次。</p>
        <h3>手动补充效果</h3>
        <p>可在角色配置中检查已计入的天赋和装备效果。没有自动结算的特殊命座、额外伤害和武器独立攻击，可添加自定义倍率条目或手动增益。锁定战斗面板后，该项以手动值为准。</p>
        <p>同名不可叠加的团队增益按对应属性保留最高值。百分比输入用百分点，填写 15 表示增加 15%。</p>
      </section>
      <section class="panel prose">${title('spark', '装备与圣遗物')}
        <h3>角色定位</h3>
        <p>主 C 和队友分别记忆武器、套装和词条。缺少第二种定位资料的角色共用一套推荐。配置页列出理由和攻略，资料不足时标明推定。推荐按常见玩法选择，换队时请留意同套增益能否叠加。</p>
        <h3>主 C 自动分配</h3>
        <p>保留指定套装，五星 +20 生之花和死之羽固定。时之沙、空之杯、理之冠可分别锁定。搜索以当前单招或整条轴的期望伤害为目标，包含增益换算、反应和每一项的暴击率上限。不会额外要求充能循环。</p>
        <p>五件合计默认 35 条有效副词条，包含初始词条和强化次数。副属性不能与同件主属性重复，每件最多四种副属性，共五次强化。面板锁定或属性封顶时，只计能带来收益的部分。点击「逐件分配示例」可核对各件。</p>
        ${table(['副属性', '五星平均单条'], Object.entries(N.rollValues).map(([key, value]) =>
          `<tr><td>${U.subLabel(key)}</td><td>${value.toFixed(2)}${unit(key)}</td></tr>`))}
        <p>「手动填写」保留个人输入，「转为手动微调」将自动结果写入手动面板。队友使用各自的手动面板，旧版存档也沿用手填值。</p>
      </section>
      <section class="panel prose">${title('layers', '普通技能伤害')}
        <div class="formula">期望 =（属性 × 倍率 × 大权 + 附加 + 激化）× 增伤 × 防御 × 抗性 × 暴击期望 × 增幅 × 擢升</div>
        <p>攻击白值来自角色和武器。攻击、生命与防御都先应用百分比，再加固定项。倍率可同时取攻击、生命、防御和精通。大权独立相乘，仅作用于倍率部分。普通伤害附加与激化不乘大权。</p>
        <p>增伤合计包含适用的元素或物理、招式和通用加成。暴击期望 = 1 + 暴击率 × 暴击伤害，暴击率按 0 至 100% 结算。</p>
        <h3>抗性与防御</h3>
        <p>扣除减抗后，若 R 小于 0，抗性乘区取 1 − R/2。若 R 低于 75% 且非负，取 1 − R。其余取 1/(1 + 4R)。</p>
        <p>防御乘区 =（角色等级 + 100）÷［角色等级 + 100 +（敌人等级 + 100）×（1 − 减防）×（1 − 无视防御）］。减防上限 90%，无视上限 100%。</p>
        <h3>增幅与激化</h3>
        <p>设 M 为元素精通，L 为触发者等级对应的反应基础值。水蒸发和火融化为 2 倍，火蒸发和冰融化为 1.5 倍，再乘 1 + 2.78M/(M + 1400) + 对应反应增伤。</p>
        <p>超激化和蔓激化分别加上 1.15 或 1.25 × L ×［1 + 5M/(M + 1200) + 对应反应增伤］，仅对实际触发段生效。</p>
      </section>
      <section class="panel prose">${title('spark', '剧变与月星伤害')}
        <p>剧变按反应的伤害属性独立计算抗性，通常不暴击，不吃常规防御和增伤。一次攻击可同时产生技能直伤与剧变，勾选「仅计剧变」即可排除直伤。</p>
        <div class="formula">每次剧变 =［L × 系数 ×（1 + 16M/(M + 2000) + 剧变增伤）+ 剧变附加］× 对应抗性</div>
        <p>燃烧 0.25，扩散 0.6，超导 1.5，感电和绽放 2，超载 2.75，碎冰、超绽放和烈绽放 3。扩散请指定实际吸收元素。</p>
        <p>月曜与星烁逐人结算天赋直伤，排除需要多位触发者共同排序的反应伤害。月感电、月绽放、月结晶的系数分别为 3、1、1.6。星扩散直伤系数为 1，星超导直伤按极星辉域层数取 1 或 1.4 + 0.05 × 层数，最多 2。</p>
        <p>满辉时可选择最近施放战技或爆发的非月兆角色，按其当前面板估算月曜增伤，上限 36%。每次只采用一位角色的增益。</p>
        <p>能触发星超导的队伍，可在普通冰、雷和物理伤害条目中勾选极星辉域。冰雷增伤零层为 20%，其余为 28% + 每层 1%，最多 40%。领域的 40% 物理减抗与超导减抗按一份计入。</p>
        <div class="formula">月星直伤 =［倍率部分 × 反应系数 ×（1 + 基础提升）×（1 + 6M/(M + 2000) + 专属增伤）+ 专属附加］× 暴击 × 抗性 × 擢升</div>
      </section>
      <section class="panel prose">${title('detail', '数据与来源')}
        <p>安娜丝塔夏、达妮卡及专武银昼、春潮使用 Nanoka ${D.live} 正式服数据。其余数据以 ${D.base} 正式版为基础，另有 ${characters.filter(c => c.preview).length} 个角色和 ${weapons.filter(w => w.preview).length} 把武器使用 ${D.preview} 数据，标为预览。</p>
        <p>「队伍配置」中的「璃月加强」独立使用 ${D.preview} 测试服数据，默认关闭。启玄角色包括${Object.keys(D.liyue).map(id => D.characters[id].display).join('、')}。合仪按当前配队及手动条件判定，不自动推算技能时间或消耗层数。</p>
        <p>共 ${characters.length} 个角色与形态、${fmt(characters.reduce((n, c) => n + c.hits.length, 0))} 个可选伤害条目、${weapons.length} 把有面板的武器和 ${Object.keys(D.artifacts).length} 套两件或四件套。旅行者与奇偶的各元素形态分别列出。未收录特殊射击玩法、外观与单件套装。</p>
        <p>计算保留未取整的属性与倍率，页面四舍五入。角色 1 至 90 级按等级表，95、100 级反应值按 1,561.47 和 1,674.81 计算。</p>
        <div class="source-links">${links.map(([label, url]) => `<a href="${url}" rel="noopener" target="_blank">${label} ${ic('external', 14)}</a>`).join('')}</div>
        <p>非官方工具。原神相关名称和图标归原权利方所有。队伍、技能轴和方案仅保存在当前浏览器。</p>
      </section></div>`;
  }
  Object.assign(U, { breakdown, sourceTable, comparison, guide });
})();
