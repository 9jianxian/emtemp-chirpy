(() => {
  'use strict';
  const config = JSON.parse(document.currentScript.dataset.chSettings);
  // The plugin caches the original markup when closing and reopening the editor.
  let lastSaved;
  window.jQuery(document).on('ajaxSuccess.chirpy',(event,xhr,request,data)=>{
    if(request.type!=='POST' || data?.code!==0 || data.template!==config.template ||
       new URL(request.url,location.href).searchParams.get('plugin')!=='tpl_options') return;
    const fields=Object.fromEntries(new URLSearchParams(request.data));
    if (Object.keys(config.defaults).every(key=>Object.hasOwn(fields,key))) lastSaved=fields;
  });
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const button = (label, action) => {
    const b = node('button', label, 'ch-action');
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  const url = (raw, library) => {
    let value = raw.trim();
    if (library && /^https:\/\/[^/]+\/.*\{commit\}/i.test(value)) value=value.replace('{commit}',config.commit);
    const pattern = library ? /^https:\/\/(?:[\w-]+\.)+[\w-]+(?::\d{1,5})?(?:\/[\w.@-]+)*\/?$/i :
      /^https:\/\/(?:[\w-]+\.)+[\w-]+(?::\d{1,5})?(?:\/[\w.-]+)*\/?$/i;
    try {
      if (value.length>256 || value.includes('..') || !pattern.test(value) || /\/\.(\/|$)/.test(value)
        || new URL(value).hostname.split('.').some(s=>!s || /_|^-|-$/.test(s))) return '';
      return value.replace(/\/?$/, '/');
    } catch { return ''; }
  };

  // Keep the raw, backwards-compatible rows editable. Only serialize intentional edits.
  function rowEditor(field, labels) {
    const raw = field.querySelector('textarea');
    const details = node('details'), list = node('div');
    details.append(node('summary','逐行编辑'),list);
    const choices = node('datalist');
    choices.id = field.id+'-choices';
    for (const icon of ['fas fa-link','fas fa-book','fas fa-house','fas fa-user','fas fa-envelope',
      'fas fa-folder-open','fas fa-tags','fas fa-calendar','fas fa-camera','fab fa-github','fab fa-weixin']) {
      choices.append(new Option(icon,icon));
    }
    function row(value='') {
      const wrap = node('div', '', 'ch-row'), parts=value.split('|');
      labels.forEach((name,i)=>{
        const input=node('input');
        input.placeholder=name;
        input.setAttribute('aria-label',name);
        input.value=parts[i]||'';
        if(i===labels.length-1) input.setAttribute('list',choices.id);
        wrap.append(input);
      });
      wrap.append(button('移除',()=>{
        wrap.remove();
        sync();
        raw.dispatchEvent(new Event('change',{bubbles:true}));
      }));
      list.append(wrap);
    }
    function sync() {
      raw.value=[...list.children].map(wrap=>[...wrap.querySelectorAll('input')].map(el=>el.value.trim()).join('|'))
        .filter(s=>s.replaceAll('|','')).join('\n');
    }
    function refresh() {
      list.replaceChildren();
      raw.value.split(/\r?\n/).filter(Boolean).forEach(row);
    }
    details.append(choices,button('添加一行',()=>{row();list.lastChild.firstChild.focus();}));
    list.addEventListener('change',sync);
    raw.addEventListener('input',refresh);
    raw.before(details);
    refresh();
  }

  function enhance(form) {
    if (form.dataset.chEditor || !form.querySelector('#ch_notice') ||
        new URL(form.action).searchParams.get('template')!==config.template) return;
    // tpl_options 4.2.13 skips its editorMap initialization on a preload hit,
    // then reads it from a delayed resize callback. Preserve existing editors.
    if (typeof window.editorMap==='undefined') window.editorMap=Object.create(null);
    form.dataset.chEditor='1';
    const keys=Object.keys(config.defaults);
    const box = key => form.querySelector('#'+key);
    const body = key => box(key).querySelector('.option-body');
    const input = key => box(key).querySelector('[name="'+key+'"]:not([type=hidden])');
    const value = key => {
      const field=input(key);
      if (field.type==='checkbox') return field.checked?'1':'0';
      if (field.type==='radio') return box(key).querySelector(':checked')?.value || config.defaults[key];
      return field.value;
    };
    const put = (key,v) => {
      const field=input(key);
      if (field.type==='checkbox') field.checked=v==='1';
      else if (field.type==='radio') {
        for(const radio of box(key).querySelectorAll('[type=radio]')) radio.checked=radio.value===v;
      } else {
        field.value=v;
        field.dispatchEvent(new Event('input'));
        const img=box(key).querySelector('.tpl-image-preview img');
        if (img && !v) img.removeAttribute('src');
      }
    };
    const toolbar=node('div','','ch-actions'), message=node('output');
    message.setAttribute('aria-live','polite');
    const save=()=>window.jQuery(form).trigger('submit');
    const reset=items=>{
      const changed=items.filter(k=>value(k)!==(k==='ch_assets'?'public':config.defaults[k]));
      if (!changed.length) {message.textContent='已是默认值';return;}
      const names=changed.map(k=>box(k).querySelector('.option-name').dataset.name);
      if (!confirm('恢复以下项目并保存？\n'+names.join('、')+
        (changed.some(k=>['ch_assets','ch_mirror','ch_static_host'].includes(k))?'\n请注意，默认公共资源会连接 jsDelivr。':''))) return;
      for (const k of changed) put(k,k==='ch_assets'?'public':config.defaults[k]);
      update();
      save();
    };
    toolbar.append(button('恢复本组',()=>{
      const visible=keys.find(k=>getComputedStyle(box(k)).display!=='none');
      if (visible) {
        const group=[...box(visible).classList].find(c=>c.startsWith('ch-'));
        reset(keys.filter(k=>box(k).classList.contains(group)));
      }
    }),
      button('恢复全部默认值',()=>reset(keys)),message);
    form.prepend(toolbar);

    for (const k of keys) {
      const wrap=box(k), name=wrap.querySelector('.option-name'), field=input(k);
      if(lastSaved) {
        put(k,lastSaved[k]);
        const img=wrap.querySelector('.tpl-image-preview img');
        if(img && lastSaved[k]) img.src=lastSaved[k];
      }
      const label=name.dataset.name;
      if (k==='ch_pwa_theme'||k==='ch_pwa_bg') {
        const swatch=node('input');
        swatch.type='color';
        swatch.setAttribute('aria-label',label+'取色器');
        const sync=()=>{swatch.value=/^#[0-9a-f]{6}$/i.test(field.value)?field.value:(k==='ch_pwa_bg'?'#ffffff':'#2a1e6b');};
        field.addEventListener('input',sync);
        swatch.addEventListener('change',event=>{
          event.stopPropagation();
          field.value=swatch.value;
          field.dispatchEvent(new Event('change',{bubbles:true}));
        });
        field.after(swatch);
        sync();
      }
      if(field.type==='checkbox') {
        // tpl_options emits an empty hidden value. Store explicit zero, including default-on switches.
        wrap.querySelector('input[type=hidden]').value='0';
        field.setAttribute('role','switch');
        field.setAttribute('aria-label',label);
        body(k).append(node('small','','ch-state'));
      } else if(field.type!=='radio') field.setAttribute('aria-label',label);
      if(['ch_default_cover','ch_share_image','ch_favicon','ch_touch_icon','ch_pwa_icon_192','ch_pwa_icon_512'].includes(k)
          && field.value.startsWith(config.site+'/')) field.value=field.value.slice(config.site.length);
      const restore=button('恢复默认',()=>reset(k.startsWith('ch_lazy_')?[k,k.replace('_lazy_','_click_')]:[k]));
      restore.setAttribute('aria-label','恢复默认 · '+label);
      name.append(restore);
    }
    const sync=[];
    function asSelect(k, search) {
      const select=node('select');
      select.setAttribute('aria-label',box(k).querySelector('.option-name').dataset.name);
      for (const radio of box(k).querySelectorAll('input[type=radio]')) {
        select.append(new Option(radio.nextElementSibling.textContent,radio.value));
        radio.parentElement.hidden=true;
      }
      if(search) {
        const filter=node('input');
        filter.type='search';
        filter.placeholder='搜索页面';
        filter.setAttribute('aria-label','搜索页面');
        filter.oninput=()=>{for(const opt of select.options) opt.hidden=opt.value!=='0' && !opt.text.includes(filter.value.trim());};
        filter.onchange=e=>e.stopPropagation();
        body(k).append(filter);
      }
      body(k).append(select);
      select.onchange=()=>put(k,select.value);
      sync.push(()=>{select.value=value(k);});
    }
    asSelect('ch_about',true);
    asSelect('ch_toc_depth');
    for (const [type,title] of [['math','MathJax 公式'],['diagrams','Mermaid 图表']]) {
      const lazy='ch_lazy_'+type, click='ch_click_'+type;
      const select=node('select');
      select.setAttribute('aria-label',title+'加载方式');
      for(const label of ['正常加载','接近时加载','点击后加载']) select.append(new Option(label,String(select.length)));
      body(lazy).querySelector('.check-switch').hidden=true;
      body(lazy).querySelector('.ch-state').hidden=true;
      box(lazy).querySelector('.option-name').firstChild.textContent=title+'加载方式';
      box(click).classList.add('ch-combined');
      body(lazy).append(select);
      select.onchange=()=>{
        put(lazy,select.value==='1'?'1':'0');
        put(click,select.value==='2'?'1':'0');
      };
      sync.push(()=>{select.value=value(click)==='1'?'2':value(lazy);});
    }
    rowEditor(box('ch_links'),['名称','完整网址','图标']);
    rowEditor(box('ch_icons'),['菜单名','图标']);
    for(const [k,target,label] of [['ch_perf_panel','performance','前往性能优化'],['ch_cache_panel','cache','前往缓存管理']]) {
      const link=node('a',label);
      link.href='index.php?chirpy_'+target+'=1';
      body(k).append(link);
      sync.push(()=>{link.hidden=value(k)!=='1';});
    }
    for(const [k,values] of [['ch_cache_ttl',[5,30,120]],['ch_related_slots',[64,256,1024]]]) {
      for(const n of values) body(k).append(button(String(n),()=>{put(k,String(n));update();save();}));
    }
    const template='https://cdn.jsdelivr.net/gh/cotes2020/chirpy-static-assets@{commit}/';
    input('ch_mirror').placeholder=template;
    const effective=node('output','','ch-effective'), test=node('a','打开示例文件 ↗');
    test.target='_blank';
    test.rel='noopener noreferrer';
    body('ch_assets').append(effective,test);
    const auto=box('ch_assets').querySelector('[value=cdn]');
    auto.parentElement.hidden=true;
    function active(k,show) {
      box(k).classList.toggle('ch-inactive',!show);
    }
    function update() {
      if (value('ch_assets')==='cdn') put('ch_assets',value('ch_static_host').trim()?'hosted':'public');
      for (const render of sync) render();
      const mode=value('ch_assets');
      const restricted=value('ch_privacy')==='1' || value('ch_csp')==='2';
      const local=config.local || restricted || mode==='local', pub=mode==='public';
      active('ch_mirror',!local && pub);
      active('ch_static_host',!local && !pub);
      active('ch_cdn_memory',!local);
      active('ch_icons',value('ch_navigation')==='1');
      active('ch_intro',value('ch_about')==='0');
      for (const key of Object.keys(config.defaults).filter(k=>k.startsWith('ch_pwa_'))) active(key,value('ch_pwa')!=='0');
      for (const key of ['ch_pwa_theme','ch_pwa_bg']) {
        const el=input(key);
        el.maxLength=7;
        el.setCustomValidity(value('ch_pwa')==='0'||!el.value||/^#[0-9a-f]{6}$/i.test(el.value)?'':'请填写 # 和六位十六进制颜色');
      }
      active('ch_click_media',value('ch_privacy')!=='1');
      const gallery=value('ch_viewer')==='enhanced';
      active('ch_viewer_caption',gallery);
      for (const key of ['ch_viewer_max','ch_viewer_download']) active(key,gallery || value('ch_diagram_zoom')==='1');
      for(const key of ['ch_notice','ch_notice_url','ch_notice_footer']) active(key,value('ch_cc')==='custom');
      active('ch_related_slots',value('ch_related_cache')==='1');
      const caching=value('ch_related_cache')==='1' || value('ch_tag_cache')==='1';
      for(const key of ['ch_cache_epoch','ch_cache_ttl']) active(key,caching);
      const base=pub?url(value('ch_mirror').trim()||template,true):url(value('ch_static_host'),false);
      effective.textContent=config.local?'配置文件已强制仅本站':restricted?'隐私或内容安全策略强制仅本站':local?'仅本站':base?'公开页面使用 '+base:'地址无效，当前回退本站';
      test.hidden=local || !base;
      test.href=base+(pub?'dayjs/dayjs.min.js':'release.json');
      for(const k of keys) {
        const state=box(k).querySelector('.ch-state');
        if(state) state.textContent=value(k)==='1'?'已开启':'已关闭';
      }
      input('ch_mirror').setCustomValidity(!local && pub && !base?'请输入有效的 HTTPS 公共库目录':'');
      input('ch_static_host').setCustomValidity(!local && !pub && !base?'请填写完整静态包的 HTTPS 目录':'');
      const href=value('ch_notice_url').trim();
      let valid=!href || value('ch_cc')!=='custom';
      if(!valid) try {
        const u=new URL(href);
        valid=/^https:\/\//i.test(href) && !u.username && !u.password && !/[\\\s]/.test(href);
      } catch {}
      input('ch_notice_url').setCustomValidity(valid?'':'声明链接需要完整的 HTTPS 地址');
      const invalid=keys.find(k=>!box(k).classList.contains('ch-inactive') && !input(k).validity.valid);
      message.textContent=invalid?'未保存 · '+box(invalid).querySelector('.option-name').dataset.name+' · '+input(invalid).validationMessage:'';
      return !invalid;
    }
    // The plugin auto-submits every change through jQuery's delegated handler.
    window.jQuery(form).on('submit',e=>{if(!update()){e.stopPropagation();e.preventDefault();}});
    form.addEventListener('change',update);
    form.addEventListener('input',e=>{if(['ch_mirror','ch_static_host','ch_notice_url','ch_pwa_theme','ch_pwa_bg'].includes(e.target.name)) update();});
    update();
    const current=location.hash.slice(1);
    if (['ch-scale','ch-speed','ch-cdn'].includes(current))
      form.closest('.vtpl-wrapper').querySelector('li[onclick*="'+current+'"]')?.click();
  }
  const scan=()=>document.querySelectorAll('form.tpl-options-form:not([data-ch-editor])').forEach(enhance);
  new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
  scan();
})();
