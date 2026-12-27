// The local entry pins every executable URL. The mirror cannot select files
// or supply its own digests. Only compiled head templates are considered.
(()=>{
  const entry=document.currentScript, host=entry.dataset.host;
  const hashes=__INTEGRITY__, release=__RELEASE__;
  const root=new URL('../../../',entry.src);
  const remember=entry.hasAttribute('data-remember');
  const key='chirpy:delivery:'+root.pathname+':'+host;
  const templates=[...document.head.querySelectorAll('template[data-ch-assets]')];
  const entries=templates.flatMap(t=>[...t.content.querySelectorAll('script[src],link[href]')]);
  templates.forEach(t=>t.remove());
  const dom=new Promise(ok=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',ok,{once:true}):ok());
  const status={mode:'host',fallback:[],build:JSON.parse(release).id};
  // Never expose unstyled layout while the release check is in flight.
  // Keep layout and anchor resolution active. A stalled local response must
  // not keep the page hidden indefinitely.
  const html=document.documentElement,visibility=html.style.visibility;
  html.style.visibility='hidden';
  let shown;
  const visible=new Promise(resolve=>{shown=resolve;});
  const deadline=setTimeout(reveal,5800);
  function reveal() {
    clearTimeout(deadline);
    if(html.style.visibility==='hidden') html.style.visibility=visibility;
    shown();
  }
  let remote=false, prior={};
  if(remember) try {prior=JSON.parse(sessionStorage.getItem(key))||{};} catch {}
  function failed(path) {
    if(!status.fallback.includes(path)) status.fallback.push(path);
    if(remember && status.fallback.length===1) try {
      sessionStorage.setItem(key,JSON.stringify({failed:Date.now(),until:prior.failed>Date.now()-300000?Date.now()+300000:0}));
    } catch {}
  }
  const part=value=>{
    const url=new URL(value,document.baseURI);
    return url.href.startsWith(root.href+'assets/')?url.href.slice(root.href.length).split('?')[0]:'';
  };
  function pin(node,path) {
    node.integrity=hashes[path];
    node.crossOrigin='anonymous';
    node.referrerPolicy='no-referrer';
  }
  function sheet(path,url,done=()=>{}) {
    const link=document.createElement('link');
    link.rel='stylesheet';
    function local() {
      link.onload=link.onerror=done;
      link.removeAttribute('integrity');
      link.removeAttribute('crossorigin');
      link.href=url;
    }
    if(remote && hashes[path]) {
      pin(link,path);
      const timeout=setTimeout(fallback,3500);
      function fallback() {
        clearTimeout(timeout);
        failed(path);
        local();
      }
      link.onerror=fallback;
      link.onload=()=>{clearTimeout(timeout);done();};
      link.href=host+path;
    } else local();
    document.head.append(link);
    return link;
  }
  function prepare(path) {
    if(!remote || !hashes[path]) return Promise.resolve(false);
    return new Promise(resolve=>{
      const link=document.createElement('link');
      link.rel='preload';
      link.as='script';
      pin(link,path);
      const timeout=setTimeout(()=>finish(false),/mermaid|mathjax\/tex-chtml/.test(path)?10000:2800);
      function finish(ok) {
        clearTimeout(timeout);
        link.onload=link.onerror=null;
        if(!ok) {link.remove();failed(path);}
        resolve(ok);
      }
      link.onload=()=>finish(true);
      link.onerror=()=>finish(false);
      link.href=host+path;
      document.head.append(link);
    });
  }
  function execute(source,path,external) {
    return new Promise(resolve=>{
      const node=document.createElement('script');
      for(const attr of source.attributes) if(attr.name==='id'||attr.name.startsWith('data-')) node.setAttribute(attr.name,attr.value);
      if(external) pin(node,path);
      node.onload=()=>resolve(true);
      node.onerror=()=>{node.remove();resolve(false);};
      node.src=external?host+path:source.src;
      document.head.append(node);
    });
  }
  async function run(node,path,preload) {
    if(await preload) {
      if(await execute(node,path,true)) return;
      failed(path);
    }
    if(!await execute(node,path,false)) throw Error('Local asset unavailable: '+path);
  }
  function load(url,id) {
    const node=document.createElement('script');
    node.src=url;
    if(id) node.id=id;
    const path=part(node.src);
    if(!hashes[path]) throw Error('Unlisted asset');
    return run(node,path,prepare(path));
  }
  async function init() {
    const paused=remember && prior.until>Date.now() && prior.until<=Date.now()+300000;
    if(!paused && 'integrity' in document.createElement('script')) {
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),1600);
      try {
        const response=await fetch(host+'release.json?v='+status.build,{credentials:'omit',referrerPolicy:'no-referrer',
          redirect:'error',signal:controller.signal});
        remote=response.ok && (await response.text()).trim()===release;
      } catch {} finally {clearTimeout(timer);}
      if(!remote) failed('release.json');
    }
    if(!remote) status.mode='local';
    const scripts=[],fonts=[],styles=[];
    for(const node of entries) {
      const url=new URL(node.getAttribute('src')||node.getAttribute('href'),document.baseURI).href;
      const path=part(url);
      if(node.localName==='script') {
        if(path==='assets/js/dist/theme.min.js') continue;
        if(!hashes[path]) throw Error('Unlisted script: '+path);
        node.src=url;
        scripts.push([node,path,prepare(path)]);
      } else if(node.rel==='stylesheet') {
        let link;
        styles.push(new Promise(done=>{link=sheet(path,url,done);}));
        if(/\/(compact|fontawesome-free|fonts)\//.test(path)) fonts.push([link,path,url]);
      } else if(node.rel!=='preload') {
        const link=node.cloneNode();
        if(remote && path.startsWith('assets/img/')) {
          link.onerror=()=>{link.onerror=null;failed(path);link.href=url;};
          link.href=host+path;
        } else link.href=url;
        document.head.append(link);
      }
    }
    function restoreFonts() {
      if(!remote || status.fallback.includes('fonts')) return;
      failed('fonts');
      for(const [link,,url] of fonts) {
        link.removeAttribute('integrity');
        link.removeAttribute('crossorigin');
        link.href=url;
      }
    }
    if(remote && document.fonts) {
      // WebKit can omit loadingerror. Inspect actually used faces after layout too.
      const seen=new WeakSet();
      const clean=s=>s.replace(/["']/g,'');
      async function repair(face) {
        // Some engines fail a face requested during reflow before sending it.
        // Retry only that weight. Derive its path from the SRI-checked sheet.
        for(const [link,path] of fonts) {
          if(!link.href.startsWith(host) || !link.integrity || !link.sheet) continue;
          const rule=[...link.sheet.cssRules].find(r=>r.type===CSSRule.FONT_FACE_RULE &&
            clean(r.style.fontFamily)===clean(face.family) && r.style.fontWeight===face.weight);
          const file=rule?.style.getPropertyValue('src').match(/url\(["']?([^"')]+\.woff2)/)?.[1];
          if(!file) continue;
          const url=new URL(file,host+path);
          if(!url.href.startsWith(host+'assets/lib/')) continue;
          const replacement=new FontFace(face.family,'url("'+url.href+'")',{style:face.style,weight:face.weight});
          await replacement.load();
          document.fonts.add(replacement);
          return;
        }
        restoreFonts();
      }
      function check() {
        const broken=[...document.fonts].filter(f=>!seen.has(f) && f.status==='error' && /Awesome|Lato|Source Sans Pro/.test(f.family));
        if(!broken.length) return;
        broken.forEach(f=>seen.add(f));
        if(broken.length>1) return restoreFonts();
        repair(broken[0]).catch(restoreFonts);
      }
      document.fonts.addEventListener('loadingerror',check);
      document.fonts.addEventListener('loadingdone',check);
      for(const [link] of fonts) link.addEventListener('load',()=>{
        requestAnimationFrame(()=>document.fonts.ready.then(check));
      },{once:true});
      if(remember) setTimeout(()=>{
        if([...document.fonts].some(f=>f.status==='loading' && /Awesome|Lato|Source Sans Pro/.test(f.family))) restoreFonts();
      },3000);
    }
    await dom;
    const avatar=document.querySelector('#avatar img[data-ch-avatar]');
    if(avatar) {
      const file='assets/img/favicons/web-app-manifest-192x192.png';
      avatar.removeAttribute('onerror');
      if(remote) avatar.onerror=()=>{avatar.onerror=null;failed(file);avatar.src=root.href+file;};
      avatar.src=(remote?host:root.href)+file;
    }
    Promise.all(styles).then(reveal);
    await visible;
    for(const args of scripts) await run(...args);
    if(remember && remote && !status.fallback.length) try {sessionStorage.removeItem(key);} catch {}
  }
  const ready=init().catch(error=>{reveal();throw error;});
  window.chirpyDelivery={ready,status,load,root:root.href,sheet,
    diagrams:()=>load(root.href+'assets/lib/mermaid/mermaid.min.js')};
})();
