import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { default: puppeteer } = await import(process.env.PUPPETEER_MODULE || 'puppeteer-core');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: process.env.CHROME_ARGS?.split(' ') || [] });
try {
  const page = await browser.newPage();
  const issues = [];
  page.on('pageerror', err => issues.push(err.message));
  await page.setViewport({ width: 390, height: 844 });
  // Wait for the browser's favicon request before monitoring OCR traffic.
  await page.goto(process.argv[2] || pathToFileURL(resolve('index.html')).href, { waitUntil: 'networkidle0', timeout: 60000 });
  page.on('request', req => { if (/^https?:/.test(req.url())) issues.push(req.url()); });
  const click = name => page.click('[data-action="' + name + '"]');
  const read = () => page.evaluate(() => {
    const u = globalThis.NahidaUI;
    return u.state.builds[u.state.party[u.slot]].artifactTotals;
  });
  // Generate fixtures in memory. No saved screenshots or user settings.
  async function feed(method, lines, scale) {
    await page.evaluate(async (method, lines, scale) => {
      const c = document.createElement('canvas');
      c.width = 3040 * scale; c.height = (lines.length * 125 + 50) * scale;
      const g = c.getContext('2d');
      g.scale(scale, scale);
      g.fillStyle = '#223437'; g.fillRect(0, 0, 3040, lines.length * 125 + 50);
      lines.forEach(([name, value], i) => {
        const y = 105 + i * 125;
        g.fillStyle = '#e7eaec'; g.textAlign = 'left'; g.font = 'bold 60px sans-serif';
        g.fillText('◆', 220, y); g.fillText(name, 330, y);
        g.textAlign = 'right'; g.font = 'bold 62px Georgia'; g.fillText(value, 2480, y);
      });
      const blob = await new Promise(done => c.toBlob(done, 'image/jpeg', .91));
      const dt = new DataTransfer();
      dt.items.add(new File([blob], 'test.jpg', { type: blob.type }));
      if (method === 'file') {
        const input = document.getElementById('artifact-images');
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        document.querySelector('dialog').dispatchEvent(method === 'paste'
          ? new ClipboardEvent('paste', { clipboardData: dt }) : new DragEvent('drop', { dataTransfer: dt }));
      }
    }, method, lines, scale);
    await page.waitForFunction(() => globalThis.NahidaUI.scan?.busy === false);
    return page.evaluate(() => NahidaUI.scanValues(NahidaUI.scan.rows));
  }
  await click('edit:0:artifacts');
  const before = await read();
  const expected = { hp: 7155, atk: 1734, def: 23, em: 128, cr: 69.6, cd: 69.9, heal: 0, er: 9.1 };
  const first = [['生命值上限', '+7,155'], ['攻击力', '+1,734'], ['防御力', '+23'], ['元素精通', '+128'],
    ['体力上限', '240'], ['暴击率', '+69.6%'], ['暴击伤害', '+69.9%'], ['治疗加成', '+0.0%'],
    ['受治疗加成', '+0.0%'], ['元素充能效率', '+9.1%'], ['冷却缩减', '+0.0%'], ['护盾强效', '+0.0%']];
  assert.deepEqual(await feed('paste', first, .5), expected);
  assert.deepEqual(await read(), before);
  const more = [['冰元素伤害加成', '+46.6%'], ['冰元素抗性', '+0.0%'], ['火元素伤害加成', '+0.0%']];
  assert.deepEqual(await feed('drop', more, 1), { ...expected, Cryo: 46.6, Pyro: 0 });
  assert.ok(await page.$eval('.dialog-body', e => e.scrollWidth <= e.clientWidth));
  await page.$eval('[data-bind="scan:rows:1:value"]', el => {
    el.value = 1700;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('applyScan');
  assert.equal((await read()).atk, 1700);
  assert.equal((await read()).Cryo, 46.6);
  await click('close');
  await click('edit:1');
  await click('tab:artifacts');
  const ally = await read();
  await click('scan');
  assert.deepEqual(await feed('file', first, 1), expected);
  await click('back');
  assert.deepEqual(await read(), ally);
  assert.deepEqual(issues, []);
  console.log('通过截图预览、追加、纠错、应用、队友取消和本地处理检查');
} finally { await browser.close(); }
