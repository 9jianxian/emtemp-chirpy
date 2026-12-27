import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {inspect,interact} from './probes.mjs';
import {publish} from './report.mjs';
import {createHash} from 'node:crypto';

const views=[
  ['desktop',1440,960,'light'],['mobile',390,844,'light'],
  ['dark',1440,960,'dark'],['mobile-dark',390,844,'dark'],['tablet',820,1180,'light'],
  ['compact',320,640,'light'],['landscape',844,390,'dark'],['wide',1920,1080,'light']
];
const filters=new Set(['home','page2','baseline','typography','guide','categories','tags','archives',
  'parent','category','tag','about','missing','gallery']);
const regions={
  gallery:{readingArea:'main',lake:'img[alt="湖面"]',ridge:'img[alt="山路"]',pines:'img[alt="长图"]',
    photoCaption:'main .content .img-link + em',returnHeading:'main .content h2:last-of-type'},
  parent:{entries:'#page-category ul'},category:{entries:'#page-category ul'},tag:{entries:'#page-tag ul'},
  about:{intro:'main .content'},missing:{notice:'main .content'},
  page2:{cards:'#post-list',pager:'main nav[aria-label="Page Navigation"]'},
  guide:{readingArea:'main',tip:'.prompt-tip',info:'.prompt-info',warning:'.prompt-warning',danger:'.prompt-danger',
    quote:'main .content > blockquote:nth-of-type(5)',details:'main details',keyboard:'main p:has(kbd)',
    definitions:'main dl',video:'main video',audio:'main audio',frame:'main iframe'},
  home:{cards:'#post-list',pinned:'#post-list article:first-child',second:'#post-list article:nth-child(2)',
    bar:'#topbar',profile:'#sidebar .profile-wrapper',panel:'#panel-wrapper .access'},
  categories:{list:'main .content'},tags:{list:'#tags'},archives:{list:'#archives'},
  baseline:{tasks:'.content .task-list',code:'.content .highlighter-rouge:has(.code-header)',table:'.content .table-wrapper',
    tail:'.post-tail-wrapper',postTags:'.post-tags',license:'.license-wrapper',sharing:'.share-wrapper',adjacent:'.post-navigation',toc:'#toc-wrapper'},
  typography:{prompts:'main .content blockquote:nth-of-type(2)',header:'main article > header',related:'#related-posts',
    headline:'main header h1',summary:'main header .post-desc',author:'main header .post-meta > .d-flex',
    todo:'main .content .task-list',filename:'main .content div.language-sass',notes:'main .content .footnotes',
    cover:'main article > header .preview-img',caption:'main article > header figcaption',toc:'#toc-wrapper'}
};
const engines=['jekyll','emlog'];
// Record actual glyph providers, including platform fallback, separately from font-family.
async function glyphs(page) {
  const session=await page.context().newCDPSession(page);
  try {
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const {root}=await session.send('DOM.getDocument',{depth:0});
    const fonts={};
    for(const selector of ['main header h1','main header .post-desc','main header figcaption','main header .post-meta > .d-flex']) {
      const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector});
      if (nodeId) {
        const result=await session.send('CSS.getPlatformFontsForNode',{nodeId});
        fonts[selector]=result.fonts.sort((a,b)=>a.familyName.localeCompare(b.familyName));
      }
    }
    return fonts;
  } finally {await session.detach();}
}
function routes(posts) {
  return [
    ['home','/','/'],['page2','/page2/','/?page=2'],
    ...posts.map(p=>[p.slug==='text-and-typography'?'typography':p.slug,'/posts/'+p.slug+'/','/?post='+p.id]),
    ['categories','/categories/','/?chirpy=categories'],['parent','/categories/blogging/','/?sort=1'],
    ['category','/categories/demo/','/?sort=2'],['tags','/tags/','/?chirpy=tags'],
    ['tag','/tags/typography/','/?tag=typography'],['archives','/archives/','/?chirpy=archives'],
    ['about','/about/','/?chirpy=about'],['missing','/404.html','/?post=99999'],
    ['guide','/guide/','/?post=800'],['gallery','/gallery/','/?post=801']
  ];
}

// Both sites receive identical geometric fixtures for the demo CDN. No third-party embeds.
function sample(file) {
  const [w,h]=file.includes('ridge.jpg')?[360,560]:file.includes('pines.jpg')?[480,1440]:
    file.includes('devices-mockup')?[1200,630]:file.includes('devtools')?[1212,668]:[972,589];
  const bg=file.includes('dark')?'#253547':'#d8e7f2';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 1200 630">'+
    '<rect width="1200" height="630" fill="'+bg+'"/><path fill="#7da3c0" d="M0 515L290 225 620 490 980 162 1200 352V630H0Z"/>'+
    '<circle fill="#eab962" cx="690" cy="172" r="63"/><path fill="#396079" d="M0 386L360 552 622 339 940 522 1200 344V630H0Z"/></svg>';
}
async function load(browser,url,view,id,name,result) {
  const [mode,width,height,colorScheme]=view;
  const page=await browser.newPage({viewport:{width,height},colorScheme,locale:'zh-CN',timezoneId:'Asia/Shanghai',
    permissions:['clipboard-read','clipboard-write']});
  const origin=new URL(url).origin;
  const errors=new Set(),ignored=new Set(),mirrored=new Set();
  page.setDefaultTimeout(3200);
  page.on('pageerror',error=>errors.add(error.message.slice(0,180)));
  page.on('console',message=>{
    if (message.type()!=='error') return;
    const detail=message.text();
    // HTTP responses are recorded separately, including the intentional 404 page.
    if (!detail.startsWith('Failed to load resource:')) errors.add(detail.slice(0,180));
  });
  page.on('response',r=>{if(r.status()>=400 && !r.request().isNavigationRequest()) errors.add(r.status()+' '+new URL(r.url()).pathname)});
  page.on('requestfailed',request=>{
    const failed=new URL(request.url());
    if(failed.origin===origin && request.failure()?.errorText!=='net::ERR_ABORTED')
      errors.add(request.failure()?.errorText+' '+failed.pathname);
  });
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin===origin && req.resourceType()==='image' && !u.pathname.includes('/assets/')){
      return route.fulfill({contentType:'image/svg+xml',body:sample(u.pathname)});
    }
    if(u.origin===origin) return route.continue();
    const font=u.pathname.split('/chtml/')[1];
    if(u.hostname==='cdn.jsdelivr.net' && u.pathname.includes('@mathjax/mathjax-newcm-font') &&
      font && /^[\w./-]+$/.test(font) && !font.includes('..')) {
      const file='node_modules/@mathjax/mathjax-newcm-font/chtml/'+font;
      if(fs.existsSync(file)) {
        mirrored.add(u.hostname+u.pathname);
        return route.fulfill({path:file,headers:{'Access-Control-Allow-Origin':'*'}});
      }
    }
    ignored.add(u.hostname+u.pathname);
    if(req.resourceType()==='document') return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline</title>'});
    return route.abort();
  });
  const response=await page.goto(url,{waitUntil:'load',timeout:20000});
  assert.equal(response.status(),id==='missing' && name==='emlog'?404:200,url);
  await page.waitForSelector('main');
  if(id==='typography') {
    await page.waitForFunction(()=>document.querySelector('mjx-container')&&document.querySelector('.mermaid svg'),
      null,{timeout:5000}).catch(()=>errors.add('Math or Mermaid missing'));
  }
  await page.evaluate(()=>document.fonts.ready);
  // Avoid measuring a transient TOC fade or a pending header image.
  await page.evaluate(async()=>{
    await Promise.all([...document.querySelectorAll('main header img,#post-list article:first-child img')]
      .map(img=>img.decode().catch(()=>{})));
    await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1 &&
      a.effect.getComputedTiming().endTime<=1200).map(a=>a.finished.catch(()=>{})));
  });
  await page.waitForTimeout(320);
  const values=await page.evaluate(inspect);
  if(values.article) values.glyphs=await glyphs(page);
  values.worker=await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration()));
  const prefix=mode+'-'+id;
  const shots={};
  const snap=async(key,locator)=>{
    const file=prefix+(key==='viewport'?'':'-'+key)+'-'+name+'.png';
    const options={path:result+'/'+file,animations:'disabled'};
    if(locator) await locator.screenshot(options);
    else await page.screenshot({...options,fullPage:key==='full'});
    shots[key]=file;
  };
  await snap('viewport');
  // Separate moving elements from differences between the two engines.
  const first = PNG.sync.read(fs.readFileSync(result+'/'+shots.viewport));
  await page.waitForTimeout(160);
  const repeat = PNG.sync.read(await page.screenshot({animations:'disabled'}));
  assert.equal(first.data.length,repeat.data.length);
  values.repeatPixels=0;
  for (let i=0;i<first.data.length;i+=4)
    if (first.data.readUInt32LE(i)!==repeat.data.readUInt32LE(i)) values.repeatPixels++;
  if(mode==='desktop'||mode==='mobile') {
    if(['baseline','typography','guide','gallery'].includes(id)) {
      // An unloaded image without intrinsic dimensions has a zero-sized box.
      // Include it in the scroll pass, excluding only actual hidden alternatives.
      values.imagePass=await page.evaluate(async()=>{
        const list=[...document.querySelectorAll('main img')].filter(el=>
          el.getClientRects().length && getComputedStyle(el).visibility!=='hidden');
        const pending=list.filter(el=>!el.naturalWidth).length;
        for(const img of list) {
          img.scrollIntoView({block:'center',behavior:'instant'});
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          await Promise.race([img.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,2500))]);
        }
        return {count:list.length,pending,failed:list.filter(el=>!el.naturalWidth || !el.offsetWidth).length};
      });
      await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      await page.waitForTimeout(350);
      values.missingImages=values.imagePass.failed;
      values.settledHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
      values.growth=values.settledHeight-values.height;
      if (id==='gallery') {
        assert.equal(values.imagePass.count,3,name+' gallery images');
        assert.equal(values.imagePass.failed,0);
        assert.equal(values.growth,0,name+' gallery height');
      }
      await snap('full');
    }
    for(const [part,selector] of Object.entries(regions[id]||{})) {
      if(mode==='mobile' && ['profile','panel'].includes(part)) continue;
      const el=page.locator(selector).first();
      if (id==='guide'||id==='gallery') assert(await el.isVisible(),name+' '+id+': '+part);
      if(await el.isVisible()) await snap(part,el);
    }
    if (id==='guide') {
      await page.locator('main details summary').click();
      await snap('expanded',page.locator('main details[open]'));
    }
  }
  if (mode==='desktop'||mode==='mobile') {
    await snap('footer',page.locator('footer').first());
  }
  if (mode==='mobile' && ['baseline','typography'].includes(id)) {
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await page.waitForTimeout(350);
    await page.locator('#toc-solo-trigger').click();
    await page.locator('#toc-popup[open] a').first().waitFor();
    await page.evaluate(()=>Promise.all(document.querySelector('#toc-popup').getAnimations()
      .filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))));
    values.article.popupActive=await page.locator('#toc-popup .is-active-link').allTextContents();
    await snap('popup',page.locator('#toc-popup'));
    await page.keyboard.press('Escape');
    await page.locator('#toc-popup').waitFor({state:'hidden'});
  }
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  return {page,shots,values,errors,ignored,mirrored};
}
function difference(dir,a,b) {
  const [left,right]=[a,b].map(file=>PNG.sync.read(fs.readFileSync(dir+'/'+file)));
  const {width,height}=left;
  const size=[width+'×'+height,right.width+'×'+right.height];
  if(width!==right.width||height!==right.height) return {size};
  const mask=new PNG({width,height});
  let pixels=0,colorToGray=0,grayToColor=0,oneLevel=0;
  for(let i=0;i<left.data.length;i+=4) {
    const changed=left.data.readUInt32LE(i)!==right.data.readUInt32LE(i);
    if(changed) {
      pixels++;
      const a=left.data,b=right.data;
      const l=a[i]===a[i+1]&&a[i]===a[i+2],r=b[i]===b[i+1]&&b[i]===b[i+2];
      if (!l && r) colorToGray++;
      if (l && !r) grayToColor++;
      if (Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),
        Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]))===1) oneLevel++;
    }
    mask.data.writeUInt32BE(changed?0xdc4b2dff:0xf1f4f7ff,i);
  }
  const diff=a.replace('-jekyll.png','-diff.png');
  fs.writeFileSync(dir+'/'+diff,PNG.sync.write(mask));
  return {size,pixels,percent:+(pixels*100/(width*height)).toFixed(4),diff,colorToGray,grayToColor,oneLevel};
}
export async function compare({urls,site,core,version,result}) {
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const sha256=createHash('sha256').update(fs.readFileSync('dist/chirpy-emlog.zip')).digest('hex');
  const report={version,sha256,upstream:site.lock,core,browser:browser.version(),views,
    inputs:[...site.posts,...site.guides].map(({slug,hash})=>({slug,hash})),records:[]};
  try {
    for(const view of views) for(const [id,...paths] of routes(site.posts)) {
      const mode=view[0];
      if(!['desktop','mobile'].includes(mode)&&!filters.has(id)) continue;
      const pair=await Promise.all(engines.map((name,i)=>load(browser,urls[name]+paths[i],view,id,name,result)));
      const row={id,mode,paths,shots:{}};
      for(const [i,name] of engines.entries()) {
        const {page,values,errors,ignored,mirrored}=pair[i];
        if(['desktop','mobile'].includes(mode) && (filters.has(id)||id==='categories')) {
          await page.bringToFront();
          values.interactions=await interact(page,id,mode==='mobile',name);
        }
        row[name]={...values,errors:[...errors],blocked:[...ignored],mirrored:[...mirrored]};
        await page.close();
      }
      for(const key of new Set(pair.flatMap(p=>Object.keys(p.shots)))) {
        const [a,b]=pair.map(p=>p.shots[key]);
        row.shots[key]={a,b,...(a&&b?difference(result,a,b):{})};
      }
      row.review=review(row);
      console.log(mode,id,row.shots.viewport.percent+'%',row.jekyll.errors,row.emlog.errors);
      report.records.push(row);
      fs.writeFileSync(result+'/results.json',JSON.stringify(report,null,2));
    }
    publish(report,result);
    console.log('Report:',result);
  } finally {await browser.close();}
}

// These observations may coexist. No differences are removed from the mask.
function review({jekyll:a,emlog:b,shots}) {
  const differs=(x,y)=>JSON.stringify(x)!==JSON.stringify(y);
  const notes=[];
  if (a.end.comments || b.end.comments) {
    notes.push('文末 · 主栏高度 '+a.main[3]+' / '+b.main[3]+' px，评论区 '+(a.end.comments?.[3]||0)+' / '+
      (b.end.comments?.[3]||0)+' px，页脚起点 '+a.end.footer?.[1]+' / '+b.end.footer?.[1]+' px');
  }
  if(a.imagePass && b.imagePass) notes.push('滚动加载前后整页高度变化 · 原版 '+a.growth+' px，移植版 '+b.growth+' px。高度差不能直接换算为 CLS。');
  if(a.components && b.components) {
    for (const [name,first] of Object.entries(a.components)) {
      const second=b.components[name];
      if (!first || !second) continue;
      const changes=Object.keys(first).filter(k=>k!=='top' && first[k]!==second[k]);
      if (changes.length) notes.push('组件属性 · '+name+' 需检查 '+changes.join('、'));
      else if (first.top!==second.top) notes.push('纵向位置 · '+name+' 的尺寸和样式相同，起点相差 '+Math.abs(first.top-second.top).toFixed(2)+' px');
      else if (shots[name]?.pixels) notes.push('像素待核 · '+name+' 的位置、尺寸和采样样式相同，检查文字、图标及栅格化');
    }
  }
  if (a.repeatPixels||b.repeatPixels)
    notes.push('渲染时序 · 同页再次截图有变化，原版 '+a.repeatPixels+' 像素，移植版 '+b.repeatPixels+' 像素');
  if (differs(a.contacts,b.contacts)||a.footer!==b.footer||a.article?.comments!==b.article?.comments)
    notes.push('配置与平台 · 核对社交入口、页脚和评论开关');
  if (differs(a.descriptions,b.descriptions)||a.body!==b.body||differs(a.article?.related,b.article?.related))
    notes.push('内容 · 两站可见文字、摘要或推荐条目有差别');
  if (a.article && b.article) {
    if (differs(a.glyphs,b.glyphs)) notes.push('字体 · 实际字形来源或数量不同，请先核对文案与字体回退');
    else if (shots.header?.pixels) notes.push('字体 · 页头实际字形来源和数量相同，彩色到灰度的差异占 '+(100*shots.header.colorToGray/shots.header.pixels).toFixed(2)+'%');
    if (a.article.skipped!==b.article.skipped)
      notes.push('目录 · 标题跳过标记数量不同，请核对原文语法与收录标题');
    if (shots.header?.pixels && !differs(a.article.headerLayout,b.article.headerLayout))
      notes.push('文章头部 · 标题、封面、图注和元信息的采样尺寸与字体属性一致，需核对文字内容和栅格化差异');
  }
  const regions=Object.entries(shots).filter(([,s])=>!s.size||s.size[0]!==s.size[1]).map(([k])=>k);
  if (regions.length) notes.push('布局待核 · 尺寸不同或缺少一侧的区域包括 '+regions.join('、'));
  if (shots.viewport.pixels) notes.push('样式待核 · 结合局部对照确认字体、位置与间距，首屏像素差异含以上因素');
  return notes;
}
