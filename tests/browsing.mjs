import assert from 'node:assert/strict';

const noOverflow=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
  'Unexpected overflow at '+page.viewportSize().width+' '+page.url());

async function checkSearch(page,host,mobile) {
  const input=page.locator('#search-input');
  const results=page.locator('#search-results');
  const trigger=page.locator('#search-trigger');
  if (mobile) await trigger.click();
  await input.fill('    ');
  assert.equal(await input.inputValue(),'');
  if (mobile) await page.locator('#search-hints a').first().waitFor();
  else assert(await page.locator('main').isVisible());
  const requests=[];
  await page.route('**/*chirpy_results=1',async r=>{
    const key=new URL(r.request().url()).searchParams.get('keyword');
    requests.push(key);
    if (key==='offline') return r.fulfill({status:503,body:'Unavailable'});
    if (key==='slow') {
      await new Promise(resolve=>setTimeout(resolve,950));
      return r.fulfill({json:{code:0,data:[{title:'old-response',url:host,content:''}]}});
    }
    return r.fallback();
  });
  await input.dispatchEvent('compositionstart');
  await input.fill('拼音');
  await input.press('Enter');
  await page.waitForTimeout(250);
  assert.deepEqual(requests,[]);
  await input.dispatchEvent('compositionend');
  await results.locator('article').first().waitFor();
  assert.deepEqual(requests,['拼音']);
  await input.press('ArrowDown');
  assert(await results.locator('a').first().evaluate(a=>a===document.activeElement));
  await page.keyboard.press('ArrowUp');
  assert(await input.evaluate(a=>a===document.activeElement));
  await input.press('ArrowUp');
  assert(await results.locator('a').last().evaluate(a=>a===document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await input.inputValue(),'拼音');
  assert(await input.evaluate(a=>a===document.activeElement));
  for(const term of ['ch','chir','chirpy']) await input.fill(term);
  await input.fill('slow');
  await results.getByText('正在搜索…').waitFor();
  assert.deepEqual(requests,['拼音','slow']);
  await input.fill('none');
  await results.getByText('搜索结果为空').waitFor();
  await page.waitForTimeout(800);
  assert.equal(await results.innerText(),'搜索结果为空');
  await input.fill('offline');
  const fallback=results.getByText('查看站内搜索结果');
  await fallback.waitFor();
  assert.equal(await fallback.getAttribute('href'),host+'?keyword=offline');
  if (mobile) {
    await page.locator('#search-cancel').click();
    await trigger.click();
    assert.equal(await input.inputValue(),'');
    await page.locator('#search-hints a').first().waitFor();
  }
  await input.fill('slow');
  await results.getByText('正在搜索…').waitFor();
  await input.press('Escape');
  assert.equal(await input.inputValue(),'');
  await page.locator('main').waitFor();
  if (mobile) await trigger.click();
  const key='中文 C++ & C#';
  await input.fill(key);
  await input.press('Enter');
  await page.waitForURL(url=>url.searchParams.get('keyword')===key);
  assert.match(await page.locator('.ch-list-heading h1').innerText(),/中文 C\+\+ & C#/);
  assert.match(await page.locator('#breadcrumb').textContent(),/搜索/);
  assert.equal((await page.locator('#topbar-title').textContent()).trim(),'搜索结果');
  assert.equal(await page.locator('#sidebar nav .active').count(),0);
  await page.locator('[aria-label=next-page]').click();
  await page.waitForURL(url=>url.searchParams.get('page')==='2');
  assert.equal(new URL(page.url()).searchParams.get('keyword'),key);
  await page.locator('[aria-label=previous-page]').click();
  await page.waitForURL(url=>url.searchParams.get('keyword')===key&&!url.searchParams.has('page'));
  await noOverflow(page);
}

export async function checkBrowsing(open,host,screenshot,compare,reference) {
  for(const [name,width,dark] of [['desktop',1440,false],['dark',1440,true],['mobile',390,false]]) {
    const page=await open({width,height:width<500?844:960});
    await page.emulateMedia({colorScheme:dark?'dark':'light'});
    const mobile=width<992;
    const trigger=page.locator('#sidebar-trigger');
    await page.goto(host+'?many=1&page=5');
    await page.evaluate(()=>document.fonts.ready);
    await compare(page,reference.pagination,'pagination-'+name,'main nav[aria-label="Page Navigation"]');
    if (mobile) {
      await trigger.click();
      await page.waitForSelector('body[sidebar-display]');
      await page.waitForFunction(()=>document.querySelector('#sidebar').getBoundingClientRect().left===0);
    }
    await compare(page,reference.nav,'navigation-'+name,'#sidebar nav');
    for (const [tab,selector,ref] of [['tags','#tags',reference.tagIndex],['archives','#archives',reference.archives]]) {
      await page.goto(host+'?chirpy='+tab);
      await page.evaluate(()=>document.fonts.ready);
      await compare(page,ref,tab+'-'+name,selector);
      await noOverflow(page);
      if (tab==='tags') {
        await page.locator('#tags .tag').first().evaluate(el=>el.prepend('LongUnbrokenTag'.repeat(14)));
        await noOverflow(page);
      }
    }
    await page.goto(host);
    if (mobile) await page.locator('#search-trigger').click();
    await page.locator('#search-input').fill('only');
    await page.locator('#search-results article').waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await screenshot(page,'search-live-'+name);
    await compare(page,reference.search,'search-'+name,'#search-results article');
    await page.getByText('查看全部搜索结果').click();
    await page.waitForURL(host+'?keyword=only');
    if (!dark) await checkSearch(page,host,mobile);
    await page.goto(host+'?menu=1&profile=1&sort=2');
    if (mobile) await trigger.click();
    const menu=page.locator('.ch-menu');
    const selected=menu.locator('[aria-current=page]');
    await selected.waitFor();
    assert.equal(await selected.innerText(),'开发');
    if (mobile) await page.waitForFunction(()=>document.querySelector('#sidebar').getBoundingClientRect().left===0);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('#tail-wrapper footer + .ch-site-notes').count(),0);
    const footer=page.locator('#tail-wrapper footer > .ch-site-notes');
    assert.equal(await footer.evaluate(el=>getComputedStyle(el).marginTop),'7px');
    assert.equal(await footer.evaluate(el=>getComputedStyle(el).textAlign),'center');
    assert.equal(await footer.locator('a[href*="beian.mps.gov.cn"]').count(),1);
    await page.mouse.move(width-1,1);
    await screenshot(page,'menu-'+name);
    const toggle=menu.locator('button').first();
    await toggle.click();
    assert(!await selected.isVisible());
    await toggle.press('Enter');
    assert(await selected.isVisible());
    await selected.focus();
    await selected.press('Escape');
    assert(!await selected.isVisible());
    await toggle.click();
    await page.locator('[data-ch-qr]').click();
    await page.locator('dialog.ch-wechat img').evaluate(img=>img.decode());
    await page.keyboard.press('Escape');
    await page.locator('dialog.ch-wechat').waitFor({state:'detached'});
    assert(await page.locator('[data-ch-qr]').evaluate(el=>document.activeElement===el));
    assert.equal(await page.locator('.sidebar-bottom a').count(),12);
    await menu.locator('a[href="#"]').click();
    await menu.getByText('读书').click();
    await page.waitForURL(host+'?chirpy=archives');
    for (const path of ['?pw=1','?missing=1','?keyword=none','?author=1','?record=202601','?tag=C%2B%2B','?menu=1&chirpy=archives']) {
      await page.goto(host+path);
      await noOverflow(page);
      if (path.includes('menu')) {
        assert.equal(await page.locator('.ch-menu [aria-current]').textContent().then(t=>t.trim()),'读书');
        assert.equal(await page.locator('.ch-menu button').last().getAttribute('aria-expanded'),'true');
      }
      if (path==='?pw=1') assert(!await page.locator('#ch-password').evaluate(form=>form.checkValidity()));
    }
    await page.close();
  }
  const page=await open({width:1440,height:960});
  await page.goto(host+'?menu=1&profile=1&widgets=all');
  for (const width of [320,375,576,768,991,992,1199,1200,1440,1920]) {
    await page.setViewportSize({width,height:820});
    await noOverflow(page);
    assert(await page.locator('#sidebar').evaluate(n=>n.scrollWidth<=n.clientWidth),width+' sidebar');
  }
  await page.setViewportSize({width:1440,height:960});
  await page.goto(host+'?keyword=Chirpy');
  await page.evaluate(()=>document.fonts.ready);
  await screenshot(page,'search-page');
  await page.setViewportSize({width:320,height:720});
  await page.goto(host+'?keyword='+'word'.repeat(35));
  await noOverflow(page);
  await page.close();
  console.log('Search, list pages, pagination, navigation, contacts and mobile layouts passed.');
}
