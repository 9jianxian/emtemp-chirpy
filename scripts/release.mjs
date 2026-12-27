import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import semver from 'semver';
import {unzipSync} from 'fflate';

const read=file=>fs.readFileSync(file,'utf8');
const json=file=>JSON.parse(read(file));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',windowsHide:true}).trim();
const node=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit',windowsHide:true});
const {version}=json('package.json');
const upstream=json('upstream.lock.json');
const tag='v'+version, dev='feat/chirpy-upstream-sync';
const changelog=read('CHANGELOG.md').split(/^## /m)[1];
const [command,target,...rest]=process.argv.slice(2);
const stable=v=>/^\d+\.\d+\.\d+$/.test(v)&&semver.valid(v)===v;
assert(stable(version)&&!rest.length);
assert(['set','check','prepare','publish'].includes(command));
if (command==='set') {
  assert(stable(target)&&semver.gt(target,version),'Supply a new X.Y.Z version');
  const lock=json('package-lock.json'),pkg=json('package.json');
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  const header=read('theme/header.php');
  assert.equal(header.match(/^Version: (.+)$/m)[1],version);
  pkg.version=lock.version=lock.packages[''].version=target;
  for (const [file,data] of [['package.json',pkg],['package-lock.json',lock]])
    fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  fs.writeFileSync('theme/header.php',header.replace(/^Version: .+$/m,'Version: '+target));
  node('scripts/docs.mjs','build');
  console.log('Add the release entry to CHANGELOG.md and review the diff.');
} else {
  const lock=json('package-lock.json');
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  assert.equal(read('theme/header.php').match(/^Version: (.+)$/m)[1],version);
  assert.equal(changelog.split(' ')[0],version,'First CHANGELOG entry must be for '+version);
  assert(changelog.includes('\n- '),'Missing release notes');
  assert.match(upstream.commit,/^[a-f0-9]{40}$/);
  assert.match(upstream.assets,/^[a-f0-9]{40}$/);
  if (process.env.GITHUB_REF_TYPE==='tag') assert.equal(process.env.GITHUB_REF_NAME,tag);
  node('scripts/docs.mjs','check');
  node('tests/release.mjs');
  if (command==='prepare') prepare();
  if (command==='publish') {
    assert.equal(target,version);
    assert.equal(git('branch','--show-current'),dev);
    assert.equal(git('status','--porcelain'),'','Commit all changes first');
    assert.match(git('remote','get-url','--push','origin'),/^(?:https:\/\/github\.com\/|git@github\.com:)9jianxian\/emtemp-chirpy(?:\.git)?$/);
    const head=git('rev-parse','HEAD');
    function checkRemote() {
      const refs=new Map(git('ls-remote','origin','refs/heads/'+dev,'refs/heads/main','refs/tags/'+tag)
        .split('\n').map(r=>r.split('\t').reverse()));
      assert.equal(refs.get('refs/heads/'+dev),head,'Push the reviewed commit to the development branch first');
      assert(!refs.has('refs/tags/'+tag),'Tag already exists');
      const previous=refs.get('refs/heads/main');
      if (previous) git('merge-base','--is-ancestor',previous,head);
    }
    checkRemote();
    node('scripts/verify.mjs');
    assert.equal(git('rev-parse','HEAD'),head);
    assert.equal(git('status','--porcelain'),'');
    checkRemote();
    // Lightweight tag and fast-forward must succeed together. Never move an existing tag.
    git('push','--atomic','origin',head+':refs/heads/main',head+':refs/tags/'+tag);
  }
  console.log('Verified',tag,'Chirpy',upstream.version);
}

function prepare() {
  node('tests/audit/theme.mjs');
  const base='chirpy-assets-'+version;
  const files=['chirpy-emlog.zip','chirpy-emlog-lite.zip',base+'.zip',base+'.json'];
  const assets=unzipSync(fs.readFileSync('dist/'+base+'.zip'));
  assert.deepEqual(json('dist/'+base+'.json'),JSON.parse(Buffer.from(assets['manifest.json'])));
  for (const file of files.slice(0,2)) {
    const contents=unzipSync(fs.readFileSync('dist/'+file));
    assert.deepEqual(JSON.parse(Buffer.from(contents['chirpy-emlog/upstream.json'])),upstream);
    assert.equal(Buffer.from(contents['chirpy-emlog/header.php']).toString().match(/^Version: (.+)$/m)[1],version);
  }
  const out='dist/release/'+tag;
  fs.mkdirSync(out,{recursive:true});
  const sums=files.map(file=>{
    const bytes=fs.readFileSync(path.join('dist',file));
    fs.writeFileSync(path.join(out,file),bytes);
    return createHash('sha256').update(bytes).digest('hex')+'  '+file;
  });
  fs.writeFileSync(out+'/SHA256SUMS.txt',sums.join('\n')+'\n');
  assert.deepEqual(fs.readdirSync(out).sort(),[...files,'SHA256SUMS.txt'].sort(),'Unexpected release files');
  const url='https://github.com/9jianxian/emtemp-chirpy/tree/'+tag;
  const notes=[
    'Chirpy for EMLOG '+tag+' · [Chirpy '+upstream.version+'](https://github.com/cotes2020/jekyll-theme-chirpy/commit/'+upstream.commit+') · PHP 7.4+',
    '保留 Chirpy 的明暗主题与响应式布局，支持 EMLOG 原生搜索、评论、边栏、Markdown、图片和 Mermaid 查看器，可选 PWA、缓存与后台管理工具。',
    '## 本版更新',changelog.slice(changelog.indexOf('\n')).trim(),
    '## 安装与升级',
    '推荐下载 **chirpy-emlog.zip**，在 EMLOG 后台「外观 → 模板」中安装。需要 mbstring、DOM、libxml 和 JSON。轻量包仅省略部分可选语音词典。GitHub 的 Source code 压缩包不能直接安装。',
    '升级前备份，完整替换主题目录后清理静态缓存。使用独立静态托管时同步部署 '+base+'.zip，配套 JSON 用于核对资源。用 SHA256SUMS.txt 核验下载文件。',
    '## 验证与限制',
    '通过 Chromium 组件和交互回归、安装包审计及 PHP 7.4、8.2、8.3 双包解压检查。站点插件与自定义样式仍需在目标环境验证。',
    '[安装指南]('+url+'/docs/INSTALL.md) · [设置手册]('+url+'/docs/CONFIGURATION.md) · [兼容与已知限制]('+url+'/docs/COMPATIBILITY.md) · [历史报告]('+url+'/docs/reports)'
  ];
  fs.writeFileSync('dist/release/notes.md',notes.join('\n\n')+'\n');
}
