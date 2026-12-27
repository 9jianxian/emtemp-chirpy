import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const areas = [
  [/^(?:rollup\.config\.js|purgecss\.js|package(?:-lock)?\.json|_includes\/refactor-content\.html)$/, '构建入口与依赖', 'scripts/build.mjs'],
  [/^(_includes|_layouts|_data|_tabs)\/|^_config\.yml$/, '模板、语言与配置', 'scripts/compile.mjs, scripts/bindings.mjs'],
  [/^(_sass|assets\/css)\//, '样式', 'scripts/responsive.css, tests/audit/compare.mjs'],
  [/^(_javascript|assets\/js)\//, '交互', 'scripts/reader.mjs, theme/assets/js'],
  [/^assets\//, '静态资源', 'scripts/build.mjs, tests/performance.mjs'],
  [/^_posts\//, '上游样本', 'tests/audit/prepare.mjs']
];

export function classify(files) {
  return files.map(file=>{
    const [,area,check] = areas.find(([re])=>re.test(file)) || [null,'其他','人工复核'];
    return {file,area,check};
  });
}

// Never reuse a candidate for a different adapter, working tree or asset lock.
export function adapterKey() {
  const hash = createHash('sha256');
  const files = ['package.json','package-lock.json','upstream.lock.json','LICENSE'];
  for (const dir of ['scripts','theme','tests']) {
    for (const f of fs.readdirSync(dir,{recursive:true})) {
      const file=dir+'/'+f.replaceAll('\\','/');
      if (fs.statSync(file).isFile()) files.push(file);
    }
  }
  for (const f of files.sort()) hash.update(f+'\0').update(fs.readFileSync(f)).update('\0');
  return hash.digest('hex');
}
export function verified(dir,commit,key) {
  try {
    const state=JSON.parse(fs.readFileSync(path.join(dir,'latest.json'),'utf8'));
    if (state.commit!==commit || state.key!==key || !/^run-[a-zA-Z0-9]+$/.test(state.folder)) return false;
    const zip=fs.readFileSync(path.join(dir,state.folder,'chirpy-emlog.zip'));
    return createHash('sha256').update(zip).digest('hex')===state.sha256;
  } catch {return false;}
}

export function startCandidate(dir,base,commit,key) {
  fs.mkdirSync(dir,{recursive:true});
  const folder=fs.mkdtempSync(path.join(dir,'run-'));
  const put=(name,data)=>fs.writeFileSync(path.join(folder,name),data);
  const json=value=>JSON.stringify(value,null,2)+'\n';
  const report={base,commit,key,folder:path.basename(folder),changes:[],stage:'准备上游快照',status:'pending'};
  const render=()=>{
    put('report.json',json(report));
    const rows=report.changes.map(({file,area,check})=>
      '| '+area+' | `'+file.replace(/[`|<>\r\n]/g,'_')+'` | '+check+' |');
    put('report.md',[
      '# Chirpy 候选构建', '', '状态 '+report.status+' · '+report.stage, '',
      '稳定提交 `'+base.commit+'` → 候选提交 `'+commit+'`', '',
      '静态资源 `'+base.assets+'` → `'+(report.assets||'待检查')+'`', '',
      '变更文件 '+rows.length+' 个。具体路径和主题版本见 report.json。', '',
      '| 范围 | 文件 | 检查位置 |','| --- | --- | --- |',...rows,'',
      report.status==='passed'?'安装包 SHA-256 `'+report.sha256+'`':'本次尚无通过验证的候选包。','',
      ...(report.comparison ? ['[组件截图及性能对照](comparison.md) · '+report.comparison.total+
        ' 组，'+report.comparison.changed+' 组有变化。',''] : []),
      '稳定安装包和锁文件保持原样。人工核对后可运行 `npm run sync -- '+commit+'`。',''
    ].join('\n'));
  };
  console.log('Candidate report: '+folder+'/report.md');
  render();
  return {
    folder,
    update(stage,fields={}) {Object.assign(report,fields,{stage});render();},
    fail() {report.status='failed';render();},
    pass(next,data) {
      put('upstream.lock.json',json(next));
      put('chirpy-emlog.zip',data);
      this.update('验证通过',{status:'passed',sha256:createHash('sha256').update(data).digest('hex')});
      put('index.tmp',json({key,commit,sha256:report.sha256,folder:report.folder}));
      fs.renameSync(path.join(folder,'index.tmp'),path.join(dir,'latest.json'));
    }
  };
}
