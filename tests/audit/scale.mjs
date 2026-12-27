import {scaleVersion} from './baselines.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {archiveMetrics} from './scale-browser.mjs';

// Instrument only the freshly extracted core, never any installed EMLOG.
export function instrument(cwd) {
  assert.equal(path.dirname(path.dirname(cwd)),path.resolve('.work/audit'));
  assert.match(path.basename(path.dirname(cwd)),/^session-\w+$/);
  const file=cwd+'/include/lib/mysqlii.php';
  const src=fs.readFileSync(file,'utf8'), query='$this->result = $this->conn->query($sql);';
  assert.equal(src.split(query).length,2);
  fs.writeFileSync(file,src.replace(query,()=>[
    '$start = hrtime(true);',query,
    "$elapsed = hrtime(true) - $start; $GLOBALS['auditSql'][1] += $elapsed;",
    "$part = 'other';",
    "if (preg_match('/SELECT gid, title FROM .+blog.+type.+page/i',$sql)) $part='pageOptions';",
    "foreach (['rank'=>'FIND_IN_SET(', 'cards'=>'ORDER BY FIELD(gid,', 'publication'=>'MIN(date) AS publication', 'links'=>'SELECT gid,tags FROM', 'tags'=>'SELECT tid,tagname,gid FROM', 'timeline'=>'SELECT gid,title,date FROM', 'year'=>' AS n', 'search'=>' LIKE '] as $key=>$fragment) if (stripos($sql,$fragment)!==false) { $part=$key; break; }",
    "$GLOBALS['auditParts'][$part] = ($GLOBALS['auditParts'][$part] ?? 0) + $elapsed/1e6;",
    "if (strpos($sql,'SELECT filepath,width,height FROM')===0) $GLOBALS['auditBatches'] = ($GLOBALS['auditBatches'] ?? 0)+1;",
    "if ($part !== 'other' && isset($_SERVER['HTTP_X_AUDIT_PLAN']) && stripos(ltrim($sql),'SELECT')===0) {",
    "  $plan=$this->conn->query('EXPLAIN '.$sql); while ($row=$plan->fetch_assoc()) $GLOBALS['auditPlans'][$part][]=array_intersect_key($row,array_flip(['type','key','rows','Extra']));",
    "}",
    "$GLOBALS['auditSql'][0]++;",
    "if ($this->result instanceof mysqli_result) $GLOBALS['auditSql'][2] += $this->result->num_rows;"
  ].join('\n')));
}

const routes={home:'',post:'?post=1001',tags:'?chirpy=tags',archives:'?chirpy=archives',
  search:'?keyword='+encodeURIComponent('长文样本')+'&chirpy_results=1'};
const median=arr=>arr.slice().sort((a,b)=>a-b)[arr.length>>1];
const fields=['queries','rows','sqlMs','ms','peak','bytes'];
async function pressure(workers,run,results,tuned) {
  const mix=['home','post','tags','search'];
  for (const concurrency of [1,4,8,16,32]) {
    const rows=[];
    const started=performance.now();
    await Promise.all(workers.slice(0,concurrency).map(async (_,worker)=>{
      // Each lane owns a process and its metric file throughout the run.
      for(let i=0;i<128/concurrency;i++) {
        const j=i*concurrency+worker;
        const route=mix[(Math.floor(j/4)+j)%mix.length];
        const variant=Math.floor(j/4);
        const article=route==='post' && variant%2 ? 1002+((variant*7919)%88000) : 0;
        const term=route==='search'?['',' 1',' 2',' 10'][variant%4]:'';
        const sample=await run(route,{worker,tuned,article,term});
        if (tuned) {
          assert(!sample.parts.links);
          if(!article && route==='post') assert(!sample.parts.rank && sample.cache.related==='hit');
        }
        rows.push({route,article,term,...sample});
      }
    }));
    const seconds=(performance.now()-started)/1000;
    const spans=rows.flatMap(r=>[[r.start,1],[r.end,-1]]).sort((a,b)=>a[0]-b[0]);
    let n=0,overlap=0;
    for(const [,delta] of spans) overlap=Math.max(overlap,n+=delta);
    assert.equal(new Set(rows.map(r=>r.pid)).size,concurrency);
    assert(concurrency===1 || overlap>1);
    const times=rows.map(r=>r.latency).sort((a,b)=>a-b);
    const q=p=>+times[Math.ceil(times.length*p)-1].toFixed(2);
    const overview={tuned,concurrency,overlap,count:rows.length,rps:+(rows.length/seconds).toFixed(2),
      p50:q(.5),p95:q(.95),p99:q(.99)};
    results.push({...overview,rows});
    console.log('Load',JSON.stringify(overview));
  }
}
export async function scaleTest({urls,version,tmp,seed,core,stress,workers}) {
  const records=[], summary=[], browser=[];
  const sizes=stress?[100,1000,10000,50000,100000]:[100,1000,10000];
  const populations={},max=sizes.at(-1),plans={},load=[],cold=[];
  const names=Object.keys(urls);
  const references=new Map();
  for(const origin of Object.values(urls)) assert.equal(new URL(origin).hostname,'127.0.0.1');
  async function request(which,posts,route,upgraded=false,{worker=0,tuned=false,plan=false,probe=0,article=0,term='',stamp=0}={}) {
    const marker=tmp+'/'+which+'/timing'+worker+'.json';
    if(fs.existsSync(marker)) fs.unlinkSync(marker);
    const start=performance.now();
    const query=probe||article?'?post='+(probe||article):term?'?keyword='+encodeURIComponent('长文样本'+term)+'&chirpy_results=1':routes[route];
    const response=await fetch((worker?workers[worker]:urls[which])+'/'+query,
      {redirect:'error',headers:plan?{'X-Audit-Plan':'1'}:{}});
    assert.equal(response.status,200,which+' '+route);
    const text=await response.text();
    const latency=performance.now()-start;
    assert.doesNotMatch(text,/Fatal error|Warning:|Notice:|Deprecated:/);
    for(let i=0;i<50 && !fs.existsSync(marker);i++) await delay(10);
    const timing=JSON.parse(fs.readFileSync(marker,'utf8'));
    assert.equal(timing.template,which==='previous'&&!upgraded?scaleVersion:version);
    assert(timing.queries>0 && timing.rows>0 && timing.sqlMs>0 && timing.peak>0);
    const main=route==='search'?JSON.parse(text).data:text.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    assert(main,which+' '+route+' '+text.slice(0,110));
    if (route==='archives') assert.equal(main.match(/class="date day"/g)?.length,tuned?100:posts);
    if (route==='home') assert.equal(main.match(/<article\b/g)?.length,20);
    if (probe) {
      assert(main.includes('验证末尾 '+probe));
      if(probe===201003) assert.equal(main.match(/width="800" height="600"/g)?.length,450);
      if(probe===201002) assert.equal(main.match(/const num = 42/g)?.length,300);
      assert.equal(timing.batches,probe===201003?3:0);
    } else if (route==='post') {
      assert(main.includes('长文样本 '+(article||1001)));
      if(stamp) assert(main.includes('混合负载版本 '+stamp));
    }
    if (route==='tags') {
      const counts=[...main.matchAll(/主题\d+<span class="text-muted">(\d+)<\/span>/g)];
      assert.equal(counts.length,populations[posts].tags);
      assert.equal(counts.reduce((n,m)=>n+Number(m[1]),0),populations[posts].links);
    }
    if (route==='search') assert(main.length===20 && main.every(p=>{
      const i=Number(p.title.split(' ').at(-1))-1001;
      return p.title.includes('长文样本'+term) && (p.tags?p.tags.split(', ').length:0)===({1:0,2:1,3:12}[i%10]??4);
    }));
    const data=route==='search'?JSON.stringify(main):main.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
    const visible=data.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
    const related=route==='post'?text.match(/id="related-posts"[\s\S]*?<\/aside>/)?.[0]||'':'';
    const signature=createHash('sha256').update(visible+related.replace(/<[^>]*>/g,'').replace(/\s+/g,' ')).digest('hex');
    const key=JSON.stringify([posts,route,tuned&&route==='archives',probe,article,term,stamp]);
    if (!references.has(key)) references.set(key,signature);
    assert.equal(signature,references.get(key),'Visible text changed: '+key);
    if (plan) plans[route]=timing.plans;
    delete timing.plans;
    return {...timing,latency,bytes:Buffer.byteLength(text)};
  }
  async function longforms(){
    seed('longforms');
    const samples=[];
    for (const probe of [201001,201002,201003]) {
      const measure=()=>request('emlog',max,'post',false,{probe,tuned:true});
      await measure();
      for(let i=0;i<7;i++) samples.push({probe,...await measure()});
    }
    console.log('Long text, 300 code blocks, 450 images, three bounded attachment queries passed.');
    return samples;
  }
  if(process.argv.includes('--longforms-only')){
    seed('scale-1000');
    seed('tune');
    await longforms();
    return;
  }
  function configure(action) {
    seed(action);
    fs.unlinkSync(tmp+'/emlog/content/cache/options.php');
  }
  async function measureHot(posts) {
    const measure=route=>request('emlog',posts,route,false,{tuned:true});
    for(const route of Object.keys(routes)) {
      const first=await measure(route);
      if(route==='post') assert(first.parts.rank);
      for(let i=0;i<7;i++) {
        const row=await measure(route);
        assert(!row.parts.links && !row.parts.rank);
        if(route==='archives') assert(row.parts.year && row.parts.timeline);
        if(route==='post') assert(row.cache.related==='hit');
        records.push({version:version+' 加速',posts,route,i,...row});
      }
      const rows=records.slice(-7);
      const stats=Object.fromEntries(fields.map(k=>[k,+median(rows.map(r=>r[k])).toFixed(3)]));
      summary.push({version:version+' 加速',posts,route,...stats});
      console.log('Hot',posts,route,JSON.stringify(stats));
    }
  }
  for (const posts of sizes) {
    seed('scale-'+posts);
    populations[posts]=JSON.parse(fs.readFileSync(tmp+'/emlog/population.json'));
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
          if (i>=0) records.push({version:name==='previous'?scaleVersion:version,posts,route,i,...sample});
        }
      }
      for(const name of names) {
        const build=name==='previous'?scaleVersion:version;
        const rows=records.filter(r=>r.posts===posts&&r.version===build&&r.route===route);
        assert.equal(rows.length,7);
        const stats=Object.fromEntries(fields.map(k=>[k,+median(rows.map(r=>r[k])).toFixed(3)]));
        console.log(build,posts,route,stats.queries,stats.ms+' ms',stats.peak);
        summary.push({version:build,posts,route,...stats});
      }
    }
    if(stress && [10000,100000].includes(posts)) browser.push(await archiveMetrics(urls.emlog,posts,false));
    if(stress && posts===10000) {
      configure('tune');
      await measureHot(posts);
      browser.push(await archiveMetrics(urls.emlog,posts,true));
      configure('untune');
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
      for (const route of Object.keys(routes)) await request('previous',max,route,true);
    } finally {
      if (fs.existsSync(folder)) fs.renameSync(folder,tmp+'/upgrade');
      fs.renameSync(tmp+'/rollback',folder);
    }
    for (const route of Object.keys(routes)) await request('previous',max,route);
    console.log('Template upgrade and rollback kept all five routes intact.');
  }
  const name='dist/chirpy-scale-'+version;
  const payload={version,core,node:process.version,records,summary,populations,plans,load,cold,browser};
  if (stress) {
    const run=(route,options)=>request('emlog',max,route,false,options);
    for (const route of Object.keys(routes)) await run(route,{plan:true});
    await pressure(workers,run,load,false);
    configure('tune');
    // Changing the plugin set invalidates EMLOG's own options file. Initialize
    // only that core file before concurrent reads. The theme remains cold.
    const ready=await fetch(urls.emlog+'/prime-options',{method:'POST',redirect:'error'});
    assert.equal(await ready.text(),'options-ready');
    // Fan out a cold miss and verify that exactly one worker rebuilds.
    const burst=await Promise.all(workers.slice(0,8).map((_,worker)=>run('home',{worker,tuned:true})));
    assert.equal(burst.filter(r=>r.parts.links).length,1);
    assert.equal(burst.filter(r=>r.cache.tags==='build').length,1);
    assert.equal(burst.filter(r=>r.cache.tags==='hit').length,7);
    cold.push(...burst);
    await measureHot(max);
    await pressure(workers,run,load,true);
    browser.push(await archiveMetrics(urls.emlog,max,true));
    const sustained=[],start=performance.now();
    let writes=0;
    do {
      const readers=workers.slice(0,7).map((_,worker)=>{
        const route=['home','tags','post','search','archives','post','search'][worker];
        return run(route,{worker,tuned:true,term:worker===6?' 2':''}).then(sample=>({route,...sample}));
      });
      if(writes<4 && performance.now()-start>=writes*7000) seed('write-'+(++writes));
      const read=run('post',{worker:7,tuned:true,article:90000,stamp:writes});
      sustained.push(...await Promise.all(readers),{route:'edited',stamp:writes,...await read});
    } while(performance.now()-start<30000 || writes<4);
    const seconds=(performance.now()-start)/1000;
    const sorted=sustained.map(r=>r.latency).sort((a,b)=>a-b);
    payload.sustained={seconds,writes,count:sustained.length,rps:sustained.length/seconds,
      p95:sorted[Math.ceil(sorted.length*.95)-1],rows:sustained};
    console.log('Sustained',sustained.length,seconds,writes);
    payload.longforms=await longforms();
  }
  fs.writeFileSync(name+'.json',JSON.stringify(payload,null,2)+'\n');
  const html=fs.readFileSync(new URL('./scale.html',import.meta.url),'utf8');
  fs.writeFileSync(name+'.html',html.replace('/*DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c')));
  fs.writeFileSync(name+'.tsv',[cols.join('\t'),...summary.map(row=>cols.map(k=>row[k]).join('\t'))].join('\n')+'\n');
  console.log('Verified',records.length,'requests. Medians in',name+'.tsv');
}
