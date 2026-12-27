import fs from 'node:fs';
import path from 'node:path';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';

function changes(a,b) {
  if (a.width!==b.width || a.height!==b.height) return a.width+'×'+a.height+' → '+b.width+'×'+b.height;
  let n=0;
  for (let i=0;i<a.data.length;i+=4) if(a.data.readUInt32LE(i)!==b.data.readUInt32LE(i)) n++;
  return n;
}
export function compareBuilds(folder,bytes) {
  const base=path.join(folder,'stable');
  const names=dir=>fs.readdirSync(path.join(dir,'screenshots')).filter(f=>f.endsWith('-reference.png')).sort();
  const files=names(base);
  assert(files.length && bytes>0);
  assert.deepEqual(files,names(folder),'Component coverage differs from the stable build');
  const rows=files.map(file=>{
    assert.match(file,/^[a-zA-Z0-9_-]+-reference\.png$/);
    const name=file.slice(0,-14);
    const get=(dir,kind)=>PNG.sync.read(fs.readFileSync(path.join(dir,'screenshots',name+'-'+kind+'.png')));
    const a=get(base,'reference'), b=get(folder,'reference'), c=get(base,'emlog'), d=get(folder,'emlog');
    const ref=changes(a,b),theme=changes(c,d),before=changes(a,c),after=changes(b,d);
    const check=ref===0 && theme===0?'无变化':ref===0?'仅移植图变化':theme===0?'仅参考图变化':
      (after===0 && before===0?'两侧同步变化':'两侧变化，需复核');
    return {name,ref,theme,before,after,check};
  });
  const perf=dir=>JSON.parse(fs.readFileSync(path.join(dir,'performance.json'))).pages;
  const a=perf(base),b=perf(folder);
  assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());
  const pages=Object.keys(a).map(page=>({page,stable:a[page],candidate:b[page]}));
  const stats={total:rows.length,changed:rows.filter(r=>r.ref||r.theme).length,
    stableBytes:fs.statSync(path.join(base,'chirpy-emlog.zip')).size,candidateBytes:bytes};
  fs.writeFileSync(path.join(folder,'comparison.json'),JSON.stringify({stats,pages,rows},null,2)+'\n');
  const link=(name,prefix,kind,label)=>'['+label+']('+prefix+'screenshots/'+name+'-'+kind+'.png)';
  const md=[
    '# 上游候选复核','',
    '锁定版 → 候选版。安装包 '+stats.stableBytes+' → '+bytes+' 字节。两版分别编译并完整运行回归。','',
    '| 页面 | 模板请求 | 响应体字节 | load 毫秒 | 主栏节点 |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...pages.map(({page,stable:x,candidate:y})=>'| '+page+' | '+['requests','bytes','loadedMs','nodes']
      .map(k=>x[k]+' → '+y[k]).join(' | ')+' |'),'',
    '时间为本次观测值。资源量对应测试场景的采样点。','',
    '## 组件截图','',
    '共 '+stats.total+' 组，有变化的 '+stats.changed+' 组排在前面。数字为差异像素数，尺寸不同时保留两侧宽高。各版本的参考片段与移植页共用该版本编译样式。同步变化也可能来自字体、动画或适配样式，需结合文件变更与双站审计判断。','',
    '| 组件 | 原图 | 参考跨版 | 移植跨版 | 版内差异 | 复核 |',
    '| --- | --- | ---: | ---: | --- | --- |',
    ...rows.sort((x,y)=>Number(!!(y.ref||y.theme))-Number(!!(x.ref||x.theme))).map(r=>'| '+r.name+' | '+
      [link(r.name,'stable/','reference','旧参考'),link(r.name,'stable/','emlog','旧移植'),
       link(r.name,'','reference','新参考'),link(r.name,'','emlog','新移植')].join(' · ')+
      ' | '+r.ref+' | '+r.theme+' | '+r.before+' → '+r.after+' | '+r.check+' |'),''];
  fs.writeFileSync(path.join(folder,'comparison.md'),md.join('\n'));
  return stats;
}
