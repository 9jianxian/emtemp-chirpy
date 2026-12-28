import assert from 'node:assert/strict';
import fs from 'node:fs';

const body='main article > .content';
const article='?post=2&complex=1';
const about='?post=9&complex=1&bound=1';

async function fit(page) {
  const offsets=await page.evaluate(()=>{
    const extra=document.documentElement.scrollWidth-innerWidth;
    if (!extra) return [];
    return [extra,...[...document.querySelectorAll('main *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1)
      .slice(0,6).map(el=>[el.localName,el.className?.baseVal||el.className,el.clientWidth])];
  });
  assert.deepEqual(offsets,[],page.url()+' '+JSON.stringify(offsets));
}

async function loaded(page) {
  await page.waitForFunction(()=>document.querySelectorAll('main .mermaid > svg').length===2 &&
    !!document.querySelector('main mjx-container[display="true"]'),null,{timeout:15000});
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('main .content img')].map(img=>{
      img.loading='eager';
      return img.decode();
    }));
  });
}

// Independent expected markup for Kramdown and upstream media includes.
// Supply only local placeholders. No third-party playback in browser checks.
function expected(src) {
  const media=tag=>{
    const include=fs.readFileSync(src+'/_includes/embed/'+tag+'.html','utf8');
    const classes=include.match(new RegExp('<'+tag+' class="([^"]+)"'))[1];
    const size=tag==='video'?' width="960" height="540"':'';
    return '<'+tag+' controls preload="none" class="'+classes+'"'+size+'></'+tag+'>';
  };
  return [
    ['tip','blockquote.prompt-tip:first-child','<blockquote class="prompt-tip"><p>试试 <code class="language-plaintext highlighter-rouge">Tab</code> 键。</p></blockquote>'],
    ['info','blockquote.prompt-info:nth-of-type(2)','<blockquote class="prompt-info"><p>提示信息与 <strong>重要内容</strong>。</p></blockquote>'],
    ['warning','blockquote.prompt-warning:nth-of-type(3)','<blockquote class="prompt-warning"><p>更新前请备份文章。</p></blockquote>'],
    ['danger','blockquote.prompt-danger','<blockquote class="prompt-danger"><p>请保留一份本地副本。</p></blockquote>'],
    ['quote','blockquote:nth-of-type(5)','<blockquote><p>这是一段引用。</p><blockquote><p>第二层引用。</p></blockquote></blockquote>'],
    ['closed','details','<details><summary>部署步骤</summary><p>解压后启用主题。</p></details>'],
    ['opened','details','<details open><summary>部署步骤</summary><p>解压后启用主题。</p></details>'],
    ['keyboard','p:has(kbd)','<p>快捷键 <kbd>Ctrl</kbd> + <kbd>K</kbd> 和 <mark>标记</mark>、<del>旧内容</del>。</p>'],
    ['definitions','dl','<dl><dt>术语</dt><dd>含有符号的说明。</dd></dl>'],
    ['video','video',media('video')],
    ['audio','audio',media('audio')]
  ];
}

export async function checkAlerts(open,host,engine) {
  const page=await open({width:1440,height:1200});
  const styles=[];
  page.on('request',r=>{if(r.url().includes('/css/alerts.css')) styles.push(r.url());});
  const top=page.locator(body+' > .markdown-alert');
  const titles=top.locator(':scope > .markdown-alert-title');
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.goto(host+'?post=2&alerts=1');
  assert.equal(await page.locator(body+' > blockquote.prompt-info').count(),2);
  await page.goto(host+'?post=2&plain=1&github_alerts=1');
  assert.deepEqual(styles,[]);
  await page.goto(host+'?post=2&alerts=1&github_alerts=1');
  assert.equal(styles.length,1);
  assert.deepEqual(await titles.allTextContents(),['Note','Tip','Important','Warning','Caution']);
  assert.equal(await page.locator(body+' blockquote .markdown-alert-note').count(),1);
  assert.equal(await page.locator(body+' .markdown-alert-tip li').count(),2);
  assert.equal(await page.locator(body+' .markdown-alert-warning tbody tr').count(),2);
  assert.equal(await page.locator(body+' .markdown-alert-important .code-header button').count(),1);
  assert.equal(await page.locator(body+' .markdown-alert-note code').first().innerText(),'阅读体验');
  assert.equal(await page.locator(body+' .markdown-alert-caution strong').innerText(),'保存');
  async function verify(mode) {
    await page.waitForFunction(mode=>document.documentElement.dataset.bsTheme===mode,mode);
    await page.evaluate(()=>document.fonts.ready);
    await fit(page);
    const blocks=await top.evaluateAll(nodes=>nodes.map(el=>{
      const box=getComputedStyle(el), title=el.firstElementChild;
      return {line:box.borderLeftWidth,edge:box.borderLeftColor,title:getComputedStyle(title).color,
        clear:box.backgroundColor==='rgba(0, 0, 0, 0)',icon:title.querySelector('svg[aria-hidden=true] path')?.getTotalLength()>0,
        fits:el.scrollWidth<=el.clientWidth+1};
    }));
    assert.equal(new Set(blocks.map(b=>b.edge)).size,5);
    assert.equal(new Set(blocks.map(b=>b.title)).size,5);
    assert(blocks.every(b=>b.line==='4px' && b.clear && b.icon && b.fits),JSON.stringify(blocks));
    if (engine==='chromium') {
      const clip=await top.evaluateAll(nodes=>{
        const first=nodes[0].getBoundingClientRect(),last=nodes[nodes.length-1].getBoundingClientRect();
        return {x:first.left+scrollX-6,y:first.top+scrollY-6,width:first.width+12,height:last.bottom-first.top+12};
      });
      await page.screenshot({clip,fullPage:true,animations:'disabled',path:(process.env.CHIRPY_RESULTS||'.work')+
        '/screenshots/alerts-'+mode+'-'+page.viewportSize().width+'.png'});
    }
    return blocks.map(b=>b.title);
  }
  const light=await verify('light');
  await page.locator('#mode-toggle').click();
  await page.locator('.dropdown-item[data-theme-mode=dark]').click();
  const dark=await verify('dark');
  assert(dark.every((color,i)=>color!==light[i]));
  await page.setViewportSize({width:320,height:720});
  await page.goto(host+'?post=9&alerts=1&github_alerts=1&safe_content=1');
  assert.deepEqual(await verify('dark'),dark);
  await page.goto(host+'?post=9&complex=1&github_alerts=1');
  await loaded(page);
  await fit(page);
  assert.equal(await page.locator(body+' .markdown-alert-important > ul li').count(),2);
  await page.close();
  console.log(engine+' GitHub alerts: five types, theme toggle, narrow page, safe mode and lazy CSS passed.');
}

export async function checkEmbeds(open,host) {
  const page=await open({width:390,height:844},1,true);
  await page.goto(host+about+'&zoom=1&speed=1');
  await loaded(page);
  await fit(page);
  assert.equal(await page.locator('main .content .prompt-info > ul li').count(),2);
  assert.equal(await page.locator('.footnotes .reversefootnote').count(),2);
  assert.equal(await page.locator('main .img-link').count(),2);
  assert.equal(await page.locator('main :is(video,audio)[controls]:not([autoplay])').count(),2);
  const speeds=page.locator('main .ch-playback select');
  assert.equal(await speeds.count(),2);
  await speeds.first().selectOption('1.5');
  assert.deepEqual(await page.locator('main video,main audio').evaluateAll(els=>els.map(n=>n.playbackRate)),[1.5,1]);
  await page.locator('main audio').evaluate(el=>el.playbackRate=.75);
  await page.waitForFunction(()=>document.querySelectorAll('.ch-playback select')[1].value==='0.75');
  assert(await page.locator('main video,main audio').evaluateAll(els=>els.every(n=>n.paused)));
  const frames=await page.locator('main iframe').evaluateAll(nodes=>nodes.map(n=>[n.clientWidth,n.clientHeight,n.className,n.hasAttribute('sandbox')]));
  for (const [index,ratio] of [[0,16/9],[1,4/3]]) {
    const [w,h,cls,sandbox]=frames[index];
    assert(Math.abs(w/h-ratio)<.02 && cls==='embed-video' && sandbox,JSON.stringify(frames));
  }
  assert.equal(frames[2][2],'');
  const ids=()=>page.locator('main .mermaid > svg').evaluateAll(nodes=>nodes.map(svg=>svg.id));
  const original=await ids();
  assert.equal(original.length,2);
  const button=page.getByRole('button',{name:'放大图表',exact:true}).first();
  await button.tap();
  const dialog=page.locator('#ch-diagram');
  await page.locator('#ch-diagram[open] svg').waitFor();
  assert.equal(await dialog.locator('svg').first().getAttribute('id'),original[0]);
  assert.deepEqual(await ids(),original.slice(1));
  await dialog.getByRole('button',{name:'放大',exact:true}).tap();
  assert.equal(await dialog.locator('output').innerText(),'125%');
  await page.keyboard.press('-');
  assert.equal(await dialog.locator('output').innerText(),'100%');
  await page.setViewportSize({width:844,height:390});
  await fit(page);
  await page.keyboard.press('Escape');
  // The browser clears [open] before dispatching close. Only the handler
  // moves the SVG back to its original position and removes the dialog.
  await dialog.waitFor({state:'detached'});
  assert(await button.evaluate(el=>document.activeElement===el));
  assert.equal(await page.locator('main .mermaid svg').count(),2);
  assert.deepEqual(await ids(),original);
  await page.close();
}

export async function checkComplex(open,host,screenshot,compare,src) {
  const reference=expected(src);
  for (const [name,width,scheme] of [['desktop',1440,'light'],['dark',1440,'dark'],['mobile',390,'light']]) {
    const page=await open({width,height:width===390?844:960});
    await page.emulateMedia({colorScheme:scheme});
    await page.goto(host+'?post=9&guide=1');
    await page.evaluate(()=>document.fonts.ready);
    await fit(page);
    assert.equal(await page.locator('.ch-playback,.ch-diagram-trigger,#ch-diagram,mjx-merror').count(),0);
    await screenshot(page,'complex-prompts-'+name);
    for (const [item,selector,html] of reference) {
      if (item==='opened') {
        await page.locator('main details summary').focus();
        await page.keyboard.press('Enter');
        await page.locator('main details[open]').waitFor();
        await page.locator('main details summary').blur();
      }
      const target=body+' > '+selector;
      if (['tip','info','warning','danger'].includes(item)) {
        const box=await page.locator(target).boundingBox();
        if (width===390) assert.equal(box.width,width);
        assert(await page.locator(target).evaluate(n=>!['none','normal','""'].includes(getComputedStyle(n,'::before').content)));
      }
      const settle=async p=>p.locator(target).evaluate(async el=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const visibility=el.style.visibility;
        el.style.visibility='hidden';
        el.scrollIntoView({block:'center',behavior:'instant'});
        await frame();
        await frame();
        el.style.visibility=visibility;
        // Isolate the same paint layer on both samples. Replacing the DOM
        // can otherwise move Chromium's raster tile boundaries through the
        // rounded key outlines and the native video control gradient.
        if(el.matches('video') || el.querySelector('kbd')) el.style.willChange='transform';
        await document.fonts.ready;
        await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1)
          .map(a=>a.finished.catch(()=>{})));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      });
      await settle(page);
      await compare(page,html,'complex-'+item+'-'+name,target,settle);
    }
    await page.close();
  }
  await checkEmbeds(open,host);
  const page=await open({width:1440,height:960});
  await page.goto(host+article+'&zoom=1');
  await loaded(page);
  assert.equal(await page.locator('mjx-merror').count(),0);
  const before=await page.locator('pre.mermaid > svg').first().getAttribute('id');
  await page.locator('#mode-toggle').click();
  await page.locator('.dropdown-item[data-theme-mode=dark]').click();
  await page.waitForFunction(id=>{
    const svgs=document.querySelectorAll('main .mermaid > svg');
    return svgs.length===2 && svgs[0].id!==id;
  },before);
  assert.equal(await page.locator('.ch-diagram-trigger').count(),2);
  await page.locator('.ch-diagram-trigger').first().click();
  await screenshot(page,'complex-diagram-dark');
  await page.locator('#ch-diagram [aria-label="关闭图表"]').click();
  await page.locator('#ch-diagram').waitFor({state:'detached'});
  assert.equal(await page.locator('main .mermaid > svg').count(),2);
  await page.setViewportSize({width:320,height:640});
  await fit(page);
  const math=page.locator('mjx-container[display="true"]');
  assert(await math.evaluate(n=>n.scrollWidth>n.clientWidth && ['scroll','auto'].includes(getComputedStyle(n).overflowX)));
  await page.locator('.post-navigation').evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForSelector('#back-to-top.ch-over-actions',{state:'attached'});
  assert(!await page.locator('#back-to-top').isVisible());
  for (const q of ['?pw=1','?missing=1','?keyword=none','?empty=1&sort=2','?empty=1&tag=x',
    '?author=1','?record=202601','?chirpy=about','?post=9&longTitle=1&plain=1','?post=2&longTitle=1&plain=1']) {
    await page.goto(host+q);
    await page.evaluate(()=>document.fonts.ready);
    await fit(page);
    if (q.includes('pw=')) {
      await page.locator('#ch-logpwd').focus();
      assert.equal(await page.locator('#ch-logpwd').getAttribute('type'),'password');
    }
  }
  await page.goto(host);
  await page.locator('#search-trigger').click();
  await page.locator('#search-input').fill('test');
  await page.locator('#search-results article').first().waitFor();
  await page.setViewportSize({width:320,height:350});
  await page.waitForFunction(()=>document.querySelector('#search-results').clientHeight<=innerHeight-60);
  await fit(page);
  await page.locator('#search-cancel').click();
  await page.close();
  console.log('Complex typography, multimedia, diagram viewer, standalone pages and small-screen controls passed.');
}
