// Local recognizer for the white "+value" column of the Chinese artifact panel.
(() => {
  'use strict';
  const N = globalThis.Nahida, U = globalThis.NahidaUI;
  const labels = { hp: '生命值上限', atk: '攻击力', def: '防御力', em: '元素精通',
    cr: '暴击率', cd: '暴击伤害', heal: '治疗加成', er: '元素充能效率' };
  const ignored = ['受治疗加成', '冷却缩减', '护盾强效', '体力上限'];
  for (const [key, el] of Object.entries(N.elements)) {
    const name = el === '物理' ? el : el + '元素';
    labels[key] = name + '伤害加成';
    ignored.push(name + '抗性');
  }
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c.getContext('2d', { willReadFrequently: true });
  };
  function mask(ctx, threshold) {
    const { width: w, height: h } = ctx.canvas;
    const pixels = ctx.getImageData(0, 0, w, h).data, data = new Uint8Array(w * h);
    for (let i = 0; i < data.length; i++) {
      const j = i * 4;
      data[i] = pixels[j + 3] > 128 && Math.min(pixels[j], pixels[j + 1], pixels[j + 2]) >= threshold;
    }
    return { w, h, data };
  }
  function bounds(parts) {
    const x = Math.min(...parts.map(p => p.x)), y = Math.min(...parts.map(p => p.y));
    return { x, y, w: Math.max(...parts.map(p => p.x + p.w)) - x,
      h: Math.max(...parts.map(p => p.y + p.h)) - y };
  }
  // Connected components keep the decimal point separate from the digits.
  function components({ w, h, data }) {
    const visited = data.slice(), stack = [], out = [];
    for (let i = 0; i < data.length; i++) {
      if (!visited[i]) continue;
      stack.push(i);
      visited[i] = 0;
      let left = w, top = h, right = 0, bottom = 0, area = 0;
      while (stack.length) {
        const j = stack.pop(), x = j % w, y = Math.floor(j / w);
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y); area++;
        for (const k of [j - w, j + w, x ? j - 1 : -1, x < w - 1 ? j + 1 : -1]) {
          if (visited[k]) { visited[k] = 0; stack.push(k); }
        }
      }
      if (area >= 2) out.push({ x: left, y: top, w: right - left + 1, h: bottom - top + 1, area });
    }
    return out.sort((a, b) => a.x - b.x);
  }
  // Compare normalized ink densities, independent of the screenshot resolution.
  function sample(img, box, cols = 12, rows = 16) {
    const cells = new Float32Array(cols * rows);
    const sx = Math.max(1, Math.ceil(cols / box.w)), sy = Math.max(1, Math.ceil(rows / box.h));
    const width = box.w * sx, height = box.h * sy;
    for (let y = 0; y < height; y++) {
      const offset = (box.y + Math.floor(y / sy)) * img.w + box.x;
      for (let x = 0; x < width; x++) {
        if (img.data[offset + Math.floor(x / sx)])
          cells[Math.floor(y * rows / height) * cols + Math.floor(x * cols / width)]++;
      }
    }
    const norm = Math.hypot(...cells) || 1;
    return cells.map(v => v / norm);
  }
  function similarity(a, b) {
    let value = 0;
    for (let i = 0; i < a.length; i++) value += a[i] * b[i];
    return value;
  }
  let library;
  function templates() {
    const digits = [], names = [], ctx = canvas(550, 80);
    function draw(text, font) {
      ctx.clearRect(0, 0, 550, 80);
      ctx.font = font;
      ctx.fillStyle = 'white';
      ctx.fillText(text, 6, 62);
      const img = mask(ctx, 128);
      return { img, box: bounds(components(img)) };
    }
    for (const font of ['bold 52px Arial', '900 52px sans-serif', 'bold 52px Georgia',
      'bold 52px "Times New Roman"', '900 52px "Noto Sans CJK SC", sans-serif']) {
      for (const key of '0123456789+') {
        const { img, box } = draw(key, font);
        digits.push({ key, ratio: box.w / box.h, cells: sample(img, box) });
      }
    }
    for (const font of ['bold 50px sans-serif', '600 50px "Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif']) {
      for (const [key, text] of [...Object.entries(labels), ...ignored.map(t => ['skip', t])]) {
        const { img, box } = draw(text, font);
        names.push({ key, ratio: box.w / box.h, cells: sample(img, box, 64, 12),
          first: sample(img, { ...box, w: Math.round(box.w / text.length) }) });
      }
    }
    return { digits, names };
  }
  function identify(img, box, isLabel = false) {
    const cells = isLabel ? sample(img, box, 64, 12) : sample(img, box);
    const scores = new Map();
    for (const t of isLabel ? library.names : library.digits) {
      const shape = Math.abs(Math.log(box.w / box.h / t.ratio));
      let score = similarity(cells, t.cells) - shape * (isLabel ? .55 : .11);
      if (isLabel && N.elements[t.key]) {
        const first = sample(img, { ...box, w: Math.round(box.w / labels[t.key].length) });
        score = .6 * score + .4 * similarity(first, t.first);
      }
      scores.set(t.key, Math.max(scores.get(t.key) ?? -1, score));
    }
    const [[key, score], [, next]] = [...scores].sort((a, b) => b[1] - a[1]);
    return { key, score, margin: score - next };
  }
  function read(ctx) {
    library ??= templates();
    const img = mask(ctx, 165), parts = components(img), rows = [];
    for (const sign of parts) {
      if (sign.x < img.w * .4 || sign.h < 6 || sign.h > img.h * .45 ||
          Math.abs(sign.w / sign.h - 1) > .27) continue;
      const plus = identify(img, sign);
      if (plus.key !== '+' || plus.score < .68) continue;
      const mid = sign.y + sign.h / 2;
      const line = parts.filter(p => p.h <= 2.6 * sign.h && p.y < mid + sign.h * 1.2 && p.y + p.h > mid - sign.h * 1.2);
      const text = [];
      let edge = 0;
      for (const p of line) {
        if (p.x + p.w >= sign.x - sign.h) continue;
        if (p.x - edge > sign.h * .7) text.length = 0;
        text.push(p);
        edge = Math.max(edge, p.x + p.w);
      }
      if (!text.length) continue;
      const box = bounds(text);
      if (box.w < sign.h * 2) continue;
      const name = identify(img, box, true);
      if (name.key === 'skip' && name.score > .58) continue;
      const key = name.score > .54 && name.key !== 'skip' ? name.key : '';
      let end = sign.x + sign.w, str = '', unsure = false;
      for (const p of line) {
        if (p.x < end) continue;
        if (p.x - end > sign.h * .65) break;
        if (p.h < sign.h * .88 && p.y >= mid) {
          if (!str || p.w > sign.h * .7) break;
          str += '.';
        } else {
          const d = identify(img, p);
          if (d.key === '+' || d.score < .48 || p.w > 1.45 * sign.h) break;
          str += d.key;
          if (d.score < .72 || d.margin < .015) unsure = true;
          if (key && !N.absolute.includes(key) && str.includes('.')) break;
        }
        end = p.x + p.w;
      }
      if (!str || !/^[0-9.]+$/.test(str)) continue;
      // A thousands separator has three digits after it. Percentages have one,
      // followed by the three components of the percent sign.
      const decimal = str.indexOf('.');
      const percent = decimal >= 0 && str.length - decimal !== 4;
      if (decimal >= 0 && !/^[0-9]+\.[0-9]/.test(str)) continue;
      const value = Number(percent ? str.slice(0, decimal + 2) : str.replace('.', ''));
      if (!Number.isFinite(value)) continue;
      if (key && N.absolute.includes(key) === percent) unsure = true;
      // Remove the long empty gap so both the caption and digits stay legible on phones.
      const crop = canvas(540, 50);
      const sourceHeight = sign.h * 2.5, top = mid - sourceHeight / 2;
      const labelWidth = Math.min(290, box.w * 50 / sourceHeight);
      crop.drawImage(ctx.canvas, box.x, top, box.w, sourceHeight, 8, 0, labelWidth, 50);
      const numberWidth = Math.min(img.w - sign.x, sign.h * 11);
      crop.drawImage(ctx.canvas, sign.x, top, numberWidth, sourceHeight, 306, 0, numberWidth * 50 / sourceHeight, 50);
      rows.push({ key, value, y: mid, unsure: unsure || name.margin < .025 || name.score < .69,
        crop: crop.canvas.toDataURL() });
    }
    return rows.sort((a, b) => a.y - b.y);
  }
  async function recognize(file) {
    const image = new Image(), url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      const scale = Math.min(1, 3200 / image.width, 3200 / image.height);
      const ctx = canvas(Math.round(image.width * scale), Math.round(image.height * scale));
      ctx.drawImage(image, 0, 0, ctx.canvas.width, ctx.canvas.height);
      return read(ctx);
    } finally { URL.revokeObjectURL(url); }
  }
  function scanValues(rows) {
    const values = {};
    for (const { key, value } of rows) if (key && Number.isFinite(value)) values[key] = value;
    return values;
  }
  function estimateRolls(values, mains, weights, panel) {
    const main = N.getMainStats({ mains });
    let rolls = 0;
    for (const [k, value] of Object.entries(values)) {
      const base = { atk: panel.baseAtk, hp: panel.baseHp, def: panel.baseDef }[k];
      const sub = value - (main[k] || 0) - (base || 0) * (main[k + 'Pct'] || 0) / 100;
      if (sub < (base || k === 'em' ? -5 : -.2)) return null;
      if (weights[k]) rolls += Math.max(0, sub) / (base ? base * N.rollValues[k + 'Pct'] / 100 : N.rollValues[k]);
    }
    return rolls;
  }
  Object.assign(U, { recognize, artifactLabels: labels, scanValues, estimateRolls });
})();
