import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes,createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {unzipSync} from 'fflate';

const {version}=JSON.parse(fs.readFileSync('package.json'));
const zip=fs.readFileSync('dist/chirpy-emlog.zip');
const files=unzipSync(zip);
for(const name of ['catalog','plugins','cache_admin','module','header']) {
  assert.deepEqual(Buffer.from(files['chirpy-emlog/'+name+'.php']),fs.readFileSync('dist/chirpy-emlog/'+name+'.php'));
}
const sha=createHash('sha256').update(zip).digest('hex');
const tmp=fs.mkdtempSync('.work/worker-'), id=path.basename(tmp);
const env={...process.env,CHIRPY_FIXTURE_KEY:randomBytes(32).toString('hex')};
const args=['tests/audit/cache-worker.php',id];
const worker=(mode,options={})=>execFileSync('php',[...args,mode],{encoding:'utf8',env,...options});
const processes=[];
const check=(label,value)=>{assert(value,label);processes.push(label);};
try {
  fs.mkdirSync(tmp+'/content/cache',{recursive:true});
  fs.mkdirSync(tmp+'/separate');
  fs.writeFileSync(tmp+'/test-site','');
  check('缺少站点密钥时不落盘',worker('nokey')==='nokey' && !fs.readdirSync(tmp+'/content/cache').length);
  check('目录配置隔离',worker('external')==='external' && !fs.readdirSync(tmp+'/content/cache').length &&
    fs.readdirSync(tmp+'/separate').length===1);
  const target=path.resolve(tmp,'link-target'),link=tmp+'/linked';
  fs.mkdirSync(target);
  fs.symlinkSync(target,link,process.platform==='win32'?'junction':'dir');
  try {
    check(process.platform==='win32'?'Windows 目录联接不写入目标':'目录符号链接不写入目标',
      worker('junction')==='junction' && fs.readdirSync(target).length===0);
  } finally { fs.unlinkSync(link); }
  check('不同数据表前缀不共享缓存',worker('first')==='first' && worker('tenant')==='tenant' && worker('again')==='first');
  check('更换密钥后旧记录不能命中',worker('rotate',{env:{...env,CHIRPY_FIXTURE_KEY:randomBytes(32).toString('hex')}})==='rotate');
  assert.equal(worker('expire'),'expire');
  await delay(2150);
  check('到达定时发布时刻后自动重建',worker('due')==='due');
  for(const mode of ['stop','blocked']) {
    assert.equal(worker('clear'),'1');
    const child=spawn('php',[...args,mode],{env,windowsHide:true});
    const done=once(child,'exit');
    try {
      for(let i=0;i<400 && !fs.existsSync(tmp+'/started');i++) await delay(20);
      assert(fs.existsSync(tmp+'/started'));
      if(mode==='stop') child.kill();
      else {assert.equal(worker('clear'),'1');fs.writeFileSync(tmp+'/resume','');}
      await done;
      fs.unlinkSync(tmp+'/started');
      check(mode==='stop'?'终止持锁的重建进程后可恢复':'清理过程中其他进程无法回填旧数据',worker('fresh')==='fresh' && worker('later')==='fresh');
    } finally { if(child.exitCode===null && !child.signalCode) child.kill(); }
  }
} finally {
  if(path.dirname(path.resolve(tmp))===path.resolve('.work') && /^worker-\w+$/.test(id)) fs.rmSync(tmp,{recursive:true,force:true});
}
const {checks,skipped}=JSON.parse(execFileSync('php',['tests/catalog.php','dist/chirpy-emlog','--report']));
execFileSync(process.execPath,['tests/audit/run.mjs','--cache-only'],{stdio:'inherit'});
const panel=JSON.parse(fs.readFileSync('.work/audit/cache-panel.json'));
const groups={'数据文件和失效':checks,'跨进程和异常恢复':processes,'后台、权限与插件':panel};
const total=checks.length+processes.length+panel.length;
const base='dist/chirpy-cache-'+version;
const model={version,sha,php:execFileSync('php',['-r','echo PHP_VERSION;'],{encoding:'utf8'}),total,groups,skipped};
fs.writeFileSync(base+'.json',JSON.stringify(model,null,2)+'\n');
const markup=fs.readFileSync('tests/audit/cache.html','utf8');
fs.writeFileSync(base+'.html',markup.replace('/*DATA*/',()=>JSON.stringify(model).replaceAll('<','\\u003c')));
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
try {
  const page=await browser.newPage({viewport:{width:320,height:800},colorScheme:'dark'});
  await page.goto(pathToFileURL(base+'.html').href);
  assert.equal(await page.locator('li:visible').count(),total);
  for(const [group,rows] of Object.entries(groups)) {
    await page.selectOption('select',group);
    assert.equal(await page.locator('li:visible').count(),rows.length);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
} finally { await browser.close(); }
console.log(total,'checks passed,',skipped.length,'skipped.',base+'.html');
