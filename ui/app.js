(() => {
  'use strict';
  const U = globalThis.NahidaUI, N = globalThis.Nahida, D = globalThis.NahidaData;
  const { $, btn, mini, lead, acting, scoreFor, getMember, fmt, current } = U;
  const dialog = $('dialog'), storageKey = 'nahida-calculator.v1';
  const lastRows = new Map();
  const defaultTeam = () => N.anastasyaExample(0, true).state;
  const legacy = state => Object.values(state.builds).some(b => b && Object.hasOwn(b, 'coefficient'));
  const migration = '旧方案已按每人保存的技能重算，原队友系数不再生效。请核对各人的招式、次数和前后台。';
  let toastTimer;
  function toast(text) {
    const el = $('toast');
    clearTimeout(toastTimer);
    el.textContent = text;
    el.hidden = false;
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }
  function warn(text) {
    $('warning').hidden = false;
    $('warning').textContent = text;
    if (text === migration) $('warning').insertAdjacentHTML('beforeend', btn('dismiss', '知道了'));
  }
  function persist() {
    try {
      const { state, theme, baseline, saved } = U;
      localStorage.setItem(storageKey, JSON.stringify({ state, theme, baseline, saved }));
    } catch {
      warn('浏览器无法保存本地数据。当前页面仍可计算，请用「我的方案」导出备份。');
    }
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return;
      U.state = N.restore(saved.state);
      U.theme = saved.theme === 'day' ? 'day' : 'forest';
      if (legacy(saved.state)) warn(migration);
      else if (Number.isFinite(saved.baseline?.total)) U.baseline = {
        total: saved.baseline.total, dps: Number.isFinite(saved.baseline.dps) ? saved.baseline.dps : null
      };
      U.saved = (saved.saved || []).map(item => ({
        name: String(item.name), date: String(item.date), state: N.restore(item.state),
        migrated: !!item.migrated || legacy(item.state)
      }));
    } catch {
      warn('未能还原上次的全部配置，请检查当前队伍。可从本地 JSON 重新导入方案。');
    }
  }
  function header() {
    document.documentElement.dataset.theme = U.theme;
    for (const link of document.querySelectorAll('[data-page]')) {
      if (U.page === link.dataset.page) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const light = U.theme === 'day';
    $('actions').innerHTML = `<span class="data-version">原神 ${D.live}</span>${mini('theme', light ? 'moon' : 'sun', light ? '切换至夜间主题' : '切换至日间主题')}
      ${btn('library', '<span>我的方案</span>', 'folder', 'outline-btn', 'aria-label="我的方案"')}
      ${btn('save', '<span>保存方案</span>', 'bookmark', 'primary-btn', 'aria-label="保存方案"')}`;
  }

  // Keep focus, the user's partially typed decimal and expanded sections during live calculations.
  function patch(oldNode, nextNode, editing) {
    if (oldNode.nodeType !== nextNode.nodeType || oldNode.nodeName !== nextNode.nodeName) {
      oldNode.replaceWith(nextNode);
      return;
    }
    if (oldNode.nodeType === 3) {
      if (oldNode.nodeValue !== nextNode.nodeValue) oldNode.nodeValue = nextNode.nodeValue;
      return;
    }
    if (oldNode.nodeType !== 1 || oldNode === editing) return;
    const fold = oldNode.tagName === 'DETAILS' && oldNode.dataset.keep === nextNode.dataset.keep;
    if (fold) nextNode.open = oldNode.open;
    if (oldNode.tagName === 'INPUT') {
      if (oldNode.type === 'checkbox') oldNode.checked = nextNode.checked;
      else if (oldNode.value !== nextNode.value) oldNode.value = nextNode.value;
    }
    if (oldNode.isEqualNode(nextNode)) return;
    for (const name of oldNode.getAttributeNames()) if (!nextNode.hasAttribute(name)) oldNode.removeAttribute(name);
    for (const name of nextNode.getAttributeNames()) {
      const value = nextNode.getAttribute(name);
      if (oldNode.getAttribute(name) !== value) oldNode.setAttribute(name, value);
    }
    if (oldNode.tagName === 'SELECT') {
      oldNode.innerHTML = nextNode.innerHTML;
      oldNode.value = nextNode.value;
      return;
    }
    const next = Array.from(nextNode.childNodes);
    for (let i = 0; i < next.length; i++) {
      if (oldNode.childNodes[i]) patch(oldNode.childNodes[i], next[i], editing);
      else oldNode.append(next[i]);
    }
    while (oldNode.childNodes.length > next.length) oldNode.lastChild.remove();
  }
  function display(el, html, editing) {
    const temp = el.cloneNode(false);
    temp.innerHTML = html;
    patch(el, temp, editing);
  }
  function render(editing) {
    U.result ??= N.calculate(U.state);
    U.row = N.clamp(U.row, 0, scoreFor().rows.length - 1);
    const calc = U.page === 'calc';
    $('calculator').hidden = !calc;
    $('report').hidden = calc;
    if (calc) {
      for (const name of ['hero', 'party', 'skill', 'effects', 'results', 'battle', 'breakdown']) {
        display($(name), U[name](), editing);
      }
      $('floating-score').innerHTML = '全队期望 <b>' + fmt(U.result.total) + '</b>' + U.ic('up', 17);
    } else {
      $('floating-score').hidden = true;
      display($('report'), U.page === 'compare' ? U.comparison() : U.guide(), editing);
    }
    if (U.dialog) display(dialog, U.renderDialog(), editing);
  }
  function page() {
    const prev = U.page;
    U.page = ({ '#compare': 'compare', '#guide': 'guide' })[location.hash] || 'calc';
    header();
    render();
    if (prev !== U.page || location.hash === '#calc') window.scrollTo(0, 0);
    if (location.hash === '#breakdown') $('breakdown').scrollIntoView();
  }

  function open(name) {
    if (name !== 'scan') U.scan = null;
    U.dialog = name;
    U.search = '';
    U.filter = '';
    dialog.dataset.view = name;
    dialog.innerHTML = U.renderDialog();
    if (!dialog.open) dialog.showModal();
    document.documentElement.classList.add('modal-open');
    if ($('search')) $('search').focus({ preventScroll: true });
    if ($('save-name')) $('save-name').select();
    dialog.querySelector('.dialog-body').scrollTop = 0;
  }
  function close() {
    U.scan = null;
    U.dialog = '';
    U.fromEditor = false;
    dialog.close();
    dialog.innerHTML = '';
    document.documentElement.classList.remove('modal-open');
  }
  function confirmAction(title, message, run) {
    U.question = { title, message, run, previous: U.dialog };
    open('confirm');
  }
  function cancel() {
    if (U.dialog === 'confirm' && U.question.previous) open(U.question.previous);
    else if (U.fromEditor && U.dialog !== 'edit') back();
    else close();
  }
  function back() {
    U.fromEditor = false;
    open('edit');
  }
  function update(editing, keepSearch = false) {
    if (!keepSearch) U.rotationSearch = null;
    U.result = N.calculate(U.state);
    render(editing);
    persist();
  }
  function changeTeam(slot, id) {
    const prev = U.state.party[0], actor = U.state.party[U.actorSlot];
    N.setMember(U.state, slot, id);
    if (U.state.rotation?.enabled && !N.enabledRotation(U.state)) {
      U.state.rotation.enabled = false;
      toast('配队已改变，已切回原逐击轴');
    }
    if (prev !== U.state.party[0] || !U.state.party[U.actorSlot]) U.actorSlot = 0;
    if (actor !== U.state.party[U.actorSlot]) U.row = 0;
  }
  function pick(value) {
    const m = getMember(U.slot);
    const previous = U.dialog;
    if (previous === 'choose') changeTeam(U.slot, value);
    if (previous === 'weapon') N.setWeapon(m.config, value);
    if (previous === 'set') m.config.sets[U.setIndex] = value;
    const returnToEditor = U.fromEditor && U.state.party[U.slot];
    close();
    update();
    if (returnToEditor) open('edit');
  }
  function fileOut(index) {
    const item = U.saved[index] || { name: getMember(0).display + '配队', state: N.snapshot(U.state) };
    const { name, date, state } = item;
    const file = new Blob([JSON.stringify({ format: 'nahida-1', name, date, state }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = item.name.replace(/[\\/:*?"<>|]/g, '-') + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  function save(name, state, migrated = false) {
    U.saved.unshift({ name, state, migrated, date: new Date().toLocaleDateString('zh-CN') });
    close();
    update(null, true);
    toast('方案已保存');
  }
  async function fileIn(input) {
    const file = input.files[0];
    if (!file) return;
    try {
      const obj = JSON.parse(await file.text());
      if (obj.format !== 'nahida-1') throw Error('版本不兼容');
      const s = N.restore(obj.state);
      N.calculate(s);
      save(String(obj.name || file.name).slice(0, 60), N.snapshot(s), legacy(obj.state));
      open('library');
    } catch {
      close();
      toast('无法导入，请选择本计算器导出的 JSON 方案。');
    } finally { input.value = ''; }
  }
  function loadTeam(item, example = false) {
    const state = N.restore(item.state);
    if (example) {
      for (const id of state.party) state.builds[id].savedAxis = U.state.builds[id]?.savedAxis || [];
    }
    state.builds = { ...U.state.builds, ...state.builds };
    U.state = state;
    U.castPart = 'opener';
    U.castIndex = 0;
    U.auraPage = 0;
    U.auraFilter = 'all';
    U.actorSlot = U.row = 0;
    lastRows.clear();
    close();
    update();
    if (U.page !== 'calc') location.hash = 'calc';
    if (item.migrated) warn(migration);
    else if ($('warning').querySelector('[data-action="dismiss"]')) $('warning').hidden = true;
    toast('已载入 ' + item.name);
  }
  function startScan() {
    const m = getMember(U.slot);
    const plan = !m.slot && U.result.plan;
    U.scan = { rows: [], busy: false, clear: false, message: '', mains: [...(plan || m.config).mains],
      weights: { cr: true, cd: true, atk: true, hp: false, def: false, em: true, er: false } };
    U.fromEditor = true;
    open('scan');
  }
  async function scanFiles(files) {
    const images = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!images.length) return toast('请选择图片文件');
    if (U.dialog !== 'scan') startScan();
    const scan = U.scan;
    if (scan.busy) return;
    scan.busy = true;
    render();
    let failed = 0;
    for (const file of images) {
      try {
        const rows = await U.recognize(file);
        if (!rows.length) failed++;
        scan.rows.push(...rows);
      } catch { failed++; }
      if (scan !== U.scan) return;
    }
    scan.busy = false;
    scan.message = failed ? failed + ' 张图片未能识别，请尝试清晰原图或裁掉面板以外的内容。' : '';
    render();
  }
  function canScan() {
    return U.dialog === 'scan' || (U.dialog === 'edit' && U.tab === 'artifacts' && getMember(U.slot).config.artifacts);
  }
  dialog.addEventListener('paste', event => {
    if (!canScan() || !event.clipboardData?.files.length) return;
    event.preventDefault();
    scanFiles(event.clipboardData.files);
  });
  dialog.addEventListener('dragover', event => {
    if (canScan()) event.preventDefault();
  });
  dialog.addEventListener('drop', event => {
    if (!canScan()) return;
    event.preventDefault();
    scanFiles(event.dataTransfer.files);
  });
  $('artifact-images').addEventListener('change', event => {
    if (canScan() && event.target.files.length) scanFiles(event.target.files);
    event.target.value = '';
  });
  function searchRotations() {
    if (!N.enabledRotation(U.state)) return;
    const source = N.snapshot(U.state);
    const job = U.rotationSearch = {
      original: source.rotation, dps: U.result.dps, auto: !!U.result.plan, view: 'top',
      progress: { phase: 'search', done: 0, total: 1, valid: 0 }
    };
    const steps = N.queenPlanner.search(source, U.result.plan);
    const run = () => {
      if (job !== U.rotationSearch) return;
      const start = performance.now();
      try {
        do {
          const step = steps.next();
          if (step.done) {
            job.outcome = step.value;
            return render();
          }
          job.progress = step.value;
        } while (performance.now() - start < 24);
      } catch (error) {
        job.error = '排轴未完成，原轴已保留。' + error.message;
        return render();
      }
      display($('cast-planner'), U.plannerPanel());
      setTimeout(run, 0);
    };
    render();
    setTimeout(run, 0);
  }
  function applyRotation(index) {
    const job = U.rotationSearch;
    if (!job?.outcome) return;
    const config = index == null ? job.original : job.outcome.results[index]?.config;
    if (!config) return;
    U.state.rotation = N.copy(config);
    job.applied = index;
    job.folded = true;
    U.castPart = 'opener';
    U.castIndex = U.row = U.actorSlot = U.auraPage = 0;
    lastRows.clear();
    update(null, true);
    $('cast-box').scrollIntoView({ block: 'start' });
    toast(index == null ? '已恢复排轴前的动作和回能设置' : '已应用候选，可关闭无视回能检查循环');
  }
  // Only materialize the edited C6 round. Viewing a result or switching
  // constellations must not overwrite the user's original action lists.
  function editRound(part) {
    const rotation = U.state.rotation;
    if (lead().cons < 6) return rotation[part];
    rotation.six ??= {};
    return rotation.six[part] ??= N.copy(U.result.rotation.config[part]);
  }
  function onAction(name) {
    const [action, arg, tab] = name.split(':'), i = Number(arg);
    const s = U.state, b = acting(), rows = b.axis;
    const part = U.castPart === 'loop' || s.rotation?.separateSecond && U.castPart === 'second' ? U.castPart : 'opener';
    const list = ['castUp', 'castDown', 'castDuplicate', 'castAdd', 'castDelete'].includes(action)
      ? editRound(part) : U.result.rotation?.config[part];
    switch (action) {
      case 'castSearch': return searchRotations();
      case 'castCancel': U.rotationSearch = null; return render();
      case 'castFold': U.rotationSearch.folded = !U.rotationSearch.folded; return render();
      case 'castView': U.rotationSearch.view = arg; return render();
      case 'castApply': return applyRotation(i);
      case 'castUndo': return applyRotation(null);
      case 'castKeep': {
        const candidate = U.rotationSearch.outcome.results[i];
        const name = '女皇' + (candidate.config.team === 'odette' ? '奥黛塔' : '迪奥娜') +
          ' · 无视回能 · ' + fmt(candidate.dps / 10000, 2) + ' 万 DPS';
        return save(name, N.snapshot({ ...s, rotation: candidate.config }));
      }
      case 'castFast':
        loadTeam(N.queenFastExample(arg === 'first'), true);
        if (U.page === 'calc') $('cast-box').scrollIntoView({ block: 'start' });
        return;
      case 'castExample': {
        const make = arg === 'odette' ? N.anastasyaExample : N.anastasyaDionaExample;
        const item = make(0, true);
        item.name = '女皇主动技能轴 · ' + (arg === 'odette' ? '奥黛塔队' : '迪奥娜队');
        item.state.rotation = N.queenActions.newRotation(arg);
        loadTeam(item, true);
        if (U.page === 'calc') $('cast-box').scrollIntoView({ block: 'start' });
        return;
      }
      case 'castStart': {
        const team = N.queenActions.rotationTeam(s.party);
        if (!team) return;
        if (s.rotation?.team === team) s.rotation.enabled = true;
        else s.rotation = N.queenActions.newRotation(team);
        U.castPart = 'opener';
        U.castIndex = U.row = U.actorSlot = U.auraPage = 0;
        lastRows.clear();
        update();
        $('cast-box').scrollIntoView({ block: 'start' });
        return;
      }
      case 'castStop':
        s.rotation.enabled = false;
        U.row = U.actorSlot = U.auraPage = 0;
        lastRows.clear();
        break;
      case 'castPart':
        U.castPart = arg; U.castIndex = 0; render();
        document.querySelector('.cast-list').scrollTop = 0;
        return;
      case 'castSelect':
        U.castIndex = i; return render();
      case 'castHit':
        lastRows.set(s.party[U.actorSlot], U.row);
        U.actorSlot = 0;
        U.row = i;
        render();
        $('breakdown').scrollIntoView({ block: 'start' });
        return;
      case 'castUp': case 'castDown': {
        const dest = i + (action === 'castUp' ? -1 : 1);
        if (!list[dest]) return;
        [list[i], list[dest]] = [list[dest], list[i]];
        U.castIndex = dest;
        break;
      }
      case 'castDuplicate': case 'castAdd':
        if (list.length >= 40) return;
        list.splice(i + 1, 0, action === 'castDuplicate' ? N.copy(list[i]) : N.queenActions.castAction('wait'));
        U.castIndex = i + 1;
        break;
      case 'castDelete':
        if (list.length === 1) return;
        list.splice(i, 1);
        U.castIndex = Math.min(i, list.length - 1);
        break;
      case 'castCopy':
        return confirmAction('复制动作列表', '用当前轮次的动作替换另一份动作列表，装备与原逐击轴不变。', () => {
          const into = editRound(part === 'opener' ? 'loop' : 'opener');
          into.splice(0, into.length, ...N.copy(list)); update();
        });
      case 'castReset':
        return confirmAction('恢复动作模板', '恢复首轮和后续动作、回能假设与轮数，原逐击轴不变。', () => {
          s.rotation = N.queenActions.newRotation(s.rotation.team);
          U.castPart = 'opener';
          U.castIndex = U.row = 0; update();
          document.querySelector('.cast-list').scrollTop = 0;
        });
      case 'castSave':
        return save('女皇' + (s.rotation.team === 'odette' ? '奥黛塔' : '迪奥娜') +
          ' · 展开 ' + s.rotation.rounds + ' 轮', N.snapshot(U.result.rotation.state));
      case 'dismiss': $('warning').hidden = true; return;
      case 'theme':
        U.theme = U.theme === 'day' ? 'forest' : 'day';
        header(); persist(); return;
      case 'library': case 'save': case 'swap': return open(action);
      case 'saveNow': {
        const value = $('save-name').value.trim();
        if (!value) { $('save-name').focus(); return; }
        return save(value, N.snapshot(s));
      }
      case 'load': return loadTeam(U.saved[i]);
      case 'examples': {
        const heading = $('built-in-examples');
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start' });
        return;
      }
      case 'varesaTeam': return loadTeam(N.varesaTeamExample(i, Number($('varesa-team-round').value)), true);
      case 'varesa': return loadTeam(N.varesaExample(i, Number($('varesa-round').value)), true);
      case 'wrio': return loadTeam(N.wriothesleyExample(Number($('wrio-round').value)), true);
      case 'ganyu': return loadTeam(N.ganyuExample(), true);
      case 'anastasyaDiona': return loadTeam(N.anastasyaDionaExample(Number($('anastasya-diona-round').value), i === 1), true);
      case 'anastasya': {
        const example = i >= 2 ? N.legacyAnastasyaExample : N.anastasyaExample;
        return loadTeam(example(Number($('anastasya-round').value), i === 1 || i === 3), true);
      }
      case 'export': return fileOut(i);
      case 'import': return $('import-file').click();
      case 'delete':
        return confirmAction('删除方案', `确定删除「${U.saved[i].name}」？`, () => {
          U.saved.splice(i, 1); update(); open('library');
        });
      case 'choose': case 'weapon': case 'set':
        U.fromEditor = U.dialog === 'edit';
        if (action === 'set') U.setIndex = i;
        else U.slot = i;
        return open(action);
      case 'filter':
        U.filter = arg;
        for (const el of dialog.querySelectorAll('.filter-buttons button')) {
          const active = el.dataset.action === name;
          el.classList.toggle('active', active);
          el.setAttribute('aria-pressed', String(active));
        }
        $('picker-list').innerHTML = U.pickerList();
        dialog.querySelector('.dialog-body').scrollTop = 0;
        return;
      case 'pick': return pick(arg);
      case 'back': return back();
      case 'close': return close();
      case 'cancel': return cancel();
      case 'confirm': close(); return U.question.run();
      case 'edit':
        U.slot = i; U.tab = tab || 'build';
        return open('edit');
      case 'tab':
        U.tab = arg;
        open('edit');
        dialog.querySelector('.seg .active')?.focus({ preventScroll: true });
        return;
      case 'promote':
        changeTeam(0, s.party[i]); close(); break;
      case 'removeMember': changeTeam(i, ''); close(); break;
      case 'actor':
        lastRows.set(s.party[U.actorSlot], U.row);
        U.actorSlot = i;
        U.row = lastRows.get(s.party[i]) || 0;
        render();
        if (tab) $(tab).scrollIntoView({ block: 'start' });
        return;
      case 'mode': N.selectMode(b, arg); U.row = 0; break;
      case 'row': U.row = i; return render();
      case 'auraPage':
        U.auraPage = i;
        return render();
      case 'auraHit':
        lastRows.set(s.party[U.actorSlot], U.row);
        U.actorSlot = i;
        U.row = Number(tab);
        render();
        $('hit-timing').querySelector('details').open = true;
        $('hit-timing').scrollIntoView({ block: 'center' });
        return;
      case 'resetApplication': {
        const row = N.editableRows(b)[U.row];
        for (const k of ['icd', 'icdGroup', 'gauge', 'hitOrder', 'repeatInterval', 'hitInterval']) delete row[k];
        break;
      }
      case 'moveUp': case 'moveDown': {
        const dest = i + (action === 'moveUp' ? -1 : 1);
        if (!rows[dest]) return;
        [rows[i], rows[dest]] = [rows[dest], rows[i]];
        U.row = dest;
        break;
      }
      case 'duplicate': rows.splice(i + 1, 0, N.copy(rows[i])); U.row = i + 1; break;
      case 'removeRow':
        if (rows.length > 1) rows.splice(i, 1);
        if (U.row > i) U.row--;
        break;
      case 'addRow':
        rows.push(N.newRow(D.characters[s.party[U.actorSlot]]));
        U.row = rows.length - 1;
        break;
      case 'saveAxis':
        b.savedAxis = N.copy(rows); toast('已按 ' + current().lead.display + ' 保存当前技能轴'); break;
      case 'loadAxis':
        if (!b.savedAxis.length) return;
        b.axis = N.copy(b.savedAxis); U.row = 0; toast('已载入保存的技能轴'); break;
      case 'resetAxis':
        return confirmAction('重置自定义轴', '将当前轴重置为单次技能中的一项，手动保存的轴仍保留。', () => {
          b.axis = [N.copy(b.single)]; U.row = 0; update();
        });
      case 'clearRow': {
        const row = N.editableRows(b)[U.row];
        row.rates = {}; row.mods = {}; delete row.kind; break;
      }
      case 'resetEnemy': {
        const original = N.defaultState();
        s.enemy = original.enemy; s.combat = original.combat;
        delete s.tweaks.ignore; delete s.tweaks.defShred;
        break;
      }
      case 'resetTeam':
        return confirmAction('恢复示例配置', '载入女皇星超导满天赋推算（完整六轮），替换当前队伍、装备、技能和战斗条件。手动保存的轴和方案仍保留。', () => {
          const next = defaultTeam();
          for (const id of next.party) next.builds[id].savedAxis = s.builds[id]?.savedAxis || [];
          next.builds = { ...s.builds, ...next.builds };
          U.state = next; U.baseline = null; U.actorSlot = U.row = 0; lastRows.clear(); update();
        });
      case 'clearArtifactTotals': getMember(U.slot).config.artifactTotals = {}; break;
      case 'scan': return startScan();
      case 'scanFiles': return $('artifact-images').click();
      case 'applyScan': {
        const m = getMember(U.slot), values = U.scanValues(U.scan.rows);
        const plan = !m.slot && U.result.plan;
        if (plan) {
          m.config.mains = [...plan.mains];
          m.config.sub = { ...plan.sub };
          delete m.config.artifactTotals;
        }
        m.config.artifactTotals = { ...(U.scan.clear ? {} : N.artifactTotals(m)), ...values };
        if (!m.slot) m.config.optimize.mode = 'manual';
        U.fromEditor = false;
        U.result = N.calculate(U.state);
        open('edit');
        render();
        persist();
        toast('已录入 ' + Object.keys(values).length + ' 项圣遗物加成');
        return;
      }
      case 'artifactMode': lead().optimize.mode = arg; break;
      case 'resetPlan': lead().optimize = { mode: 'auto', budget: 35, locks: ['', '', ''] }; break;
      case 'copyPlan':
        delete lead().artifactTotals;
        lead().mains = [...U.result.plan.mains];
        lead().sub = { ...U.result.plan.sub };
        lead().optimize.mode = 'manual';
        toast('已将本次分配复制到手动面板');
        break;
      case 'maxBuild': {
        const m = getMember(i);
        N.maxBuild(m.id, m.config);
        toast(m.display + '已满配 · ' + D.weapons[m.config.weaponId].name);
        break;
      }
      case 'applyPreset': {
        const m = getMember(i), preset = N.presetFor(m.id, i ? 'support' : 'lead');
        N.setWeapon(m.config, preset.weaponId);
        m.config.artifacts = true;
        m.config.sets = preset.sets;
        toast('已套用推荐武器和套装');
        break;
      }
      case 'autoOpt': {
        const store = U.result.rotation ? getMember(i).config.options : N.optionStore(s, N.editableRows(b)[U.row], getMember(i).id);
        delete store[tab];
        break;
      }
      case 'autoCombat':
        for (const k of ['geo', 'dendro1', 'dendro2', 'superconduct']) s.combat[k] = null;
        if (U.result.rotation) s.rotation.cryo = 'simulate';
        else s.combat.cryo = N.queenActions.rotationTeam(s.party) ? 'simulate' : null;
        break;
      case 'clearOpts': {
        const row = N.editableRows(b)[U.row];
        if (row.independent && !U.result.rotation) row.localOptions[getMember(i).id] = {};
        else getMember(i).config.options = {};
        break;
      }
      case 'clearOverrides': getMember(U.slot).config.overrides = {}; break;
      case 'clearBuffs': getMember(U.slot).config.buffs = {}; break;
      case 'clearMainBuffs': getMember(U.slot).config.mainBuffs = {}; break;
      case 'resetTweaks': s.tweaks = {}; break;
      case 'baseline':
        U.baseline = { total: U.result.total, dps: U.result.dps };
        toast(U.result.duration ? '已记录全队秒伤和总伤害' : '已记录全队期望伤害'); break;
      case 'clearBase': U.baseline = null; break;
      case 'compare': U.compare = arg; return render();
      case 'metric': U.metric = arg; return render();
      case 'dpsBase': U.dpsBase = U.saved[i]; return render();
      case 'useCons': getMember(U.compareSlot).config.cons = i; toast('已应用命座'); break;
      case 'useRefine': {
        const m = getMember(U.compareSlot); m.config.refinements[m.weapon.id] = i; toast('已应用精炼'); break;
      }
      case 'useWeapon': N.setWeapon(getMember(U.compareSlot).config, arg); toast('已应用武器'); break;
      default: return;
    }
    update(null, action === 'baseline' || action === 'clearBase');
    if (['castUp', 'castDown', 'castAdd', 'castDelete', 'castDuplicate'].includes(action)) {
      document.querySelector('.cast-item[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
    }
  }

  function boundChange(el, typing) {
    const path = el.dataset.bind;
    if (!path) return;
    if (path === 'ui:actorSlot') return onAction('actor:' + el.value + ':breakdown');
    const [type, ...parts] = path.split(':');
    let obj;
    const member = type === 'build' ? getMember(+parts.shift()) : null;
    if (member) obj = member.config;
    if (member && parts[0] === 'artifactTotals') obj.artifactTotals ??= N.artifactTotals(member);
    if (type === 'row') obj = N.editableRows(acting())[+parts.shift()];
    if (type === 'ui') obj = U;
    if (type === 'scan') obj = U.scan;
    if (type === 'state') obj = U.state;
    const prop = parts.pop();
    if (parts[0] === 'rotation' && parts[1] === 'six') editRound(parts[2]);
    let target = obj;
    for (const key of parts) target = target[key];
    if (type === 'build' && parts[0] === 'options') {
      target = U.result.rotation ? obj.options : N.optionStore(U.state, N.editableRows(acting())[U.row], member.id);
    }
    let value = el.value;
    if (el.type === 'checkbox') value = el.checked;
    if (el.type === 'number') {
      if (el.validity.badInput && typing) return;
      if (value === '' && prop === 'duration') value = N.defaultDuration;
      else if (value === '' && prop === 'budget') value = 35;
      else if (value === '' && parts.length === 1 && parts[0] === 'enemy') value = prop === 'level' ? 100 : 10;
      else if (value === '' && type === 'row' && (prop === 'hits' || N.timingKeys.includes(prop))) value = undefined;
      else if (value === '' && parts.length) value = undefined;
      else {
        const fallback = prop === 'hits' ? 1 : 0;
        value = N.clamp(N.num(value, fallback), +el.min, +el.max);
        if (el.step === '1') value = Math.round(value);
      }
    } else if (el.type === 'select-one') {
      if (['level', 'weaponLevel', 'cons', 'row', 'compareSlot'].includes(prop) || ['refinements', 'talents'].includes(parts[0])) {
        value = Number(value);
      }
      if (prop === 'before' || prop === 'weaponBefore') value = value === 'true';
      if (prop === 'moonSource' && value === 'auto') value = undefined;
      if (prop === 'cryo') value = { simulate: 'simulate', on: true, off: false, history: null }[value];
      if (prop === 'gauge') value = value === '' ? undefined : Number(value);
      if (['icd', 'icdGroup'].includes(prop) && !value) value = undefined;
      if (prop === 'auraFilter') U.auraPage = 0;
      if (prop === 'rounds' || prop === 'finish') value = Number(value);
    }
    if (parts[0] === 'rotation' && prop === 'key') {
      Object.assign(target, N.queenActions.castAction(value));
    } else if (type === 'row' && prop === 'skill') {
      N.selectSkill(obj, D.characters[U.state.party[U.actorSlot]], value);
    } else if (type === 'row' && prop === 'independent') {
      N.setIndependent(U.state, obj, value);
    } else if (value === undefined) delete target[prop];
    else target[prop] = value;
    if (prop === 'separateSecond' && !value && U.castPart === 'second') {
      U.castPart = 'loop'; U.castIndex = 0;
    }
    if (type === 'row' && prop === 'hitTime' && value != null && obj.name) {
      obj.name = obj.name.replace(/^(第\d+轮 · )[\d.]+s · /, (_, before) => before + value.toFixed(3).replace(/0$/, '') + 's · ');
    }
    if (type === 'row' && prop === 'element') {
      const effective = N.resolveHit(current().lead, obj, current().team);
      if (effective.reaction !== obj.reaction) obj.reaction = 'none';
    }
    if (type === 'row' && prop === 'reaction') { delete obj.procs; obj.onlyReaction = false; }
    if (type === 'build' && prop === 'level') obj.before = false;
    if (type === 'build' && prop === 'weaponLevel') obj.weaponBefore = false;
    // While replacing a multi-digit count the intermediate input may be blank or '1'.
    // resolveHit clamps the preview. Only commit that clamp after the edit.
    if (!typing && type === 'row' && prop === 'hits' && obj.procs != null && N.reactions[obj.reaction].type !== 'transform') {
      obj.procs = Math.min(obj.procs, obj.hits ?? current().hit.defaultHits);
    }
    if (type === 'scan') return render(typing ? el : null);
    if (type === 'ui') return render();
    update(typing ? el : null, path === 'state:rotation:ignoreEnergy');
  }

  document.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (control && !control.disabled) onAction(control.dataset.action);
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) cancel();
    }
  });
  document.addEventListener('input', event => {
    const el = event.target;
    if (el.id === 'search') {
      U.search = el.value;
      $('picker-list').innerHTML = U.pickerList();
      dialog.querySelector('.dialog-body').scrollTop = 0;
    } else if (el.type === 'number' || el.type === 'text') boundChange(el, true);
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'import-file') fileIn(event.target);
    else boundChange(event.target, false);
  });
  // Preserve keyboard navigation from the reference calculator's roster picker.
  dialog.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const el = event.target;
    if (el.id === 'save-name' && event.key === 'Enter') onAction('saveNow');
    const search = $('search');
    if (!search || !['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    const items = [...dialog.querySelectorAll('#picker-list button:not(:disabled)')];
    if (el === search && items.length) {
      if (event.key === 'ArrowDown' || (event.key === 'Enter' && search.value.trim())) {
        event.preventDefault();
        if (event.key === 'Enter') items[0].click();
        else items[0].focus();
      }
    } else if (items.includes(el) && event.key !== 'Enter') {
      event.preventDefault();
      const index = items.indexOf(el);
      const next = event.key === 'ArrowDown' ? items[index + 1] : items[index - 1] || search;
      next?.focus();
    }
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
  window.addEventListener('hashchange', page);
  new IntersectionObserver(([entry]) => {
    $('floating-score').hidden = U.page !== 'calc' || entry.isIntersecting || entry.boundingClientRect.top > 0;
  }).observe($('hero'));
  load();
  U.state ??= defaultTeam();
  page();
})();
