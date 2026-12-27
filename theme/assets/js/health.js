(() => {
  const panel=document.querySelector('#ch-browser');
  const output=panel.querySelector('[role=status]');
  const scope=new URL(panel.dataset.scope,location.href);
  const url=new URL('?chirpy_pwa=worker',scope).href;
  const prefix='chirpy-emlog:'+encodeURIComponent(scope.pathname)+':';
  const buttons=[...panel.querySelectorAll('button')];
  const offline=panel.dataset.mode==='offline';
  const conflict='已有其他服务接管此目录，未执行操作。';
  const missing=offline?'当前浏览器未注册。请在此浏览器访问公开首页，或点击「注册本机服务」。':
    panel.dataset.mode==='1'?'仅安装模式不注册离线服务。':'PWA 已关闭，未注册离线服务。';
  const owned=reg=>reg.scope===scope.href && [reg.installing,reg.waiting,reg.active]
    .filter(Boolean).every(worker=>worker.scriptURL===url);

  function environment() {
    if (!window.isSecureContext) return '浏览器未识别为安全环境，请检查公网 HTTPS 证书。';
    if (scope.origin!==location.origin) return '当前地址与 EMLOG 站点地址不同源，请统一协议、域名和端口。';
    if (scope.search || scope.hash || scope.username || scope.password || !scope.pathname.endsWith('/') ||
        !location.pathname.startsWith(scope.pathname)) return '请核对 EMLOG 安装目录和站点地址末尾的斜线。';
    if (!('serviceWorker' in navigator)) return '当前浏览器不支持离线服务，或已限制该功能。';
    return '';
  }
  const blocked=environment();
  panel.querySelector('#ch-environment').textContent=blocked ||
    '浏览器确认当前页面为安全环境，与 EMLOG 站点地址同源。';
  if (blocked) {
    buttons.forEach(button=>{button.disabled=true;});
    return;
  }

  // Check the same-origin response only on an explicit, failed registration.
  // Do not follow a proxy redirect, display its target, or evaluate the body.
  async function explainFailure(error) {
    try {
      const response=await fetch(url,{cache:'no-store',mode:'same-origin',redirect:'manual'});
      if (response.type==='opaqueredirect') return '离线脚本发生重定向，请为 ?chirpy_pwa=worker 保留原地址和查询参数。';
      if (response.status!==200) return '离线脚本返回 HTTP '+response.status+'，请检查代理和站点访问规则。';
      if (!/^(application|text)\/javascript\b/i.test(response.headers.get('Content-Type')||''))
        return '离线脚本未返回 JavaScript，请检查代理是否丢失查询参数或缓存了 HTML 页面。';
    } catch { return '无法读取本站离线脚本，请检查连接、证书和访问策略。'; }
    return error.name==='SecurityError'?'浏览器拒绝注册，请检查站点权限、作用域和内容安全策略。':
      '离线服务注册失败，请检查浏览器控制台、脚本内容和站点存储权限。';
  }

  function activated(reg) {
    const worker=reg.installing || reg.waiting || reg.active;
    if (!worker) return Promise.resolve(false);
    return new Promise(resolve=>{
      const finish=ok=>{
        clearTimeout(timer);
        worker.removeEventListener('statechange',check);
        resolve(ok);
      };
      const check=()=>{
        if (worker.state==='activated' || worker.state==='redundant') finish(worker.state==='activated');
      };
      const timer=setTimeout(()=>finish(false),10000);
      worker.addEventListener('statechange',check);
      check();
    });
  }

  async function run(op) {
    const workers=navigator.serviceWorker;
    const reg=await workers.getRegistration(scope.href);
    if (reg && !owned(reg)) return conflict;
    if (op==='register') {
      if (!offline) return missing;
      if (reg) return reg.active?'本浏览器已注册，无需重复操作。':'服务正在注册，请稍后查看状态。';
      const form=document.querySelector('#health form');
      const permission=await fetch(form.action,{method:'POST',mode:'same-origin',redirect:'error',
        body:new URLSearchParams({token:form.elements.token.value,operation:'register'})});
      if (!permission.ok || !permission.headers.get('Content-Type')?.startsWith('application/json'))
        return '登录或会话已失效，请刷新页面后重试。';
      if ((await permission.json()).offline!==true) return '离线模式已关闭，请刷新页面。';
      // Another tab may have registered during the permission check.
      const current=await workers.getRegistration(scope.href);
      if (current) return owned(current)?'服务状态已变更，请重新查看状态。':conflict;
      try {
        const added=await workers.register(url,{scope:scope.href,updateViaCache:'none'});
        if (!owned(added)) return conflict;
        const active=await activated(added);
        const latest=await workers.getRegistration(scope.href);
        if (latest && !owned(latest)) return conflict;
        if (active && latest?.active?.state==='activated')
          return '本浏览器已注册并激活。访问前台后将按需缓存静态资源。';
        return '尚未确认激活，请稍后查看状态，并核对离线模式和代理缓存。';
      } catch (error) { return explainFailure(error); }
    }
    if (op==='update') {
      if (!reg) return missing;
      await reg.update();
      if (!owned(reg)) return '服务已变更，未处理缓存。';
    }
    const clear=op==='clear';
    if (!reg && !clear) return missing;
    if (clear && !confirm('清空本机此目录的 Chirpy 静态缓存？下次访问将重新下载。')) return '已取消清理。';
    let count=0, size=0;
    const versions=[];
    for (const name of await caches.keys()) {
      const version=name.slice(prefix.length);
      if (!name.startsWith(prefix) || !/^[a-f0-9]{24}$/.test(version)) continue;
      versions.push(version);
      const cache=await caches.open(name);
      for (const key of await cache.keys()) {
        // Keep the cache object alive for an active worker.
        if (clear) await cache.delete(key);
        const item=await cache.match(key);
        if (!item) continue;
        count++;
        size+=(await item.arrayBuffer()).byteLength;
      }
    }
    const state=!reg?'未注册':reg.waiting?'有可用更新':reg.installing?(reg.active?'正在更新':'正在注册'):'已注册';
    return (clear?'已清理。':op==='update'?'已检查更新。':'')+state+'。缓存版本 '+(versions.join('、')||'无')+
      '，共 '+count+' 项，内容约 '+(size/1024).toFixed(1)+' KiB。';
  }
  for (const button of buttons) button.addEventListener('click',async()=>{
    buttons.forEach(item=>{ item.disabled=true; });
    output.textContent=button.dataset.operation==='register'?'正在注册本机服务…':'正在检查…';
    try { output.textContent=await run(button.dataset.operation); }
    catch { output.textContent='无法完成操作，请检查网络和浏览器存储权限。'; }
    finally { buttons.forEach(item=>{ item.disabled=false; }); }
  });
})();
