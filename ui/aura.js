(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData, U = globalThis.NahidaUI;
  const { btn, mini, number, choice, select, fmt, pct, elIcon, esc, section } = U;
  const modeNames = { simulate: '按轴模拟', on: '全程有冰', off: '全程无冰', history: '沿用反应设置' };
  const auraText = (el, u) => el ? N.elements[el] + ' ' + fmt(u, 3) + 'U' : '无';
  const marker = (e, text) => btn('auraHit:' + e.slot + ':' + e.index, text, '',
    'aura-marker' + (e.before === 'Cryo' ? ' icy' : ''), `title="${fmt(e.time, 3)} 秒 · 命中前${auraText(e.before, e.beforeU)}"`);

  function eventList(aura) {
    const filters = { all: '全部命中', applied: '发生附着', reacted: '触发超导' };
    for (const member of U.result.members) filters['slot' + member.slot] = member.name;
    const filter = Object.hasOwn(filters, U.auraFilter) ? U.auraFilter : 'all';
    const list = aura.events.filter(e => filter === 'all' || filter === 'slot' + e.slot ||
      filter === 'applied' && e.applied || filter === 'reacted' && e.reacted);
    const size = 10, pages = Math.max(1, Math.ceil(list.length / size));
    const page = N.clamp(U.auraPage || 0, 0, pages - 1);
    const rows = list.slice(page * size, (page + 1) * size).map(e => {
      const row = N.editableRows((U.result.rotation?.state || U.state).builds[e.id])[e.index];
      const label = row.name?.replace(/^第\d+轮 · [\d.]+s · /, '') || U.short(U.scoreFor(e.slot).rows[e.index].hit);
      const change = e.applied ? N.elements[e.element] + ' ' + e.applied + 'U' : e.gauge ? '冷却中' : '不附着';
      const selected = e.slot === U.actorSlot && e.index === U.row;
      return `<button type="button" class="aura-line" data-action="auraHit:${e.slot}:${e.index}" aria-pressed="${selected}">
        <span>${fmt(e.time, 3)} 秒<small>${D.characters[e.id].display}</small></span>
        <span>${esc(label)}<small>第 ${e.cast + 1} 次 · 第 ${e.part + 1} 段</small></span>
        <span class="${e.before === 'Cryo' ? 'icy' : ''}">${auraText(e.before, e.beforeU)}<small>${change}${e.reacted ? ' · 超导' : ''}</small></span>
        <span>${auraText(e.after, e.afterU)}</span></button>`;
    }).join('');
    return `<div class="aura-nav">${select('ui:auraFilter', '筛选附着日志', filter, filters)}
      <span>${list.length} 段</span>${mini('auraPage:' + (page - 1), 'up', '上一页命中', page ? '' : 'disabled')}
      ${page + 1} / ${pages}${mini('auraPage:' + (page + 1), 'down', '下一页命中', page + 1 < pages ? '' : 'disabled')}</div>
      <div class="aura-line aura-head"><span>时刻 / 角色</span><span>招式</span><span>命中前 / 附着</span><span>命中后</span></div>
      ${rows || '<p class="help">当前条件下没有命中。</p>'}
      <p class="help">点任意一行${U.result.rotation ? '查看对应命中' : '编辑对应招式'}。同一毫秒按先后值从小到大结算，相同时按队伍位置、轴内顺序结算。</p>`;
  }

  function auraSummary() {
    const r = U.result, { combat } = r.rotation?.state || U.state, a = r.aura;
    if (!a && !r.rows[0].team.some(m => m.element === 'Cryo')) return '';
    const mode = a ? 'simulate' : combat.cryo == null ? 'history' : combat.cryo ? 'on' : 'off';
    const top = `<div class="aura-top"><h3>${elIcon('Cryo')}冰附着模拟</h3>
      ${select(r.rotation ? 'state:rotation:cryo' : 'state:combat:cryo', '冰附着模式', mode, modeNames)}</div>`;
    const wrap = content => `<div id="aura" class="aura-box" data-el="Cryo">${top}${content}</div>`;
    if (!a) return wrap('<p class="help">切换到「按轴模拟」可按全队命中时间计算冰底和双冰暴击收益。</p>');
    if (a.error) return wrap(`<p class="notice">${esc(a.error)} 本次按全程无冰计算。</p>`);
    const main = r.members[0].coverage;
    const gain = r.members.reduce((s, m) => s + m.coverage.gain, 0);
    const active = r.rows[0].resonances.some(x => x.el === 'Cryo');
    const duration = a.end - a.start;
    const q = a.events.filter(e => e.skill === '11495-4-0-0' && !e.part);
    const stats = [
      ['冰底时长', pct(a.seconds / duration * 100), fmt(a.seconds, 3) + ' / ' + fmt(duration, 3) + ' 秒'],
      ['主 C 命中', main.hits ? pct(100 * main.covered / main.hits) : '—', main.covered + ' / ' + main.hits + ' 段'],
      ['主 C 加权覆盖', main.weighted == null ? '—' : pct(main.weighted * 100), '按暴击增量'],
      [r.duration ? '双冰增加 DPS' : '双冰增加伤害', active ? '+' + fmt(gain / (r.duration || 1)) : '未启用', '全队对比无冰']
    ];
    const bands = a.windows.map(([from, to]) =>
      `<i style="left:${(from - a.start) / duration * 100}%;width:${(to - from) / duration * 100}%" title="${fmt(from, 3)} – ${fmt(to, 3)} 秒"></i>`).join('');
    const initial = { empty: '无附着', Cryo: '初始 1U 冰', Electro: '初始 1U 雷' };
    if (combat.auraSeed) initial.carry = '沿用上一轮';
    const intro = choice('state:combat:auraInitial', '起始状态', combat.auraInitial || 'empty', initial);
    const flags = [
      a.implicit && `${a.implicit} 项未指定时刻，各角色从轴起点独立按耗时顺排。请确认切人和后台时刻。`,
      a.estimated && `${a.estimated} 项按通用弱附着和标准冷却估算，可在招式中修正。`,
      a.outside && `${a.outside} 段超出轴长，仍计入伤害，冰底时长只统计轴内。`,
      !active && '当前没有启用满队双冰共鸣，仅显示附着。'
    ].filter(Boolean);
    return wrap(`<div class="aura-stats">${stats.map(([key, value, note]) =>
      `<div><span>${key}</span><b>${value}</b><small>${note}</small></div>`).join('')}</div>
      <div class="aura-track" aria-label="蓝色为冰底时段">${bands}</div>
      <div class="aura-axis"><span>${fmt(a.start, 3)} 秒</span><span>蓝色为冰底 · 超导 ${a.reactions} 次</span><span>${fmt(a.end, 3)} 秒</span></div>
      ${q.length ? `<div class="aura-bursts">女皇 Q 有冰 ${q.filter(e => e.before === 'Cryo').length}/${q.length}
        ${q.slice(0, 12).map(e => marker(e, fmt(e.time, 3) + 's')).join('')}</div>` : ''}
      ${flags.length ? `<p class="notice">${flags.join(' ')}</p>` : ''}
      ${section('aura-events', U.result.rotation ? '逐击附着记录' : '逐击附着记录与起始状态',
        (U.result.rotation ? '' : `<div class="fields two">
        ${intro}${number('state:combat:auraStart', '轴起点（秒）', a.start, { max: 3600 })}</div>`) + `
        <p class="help">单目标冰雷模拟。每击先判断冰底，再结算附着。加权覆盖按每段暴击比未暴击多出的伤害计算，暴击率逐段封顶。${r.rotation ? '主动轴按附着次数每 4 秒更新辉域层数。' : '反应伤害与辉域层数沿用招式设置。'}</p>
        ${eventList(a)}`)}`);
  }

  function timingEditor(row, hit, prefix) {
    if (!U.result.aura) return '';
    const info = U.current().aura, rule = N.auraRule(hit);
    const timing = info || N.timingFor(row, hit);
    const observed = timing.offsets?.length > 1;
    const when = info ? `${fmt(info.time, 3)} 秒 · 冰底 ${info.covered}/${info.hits} 段` : '未参与模拟';
    const moment = (key, label, fallback) => number(prefix + key, label, row[key],
      { max: 3600, placeholder: String(fallback), suffix: '秒' });
    const groups = { '': '技能默认', A: '共用组 A', B: '共用组 B', C: '共用组 C', D: '共用组 D' };
    const seconds = moment('hitTime', '首次命中时刻', timing.time);
    const events = info?.events.slice(0, 10).map(e => {
      const change = e.applied ? N.elements[e.element] + ' ' + e.applied + 'U' : e.gauge ? '冷却中' : '不附着';
      return `<li>${fmt(e.time, 3)} 秒　${auraText(e.before, e.beforeU)} → ${auraText(e.after, e.afterU)}　${change}${e.reacted ? ' · 超导' : ''}</li>`;
    }).join('');
    return `<div id="hit-timing">${section('aura-row', '命中时间与附着 · ' + when, `<div class="fields two">
      ${seconds}${number(prefix + 'hitOrder', '同刻先后值', row.hitOrder, { min: -99, max: 99, step: 1, placeholder: '0' })}
      ${hit.hits > 1 ? moment('hitInterval', '每段间隔', observed ? '录像逐段' : timing.gap) : ''}
      ${row.count > 1 ? moment('repeatInterval', '每次间隔', observed ? '录像逐次' : timing.repeat) : ''}
      ${choice(prefix + 'gauge', '附着量', row.gauge ?? '', { '': '自动 · ' + rule.gauge + 'U', 0: '不附着', 1: '1U', 2: '2U', 4: '4U' })}
      ${choice(prefix + 'icd', '附着冷却', row.icd || '', { '': '自动 · ' + N.icdNames[rule.icd], ...N.icdNames })}
      ${choice(prefix + 'icdGroup', '同角色共享冷却', row.icdGroup || '', groups)}
      </div>
      <p class="help">时刻按全队同一秒表填写，和施放耗时分开。间隔留空时沿用录像或技能默认值。修改时刻只重算附着，原轴独立增益仍保留。</p>
      ${events ? `<ul class="aura-hits">${events}</ul>` : ''}
      ${info && info.hits > 10 ? '<p class="help">这里只列前 10 段，可在队伍配置中查看完整记录。</p>' : ''}
      ${btn('resetApplication', '恢复技能附着规则与间隔', 'reset', 'text-btn subtle')}`)} </div>`;
  }
  Object.assign(U, { auraSummary, timingEditor });
})();
