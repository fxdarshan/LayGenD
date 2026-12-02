// LayGenD automated checks (implementation plan, phase 7).
// Renders every screen of every config in tests/configs/ and checks the acceptance
// criteria in problemstatement.md section 11 that a script can test.
// Run: node tests/render-check.js        (needs Playwright with Chromium)
// Images are written to tests/out/ for review (AC 9 is checked by eye).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(__dirname, 'out');
const CONFIGS = path.resolve(__dirname, 'configs');
fs.mkdirSync(OUT, { recursive: true });

let failures = 0, passes = 0;
function check(ok, msg) { if (ok) passes++; else { failures++; console.error('  FAIL', msg); } }

// Runs inside the page. Returns everything the checks need for one config.
async function inspect(config) {
  const L = window.LayGenD;
  L.loadConfig(config);
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  L.sweep();
  const mk = () => { const c = document.createElement('canvas'); c.width = L.W; c.height = L.H; return c; };
  const pixels = c => c.getContext('2d').getImageData(0, 0, L.W, L.H).data;
  const region = (px, x0, y0, x1, y1) => { const out = []; for (let y = y0; y < y1; y++) out.push(px.subarray((y * L.W + x0) * 4, (y * L.W + x1) * 4)); return out; };
  const same = (a, b) => a.length === b.length && a.every((row, i) => row.length === b[i].length && row.every((v, j) => v === b[i][j]));
  const rx = L.SAFE_X, ry = L.RIBBON.y;

  const screens = L.screens();
  const shots = [], ribbons = {};
  for (const s of screens) {
    const c = mk(); L.render(c, s, false);
    const px = pixels(c);
    ribbons[s.nn + '_' + s.file] = {
      full: region(px, rx, ry, rx + 1777, L.H),
      left: region(px, rx, ry, rx + 500, L.H),
      right: region(px, rx + 1350, ry, rx + 1777, L.H)
    };
    shots.push({ key: s.nn + '_' + s.file, w: c.width, h: c.height, url: c.toDataURL('image/png') });
  }
  // dimmed base and dimmed free game scenes, for the ribbon under popups
  const dimmed = state => { const c = mk(); const ctx = c.getContext('2d'); L.drawBase(ctx, state); L.dim(ctx); const px = pixels(c); return { left: region(px, rx, ry, rx + 500, L.H), right: region(px, rx + 1350, ry, rx + 1777, L.H), full: region(px, rx, ry, rx + 1777, L.H) }; };
  const dBase = dimmed({});
  const ribbon = { baseVsRebuy: null, overlays: [] };
  const keys = Object.keys(ribbons);
  const base = ribbons[keys.find(k => k.startsWith('01_'))];
  const rebuyKey = keys.find(k => k.startsWith('07_'));
  if (rebuyKey) ribbon.baseVsRebuy = same(base.full, ribbons[rebuyKey].full);
  for (const k of keys) {
    const nn = k.slice(0, 2);
    if (['02', '03', '04', '06', '08', '09'].includes(nn)) {
      const ref = nn === '06' ? dimmed({ mode: 'freegame', feature: L.config.freeGames[0], ribbon: { message: 'FREE SPINS' } }) : dBase;
      const sides = same(ribbons[k].left, ref.left) && same(ribbons[k].right, ref.right);
      const full = ['02', '04', '09'].includes(nn) ? same(ribbons[k].full, ref.full) : null;
      ribbon.overlays.push({ key: k, sides, full });
    }
  }

  // determinism: render the base twice
  const a = mk(), b = mk(); L.render(a, screens[0], false); L.render(b, screens[0], false);
  const deterministic = a.toDataURL() === b.toDataURL();

  // JSON round trip (AC 10)
  const json = JSON.stringify(L.config);
  L.loadConfig(JSON.parse(json));
  const again = L.screens().map(s => { const c = mk(); L.render(c, s, false); return c.toDataURL('image/png'); });
  const roundTrip = again.length === shots.length && again.every((u, i) => u === shots[i].url);

  // exports: PNG and JPG blob type and decoded size (AC 1)
  const decode = async blob => { const bmp = await createImageBitmap(blob); return { type: blob.type, w: bmp.width, h: bmp.height }; };
  const png = await decode(await L.renderToBlob(screens[0]));
  L.config.export.format = 'jpg';
  const jpg = await decode(await L.renderToBlob(screens[0]));
  L.config.export.format = 'png';

  const layout = L.computeLayout();
  const boxes = screens.map(s => ({ key: s.nn + '_' + s.file, ...L.sceneBoxes(s.key) }));
  return {
    boxes,
    shots, ribbon, deterministic, roundTrip, png, jpg,
    files: screens.map(s => s.nn + '_' + s.file),
    left: L.leftItems({}).map(i => i.type), leftRebuy: L.leftItems({ rebuy: true }).map(i => ({ type: i.type, price: i.f ? L.money(L.priceOf(i.f)) : null, name: i.f ? i.f.name : null })),
    prices: L.buyables().map(f => L.money(L.priceOf(f))),
    logo: layout.logo, mascot: layout.mascot, left0y: (boxes[0].base.find(b => b.id.startsWith('left.')) || {}).y,
    rowsPerReel: [...new Set(layout.cells.map(c => c.col))].map(col => layout.cells.filter(c => c.col === col).length),
    warnings: L.warnings(), errors: L.errors()
  };
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));

  const results = {};
  for (const f of fs.readdirSync(CONFIGS).filter(f => f.endsWith('.json')).sort()) {
    const name = f.replace('.json', '');
    const config = JSON.parse(fs.readFileSync(path.join(CONFIGS, f), 'utf8'));
    const r = await page.evaluate(inspect, config);
    results[name] = r;
    console.log(`${name}: ${r.files.length} screens`);
    for (const s of r.shots) fs.writeFileSync(path.join(OUT, `${name}_${s.key}.png`), Buffer.from(s.url.split(',')[1], 'base64'));

    // AC 1: exact size, PNG and JPG
    for (const s of r.shots) check(s.w === 2500 && s.h === 999, `${name} ${s.key}: size ${s.w}x${s.h}`);
    check(r.png.type === 'image/png' && r.png.w === 2500 && r.png.h === 999, `${name}: PNG export ${JSON.stringify(r.png)}`);
    check(r.jpg.type === 'image/jpeg' && r.jpg.w === 2500 && r.jpg.h === 999, `${name}: JPG export ${JSON.stringify(r.jpg)}`);
    // AC 2: no layout box outside the safe area, no modal margin problems
    check(!r.errors.some(e => /outside the safe area/.test(e)), `${name}: box outside safe area ${r.errors}`);
    check(!r.warnings.some(w => /popup is larger/.test(w)), `${name}: popup breaks the safe area margin`);
    // AC 2 (box level): every essential element box of every screen inside 0..1777 x 0..999
    for (const sb of r.boxes) for (const b of [...sb.base, ...sb.overlay]) {
      if (!b.essential) continue;
      check(b.x >= -0.5 && b.y >= -0.5 && b.x + b.w <= 1777.5 && b.y + b.h <= 999.5, `${name} ${sb.key}: "${b.id}" outside safe area ${JSON.stringify(b)}`);
    }
    // AC 3: ribbon identical on base screens, unchanged (dimmed) under popups and overlays
    if (r.ribbon.baseVsRebuy !== null) check(r.ribbon.baseVsRebuy, `${name}: ribbon differs between base and re-buy`);
    for (const o of r.ribbon.overlays) {
      check(o.sides, `${name} ${o.key}: ribbon credit/spin area differs from the dimmed base`);
      if (o.full !== null) check(o.full, `${name} ${o.key}: ribbon differs from the dimmed base`);
    }
    // AC 7 and 10: deterministic, JSON round trip identical
    check(r.deterministic, `${name}: same seed gave different images`);
    check(r.roundTrip, `${name}: JSON round trip changed the images`);
    // 4-button limit (ARCH 6.4)
    const limitHit = r.errors.some(e => /maximum is 4/.test(e));
    check(limitHit === (name === 'too-many-buttons'), `${name}: button limit error ${limitHit ? 'raised' : 'missing'}`);
  }

  // AC 4: buy feature rule and Re-buy
  const two = results['two-buy'], four = results['four-buy'];
  // Darshan's rule (2026-12-01): 2 or more buyable free games always use one button + popup, then a Confirm Buy per feature
  check(JSON.stringify(two.left) === JSON.stringify(['buyN', 'bet']), `two-buy: left panel ${two.left}`);
  const twoPopup = two.boxes.find(b => b.key === '02_buy-feature-popup');
  check(twoPopup && twoPopup.overlay.filter(b => b.id.startsWith('modal.card.')).length === 2, 'two-buy: Buy Feature popup must show 2 cards');
  check(two.files.filter(f => f.startsWith('03_confirm-buy')).length === 2, 'two-buy: one Confirm Buy per feature');
  const rb = two.leftRebuy.find(i => i.type === 'rebuy');
  check(rb && rb.name === 'Super Free Spins' && rb.price === '$500.00', `two-buy: Re-buy ${JSON.stringify(rb)}`);
  check(JSON.stringify(four.left) === JSON.stringify(['buyN', 'bet']), `four-buy: left panel ${four.left}`);
  const popup = four.boxes.find(b => b.key === '02_buy-feature-popup');
  check(popup && popup.overlay.filter(b => b.id.startsWith('modal.card.')).length === 4, 'four-buy: Buy Feature popup must show 4 cards');
  check(four.files.includes('02_buy-feature-popup'), 'four-buy: Buy Feature popup screen missing');
  check(four.files.filter(f => f.startsWith('03_confirm-buy')).length === 4, 'four-buy: one Confirm Buy per feature');
  check(results['var7-right-logo'].left[0] === 'buy', 'var7-right-logo: single buy button');

  // AC 5: prices = priceMultiplier x baseBet, configured currency
  check(JSON.stringify(two.prices) === JSON.stringify(['$200.00', '$500.00']), `two-buy prices ${two.prices}`);
  check(JSON.stringify(four.prices) === JSON.stringify(['$200.00', '$1,000.00', '$1,000.00', '$4,000.00']), `four-buy prices ${four.prices}`);
  check(JSON.stringify(results['custom-top-right'].prices) === JSON.stringify(['€150', '€375']), `custom prices ${results['custom-top-right'].prices}`);

  // AC 6: logo positions; right side removes the mascot
  check(two.logo.x === 588 && two.logo.y === 0, 'top-center logo box');
  check(four.logo.x === 30 && four.logo.h === 190, 'top-left logo box sits above the side buttons');
  check(four.left0y >= 205, 'top-left logo pushes the side buttons down: ' + four.left0y);
  check(results['custom-top-right'].logo.x === 1380, 'top-right logo box');
  check(results['custom-top-right'].mascot && results['custom-top-right'].mascot.y >= 130, 'top-right: mascot below logo');
  check(results['var7-right-logo'].mascot === null, 'right-side logo: mascot must be removed');

  // AC 7: grid types
  check(JSON.stringify(results['jackpot-5x3'].rowsPerReel) === JSON.stringify([3, 3, 3, 3, 3]), 'grid 5x3');
  check(JSON.stringify(four.rowsPerReel) === JSON.stringify([4, 4, 4, 4, 4]), 'grid 5x4');
  check(JSON.stringify(two.rowsPerReel) === JSON.stringify([5, 5, 5, 5, 5, 5]), 'grid 6x5');
  check(JSON.stringify(results['var7-right-logo'].rowsPerReel) === JSON.stringify([3, 5, 7, 6, 4, 5, 2]), 'grid 7-col variable (entered)');
  check(results['seeded-reels'].rowsPerReel.length === 7 && results['seeded-reels'].rowsPerReel.every(n => n >= 2 && n <= 7), 'grid 7-col variable (from seed)');
  check(results['custom-top-right'].rowsPerReel.length === 8 && results['custom-top-right'].rowsPerReel[0] === 8, 'grid custom 8x8');

  // AC 8: screen set for the typical (default) config, in flow order
  const expected = ['01_base', '02_buy-feature-popup', '03_confirm-buy_free-spins', '03_confirm-buy_super-free-spins',
    '04_freegame-intro_free-spins', '05_freegame_free-spins', '05_retrigger_free-spins', '06_freegame-outro_free-spins',
    '04_freegame-intro_super-free-spins', '05_freegame_super-free-spins', '05_retrigger_super-free-spins', '06_freegame-outro_super-free-spins',
    '07_rebuy', '08_bet-popup_special-bets', '09_bigwin_nice-win', '09_bigwin_mega-win', '09_bigwin_superb', '09_bigwin_sensational', '09_bigwin_super-sensational'];
  check(JSON.stringify(two.files) === JSON.stringify(expected), `default screen list ${two.files}`);

  check(pageErrors.length === 0, `page errors: ${pageErrors}`);
  await browser.close();
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
