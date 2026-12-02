// LayGenD editor checks (implementation plan, phase 9.12): drag and drop, resize, snapping,
// scope (all screens / this screen), popups, visibility, undo / redo, saving.
// Run: node tests/editor-check.js   (needs Playwright with Chromium)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

let failures = 0, passes = 0;
function check(ok, msg) { if (ok) passes++; else { failures++; console.error('  FAIL', msg); } }

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 20))));
  const load = async cfg => { await page.evaluate(c => LayGenD.loadConfig(c), cfg); await settle(); };
  const show = async key => { await page.evaluate(k => LayGenD.editor.show(k), key); await settle(); };
  const box = (key, id) => page.evaluate(([k, i]) => { const b = LayGenD.sceneBoxes(k); return [...b.base, ...b.overlay].find(e => e.id === i) || null; }, [key, id]);
  const overrides = () => page.evaluate(() => JSON.parse(JSON.stringify(LayGenD.config.layoutOverrides)));
  // safe area coords -> client coords on the preview canvas
  async function client(x, y) { const r = await page.locator('#stage').boundingBox(); return { x: r.x + (x + 361) * r.width / 2500, y: r.y + y * r.height / 999 }; }
  async function dragBy(key, id, dx, dy, { alt = true, from = 'center' } = {}) {
    const b = await box(key, id);
    const sx = from === 'center' ? b.x + b.w / 2 : from === 'se' ? b.x + b.w : b.x, sy = from === 'center' ? b.y + b.h / 2 : from === 'se' ? b.y + b.h : b.y;
    const a = await client(sx, sy), z = await client(sx + dx, sy + dy);
    if (from !== 'center') { const c = await client(b.x + b.w / 2, b.y + b.h / 2); await page.mouse.click(c.x, c.y); await settle(); }  // select first
    if (alt) await page.keyboard.down('Alt');
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i <= 5; i++) await page.mouse.move(a.x + (z.x - a.x) * i / 5, a.y + (z.y - a.y) * i / 5);
    await page.mouse.up();
    if (alt) await page.keyboard.up('Alt');
    await settle();
  }
  const scope = async v => { await page.check(`input[name=scope][value=${v}]`); };
  const ribbon = key => page.evaluate(k => { const s = LayGenD.screens().find(s => s.key === k); const c = document.createElement('canvas'); c.width = 2500; c.height = 999; LayGenD.render(c, s, false); return Array.from(c.getContext('2d').getImageData(361, 879, 1777, 120).data.filter((_, i) => i % 97 === 0)).join(','); }, key);

  await load({});
  await show('01_base');
  const ribbonBefore = await ribbon('01_base');

  // 1. move the logo (all screens)
  const logo0 = await box('01_base', 'logo');
  await dragBy('01_base', 'logo', 100, 50);
  let logo1 = await box('01_base', 'logo');
  check(Math.abs(logo1.x - (logo0.x + 100)) <= 2 && Math.abs(logo1.y - (logo0.y + 50)) <= 2, `logo moved by drag ${JSON.stringify([logo0, logo1])}`);
  check((await overrides()).all.logo, 'logo edit saved in the all-screens layer');
  const logoRebuy = await box('07_rebuy', 'logo');
  check(Math.abs(logoRebuy.x - logo1.x) < 0.5, 'all-screens edit applies to the re-buy screen too');
  check(await page.evaluate(() => LayGenD.editor.selected) === 'logo', 'dragged element is selected');

  // 2. this-screen-only edit of a single left button
  const buy1Before = await box('01_base', 'left.bet.0');
  await scope('screen');
  await dragBy('01_base', 'left.buyN', 40, 300);
  const o2 = await overrides();
  check(o2.screens['01_base'] && o2.screens['01_base']['left.buyN'], 'this-screen edit saved under the screen key');
  const buyRebuy = await box('07_rebuy', 'left.buyN'), buyBase = await box('01_base', 'left.buyN');
  check(Math.abs(buyRebuy.y - buyBase.y) > 100, 'this-screen edit does not change other screens');
  const buy1After = await box('01_base', 'left.bet.0');
  check(buy1After.y === buy1Before.y, 'other left buttons stay where they are');
  await scope('all');

  // 3. undo / redo
  const depth = await page.evaluate(() => LayGenD.editor.undoDepth());
  await page.click('#btnUndo'); await settle();
  check(!((await overrides()).screens['01_base'] || {})['left.buyN'], 'undo removes the last edit');
  await page.click('#btnRedo'); await settle();
  check(((await overrides()).screens['01_base'] || {})['left.buyN'], 'redo restores it');
  check(await page.evaluate(() => LayGenD.editor.undoDepth()) === depth, 'undo depth unchanged after undo + redo');

  // 4. resize the grid from its bottom-right handle
  const g0 = await box('01_base', 'grid');
  await dragBy('01_base', 'grid', -120, -100, { from: 'se' });
  const g1 = await box('01_base', 'grid');
  check(g1.w < g0.w - 100 && g1.h < g0.h - 80 && Math.abs(g1.x - g0.x) < 1, `grid resized ${JSON.stringify([g0, g1])}`);

  // 5. drag far outside: element stops at the safe area edge
  await dragBy('01_base', 'mascot', 3000, 3000);
  const m = await box('01_base', 'mascot');
  check(m.x + m.w <= 1777.5 && m.y + m.h <= 999.5, `mascot clamped to safe area ${JSON.stringify(m)}`);

  // 6. snapping (no Alt): logo dragged to 5 px from the right edge snaps to the edge
  const l = await box('01_base', 'logo');
  await dragBy('01_base', 'logo', 1777 - l.w - 5 - l.x, 0, { alt: false });
  { const lb = await box('01_base', 'logo'); check(lb.x + lb.w === 1777, 'logo snaps to the safe area right edge ' + JSON.stringify(lb)); }
  // with Alt: no snap
  await dragBy('01_base', 'logo', -5, 0, { alt: true });
  check((await box('01_base', 'logo')).x === 1777 - l.w - 5, 'Alt drag does not snap');

  // 7. visibility from the inspector
  await page.evaluate(() => LayGenD.editor.select('mascot')); await settle();
  await page.uncheck('#insVis'); await settle();
  check((await overrides()).all.mascot.visible === false, 'mascot hidden via inspector');
  // 8. inspector X field
  await page.evaluate(() => LayGenD.editor.select('logo')); await settle();
  await page.fill('#insX', '300'); await page.press('#insX', 'Enter'); await page.locator('#insY').focus(); await settle();
  check((await box('01_base', 'logo')).x === 300, 'inspector X moves the logo');
  // inspector text field for the logo edits the game name
  const nameInput = page.locator('#insFields input').first();
  await nameInput.fill('Editor Test'); await nameInput.blur(); await settle();
  check(await page.evaluate(() => LayGenD.config.gameName) === 'Editor Test', 'inspector text field edits the game name');

  // 9. overlap warning
  await dragBy('01_base', 'left.bet.0', 500, 0);
  const warns = await page.evaluate(() => { LayGenD.sweep(); return LayGenD.warnings(); });
  check(warns.some(w => /overlaps/.test(w)), 'overlap gives a warning');
  check(!(await page.evaluate(() => LayGenD.errors())).length, 'overlap is not an error (export allowed)');

  // 10. ribbon untouched by all of the above; ribbon selectable for its text only (credit, bet), never moved
  check(await ribbon('01_base') === ribbonBefore, 'ribbon pixels unchanged by edits');
  const rp = await client(905, 940); await page.mouse.click(rp.x, rp.y); await settle();
  check(await page.evaluate(() => LayGenD.editor.selected) === 'ribbon', 'ribbon can be selected for its text');
  check(await page.evaluate(() => document.querySelector('#insX').disabled && document.querySelector('#insVis').disabled), 'ribbon position and visibility are locked');
  check(await page.evaluate(() => [...document.querySelectorAll('#insFields label')].map(l => l.textContent).join('|')).then(t => /Credit/.test(t) && /Base bet/.test(t)), 'ribbon shows Credit and Base bet fields');
  const ovBefore = JSON.stringify(await overrides());
  await dragBy('01_base', 'ribbon', 0, -200);
  check(JSON.stringify(await overrides()) === ovBefore && (await box('01_base', 'ribbon')).y === 879, 'ribbon cannot be dragged');
  await page.keyboard.press('ArrowUp'); await settle();
  check(JSON.stringify(await overrides()) === ovBefore, 'ribbon cannot be nudged');
  await page.keyboard.press('Escape'); await settle();
  check(!(await page.locator('#form').textContent()).includes('Currency symbol'), 'Game panel removed from the form');

  // 11. export has no selection outline, JSON round trip keeps edits
  const same = await page.evaluate(async () => {
    const s = LayGenD.screens()[0]; LayGenD.editor.select('logo');
    const blob = await LayGenD.renderToBlob(s); const bmp = await createImageBitmap(blob);
    const a = document.createElement('canvas'); a.width = 2500; a.height = 999; a.getContext('2d').drawImage(bmp, 0, 0);
    const b = document.createElement('canvas'); b.width = 2500; b.height = 999; LayGenD.render(b, s, false);
    const da = a.getContext('2d').getImageData(0, 0, 2500, 999).data, db = b.getContext('2d').getImageData(0, 0, 2500, 999).data;
    let exportClean = true; for (let i = 0; i < da.length; i++) if (da[i] !== db[i]) { exportClean = false; break; }
    const before = LayGenD.screens().map(s => { const c = document.createElement('canvas'); c.width = 2500; c.height = 999; LayGenD.render(c, s, false); return c.toDataURL(); });
    LayGenD.loadConfig(JSON.parse(JSON.stringify(LayGenD.config)));
    const after = LayGenD.screens().map(s => { const c = document.createElement('canvas'); c.width = 2500; c.height = 999; LayGenD.render(c, s, false); return c.toDataURL(); });
    return { exportClean, roundTrip: before.every((u, i) => u === after[i]) };
  });
  check(same.exportClean, 'selection outline never appears in exports');
  check(same.roundTrip, 'edits survive export and re-import with identical images');

  // 12. popups: moving the popup moves its parts; parts stored relative
  await load(JSON.parse(fs.readFileSync(path.join(__dirname, 'configs/four-buy.json'), 'utf8')));
  await show('02_buy-feature-popup');
  const c0 = await box('02_buy-feature-popup', 'modal.card.0'), md0 = await box('02_buy-feature-popup', 'modal');
  const near = await client(md0.x + 20, md0.y + md0.h - 20);  // grab the popup body, away from its parts
  await page.keyboard.down('Alt'); await page.mouse.move(near.x, near.y); await page.mouse.down();
  const to = await client(md0.x + 20 + 60, md0.y + md0.h - 20 + 40);
  for (let i = 1; i <= 5; i++) await page.mouse.move(near.x + (to.x - near.x) * i / 5, near.y + (to.y - near.y) * i / 5);
  await page.mouse.up(); await page.keyboard.up('Alt'); await settle();
  const c1 = await box('02_buy-feature-popup', 'modal.card.0');
  check(Math.abs(c1.x - c0.x - 60) <= 2 && Math.abs(c1.y - c0.y - 40) <= 2, `popup parts move with the popup ${JSON.stringify([c0, c1])}`);
  check((await overrides()).all['02:modal'], 'popup edit stored for its screen type');
  await dragBy('02_buy-feature-popup', 'modal.card.3', 0, 120);
  const rel = (await overrides()).all['02:modal.card.3'];
  const md1 = await box('02_buy-feature-popup', 'modal');
  check(rel && Math.abs(rel.y - ((await box('02_buy-feature-popup', 'modal.card.3')).y - md1.y)) < 1, 'popup part stored relative to its popup');

  // 13. 50-step undo limit
  await load({}); await show('01_base');
  await page.evaluate(() => LayGenD.editor.select('logo')); await settle();
  await page.locator('#stage').focus().catch(() => {});
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const x0 = (await box('01_base', 'logo')).x;
  for (let i = 0; i < 55; i++) await page.keyboard.press('ArrowRight');
  await settle();
  const xn = (await box('01_base', 'logo')).x; check(xn === x0 + 55, 'arrow keys nudge 1 px: ' + x0 + ' -> ' + xn + ' active=' + await page.evaluate(() => document.activeElement && document.activeElement.tagName + ' sel=' + LayGenD.editor.selected));
  check(await page.evaluate(() => LayGenD.editor.undoDepth()) <= 50, 'undo keeps at most 50 steps');
  for (let i = 0; i < 60; i++) await page.click('#btnUndo').catch(() => {});
  await settle();
  check((await box('01_base', 'logo')).x >= x0 + 5, 'cannot undo past 50 steps');

  // 14. centre snapping and centre buttons (Darshan, 2026-12-01)
  await load({}); await show('01_base');
  const bt = await box('01_base', 'left.bet.0');
  await dragBy('01_base', 'left.bet.0', (888.5 + 14) - (bt.x + bt.w / 2), 0, { alt: false });
  const bt2 = await box('01_base', 'left.bet.0');
  check(Math.abs(bt2.x + bt2.w / 2 - 888.5) <= 1, 'element centre snaps to the container centre from 14 px ' + JSON.stringify(bt2));
  await page.evaluate(() => LayGenD.editor.select('mascot')); await settle();
  await page.click('#insCentreH'); await settle();
  const ms = await box('01_base', 'mascot');
  check(Math.abs(ms.x + ms.w / 2 - 888.5) <= 1, 'Centre ↔ centres the element in the play area ' + JSON.stringify(ms));
  await page.click('#insCentreV'); await settle();
  const ms2 = await box('01_base', 'mascot');
  check(Math.abs(ms2.y + ms2.h / 2 - 879 / 2) <= 1, 'Centre ↕ centres the element vertically above the ribbon ' + JSON.stringify(ms2));
  await load(JSON.parse(fs.readFileSync(path.join(__dirname, 'configs/four-buy.json'), 'utf8')));
  await show('02_buy-feature-popup');
  await page.evaluate(() => LayGenD.editor.select('modal.card.0')); await settle();
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('c'); await settle();
  const md = await box('02_buy-feature-popup', 'modal'), cd = await box('02_buy-feature-popup', 'modal.card.0');
  check(Math.abs(cd.x + cd.w / 2 - (md.x + md.w / 2)) <= 1, 'C key centres a popup part in its popup');

  // 15. zoom and filmstrip (ux-improvements 4, 5)
  await page.click('#z100'); await settle();
  check(Math.round((await page.locator('#stage').boundingBox()).width) === 2500, 'zoom 100% shows the canvas at 2500 px');
  await page.click('#zFit'); await settle();
  check((await page.locator('#stage').boundingBox()).width < 2500, 'Fit returns to the fitted view');
  const thumbs = await page.locator('#tabs .thumb').count(), nScreens = await page.evaluate(() => LayGenD.screens().length);
  check(thumbs === nScreens, `one filmstrip thumbnail per screen (${thumbs} / ${nScreens})`);
  await page.locator('#tabs .thumb').nth(1).click(); await settle();
  check(await page.evaluate(() => document.querySelector('#tabs .thumb.active') === document.querySelectorAll('#tabs .thumb')[1]), 'clicking a thumbnail opens that screen');

  // 16. problems panel, templates, shortcuts help (ux-improvements 6, 7, 8)
  await page.selectOption('#templatePick', { label: '4 buy options (Buy Feature popup), 5x4' }); await settle();
  check(await page.evaluate(() => LayGenD.config.freeGames.length === 4 && LayGenD.config.grid.type === '5x4'), 'template loads its setup');
  await page.evaluate(() => LayGenD.loadConfig({ betGroups: [{ name: 'Special Bets', options: [] }] })); await page.evaluate(() => LayGenD.sweep()); await settle();
  check(await page.evaluate(() => +document.querySelector('#probCount').textContent >= 1 && document.querySelector('#probCount').classList.contains('w')), 'problems badge counts warnings');
  const jump = page.locator('#warnings div[data-screen]').first();
  if (await jump.count()) { const target = await jump.getAttribute('data-screen'); await jump.click(); await settle(); check(await page.evaluate(t => document.querySelector('#tabs .thumb.active').dataset.id === t, target), 'clicking a problem opens its screen'); }
  else check(true, 'no screen-specific problem to click');
  await page.evaluate(() => LayGenD.loadConfig({})); await page.evaluate(() => LayGenD.sweep()); await settle();
  check(await page.evaluate(() => document.querySelector('#probCount').classList.contains('ok')), 'badge is green with no problems');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('?'); await settle();
  check(await page.evaluate(() => document.querySelector('#help').open), '? opens the shortcuts help');
  await page.keyboard.press('Escape'); await settle();
  const first = await page.evaluate(() => document.querySelector('#tabs .thumb.active').dataset.id);
  await page.keyboard.press(']'); await settle();
  check(await page.evaluate(f => document.querySelector('#tabs .thumb.active').dataset.id !== f, first), '] goes to the next screen');
  await page.keyboard.press('['); await settle();
  check(await page.evaluate(f => document.querySelector('#tabs .thumb.active').dataset.id === f, first), '[ goes back');

  // 17. export dialog and autosave (ux-improvements 9, 10)
  await page.click('#btnZip'); await settle();
  check(await page.evaluate(() => document.querySelector('#exportDlg').open), 'Download screens opens the export dialog');
  const nList = await page.locator('#expList input').count();
  check(nList === await page.evaluate(() => LayGenD.screens().length), 'export dialog lists every screen');
  await page.click('#expNone'); await settle();
  check(await page.evaluate(() => document.querySelector('#expGo').disabled), 'nothing selected: Download disabled');
  await page.locator('#expList input').first().check(); await page.selectOption('#expFormat', 'jpg'); await settle();
  check(await page.evaluate(() => document.querySelector('#expGo').textContent === 'Download 1 image' && document.querySelector('#expList code.fname').textContent.endsWith('.jpg')), 'count and file name preview follow the choices');
  await page.click('#expCancel'); await settle();
  check(!(await page.evaluate(() => document.querySelector('#exportDlg').open)), 'Cancel closes the dialog');
  await page.evaluate(() => { LayGenD.loadConfig({ gameName: 'Autosave Test' }); }); await page.waitForTimeout(700);
  await page.reload(); await settle(); await page.waitForTimeout(300);
  check(await page.evaluate(() => LayGenD.config.gameName) === 'Autosave Test', 'autosave restores the last setup after a reload');
  // saved projects (architecture 22)
  await page.click('#btnProjects'); await settle();
  check(await page.evaluate(() => document.querySelector('#projDlg').open), 'project button opens the Projects dialog');
  await page.fill('#projRename', 'Wolf Night'); await settle();
  check(await page.evaluate(() => document.querySelector('#projName').textContent) === 'Wolf Night', 'renaming shows the new name in the header');
  await page.click('#projNew'); await settle();
  check(await page.evaluate(() => LayGenD.config.gameName) === 'Game Logo', 'New project starts from the defaults');
  check(await page.evaluate(() => LayGenD.projects.list().length) === 2, 'New project adds a second project');
  check(await page.evaluate(() => LayGenD.editor.undoDepth()) === 0, 'opening a project starts a fresh undo history');
  await page.locator('#projList .pr', { hasText: 'Wolf Night' }).locator('button', { hasText: 'Open' }).click(); await settle();
  check(await page.evaluate(() => LayGenD.config.gameName) === 'Autosave Test', 'Open switches back to the saved project');
  await page.locator('#projList .pr', { hasText: 'Untitled project' }).locator('button', { hasText: 'Delete' }).click();
  check(await page.evaluate(() => LayGenD.projects.list().length) === 2, 'first Delete click only asks to confirm');
  await page.locator('#projList .pr', { hasText: 'Untitled project' }).locator('button', { hasText: 'Delete for good?' }).click(); await settle();
  check(await page.evaluate(() => LayGenD.projects.list().length) === 1, 'second Delete click removes the project');
  await page.click('#projClose'); await page.waitForTimeout(700);
  await page.reload(); await settle(); await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelector('#projName').textContent) === 'Wolf Night' && await page.evaluate(() => LayGenD.config.gameName) === 'Autosave Test', 'the open project and its name survive a reload');

  // 18. reset button on adjusted elements (Darshan, 2026-12-01)
  await load({}); await show('01_base');
  const lg0 = await box('01_base', 'logo');
  await dragBy('01_base', 'logo', -120, 30);
  const lg1 = await box('01_base', 'logo');
  check(lg1.x !== lg0.x, 'logo moved before reset');
  const K = 11 * 2500 / (await page.locator('#stage').boundingBox()).width, HND = 12 * 2500 / (await page.locator('#stage').boundingBox()).width;
  const rbp = await client(lg1.x + lg1.w + K * 0.7, Math.max(K + 2 * K / 11, lg1.y - K * 0.7));
  await page.mouse.click(rbp.x, rbp.y); await settle();
  const lg2 = await box('01_base', 'logo');
  check(lg2.x === lg0.x && lg2.y === lg0.y, 'reset button puts the element back ' + JSON.stringify([lg0, lg2]));
  check(!Object.keys((await overrides()).all).length, 'reset button removes the saved edit');
  check(await page.evaluate(() => LayGenD.editor.undoDepth()) > 0, 'reset can be undone');

  check(errs.length === 0, 'page errors: ' + errs);
  await browser.close();
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
