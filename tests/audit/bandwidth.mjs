import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import {chromium} from 'playwright';
import {measure} from './low.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const previous=fs.readFileSync('.work/stable-1.13.0.zip');
assert.equal(sha(previous),'b5549e7b14a6102fe364efd2ff9121c5b51c89c52c3624fd869165ac11d6d401');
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
const old=install(previous,'old','1.13.0'),now=install(current,'now',version);
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
report.chromium=browser.version();
const cases=[];
for(const rate of [1,2,3]) for(const scene of ['home','post']) {
  cases.push({rate,scene,profile:{},modes:['previous','cdn','smart']});
}
for(const [visitor,delayMs] of [[1,100],[3,300],[5,600]]) {
  cases.push({rate:3,scene:'home',profile:{visitor,delayMs,cpu:6,memory:64},modes:['cdn','smart']});
}
cases.push({rate:1,scene:'home',profile:{},modes:['local','failure','minimal']},
  {rate:2,scene:'diagram',profile:{},modes:['cdn','smart']});
try {
  for(let round=1;round<=3;round++) {
    for (const {rate,scene,profile,modes} of cases) {
      for (const mode of round%2?modes:[...modes].reverse()) {
        const prior=mode==='previous';
        const row=await measure(browser,prior?old:now,prior?'1.13.0':version,scene,rate,
          prior?'cdn':mode,profile);
        report.network.push({...row,mode,round});
        fs.writeFileSync('.work/bandwidth-progress.json',JSON.stringify(report));
      }
    }
  }
  assert.equal(report.network.length,87);
  fs.writeFileSync('dist/chirpy-bandwidth-'+version+'.json',JSON.stringify(report,null,2)+'\n');
} finally {
  await browser.close();
  if(path.dirname(dir)===path.resolve('.work') && /^bandwidth-\w+$/.test(path.basename(dir)))
    fs.rmSync(dir,{recursive:true,force:true});
}
