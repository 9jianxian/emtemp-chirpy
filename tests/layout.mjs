import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const themeVersion=JSON.parse(readFileSync('package.json','utf8')).version;

async function settle(page) {
  await page.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('main img')].map(img=>img.decode()));
    await document.fonts.ready;
    await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1)
      .map(a=>a.finished.catch(()=>{})));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
}
async function fits(page) {
  const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
  assert(size[0]<=size[1],page.url()+' '+size);
}

export async function checkLayout(open,host,compare,ref,delivery=false) {
  const modes=[['desktop',1440,960,'light'],['dark',1440,960,'dark'],['tablet',820,1180,'light'],['mobile',390,844,'dark']];
  const compact=delivery==='smart';
  const hosted=delivery==='hosted';
  if (hosted) modes.push(['landscape',844,390,'dark']);
  if (compact || hosted) modes.push(['narrow',320,640,'light']);
  for (const [mode,width,height,colorScheme] of modes) {
    const page=await open({width,height});
    await page.emulateMedia({colorScheme});
    const base=host+'?layoutCase=1'+(delivery?'&delivery=1':'')+(compact?'&font=smart':'')+(hosted?'&hosted=https://static.example.org/b/':'');
    await page.goto(base);
    if (delivery) await page.evaluate(()=>window.chirpyDelivery.ready);
    const capture=async(name,selector,html)=>{
      const place=async p=>{
        await p.locator(selector).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await settle(p);
      };
      await place(page);
      await compare(page,html,(hosted?'hosted-':compact?'smart-':delivery?'cdn-':'')+'layout-'+mode+'-'+name,selector,async p=>{
        // Adopted lazy images can still be waiting for their first layout in headless Chromium.
        // Wait for the real sample response before decoding, then finish Chirpy's loadImg() pass.
        const photos=p.locator(selector+' img');
        await photos.evaluateAll(imgs=>imgs.forEach(img=>{img.loading='eager';}));
        await p.waitForFunction(s=>[...document.querySelectorAll(s)].every(img=>
          img.complete && img.naturalWidth>0),selector+' img',{timeout:6000});
        await photos.evaluateAll(imgs=>Promise.all(imgs.map(async img=>{
          await img.decode();
          img.parentElement.classList.remove('shimmer');
        })));
        await place(p);
      });
    };
    assert.equal(await page.locator('#post-list img[fetchpriority=high]').count(),1);
    await fits(page);
    for (let n=1;n<=4;n++) await capture('card'+n,'#post-list > article:nth-child('+n+')',ref.cards);
    // The visual comparison replaces the footer with the upstream reference.
    if (mode==='desktop') {
      const credit=page.locator('footer > p').getByRole('link',{name:'Chirpy',exact:true});
      assert.equal(await credit.getAttribute('href'),'https://github.com/9jianxian/emtemp-chirpy');
      await credit.hover();
      assert.equal(await page.locator('.tooltip.show .tooltip-inner').innerText(),'v'+themeVersion);
      await page.mouse.move(0,0);
      await page.locator('.tooltip').waitFor({state:'detached'});
    }
    await capture('footer','footer',ref.footer);
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    if (width<992) {
      await page.locator('#sidebar-trigger').click();
      await page.waitForSelector('body[sidebar-display]');
    }
    await settle(page);
    await capture('name','.site-title',ref.profile);
    await capture('subtitle','.site-subtitle',ref.profile);
    for (const variant of ['plain','cover']) {
      await page.goto(base+'&post=2&plain=1'+(variant==='cover'?'&banner=1':''));
      if (delivery) await page.evaluate(()=>window.chirpyDelivery.ready);
      await settle(page);
      await fits(page);
      assert.equal(await page.locator('main header img[fetchpriority=high]').count(),variant==='cover'?1:0);
      await capture(variant,'main article > header',ref[variant]);
    }
    await page.close();
  }
}

export async function checkViewport(open,host) {
  const page=await open({width:320,height:640},2,true);
  await page.emulateMedia({reducedMotion:'reduce'});
  for (const query of ['?footerIcons=1','?post=2&plain=1&footerIcons=1']) {
    await page.goto(host+query);
    const icons=page.locator('footer > .ch-site-notes img');
    await icons.evaluateAll(list=>Promise.all(list.map(img=>img.decode())));
    const sizes=await icons.evaluateAll(list=>list.map(img=>[img.width,img.height]));
    assert.deepEqual(sizes,[[5,5],[18,28],[22,14],[12,12],[40,21],[54,54]],'EMLOG footer image sizes');
    await fits(page);
  }
  console.log('Custom footer HTML image sizes passed on home and post pages.');
  for (const width of [1440,390,320]) {
    await page.setViewportSize({width,height:640});
    await page.emulateMedia({colorScheme:width===390?'light':'dark'});
    await page.goto(host+'?footerPlan=1');
    await settle(page);
    const footer=page.locator('#tail-wrapper > footer');
    assert.equal(await footer.locator(':scope > .ch-site-notes a[target="_blank"]').count(),2);
    const [left,right,notes,box]=await footer.evaluate(el=>
      [...el.querySelectorAll(':scope > p, :scope > .ch-site-notes'),el].map(n=>n.getBoundingClientRect().toJSON()));
    const gap=notes.top-Math.max(left.bottom,right.bottom);
    assert(gap>=0 && gap<=10 && notes.bottom<=box.bottom,JSON.stringify({width,gap,notes,box}));
    assert(Math.abs(notes.left+notes.right-box.left-box.right)<2);
    if (width>=992) assert(left.right<=right.left && Math.abs(left.top-right.top)<1);
    else {
      // Firefox rounds DOMRect.top and height separately. Adjacent flex rows
      // must share the exact same painted boundary on the device pixel grid.
      const scale=await page.evaluate(()=>devicePixelRatio);
      assert.equal(Math.round(left.bottom*scale),Math.round(right.top*scale),JSON.stringify({width,left,right}));
    }
    await fits(page);
    await footer.screenshot({path:(process.env.CHIRPY_RESULTS||'.work')+'/screenshots/footer-'+width+'.png',scale:'css',animations:'disabled'});
  }
  await page.emulateMedia({colorScheme:null});
  for (const query of ['?stress=1','?stress=1&post=2&plain=1&longTitle=1&banner='+('Test'.repeat(36))]) {
    await page.goto(host+query);
    await settle(page);
    await fits(page);
    assert.equal(await page.locator('.ch-site-notes').count(),1);
    await page.evaluate(()=>document.documentElement.style.fontSize='150%');
    await fits(page);
    await page.setViewportSize({width:844,height:390});
    await fits(page);
    await page.setViewportSize({width:320,height:640});
  }
  for (const [url,selector] of [['?pw=1','#ch-logpwd'],['?post=2&plain=1','#commentform textarea']]) {
    await page.goto(host+url);
    await page.locator(selector).focus();
    await page.setViewportSize({width:320,height:320});
    await page.waitForFunction(s=>{
      const field=document.querySelector(s);
      const r=field.getBoundingClientRect();
      return document.activeElement===field && r.top>=48 && r.top<innerHeight-20 &&
        parseFloat(getComputedStyle(field).fontSize)>=16;
    },selector,{timeout:4000});
    await fits(page);
    await page.setViewportSize({width:320,height:640});
  }
  await page.close();
}

export async function checkDeferred(open,host) {
  const page=await open({width:390,height:844},1,true);
  const url=host+'?post=2&distant=1&delayDiagram=1&delayMath=1&zoom=1&reader=1';
  await page.goto(url+'#'+encodeURIComponent('第二节'));
  const ready=async count=>page.waitForFunction(n=>document.querySelectorAll('main .mermaid > svg').length===n &&
    document.querySelectorAll('main mjx-container').length===n && document.querySelectorAll('.ch-diagram-trigger').length===n,
    count,{timeout:15000});
  await ready(1);
  assert.equal(await page.locator('main .mermaid').innerText().then(t=>t.includes('B')),true);
  assert.equal(await page.locator('main .content h2').nth(2).evaluate(h=>{
    const y=h.getBoundingClientRect().top;return y>=0 && y<innerHeight;
  }),true);
  const last=await page.locator('main .mermaid > svg').first().getAttribute('id');
  await page.emulateMedia({colorScheme:'dark'});
  await page.waitForFunction(id=>document.querySelector('main .mermaid > svg') &&
    document.querySelector('main .mermaid > svg').id!==id,last,{timeout:7000});
  await page.locator('main .content h2').nth(1).evaluate(h=>h.scrollIntoView({behavior:'instant'}));
  await ready(2);
  await page.locator('.ch-diagram-trigger').first().click();
  await page.waitForSelector('#ch-diagram[open] svg');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#ch-diagram',{state:'detached'});
  await fits(page);
  await page.route('**/lib/mermaid/mermaid.min.js*',r=>r.abort());
  await page.goto(host+'?post=9&justDiagram=1&delayDiagram=1');
  await page.waitForSelector('pre[data-ch-render-error] code.language-mermaid',{timeout:5000});
  assert.match(await page.locator('main pre code').innerText(),/A-->B/);
  await page.close();
}
