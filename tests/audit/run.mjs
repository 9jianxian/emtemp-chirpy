import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {once} from 'node:events';
import {execFileSync,spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {unzipSync} from 'fflate';
import assert from 'node:assert/strict';
import {compare} from './compare.mjs';
import {verifyTags} from './tags.mjs';
import {verifyWidgets} from './widgets.mjs';
import {verifyComments} from './comments.mjs';
import {verifyBrowsing} from './browsing.mjs';
import {scaleTest,instrument} from './scale.mjs';
import {createHash} from 'node:crypto';

const core = 'e64b8f67c31f098ab05b87ae509417680fafa794';
const base = path.resolve('.work/audit');
const tmp = fs.mkdtempSync(base+'/session-');
const source = path.resolve('tests/audit');
const app = tmp+'/emlog';
const data = tmp+'/data';
const site = JSON.parse(fs.readFileSync(base+'/site.json','utf8'));
const reference = path.join(base,site.source,'_site');
assert.deepEqual(site.lock,JSON.parse(fs.readFileSync('upstream.lock.json','utf8')));
const result = base+'/report';
const cache = path.resolve('.work/audit-emlog');
const cmd = (bin,args,opts={})=>execFileSync(bin,args,{windowsHide:true,maxBuffer:64*1024*1024,...opts});
if (!fs.existsSync(cache)) cmd('git',['init','--bare','-q',cache]);
const git = (args,options)=>cmd('git',['-C',cache,...args],options);
if (git(['cat-file','--batch-check=%(objecttype)'],{input:core+'\n'}).toString().trim()!=='commit') {
  git(['fetch','-q','--no-tags','--depth=1','https://github.com/emlog/emlog.git',core],{stdio:'inherit'});
}
function extract(zip,dir) {
  for (const [file,bytes] of Object.entries(unzipSync(zip))) {
    if (file.endsWith('/')) continue;
    const output=path.resolve(dir,file);
    assert(output.startsWith(path.resolve(dir)+path.sep));
    fs.mkdirSync(path.dirname(output),{recursive:true});
    fs.writeFileSync(output,bytes);
  }
}
extract(git(['-c','core.autocrlf=false','archive','--format=zip',core]),app);
extract(fs.readFileSync('dist/chirpy-emlog.zip'),app+'/content/templates');
const theme = app+'/content/templates/chirpy-emlog';
assert.deepEqual(JSON.parse(fs.readFileSync(theme+'/upstream.json','utf8')),site.lock);
const version=fs.readFileSync(theme+'/header.php','utf8').match(/^Version: ([\d.]+)/m)[1];
assert.equal(version,JSON.parse(fs.readFileSync('package.json','utf8')).version);
const host = '127.0.0.1';
async function port() {
  const listener=net.createServer().listen(0,host);
  await once(listener,'listening');
  const n=listener.address().port;
  listener.close();
  return n;
}
const children=[];
function start(bin,args,cwd,env,label) {
  const fd=fs.openSync(tmp+'/'+label+'.log','w');
  const child=spawn(bin,args,{cwd,env,stdio:['ignore',fd,fd],windowsHide:true});
  fs.closeSync(fd);
  children.push(child);
  return child;
}
async function waitFor(child,number) {
  for(let attempt=0;attempt<200;attempt++) {
    if(child.exitCode!==null) throw Error('Process exited early, see '+tmp);
    const ready=await new Promise(resolve=>{
      const socket=net.connect(number,host);
      socket.once('connect',()=>{socket.destroy();resolve(true)});
      socket.once('error',()=>resolve(false));
    });
    if(ready) return;
    await delay(125);
  }
  throw Error('Server did not start, see '+tmp);
}
const key=()=>randomBytes(26).toString('hex');
const dbPort=await port();
const env={...process.env,AUDIT_PORT:String(dbPort),AUDIT_KEY:key(),AUDIT_READ:key()};
const widgetsOnly=process.argv.includes('--widgets-only');
const commentsOnly=process.argv.includes('--comments-only');
const settingsOnly=process.argv.includes('--settings-only');
const pwaOnly=process.argv.includes('--pwa-only');
const cacheOnly=settingsOnly || pwaOnly || process.argv.includes('--cache-only');
const browsingOnly=cacheOnly||process.argv.includes('--browsing-only');
const low=process.argv.includes('--low');
const scale=low || process.argv.includes('--scale');
const baseline=scale && process.argv.includes('--baseline');
const stress=scale && process.argv.includes('--stress');
if (baseline) {
  // Only execute the locally verified historical installer in the isolated app.
  const zip=fs.readFileSync(low?'.work/stable-1.12.0.zip':'.work/stable-1.11.0.zip');
  assert.equal(createHash('sha256').update(zip).digest('hex'),low?
    'c2bb313f58e163d033987981fb291042b5bc2b8900e8169c008fb8503770ea1d':
    '99ab49ff3405cf9aa249cada5a85252dbe76b69c36aacd187a09f00326e43fae');
  extract(git(['-c','core.autocrlf=false','archive','--format=zip',core]),tmp+'/previous');
  extract(zip,tmp+'/previous/content/templates');
}
const editKey=browsingOnly?key():'';
if (pwaOnly) {
  const plugin=app+'/content/plugins/theme_probe';
  fs.mkdirSync(plugin);
  fs.copyFileSync(source+'/probe.php',plugin+'/theme_probe.php');
}
if (widgetsOnly) {
  const plugin=app+'/content/plugins/reader';
  fs.mkdirSync(plugin);
  fs.copyFileSync(path.join(source,'../sidebar_plugin.php'),plugin+'/reader.php');
}
const seed = (action,url)=>cmd('php',[source+'/seed.php',action],{
  cwd:app,env,stdio:['pipe','inherit','inherit'],input:JSON.stringify({...site,url,widgetsOnly,commentsOnly,browsingOnly,cacheOnly,settingsOnly,pwaOnly,scale})
});
const init=tmp+'/init.sql';
const server=process.env.CHIRPY_MYSQLD||'mysqld';
const args=['--no-defaults','--datadir='+data,'--console'];
let db;
try {
  console.log('Local database in',tmp);
  cmd(server,[...args,'--initialize-insecure'],{cwd:tmp});
  fs.writeFileSync(init,[
    "ALTER USER 'root'@'localhost' IDENTIFIED BY '"+env.AUDIT_KEY+"';",
    'CREATE DATABASE chirpy_test CHARACTER SET utf8mb4;',
    "CREATE USER 'audit_boot'@'127.0.0.1' IDENTIFIED BY '"+env.AUDIT_KEY+"';",
    "GRANT SHUTDOWN ON *.* TO 'audit_boot'@'127.0.0.1';",
    "GRANT SELECT,INSERT,CREATE ON chirpy_test.* TO 'audit_boot'@'127.0.0.1';",
    ...(scale||browsingOnly ? ["GRANT UPDATE ON chirpy_test.* TO 'audit_boot'@'127.0.0.1';"] : []),
    "CREATE USER 'chirpy_read'@'127.0.0.1' IDENTIFIED BY '"+env.AUDIT_READ+"';",
    "GRANT SELECT,UPDATE ON chirpy_test.* TO 'chirpy_read'@'127.0.0.1';",
    // Native tpl_options REPLACE requires DELETE in the disposable settings test.
    ...(cacheOnly?["GRANT DELETE ON chirpy_test.* TO 'chirpy_read'@'127.0.0.1';"]:[]),
    ...(commentsOnly||browsingOnly ? ["GRANT INSERT ON chirpy_test.* TO 'chirpy_read'@'127.0.0.1';"] : [])
  ].join('\n')+'\n',{mode:0o600});
  db=start(server,[...args,'--port='+dbPort,'--bind-address='+host,'--skip-name-resolve','--mysqlx=OFF',
    '--init-file='+init,'--socket='+tmp+'/mysql.sock'],tmp,process.env,'mysql');
  await waitFor(db,dbPort);
  const tagsOnly=process.argv.includes('--tags-only');
  const ports=tagsOnly||widgetsOnly||commentsOnly||browsingOnly||scale?{emlog:await port()}:{jekyll:await port(),emlog:await port()};
  if (baseline) ports.previous=await port();
  const urls=Object.fromEntries(Object.entries(ports).map(([key,n])=>[key,'http://'+host+':'+n]));
  seed('seed',urls.emlog);
  if (baseline) fs.copyFileSync(app+'/config.php',tmp+'/previous/config.php');
  fs.unlinkSync(init);
  let temporarySite;
  for (const [name,n] of Object.entries(ports)) {
    const original=name==='jekyll';
    const cwd=original?reference:tmp+'/'+name;
    if (scale) instrument(cwd);
    const launch=()=>start('php',[...(scale?['-d',low?'memory_limit=32M':'memory_limit=512M']:[]),'-S',host+':'+n,...(original?[]:[source+'/router.php'])],cwd,
      original?process.env:{...process.env,AUDIT_PORT:env.AUDIT_PORT,AUDIT_READ:env.AUDIT_READ,
        AUDIT_SCALE:scale?'1':'0',AUDIT_PWA:pwaOnly?'1':'0',
        AUDIT_CACHE:cacheOnly?'1':'0',AUDIT_SETTINGS:settingsOnly?'1':'0',AUDIT_CDN:settingsOnly?'1':'0',
        AUDIT_COMMENTS:commentsOnly?'1':'0',AUDIT_EDIT_KEY:editKey},name);
    let php=launch();
    await waitFor(php,n);
    if (pwaOnly && name==='emlog') temporarySite=async online=>{
      // Browser offline emulation may leave service worker networking enabled.
      if (online) {
        php=launch();
        await waitFor(php,n);
      } else {
        const stopped=once(php,'exit');
        php.kill();
        await stopped;
      }
    };
    console.log(name,urls[name]);
  }
  fs.mkdirSync(result,{recursive:true});
  if (low) {
    const {lowTest}=await import('./low.mjs');
    await lowTest({urls,version,tmp,seed,core});
  } else if (scale) {
    const workers=[urls.emlog];
    if (stress) for (let i=1;i<32;i++) {
      const n=await port();
      const child=start('php',['-d','memory_limit=512M','-S',host+':'+n,source+'/router.php'],app,
        {...process.env,AUDIT_SCALE:'1',AUDIT_WORKER:String(i),AUDIT_PORT:env.AUDIT_PORT,AUDIT_READ:env.AUDIT_READ},'worker-'+i);
      await waitFor(child,n);
      workers.push('http://'+host+':'+n);
    }
    await scaleTest({urls,version,tmp,seed,core,stress,workers});
  } else if (pwaOnly) {
    const {verifyPwa,verifyPwaEngines}=await import('./pwa.mjs');
    if (process.argv.includes('--pwa-engines')) await verifyPwaEngines(urls.emlog,seed,version,temporarySite);
    else await verifyPwa(urls.emlog,editKey,seed,app,version);
  } else if (settingsOnly) {
    const {verifySettings}=await import('./settings.mjs');
    await verifySettings(urls.emlog,editKey,seed,app,version);
  } else if (cacheOnly) {
    const {verifyPanel}=await import('./panel.mjs');
    await verifyPanel(urls.emlog,editKey,seed,app);
  } else if (browsingOnly) {
    await verifyBrowsing(urls.emlog,editKey,seed);
  } else if (commentsOnly) {
    await verifyComments(urls.emlog);
    seed('check-reply');
  } else if (widgetsOnly) {
    await verifyWidgets(urls.emlog,()=>seed('enable-widgets'));
  } else {
    if (!tagsOnly) await compare({urls,site,core,version,result});
    seed('tags');
    await verifyTags(urls.emlog);
  }
} finally {
  if (fs.existsSync(init)) fs.unlinkSync(init);
  if(db && db.exitCode===null) {
    try {
      seed('stop');
      await Promise.race([once(db,'exit'),delay(6500,null,{ref:false})]);
    } catch {console.warn('Stopping temporary server by PID');}
  }
  for(const child of children) if(child.exitCode===null) child.kill();
  // Only the newly created private datadir. Keep HTTP logs for diagnosis.
  if (db?.exitCode===0 && path.dirname(path.resolve(tmp))===base) fs.rmSync(data,{recursive:true,force:true});
}
