import assert from 'node:assert/strict';

export async function checkWidgets(open,host,screenshot) {
  const page=await open({width:1440,height:960});
  const loaded=[];
  page.on('request',r=>{if (/\/widgets\.(css|js)/.test(r.url())) loaded.push(r.url())});
  const style=selector=>page.locator(selector).first().evaluate(el=>{
    const {fontFamily,fontSize,fontWeight,lineHeight,color,borderLeft,paddingLeft,borderRadius}=getComputedStyle(el);
    return {fontFamily,fontSize,fontWeight,lineHeight,color,borderLeft,paddingLeft,borderRadius};
  });
  const selectors=['#panel-wrapper .panel-heading','#panel-wrapper .access > section','#panel-wrapper .post-tag'];
  const styles=()=>Promise.all(selectors.map(style));
  await page.goto(host);
  await page.evaluate(()=>document.fonts.ready);
  const original=await styles();
  assert.equal(loaded.length,0);
  await page.goto(host+'?widgets=all&record=202602');
  await page.evaluate(()=>document.fonts.ready);
  assert.deepEqual(await styles(),original);
  assert.equal(loaded.length,2);
  const panel=page.locator('.ch-widgets');
  const trigger=page.locator('#ch-widget-trigger');
  assert.equal(await trigger.isVisible(),false);
  assert.equal(await panel.locator('section[data-widget]').count(),13);
  assert.equal(await panel.locator('[data-widget=newlog] li').count(),2);
  assert.equal(await panel.locator('[data-widget=hotlog] li').count(),2);
  assert.equal(await panel.locator('[data-widget=tag] a').count(),10);
  assert.equal(await panel.locator('.ch-days > *').count(),28);
  assert.equal(await panel.locator('.ch-days a').first().getAttribute('href'),'/blog/?record=20260218');
  const fit=async()=>assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Sidebar overflow');
  await fit();
  await screenshot(page,'widgets');
  await panel.locator('[data-widget=custom_wg_5]').scrollIntoViewIfNeeded();
  await page.waitForSelector('.ch-widgets.ch-scroll-up:not(.ch-scroll-down)');
  await panel.locator('[data-widget=newlog]').scrollIntoViewIfNeeded();
  await panel.locator('[data-step="-1"]').click();
  assert.equal(await panel.locator('.ch-days > *').count(),31);
  await panel.locator('[data-step="-1"]').click();
  assert.equal(await panel.locator('.ch-month strong').innerText(),'2025 年 12 月');
  await panel.locator('[data-step="12"]').click();
  assert.equal(await panel.locator('.ch-month strong').innerText(),'2026 年 12 月');
  await page.locator('#mode-toggle').click();
  await page.locator('.dropdown-item[data-theme-mode=dark]').click();
  await page.waitForSelector('html[data-bs-theme=dark]');
  await page.goto(host+'?post=2&widgets=all');
  await page.waitForSelector('#toc .toc-link');
  assert.equal(await page.locator('#ch-widget-trigger').isVisible(),false);
  await fit();
  await screenshot(page,'widgets-dark');
  await page.setViewportSize({width:1000,height:850});
  await trigger.click();
  await page.waitForSelector('#ch-widget-dialog[open] .ch-widgets');
  await panel.locator('input[name=keyword]').fill('边栏');
  // Escape in a populated search input clears the field in Chromium.
  await page.locator('.ch-widget-close').focus();
  await page.keyboard.press('Escape');
  await page.waitForSelector('#panel-wrapper .ch-widgets',{state:'attached'});
  await trigger.click();
  assert.equal(await panel.locator('input[name=keyword]').inputValue(),'边栏');
  await page.setViewportSize({width:1280,height:900});
  await page.waitForSelector('#panel-wrapper .ch-widgets');
  assert.equal(await page.locator('.ch-widgets').count(),1);

  // Compare third-party markup against native panels in the same mode and viewport.
  const pluginStyles=async()=>{
    const heading=await style('.ch-widgets [data-widget=newlog] h2');
    for (const selector of ['#reader-pick .card-header','#reader-books h3','.ch-plugin > h3']) {
      assert.deepEqual(await style(selector),heading,selector);
    }
    assert.deepEqual(await style('#reader-books a'),await style('.ch-widgets [data-widget=newlog] li a'));
    const section=selector=>panel.locator(selector).evaluate(el=>{
      const {marginTop,paddingLeft,borderLeft}=getComputedStyle(el);
      return {marginTop,paddingLeft,borderLeft};
    });
    assert.deepEqual(await section('[data-widget=reader_books]'),await section('[data-widget=newlog]'));
    await fit();
    assert(await panel.locator('.ch-plugin').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
    return heading.color;
  };
  await page.setViewportSize({width:1440,height:960});
  await page.goto(host+'?widgets=plugins');
  await page.waitForSelector('html[data-bs-theme=dark]');
  const dark=await pluginStyles();
  await screenshot(page,'widgets-plugins-dark');
  await page.locator('#mode-toggle').click();
  await page.locator('.dropdown-item[data-theme-mode=light]').click();
  await page.waitForSelector('html[data-bs-theme=light]');
  assert.notEqual(await pluginStyles(),dark);
  await screenshot(page,'widgets-plugins');
  await page.setViewportSize({width:320,height:740});
  await trigger.click();
  await pluginStyles();
  await screenshot(page,'widgets-plugins-mobile');
  await page.locator('#reader-notes input').fill('第一章');
  await page.locator('#reader-notes button').click();
  const frame=await page.locator('#reader-notes').evaluate(form=>{
    if (!form.moveBefore) return false;
    const embed=document.createElement('iframe');
    embed.hidden=true;
    form.append(embed);
    embed.contentDocument.body.textContent='第一章';
    return true;
  });
  await page.locator('.ch-widget-close').click();
  await trigger.click();
  if (frame) assert.equal(await page.locator('#reader-notes iframe').evaluate(el=>el.contentDocument.body.textContent),'第一章');
  assert.equal(await page.locator('#reader-notes input').inputValue(),'第一章');
  assert.equal(await page.locator('#reader-notes button').textContent(),'已收藏');
  assert.equal(await page.locator('#reader-books').count(),1);
  await page.close();

  const mobile=await open({width:390,height:844});
  await mobile.goto(host+'?widgets=all&record=202602');
  await mobile.locator('#ch-widget-trigger').click();
  await mobile.waitForSelector('#ch-widget-dialog[open] .ch-days a');
  assert.equal(await mobile.locator('#ch-widget-trigger').getAttribute('aria-expanded'),'true');
  await screenshot(mobile,'widgets-mobile');
  const closed=await mobile.evaluate(()=>{
    const trigger=document.getElementById('ch-widget-trigger');
    document.querySelector('.ch-widget-close').click();
    const state=[trigger.getAttribute('aria-expanded'),document.querySelector('.ch-widgets').parentNode.id];
    trigger.click();
    return state;
  });
  assert.deepEqual(closed,['false','panel-wrapper']);
  await mobile.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  assert.equal(await mobile.locator('#ch-widget-dialog[open] .ch-widgets').count(),1);
  await mobile.locator('.ch-widget-close').click();
  await mobile.waitForSelector('#ch-widget-dialog',{state:'hidden'});
  assert.equal(await mobile.locator('#ch-widget-trigger').getAttribute('aria-expanded'),'false');
  await mobile.locator('#search-trigger').click();
  assert.equal(await mobile.locator('#ch-widget-trigger').isVisible(),false);
  await mobile.locator('#search-cancel').click();
  await mobile.locator('#ch-widget-trigger').click();
  await mobile.locator('.ch-search input').fill('中文 搜索');
  await mobile.locator('.ch-search button').click();
  await mobile.waitForURL(url=>url.searchParams.get('keyword')==='中文 搜索');
  await mobile.close();
  console.log('EMLOG widgets, plugin styles and interactions, calendar, tablet, mobile and search passed.');
}
