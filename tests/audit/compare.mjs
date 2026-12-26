import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {inspect,interact} from './probes.mjs';
import {publish} from './report.mjs';

const views=[
  ['desktop',1440,960,'light'],['mobile',390,844,'light'],
  ['dark',1440,960,'dark'],['mobile-dark',390,844,'dark'],['tablet',820,1180,'light']
];
const filters=new Set(['home','baseline','typography']);
const regions={
  home:{cards:'#post-list'},
  baseline:{tasks:'.content .task-list',code:'.content .highlighter-rouge:has(.code-header)',table:'.content .table-wrapper'},
  typography:{prompts:'main .content blockquote:nth-of-type(2)',header:'main article > header',related:'#related-posts',
    todo:'main .content .task-list',filename:'main .content div.language-sass',notes:'main .content .footnotes'}
};
const engines=['jekyll','emlog'];
function routes(posts) {
  return [
    ['home','/','/'],['page2','/page2/','/?page=2'],
    ...posts.map(p=>[p.slug==='text-and-typography'?'typography':p.slug,'/posts/'+p.slug+'/','/?post='+p.id]),
    ['categories','/categories/','/?chirpy=categories'],['parent','/categories/blogging/','/?sort=1'],
    ['category','/categories/demo/','/?sort=2'],['tags','/tags/','/?chirpy=tags'],
    ['tag','/tags/typography/','/?tag=typography'],['archives','/archives/','/?chirpy=archives'],
    ['about','/about/','/?chirpy=about'],['missing','/404.html','/?post=99999']
  ];
}

// Both sites receive identical geometric fixtures for the demo CDN. No third-party embeds.
function sample(file) {
  const [w,h]=file.includes('devices-mockup')?[1200,630]:file.includes('devtools')?[1212,668]:[972,589];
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
  page.on('response',r=>{if(r.status()>=400 && !r.request().isNavigationRequest()) errors.add(r.status()+' '+new URL(r.url()).pathname)});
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
  await page.waitForTimeout(320);
  const values=await page.evaluate(inspect);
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
  if(mode==='desktop'||mode==='mobile') {
    if(['baseline','typography'].includes(id)) {
      // A hidden dark-mode alternative may never be requested by native lazy loading.
      const visible=page.locator('main img:visible');
      for(const img of await visible.all()) {
        await img.scrollIntoViewIfNeeded();
        await img.evaluate(el=>new Promise(resolve=>{
          if(el.complete) return resolve();
          el.addEventListener('load',resolve,{once:true});
          setTimeout(resolve,1500);
        }));
      }
      await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      await page.waitForTimeout(350);
      values.missingImages=await visible.evaluateAll(list=>list.filter(img=>!img.naturalWidth).length);
      await snap('full');
    }
    for(const [part,selector] of Object.entries(regions[id]||{})) {
      const el=page.locator(selector).first();
      if(await el.isVisible()) await snap(part,el);
    }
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
  let pixels=0;
  for(let i=0;i<left.data.length;i+=4) {
    const changed=left.data.readUInt32LE(i)!==right.data.readUInt32LE(i);
    if(changed) pixels++;
    mask.data.writeUInt32LE(changed?0xdc4b2dff:0xf1f4f7ff,i);
  }
  const diff=a.replace('-jekyll.png','-diff.png');
  fs.writeFileSync(dir+'/'+diff,PNG.sync.write(mask));
  return {size,pixels,percent:+(pixels*100/(width*height)).toFixed(4),diff};
}
export async function compare({urls,site,core,version,result}) {
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const report={version,upstream:site.lock,core,browser:browser.version(),views,
    inputs:site.posts.map(({slug,hash})=>({slug,hash})),records:[]};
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
      console.log(mode,id,row.shots.viewport.percent+'%',row.jekyll.errors,row.emlog.errors);
      report.records.push(row);
      fs.writeFileSync(result+'/results.json',JSON.stringify(report,null,2));
    }
    publish(report,result);
    console.log('Report:',result);
  } finally {await browser.close();}
}
