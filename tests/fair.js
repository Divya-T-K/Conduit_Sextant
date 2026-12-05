const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({});
  const page = await b.newPage();
  await page.goto(require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href);
  for (const lvl of [0,1]) {
    const r = await page.evaluate((lvl) => {
      const CS = ConduitSextant; CS.beginLevel(lvl); const L = CS.game.L; const o={x:0,y:0}; const out={};
      for (const id of L.laneIds) {
        const R = L.laneRect[id]; const sh = L.shoals.filter(s=>s.lane===id);
        const startX = R.x - 11 - 1, endX = R.x + R.w + 11 + 1, dur = (endX-startX)/165;
        let safe=0, n=0, gap=0, maxGap=0, safeRun=0, maxRun=0;
        for (let t=0; t<60; t+=0.02) {
          let ok=true;
          for (let k=0;k<=dur;k+=0.01){ const px=startX+165*k, py=R.y+R.h/2;
            for (const s of sh){ CS.shoalPos(s,t+k,o); const nx=Math.max(px-11,Math.min(o.x,px+11)), ny=Math.max(py-12,Math.min(o.y,py+12)); if((o.x-nx)**2+(o.y-ny)**2 < (s.r*0.86)**2){ok=false;break;} } if(!ok)break; }
          n++; if(ok){safe++; gap=0; safeRun+=0.02; maxRun=Math.max(maxRun,safeRun);} else {gap+=0.02; maxGap=Math.max(maxGap,gap); safeRun=0;}
        }
        out['lane'+id] = {crossSec:dur.toFixed(2), safePct:(safe/n*100).toFixed(1), maxWaitSec:maxGap.toFixed(2), longestWindowSec:maxRun.toFixed(2)};
      }
      return out;
    }, lvl);
    console.log('Level', lvl+1, JSON.stringify(r));
  }
  await b.close();
})();
