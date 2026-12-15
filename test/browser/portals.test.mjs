import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

// Exercise both live cameras in the public example without a directory or CDN.
test('originals and optional Bubble effects support reverse walking on one clock', { timeout: 90000 }, async t => {
  const server = spawn(process.execPath, [fileURLToPath(new URL('../../examples/animated-portals/serve.mjs', import.meta.url))],
    { env: { ...process.env, PORT: '0' } });
  t.after(() => server.kill());
  const base = String((await once(server.stdout, 'data'))[0]).trim().split(' ').at(-1);
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : [],
  });
  t.after(() => browser.close());
  for (const small of [false, true]) {
    const page = await browser.newPage({ hasTouch: small, isMobile: small,
      viewport: small ? { width: 390, height: 844 } : { width: 1060, height: 750 } });
    const errors = [];
    let navigations = 0;
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++; });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    page.on('request', req => { if (!req.url().startsWith(base.split('/examples/')[0] + '/')) errors.push(req.url()); });
    page.setDefaultTimeout(14000);
    await page.goto(base + (small ? '?bubble=1' : ''));
    await page.waitForSelector('.controls');
    assert.equal(await page.inputValue('#style'), small ? 'bubble' : 'summer');
    await page.click('#toggle');
    await page.waitForSelector('#walk:enabled');
    const time = () => page.evaluate(() => parseInt(document.querySelector('#remaining').textContent.match(/\d+/)[0]));
    const initial = await time();
    assert.ok(initial > 170 && initial <= 180, 'three minutes from ready');
    const arrive = name => page.waitForFunction(w => document.querySelector('#world').textContent === w, name);
    await page.keyboard.down('w');
    await arrive('Garage studio');
    await page.keyboard.up('w');
    assert.equal(await page.inputValue('#style'), small ? 'bubble' : 'garage');
    await page.keyboard.down('s');
    await arrive('Summer studio');
    await page.keyboard.up('s');
    assert.ok((await time()) < initial);
    if (small) {
      for (const side of ['Garage studio', 'Summer studio']) {
        await page.tap('#walk:enabled');
        await arrive(side);
        await page.waitForSelector('#walk:enabled');
      }
    }
    await page.click('#toggle');
    await page.waitForSelector('#destination:enabled');
    // A builder can install the stars on one side, keeping the return preset.
    assert.equal(await page.isEnabled('#style'), true);
    if (small) assert.equal(await page.isDisabled('#style option[value="garage"]'), true);
    await page.selectOption('#style', 'deep-space');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.click('#toggle');
    await page.waitForSelector('#walk:enabled');
    assert.equal(await page.isDisabled('#style'), true);
    await page.click('#walk');
    await arrive('Garage studio');
    await page.waitForSelector('#walk:enabled');
    assert.equal(await page.inputValue('#style'), small ? 'bubble' : 'garage');
    await page.click('#walk');
    await arrive('Summer studio');
    await page.waitForSelector('#walk:enabled');
    assert.equal(await page.inputValue('#style'), 'deep-space');
    await page.click('#toggle');
    await page.waitForSelector('#destination:enabled');
    await page.selectOption('#style', 'door-glow');
    await page.click('#toggle');
    await page.waitForSelector('#walk:enabled');
    await page.click('#walk');
    await arrive('Garage studio');
    await page.waitForSelector('#walk:enabled');
    assert.equal(await page.inputValue('#style'), small ? 'bubble' : 'garage');
    await page.click('#walk');
    await arrive('Summer studio');
    await page.waitForSelector('#walk:enabled');
    assert.equal(await page.inputValue('#style'), 'door-glow');
    await page.click('#toggle');
    await page.waitForSelector('#destination:enabled');
    await page.selectOption('#destination', 'rileys');
    await page.click('#toggle');
    await page.waitForSelector('#visit[href]');
    assert.ok(await page.isHidden('#walk'));
    assert.equal(navigations, 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
});
