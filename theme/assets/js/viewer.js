// Only the open dialog owns wheel and pointer gestures. Article scrolling stays native.
(() => {
  const options=document.currentScript.dataset;
  if (!window.HTMLDialogElement?.prototype.showModal) return;
  const limit=Number(options.limit)||8;
  const clip=(n,a,b)=>Math.max(a,Math.min(n,b));
  const el=(tag,cls,parent)=>{
    const node=document.createElement(tag);
    node.className=cls;
    parent.append(node);
    return node;
  };
  function button(parent,label,icon,action,cls='') {
    const b=el('button',cls,parent);
    b.type='button';
    b.title=label;
    b.setAttribute('aria-label',label);
    b.textContent=icon;
    b.addEventListener('click',action);
    return b;
  }

  // Work in CSS pixels relative to the center of the visible surface.
  function viewport(area,layer,output,step,vector) {
    let w=0,h=0,base=1,x=0,y=0,z=1,lastTouch=-Infinity;
    let width=0,height=0,gesture,tap;
    const pointers=new Map();
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    function draw() {
      const dx=Math.max(0,(width*base*z-w)/2), dy=Math.max(0,(height*base*z-h)/2);
      x=clip(x,-dx,dx);
      y=clip(y,-dy,dy);
      layer.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+(base*z)+')';
      area.classList.toggle('ch-movable',dx>0 || dy>0);
      const value=Math.round(z*100)+'%';
      if (output.textContent!==value) output.textContent=value;
    }
    function resize() {
      if (!width || !area.clientWidth || !area.clientHeight) return;
      const old=base;
      w=area.clientWidth;
      h=area.clientHeight;
      // Give small vector diagrams enough room for labels. Do not upscale bitmap previews.
      base=Math.min(vector?2:1,w/width,h/height);
      x*=base/old;
      y*=base/old;
      draw();
    }
    function reset() {
      x=y=0;
      z=1;
      draw();
    }
    function setSize(a,b) {
      if (!(a>0 && b>0)) return;
      width=a;
      height=b;
      layer.style.width=a+'px';
      layer.style.height=b+'px';
      resize();
    }
    function scale(next,point={x:0,y:0},anchor=point) {
      if (!width) return;
      const level=clip(next,.25,limit);
      x=point.x-(anchor.x-x)*level/z;
      y=point.y-(anchor.y-y)*level/z;
      z=level;
      draw();
    }
    const zoom=amount=>scale(z+amount);
    const move=(a,b)=>{x+=a;y+=b;draw();};
    const local=e=>{
      const rect=area.getBoundingClientRect();
      return {x:e.clientX-rect.left-w/2,y:e.clientY-rect.top-h/2};
    };
    const toggle=point=>z>1?reset():scale(2,point);
    const pair=()=>{
      const [a,b]=pointers.values();
      return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,distance(a,b))}:a;
    };
    area.addEventListener('wheel',e=>{
      if (!width || !e.deltaY) return;
      e.preventDefault();
      const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?h:1);
      scale(z*Math.exp(clip(-dy*(e.ctrlKey ? .01 : .002),-.65,.65)),local(e));
    },{passive:false});
    area.addEventListener('dblclick',e=>{
      if (performance.now()-lastTouch>450 && e.pointerType!=='touch') toggle(local(e));
    });
    area.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !width || pointers.size>=2) return;
      area.setPointerCapture(e.pointerId);
      const pt=local(e);
      pointers.set(e.pointerId,pt);
      gesture={start:pt,at:performance.now(),multi:pointers.size>1,drag:false};
      if (gesture.multi) tap=null;
    });
    area.addEventListener('pointermove',e=>{
      if (!pointers.has(e.pointerId)) return;
      const prev=pair(), pt=local(e);
      pointers.set(e.pointerId,pt);
      const next=pair();
      if (distance(pt,gesture.start)>6) gesture.drag=true;
      if (pointers.size===2) scale(z*next.d/prev.d,next,prev);
      else if (gesture.drag || gesture.multi) move(next.x-prev.x,next.y-prev.y);
    });
    function end(e) {
      if (!pointers.delete(e.pointerId) || pointers.size || !gesture) return;
      const {start,at,multi,drag}=gesture;
      gesture=null;
      if (multi || e.type!=='pointerup') {tap=null;return;}
      const pt=local(e), dx=pt.x-start.x, dy=pt.y-start.y, now=performance.now();
      if (drag || distance(pt,start)>8) {
        tap=null;
        if (z<=1 && Math.abs(dx)>55 && Math.abs(dx)>1.5*Math.abs(dy)) step(dx<0?1:-1);
      } else if (e.pointerType==='touch' && now-at<350) {
        lastTouch=now;
        if (tap && now-tap.at<320 && distance(tap,pt)<32) {toggle(pt);tap=null;}
        else tap={...pt,at:now};
      }
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) area.addEventListener(type,end);
    const observer=new ResizeObserver(resize);
    observer.observe(area);
    return {
      setSize,reset,zoom,
      fit(axis) {
        if (!width) return;
        x=y=0;
        scale(axis==='w'?w/(width*base):axis==='h'?h/(height*base):1/base);
      },
      arrow:(dx,dy)=>dx && z<=1?step(dx):move(-dx*64,-dy*64),
      clear() { pointers.clear();gesture=tap=null;width=height=0;reset(); },
      dispose:()=>observer.disconnect()
    };
  }

  function downloadSvg(svg) {
    const copy=svg.cloneNode(true);
    // Export only a static drawing. Never serialize the hidden source or the page.
    for (const node of copy.querySelectorAll('script,iframe,object,embed,image,audio,video,link,form,animate,animateTransform,animateMotion,set,foreignObject script,feImage')) node.remove();
    const external=/@import|url\s*\(\s*["']?(?!#)[^"')\s]/i;
    for (const style of copy.querySelectorAll('style')) if (external.test(style.textContent)) style.remove();
    for (const node of [copy,...copy.querySelectorAll('*')]) {
      for (const attr of [...node.attributes]) {
        if (/^on|^(?:src|srcset|href|poster|action|data|background)$/i.test(attr.localName) || external.test(attr.value)) {
          node.removeAttributeNode(attr);
        }
      }
    }
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='mermaid.svg';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  let active;
  function open(trigger,group,pre) {
    if (active) return;
    const dialog=active=el('dialog','ch-viewer',document.body);
    dialog.id=pre?'ch-diagram':'ch-gallery';
    dialog.setAttribute('aria-label',pre?'放大图表':'图片查看器');
    const screen=el('div','ch-screen',dialog);
    const bar=el('div','ch-viewer-bar',screen);
    const count=el('span','ch-counter',bar);
    const area=el('div','ch-stage',screen);
    area.tabIndex=0;
    area.setAttribute('aria-label','滚轮或双指缩放，拖动平移，按 0 复位');
    const layer=el('div','ch-canvas',area);
    const foot=el('div','ch-viewer-foot',screen);
    const caption=el('div','ch-caption',foot);
    const tools=el('div','ch-tools',foot);
    const output=document.createElement('output');
    let index=group.indexOf(trigger), slot,source,redraw,origin,hideTimer;
    const view=viewport(area,layer,output,step,!!pre);
    const previous=button(screen,'上一张','‹',()=>step(-1),'ch-prev');
    const next=button(screen,'下一张','›',()=>step(1),'ch-next');
    const download=button(bar,'下载原图','↓',()=>{
      if (pre) {
        const svg=pre.querySelector('svg');
        if (svg) downloadSvg(svg);
      } else if (origin && new URL(origin.href).origin===location.origin) {
        const link=document.createElement('a');
        link.download='';
        link.href=origin.href;
        link.click();
      }
    });
    if (pre) {
      download.setAttribute('aria-label','下载图表 SVG');
      download.title='下载图表 SVG';
    }
    download.hidden=options.download===undefined;
    const full=button(bar,'全屏','⛶',async()=>{
      try {
        if (document.fullscreenElement===screen) await document.exitFullscreen();
        else await screen.requestFullscreen();
      } catch { full.hidden=true; }
    });
    full.hidden=!document.fullscreenEnabled || !screen.requestFullscreen;
    screen.addEventListener('fullscreenchange',()=>{
      full.setAttribute('aria-label',full.title=document.fullscreenElement===screen?'退出全屏':'全屏');
    });
    button(bar,pre?'关闭图表':'关闭图片','×',()=>dialog.close());
    button(tools,'缩小','−',()=>view.zoom(-.25));
    tools.append(output);
    button(tools,'放大','+',()=>view.zoom(.25));
    button(tools,'适应窗口','⟲',view.reset);
    button(tools,'适应宽度','↔',()=>view.fit('w'));
    button(tools,'适应高度','↕',()=>view.fit('h'));
    button(tools,'原始尺寸','1:1',()=>view.fit('original'));
    const retry=button(screen,'重试加载原图','重新加载',()=>show(index),'ch-retry');
    retry.hidden=true;
    function show(i) {
      index=i;
      origin=group[i];
      const thumbnail=origin.querySelector('img');
      count.textContent=(i+1)+' / '+group.length;
      previous.hidden=i===0;
      next.hidden=i===group.length-1;
      download.hidden=options.download===undefined || new URL(origin.href).origin!==location.origin;
      const label=origin.nextElementSibling?.matches('em,figcaption')?origin.nextElementSibling:
        origin.closest('figure')?.querySelector('figcaption');
      caption.textContent=options.caption===undefined?'':(label?.textContent.trim() || thumbnail.alt);
      view.clear();
      layer.replaceChildren();
      retry.hidden=true;
      if (thumbnail.naturalWidth && thumbnail.currentSrc && thumbnail.currentSrc!==origin.href) {
        const preview=el('img','ch-preview',layer);
        preview.alt='';
        preview.src=thumbnail.currentSrc;
        view.setSize(thumbnail.naturalWidth,thumbnail.naturalHeight);
      }
      const photo=el('img','ch-original',layer);
      photo.alt=thumbnail.alt;
      photo.draggable=false;
      photo.referrerPolicy='no-referrer';
      photo.onload=()=>{
        if (!photo.isConnected) return;
        view.setSize(photo.naturalWidth,photo.naturalHeight);
        photo.classList.add('ch-loaded');
      };
      photo.onerror=()=>{
        if (!photo.isConnected) return;
        retry.hidden=false;
        download.hidden=true;
      };
      photo.src=origin.href;
    }
    function step(delta) {
      if (!pre && group[index+delta]) show(index+delta);
    }
    function wake() {
      dialog.classList.remove('ch-quiet');
      clearTimeout(hideTimer);
      hideTimer=setTimeout(()=>dialog.classList.add('ch-quiet'),2600);
    }
    for (const type of ['pointerdown','pointermove','keydown','wheel','focusin']) dialog.addEventListener(type,wake,{passive:true});
    dialog.addEventListener('keydown',e=>{
      if (e.ctrlKey||e.metaKey||e.altKey) return;
      const keys={'+':()=>view.zoom(.25),'=':()=>view.zoom(.25),'-':()=>view.zoom(-.25),'0':view.reset,
        ArrowLeft:()=>view.arrow(-1,0),ArrowRight:()=>view.arrow(1,0),
        ArrowUp:()=>view.arrow(0,-1),ArrowDown:()=>view.arrow(0,1)};
      if (Object.hasOwn(keys,e.key)) { e.preventDefault(); keys[e.key](); }
    });
    dialog.addEventListener('close',()=>{
      clearTimeout(hideTimer);
      redraw?.disconnect();
      view.dispose();
      if (pre) slot.replaceWith(source,pre);
      dialog.remove();
      active=null;
      trigger.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    if (pre) {
      previous.hidden=next.hidden=true;
      source=pre.previousSibling;
      slot=document.createElement('div');
      slot.style.height=pre.getBoundingClientRect().height+'px';
      source.before(slot);
      layer.append(source,pre);
      const size=()=>{
        const svg=pre.querySelector('svg');
        if (!svg) return;
        const rect=svg.viewBox.baseVal;
        view.setSize(rect.width || svg.clientWidth,rect.height || svg.clientHeight);
      };
      redraw=new MutationObserver(size);
      redraw.observe(pre,{childList:true});
      size();
    } else show(index);
    area.focus({preventScroll:true});
    wake();
  }

  if (options.gallery!==undefined) document.addEventListener('click',e=>{
    if (e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link=e.target.closest('a.popup[href]');
    if (!link) return;
    const group=[...document.querySelectorAll('a.popup[href]')].filter(a=>
      a.querySelector('img') && !a.hasAttribute('download') && /^https?:$/.test(a.protocol) &&
      a.getClientRects().length && getComputedStyle(a).visibility!=='hidden');
    if (!group.includes(link)) return;
    e.preventDefault();
    open(link,group);
  });
  const body=document.querySelector('main article > .content');
  if (!body || options.diagram===undefined) return;
  const initialized=new WeakSet();
  function enhance() {
    for (const pre of body.querySelectorAll('pre.mermaid')) {
      if (initialized.has(pre) || !pre.querySelector('svg') || !pre.previousSibling?.querySelector?.('code.language-mermaid')) continue;
      initialized.add(pre);
      const trigger=button(body,'放大图表','',()=>open(trigger,[],pre),'ch-diagram-trigger');
      trigger.setAttribute('aria-haspopup','dialog');
      el('i','fas fa-fw fa-expand',trigger).setAttribute('aria-hidden','true');
      pre.after(trigger);
    }
  }
  new MutationObserver(records=>{
    if (records.some(r=>r.target.matches?.('pre.mermaid') || [...r.addedNodes].some(n=>n.matches?.('pre.mermaid')))) enhance();
  }).observe(body,{childList:true,subtree:true});
  enhance();
})();
