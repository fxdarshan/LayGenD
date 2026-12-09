// LayGenD edge case checks (edge-cases.md): text always fits a resized element,
// duplicate names, zero / negative numbers, empty bet groups, non-Latin names, cut-down imports.
// Run: node tests/edge-check.js   (needs Playwright with Chromium)
const { chromium } = require('playwright');
const path = require('path');

let failures = 0, passes = 0;
function check(ok, msg) { if (ok) passes++; else { failures++; console.error('  FAIL', msg); } }

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));

  // Text fit: shrink a popup or element, then compare pixels outside its box with and without its text.
  // Any difference means text spilled out of the box.
  async function spill(cfg, screenKey, parentId, size) {
    return page.evaluate(([cfg, key, pid, size]) => {
      const L = LayGenD;
      L.loadConfig(cfg);
      const boxes = () => { const b = L.sceneBoxes(key); return [...b.base, ...b.overlay]; };
      const parent = boxes().find(e => e.id === pid);
      // only parts that sit fully inside the popup by design (buttons that hang over its edge are left out)
      const inner = new Set(boxes().filter(e => e.parent === pid && e.x >= parent.x && e.y >= parent.y && e.x + e.w <= parent.x + parent.w && e.y + e.h <= parent.y + parent.h).map(e => e.id));
      const shrunk = { x: parent.x + (parent.w - parent.w * size.w) / 2, y: parent.y + (parent.h - parent.h * size.h) / 2, w: Math.round(parent.w * size.w), h: Math.round(parent.h * size.h) };
      const scr = {}; scr[pid] = { x: Math.round(shrunk.x), y: Math.round(shrunk.y), w: shrunk.w, h: shrunk.h };
      L.loadConfig({ ...cfg, layoutOverrides: { all: {}, screens: { [key]: scr } } });
      const now = boxes(), P = now.find(e => e.id === pid);
      const kids = now.filter(e => e.parent === pid && inner.has(e.id)).map(e => e.id);
      const s = L.screens().find(s => s.key === key);
      const draw = () => { const c = document.createElement('canvas'); c.width = 2500; c.height = 999; L.render(c, s, false); return c.getContext('2d').getImageData(0, 0, 2500, 999).data; };
      const withText = draw();
      const hide = { ...scr }; kids.forEach(id => hide[id] = { visible: false });
      L.loadConfig({ ...cfg, layoutOverrides: { all: {}, screens: { [key]: hide } } });
      const noText = draw();
      // the parent's own text (an element drawing its own label) is checked by hiding nothing: compare against the box only
      const m = 6, x0 = 361 + P.x - m, x1 = 361 + P.x + P.w + m, y0 = P.y - m, y1 = P.y + P.h + m;
      let bad = 0;
      for (let y = 0; y < 999; y += 2) for (let x = 361; x < 2138; x += 2) {
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) continue;
        const i = (y * 2500 + x) * 4;
        if (Math.abs(withText[i] - noText[i]) + Math.abs(withText[i + 1] - noText[i + 1]) + Math.abs(withText[i + 2] - noText[i + 2]) > 30) bad++;
      }
      // every child box must sit inside the shrunk parent
      const inside = now.filter(e => e.parent === pid && inner.has(e.id)).every(e => e.x >= P.x - 1 && e.y >= P.y - 1 && e.x + e.w <= P.x + P.w + 1 && e.y + e.h <= P.y + P.h + 1);
      return { bad, inside, kids: kids.length };
    }, [cfg, screenKey, parentId, size]);
  }
  const shrinkCases = [
    ['06_freegame-outro_free-spins', 'overlay', { w: 0.45, h: 0.9 }],   // Darshan's screenshot: narrower outro
    ['06_freegame-outro_free-spins', 'overlay', { w: 0.3, h: 0.4 }],
    ['04_freegame-intro_free-spins', 'overlay', { w: 0.35, h: 0.6 }],
    ['03_confirm-buy_free-spins', 'modal', { w: 0.6, h: 0.6 }, { freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true }, { name: 'Super Free Spins', spins: 10, priceMultiplier: 500, buyable: true }, { name: 'Mega Free Spins', spins: 10, priceMultiplier: 1000, buyable: true }] }],   // 3 buyables: confirm popup
    ['03_confirm-buy_free-spins', 'plate', { w: 0.5, h: 0.6 }, { freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true }] }],   // one buyable: side plate
    ['03_confirm-buy_free-spins', 'plate', { w: 0.5, h: 0.6 }],   // two buyables: side plate (Darshan, 2026-12-02)
    ['08_bet-popup_special-bets', 'modal', { w: 0.6, h: 0.6 }],
    ['04_freegame-intro_free-spins', 'plaque', { w: 0.45, h: 0.6 }, { styles: { intro: 'plaque' } }],   // release F plaque
    ['06_freegame-outro_free-spins', 'plaque', { w: 0.4, h: 0.5 }, { styles: { outro: 'plaque' } }],
    ['04_feature-card_free-spins', 'modal', { w: 0.5, h: 0.7 }, { freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true, featureCard: true, cardLines: ['Land 3 or more scatters to win free spins', 'Multipliers add up'] }] }],
  ];
  for (const [key, pid, size, cfg] of shrinkCases) {
    const r = await spill(cfg || {}, key, pid, size);
    check(r.kids > 0, `${key}: ${pid} has parts`);
    check(r.inside, `${key}: parts stay inside the resized ${pid} ${JSON.stringify(size)}`);
    check(r.bad === 0, `${key}: text spills outside the resized ${pid} ${JSON.stringify(size)} (${r.bad} px)`);
  }
  // single elements resized very small: their own text stays in their box
  const own = await page.evaluate(() => {
    const L = LayGenD, out = [];
    const cases = [['01_base', 'left.buy.0'], ['01_base', 'left.buy.1'], ['01_base', 'left.bet.0'], ['01_base', 'logo'], ['09_bigwin_super-sensational', 'overlay.tierPlate'], ['09_bigwin_super-sensational', 'overlay.amountPlate'], ['05_freegame_free-spins', 'left.meter'], ['05_freegame_free-spins', 'left.fgPanel']];
    for (const [key, id] of cases) {
      L.loadConfig({});
      const b0 = [...L.sceneBoxes(key).base, ...L.sceneBoxes(key).overlay].find(e => e.id === id);
      const nb = { x: Math.round(b0.x), y: Math.round(b0.y), w: Math.round(b0.w * 0.4), h: Math.round(b0.h * 0.5) };
      const draw = (vis) => { L.loadConfig({ layoutOverrides: { all: {}, screens: { [key]: { [id]: { ...nb, visible: vis } } } } }); const c = document.createElement('canvas'); c.width = 2500; c.height = 999; L.render(c, L.screens().find(s => s.key === key), false); return c.getContext('2d').getImageData(0, 0, 2500, 999).data; };
      const a = draw(true), b = draw(false);
      let bad = 0; const m = 6;
      for (let y = 0; y < 999; y += 2) for (let x = 361; x < 2138; x += 2) {
        if (x >= 361 + nb.x - m && x <= 361 + nb.x + nb.w + m && y >= nb.y - m && y <= nb.y + nb.h + m) continue;
        const i = (y * 2500 + x) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) bad++;
      }
      out.push([key, id, bad]);
    }
    return out;
  });
  for (const [key, id, bad] of own) check(bad === 0, `${key}: "${id}" text spills when resized to 40% x 50% (${bad} px)`);

  // Gap 1: duplicate names are an error (export blocked)
  const v = cfg => page.evaluate(c => { LayGenD.loadConfig(c); LayGenD.sweep(); return { w: LayGenD.warnings(), e: LayGenD.errors(), cfg: JSON.parse(JSON.stringify(LayGenD.config)), files: LayGenD.screens().map(s => s.key) }; }, cfg);
  let r = await v({ freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true }, { name: 'free  spins', spins: 5, priceMultiplier: 200, buyable: true }] });
  check(r.e.some(e => /Two free games/.test(e)), 'duplicate free game names give an error');
  r = await v({ bigWins: [{ name: 'WIN', multiplier: 10 }, { name: 'Win', multiplier: 20 }] });
  check(r.e.some(e => /Two big win tiers/.test(e)), 'duplicate tier names give an error');
  r = await v({ betGroups: [{ name: 'Ante Bets', options: [{ name: 'A', betMultiplier: 1.5 }] }, { name: 'Ante Bets', options: [{ name: 'B', betMultiplier: 2 }] }] });
  check(r.e.some(e => /Two bet groups/.test(e)), 'duplicate bet group names give an error');
  r = await v({});
  check(!r.e.length, 'defaults have no errors: ' + r.e);
  check(new Set(r.files).size === r.files.length, 'default screen keys are unique');

  // Gap 2: zero / negative numbers are clamped, zeros warned
  r = await v({ credit: -5, baseBet: -2, freeGames: [{ name: 'FS', spins: 0, priceMultiplier: -10, outroWin: -1, buyable: true }], bigWins: [{ name: 'BIG', multiplier: -3 }] });
  check(r.cfg.credit === 0 && r.cfg.baseBet === 0, 'credit and bet clamped to 0');
  check(r.cfg.freeGames[0].spins === 1 && r.cfg.freeGames[0].priceMultiplier === 0 && r.cfg.freeGames[0].outroWin === 0, 'spins at least 1, price and outro win at least 0');
  check(r.cfg.bigWins[0].multiplier === 0, 'tier multiplier at least 0');
  check(r.w.some(w => /Base bet is 0/.test(w)) && r.w.some(w => /price of 0/.test(w)) && r.w.some(w => /multiplier of 0/.test(w)), 'zero values give warnings');

  // Gap 3: bet group without options
  r = await v({ betGroups: [{ name: 'Special Bets', options: [] }] });
  check(r.w.some(w => /has no options/.test(w)), 'empty bet group gives a warning');

  // Gap 4: non-Latin game name keeps its letters in file names
  const fn = await page.evaluate(() => { LayGenD.loadConfig({ gameName: 'ドラゴン 龍' }); return document.title && LayGenD.screens()[0] && (window.LayGenD.fileName ? LayGenD.fileName(LayGenD.screens()[0]) : null); });
  check(fn === null || /^ドラゴン-龍_/.test(fn), 'non-Latin file name ' + fn);
  const slugged = await page.evaluate(() => { LayGenD.loadConfig({ freeGames: [{ name: 'Свободные Спины', spins: 10, priceMultiplier: 100, buyable: true }] }); return LayGenD.screens().map(s => s.key).find(k => k.startsWith('05_')); });
  check(slugged === '05_freegame_свободные-спины', 'non-Latin feature name kept in screen key: ' + slugged);

  // Gap 5: cut-down imports are reported, and the note clears on the next clean load
  r = await v({ bigWins: Array.from({ length: 7 }, (_, i) => ({ name: 'T' + i, multiplier: 10 + i })), multiplierTube: { enabled: true, values: ['1', '2', '3', '4', '5', '6'] } });
  check(r.cfg.bigWins.length === 5 && r.w.some(w => /first 5 big win tiers are used; 2 more/.test(w)), 'extra tiers cut with a warning');
  check(r.w.some(w => /first 5 multiplier tube values are used; 1 more/.test(w)), 'extra tube values cut with a warning');
  r = await v({});
  check(!r.w.some(w => /were left out/.test(w)), 'cut-down note cleared on the next clean load');

  // Release E: editable popup titles, 5x5 preset, icon cards in the screen list, bottom UI band
  const e = await page.evaluate(() => {
    const L = LayGenD;
    L.loadConfig({ ...{ freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true }, { name: 'Super Free Spins', spins: 10, priceMultiplier: 500, buyable: true }, { name: 'Mega Free Spins', spins: 10, priceMultiplier: 1000, buyable: true }] }, popupTitles: { buyFeature: 'Pick a Bonus', confirmBuy: 'Are you sure?' }, betGroups: [{ name: 'Special Bets', title: 'Select a Special Bet', options: [{ name: 'A', betMultiplier: 1.5 }] }] });
    const fld = (key, id) => { const b = L.sceneBoxes(key); return ([...b.base, ...b.overlay].find(e => e.id === id) || {}).fields; };
    const t1 = fld('02_buy-feature-popup', 'modal.title'), t2 = fld('03_confirm-buy_free-spins', 'modal.title'), t3 = fld('08_bet-popup_special-bets', 'modal.title');
    L.loadConfig({ grid: { type: '5x5' } });
    const cells = L.computeLayout().cells, cols = new Set(cells.map(c => c.col)).size;
    L.loadConfig({});
    return { t1: t1 && t1[0] && t1[0].path, t2: t2 && t2[0] && t2[0].path, t3: t3 && t3[0] && t3[0].path, n5: cells.length, cols };
  });
  check(e.t1 === 'popupTitles.buyFeature' && e.t2 === 'popupTitles.confirmBuy' && e.t3 === 'betGroups.0.title', 'popup titles are editable fields ' + JSON.stringify(e));
  check(e.n5 === 25 && e.cols === 5, '5x5 grid preset gives 25 cells');
  await page.waitForTimeout(300);
  const cards = await page.evaluate(() => [...document.querySelectorAll('#tabs .thumb')].map(b => ({ svg: !!b.querySelector('.ic svg'), canvas: !!b.querySelector('canvas'), ty: b.querySelector('.ty').textContent })));
  check(cards.length && cards.every(c => c.svg && !c.canvas && c.ty.length > 3), 'screen list shows icon cards with bold type names, no tiny images');
  check(cards.some(c => /Confirm/i.test(c.ty)) && cards.some(c => /Big win/i.test(c.ty)), 'screen list names the screen types');
  const band = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 2500; c.height = 999; LayGenD.render(c, LayGenD.screens()[0], false); const g = c.getContext('2d'); const top = g.getImageData(361 + 900, 879 + 1, 1, 1).data, mid = g.getImageData(361 + 700, 879 + 100, 1, 1).data; return { top: [...top], mid: [...mid] }; });
  check(band.top[0] > 180 && band.mid[0] < 40 && band.mid[3] === 255, 'bottom UI is a solid band with a bright top edge ' + JSON.stringify(band));

  // Release F: screen styles from the reference games
  const F = await page.evaluate(() => {
    const L = LayGenD, out = {};
    const run = (name, cfg, key) => { L.loadConfig(cfg); L.sweep(); const keys = L.screens().map(s => s.key), b = L.sceneBoxes(key); out[name] = { has: keys.includes(key), ids: b ? b.overlay.map(e => e.id) : [], e: L.errors(), w: L.warnings() }; };
    run('bwFull', { styles: { bigWin: 'fullscreen' } }, '09_bigwin_mega-win');
    run('bwBanner', { styles: { bigWin: 'banner' } }, '09_bigwin_mega-win');
    run('introPlaque', { styles: { intro: 'plaque' } }, '04_freegame-intro_free-spins');
    run('outroPlaque', { styles: { outro: 'plaque' } }, '06_freegame-outro_free-spins');
    run('outroAmount', { styles: { outro: 'amountPlate' } }, '06_freegame-outro_free-spins');
    run('card', { freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true, featureCard: true, cardLines: ['A', 'B', 'C'] }] }, '04_feature-card_free-spins');
    run('active', { featureActive: { enabled: true, label: 'Bonus active' } }, '07_feature-active');
    L.loadConfig({ styles: { bigWin: 'fullscreen' } });
    const c = document.createElement('canvas'); c.width = 2500; c.height = 999; L.render(c, L.screens().find(s => s.key === '09_bigwin_mega-win'), false);
    out.fullTop = [...c.getContext('2d').getImageData(361 + 900, 880, 1, 1).data];
    L.loadConfig({ featureActive: { enabled: true } }); out.betOn = L.leftItems({ featureActive: true }).find(i => i.type === 'bet').on;
    L.loadConfig({ styles: { fgPanel: 'nope', bigWin: 42 } }); out.badStyles = L.config.styles;
    L.loadConfig({});
    return out;
  });
  for (const k of ['bwFull', 'bwBanner', 'introPlaque', 'outroPlaque', 'outroAmount', 'card', 'active']) check(F[k].has && !F[k].e.length && !F[k].w.length, `release F ${k}: screen made with no problems ${JSON.stringify(F[k])}`);
  check(F.bwFull.ids.includes('overlay.title') && F.bwFull.ids.includes('overlay.amountPlate'), 'full-screen big win: title and amount plate');
  check(F.fullTop[0] < 150, 'full-screen big win hides the bottom UI band ' + F.fullTop);
  check(F.bwBanner.ids.includes('overlay.banner'), 'banner big win has a banner');
  check(F.introPlaque.ids.includes('plaque') && F.introPlaque.ids.includes('plaque.value'), 'intro plaque parts');
  check(F.outroAmount.ids.includes('overlay.amountPlate'), 'bonus outro has an amount plate');
  check(F.card.ids.filter(i => i.startsWith('modal.line.')).length === 3, 'feature card shows one line per rule');
  check(F.betOn === true, 'feature active switches the first bet group on');
  check(F.badStyles.fgPanel === 'count' && F.badStyles.bigWin === 'plates', 'unknown styles fall back to the defaults');

  // Release G: jackpot chests, banner slots, splash and loading screens
  const Gr = await page.evaluate(() => {
    const L = LayGenD, out = {};
    const run = (name, cfg, key) => { L.loadConfig(cfg); L.sweep(); const keys = L.screens().map(s => s.key), b = L.sceneBoxes(key); out[name] = { keys, ids: b ? [...b.base, ...b.overlay].map(e => e.id) : [], e: L.errors(), w: L.warnings(), lay: L.computeLayout() }; };
    run('chests', { jackpots: { enabled: true, style: 'chests' } }, '01_base');
    run('banners', { bannerSlots: { enabled: true, labels: ['A', 'B', 'C', 'D', 'E'] } }, '01_base');
    run('start', { startScreens: { splash: true, loading: true, volatility: 9 } }, '00_splash');
    out.vol = L.config.startScreens.volatility;
    L.loadConfig({});
    return out;
  });
  check(!Gr.chests.e.length && !Gr.chests.w.length && Gr.chests.lay.jackpot.h === 130 && Gr.chests.lay.jackpot.y >= 130, 'jackpot chests: taller row clear of the logo, no problems');
  check(Gr.chests.lay.frame.y >= Gr.chests.lay.jackpot.y + Gr.chests.lay.jackpot.h, 'grid sits below the chests');
  check(Gr.banners.ids.includes('bannerSlots') && Gr.banners.lay.frame.y >= Gr.banners.lay.banners.y + Gr.banners.lay.banners.h, 'banner slots sit above the grid');
  check(Gr.banners.w.some(w => /first 4 banner slots/.test(w)), 'more than 4 banner slots cut with a warning');
  check(Gr.start.keys[0] === '00_loading' && Gr.start.keys[1] === '00_splash' && Gr.start.keys[2] === '01_base', 'loading and splash screens come first: ' + Gr.start.keys.slice(0, 3));
  check(['splash.logo', 'splash.tagline', 'splash.play', 'splash.volatility', 'splash.dontShow'].every(i => Gr.start.ids.includes(i)), 'splash screen parts');
  check(!Gr.start.e.length && Gr.vol === 5, 'start screens without problems; volatility clamped to 5');
  const cards2 = await page.evaluate(() => { LayGenD.loadConfig({ startScreens: { splash: true, loading: true } }); return new Promise(r => setTimeout(() => r([...document.querySelectorAll('#tabs .thumb .ty')].slice(0, 2).map(t => t.textContent)), 200)); });
  check(/Loading/i.test(cards2[0]) && /Splash/i.test(cards2[1]), 'screen list names the start screens ' + cards2);
  await page.evaluate(() => LayGenD.loadConfig({}));

  // Release H: game types
  const H = await page.evaluate(() => {
    const L = LayGenD, out = {};
    const ids = (key) => { L.sweep(); const b = L.sceneBoxes(key); return { ids: b ? b.base.map(e => e.id) : [], boxes: b ? b.base : [], e: L.errors(), w: L.warnings() }; };
    L.loadConfig({ gameType: 'multihold', multihold: { activeGrids: 2 } }); out.mh = ids('05_freegame_free-spins'); out.mhBase = ids('01_base');
    L.loadConfig({ gameType: 'splitGrid' }); out.sg = ids('05_freegame_free-spins');
    L.loadConfig({ gameType: 'weird', multihold: { activeGrids: 9 } }); out.bad = { t: L.config.gameType, n: L.config.multihold.activeGrids };
    L.loadConfig({});
    return out;
  });
  check(['grid.0', 'grid.1', 'grid.2', 'grid.3', 'mh.centre'].every(i => H.mh.ids.includes(i)) && !H.mh.ids.includes('grid'), 'Multihold free game: four grids and the centre label');
  check(!H.mh.e.length && !H.mh.w.length, 'Multihold free game has no problems ' + H.mh.e + H.mh.w);
  check(H.mhBase.ids.includes('grid') && !H.mhBase.ids.includes('grid.0'), 'Multihold base game keeps one grid');
  { const g = H.mh.boxes.filter(b => /^grid\.\d$/.test(b.id)); const ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    check(g.every((a, i) => g.every((b, j) => i === j || !ov(a, b))), 'Multihold grids do not overlap'); }
  check(['grid.0', 'grid.1', 'split.header.0', 'split.header.1'].every(i => H.sg.ids.includes(i)) && !H.sg.e.length && !H.sg.w.length, 'split-grid free game: two grids with headers, no problems');
  check(H.bad.t === 'standard' && H.bad.n === 4, 'unknown game type falls back to standard; grids in play clamped to 4');
  await page.evaluate(() => LayGenD.loadConfig({}));

  // grid size templates (Darshan, 2026-12-02): only 3x3, 4x4, 5x3, 5x5, 6x6, each clean and inside the safe area
  const opts = await page.evaluate(() => [...document.querySelectorAll('#templatePick option')].filter(o => o.value).map(o => o.textContent));
  check(JSON.stringify(opts) === JSON.stringify(['3x3 grid', '4x4 grid', '5x3 grid', '5x5 grid', '6x6 grid']), 'grid size templates listed: ' + opts);
  for (const g of ['3x3', '4x4', '5x3', '5x5', '6x6']) {
    await page.selectOption('#templatePick', { label: g + ' grid' }); await page.waitForTimeout(250);
    const t = await page.evaluate(() => { LayGenD.sweep(); const L = LayGenD.computeLayout(), [c, r] = LayGenD.config.grid.type.split('x').map(Number); return { type: LayGenD.config.grid.type, n: L.cells.length, want: c * r, e: LayGenD.errors(), w: LayGenD.warnings(), f: L.frame }; });
    check(t.type === g && t.n === t.want, `${g} template gives a ${g} grid (${t.n} cells)`);
    check(!t.e.length && !t.w.length, `${g} template has no problems: ${t.e} ${t.w}`);
    check(t.f.x >= 340 && t.f.x + t.f.w <= 1380 && t.f.y + t.f.h <= 879, `${g} grid sits between the side buttons and the mascot, above the ribbon`);
  }
  await page.evaluate(() => LayGenD.loadConfig({}));

  // Retrigger popup (Darshan, 2026-12-02): "+N FREE SPINS" over the free game, in both orientations
  const Rt = await page.evaluate(() => {
    const L = LayGenD, out = {};
    for (const o of ['landscape', 'portrait']) {
      L.loadConfig({ orientation: o, freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true, retriggerSpins: 5, retriggerLabel: 'Respins' }] }); L.sweep();
      const keys = L.screens().map(s => s.key), b = L.sceneBoxes('05_retrigger_free-spins'), grid = b && b.base.find(e => e.id === 'grid'), pop = b && b.overlay.find(e => e.id === 'retrigger');
      out[o] = { at: keys.indexOf('05_retrigger_free-spins') - keys.indexOf('05_freegame_free-spins'), e: L.errors(), w: L.warnings(), ids: b ? b.overlay.map(e => e.id) : [], over: !!(pop && grid && pop.x >= grid.x && pop.x + pop.w <= grid.x + grid.w && pop.y >= grid.y && pop.y + pop.h <= grid.y + grid.h), mode: b && b.base.some(e => e.id === 'left.fgPanel') };
    }
    L.loadConfig({ freeGames: [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true, retrigger: false }] }); out.off = L.screens().some(s => s.key.startsWith('05_retrigger'));
    L.loadConfig({});
    return out;
  });
  for (const o of ['landscape', 'portrait']) {
    check(Rt[o].at === 1 && Rt[o].mode, `${o}: retrigger screen follows the free game, over the free game scene`);
    check(['retrigger', 'retrigger.count', 'retrigger.label'].every(i => Rt[o].ids.includes(i)) && Rt[o].over, `${o}: retrigger popup sits over the grid ${JSON.stringify(Rt[o])}`);
    check(!Rt[o].e.length && !Rt[o].w.length, `${o}: retrigger screen has no problems ${Rt[o].e} ${Rt[o].w}`);
  }
  check(Rt.off === false, 'retrigger popup can be switched off per free game');
  await page.evaluate(() => LayGenD.loadConfig({}));

  // Portrait (architecture 21): 999 x 2500 canvas, 999 x 1777 safe area at y 361
  const Pt = await page.evaluate(async () => {
    const L = LayGenD, out = {};
    L.loadConfig({ orientation: 'portrait' }); L.sweep();
    out.geo = [L.W, L.H, L.SAFE_X, L.SAFE_Y, L.SAFE_W, L.SAFE_H, L.RIBBON.y, L.RIBBON.h];
    out.e = L.errors(); out.w = L.warnings();
    const blob = await L.renderToBlob(L.screens()[0]), bmp = await createImageBitmap(blob); out.png = [bmp.width, bmp.height];
    out.file = L.fileName(L.screens()[0]);
    const base = L.sceneBoxes('01_base').base, f = id => base.find(e => e.id === id);
    out.grid = f('grid'); out.logo = f('logo'); out.left = base.filter(e => e.id.startsWith('left.'));
    out.inside = ['09_bigwin_mega-win', '03_confirm-buy_free-spins', '06_freegame-outro_free-spins'].every(k => { const b = L.sceneBoxes(k); return [...b.base, ...b.overlay].every(e => e.x >= -0.5 && e.y >= -0.5 && e.x + e.w <= 999.5 && e.y + e.h <= 1777.5); });
    // manual edits are kept per orientation
    L.loadConfig({ orientation: 'portrait', portraitOverrides: { all: { logo: { x: 100 } }, screens: {} }, layoutOverrides: { all: { logo: { x: 900 } }, screens: {} } });
    out.pLogo = L.sceneBoxes('01_base').base.find(e => e.id === 'logo').x;
    L.loadConfig({ portraitOverrides: { all: { logo: { x: 100 } }, screens: {} }, layoutOverrides: { all: { logo: { x: 900 } }, screens: {} } });
    out.lLogo = L.sceneBoxes('01_base').base.find(e => e.id === 'logo').x; out.lGeo = [L.W, L.H];
    L.loadConfig({ orientation: 'sideways' }); out.bad = L.config.orientation;
    // every template and style is clean in portrait
    out.tplProblems = [];
    const sel = document.querySelector('#templatePick');
    for (const o of [...sel.options].filter(o => o.value !== '')) {
      sel.value = o.value; sel.dispatchEvent(new Event('change'));
      L.loadConfig({ ...JSON.parse(JSON.stringify(L.config)), orientation: 'portrait' }); L.sweep();
      if (L.errors().length || L.warnings().length) out.tplProblems.push(o.textContent + ': ' + [...L.errors(), ...L.warnings()].join(' | '));
    }
    L.loadConfig({ orientation: 'portrait', styles: { bigWin: 'banner', intro: 'plaque', outro: 'amountPlate', fgPanel: 'lastSpin', fgRibbon: 'winAndSpins' }, featureActive: { enabled: true }, startScreens: { splash: true, loading: true }, jackpots: { enabled: true, style: 'chests' }, bannerSlots: { enabled: true } });
    L.sweep(); out.allOn = [...L.errors(), ...L.warnings()];
    L.loadConfig({});
    return out;
  });
  check(JSON.stringify(Pt.geo) === JSON.stringify([999, 2500, 0, 361, 999, 1777, 1300, 477]), 'portrait geometry ' + Pt.geo);
  check(!Pt.e.length && !Pt.w.length, 'portrait default has no problems: ' + Pt.e + Pt.w);
  check(Pt.png[0] === 999 && Pt.png[1] === 2500, 'portrait export is 999 x 2500 ' + Pt.png);
  check(/_01_base_portrait\.png$/.test(Pt.file), 'portrait file name ' + Pt.file);
  check(Pt.grid.x >= 0 && Pt.grid.x + Pt.grid.w <= 999 && Pt.grid.y >= Pt.logo.y + Pt.logo.h - 20 && Pt.grid.w > 800, 'portrait grid spans the width under the logo');
  check(Pt.left.length >= 2 && Pt.left.every(b => Math.abs(b.y - Pt.left[0].y) < 1) && Pt.left.every(b => b.y >= Pt.grid.y + Pt.grid.h && b.y + b.h <= 1300), 'portrait side buttons sit in one row between the grid and the bottom UI');
  check(Pt.inside, 'portrait popups and big wins stay inside the safe area');
  check(Pt.pLogo === 100 && Pt.lLogo === 900 && Pt.lGeo[0] === 2500, 'manual edits are kept per orientation');
  check(Pt.bad === 'landscape', 'unknown orientation falls back to landscape');
  check(!Pt.tplProblems.length, 'every template is clean in portrait: ' + Pt.tplProblems.join(' / '));
  check(!Pt.allOn.length, 'all styles and extra screens clean in portrait: ' + Pt.allOn);
  // orientation switch in the toolbar resizes the preview
  await page.click('#oPort'); await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ w: document.querySelector('#stage').width, h: document.querySelector('#stage').height, on: document.querySelector('#oPort').classList.contains('on'), o: LayGenD.config.orientation }));
  check(st.w === 999 && st.h === 2500 && st.on && st.o === 'portrait', 'Portrait button switches the preview ' + JSON.stringify(st));
  await page.click('#oLand'); await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelector('#stage').width === 2500 && LayGenD.config.orientation === 'landscape'), 'Landscape button switches back');
  // Export in both orientations: one ZIP with landscape and _portrait files
  await page.evaluate(() => LayGenD.loadConfig({ bigWins: [{ name: 'BIG', multiplier: 10 }], betGroups: [] }));
  await page.click('#btnZip'); await page.check('#expBoth');
  const btnText = await page.textContent('#expGo');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#expGo')]);
  const zbuf = require('fs').readFileSync(await dl.path()).toString('latin1');
  const nLand = (zbuf.match(/_01_base\.png/g) || []).length, nPort = (zbuf.match(/_01_base_portrait\.png/g) || []).length;
  check(nLand > 0 && nPort > 0, `both-orientation ZIP holds landscape and portrait files (${nLand}, ${nPort})`);
  check(/Download \d+ images/.test(btnText), 'export button counts images in both orientations: ' + btnText);
  check(await page.evaluate(() => LayGenD.W === 2500 && !LayGenD.portrait), 'export in both orientations leaves the current orientation as it was');
  await page.evaluate(() => LayGenD.loadConfig({}));

  // Buy rule (Darshan, 2026-12-02): 1-2 buyables -> a priced button each, 3+ -> one Buy Feature button; follows edits
  const BR = await page.evaluate(() => {
    const L = LayGenD, fg = n => Array.from({ length: n }, (_, i) => ({ name: 'F' + i, spins: 10, priceMultiplier: 100 * (i + 1), buyable: true }));
    const left = () => L.sceneBoxes('01_base').base.filter(e => e.id.startsWith('left.')).map(e => e.id).join(' ');
    const out = {};
    for (const n of [0, 1, 2, 3, 4]) { L.loadConfig({ freeGames: fg(n) }); out[n] = [left(), L.screens().some(s => s.key === '02_buy-feature-popup')]; }
    L.loadConfig({ freeGames: fg(3) }); L.config.freeGames[2].buyable = false; out.edit = left();
    L.loadConfig({}); return out;
  });
  check(BR[0][0] === 'left.bet.0' && !BR[0][1], 'no buyables: only the bet group ' + BR[0]);
  check(BR[1][0] === 'left.buy.0 left.bet.0' && !BR[1][1], '1 buyable: one priced button ' + BR[1]);
  check(BR[2][0] === 'left.buy.0 left.buy.1 left.bet.0' && !BR[2][1], '2 buyables: two priced buttons, then special bets, no popup ' + BR[2]);
  check(BR[3][0] === 'left.buyN left.bet.0' && BR[3][1], '3 buyables: one Buy Feature button and popup ' + BR[3]);
  check(BR[4][0] === 'left.buyN left.bet.0' && BR[4][1], '4 buyables: one Buy Feature button and popup ' + BR[4]);
  check(BR.edit === 'left.buy.0 left.buy.1 left.bet.0', 'turning one of 3 buyables off splits the button again ' + BR.edit);

  // Tumble meter over the frame (architecture 30, Darshan 2026-12-03)
  const TMc = await page.evaluate(() => {
    const L = LayGenD, bad = [], seen = { base: 0, fg: 0 };
    const hit = (A, B) => Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) > 1 && Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) > 1;
    for (const orientation of ['landscape', 'portrait'])
      for (const grid of ['3x3', '4x4', '5x3', '6x5', '6x6', '8x8', '7col-variable'])
        for (const pos of ['top-center', 'top-left', 'top-right', 'right-side'])
          for (const extra of [{}, { jackpots: { enabled: true, style: 'chests' } }, { bannerSlots: { enabled: true }, multiplierHolders: { enabled: true } }, { logo: { bannerAboveGrid: true } }, { multiplierTube: { enabled: true } }])
            for (const gameType of ['standard', 'multihold', 'splitGrid']) {
              if (gameType !== 'standard' && (grid !== '6x5' || Object.keys(extra).length)) continue;
              const conf = { orientation, gameType, grid: { type: grid }, logo: { position: pos }, tumbleMeter: { enabled: true }, ...extra };
              if (extra.logo) conf.logo = { position: pos, bannerAboveGrid: true };
              L.loadConfig(conf);
              const tag = [orientation, grid, pos, JSON.stringify(extra), gameType].join('/');
              if (L.errors().length) bad.push(tag + ' errors ' + L.errors());
              for (const s of L.screens().filter(s => /^(01_base|05_freegame_free-spins)$/.test(s.key))) {
                const els = L.sceneBoxes(s.key).base, tm = els.find(e => e.id === 'tumbleMeter');
                if (!tm) { bad.push(tag + ' no meter on ' + s.key); continue; }
                seen[s.key.startsWith('01') ? 'base' : 'fg']++;
                if (tm.x < -0.5 || tm.y < -0.5 || tm.x + tm.w > L.SAFE_W + 0.5) bad.push(`${tag} meter leaves the play area`);
                for (const o of els) if (o.id !== 'tumbleMeter' && o.essential && o.id !== 'backdrop' && o.parent !== 'holders' && hit(tm, o)) bad.push(`${tag} meter overlaps ${o.id} on ${s.key}`);
              }
            }
    L.loadConfig({ tumbleMeter: { enabled: true, showOn: 'freegame' } });
    const fgOnly = !L.sceneBoxes('01_base').base.some(e => e.id === 'tumbleMeter') && L.sceneBoxes('05_freegame_free-spins').base.some(e => e.id === 'tumbleMeter');
    L.loadConfig({ tumbleMeter: { enabled: true, showOn: 'nope', tumbles: -4, label: '' } }); const T = L.config.tumbleMeter;
    L.loadConfig({}); const def = !L.sceneBoxes('01_base').base.some(e => e.id === 'tumbleMeter');
    return { bad: bad.slice(0, 10), nBad: bad.length, seen, fgOnly, T, def };
  });
  check(TMc.nBad === 0, `tumble meter sits over the frame, clear of everything else (${TMc.nBad}): ` + TMc.bad.join(' | '));
  check(TMc.seen.base > 0 && TMc.seen.fg > 0, 'tumble meter on base game and free games ' + JSON.stringify(TMc.seen));
  check(TMc.fgOnly, 'tumble meter "Free games only" leaves the base game clear');
  check(TMc.T.showOn === 'both' && TMc.T.tumbles === 0 && TMc.T.label === 'TUMBLE WIN', 'bad tumble meter values are cleaned up ' + JSON.stringify(TMc.T));
  check(TMc.def, 'tumble meter is off by default');

  // Multiplier holders row (architecture 23, edge-cases 21): every look, count, grid, logo, game type and orientation
  const MH = await page.evaluate(() => {
    const L = LayGenD, bad = [], seen = { base: 0, fg: 0 };
    const hit = (A, B) => Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) > 1 && Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) > 1;
    for (const orientation of ['landscape', 'portrait'])
      for (const look of ['heads', 'cannons', 'boxes', 'plaques'])
        for (const count of [2, 4, 8])
          for (const grid of ['3x3', '5x3', '6x5', '6x6', '8x8', '7col-variable'])
            for (const pos of ['top-center', 'top-left', 'right-side'])
              for (const gameType of ['standard', 'multihold', 'splitGrid']) {
                if ((grid !== '6x6' || pos !== 'top-center') && (look !== 'heads' || count !== 4)) continue;   // full grid only for the main case
                L.loadConfig({ orientation, gameType, grid: { type: grid }, logo: { position: pos }, multiplierTube: { enabled: grid === '5x3' }, jackpots: { enabled: grid === '8x8' }, multiplierHolders: { enabled: true, look, count } });
                const tag = [orientation, look, count, grid, pos, gameType].join('/');
                if (L.errors().length) bad.push(tag + ' errors ' + L.errors());
                for (const s of L.screens().filter(s => /^(01_base|05_freegame_)/.test(s.key))) {
                  const els = L.sceneBoxes(s.key).base, row = els.find(e => e.id === 'holders'), kids = els.filter(e => e.parent === 'holders');
                  if (!row) { bad.push(tag + ' no row on ' + s.key); continue; }
                  seen[s.key.startsWith('01') ? 'base' : 'fg']++;
                  if (kids.length !== count) bad.push(`${tag} ${kids.length} holders`);
                  const grid0 = els.find(e => e.id === 'grid');
                  for (const k of [row, ...kids]) {
                    if (k.x < -0.5 || k.y < -0.5 || k.x + k.w > L.SAFE_W + 0.5 || k.y + k.h > L.RIBBON.y + 0.5) bad.push(`${tag} ${k.id} leaves the play area on ${s.key}`);
                    for (const o of els) {
                      if (o.id === 'holders' || o.parent === 'holders' || !o.essential || o.id === 'backdrop') continue;
                      if (/^(grid|mh|split)/.test(o.id) || o.id === 'tube') { if (o.y + o.h - k.y > (look === 'plaques' ? 1 : 46)) if (hit(k, o) && o.y + o.h > k.y + 46) bad.push(`${tag} ${k.id} covers ${o.id}`); continue; }
                      if (hit(k, o)) bad.push(`${tag} ${k.id} overlaps ${o.id} on ${s.key}`);
                    }
                  }
                  if (grid0 && look === 'plaques' && row.y < grid0.y + grid0.h - 1) bad.push(tag + ' plaques cover the grid');
                }
              }
    L.loadConfig({ multiplierHolders: { enabled: true, count: 6, values: ['3x', '5x'] } });
    const v = L.config.multiplierHolders.values.join(' ');
    L.loadConfig({ multiplierHolders: { enabled: true, count: 20, values: ['1x','2x','3x','4x','5x','6x','7x','8x','9x','10x'] } });
    const cut = L.config.multiplierHolders;
    L.loadConfig({ multiplierHolders: { enabled: true, look: 'lasers' } });
    const lk = L.config.multiplierHolders.look;
    L.loadConfig({ multiplierHolders: { enabled: true } }); const off = L.sceneBoxes('01_base').base.some(e => e.id === 'holders');
    L.loadConfig({}); const def = L.sceneBoxes('01_base').base.some(e => e.id === 'holders');
    return { bad: bad.slice(0, 12), nBad: bad.length, seen, v, cut: [cut.count, cut.values.length], lk, off, def };
  });
  check(MH.nBad === 0, `multiplier holders sit under the grid, inside the play area, clear of other elements (${MH.nBad}): ` + MH.bad.join(' | '));
  check(MH.seen.base > 0 && MH.seen.fg > 0, 'holders show on the base game and the free games ' + JSON.stringify(MH.seen));
  check(MH.v === '3x 5x 10x 20x 40x 80x', 'missing holder values double the last one: ' + MH.v);
  check(MH.cut[0] === 8 && MH.cut[1] === 8, 'holders are capped at 8 ' + MH.cut);
  check(MH.lk === 'heads', 'unknown holder look falls back to heads: ' + MH.lk);
  check(MH.off && !MH.def, 'holders show only when turned on');
  const tpls = await page.evaluate(() => [...document.querySelectorAll('select option')].filter(o => / grid$/.test(o.textContent)).map(o => o.textContent).join(', '));
  check(tpls === '3x3 grid, 4x4 grid, 5x3 grid, 5x5 grid, 6x6 grid', 'templates are the five grid sizes only: ' + tpls);

  // Choose your feature screen (architecture 24, edge-cases 22)
  const FC = await page.evaluate(() => {
    const L = LayGenD, bad = [], ch = n => Array.from({ length: n }, (_, i) => ({ name: 'Feature ' + (i + 1) + ' with a long name', value: (10 + i) + ' FREE SPINS', description: 'A long description of what happens in this feature, with multipliers and wilds' }));
    for (const orientation of ['landscape', 'portrait'])
      for (const n of [2, 3, 4, 5, 6, 7]) {
          L.loadConfig({ orientation, featureChoice: { enabled: true, choices: ch(n) } });
          const tag = [orientation, n].join('/'), list = L.screens(), i = list.findIndex(s => s.key === '04_feature-choice');
          if (i < 0) { bad.push(tag + ' no screen'); continue; }
          if (i > list.findIndex(s => s.key.startsWith('04_freegame-intro'))) bad.push(tag + ' choice comes after the intro');
          const ov = L.sceneBoxes('04_feature-choice').overlay, cards = ov.filter(e => e.id.startsWith('choice.card.'));
          if (cards.length !== Math.min(6, n)) bad.push(`${tag} ${cards.length} cards`);
          for (const e of ov) if (e.x < -0.5 || e.y < -0.5 || e.x + e.w > L.SAFE_W + 0.5 || e.y + e.h > L.RIBBON.y + 0.5) bad.push(`${tag} ${e.id} leaves the play area`);
          for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) { const A = cards[a], B = cards[b]; if (A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h) bad.push(`${tag} cards ${a} and ${b} overlap`); }
          const fr = ov.find(e => e.id === 'choice');
          for (const e of ov) if (e !== fr && (e.x < fr.x - 0.5 || e.y < fr.y - 0.5 || e.x + e.w > fr.x + fr.w + 0.5 || e.y + e.h > fr.y + fr.h + 0.5)) bad.push(`${tag} ${e.id} outside the frame`);
          if (cards.some(c => c.fields.length !== 3)) bad.push(tag + ' cards need title, value and description fields');
          if (L.errors().length) bad.push(tag + ' errors ' + L.errors());
        }
    L.loadConfig({ featureChoice: { enabled: true, choices: ch(1) } });
    const one = !L.screens().some(s => s.key === '04_feature-choice') && L.warnings().some(w => /at least 2 cards/.test(w));
    L.loadConfig({ featureChoice: { enabled: false } }); const off = !L.screens().some(s => s.key === '04_feature-choice');
    L.loadConfig({ freeGames: [{ name: 'Only One', spins: 10, priceMultiplier: 100, buyable: true }], featureChoice: { enabled: true } }); const indep = L.screens().some(s => s.key === '04_feature-choice');
    L.loadConfig({ featureChoice: { enabled: true, title: '  ', choices: [1, null, { name: 'X' }] } }); const C = L.config.featureChoice;
    L.loadConfig({});
    return { bad: bad.slice(0, 10), nBad: bad.length, one, off, indep, title: C.title, ch: C.choices.length };
  });
  check(FC.nBad === 0, `choice screen: cards fit, sit in the frame, come before the intro (${FC.nBad}): ` + FC.bad.join(' | '));
  check(FC.one, 'one card: no choice screen, a warning instead');
  check(FC.indep, 'choice cards are their own list, not tied to the free games');
  check(FC.off, 'choice screen only when turned on');
  check(FC.title === 'CHOOSE YOUR FEATURE' && FC.ch === 1, 'empty title and bad choices are cleaned up ' + JSON.stringify(FC));

  const sections = await page.evaluate(() => [...document.querySelectorAll('#form details.sec > summary')].map(x => x.textContent));
  check(sections.includes('Choose your feature') && sections.includes('Multiplier holders (throwers, cannons, boxes)'), 'own categories for the choice screen and the holders: ' + sections.join(' / '));
  await page.evaluate(() => { const d = [...document.querySelectorAll('#form details.sec')].find(d => d.querySelector('summary').textContent === 'Choose your feature'); d.open = true; });
  const nb0 = await page.evaluate(() => LayGenD.config.featureChoice.choices.length);
  await page.locator('#form details.sec[open] .pick button', { hasText: 'Add' }).click(); await page.waitForTimeout(200);
  check(await page.evaluate(() => LayGenD.config.featureChoice.choices.length) === nb0 + 1, 'Add puts a new card on the choice screen');
  await page.evaluate(() => LayGenD.loadConfig({}));

  // clicking a screen opens its section in the left panel (Darshan, 2026-12-02)
  await page.evaluate(() => LayGenD.loadConfig({ featureChoice: { enabled: true } })); await page.waitForTimeout(300);
  const openAfter = async key => { await page.click(`#tabs .thumb[data-id="${key}"]`); await page.waitForTimeout(250);
    return page.evaluate(() => { const d = [...document.querySelectorAll('#form details.sec')].filter(d => d.open); return { n: d.length, s: d[0] && d[0].querySelector('summary').textContent, pick: d[0] && d[0].querySelector('.pick select') ? d[0].querySelector('.pick select').value : null }; }); };
  let oe = await openAfter('03_confirm-buy_super-free-spins');
  check(oe.n === 1 && oe.s === 'Free games and buy feature' && oe.pick === '1', 'Confirm Buy: Super Free Spins opens Free games on that game ' + JSON.stringify(oe));
  oe = await openAfter('04_feature-choice'); check(oe.s === 'Choose your feature', 'choice screen opens its section ' + JSON.stringify(oe));
  oe = await openAfter('09_bigwin_superb'); check(oe.s === 'Big wins' && oe.pick === '2', 'big win opens Big wins on that tier ' + JSON.stringify(oe));
  oe = await openAfter('08_bet-popup_special-bets'); check(oe.s === 'Bet groups', 'bet popup opens Bet groups ' + JSON.stringify(oe));
  oe = await openAfter('01_base'); check(oe.s === 'Grid', 'base game opens Grid ' + JSON.stringify(oe));
  await page.evaluate(() => LayGenD.loadConfig({}));

  // reverse: opening a section by hand goes to its screen(s) in the strip (Darshan, 2026-12-03)
  await page.evaluate(() => LayGenD.loadConfig({ startScreens: { loading: true } })); await page.waitForTimeout(300);
  await page.click('#tabs .thumb[data-id="01_base"]'); await page.waitForTimeout(200);
  const viaSection = async name => { await page.locator('#form details.sec > summary', { hasText: name }).first().click(); await page.waitForTimeout(250);
    return page.evaluate(() => ({ cur: document.querySelector('#tabs .thumb.active').dataset.id, rel: [...document.querySelectorAll('#tabs .thumb.rel')].map(b => b.dataset.id) })); };
  let rv = await viaSection('Big wins');
  check(rv.rel.length === 1 && rv.cur === rv.rel[0] && rv.cur.startsWith('09_bigwin'), 'opening Big wins shows its big win screen ' + JSON.stringify(rv));
  rv = await viaSection('Screen styles');
  check(rv.rel.includes(rv.cur) && rv.rel.includes('00_loading') && rv.rel.some(k => k.startsWith('09_bigwin')) && rv.rel.some(k => k.startsWith('04_freegame-intro')), 'opening Screen styles highlights every styled screen ' + JSON.stringify(rv));
  rv = await viaSection('Free games and buy feature');
  check(rv.cur.startsWith('03_confirm-buy') && rv.rel.includes(rv.cur) && rv.rel.some(k => k.startsWith('05_freegame_')), 'opening Free games goes to the picked free game screens ' + JSON.stringify(rv));
  await page.selectOption('#form details.sec[open] .pick select', '0'); await page.waitForTimeout(250);
  rv = await page.evaluate(() => document.querySelector('#tabs .thumb.active').dataset.id);
  check(rv === '03_confirm-buy_free-spins', 'picking another free game moves to its screen: ' + rv);
  rv = await viaSection('Export'); check(rv.cur === '03_confirm-buy_free-spins' && !rv.rel.length, 'Export has no screen: the preview stays ' + JSON.stringify(rv));
  await page.evaluate(() => LayGenD.loadConfig({}));

  // Screen styles stays open while editing and shows the screen a style changes (Darshan, 2026-12-03)
  await page.locator('#form details.sec > summary', { hasText: 'Screen styles' }).click(); await page.waitForTimeout(300);
  const stSt = () => page.evaluate(() => ({ open: [...document.querySelectorAll('#form details.sec')].filter(d => d.open).map(d => d.querySelector('summary').textContent).join(), cur: document.querySelector('#tabs .thumb.active').dataset.id }));
  await page.locator('#form details.sec[open] select').nth(0).selectOption('banner'); await page.waitForTimeout(300);
  let ss = await stSt(); check(ss.open === 'Screen styles' && ss.cur.startsWith('09_bigwin'), 'big win style: section stays open, a big win is shown ' + JSON.stringify(ss));
  await page.locator('#form details.sec[open] select').nth(2).selectOption('plaque'); await page.waitForTimeout(300);
  ss = await stSt(); check(ss.open === 'Screen styles' && ss.cur.startsWith('06_freegame-outro'), 'outro style: section stays open, an outro is shown ' + JSON.stringify(ss));
  await page.locator('#form details.sec > summary', { hasText: 'Game type' }).click(); await page.waitForTimeout(300);
  await page.locator('#form details.sec[open] select').first().selectOption('multihold'); await page.waitForTimeout(300);
  ss = await stSt(); check(ss.open === 'Game type', 'Game type stays open after a change ' + JSON.stringify(ss));
  await page.evaluate(() => LayGenD.loadConfig({}));

  // Symbols (edge-cases 26): migration, limits, off specials, names on the grid and in the win summary
  {
    let q = await v({ symbols: { high: 3, low: 4, lowStyle: 'cardRanks', specials: ['WILD', 'SCATTER'] } });
    check(JSON.stringify(q.cfg.symbols) === JSON.stringify({ high: ['H1', 'H2', 'H3'], low: ['A', 'K', 'Q', 'J'], specials: [{ name: 'WILD', on: true }, { name: 'SCATTER', on: true }] }), 'old symbol counts become names ' + JSON.stringify(q.cfg.symbols));
    q = await v({ symbols: { high: Array.from({ length: 10 }, (_, i) => 'Hero' + i), low: ['A', 'A', '  ', 'K'], specials: Array.from({ length: 12 }, (_, i) => ({ name: 'S' + i, on: i % 2 === 0 })) } });
    check(q.cfg.symbols.high.length === 8 && q.w.some(w => /first 8 high symbols are used; 2 more/.test(w)), 'more than 8 high symbols cut with a warning');
    check(JSON.stringify(q.cfg.symbols.low) === JSON.stringify(['A', 'A 2', 'K']), 'blank low names dropped, duplicates renamed ' + JSON.stringify(q.cfg.symbols.low));
    check(q.cfg.symbols.specials.length === 10 && q.w.some(w => /first 10 special symbols/.test(w)), 'more than 10 specials cut with a warning');
    const set = await page.evaluate(() => { LayGenD.loadConfig({ symbols: { high: ['Dragon'], low: ['A'], specials: [{ name: 'WILD', on: true }, { name: 'COIN', on: false }] } }); return { labels: LayGenD.symbolSet().map(s => s.label), drawn: [...new Set(LayGenD.pickSymbols(400, 3).map(s => s.label))].sort() }; });
    check(JSON.stringify(set.labels) === JSON.stringify(['Dragon', 'A', 'WILD']), 'switched-off special left out of the symbol set ' + JSON.stringify(set.labels));
    check(JSON.stringify(set.drawn) === JSON.stringify(['A', 'Dragon', 'WILD']), 'random grid uses the named symbols only ' + JSON.stringify(set.drawn));
    q = await v({ symbols: { high: [], low: [], specials: [] }, winSummary: { enabled: true } });
    check(!q.e.length && q.files.length > 3, 'no symbols at all still renders');
    q = await v({ symbols: { high: ['Dragon', 'Tiger'], low: ['A'] }, winSummary: { enabled: true, rows: [{ count: 9, amount: 3, symbol: 'Tiger' }, { count: 8, amount: 1, symbol: 'Gone' }, { count: 7, amount: 1 }] } });
    check(q.cfg.winSummary.rows.map(r => r.symbol).join() === 'Tiger,Tiger,A', 'summary rows keep a known symbol and fall back for unknown ones ' + JSON.stringify(q.cfg.winSummary.rows));
    // form: Symbols section with add, rename, remove, toggle
    await page.evaluate(() => LayGenD.loadConfig({}));
    await page.evaluate(() => [...document.querySelectorAll('#form details.sec > summary')].find(s => s.textContent === 'Symbols').click()); await page.waitForTimeout(200);
    const fo = await page.evaluate(() => { const d = document.querySelector('#form details.sec[open]'); return { t: d.querySelector('summary').textContent, rows: d.querySelectorAll('.symrow').length, grid: !![...document.querySelectorAll('#form details.sec')].find(x => x.querySelector('summary').textContent === 'Grid').textContent.match(/High symbols/) }; });
    check(fo.t === 'Symbols' && fo.rows === 16 && !fo.grid, 'Symbols section lists 4 high, 6 low and 6 specials, Grid no longer has symbol fields ' + JSON.stringify(fo));
    const nameIn = page.locator('#form .symrow[data-sym="high.0"] input[type=text]');
    await nameIn.fill('Dragon'); await nameIn.press('Tab'); await page.waitForTimeout(200);
    await page.evaluate(() => document.querySelector('#form .symrow[data-sym="specials.0"] input[type=checkbox]').click()); await page.waitForTimeout(200);
    const after = await page.evaluate(() => ({ h: LayGenD.config.symbols.high[0], wild: LayGenD.config.symbols.specials[0].on, open: document.querySelector('#form details.sec[open] summary').textContent, labels: LayGenD.symbolSet().map(s => s.label) }));
    check(after.h === 'Dragon' && after.wild === false && !after.labels.includes('WILD') && after.labels.includes('Dragon') && after.open === 'Symbols', 'rename and switch off from the form, section stays open ' + JSON.stringify(after));
    await page.evaluate(() => document.querySelector('#form .symrow[data-sym="low.5"] .x').click()); await page.waitForTimeout(200);
    check(await page.evaluate(() => LayGenD.config.symbols.low.length === 5), 'remove a low symbol');
    await page.evaluate(() => [...document.querySelectorAll('#form button')].find(b => /^Card ranks/.test(b.textContent)).click()); await page.waitForTimeout(200);
    check(await page.evaluate(() => LayGenD.config.symbols.low.join() === 'A,K,Q,J,10'), 'Card ranks button names the low symbols');
    await page.evaluate(() => LayGenD.loadConfig({}));
  }

  // Holders per game mode, steady strip, two-way highlight (edge-cases 27, architecture 33)
  {
    const parts = (cfg, re) => page.evaluate(([c, r]) => { LayGenD.loadConfig(c); const s = LayGenD.screens().find(s => new RegExp(r).test(s.file)); return LayGenD.sceneBoxes(s.key).base.filter(e => /^holders\./.test(e.id)).map(e => e.id); }, [cfg, re]);
    const fgs = h1 => [{ name: 'Free Spins', spins: 10, priceMultiplier: 100, buyable: true, holders: h1 }, { name: 'Super Free Spins', spins: 10, priceMultiplier: 250, buyable: true, holders: { enabled: false } }];
    const mixed = { multiplierHolders: { enabled: true, count: 4 }, freeGames: fgs({ enabled: true, look: 'cannons', count: 6, values: ['5x', '10x'] }) };
    check((await parts(mixed, '^base$')).length === 4, 'base game shows its own 4 holders');
    check((await parts(mixed, '^freegame_free-spins$')).length === 6, 'Free Spins shows its own 6 holders');
    check((await parts(mixed, '^freegame_super-free-spins$')).length === 0, 'Super Free Spins with holders off shows none');
    const look = await page.evaluate(() => [LayGenD.config.multiplierHolders.look, LayGenD.config.freeGames[0].holders.look, LayGenD.config.freeGames[0].holders.values.join(' ')]);
    check(look[0] === 'heads' && look[1] === 'cannons' && look[2] === '5x 10x 20x 40x 80x 160x', 'look and values per mode ' + look);
    const mig = await page.evaluate(() => { LayGenD.loadConfig({ multiplierHolders: { enabled: true, count: 5, look: 'boxes' } }); return LayGenD.config.freeGames.map(f => [f.holders.enabled, f.holders.count, f.holders.look].join()); });
    check(mig.every(x => x === 'true,5,boxes'), 'old single holder setting copied to every free game ' + mig);
    await page.evaluate(c => LayGenD.loadConfig(c), mixed);
    const fp = await page.evaluate(() => { const s = LayGenD.screens().find(s => s.file === 'freegame_free-spins'); return LayGenD.sceneBoxes(s.key).base.find(e => e.id === 'holders.0').fields[0].path; });
    check(fp === 'freeGames.0.holders.values.0', 'free game holder edits its own value ' + fp);
    await page.evaluate(() => [...document.querySelectorAll('#form details.sec > summary')].find(s => /^Multiplier holders/.test(s.textContent)).click()); await page.waitForTimeout(200);
    const hf = await page.evaluate(() => [...document.querySelectorAll('#form details.sec[open] [data-holders]')].map(h => h.textContent + ':' + h.querySelector('input').checked));
    check(hf.join('|') === 'Base game:true|Free Spins:true|Super Free Spins:false', 'holders section has one switch per game mode ' + hf);
    await page.evaluate(() => document.querySelector('#form [data-holders="freeGames.1.holders"] input').click()); await page.waitForTimeout(200);
    check(await page.evaluate(() => LayGenD.config.freeGames[1].holders.enabled === true), 'switching a mode on from the form');

    // strip stays where it is when a section opens
    await page.evaluate(() => LayGenD.loadConfig({}));
    const st = await page.evaluate(async () => {
      const tabs = document.querySelector('#tabs'), last = [...tabs.querySelectorAll('.thumb')].at(-3);
      last.click(); await new Promise(r => setTimeout(r, 300));
      tabs.scrollLeft = tabs.scrollWidth; await new Promise(r => setTimeout(r, 50));
      const before = { cur: document.querySelector('#tabs .thumb.active').dataset.id, x: tabs.scrollLeft };
      for (const name of ['Grid', 'Symbols', 'Logo and mascot', 'Bottom ribbon']) { [...document.querySelectorAll('#form details.sec > summary')].find(s => s.textContent === name).click(); await new Promise(r => setTimeout(r, 120)); }
      return { before, cur: document.querySelector('#tabs .thumb.active').dataset.id, x: tabs.scrollLeft };
    });
    check(st.cur === st.before.cur && Math.abs(st.x - st.before.x) < 2 && st.x > 0, 'opening sections keeps the screen and the strip position ' + JSON.stringify(st));

    // side panel field -> preview element and thumbnails
    await page.evaluate(() => LayGenD.editor.show('01_base'));
    await page.evaluate(() => [...document.querySelectorAll('#form details.sec > summary')].find(s => s.textContent === 'Logo and mascot').click()); await page.waitForTimeout(150);
    await page.evaluate(() => document.querySelector('#form [data-path="gameName"] input').focus()); await page.waitForTimeout(150);
    const fs1 = await page.evaluate(() => ({ sel: LayGenD.editor.selected, hl: document.querySelectorAll('#tabs .thumb.hl').length, cur: document.querySelector('#tabs .thumb.active').dataset.id }));
    check(fs1.sel === 'logo' && fs1.hl > 3 && fs1.cur === '01_base', 'focusing the logo text selects the logo and marks its thumbnails ' + JSON.stringify(fs1));
    await page.evaluate(() => LayGenD.loadConfig({ tumbleMeter: { enabled: true, showOn: 'freegame' } })); await page.evaluate(() => LayGenD.editor.show('01_base'));
    await page.evaluate(() => [...document.querySelectorAll('#form details.sec > summary')].find(s => s.textContent === 'Tumble meter').click()); await page.waitForTimeout(150);
    await page.evaluate(() => document.querySelector('#form [data-path="tumbleMeter.label"] input').focus()); await page.waitForTimeout(200);
    const fs2 = await page.evaluate(() => ({ sel: LayGenD.editor.selected, cur: document.querySelector('#tabs .thumb.active').dataset.id }));
    check(fs2.sel === 'tumbleMeter' && /freegame/.test(fs2.cur), 'a field whose element is not on this screen goes to a screen that shows it ' + JSON.stringify(fs2));

    // preview element -> side panel section and field
    await page.evaluate(() => { LayGenD.loadConfig({ multiplierHolders: { enabled: true } }); LayGenD.editor.show('01_base'); LayGenD.editor.select('holders.1'); LayGenD.editor.panelFor('holders.1'); }); await page.waitForTimeout(150);
    const pf = await page.evaluate(() => ({ open: document.querySelector('#form details.sec[open] summary').textContent, hl: document.querySelector('#form .hl') && document.querySelector('#form .hl').dataset.path, cur: document.querySelector('#tabs .thumb.active').dataset.id }));
    check(/^Multiplier holders/.test(pf.open) && pf.hl === 'multiplierHolders.values' && pf.cur === '01_base', 'clicking a holder opens its section and flashes its field ' + JSON.stringify(pf));
    for (const [id, sec] of [['logo', 'Logo and mascot'], ['grid', 'Grid'], ['ribbon', 'Bottom ribbon'], ['left.bet.0', 'Bet groups'], ['left.buy.0', 'Free games and buy feature']]) {
      const o = await page.evaluate(id => { LayGenD.editor.panelFor(id); return document.querySelector('#form details.sec[open] summary').textContent; }, id);
      check(o === sec, `clicking ${id} opens ${sec} (got ${o})`);
    }
    await page.evaluate(() => LayGenD.loadConfig({}));
  }

  // Saved projects (edge-cases 20): migration, damaged storage, export and import of a project file
  {
    const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const pp = await ctx.newPage(); pp.on('pageerror', e => errs.push('projects: ' + e.message));
    const url = 'file://' + path.resolve(__dirname, '../index.html');
    await pp.goto(url);
    await pp.evaluate(() => { localStorage.clear(); localStorage.setItem('laygend.autosave.v1', JSON.stringify({ gameName: 'Old Save' })); });
    await pp.reload(); await pp.waitForTimeout(300);
    const mig = await pp.evaluate(() => ({ n: LayGenD.projects.list().map(p => p.name), g: LayGenD.config.gameName }));
    check(mig.n.length === 1 && mig.n[0] === 'My first project' && mig.g === 'Old Save', 'old single autosave becomes "My first project" ' + JSON.stringify(mig));
    await pp.evaluate(() => localStorage.setItem('laygend.projects.v1', '{not json'));
    await pp.reload(); await pp.waitForTimeout(300);
    check(await pp.evaluate(() => LayGenD.projects.list().length === 1 && !!LayGenD.config), 'damaged project storage still opens a project');
    await pp.evaluate(() => LayGenD.loadConfig({ gameName: 'Export Me', orientation: 'portrait' })); await pp.waitForTimeout(600);
    await pp.click('#btnProjects'); await pp.fill('#projRename', 'Export Me'); 
    const [pd] = await Promise.all([pp.waitForEvent('download'), pp.click('#projExport')]);
    check(pd.suggestedFilename() === 'export-me.laygend.json', 'project file name: ' + pd.suggestedFilename());
    const file = await pd.path(), body = JSON.parse(require('fs').readFileSync(file, 'utf8'));
    check(body.laygendProject === 1 && body.name === 'Export Me' && body.config.gameName === 'Export Me', 'project file holds its name and setup');
    await pp.setInputFiles('#projFile', file); await pp.waitForTimeout(400);
    const imp = await pp.evaluate(() => ({ n: LayGenD.projects.list().map(p => p.name), cur: LayGenD.projects.list().find(p => p.id === LayGenD.projects.current).name, o: LayGenD.config.orientation }));
    check(imp.n.length === 2 && imp.cur === 'Export Me (2)' && imp.o === 'portrait', 'import adds a new project with a unique name and opens it ' + JSON.stringify(imp));
    const plain = path.join(require('os').tmpdir(), 'plain-config.json'); require('fs').writeFileSync(plain, JSON.stringify({ gameName: 'Plain Config' }));
    await pp.setInputFiles('#projFile', plain); await pp.waitForTimeout(400);
    check(await pp.evaluate(() => LayGenD.config.gameName === 'Plain Config' && LayGenD.projects.list().length === 3), 'a plain config file imports as a project too');
    const bad = path.join(require('os').tmpdir(), 'bad.laygend.json'); require('fs').writeFileSync(bad, 'nope');
    await pp.setInputFiles('#projFile', bad); await pp.waitForTimeout(300);
    check(await pp.evaluate(() => LayGenD.projects.list().length === 3 && /Could not read/.test(document.querySelector('#notice').textContent)), 'a broken file shows a message and adds nothing');
    await ctx.close();
  }

  check(errs.length === 0, 'page errors: ' + errs);
  await browser.close();
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
