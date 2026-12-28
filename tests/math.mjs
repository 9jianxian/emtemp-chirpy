import assert from 'node:assert/strict';
import fs from 'node:fs';

// Use the hand-written TeX, independent of the Markdown parser and MathJax output.
const source=fs.readFileSync('tests/math.md','utf8').replace(/\r/g,'');
const expected=[...source.matchAll(/\$\$([\s\S]*?)\$\$|\$([^$\n]+)\$/g)]
  .map(m=>[(m[1]??m[2]).trim(),m[1]!==undefined]);
const body='main article > .content';

export async function verifyFormulas(page) {
  await page.waitForFunction(()=>window.MathJax?.startup?.document && document.querySelector('main mjx-container'),
    null,{timeout:15000});
  await page.evaluate(()=>MathJax.startup.promise);
  await page.evaluate(()=>document.fonts.ready);
  const items=await page.evaluate(()=>[...MathJax.startup.document.math].map(item=>{
    const el=item.typesetRoot;
    return {tex:item.math.trim(),display:el.getAttribute('display')==='true',
      rows:el.querySelectorAll('mjx-mtr').length, fractions:el.querySelectorAll('mjx-mfrac').length,
      visible:el.getBoundingClientRect().height>0};
  }));
  assert.equal(await page.locator('main mjx-merror,main [data-mjx-error],main [data-ch-render-error]').count(),0);
  assert.equal(items.length,20);
  assert.deepEqual(items.map(i=>[i.tex,i.display]),expected);
  assert(items.every(i=>i.visible));
  assert.deepEqual(items.map(i=>i.rows).filter(Boolean),[3,2,4,4]);
  assert.deepEqual(items.map(i=>i.fractions),[0,1,0,1,0,0,0,0,0,1,3,1,4,1,0,0,2,1,0,0]);
  assert.equal(await page.locator(body+' em').count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Formula overflows the page');
}

export async function checkFormulas(open,host,engine) {
  const page=await open({width:1440,height:1040});
  const errors=[];
  page.on('console',event=>{
    if (event.type()==='error' && event.location().url.includes('/mathjax/')) errors.push(event.text());
  });
  // MathJax 4 writes speech metadata asynchronously. Navigating away during
  // its dictionary fetch can interrupt the worker even after the layout is ready.
  const speech=()=>page.waitForSelector('main mjx-container[data-semantic-locale]',{timeout:15000});
  for (const [width,mode,query] of [
    [1440,'dark','post=2&formulas=standard'],
    [390,'light','post=9&formulas=standard&delayMath=1'],
    [320,'dark','post=2&formulas=standard&safe_content=1&click_math=1']
  ]) {
    await page.setViewportSize({width,height:width===1440?1040:780});
    await page.emulateMedia({colorScheme:mode});
    await page.goto(host+'?'+query);
    if (query.includes('click_math')) {
      assert.equal(await page.locator('main mjx-container,script[src*="tex-chtml.js"]').count(),0);
      await page.getByRole('button',{name:'加载本页公式'}).click();
    }
    await verifyFormulas(page);
    await speech();
    if (engine==='chromium') {
      await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      const clip=await page.locator(body).evaluate(el=>{
        const {left,top,width,height}=el.getBoundingClientRect();
        return {x:left+scrollX-8,y:top+scrollY-8,width:width+16,height:height+16};
      });
      await page.screenshot({clip,fullPage:true,animations:'disabled',
        path:(process.env.CHIRPY_RESULTS||'.work')+'/screenshots/math-'+mode+'-'+width+'.png'});
    }
    if (width<400) {
      const limit=page.locator(body+' mjx-container[display="true"]').last();
      assert(await limit.evaluate(el=>{
        el.scrollLeft=el.scrollWidth;
        return el.scrollLeft>0 && el.scrollLeft+el.clientWidth>=el.scrollWidth-1;
      }),'Long limit expression scrolls inside its own container');
    }
  }
  await page.goto(host+'?post=2&mathEdges&github_alerts=1');
  await page.waitForSelector('main mjx-container',{timeout:15000});
  await page.evaluate(()=>MathJax.startup.promise);
  await speech();
  assert.equal(await page.locator('main mjx-merror').count(),0);
  assert.equal(await page.locator('main mjx-container').count(),7);
  assert.equal(await page.locator('main mjx-mtr').count(),2);
  assert.equal(await page.locator('main mjx-mfrac').count(),3);
  assert.equal(await page.locator('.markdown-alert-note mjx-container').count(),2);
  assert.equal(await page.locator('main .rouge-code').innerText(),'$$\\\\frac{5}{6}$$');
  await page.close();
  assert.deepEqual(errors,[]);
  console.log(engine+' math: 20 expressions, TeX input, fractions, rows, inline markup, three loading modes and narrow screens passed.');
}
