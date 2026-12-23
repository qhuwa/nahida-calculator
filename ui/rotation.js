(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData, U = globalThis.NahidaUI;
  const { btn, mini, fmt, pct, section, number, choice, select, seg, toggle, avatar, esc } = U;
  const { skills, actors, rotationTeam } = N.queenActions;
  const seconds = ms => fmt(ms / 1000, 3) + 's';
  const name = id => D.characters[id]?.display || '等待';
  const amount = x => x === Infinity ? '缺少产球' : pct(Math.ceil(x * 100 - 1e-8) / 100);
  const duration = actions => actions.reduce((sum, a) => sum + a.seconds * a.count, 0);
  const label = key => (skills[key].id ? name(skills[key].id) + ' · ' : '') + skills[key].label;

  function sequence(rows) {
    const steps = [], parts = [];
    const names = { queenE: '长E', queenCatch: '接球', queenSix: '强化裁三', queenX1: '裁1', queenX2: '裁2', queenX3: '裁3',
      odetteX: 'E', danicaGuard: '护持', dionaE: '长E', dionaTap: '短E', alyoshaHold: '长E' };
    for (const a of rows) {
      if (steps.at(-1)?.key === a.key && a.key !== 'wait') steps.at(-1).count += a.count;
      else steps.push({ ...a });
    }
    for (const a of steps) {
      const id = skills[a.key].id;
      const action = a.key === 'wait' ? (a === steps.at(-1) ? '等冷却 ' : '等切人 ') + fmt(a.seconds, 3) + 's'
        : names[a.key] || (a.key.at(-2) === 'N' ? a.key.at(-1) + 'A' : a.key.at(-1));
      const text = action + (a.count > 1 ? '×' + a.count : '');
      if (id && parts.at(-1)?.id === id) parts.at(-1).actions.push(text);
      else parts.push({ id, actions: [text] });
    }
    return parts.map(p => (p.id === actors.queen ? '女皇 ' : p.id ? name(p.id) + ' ' : '') +
      p.actions.join(p.id === actors.queen ? ' ' : '')).join(' → ');
  }

  function plannerPanel() {
    const job = U.rotationSearch;
    if (!job) return `<p class="help">自动排轴会忽略回能，比较队友出招顺序、是否开大和女皇连段。沿用当前配装、轮数与「后续」动作耗时，5A 默认估计 3.2 秒。选中后再应用。</p>`;
    if (job.error) return '<p class="notice">' + esc(job.error) + '</p>';
    if (!job.outcome) {
      const { phase, done, total, valid } = job.progress;
      return `<div class="cast-tabs" role="status"><b>${phase === 'verify' ? '复算入围方案' : '正在试算'} ${done} / ${total}</b>
        <span>通过 ${valid} 套</span>${btn('castCancel', '停止排轴', 'close', 'outline-btn')}</div>
        <progress class="planner-progress" value="${done}" max="${total}" aria-label="排轴进度"></progress>`;
    }
    const { count, valid, duplicates, results } = job.outcome;
    if (!results.length) return `<p class="notice">本次 ${count} 套动作均有冲突。请核对动作时长、首击延迟和布锚设置。原轴已保留。</p>`;
    const summary = `<div class="cast-tabs"><b>无视回能 · ${valid} / ${count} 套通过${duplicates ? ' · 合并 ' + duplicates + ' 套重复动作' : ''}</b>
      ${job.applied != null ? btn('castUndo', '恢复排轴前的动作', 'reset') : ''}
      ${btn('castFold', job.folded ? '查看排轴结果' : '收起结果', job.folded ? 'down' : 'up')}</div>`;
    if (job.folded) return summary;
    const groups = new Set();
    const choices = results.map((r, i) => {
      const group = r.bursts.join('/');
      if (job.view === 'bursts' ? groups.has(group) : i >= 5) return '';
      groups.add(group);
      const rotation = N.queenActions.forConstellation(r.config, U.lead().cons);
      const nameList = r.bursts.map(key => name(skills[key].id)).join('、');
      const open = job.view === 'bursts' ? (nameList ? nameList + '开大' : '队友均不开大') : '第 ' + (i + 1) + ' 名';
      const part = (key, title) => `<p><b>${title} ${fmt(duration(rotation[key]), 3)}s</b> ${sequence(rotation[key])}</p>`;
      const hand = part('opener', '首轮') + part('loop', rotation.rounds === 1 ? '预演' : '后续');
      const selected = job.applied === i;
      return `<li class="planner-option${selected ? ' selected' : ''}">
        <div class="cast-top"><b>${open}</b><strong>${fmt(r.dps)} DPS</strong>
          <span class="${r.dps >= job.dps ? 'positive' : 'negative'}">${U.diff(r.dps, job.dps)}</span></div>
        <p class="help">${fmt(r.duration, 3)} 秒 · 女皇 DPS ${fmt(r.mainDps)} · 队友 DPS ${fmt(r.dps - r.mainDps)}</p>
        <p class="planner-field">女皇 Q 极星辉域 ${r.stacks.join(' / ')} 层${r.ice == null ? '' : ' · Q 前有冰 ' + r.ice + '/' + r.stacks.length}</p>
        ${section('plan-' + job.view + '-' + i, '查看动作顺序', hand, i === 0)}
        <div class="actions">${btn('castKeep:' + i, '另存此轴', 'bookmark', 'text-btn')}
          ${btn('castApply:' + i, selected ? '已应用' : '应用此轴', 'check', 'outline-btn', selected ? 'disabled' : '')}</div>
      </li>`;
    }).join('');
    return `${summary}<div class="cast-tabs">${seg({ top: '全队 DPS 前五', bursts: '队友开大组合' }, job.view, 'castView', '排轴结果')}</div>
      <p class="help">与排轴前的 ${fmt(job.dps)} DPS 比较。${job.view === 'bursts' ? '按' + (job.original.rounds === 1 ? '首轮' : '后续轮') + '队友开大组合各取最高的一套。' : ''}
      ${job.auto ? '先固定当前词条筛选，入围后按原设置重新分配。' : ''}候选限于常用手法。应用会开启无视回能，关闭后可检查充能。</p>
      <ol class="planner-options">${choices}</ol>`;
  }

  function editCasts(config) {
    const part = U.castPart === 'loop' || config.separateSecond && U.castPart === 'second' ? U.castPart : 'opener';
    const list = config[part];
    const i = N.clamp(U.castIndex || 0, 0, list.length - 1);
    const six = U.lead().cons >= 6;
    const row = list[i], path = 'state:rotation:' + (six ? 'six:' : '') + part + ':' + i + ':';
    const choices = Object.fromEntries(Object.keys(skills).filter(k => (!skills[k].id ||
      U.state.party.includes(skills[k].id)) && (six || k !== 'queenSix')).map(k => [k, label(k)]));
    let time = 0;
    const entries = list.map((a, j) => {
      const spec = skills[a.key], start = time;
      time += a.seconds * a.count;
      const info = [spec.cost && spec.cost + ' 能量', spec.cd && 'CD ' + spec.cd + 's'].filter(Boolean).join(' · ');
      return `<button type="button" class="cast-item" data-action="castSelect:${j}" aria-pressed="${i === j}">
        <span>${fmt(start, 3)}s</span>${spec.id ? avatar(D.characters[spec.id], 'mini-avatar') : U.ic('clock', 19)}
        <span>${label(a.key)}${a.count > 1 ? ' × ' + a.count : ''}${info ? '<small>' + info + '</small>' : ''}</span>
        <b>${fmt(a.seconds * a.count, 3)}s</b></button>`;
    }).join('');
    const tabs = { opener: '首轮', ...(config.separateSecond && { second: '第 2 轮' }), loop: '后续' };
    for (const k in tabs) tabs[k] += ' ' + fmt(duration(config[k]), 3) + 's';
    return `<div class="cast-tabs">${seg(tabs, part, 'castPart', '编辑轮次')}
      </div><div class="cast-tabs">
      ${toggle('state:rotation:separateSecond', '单独设置第 2 轮', config.separateSecond)}
      ${btn('castCopy', '复制到' + (part === 'loop' ? '首轮' : '后续'), 'copy', 'text-btn subtle')}</div>
      <div class="cast-layout"><div class="cast-list">${entries}</div>
      <div class="cast-editor">
        <div class="cast-tools"><b>动作 ${i + 1}</b>
          ${mini('castUp:' + i, 'up', '上移动作', !i ? 'disabled' : '')}
          ${mini('castDown:' + i, 'down', '下移动作', i + 1 === list.length ? 'disabled' : '')}
          ${mini('castDuplicate:' + i, 'copy', '复制动作', list.length >= 40 ? 'disabled' : '')}
          ${mini('castDelete:' + i, 'trash', '删除动作', list.length === 1 ? 'disabled' : '')}</div>
        ${choice(path + 'key', '角色与动作', row.key, choices)}
        <div class="fields two">${number(path + 'seconds', '每次占场', row.seconds, { min: .1, max: 30, suffix: '秒' })}
          ${number(path + 'count', '连续次数', row.count, { min: 1, max: 6, step: 1 })}
          ${!['wait', 'queenCatch'].includes(row.key) ? number(path + 'delay', '首击延迟', row.delay, { max: 10, suffix: '秒' }) : ''}
          ${btn('castAdd:' + i, '插入动作', 'plus', 'outline-btn', list.length >= 40 ? 'disabled' : '')}</div>
        <p class="help">列表时间从本轮开始算。占场含切人与取消后摇，首击延迟从按下技能算。等待期间由上一名角色接球。${part === 'second' && config.team === 'diona' ? '录像第 2 轮阿罗夏在 E 后多打一次普攻。' : ''}</p>
        ${['danicaGuard', 'danicaQ'].includes(row.key) ? '<p class="help">「切入 · 护持之志」是切人自动触发的动作，期间可以接球。模板按动作结束直接接 Q，未加等待。</p>' : ''}
        ${row.key === 'queenCatch' ? '<p class="help">切入女皇接球，不攻击也不施放战技。切回奥黛塔前要留足 1 秒。</p>' : ''}
        ${row.key === 'queenSix' ? '<p class="help">长 E 后、队友解封前点按 E。按裁三倍率 × 250% 计算，享受全队荣勋，不再叠乘二命的 130%。占场与首击延迟暂按普通裁三估算。</p>' : ''}
      </div></div>`;
  }

  function energyLog(m) {
    if (!m.checks.length) return '';
    const checks = m.checks.map(c => {
      const early = c.full && c.full.at < c.entered;
      const entered = `<span>切入<b>${c.entered == null ? '—' : seconds(c.entered)}</b></span>`;
      const full = `<span>充满<b>${c.full ? seconds(c.full.at) : '—'}</b></span>`;
      const cause = c.full ? esc(c.full.label) + (c.full.active ? '（' + name(c.full.active) + '接球）' : '')
        : '未充满，差 ' + fmt(c.missing, 2) + ' 点';
      return `<li class="energy-check">
        <div><strong>${c.forecast ? '预演 ' : ''}第 ${c.round} 轮</strong>
          <b class="${c.missing > 1e-7 ? 'negative' : 'positive'}">${fmt(c.before, 2)} / ${c.cost}</b>
          <span>所需充能 ${amount(c.threshold)}</span></div>
        <div class="energy-times">${early ? full + entered : entered + full}<span>施放 Q<b>${seconds(c.at)}</b></span></div>
        <div>${early ? '切入前已满 · ' : ''}${cause}</div>
        <div class="muted">${['初始 ' + fmt(c.opening, 1), '微粒 ' + fmt(c.raw * m.er / 100, 1),
          '固定 ' + fmt(c.flat, 1), '溢出 ' + fmt(c.overflow, 1)].map(t => '<span>' + t + '</span>').join('')}</div>
      </li>`;
    }).join('');
    const rows = m.receipts.map(e => `<tr><td>${e.created == null ? '' : seconds(e.created) + ' → '}${seconds(e.at)}</td><td>${esc(e.label)}</td>
      <td>${e.particles ? name(e.active) + ' · ' + fmt(e.particles, 2) + (N.elements[e.element] || '白') : '固定回能'}</td>
      <td>+${fmt(e.add, 2)}</td><td>${fmt(e.excess, 2)}</td><td>${fmt(e.after, 2)}</td></tr>`).join('');
    return section('energy-' + m.id, name(m.id) + ' · 逐次开大与接球',
      `<ol class="energy-checks">${checks}</ol>
      ${section('energy-receipts-' + m.id, '回能明细 · ' + m.receipts.length + ' 笔',
        `<div class="table-scroll energy-log"><table><thead><tr><th>产生 → 到账</th><th>来源</th><th>前台 / 微粒</th>
        <th>获得</th><th>溢出</th><th>到账后</th></tr></thead><tbody>${rows}</tbody></table></div>`)}`);
  }

  function diagnostics(plan) {
    const cfg = plan.config;
    const issues = plan.problems.map(p => `<li>${p.at >= plan.limit ? '预演 ' : ''}第 ${p.round} 轮 · ${seconds(p.at)}
      ${label(p.key)}，${esc(p.text)}</li>`);
    const anchor = `<div class="spaced">${toggle('state:rotation:preAnchor', '计时前达妮卡已布锚', cfg.preAnchor)}</div>`;
    const status = plan.feasible ? (cfg.ignoreEnergy ? '动作可衔接' : '按当前假设可衔接') : '计划存在缺口';
    const checks = `<div class="cast-health"><h3>${cfg.ignoreEnergy ? '冷却与施放条件' : '冷却与回能'}</h3>
      <b class="${plan.feasible ? 'positive' : 'negative'}">${status}</b></div>
      ${issues.length ? `<ul class="notice cast-issues">${issues.slice(0, 8).join('')}${issues.length > 8 ? '<li>另有 ' + (issues.length - 8) + ' 处</li>' : ''}</ul>` : '<p class="help">技能冷却、切人和已检查的施放条件通过。</p>'}`;
    if (cfg.ignoreEnergy) return checks + `${anchor}<p class="help">无视回能时，所有 Q 按计划施放。保留原配装、充能词条和动作时长，预演仅检查动作衔接。关闭开关可复核回能。</p>`;
    const notes = [];
    for (const m of plan.energy) {
      const gap = m.checks.find(c => c.missing > 1e-7);
      if (!gap) continue;
      const { handoff, late } = gap;
      const hint = handoff
        ? `。${esc(handoff.label)}的微粒在切入前 ${seconds(handoff.early)} 由${name(handoff.active)}接到，若由${m.name}接可多回 ${fmt(handoff.extra, 2)} 点`
        : late ? `。${esc(late.label)}的微粒${late.delay ? '晚 ' + seconds(late.delay) : '与 Q 同时'}到账，已计入下一次 Q` : '';
      notes.push(`<li>${m.name}首次缺能在${gap.forecast ? '预演' : ''}第 ${gap.round} 轮 ${seconds(gap.at)}，差 ${fmt(gap.missing, 2)} 点${hint}。</li>`);
    }
    const summary = plan.energy.map(m => `<div class="charge-row"><span>${m.name}</span><span>${pct(m.er)}</span>
      <span>${m.checks.length ? amount(m.required) : '未开大'}</span>
      <b class="${m.worst > 1e-7 ? 'negative' : 'positive'}">${m.worst > 1e-7 ? '缺 ' + fmt(m.worst, 2) : m.checks.length ? '充足' : '—'}</b></div>`).join('');
    const fav = { one: '全队每轮一次', none: '不触发', each: '各自按冷却触发' };
    for (const id of U.state.party) {
      if (['11401', '12401', '13407', '15401'].includes(U.state.builds[id].weaponId)) fav[id] = '仅' + name(id);
    }
    if (!Object.hasOwn(fav, cfg.favonius)) fav[cfg.favonius] = name(cfg.favonius) + '未装备西风';
    return `${checks}
      <div class="charge-row charge-head"><span>角色</span><span>当前充能</span><span>所需充能</span><span>最大缺口</span></div>${summary}
      ${notes.length ? `<ul class="help cast-issues">${notes.join('')}</ul>` : ''}
      <p class="help">${plan.feasible ? '' : 'DPS 仍按计划施放计算，未自动补能或等待。'}按全轴及额外 ${plan.rounds.length - cfg.rounds} 轮预演中最紧的一次 Q 统计，预演不计伤害。充能需求仅适用于当前接球和触发假设。</p>
      ${section('energy-setup', '回能假设与逐次记录', `<div class="fields two">
        ${number('state:rotation:initial', '初始能量比例', cfg.initial, { max: 100, suffix: '%' })}
        ${number('state:rotation:travel', '微粒到账延迟', cfg.travel, { max: 5, suffix: '秒' })}
        ${choice('state:rotation:favonius', '西风触发假设', cfg.favonius, fav)}
        ${cfg.team === 'diona' ? number('state:rotation:pawParticles', '长 E 冰微粒', cfg.pawParticles, { max: 5 }) : ''}
      </div>${anchor}
      ${cfg.preAnchor ? `<div class="spaced">${toggle('state:rotation:preParticles', '开场有 5 颗布锚雷微粒飞来', cfg.preParticles)}</div>` : ''}
      <p class="help">按到账时的前台角色分配微粒，与 Q 同时到账算在 Q 后。延迟按近身录像估计，换人前后差几帧就可能改变接球人。西风假定符合条件的前台命中能暴击并触发。布锚在计时前的伤害不计，迪奥娜协同爪不产球。按首个面板的充能估算，未计敌人掉球、普攻随机回能和未建模武器回能。</p>
      ${plan.energy.map(energyLog).join('')}`)}`;
  }

  function sixSummary() {
    if (U.lead().cons < 6) return '';
    const strikes = [];
    let sum = 0;
    U.result.rows.forEach((row, i) => {
      if (!row.hit.queenSix || !row.count) return;
      sum += row.total;
      strikes.push(btn('castHit:' + i, '第 ' + (strikes.length + 1) + ' 击 · ' +
        fmt(row.total / 10000, 1) + ' 万', '', 'text-btn'));
    });
    return `<div class="planner-field"><b>六命强化裁三 · ${strikes.length} 击 · 合计 ${fmt(sum / 10000, 2)} 万</b>
      <div class="cast-tabs">${strikes.join('')}</div>
      <p class="help">${strikes.length ? '点击每击查看乘区。' : '可在解封前插入「点按 E · 六命强化裁三」。'}六命动作单独保存，切回低命会恢复原连段。强化裁三的占场与首击延迟为估计值。</p></div>`;
  }

  function rotationPanel() {
    const team = rotationTeam(U.state.party), plan = U.result.rotation;
    if (!team) return '';
    if (!plan) return `<div class="cast-intro"><div><h3>主动技能轴</h3>
      <small>${U.lead().cons >= 6 ? '逐击轴仅计算已录入的命中。切换到主动轴可自动安排六命强化裁三。' : '自动展开后台命中，检查冷却和回能，也可无视回能自动排轴。'}</small></div>
      ${btn('castStart', U.state.rotation?.team === team ? '继续编辑主动轴' : '使用主动技能轴', 'clock', 'outline-btn')}</div>`;
    const cfg = plan.config;
    const stacks = U.result.rows.filter(row => row.hit.id === '11495-4-0-0' && row.count).map(row => row.hit.stacks);
    return `<div class="cast-box" id="cast-box">
      <div class="cast-top"><h3>${U.ic('clock', 17)}主动技能轴</h3>${btn('castStop', '返回原逐击轴', 'reset', 'text-btn')}</div>
      <div class="cast-top"><span>${plan.casts.filter(c => c.at < plan.limit).length} 个动作 · ${seconds(plan.limit)} ·
        ${U.result.members.reduce((t, m) => t + m.count, 0)} 段伤害</span>
        ${select('state:rotation:rounds', '计算轮数', cfg.rounds, Object.fromEntries([1,2,3,4,5,6].map(n => [n, '计算 ' + n + ' 轮'])))}</div>
      ${stacks.length ? `<p class="planner-field">女皇 Q 极星辉域 ${stacks.join(' / ')} 层</p>` : ''}
      ${sixSummary()}
      ${cfg.rounds === 6 && cfg.loop.at(-2)?.key === 'queenX3' && cfg.loop.at(-1)?.key === 'queenN1'
        ? choice('state:rotation:finish', '第六轮裁三后收尾', cfg.finish || 0, {
          0: '沿用后续轮 · 按实际轴长', 2: '改打两组 3A · 计时 120 秒', 3: '改打三组 3A · 计时 120 秒'
        }) : ''}
      <div class="cast-tabs">${toggle('state:rotation:ignoreEnergy', '当前轴无视回能', cfg.ignoreEnergy)}
        ${btn('castSearch', '自动排轴 · 无视回能', 'chart', 'outline-btn', U.rotationSearch && !U.rotationSearch.outcome && !U.rotationSearch.error ? 'disabled' : '')}</div>
      <div id="cast-planner">${plannerPanel()}</div>
      ${editCasts(cfg)}
      <div class="cast-tabs">${btn('castReset', '恢复动作模板', 'reset', 'text-btn subtle')}
        ${btn('castSave', '另存为可编辑逐击轴', 'bookmark', 'text-btn')}</div>
      ${diagnostics(plan)}
      <p class="help">基于录像估计动作与协同延迟，计入四人伤害。两种轴独立保留，保存方案会记住当前模式。要单独修改某次命中，请另存逐击轴后从「我的方案」载入。</p>
    </div>`;
  }

  Object.assign(U, { rotationPanel, plannerPanel });
})();
