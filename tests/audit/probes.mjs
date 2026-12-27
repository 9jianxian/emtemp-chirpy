// Executed separately in each browser page. Collect observed values, not expected markup.
export function inspect() {
  const all=s=>Array.from(document.querySelectorAll(s));
  const text=n=>n?.innerText?.replace(/\s+/g,' ').trim() || '';
  const labels=s=>all(s).map(text);
  const first=s=>text(document.querySelector(s));
  const n=s=>all(s).length;
  const box=s=>{
    const r=document.querySelector(s)?.getBoundingClientRect();
    return r?[r.x,r.y,r.width,r.height].map(Math.round):null;
  };
  const content='main article > .content';
  // Keep fractional dimensions. Full-page layout can shift a region across
  // device pixels even when its local geometry and typography are identical.
  const metrics=(selector,scope=content)=>{
    const el=document.querySelector(scope+' '+selector);
    if (!el) return null;
    const {width,height,top,left}=el.getBoundingClientRect();
    const {fontFamily,fontSize,fontWeight,lineHeight,color,margin,padding,backgroundColor,borderRadius}=getComputedStyle(el);
    return {width,height,top,left,fontFamily,fontSize,fontWeight,lineHeight,color,margin,padding,backgroundColor,borderRadius};
  };
  const body=first(content);
  const links=all(content+' a[href^="#"]');
  const meta={
    title: document.title,lang:document.documentElement.lang,
    description:document.querySelector('meta[name=description]')?.content?.slice(0,110),
    canonical:n('link[rel=canonical]'),og:n('meta[property^="og:"]'),schema:n('script[type="application/ld+json"]'),
    feed:n('link[type*="rss"],link[type*="atom"]'),pwa:n('script[src*="app.min.js"]'),
    dark:getComputedStyle(document.body).backgroundColor
  };
  const page={
    meta,main:box('main'),height:document.documentElement.scrollHeight,
    end:{comments:box('#comments'),footer:box('footer'),wrapper:box('#tail-wrapper')},
    overflow:document.documentElement.scrollWidth-innerWidth,
    sidebar:labels('#sidebar .nav-link'), current:first('#sidebar .active'),contacts:all('.sidebar-bottom a').map(a=>a.getAttribute('aria-label')||a.title),
    crumbs:first('#breadcrumb'),heading:first('main h1'),footer:first('footer'),panel:first('#access-lastmod'),
    trending:labels('#panel-wrapper .post-tag'),
    cards:labels('#post-list h1'),descriptions:labels('#post-list .card-text'),
    pagination:labels('.pagination .page-link'),category:labels('.categories .card-header, .categories li'),
    entries:labels('#page-category li a,#page-tag li a,#archives li a,#tags a'),body:body.slice(0,105)
  };
  if(document.querySelector(content)) {
    const selectors={tip:'.prompt-tip',info:'.prompt-info',warning:'.prompt-warning',danger:'.prompt-danger',
      details:'details',keyboard:'p:has(kbd)',definitions:'dl',video:'video',audio:'audio',frame:'iframe',
      notes:'.footnotes',todo:'.task-list',filename:'div.language-sass'};
    page.components=Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,metrics(s)]));
    page.resources=performance.getEntriesByType('resource').reduce((stats,r)=>{
      if(new URL(r.name).origin===location.origin) {
        stats.requests++;
        stats.encodedBytes+=r.encodedBodySize;
      }
      return stats;
    },{requests:0,encodedBytes:0});
  }
  if(!document.querySelector('main article > header')) return page;
  const keys=all(content+' h2,'+content+' h3').map(h=>h.id);
  const task=document.querySelector('.task-list-item > i');
  const next=task?.nextSibling;
  const range=new Range();
  if(next?.nodeType===3) {
    range.selectNodeContents(next);
    range.setStart(next,next.data.length-next.data.trimStart().length);
  }
  return {...page,article:{
    header:box('main article > header'),byline:first('header .post-meta'),
    cover:box('main header .preview-img'),captionText:first('main header figcaption'),
    headerLayout:Object.fromEntries(['h1','.post-desc','.preview-img','figcaption','.post-meta','.post-meta > .d-flex']
      .map(selector=>[selector,metrics(selector,'main article > header')])),
    tocPanel:box('#toc-wrapper'),mobileToc:n('#toc-popup a.toc-link'),
    shareButtons:all('.share-icons [aria-label]').map(b=>b.getAttribute('aria-label')),
    tail:box('.post-tail-wrapper'),adjacent:box('.post-navigation'),
    headings:keys.length,anchors:n(content+' a.anchor'),toc:labels('#toc .toc-link'),
    skipped:n(content+' [data-toc-skip]'),duplicates:keys.filter((id,i)=>keys.indexOf(id)!==i),
    missingAnchors:links.filter(a=>!document.getElementById(decodeURIComponent(a.hash.slice(1)))).map(a=>a.hash),
    ordered:n(content+' > ol'),unordered:n(content+' > ul'),tasks:n('.task-list-item'),checked:n('.task-list-item .checked'),
    taskSpace:next?.nodeType===3?/^\s/.test(next.data):null,
    taskTextX:next?.nodeType===3?range.getBoundingClientRect().left:null,
    definitions:n(content+' dl dt'),quotes:n(content+' blockquote'),
    prompts:all(content+' blockquote[class*="prompt-"]').map(q=>q.className),
    tables:n(content+' .table-wrapper table'),rows:n(content+' .table-wrapper tbody tr'),
    alignment:all(content+' .table-wrapper th').map(th=>getComputedStyle(th).textAlign),
    footnotes:n('.footnotes li'),backlinks:n('.footnotes a[href^="#"]'),
    layout:{tasks:metrics('.task-list'),notes:metrics('.footnotes'),backlink:metrics('.footnotes a[href^="#"]'),
      sass:metrics('div.language-sass'),sassCode:metrics('div.language-sass .rouge-code pre')},
    filepaths:n('code.filepath'),codes:all(content+' .code-header').map(h=>({
      label:h.querySelector('[data-label-text]')?.dataset.labelText||text(h), lines:!!h.parentElement.querySelector('.lineno'),
      tokens:h.parentElement.querySelectorAll('code span').length, copy:!!h.querySelector('button')
    })),
    math:n('mjx-container'),mathErrors:n('mjx-merror'),mermaid:n('.mermaid svg'),videos:n(content+' iframe'),
    images:all(content+' img').map(img=>[img.getAttribute('width'),img.getAttribute('height'),img.parentElement.className,img.className,!!img.offsetWidth]),
    caption:n(content+' img + em,'+content+' .img-link + em'),zoom:n(content+' a.popup'),
    rawAttributes:(body.match(/\{:/g)||[]).length,rawIncludes:(body.match(/\{%\s*include/g)||[]).length,
    license:first('.license-wrapper'),share:n('.share-icons a'),copyLink:n('#copy-link'),comments:n('#commentform'),
    linkIds:keys,
    prevNext:labels('.post-navigation a'),related:labels('#related-posts h4'),tags:labels('.post-tags a')
  }};
}

export async function interact(page,id,mobile,engine) {
  const result={};
  const click=selector=>page.locator(selector).first().click({timeout:2000});
  const visible=selector=>page.waitForSelector(selector,{timeout:2000});
  const probe=async(name,action)=>{
    try { result[name]=await action() ?? true; }
    catch(e) { result[name]={failure:e.message.split('\n')[0]}; }
  };
  if(id==='home') {
    if(mobile) {
      await probe('menu',async()=>{
        await click('#sidebar-trigger'); await visible('body[sidebar-display]');
        await click('#mask'); await page.waitForSelector('body[sidebar-display]',{state:'detached'});
      });
      await probe('openSearch',async()=>{await click('#search-trigger');await visible('#search-input')});
    }
    for(const [name,term] of [['title','Text and Typography'],['body','山海晴岚'],['empty','noresults43589']]) {
      await probe(name,async()=>{
        await page.locator('#search-input').fill(term);
        await page.waitForTimeout(480);
        return {hits:await page.locator('#search-results article h2').allInnerTexts(),
          text:(await page.locator('#search-results').innerText()).trim().slice(0,74)};
      });
    }
    if(!mobile) await probe('toggle',async()=>{
      await click('#mode-toggle'); await click('.dropdown-item[data-theme-mode=dark]');
      await visible('html[data-bs-theme=dark]');
      const target=engine==='jekyll'?'/tags/':'/?chirpy=tags';
      await page.goto(new URL(target,page.url()).href);
      await visible('html[data-bs-theme=dark]');
    });
  }
  if(id==='categories') await probe('collapse',async()=>{
    await click('.category-trigger');
    await page.waitForSelector('main .collapse:not(.show)',{state:'attached'});
    await click('.category-trigger'); await visible('main .collapse.show');
  });
  if(id==='baseline') {
    if(mobile) await probe('tocDialog',async()=>{
      await click('#toc-solo-trigger'); await visible('#toc-popup[open] .toc-link');
      const count=await page.locator('#toc-popup .toc-link').count();
      await click('#toc-popup-close'); await page.waitForSelector('#toc-popup',{state:'hidden'});return count;
    });
    else await probe('tocJump',async()=>{
      await click('#toc .toc-link'); await page.waitForTimeout(500);
      return decodeURIComponent(new URL(page.url()).hash);
    });
    await probe('copy',async()=>{
      await click('.code-header button'); await visible('.code-header .fa-check');
      return (await page.evaluate(()=>navigator.clipboard.readText())).trim();
    });
    await probe('details',async()=>{await click('main summary');await visible('main details[open]')});
    await probe('copyLink',async()=>{
      await click('#copy-link');
      await page.waitForFunction(async()=>await navigator.clipboard.readText()===location.href);
    });
  }
  if(id==='typography') await probe('lightbox',async()=>{
    await click('header a.popup'); await visible('.glightbox-container .gslide-image img, #ch-gallery .ch-original.ch-loaded');
    await page.keyboard.press('Escape');
  });
  return result;
}
