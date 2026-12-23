(() => {
  'use strict';
  const N = globalThis.Nahida, D = globalThis.NahidaData;
  const U = globalThis.NahidaUI = {
    page: 'calc', row: 0, actorSlot: 0, slot: 0, tab: 'build', compare: 'saved', compareOptimized: true, saved: [], baseline: null,
    selected: '', theme: 'forest', status: '', dialog: '', fromEditor: false, splitBonuses: true,
    state: null, result: null
  };
  const paths = {
    users: '<circle cx="9" cy="7" r="3.5"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m0-16a3.5 3.5 0 0 1 0 7m2 3q4 1 4 6"/>',
    sword: '<path d="m7 15 1 2 12-11 1-4-4 1L6 15m-3-3 9 9m-9 0 4-4m-5 3 2 2"/>',
    swords: '<path d="m3 3 4 1 12 13-2 2L4 7Zm12 18 6-6m-3 3 4 4M3 15l6 6m-3-3-4 4m3-5 4-4m-2 6 4-4m2-6 4-5 4-1-1 4-5 4"/>',
    chart: '<path d="M4 4v16h17M9 15v-4m5 4V5m5 10V8"/>',
    stats: '<path d="M3 20h18M5 16v-5h3v5H5Zm6 0V4h3v12h-3Zm6 0V8h3v8h-3Z"/>',
    tune: '<path d="M4 6h8m4 0h4M4 12h3m4 0h9M4 18h10m4 0h2"/><circle cx="14" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    moon: '<path d="M21 14A9 9 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>',
    bookmark: '<path d="M5.5 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16L12 17 5.5 21Z"/>',
    folder: '<path d="M3 20V5c0-1 .6-2 2-2h5l2 3h7q2 0 2 2v10q0 2-2 2Zm0-10h18"/>',
    flag: '<path d="M5 22V4c6-5 8 4 15 0v10c-7 4-9-5-15 0"/>',
    settings: '<path d="m10 2-1 3-2 1-3-1-2 4 2 2v2l-2 2 2 4 3-1 2 1 1 3h4l1-3 2-1 3 1 2-4-2-2v-2l2-2-2-4-3 1-2-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
    crown: '<path d="m3 6 5 5 4-7 4 7 5-5-2 11H5Zm3 14h12"/>',
    down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="m15 6-6 6 6 6"/>',
    swap: '<path d="M3 8h17l-4-4m5 12H4l4 4"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>', check: '<path d="m5 12 4 4L20 5"/>',
    plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
    external: '<path d="M14 4h6v6M10 14 20 4M10 4H5q-1 0-1 2v13q0 1 2 1h12q2 0 2-2v-4"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
    layers: '<path d="m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
    spark: '<path d="M10 3c0 6 1 9 8 10-7 1-8 3-8 9-1-6-2-8-9-9 7-1 8-4 9-10ZM18 2v6m-3-3h6m-2 11v5m-2.5-2.5h5"/>',
    leaf: '<path d="M20 3C15 7 3 1 4 15c1 7 17 8 16-12ZM3 22q3-7 11-11"/>',
    reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
    detail: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
    search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    edit: '<path d="m4 16 13-13 4 4L8 20l-5 1Zm10-10 4 4"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M14 5V3H5q-2 0-2 2v10h2"/>',
    trash: '<path d="M3 6h18m-12 0V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',
    upload: '<path d="M4 14v6h16v-6M12 16V3m-5 5 5-5 5 5"/>',
    download: '<path d="M4 14v6h16v-6M12 3v13m-5-5 5 5 5-5"/>',
    heart: '<path d="M12 21 4 13C-2 7 6-1 12 6c6-7 14 1 8 7Z"/>',
    shield: '<path d="m12 2 8 3v6q0 7-8 11-8-4-8-11V5Z"/>',
    em: '<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-35 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(35 12 12)"/><path d="M12 12h.2"/>',
    bolt: '<path d="M14 2 4 14h7l-1 8 10-12h-7Z"/>',
    compare: '<path d="M5 19V8h5v11zm9 0V4h5v15z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 3"/>'
  };
  const ic = (name, size = 18) => `<svg class="icon i-${name}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $ = id => document.getElementById(id);
  const fmt = (value, precision = 0) => Number(value).toLocaleString('zh-CN', { maximumFractionDigits: precision });
  const pct = v => fmt(v, 2) + '%';
  const sign = v => (v > 0 ? '+' : '') + fmt(v, 2);
  const diff = (a, b) => b ? sign((a / b - 1) * 100) + '%' : '—';
  const unit = k => N.absolute.includes(k) ? '' : '%';
  function icon(sheet, index, cls = '') {
    if (index == null) return '';
    const [cols, rows] = D.sheets[sheet];
    const x = index % cols, y = Math.floor(index / cols);
    return `<span class="sprite ${sheet} ${cls}" aria-hidden="true" style="background-size:${cols * 100}% ${rows * 100}%;background-position:${x * 100 / (cols - 1)}% ${y * 100 / (rows - 1)}%"></span>`;
  }
  const elIcon = el => el === 'Physical' ? ic('sword', 16) : icon('icons', D.elements[el], 'el-icon');
  const avatar = (member, cls) => icon('avatars', member.icon, cls);
  const title = (svg, label, right = '') => `<div class="section-title"><h2>${ic(svg, 21)}${label}</h2>${right}</div>`;
  const btn = (action, label, svg = '', cls = 'text-btn', extra = '') => `<button type="button" class="${cls}" data-action="${action}" ${extra}>${svg ? ic(svg, 16) : ''}${label}</button>`;
  const mini = (action, svg, label, extra = '') => btn(action, '', svg, 'icon-btn', `title="${esc(label)}" aria-label="${esc(label)}" ${extra}`);
  const hint = msg => `<span class="hint" tabindex="0" data-tip="${esc(msg)}" aria-label="${esc(msg)}">${ic('info', 15)}</span>`;
  const field = (label, input, cls = '') => `<label class="field ${cls}"><span class="field-title">${label}</span>${input}</label>`;
  function input(path, label, value, options = {}) {
    const { min = 0, max = 1000000, step = 'any', suffix = '', placeholder = '', cls = '' } = options;
    return `<span class="input-wrap ${cls}"><input data-bind="${esc(path)}" type="number" aria-label="${esc(label)}" inputmode="decimal" min="${min}" max="${max}" step="${step}" placeholder="${esc(placeholder)}" value="${value ?? ''}"${options.disabled ? ' disabled' : ''}>${suffix ? `<span>${suffix}</span>` : ''}</span>`;
  }
  const number = (path, label, value, options) => field(label, input(path, label, value, options));
  function option(key, value, label, disabled = false) {
    return `<option value="${esc(key)}" ${String(key) === String(value) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${esc(label)}</option>`;
  }
  function select(path, label, value, options, before = '', extra = '') {
    const html = typeof options === 'string' ? options : Object.entries(options).map(([k, v]) => option(k, value, v)).join('');
    return `<span class="select-wrap ${before ? 'with-icon' : ''}">${before}<select data-bind="${esc(path)}" aria-label="${esc(label)}" ${extra}>${html}</select>${ic('down', 15)}</span>`;
  }
  const choice = (...args) => field(args[1], select(...args));
  const toggle = (path, label, value, cls = '') => `<label class="toggle ${cls}"><input type="checkbox" data-bind="${esc(path)}" ${value ? 'checked' : ''}><span class="switch"></span>${label}</label>`;
  const section = (id, label, body, opened = false, cls = '') =>
    `<details class="fold ${cls}" data-keep="${esc(id)}" ${opened ? 'open' : ''}><summary>${label}${ic('down', 16)}</summary><div class="fold-body">${body}</div></details>`;
  function seg(items, selected, action, label) {
    return `<div class="seg" role="group" aria-label="${esc(label)}">${Object.entries(items).map(([key, value]) =>
      btn(action + ':' + key, value, '', selected === key ? 'active' : '', `aria-pressed="${selected === key}"`)).join('')}</div>`;
  }
  const state = () => U.state;
  const lead = () => U.state.builds[U.state.party[0]];
  const acting = () => (U.result?.rotation?.state || U.state).builds[U.state.party[U.actorSlot]];
  const scoreFor = (slot = U.actorSlot) => U.result.members.find(m => m.slot === slot);
  const current = () => scoreFor().rows[U.row] || scoreFor().rows[0];
  const getMember = index => {
    const m = current().team.find(m => m.slot === index);
    // Gear edits always target the saved build, even with a compiled axis.
    return m && U.result.rotation ? { ...m, config: U.state.builds[m.id] } : m;
  };
  const role = i => i ? '队友 ' + i : '主 C';
  function rotationStatus(plan, showRounds = false) {
    if (!plan) return '';
    const { config, feasible } = plan;
    const mode = config.ignoreEnergy ? (feasible ? '无视回能' : '无视回能 · 动作有冲突')
      : feasible ? '按假设可衔接' : '循环有缺口';
    return `<small${feasible ? '' : ' class="negative"'}>主动轴 · ${showRounds ? config.rounds + ' 轮 · ' : ''}${mode}</small>`;
  }
  const short = hit => hit.label.replace(/伤害$/, '') || hit.talent;
  function statsInput(prefix, object, keys, allowNegative = true) {
    return `<div class="fields stats-fields">${keys.map(key => {
      const name = N.statNames[key] + (['atk', 'hp', 'def'].includes(key) ? '（固定）' : '');
      return number(prefix + ':' + key, name, object[key], { min: allowNegative ? -100000 : 0, suffix: unit(key), placeholder: '0' });
    }).join('')}</div>`;
  }
  function effectInput(m, option) {
    const path = `build:${m.slot}:options:${option.path}`;
    const changed = Object.hasOwn(U.result.rotation ? U.state.builds[m.id].options : m.settings, option.path);
    const text = option.label.replaceAll('主 C', current().lead.display);
    const value = option.type === 'number' ? +option.value.toFixed(4) : option.value;
    const control = option.type === 'checkbox' ? toggle(path, esc(text), value)
      : option.type === 'select' ? choice(path, text, value, option.choices)
      : number(path, text, value, option.step === 1 ? option : { ...option, step: 'any' });
    const label = option.type === 'checkbox' ? (option.initial ? '开' : '关')
      : option.type === 'select' ? option.choices[option.initial] : fmt(option.initial, 4);
    const reset = changed ? btn('autoOpt:' + m.slot + ':' + option.path, '恢复自动', 'reset', 'auto-reset',
      `title="自动值 ${esc(label)}" aria-label="${esc(text)}恢复自动"`) : '';
    return `<div class="effect-control${changed ? ' modified' : ''}">${control}${reset}</div>`;
  }
  const mainLabel = k => N.elements[k] ? N.elements[k] + '伤'
    : ({ em: '精通', er: '充能', atkPct: '攻击', hpPct: '生命', defPct: '防御', cr: '暴击', cd: '暴伤', heal: '治疗' })[k];
  const subLabel = k => ({ atk: '固定攻击', hp: '固定生命', def: '固定防御' })[k] || N.statNames[k];
  const badges = m => `<span class="tiny">Lv.${m.level}</span><span class="tiny">${m.cons} 命</span>`;
  const version = entry => entry.preview ? `<small class="preview">预览</small>` : '';
  const weaponName = w => w.name === '武器-长柄' ? w.name + ' #' + w.id : w.name;
  Object.assign(U, {
    $, ic, esc, fmt, pct, sign, diff, unit, icon, elIcon, avatar, title, btn, mini, hint, field, input,
    number, option, select, choice, toggle, section, seg, stateOf: state, lead, acting, scoreFor, current, getMember, role,
    short, statsInput, effectInput, badges, version, weaponName, mainLabel, subLabel, rotationStatus
  });
})();
