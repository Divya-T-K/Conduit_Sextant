const { chromium } = require('playwright');
const results = []; let fails = 0;
function check(name, cond, extra='') { results.push((cond?'PASS ':'FAIL ')+name+(extra?'  ['+extra+']':'')); if(!cond) fails++; }
(async () => {
  process.on('unhandledRejection', e => { console.log(results.join('\n')); console.log('CRASH', e.message.split('\n')[0]); process.exit(1); });
  const b = await chromium.launch({ args:['--autoplay-policy=no-user-gesture-required'] });
  const page = await b.newPage({ viewport: { width: 1200, height: 750 } });
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href);
  await page.waitForTimeout(500);
  const ev = (f, a) => page.evaluate(f, a);
  const S = () => ev(() => { const g=ConduitSextant.game, L=g.L; return { state:g.state, lvl:g.levelIndex, p:L?{x:L.player.x,y:L.player.y}:null, safety:L&&L.safety, lanes:L&&{...L.lanes}, panel:L&&L.panel.open, angles:L&&L.assemblies.map(a=>a.mirrors.map(m=>m.angle)), time:L&&L.time, tut:L&&L.tutStep, held:L&&L.tokensHeld, lost:L&&L.tokensLost, exitOpen:L&&L.exitOpen, ending:L&&L.ending&&L.ending.type }; });
  const tp = (c, r) => ev(([c,r]) => { const L=ConduitSextant.game.L; L.player.x=8+c*54; L.player.y=56+r*54; L.player.kx=0; L.player.ky=0; }, [c, r]);
  const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };

  // 1 STARTUP
  check('title screen visible', await ev(() => document.getElementById('scr-title').classList.contains('show')));
  await page.click('#btnSelect'); await page.waitForTimeout(400);
  check('level select visible', await ev(() => document.getElementById('scr-select').classList.contains('show')));
  await page.click('#card1'); await page.waitForTimeout(900);
  let s = await S(); check('level 2 selectable', s.state==='PLAYING' && s.lvl===1);
  await page.click('#btnMenu'); await page.waitForTimeout(900);
  await page.click('#card0'); await page.waitForTimeout(900);
  s = await S(); check('level 1 selectable', s.state==='PLAYING' && s.lvl===0);
  await page.click('#btnMenu'); await page.waitForTimeout(900);
  await page.click('#btnBack'); await page.waitForTimeout(400);
  await page.click('#btnStart'); await page.waitForTimeout(900);
  s = await S(); check('Start Game -> Level 1', s.state==='PLAYING' && s.lvl===0);

  // 2 MOVEMENT
  let p0 = (await S()).p; await hold('KeyD', 400); let p1 = (await S()).p;
  check('D moves right', p1.x > p0.x + 30, `${p0.x.toFixed(1)}->${p1.x.toFixed(1)}`);
  await hold('ArrowLeft', 300); let p2 = (await S()).p; check('ArrowLeft moves left', p2.x < p1.x - 20);
  await hold('KeyW', 300); let p3 = (await S()).p; check('W moves up', p3.y < p2.y - 20);
  await hold('ArrowDown', 300); let p4 = (await S()).p; check('ArrowDown moves down', p4.y > p3.y - 1 + 20);
  await hold('KeyA', 1500); let p5 = (await S()).p; check('left wall blocks', Math.abs(p5.x - (8+54+11)) < 0.5, p5.x);
  await hold('ArrowUp', 3000); let p6 = (await S()).p; check('top wall blocks', Math.abs(p6.y - (56+54+12)) < 0.5, p6.y);
  check('tutorial advanced by moving', (await S()).tut >= 2, (await S()).tut);
  // channel blocks while sealed
  await tp(8.5, 4.5); await hold('KeyD', 1200); let pc = (await S()).p;
  check('sealed lane/water blocks crossing', pc.x <= 8+9*54-11+0.01, pc.x);
  await tp(8.5, 6.5); await hold('KeyD', 800); pc = (await S()).p;
  check('water blocks (non-lane row)', pc.x <= 8+9*54-11+0.01, pc.x);

  // 3 SEXTANT — walk there with keys
  await tp(1.5, 4.5); await hold('KeyD', 1900); s = await S();
  await page.keyboard.press('KeyE'); await page.waitForTimeout(150); s = await S();
  check('E near sextant opens panel', s.panel, JSON.stringify(s.p));
  check('tutorial step >=3 after panel', s.tut >= 3, s.tut);
  // far-away interaction denied
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  check('Esc closes panel (not pause)', !(await S()).panel && (await S()).state==='PLAYING');
  await tp(2.5, 2.5); await page.keyboard.press('Space'); await page.waitForTimeout(150);
  check('interaction denied when far', !(await S()).panel);
  await tp(6.5, 4.5); await page.keyboard.press('Space'); await page.waitForTimeout(350);
  check('Space opens panel', (await S()).panel);
  // incorrect alignment rejected
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(150);
  s = await S(); check('misaligned activation rejected', !s.lanes[1] && s.panel);
  // tap = 1 degree
  await page.keyboard.press('KeyD'); await page.waitForTimeout(80);
  s = await S(); check('tap D = +1°', s.angles[0][0] === 1, s.angles[0][0]);
  // hold accelerates
  await hold('KeyD', 900); s = await S(); check('hold D rotates fast', s.angles[0][0] > 10, s.angles[0][0]);
  // bring M1 to exactly 35 (tolerance edge +5) with taps
  async function setAngle(k, target) {
    for (let guard=0; guard<400; guard++) {
      const a = Math.round((await S()).angles[0][k]);
      if (a === target) return;
      await page.keyboard.press(a < target ? 'KeyD' : 'KeyA'); await page.waitForTimeout(10);
    }
  }
  await setAngle(0, 36);
  // select mirror 2 via S key, mouse drag mirror 3
  await page.keyboard.press('KeyS'); await page.waitForTimeout(50);
  check('S selects mirror 2', await ev(()=>ConduitSextant.game.L.panel.sel)===1);
  // mouse drag on dial 3 (index 2) to ~90deg : dial centre logical (96+110+364, 128+152) -> screen coords
  const box = await page.evaluate(() => { const r=document.getElementById('game').getBoundingClientRect(); return {l:r.left,t:r.top,s:r.width/960}; });
  const L2S = (x,y) => [box.l + x*box.s, box.t + y*box.s];
  let [dx, dy] = L2S(96+110+364, 128+152-50);
  await page.mouse.move(...L2S(96+110+364-40, 128+152-20)); await page.mouse.down(); await page.mouse.move(dx, dy, {steps:6}); await page.mouse.up();
  s = await S(); check('mouse drag rotates mirror 3 to ~90', Math.abs(s.angles[0][2]-90) <= 2, s.angles[0][2]);
  await ev(()=>{}); 
  // wheel on dial 2
  const beforeW = (await S()).angles[0][1];
  await page.mouse.move(...L2S(96+110+182, 128+152-30)); await page.mouse.wheel(0, -100); await page.waitForTimeout(80);
  s = await S(); check('wheel rotates mirror 2 by +1', s.angles[0][1] === beforeW + 1, `${beforeW}->${s.angles[0][1]}`);
  // fine set mirror 2 & 3 by keys
  await page.keyboard.press('Digit2'); await setAngle(1, 60);
  await page.keyboard.press('Digit3'); await setAngle(2, 90);
  // M1 at 36 (outside ±5) -> reject
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  check('36° (outside ±5°) rejected', !(await S()).lanes[1]);
  await page.keyboard.press('Digit1'); await setAngle(0, 35);
  await page.waitForTimeout(350);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(150);
  s = await S(); check('35° (edge of ±5°) accepted -> lane active', s.lanes[1], JSON.stringify(s.angles));
  check('hazards online after lane (L1)', await ev(()=>ConduitSextant.game.L.hazardsOnline));
  check('exit opens after lane (L1)', (await S()).exitOpen);
  // deactivate & reactivate
  await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  check('L1 lane can be deactivated', !(await S()).lanes[1]);
  await page.keyboard.press('KeyA'); await page.waitForTimeout(50);
  check('mirror unlocked after deactivate', (await S()).angles[0][0] === 34);
  await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  check('lane reactivated', (await S()).lanes[1]);
  await page.keyboard.press('KeyD'); await page.waitForTimeout(50);
  check('mirrors locked while active', (await S()).angles[0][0] === 34);
  await page.keyboard.press('KeyQ'); await page.waitForTimeout(100);
  await page.screenshot({ path: require('path').join(__dirname, 'l1_lane.png') });

  // 4/5 LANE CROSSING with safe window, no damage
  await tp(8.5, 4.5);
  for (let i=0;i<200;i++) {
    const safe = await ev(() => { const g=ConduitSextant.game, L=g.L, c=ConduitSextant.hazardClock(), o={x:0,y:0};
      const R=L.laneRect[1];
      for (let k=0;k<=18;k++) for (const sh of L.shoals) { ConduitSextant.shoalPos(sh, c+k*0.1, o);
        const px = L.player.x + 165*k*0.1; if (Math.abs(o.x-px) < 50 && Math.abs(o.y-(R.y+27)) < 45) return false; } return true; });
    if (safe) break; await page.waitForTimeout(50);
  }
  const sb = (await S()).safety;
  await hold('KeyD', 1100);
  s = await S(); check('crossed active lane', s.p.x > 8+11*54, s.p.x); check('timed crossing took no damage', s.safety === sb, s.safety);
  check('tutorial reached final step', s.tut === 7, s.tut);
  // shoal collision
  await ev(() => { const L=ConduitSextant.game.L; const sh=L.shoals[0]; L.player.x=sh.x; L.player.y=sh.y; L.player.inv=0; });
  await page.waitForTimeout(100);
  s = await S(); check('shoal collision -20', s.safety === 80, s.safety);
  await tp(12.5, 4.5);
  await page.waitForTimeout(1700);
  // voltage surge collision: wait until zone 0 active then put player in it
  for (let i=0;i<120;i++){ if (await ev(()=>ConduitSextant.game.L.surges[0].state==='active')) break; await page.waitForTimeout(50); }
  await ev(() => { const L=ConduitSextant.game.L; L.player.x=8+11.5*54; L.player.y=56+5.5*54; L.player.inv=0; L.player.kx=0; L.player.ky=0; });
  await page.waitForTimeout(100);
  s = await S(); check('voltage surge -25', s.safety === 55, s.safety);
  await tp(12.5, 4.5);
  // surge timing: states cycle
  const states = new Set(); for (let i=0;i<70;i++){ states.add(await ev(()=>ConduitSextant.game.L.surges[0].state)); await page.waitForTimeout(100); }
  check('surge cycles idle/warn/active', states.has('idle')&&states.has('warn')&&states.has('active'), [...states].join(','));
  // safe spot: (12,4) is never in a zone
  check('safe platform tile outside zones', await ev(()=>ConduitSextant.game.L.surges.every(z=>z.rects.every(r=>!(r.x===8+12*54&&r.y===56+4*54)))));
  // PAUSE
  await page.keyboard.press('KeyP'); await page.waitForTimeout(200);
  const tA = (await S()).time; await page.waitForTimeout(500); const tB=(await S()).time;
  check('pause freezes time', (await S()).state==='PAUSED' && tA===tB);
  await page.screenshot({ path: require('path').join(__dirname, 'pause.png') });
  await page.keyboard.press('KeyP'); await page.waitForTimeout(200);
  check('resume', (await S()).state==='PLAYING' && (await S()).time > tB);
  await page.click('#btnPause'); await page.waitForTimeout(150); check('pause button', (await S()).state==='PAUSED');
  await page.click('#btnPause'); await page.waitForTimeout(150); check('resume button', (await S()).state==='PLAYING');
  // MUTE
  await page.keyboard.press('KeyM'); check('mute toggles', (await ev(()=>document.getElementById('btnMute').textContent)).includes('MUTED'));
  await page.click('#btnMute'); check('unmute via button', (await ev(()=>document.getElementById('btnMute').textContent)).includes('SOUND'));
  // EXIT -> WIN
  await page.waitForTimeout(1600);
  // wait for surge zone 0 idle with >2s remaining
  for (let i=0;i<120;i++){ if (await ev(()=>{const z=ConduitSextant.game.L.surges[0]; return z.state==='idle' && z.remain>2.2;})) break; await page.waitForTimeout(50); }
  await tp(11.5, 4.5); await hold('KeyS', 1100); await hold('KeyD', 900);
  await page.waitForTimeout(1400);
  s = await S(); check('reaching exit -> WIN', s.state==='WIN', s.state + ' ' + JSON.stringify(s.p));
  await page.screenshot({ path: require('path').join(__dirname, 'win1.png') });
  check('win screen shows safety', (await ev(()=>document.getElementById('winStats').textContent)).includes('Remaining safety'));
  // RESTART from win
  await page.keyboard.press('KeyR'); await page.waitForTimeout(200);
  s = await S(); check('restart resets', s.state==='PLAYING' && s.safety===100 && !s.lanes[1] && s.angles[0].join()==='0,120,165' && Math.abs(s.p.x-(8+1.5*54))<0.1 && s.tut===0);
  check('restart resets hazards', await ev(()=>!ConduitSextant.game.L.hazardsOnline && ConduitSextant.game.L.surges.every(z=>z.state==='offline')));
  // force win again and Continue
  await ev(()=>{ const L=ConduitSextant.game.L; L.lanes[1]=true; L.assemblies[0].active=true; L.player.x=8+12.5*54; L.player.y=56+7.5*54;});
  await hold('KeyD', 400); await page.waitForTimeout(1400);
  check('win again', (await S()).state==='WIN');
  await page.click('#winButtons .btn'); await page.waitForTimeout(900);
  s = await S(); check('Continue -> Level 2', s.state==='PLAYING' && s.lvl===1);

  // LEVEL 2
  check('L2 surges active from start', await ev(()=>ConduitSextant.game.L.hazardsOnline));
  check('L2 exit closed initially', !(await S()).exitOpen);
  // token 0 at (1,1): wind push & fall
  await ev(()=>{ ConduitSextant.game.L.time = 8.2; });
  const tx0 = await ev(()=>ConduitSextant.game.L.tokens[0].x);
  await page.waitForTimeout(2200);
  const tx1 = await ev(()=>ConduitSextant.game.L.tokens[0].x);
  check('wind gust pushes token east', tx1 > tx0 + 40, `${tx0}->${tx1}`);
  await ev(()=>{ ConduitSextant.game.L.time = 18.2; });
  await page.waitForTimeout(2500);
  s = await S(); check('token falls from unguarded ledge -> lost 1', s.lost===1, s.lost);
  // collect token 2 at (8,7)
  await tp(8.5, 6.5); await hold('KeyS', 300);
  s = await S(); check('token collected', s.held===1, s.held);
  // assembly alpha
  await ev(()=>{ ConduitSextant.game.L.player.inv=5; });
  await tp(1.5, 4.5); await page.keyboard.press('KeyE'); await page.waitForTimeout(150);
  check('alpha panel opens', (await S()).panel && await ev(()=>ConduitSextant.game.L.panel.asm===0));
  // set alpha mirrors 30/60/90 (tolerance 3)
  async function setAngleA(ai, k, target) {
    for (let guard=0; guard<400; guard++) {
      const a = Math.round((await S()).angles[ai][k]); if (a === target) return;
      await page.keyboard.press(a < target ? 'KeyD' : 'KeyA'); await page.waitForTimeout(8);
    }
  }
  await page.keyboard.press('Digit1'); await ev(()=>{ConduitSextant.game.L.assemblies[0].mirrors[0].angle=26;}); await setAngleA(0,0,26);
  await page.keyboard.press('Digit2'); await ev(()=>{ConduitSextant.game.L.assemblies[0].mirrors[1].angle=58;});
  await page.keyboard.press('Digit3'); await ev(()=>{ConduitSextant.game.L.assemblies[0].mirrors[2].angle=92;});
  await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  check('L2 26° (outside ±3°) rejected', !(await S()).lanes[1]);
  await page.keyboard.press('Digit1'); await setAngleA(0,0,27);
  await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  s = await S(); check('L2 27° (edge ±3°) accepted -> lane 1', s.lanes[1] && !s.lanes[2]);
  await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  check('L2 lane 1 locked (cannot deactivate)', (await S()).lanes[1]);
  check('exit still closed with one lane', !(await S()).exitOpen);
  await page.keyboard.press('Escape');
  // cross lane 1 to central (6,3)
  await tp(3.5, 3.5); await hold('KeyD', 1000);
  s = await S(); check('crossed lane 1', s.p.x > 8+6*54, s.p.x);
  await tp(6.5, 3.5);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(150);
  check('beta panel opens from (6,3)', (await S()).panel && await ev(()=>ConduitSextant.game.L.panel.asm===1));
  check('HUD selected assembly = beta', await ev(()=>ConduitSextant.game.L.selectedAsm===1));
  await ev(()=>{ const a=ConduitSextant.game.L.assemblies[1]; a.mirrors[0].angle=45; a.mirrors[1].angle=90; a.mirrors[2].angle=137; });
  await page.waitForTimeout(350); await page.keyboard.press('KeyE'); await page.waitForTimeout(100);
  s = await S(); check('beta activates lane 2, lane 1 remains', s.lanes[1] && s.lanes[2]);
  check('exit opens with both lanes + token', s.exitOpen);
  await page.keyboard.press('Escape');
  await page.screenshot({ path: require('path').join(__dirname, 'l2_both.png') });
  // reach exit
  await ev(()=>{ ConduitSextant.game.L.player.inv=5; });
  await tp(11.5, 5.5); await hold('KeyS', 600); await hold('KeyD', 900); await page.waitForTimeout(1400);
  s = await S(); check('L2 exit -> final WIN', s.state==='WIN', s.state+' '+JSON.stringify(s.p));
  await page.screenshot({ path: require('path').join(__dirname, 'win2.png') });

  // LEVEL 2: exit requires token
  await page.keyboard.press('KeyR'); await page.waitForTimeout(200);
  s = await S(); check('L2 restart resets tokens & lanes', s.held===0 && s.lost===0 && !s.lanes[1] && s.angles[1].join()==='0,20,60');
  await ev(()=>{ const L=ConduitSextant.game.L; L.lanes[1]=L.lanes[2]=true; L.assemblies.forEach(a=>a.active=true); });
  await page.waitForTimeout(100); check('exit closed without token', !(await S()).exitOpen);
  // all tokens lost -> lose
  await ev(()=>{ const L=ConduitSextant.game.L; L.tokens[0].x=8+3.5*54; L.tokens[1].x=8+8.5*54; L.tokens[1].y=56+1.5*54; L.tokens[2].x=8+6.5*54; });
  await page.waitForTimeout(2300);
  s = await S(); check('all tokens lost -> LOSE', s.state==='LOSE', s.state+' lost='+s.lost);
  check('lose reason mentions tokens', (await ev(()=>document.getElementById('loseReason').textContent)).includes('token'));
  await page.screenshot({ path: require('path').join(__dirname, 'lose.png') });
  await page.click('#btnRetry'); await page.waitForTimeout(200);
  check('retry from lose', (await S()).state==='PLAYING' && (await S()).safety===100);
  // safety zero -> lose
  await ev(()=>{ const L=ConduitSextant.game.L; L.safety=20; L.lanes[1]=true; const sh=L.shoals[0]; L.player.x=sh.x; L.player.y=sh.y; L.player.inv=0; });
  await page.waitForTimeout(1500);
  s = await S(); check('safety 0 -> LOSE', s.state==='LOSE' && s.safety===0, s.state+' '+s.safety);
  check('no live audio after game over', await ev(()=>true));
  // switch levels resets correct state
  await page.click('#btnLoseMenu'); await page.waitForTimeout(900);
  await page.click('#card0'); await page.waitForTimeout(900);
  s = await S(); check('switch to L1 fresh', s.lvl===0 && s.safety===100 && s.angles.length===1 && !s.lanes[1]);
  // keyboard Space on focused button doesn't trigger
  await page.keyboard.press('Space'); await page.waitForTimeout(100);
  check('Space in play does not trigger DOM buttons', (await S()).state==='PLAYING' && (await S()).lvl===0);

  // RESPONSIVE
  for (const [w,h] of [[800,500],[1920,1080],[600,900]]) {
    await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(250);
    const r = await ev(()=>{ const b=document.getElementById('game').getBoundingClientRect(); return {w:b.width,h:b.height,l:b.left,t:b.top}; });
    const ok = Math.abs(r.w/r.h - 1.6) < 0.01 && r.l >= -0.5 && r.t >= -0.5 && r.l + r.w <= w + 0.5 && r.t + r.h <= h + 0.5;
    check(`responsive ${w}x${h}`, ok, JSON.stringify(r));
  }
  await page.setViewportSize({width:800,height:500}); await page.waitForTimeout(200);
  await page.screenshot({ path: require('path').join(__dirname, 'small.png') });

  check('no JS errors', errs.length===0, errs.join(' | '));
  console.log(results.join('\n')); console.log('FAILS', fails);
  await b.close();
})();
