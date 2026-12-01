const { chromium } = require('playwright');
const fs = require('fs');
// Renders every screen of several configs and checks the acceptance criteria that can be automated.
// Run: node tests/render-check.js   (needs Playwright with Chromium). Images go to tests/out/.
const path = require('path');
const OUT = path.resolve(__dirname, 'out') + '/';
fs.mkdirSync(OUT, { recursive: true });
let failures = 0; const check = (ok, msg) => { if (!ok) { failures++; console.error('FAIL', msg); } };
const configs = {
  two: {},
  three: { grid:{type:"5x4"}, logo:{position:"top-left"}, freeGames:[
    {name:"Free Spins",spins:10,priceMultiplier:100,description:"Standard free spins",buyable:true},
    {name:"Super Free Spins",spins:10,priceMultiplier:500,description:"Multiplier 2x on all grid positions",buyable:true},
    {name:"Treble Free Spins",spins:10,priceMultiplier:500,description:"3x series multipliers",buyable:true},
    {name:"Super Treble Free Spins",spins:10,priceMultiplier:2000,description:"Multiplier 3x on all positions",buyable:true}],
    betGroups:[{name:"Special Bets",options:[{name:"Ante Bet 1",betMultiplier:1.5,description:"2x chance"}]},{name:"Super Bets",options:[{name:"S1",betMultiplier:5,description:"x"},{name:"S2",betMultiplier:10,description:"y"}]},{name:"Ante Bets",options:[{name:"A",betMultiplier:1.25,description:"z"}]}]},
  jackpot: { grid:{type:"5x3"}, logo:{position:"top-left"}, jackpots:{enabled:true}, featureBackdrop:{enabled:true}, mascot:{enabled:false}, freeGames:[{name:"Respins",spins:3,priceMultiplier:150,description:"",buyable:true},{name:"Super Bonus",spins:3,priceMultiplier:250,description:"",buyable:true}], rebuyFeature:"Respins"},
  var7: { grid:{type:"7col-variable"}, logo:{position:"right-side"}, freeGames:[{name:"Free Spins",spins:10,priceMultiplier:100,description:"d",buyable:true}] },
  candy: { theme:{primary:"#d6336c",accent:"#ffd43b"}, logo:{position:"top-center",bannerAboveGrid:true}, multiplierTube:{enabled:true}, winSummary:{enabled:true, rows:[{count:10,amount:2},{count:8,amount:0.8},{count:8,amount:2.8}]}, ribbon:{secondLine:"8x  PAYS $0.80", showLobbyAndClose:true} },
  topright: { logo:{position:"top-right"}, grid:{type:"custom",cols:8,rows:8} },
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{width:1600,height:900} });
  const errs=[]; p.on('pageerror', e=>errs.push(e.message)); p.on('console', m=>{ if(m.type()==='error') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  for (const [k,c] of Object.entries(configs)) {
    const res = await p.evaluate(async (c) => {
      LayGenD.loadConfig(c); await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,50)));
      const out=[]; for (const s of LayGenD.screens()) { const cv=document.createElement('canvas'); cv.width=2500; cv.height=999; LayGenD.render(cv,s,true); out.push({id:s.id, file:s.file, nn:s.nn, url:cv.toDataURL('image/png'), w:cv.width, h:cv.height}); }
      return { shots: out, warnings: LayGenD.warnings(), errors: LayGenD.errors() };
    }, c);
    console.log(k, res.shots.map(s=>s.nn+'_'+s.file).join(' | '), 'WARN:', res.warnings, "ERR:", res.errors);
    for (const s of res.shots) check(s.w === 2500 && s.h === 999, `${k} ${s.file} size`);
    check((res.errors.length > 0) === (k === 'three'), `${k} button-limit errors: ${res.errors}`);
    for (const s of res.shots) fs.writeFileSync(OUT+`${k}_${s.nn}_${s.file}.png`, Buffer.from(s.url.split(',')[1],'base64'));
  }
  // determinism
  const d = await p.evaluate(()=>{ LayGenD.loadConfig({}); const s=LayGenD.screens()[0]; const a=document.createElement('canvas');a.width=2500;a.height=999; LayGenD.render(a,s,false); const b=document.createElement('canvas');b.width=2500;b.height=999; LayGenD.render(b,s,false); return a.toDataURL()===b.toDataURL(); });
  console.log('deterministic', d, 'errors', errs);
  check(d, 'same seed gives same image'); check(errs.length === 0, 'page errors');
  await p.screenshot({path: OUT+'ui.png'});
  await b.close();
  console.log(failures ? `${failures} check(s) failed` : 'All checks passed'); process.exit(failures ? 1 : 0);
})();
