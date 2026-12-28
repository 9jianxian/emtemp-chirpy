import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash,webcrypto} from 'node:crypto';
import vm from 'node:vm';

// Subdirectory deployment and request routing in CI, without a database or
// network. The separate audit:pwa suite checks a real Chromium registration.
export async function checkWorker(page,root) {
  const manifest=JSON.parse(page('pwa=1&chirpy_pwa=manifest'));
  for (const key of ['start_url','id','scope']) assert.equal(manifest[key],'/blog/');
  assert(manifest.icons.every(icon=>icon.src.startsWith('/blog/content/templates/chirpy-emlog/')));
  const origin='https://example.test', scope=origin+'/blog/';
  function load(mode,base=scope,environment={},previous=null) {
    const events={};
    const self={location:new URL('?chirpy_pwa=worker',scope),registration:{scope:base,active:previous},
      skipWaiting:async()=>'activated without a message',
      addEventListener:(type,cb)=>{events[type]=cb;}};
    vm.runInNewContext(page('pwa='+mode+'&chirpy_pwa=worker'),{self,URL,fetch:()=>Promise.resolve(null),...environment},{timeout:1000});
    return events;
  }
  assert.throws(()=>load('offline',origin+'/'),/Invalid PWA scope/);
  for (const mode of ['offline','0','1']) {
    for (const previous of [null,{scriptURL:scope+'?chirpy_pwa=worker'},{scriptURL:scope+'other.js'}]) {
      const events=load(mode,scope,{},previous);
      assert.equal(events.message,undefined);
      let activation;
      events.install({waitUntil:task=>{activation=task;}});
      if (previous?.scriptURL.endsWith('other.js')) await assert.rejects(activation,/scope already in use/);
      else assert.equal(await activation,'activated without a message');
    }
  }
  for (const mode of ['0','1','unknown']) assert.equal(load(mode).fetch,undefined);
  const active=load('offline');
  const routed=(path,options={})=>{
    let handled=false;
    const request={url:new URL(path,scope).href,mode:'navigate',destination:'document',method:'GET',headers:new Headers(),...options};
    active.fetch({request,respondWith:()=>{handled=true;}});
    return handled;
  };
  for(const path of ['', '?post=17','post/19','8.html','post-9.html','?chirpy=archives','?page=2']) assert(routed(path),path);
  for(const path of ['/','/another/','/blog2/','admin/','admin/index.php','admin/index.php?chirpy_health=1',
    'admin/views/js/main.js','user/','?action=login','?action=addcom','content/uploadfile/file.js',
    'https://other.test/blog/','?keyword=sample','?post=1&preview=1','?chirpy_pwa=worker','?chirpy_results=1','api/']) {
    assert(!routed(path),path);
  }
  for (const options of [{method:'POST'},{destination:'iframe'},{headers:new Headers({Range:'bytes=1-2'})},
    {headers:new Headers({Authorization:'test'})},{mode:'same-origin',destination:'script'}]) assert(!routed('',options));
  assert(!routed('content/templates/chirpy-emlog/assets/js/emlog.js?v=other',{mode:'same-origin',destination:'script'}));

  // Even a request for a real, versioned script must not persist a private
  // response, a login redirect or an authenticated retry.
  const body=fs.readFileSync(root+'/assets/js/emlog.js');
  const version=createHash('sha256').update(body).digest('hex').slice(0,12);
  const url=scope+'content/templates/chirpy-emlog/assets/js/emlog.js?v='+version;
  const request={url,method:'GET',mode:'no-cors',destination:'script',headers:new Headers()};
  const writes=[],calls=[];
  const cache={match:async()=>undefined,put:async key=>writes.push(key)};
  const script={url,type:'basic',status:200,headers:new Headers({'Content-Type':'text/javascript'}),
    clone:()=>new Response(body)};
  let reply;
  const sandbox=load('offline',scope,{crypto:webcrypto,caches:{has:async()=>true,open:async()=>cache},
    fetch:async (req,options)=>{
      calls.push(options);
      return options ? reply : script;
    }});
  for (const [extra,expected] of [
    [{},'store'],[{status:401},'retry'],[{status:403},'retry'],[{type:'opaqueredirect'},'retry'],
    [{redirected:true},'skip'],[{clone:()=>new Response('private')},'skip'],
    ...[{'Cache-Control':'private'},{'Cache-Control':'no-store'},{Vary:'Cookie'},{Vary:'Authorization'}]
      .map(headers=>[{headers:new Headers({'Content-Type':'text/javascript',...headers})},'skip'])
  ]) {
    writes.length=calls.length=0;
    reply={...script,...extra};
    let result;
    sandbox.fetch({request,respondWith:promise=>{result=promise;}});
    assert.equal(await result,expected==='retry'?script:reply);
    assert.equal(calls[0].credentials,'omit');
    assert.equal(calls[0].referrerPolicy,'no-referrer');
    assert.equal(calls[0].redirect,'manual');
    assert.equal(calls.length,expected==='retry'?2:1);
    assert.equal(calls[1],undefined);
    assert.deepEqual(writes,expected==='store'?[url]:[]);
  }
}
