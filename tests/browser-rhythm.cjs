// Optional browser check: NODE_PATH=<temporary playwright install>/node_modules node tests/browser-rhythm.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
(async () => {
  const url = process.env.DITMESH_SITE_URL || 'http://127.0.0.1:8768';
  const output = process.env.DITMESH_BROWSER_OUTPUT || '/tmp/ditmesh-browser-check/screenshots';
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const lang of ['en', 'zh']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://api.github.com/**', route => route.abort());
      await page.goto(`${url}/${lang}/`, { waitUntil: 'networkidle' });
      await page.locator('#rhythm-demo').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('#rhythm-key').isEnabled(), true);
      await page.locator('#rhythm-original').click();
      await page.waitForFunction(() => document.querySelector('#rhythm-original').getAttribute('aria-pressed') === 'true');
      assert.equal(await page.locator('#rhythm-key').getAttribute('aria-pressed'), 'false');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#rhythm-stop').isDisabled(), true);
      await page.locator('#rhythm-key').focus();
      await page.keyboard.down('Space');
      await page.waitForTimeout(90);
      await page.keyboard.up('Space');
      assert.equal((await page.locator('#rhythm-pattern').textContent()).trim(), '·');
      assert.match(await page.locator('#rhythm-status').textContent(), lang === 'zh' ? /当前标签页/ : /this tab/);
      await page.locator('#rhythm-standard').click();
      await page.waitForFunction(() => document.querySelector('#rhythm-standard').getAttribute('aria-pressed') === 'true');
      await page.waitForFunction(() => document.querySelector('#rhythm-stop').disabled);
      await page.locator('#rhythm-reset').click();
      assert.match(await page.locator('#rhythm-status').textContent(), lang === 'zh' ? /CQ/ : /Illustrative CQ/);
      const keyBox = await page.locator('#rhythm-key').boundingBox();
      await page.mouse.move(keyBox.x + keyBox.width / 2, keyBox.y + keyBox.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(360);
      await page.mouse.up();
      assert.equal((await page.locator('#rhythm-pattern').textContent()).trim(), '−');
      assert.equal(await page.locator('#rhythm-key').getAttribute('aria-pressed'), 'false');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('#rhythm-demo').screenshot({ path: path.join(output, `rhythm-${lang}-mobile.png`) });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.locator('#first-contact').scrollIntoViewIfNeeded();
      assert.equal(await page.locator('#first-contact .contact-steps li').count(), 3);
      await page.locator('#first-contact').screenshot({ path: path.join(output, `guide-${lang}-desktop.png`) });
      assert.deepEqual(errors, []);
      console.log(`${lang}: audio start/stop, keyboard and pointer timing, reset, offline API, mobile layout, first-contact guide passed`);
      await context.close();
    }
    // Deterministic browser fault injection: an obsolete unlock failure must
    // not stop the newer sample that successfully acquired the audio context.
    const raceContext = await browser.newContext();
    const racePage = await raceContext.newPage();
    await racePage.addInitScript(() => {
      window.AudioContext = class {
        constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; this.resumes = 0; window.raceAudio = this; }
        resume() {
          if (++this.resumes === 1) return new Promise((resolve, reject) => { this.rejectOld = reject; });
          this.state = 'running'; return Promise.resolve();
        }
        createOscillator() { return { frequency: { value: 0 }, connect() {}, disconnect() {}, start() {}, stop() {} }; }
        createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
        close() { return Promise.resolve(); }
      };
    });
    await racePage.route('https://api.github.com/**', route => route.abort());
    await racePage.goto(`${url}/en/`, { waitUntil: 'networkidle' });
    await racePage.locator('#rhythm-original').click();
    await racePage.locator('#rhythm-standard').click();
    await racePage.waitForFunction(() => document.querySelector('#rhythm-standard').getAttribute('aria-pressed') === 'true');
    await racePage.evaluate(() => window.raceAudio.rejectOld(new Error('obsolete unlock failure')));
    await racePage.waitForTimeout(25);
    assert.equal(await racePage.locator('#rhythm-standard').getAttribute('aria-pressed'), 'true');
    assert.match(await racePage.locator('#rhythm-status').textContent(), /Playing/);
    console.log('Audio ownership: obsolete rejected unlock preserves the newer playing sample');
    await raceContext.close();

    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
    const page = await context.newPage();
    await page.goto(`${url}/zh/`);
    assert.equal(await page.locator('#rhythm-original').isDisabled(), true);
    assert.equal(await page.locator('#first-contact .contact-steps li').count(), 3);
    console.log('No-JavaScript: honest disabled demo and readable first-contact guide passed');
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
