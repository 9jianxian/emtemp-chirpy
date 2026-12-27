import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';

// Instrument only the freshly extracted core, never any installed EMLOG.
export function instrument(cwd) {
  assert.equal(path.dirname(path.dirname(cwd)),path.resolve('.work/audit'));
  assert.match(path.basename(path.dirname(cwd)),/^session-\w+$/);
  const file=cwd+'/include/lib/mysqlii.php';
  const src=fs.readFileSync(file,'utf8'), query='$this->result = $this->conn->query($sql);';
  assert.equal(src.split(query).length,2);
  fs.writeFileSync(file,src.replace(query,()=>[
    '$start = hrtime(true);',query,
    "$GLOBALS['auditSql'][1] += hrtime(true) - $start;",
    "$GLOBALS['auditSql'][0]++;",
    "if ($this->result instanceof mysqli_result) $GLOBALS['auditSql'][2] += $this->result->num_rows;"
  ].join('\n')));
}

const routes={home:'',post:'?post=1001',tags:'?chirpy=tags',archives:'?chirpy=archives',
  search:'?keyword='+encodeURIComponent('长文样本')+'&chirpy_results=1'};
const median=arr=>arr.slice().sort((a,b)=>a-b)[arr.length>>1];
const fields=['queries','rows','sqlMs','ms','peak','bytes'];
export async function scaleTest({urls,version,tmp,seed,core}) {
  const records=[], summary=[];
  const names=Object.keys(urls);
  const references=new Map();
  for(const origin of Object.values(urls)) assert.equal(new URL(origin).hostname,'127.0.0.1');
  async function request(which,posts,route,upgraded=false) {
    const marker=tmp+'/'+which+'/timing.json';
    if(fs.existsSync(marker)) fs.unlinkSync(marker);
    const response=await fetch(urls[which]+'/'+routes[route],{redirect:'error'});
    assert.equal(response.status,200,which+' '+route);
    const text=await response.text();
    assert.doesNotMatch(text,/Fatal error|Warning:|Notice:|Deprecated:/);
    for(let i=0;i<50 && !fs.existsSync(marker);i++) await delay(10);
    const timing=JSON.parse(fs.readFileSync(marker,'utf8'));
    assert.equal(timing.template,which==='previous'&&!upgraded?'1.9.0':version);
    assert(timing.queries>0 && timing.rows>0 && timing.sqlMs>0 && timing.peak>0);
    const main=route==='search'?JSON.parse(text).data:text.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert(main,which+' '+route+' '+text.slice(0,110));
    if (route==='archives') assert.equal(main.match(/class="date day"/g)?.length,posts);
    if (route==='home') assert.equal(main.match(/<article\b/g)?.length,20);
    if (route==='post') assert.match(main,/长文样本 1001/);
    if (route==='tags') {
      const counts=[...main.matchAll(/主题\d+<span class="text-muted">(\d+)<\/span>/g)];
      assert.equal(counts.length,47+Math.min(posts,200)+posts/10);
      assert.equal(counts.reduce((n,m)=>n+Number(m[1]),0),4*posts);
    }
    if (route==='search') assert(main.length===20 && main.every(p=>p.tags.split(', ').length===4));
    const data=route==='search'?JSON.stringify(main):main.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
    const visible=data.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
    const signature=createHash('sha256').update(visible).digest('hex');
    const key=posts+'-'+route;
    if (!references.has(key)) references.set(key,signature);
    assert.equal(signature,references.get(key),'Visible text changed: '+key);
    return {...timing,bytes:Buffer.byteLength(text)};
  }
  for (const posts of [100,1000,10000]) {
    seed('scale-'+posts);
    // Direct SQL seeding bypasses the editor hooks. Invalidate only generated
    // article caches of our freshly extracted temporary applications.
    for(const name of names) for(const cache of ['sta','newlog','sort','logsort','logalias','tags','record']) {
      const file=tmp+'/'+name+'/content/cache/'+cache+'.php';
      if(fs.existsSync(file)) fs.unlinkSync(file);
    }
    // Start both versions from the same committed article/tag set.
    for(const route of Object.keys(routes)) {
      for (let i=-1;i<7;i++) {
        for (const name of (i%2?[...names].reverse():names)) {
          const sample=await request(name,posts,route);
          if (i>=0) records.push({version:name==='previous'?'1.9.0':version,posts,route,i,...sample});
        }
      }
      for(const name of names) {
        const build=name==='previous'?'1.9.0':version;
        const rows=records.filter(r=>r.posts===posts&&r.version===build&&r.route===route);
        assert.equal(rows.length,7);
        const stats=Object.fromEntries(fields.map(k=>[k,+median(rows.map(r=>r[k])).toFixed(3)]));
        console.log(build,posts,route,stats.queries,stats.ms+' ms',stats.peak);
        summary.push({version:build,posts,route,...stats});
      }
    }
  }
  const cols=['version','posts','route',...fields];
  if (urls.previous) {
    // Replace the complete template, keeping the same site config and core caches.
    const folder=tmp+'/previous/content/templates/chirpy-emlog';
    const current=tmp+'/emlog/content/templates/chirpy-emlog';
    fs.renameSync(folder,tmp+'/rollback');
    try {
      fs.cpSync(current,folder,{recursive:true});
      for (const route of Object.keys(routes)) await request('previous',10000,route,true);
    } finally {
      if (fs.existsSync(folder)) fs.renameSync(folder,tmp+'/upgrade');
      fs.renameSync(tmp+'/rollback',folder);
    }
    for (const route of Object.keys(routes)) await request('previous',10000,route);
    console.log('Template upgrade and rollback kept all five routes intact.');
  }
  const name='dist/chirpy-scale-'+version;
  const payload={core,node:process.version,records,summary};
  fs.writeFileSync(name+'.json',JSON.stringify(payload,null,2)+'\n');
  const html=fs.readFileSync(new URL('./scale.html',import.meta.url),'utf8');
  fs.writeFileSync(name+'.html',html.replace('/*DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c')));
  fs.writeFileSync(name+'.tsv',[cols.join('\t'),...summary.map(row=>cols.map(k=>row[k]).join('\t'))].join('\n')+'\n');
  console.log('Verified',records.length,'requests. Medians in',name+'.tsv');
}
