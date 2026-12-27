(() => {
  const panel=document.querySelector('#ch-browser');
  const output=panel.querySelector('[role=status]');
  const scope=new URL(panel.dataset.scope,location.href);
  const url=new URL('?chirpy_pwa=worker',scope).href;
  const prefix='chirpy-emlog:'+encodeURIComponent(scope.pathname)+':';
  const buttons=[...panel.querySelectorAll('button')];
  const owned=reg=>reg.scope===scope.href && [reg.installing,reg.waiting,reg.active]
    .filter(Boolean).every(worker=>worker.scriptURL===url);
  async function run(op) {
    if (!window.isSecureContext || !navigator.serviceWorker || scope.origin!==location.origin ||
        !scope.pathname.endsWith('/') || scope.search || scope.hash) return '当前环境无法访问本站服务。';
    const reg=await navigator.serviceWorker.getRegistration(scope.href);
    if (reg && !owned(reg)) return '已有其他服务接管此目录，未执行操作。';
    if (op==='update') {
      if (!reg) return '尚未注册。请先访问公开首页。';
      await reg.update();
      if (!owned(reg)) return '服务已变更，未处理缓存。';
    }
    const clear=op==='clear';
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
    const state=!reg?'未注册':reg.waiting?'有可用更新':reg.installing?'正在更新':'已注册';
    return (clear?'已清理。':op==='update'?'已检查更新。':'')+state+'。缓存版本 '+(versions.join('、')||'无')+
      '，共 '+count+' 项，内容约 '+(size/1024).toFixed(1)+' KiB。';
  }
  for (const button of buttons) button.addEventListener('click',async()=>{
    buttons.forEach(item=>{ item.disabled=true; });
    try { output.textContent=await run(button.dataset.operation); }
    catch { output.textContent='无法完成操作，请检查网络和浏览器存储权限。'; }
    finally { buttons.forEach(item=>{ item.disabled=false; }); }
  });
})();
