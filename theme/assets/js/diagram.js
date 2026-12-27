// Optional, local Mermaid viewer. Keep the original SVG and the hidden
// source directly before it so Chirpy can redraw both on a theme change.
(() => {
  const body = document.querySelector('main article > .content');
  if (!body || typeof HTMLDialogElement === 'undefined') return;
  const makeButton = (label, icon, click) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',label);
    button.title = label;
    const glyph = document.createElement('i');
    glyph.className = 'fas fa-fw fa-' + icon;
    glyph.setAttribute('aria-hidden','true');
    button.append(glyph);
    button.addEventListener('click',click);
    return button;
  };
  function show(pre,trigger) {
    const source = pre.previousSibling;
    const svg = pre.querySelector('svg');
    if (!svg || !source?.querySelector?.('code.language-mermaid')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'ch-diagram';
    dialog.setAttribute('aria-label','放大图表');
    const toolbar = document.createElement('div');
    toolbar.className = 'ch-diagram-tools';
    const area = document.createElement('div');
    area.className = 'ch-diagram-scroll';
    area.tabIndex = 0;
    const size = document.createElement('output');
    const base = Math.max(svg.viewBox?.baseVal.width || 0,svg.getBoundingClientRect().width,320);
    let level = 1;
    const scale = delta => {
      level = Math.min(4,Math.max(.25,level+delta));
      area.style.setProperty('--diagram-width',Math.round(base*level)+'px');
      size.textContent = level*100+'%';
      minus.disabled = level === .25;
      plus.disabled = level === 4;
    };
    const minus = makeButton('缩小','minus',()=>scale(-.25));
    const plus = makeButton('放大','plus',()=>scale(.25));
    const close = makeButton('关闭图表','xmark',()=>dialog.close());
    toolbar.append(minus,size,plus,close);
    dialog.append(toolbar,area);
    const slot = document.createElement('div');
    slot.style.height = pre.getBoundingClientRect().height+'px';
    source.before(slot);
    area.append(source,pre);
    document.body.append(dialog);
    scale(0);
    dialog.addEventListener('keydown',event=>{
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === '+' || event.key === '=') scale(.25);
      if (event.key === '-') scale(-.25);
    });
    dialog.addEventListener('click',event=>{if (event.target===dialog) dialog.close();});
    dialog.addEventListener('close',()=>{
      slot.replaceWith(source,pre);
      dialog.remove();
      trigger.focus({preventScroll:true});
    },{once:true});
    dialog.showModal();
    area.focus();
  }
  const initialized = new WeakSet();
  function enhance() {
    for (const svg of body.querySelectorAll('pre.mermaid > svg')) {
      const pre = svg.parentElement;
      if (initialized.has(pre) || !pre.previousSibling?.querySelector?.('code.language-mermaid')) continue;
      initialized.add(pre);
      const trigger = makeButton('放大图表','expand',()=>show(pre,trigger));
      trigger.className = 'ch-diagram-trigger';
      trigger.setAttribute('aria-haspopup','dialog');
      pre.after(trigger);
    }
  }
  new MutationObserver(records=>{
    if (records.some(r=>r.target.matches?.('pre.mermaid') || [...r.addedNodes].some(n=>n.matches?.('pre.mermaid'))))
      enhance();
  }).observe(body,{childList:true,subtree:true});
  enhance();
})();
