import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import {chromium} from 'playwright';
import {measure} from './low.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const previous=fs.readFileSync('.work/stable-1.14.0.zip');
assert.equal(sha(previous),'9215b44ea06e90cf32e9da3bfcd6d6ea2c5469c9b73d24b51143d9cd48afb978');
const current=fs.readFileSync('dist/chirpy-emlog.zip');
const version=JSON.parse(fs.readFileSync('package.json')).version;
const dir=fs.mkdtempSync(path.resolve('.work','bandwidth-'));
const report={version,sha:sha(current),baseline:sha(previous),network:[]};
function install(data,slot,ver) {
  const root=path.join(dir,slot);
  for (const [name,content] of Object.entries(unzipSync(data))) {
    const file=path.resolve(root,name);
    assert(file.startsWith(root+path.sep+'chirpy-emlog'+path.sep));
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,content);
  }
  assert(fs.readFileSync(root+'/chirpy-emlog/header.php','utf8').includes('Version: '+ver));
  return root+'/chirpy-emlog';
}
const old=install(previous,'old','1.14.0'),now=install(current,'now',version);
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
report.chromium=browser.version();
const cases=[];
for(const rate of [1,2,3]) for(const scene of ['home','post']) {
  cases.push({rate,scene,profile:{},modes:['previous','cdn','smart']});
}
// Vary one factor at a time around 3 Mbps / 100 ms / 4x / 32 MiB.
for(const [visitor,delayMs,cpu=4,memory=32] of [[1,100],[3,100],[5,100],[3,300],[3,600],[3,100,6],[3,100,4,64]]) {
  cases.push({rate:3,scene:'home',profile:{visitor,delayMs,cpu,memory},modes:['cdn','smart']});
}
cases.push({rate:1,scene:'home',profile:{},modes:['local','failure','minimal','hosted','origin','cpu']},
  {rate:1,scene:'post',profile:{},modes:['hosted']},
  {rate:2,scene:'diagram',profile:{},modes:['cdn','smart']});
try {
  for(let round=1;round<=3;round++) {
    for (const {rate,scene,profile,modes} of cases) {
      for (const mode of round%2?modes:[...modes].reverse()) {
        const prior=mode==='previous';
        const row=await measure(browser,prior?old:now,prior?'1.14.0':version,scene,rate,
          prior?'cdn':mode,profile);
        report.network.push({...row,mode,round});
        fs.writeFileSync('.work/bandwidth-progress.json',JSON.stringify(report));
      }
    }
  }
  assert.equal(report.network.length,123);
  fs.writeFileSync('dist/chirpy-bandwidth-'+version+'.json',JSON.stringify(report,null,2)+'\n');
} finally {
  await browser.close();
  if(path.dirname(dir)===path.resolve('.work') && /^bandwidth-\w+$/.test(path.basename(dir)))
    fs.rmSync(dir,{recursive:true,force:true});
}
