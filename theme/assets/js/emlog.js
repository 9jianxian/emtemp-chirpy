// Runs before Chirpy's deferred page bundle. Only adapt the HTML produced by EMLOG.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  function element(name, classes = '', text = '') {
    const el = document.createElement(name);
    el.className = classes;
    if (text) el.textContent = text;
    return el;
  }

  // Use Chirpy's own Rouge palette, including the dark-mode overrides.
  const palette = {
    comment:'c', prolog:'cp', doctype:'cp', keyword:'k', atrule:'k', selector:'nt',
    string:'s', char:'s', 'attr-value':'s', 'template-string':'s', number:'m', function:'nf',
    operator:'o', boolean:'kc', property:'na', 'attr-name':'na', tag:'nt', builtin:'nb',
    variable:'nv', 'class-name':'nc', constant:'no', punctuation:'p', regex:'sr',
    symbol:'ss', namespace:'nn', identifier:'nx', important:'k', inserted:'gi', deleted:'gd'
  };

  function applyHighlight(lines, source, language) {
    const prism = window.Prism;
    const names = prism?.chirpy?.grammar;
    if (!names || !Object.hasOwn(names,language)) return;
    const id = names[language];
    if (id === 'plaintext' || !prism.languages[id]) return;
    try {
      const js = /^(javascript|typescript|jsx|tsx)$/.test(id);
      // Rouge separates identifiers from spaces. Keeping them in one text node
      // changes fractional glyph positions on Linux. Match only unclaimed text.
      const grammar = js ? {
        ...prism.languages[id], identifier:/[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*/u
      } : prism.languages[id];
      const html = prism.highlight(source,grammar,id);
      const result = element('span');
      result.innerHTML = html;
      if (result.textContent !== source) return;
      for (const token of result.querySelectorAll('.token')) {
        const kind = token.classList[1];
        // Rouge separates JS quote delimiters from the string token.
        if (kind === 'string' && !token.childElementCount && js) {
          const text = token.textContent;
          if (/^(['"])[\s\S]*\1$/.test(text)) {
            token.replaceWith(element('span','token dl',text[0]),
              element('span',text[0] === "'" ? 'token s1' : 'token s2',text.slice(1,-1)),
              element('span','token dl',text[0]));
            continue;
          }
        }
        let cls = palette[kind];
        if (kind === 'keyword' && /^(const|let|var)$/.test(token.textContent)) cls = 'kd';
        if (kind === 'punctuation' && (id === 'sass' || id === 'scss')) cls = 'o';
        // Prism's "tag" and "table" classes collide with site-wide layout rules.
        token.className = cls ? 'token '+cls : 'token';
      }
      lines.replaceChildren(...result.childNodes);
    } catch {
      // A failed grammar must not prevent plain text, copy or later components.
      lines.textContent = source;
    }
  }

  const lowCpu=document.currentScript.hasAttribute('data-low-cpu');
  const pendingCode=new Map();
  function highlight(lines) {
    const task=pendingCode.get(lines);
    if (!task) return;
    pendingCode.delete(lines);
    watchCode.unobserve(lines);
    task();
    if (!pendingCode.size) watchCode.disconnect();
  }
  const watchCode=lowCpu && window.IntersectionObserver && new IntersectionObserver(entries=>{
    for (const entry of entries) if(entry.isIntersecting) highlight(entry.target);
  },{rootMargin:'600px 0px'});
  if (watchCode) window.addEventListener('beforeprint',()=>pendingCode.forEach((_,el)=>highlight(el)));

  function codeBlock(pre) {
    const code = $('code', pre);
    const language = ((code?.className || pre.className).match(/language-([\w+#-]+)/)?.[1] || 'plaintext').toLowerCase();
    if (language === 'mermaid') return;
    const source = (code || pre).textContent.replace(/\n$/, '');
    const block = element('div', 'language-' + language + ' highlighter-rouge');
    const header = element('div', 'code-header');
    const label = element('span');
    const labels = window.Prism?.chirpy?.labels;
    label.dataset.labelText = labels && Object.hasOwn(labels,language) ? labels[language] :
      language.charAt(0).toUpperCase()+language.slice(1);
    label.title = label.dataset.labelText;
    label.append(element('i','fas fa-code fa-fw small'));
    const copy = element('button');
    copy.type = 'button';
    copy.setAttribute('aria-label', 'copy');
    copy.dataset.titleSucceed = '已复制！';
    copy.append(element('i','far fa-clipboard'));
    header.append(label, copy);
    const highlight = element('div','highlight');
    const wrapper = element('code');
    const table = element('table','rouge-table');
    const row = table.insertRow();
    const gutter = element('td','rouge-gutter gl');
    const numbers = source.split('\n').map((_,i) => i+1).join('\n');
    gutter.append(element('pre','lineno',numbers));
    const cell = element('td','rouge-code');
    const lines = element('pre','',source);
    if (watchCode) {
      pendingCode.set(lines,()=>applyHighlight(lines,source,language));
      watchCode.observe(lines);
    } else applyHighlight(lines,source,language);
    cell.append(lines);
    row.append(gutter,cell);
    wrapper.append(table);
    highlight.append(wrapper);
    block.append(header,highlight);
    pre.replaceWith(block);
  }

  const content = $('main article > .content');
  if (content) {
    const space=img=>{
      const clear=()=>img.removeAttribute('data-ch-space');
      if (img.complete) clear();
      else {
        img.addEventListener('load',clear,{once:true});
        img.addEventListener('error',clear,{once:true});
      }
    };
    for (const img of content.querySelectorAll('img[data-ch-space]')) space(img);
    for (const btn of content.querySelectorAll('button.ch-consent')) {
      const tpl=btn.nextElementSibling;
      if (!tpl?.matches('template[data-ch-media]')) continue;
      btn.addEventListener('click',event=>{
        event.preventDefault();
        const fragment=tpl.content;
        const media=fragment.querySelector('iframe,video,audio,img');
        if (!media) return;
        for (const el of fragment.querySelectorAll('img,iframe')) el.referrerPolicy='no-referrer';
        for (const el of fragment.querySelectorAll('img,iframe,video,audio,source,track')) {
          for (const key of ['poster','srcset','srcdoc','src']) {
            const attr='data-ch-wait-'+key;
            if (!el.hasAttribute(attr)) continue;
            el.setAttribute(key,el.getAttribute(attr));
            el.removeAttribute(attr);
          }
        }
        if (media.matches('video,audio,iframe')) prepareMedia(media);
        btn.replaceWith(fragment);
        tpl.remove();
        if (media.matches('img[src]') && document.querySelector('script[data-gallery]')) {
          prepareImage(media);
          // Article preparation and the common image listeners ship in separate bundles.
          media.dispatchEvent(new Event('chirpy:consent-image',{bubbles:true}));
        }
        if (media.hasAttribute('data-ch-space')) space(media);
        if (!media.matches('img')) media.focus({preventScroll:true});
      },{once:true});
    }
    for (const ref of content.querySelectorAll('sup > a.footnote-ref')) {
      ref.classList.add('footnote');
      ref.setAttribute('role','doc-noteref');
      ref.rel = 'footnote';
    }
    for (const notes of content.querySelectorAll('.footnotes')) {
      if (!$('a.footnote-backref',notes)) continue;
      notes.setAttribute('role','doc-endnotes');
      $(':scope > hr:first-child',notes)?.remove();
      for (const back of notes.querySelectorAll('a.footnote-backref')) {
        back.classList.add('reversefootnote');
        back.setAttribute('role','doc-backlink');
        back.setAttribute('aria-label','返回脚注引用');
        if (back.textContent === '↩') back.textContent = '↩\uFE0E';
      }
    }
    // Allocate both sequences before changing the DOM. Old links must never
    // take a name reserved by an explicit ID or a later GitHub-style heading.
    const current = new Map(), legacy = new Map(), headings = [];
    function uniqueId(slug, used) {
      const base = slug || 'section';
      let next = used.get(base) || 0;
      let id;
      do {
        id = next ? base + '-' + next : base;
        next++;
      } while (used.has(id) || document.getElementById(id));
      used.set(id, 1);
      used.set(base, next);
      return id;
    }
    for (const h of content.querySelectorAll('h2,h3,h4,h5,h6')) {
      if ($('.anchor', h)) continue;
      const text = h.textContent.trim().toLowerCase();
      // Strip punctuation without collapsing the spaces on either side.
      const id = h.id || uniqueId(text.replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu,'').replace(/ /g,'-'), current);
      const alias = !h.id && uniqueId(text.replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-|-$/g,''), legacy);
      headings.push({h,id,alias});
    }
    for (const {h,id,alias} of headings) {
      if (!h.id) h.id = id;
      const span = element('span','me-2');
      if (alias && !current.has(alias)) span.id = alias;
      span.append(...h.childNodes);
      const anchor = element('a','anchor text-muted');
      anchor.href = '#' + encodeURIComponent(h.id);
      anchor.append(element('i','fas fa-hashtag'));
      h.append(span,anchor);
    }
    for (const table of content.querySelectorAll('table')) {
      if (table.closest('.table-wrapper,.highlight')) continue;
      const wrap = element('div','table-wrapper');
      table.replaceWith(wrap);
      wrap.append(table);
    }
    // The source, sandbox, consent, controls and playback policy belong to the author.
    for (const media of content.querySelectorAll('video,audio,iframe')) prepareMedia(media);
    function prepareMedia(media) {
      if (media.closest('pre,code') || media.matches('.embed-audio,.embed-video')) return;
      const frame = media.tagName === 'IFRAME';
      if (frame && !media.hasAttribute('allowfullscreen') &&
          !media.matches('[src*="/embed/"],[src*="player.bilibili.com/"],[src*="player.vimeo.com/"]')) return;
      media.classList.add(media.tagName === 'AUDIO' ? 'embed-audio' : 'embed-video');
      if (!frame) media.classList.add('file');
      const width = Number(media.getAttribute('width'));
      const height = Number(media.getAttribute('height'));
      if (width>0 && height>0 && !media.style.aspectRatio && media.tagName!=='AUDIO')
        media.style.aspectRatio = width + '/' + height;
      if (media.tagName==='VIDEO' && !width && !media.style.aspectRatio) {
        const ratio = () => {
          if (media.videoWidth && media.videoHeight) media.style.aspectRatio=media.videoWidth+'/'+media.videoHeight;
        };
        media.addEventListener('loadedmetadata',ratio,{once:true});
        ratio();
      }
      const br=media.nextElementSibling;
      if (media.matches('p > :first-child') && br?.matches('br') && br.nextElementSibling?.matches('em:last-child') &&
          [...media.parentNode.childNodes].every(n=>n.nodeType!==3 || !n.data.trim())) br.remove();
    }
    for (const item of content.querySelectorAll('details')) {
      item.addEventListener('toggle',()=>document.dispatchEvent(new Event('scroll')));
    }
    for (const img of content.querySelectorAll('img[src]')) prepareImage(img);
    function prepareImage(img) {
      if (img.closest('picture,.img-link,pre,code,button') || !/^https?:/i.test(img.src)) return;
      // Parsedown keeps a standalone HTML image outside the following italic paragraph.
      // Restore Chirpy's caption structure without touching mixed prose or explicit links.
      if (img.parentElement===content && img.nextElementSibling?.matches('p')) {
        const caption=img.nextElementSibling;
        if (caption.firstElementChild?.matches('em:only-child') &&
            [...caption.childNodes].every(n=>n.nodeType!==3 || !n.data.trim()) &&
            (img.nextSibling===caption || (img.nextSibling?.nodeType===3 &&
              !img.nextSibling.data.trim() && img.nextSibling.nextSibling===caption))) {
          caption.prepend(img);
        }
      }
      let link = img.closest('a');
      if (!link) {
        link = element('a','popup');
        link.href = img.src;
        img.replaceWith(link);
        link.append(img);
      }
      if (!img.hasAttribute('loading')) img.loading = 'lazy';
      if (!img.hasAttribute('decoding')) img.decoding = 'async';
      link.classList.add('img-link','shimmer');
      // Parsedown inserts a line break before an italic caption. Chirpy
      // styles an adjacent <em> as the caption of a standalone image.
      const br = link.nextElementSibling;
      if (link.matches('p > a.popup:first-child') && br?.matches('br') &&
          br.nextElementSibling?.matches('em:last-child') &&
          [...link.parentNode.childNodes].every(n=>n.nodeType !== 3 || !n.data.trim())) br.remove();
      for (const cls of [...img.classList]) {
        if (/^(normal|left|right|light|dark|w-.*)$/.test(cls)) {
          link.classList.add(cls);
          img.classList.remove(cls);
        }
      }
    }
    for (const pre of content.querySelectorAll('pre')) {
      if (!pre.closest('.highlight,.mermaid')) codeBlock(pre);
    }
    for (const code of content.querySelectorAll('code')) {
      if (!code.closest('pre,.highlight')) code.classList.add('highlighter-rouge');
    }
  }

  // Keep the source of the cover, the lightbox target and the theme in sync.
  const retryEnabled=document.currentScript.hasAttribute('data-retry');
  const iconBase=new URL('../lib/fontawesome-free/css/extra.css',document.currentScript.src);
  if (!document.querySelector('link[href*="fontawesome-free/css/extra.css"]')) {
    const selector=':is(.fa,.far,.fas,.fab,.fa-solid,.fa-regular,.fa-brands)[class*="fa-"]';
    const icons=new MutationObserver(records=>{
      for(const record of records) for(const node of record.type==='attributes'?[record.target]:record.addedNodes) {
        if(node.nodeType!==1) continue;
        const candidates=node.matches(selector)?[node]:node.querySelectorAll(selector);
        for (const icon of candidates) {
          if(!icon.isConnected || getComputedStyle(icon).getPropertyValue('--fa')) continue;
          icons.disconnect();
          const delivery=window.chirpyDelivery;
          const file='assets/lib/fontawesome-free/css/extra.css';
          if(delivery?.sheet) delivery.sheet(file,delivery.root+file);
          else {
            const extra=document.createElement('link');
            extra.rel='stylesheet';
            extra.href=iconBase.href;
            document.head.append(extra);
          }
          return;
        }
      }
    });
    icons.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  }
  const dual = [];
  let thumbnails;
  function showThumbnail(img) {
    if (img.complete || !img.isConnected || !img.parentElement.classList.contains('shimmer')) return;
    const url = new URL(img.dataset.chThumb,document.baseURI);
    if (url.origin!==location.origin || !/\/content\/uploadfile\/\d{6}\/thum-[\w.-]+$/.test(url.pathname)) return;
    const box=img.parentElement;
    box.style.setProperty('--ch-thumb','url("'+url.href+'")');
    if (!img.hasAttribute('width') && /^\d+\/\d+$/.test(img.dataset.chRatio)) {
      box.style.setProperty('--ch-shape',img.dataset.chRatio);
      box.style.setProperty('--ch-width',img.dataset.chRatio.split('/')[0]+'px');
    }
    box.classList.add('ch-thumb');
  }
  for (const img of document.querySelectorAll('article :is(.preview-img,.img-link) > img:is([src],[data-ch-day])')) watchImage(img);
  document.addEventListener('chirpy:consent-image',({target})=>{
    if (target.matches?.('article .img-link > img[src]')) watchImage(target);
  });
  function watchImage(img) {
    const box = img.parentElement;
    const original = img.dataset.chDay ? new URL(img.dataset.chDay,document.baseURI).href : img.src;
    let preview,retry;
    function loaded() {
      retry?.remove();
      if (img.dataset.chThumb) {
        thumbnails?.unobserve(img);
        box.classList.remove('ch-thumb');
        for (const prop of ['--ch-thumb','--ch-shape','--ch-width']) box.style.removeProperty(prop);
      }
      preview?.remove();
      box.classList.remove('shimmer','ch-img-error');
      box.removeAttribute('data-alt');
      img.hidden = false;
    }
    function failed() {
      if (img.hasAttribute('data-ch-responsive') && img.hasAttribute('srcset')) {
        img.removeAttribute('data-ch-responsive');
        img.removeAttribute('sizes');
        img.removeAttribute('srcset');
        return;
      }
      if (img.dataset.chDark && img.src !== original) {
        img.src = original;
        if (box.matches('a.popup')) box.href = original;
        return;
      }
      loaded();
      box.classList.add('ch-img-error');
      box.dataset.alt = img.alt || '图片暂时无法加载';
      img.hidden = true;
      if (retryEnabled) {
        retry=element('button','post-tag ch-image-retry','重新加载图片');
        retry.type='button';
        retry.addEventListener('click',()=>{
          retry.remove();
          img.hidden=false;
          box.classList.remove('ch-img-error');
          box.classList.add('shimmer');
          img.src=original;
          if(box.matches('a.popup')) box.href=original;
        },{once:true});
        (box.closest('a') || box).after(retry);
      }
    }
    img.addEventListener('load',loaded);
    img.addEventListener('error',failed);
    if (img.dataset.chDark) {
      const swap = () => {
        const src = document.documentElement.dataset.bsTheme === 'dark' ? img.dataset.chDark : original;
        if (box.matches('a.popup') && box.getAttribute('href') !== src) box.href = src;
        if (img.getAttribute('src') !== src) img.src = src;
      };
      dual.push(swap);
      swap();
    }
    if (img.complete) {
      if (img.naturalWidth) loaded();
      else failed();
    } else if (img.dataset.chThumb && box.classList.contains('img-link')) {
      if ('IntersectionObserver' in window) {
        thumbnails ||= new IntersectionObserver(entries=>{
          for (const e of entries) if (e.isIntersecting) {
            thumbnails.unobserve(e.target);
            showThumbnail(e.target);
          }
        },{rootMargin:'320px 0px'});
        thumbnails.observe(img);
      } else showThumbnail(img);
    } else if (img.dataset.chLqip) {
      preview = element('span','ch-lqip');
      const url = new URL(img.dataset.chLqip,document.baseURI);
      preview.style.backgroundImage = 'url("' + url.href + '")';
      preview.style.backgroundPosition = img.style.objectPosition || 'center';
      box.append(preview);
    }
  }
  if (dual.length) new MutationObserver(()=>dual.forEach(swap=>swap()))
    .observe(document.documentElement,{attributes:true,attributeFilter:['data-bs-theme']});

  const folded = $('details.ch-comment-fold');
  if (folded) {
    const revealComment = () => {
      const target = document.getElementById(location.hash.slice(1));
      if (target && folded.contains(target) && !folded.open) {
        folded.open = true;
        target.scrollIntoView({block:'start'});
      }
    };
    revealComment();
    window.addEventListener('hashchange', revealComment);
  }
  const form = $('#comments #commentform');
  if (form) {
    // The floating back-to-top control can cover form fields on small screens.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry])=>form.classList.toggle('ch-in-view',entry.isIntersecting)).observe(form);
    }
    const cancel = $('#cancel-reply',form);
    const target = $('#reply-to',form);
    let activeReply;
    function setReply(button) {
      activeReply = button;
      form.elements.pid.value = button?.dataset.reply || '0';
      target.textContent = button ? '回复 ' + $('.ch-poster',button.closest('.ch-comment-head')).textContent : '';
      cancel.hidden = !button;
    }
    for (const button of document.querySelectorAll('#comments .ch-reply[data-reply]')) {
      button.addEventListener('click',()=>{
        setReply(button);
        form.elements.comment.focus();
      });
    }
    cancel.addEventListener('click',()=>{
      const button = activeReply;
      setReply(null);
      button?.focus();
    });
    form.addEventListener('keydown',event=>{
      if (event.key === 'Escape' && !event.isComposing && activeReply) cancel.click();
    });
    const refresh = $('#refresh-captcha',form);
    const captcha = $('#captcha',form);
    if (refresh && captcha) {
      refresh.hidden = false;
      captcha.alt = '评论验证码';
      refresh.addEventListener('click',()=>{
        const url = new URL(captcha.src);
        url.searchParams.set('_',Date.now());
        captcha.src = url.href;
        if (form.elements.imgcode) {
          form.elements.imgcode.value = '';
          form.elements.imgcode.focus();
        }
      });
    }
  }

  const input = $('#search-input');
  const results = $('#search-results');
  const cancel = $('#search-cancel');
  const trigger = $('#search-trigger');
  // On small screens the virtual keyboard may shrink only the visual viewport.
  // Scroll only while editing a field that has actually become obscured.
  if (window.visualViewport && (form || $('#ch-logpwd'))) {
    let frame;
    const fitEditor=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const field=document.activeElement;
        if (!field?.matches('#ch-logpwd,#commentform textarea,#commentform input') ||
            !matchMedia('(max-width: 991.98px)').matches || visualViewport.scale>1) return;
        const box=field.getBoundingClientRect();
        const top=visualViewport.offsetTop+56, bottom=visualViewport.offsetTop+visualViewport.height-12;
        if (bottom<=top || (box.top>=top && box.bottom<=bottom)) return;
        const offset=box.height>bottom-top || box.top<top ? box.top-top : box.bottom-bottom;
        scrollBy({top:offset,behavior:'instant'});
      });
    };
    visualViewport.addEventListener('resize',fitEditor);
      visualViewport.addEventListener('scroll',fitEditor,{passive:true});
    document.addEventListener('focusin',fitEditor);
  }
  if (window.visualViewport) {
    const sizeSearch = () => {
      if (!cancel.classList.contains('d-block')) {
        results.style.removeProperty('--ch-search-height');
        return;
      }
      results.style.setProperty('--ch-search-height',Math.max(96,window.visualViewport.height-64)+'px');
    };
    window.visualViewport.addEventListener('resize',sizeSearch);
    new MutationObserver(sizeSearch).observe(cancel,{attributes:true,attributeFilter:['class']});
  }
  const sidebar = $('#sidebar-trigger');
  const closeMenu = () => {
    if (document.body.hasAttribute('sidebar-display')) $('#mask').click();
  };
  sidebar.setAttribute('aria-controls','sidebar');
  sidebar.setAttribute('aria-expanded','false');
  new MutationObserver(()=>{
    const open = document.body.hasAttribute('sidebar-display');
    sidebar.setAttribute('aria-expanded',String(open));
    if (open) $('#sidebar nav a')?.focus({preventScroll:true});
  }).observe(document.body,{attributes:true,attributeFilter:['sidebar-display']});
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && !event.defaultPrevented && !$('dialog[open],.glightbox-container,.dropdown-menu.show')
        && document.body.hasAttribute('sidebar-display')) {
      closeMenu();
      sidebar.focus({preventScroll:true});
    }
  });
  const breakpoint = matchMedia('(min-width: 992px)');
  breakpoint.addEventListener('change',()=>{
    if (breakpoint.matches) closeMenu();
    if (cancel.classList.contains('d-block') || input.value) cancel.click();
  });
  let beforeSearch;
  function remember() {
    if (beforeSearch == null) beforeSearch = scrollY;
  }
  function restore() {
    if (beforeSearch == null) return;
    const y = beforeSearch;
    beforeSearch = null;
    requestAnimationFrame(()=>{ if (beforeSearch == null) scrollTo({top:y,behavior:'instant'}); });
  }
  trigger.addEventListener('click',()=>{closeMenu();remember();});
  results.setAttribute('aria-live','polite');
  results.setAttribute('aria-atomic','true');
  input.setAttribute('aria-controls',results.id);
  input.setAttribute('enterkeyhint','search');
  let timer, active, composing = false;
  function resultCard(post) {
    const fragment = $('#em-search-card').content.cloneNode(true);
    const a = $('h2 a',fragment);
    a.href = post.url;
    a.textContent = post.title;
    $('p',fragment).textContent = post.content;
    const meta = $('.post-meta',fragment);
    meta.replaceChildren();
    for (const [key,icon] of [['categories','far fa-folder'],['tags','fa fa-tag']]) {
      if (!post[key]) continue;
      const entry = element('div', key === 'categories' ? 'me-sm-4' : '');
      entry.append(element('i',icon + ' fa-fw'), post[key]);
      meta.append(entry);
    }
    return fragment;
  }
  function reset() {
    clearTimeout(timer);
    active?.abort();
    active = null;
    results.removeAttribute('aria-busy');
    results.replaceChildren();
  }
  function searchUrl(query) {
    const url = new URL($('#avatar').href);
    url.searchParams.set('keyword',query);
    return url;
  }
  function fullResults(url, label) {
    const link = element('a','mt-3 mb-4',label);
    link.href = url.href;
    const row = element('div','w-100 text-center mt-3 mb-4');
    row.append(link);
    return row;
  }
  cancel.addEventListener('click',()=>{
    restore();
    composing = false;
    input.value = '';
    reset();
  });
  input.addEventListener('keydown',event=>{
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const links = results.querySelectorAll('a[href]');
      if (!links.length) return;
      event.preventDefault();
      links[event.key==='ArrowDown'?0:links.length-1].focus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const query = input.value.trim();
      if (query) location.assign(searchUrl(query).href);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      const mobile = cancel.classList.contains('d-block');
      cancel.click();
      if (mobile) trigger.focus();
      else input.blur();
    }
  });
  results.addEventListener('keydown',event=>{
    if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      input.focus();
      return;
    }
    if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
    const links=[...results.querySelectorAll('a[href]')];
    const index=links.indexOf(event.target);
    if (index<0) return;
    event.preventDefault();
    (links[index+(event.key==='ArrowDown'?1:-1)] || input).focus();
  });
  input.addEventListener('compositionstart',()=>{ composing = true; reset(); });
  input.addEventListener('compositionend',()=>{
    composing = false;
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  // Run before Chirpy toggles its search overlay so spaces act like an empty query.
  input.addEventListener('input', event => {
    reset();
    if (composing || event.isComposing) return;
    const query = input.value.trim();
    if (!query) {
      input.value = '';
      if (!cancel.classList.contains('d-block')) restore();
      return;
    }
    remember();
    const url = searchUrl(query);
    timer = setTimeout(async () => {
      const request = active = new AbortController();
      results.setAttribute('aria-busy','true');
      const loading = setTimeout(()=>{
        if (active === request) results.replaceChildren(element('div','mt-5','正在搜索…'));
      },200);
      const timeout = setTimeout(()=>request.abort(),10000);
      try {
        const response = await fetch(url.href + '&chirpy_results=1', {signal:request.signal});
        if (!response.ok) throw Error('Search unavailable');
        const {code,data} = await response.json();
        if (active !== request) return;
        if (code !== 0 || !Array.isArray(data)) throw Error('Search unavailable');
        results.replaceChildren(...data.map(resultCard));
        if (data.length) results.append(fullResults(url,'查看全部搜索结果'));
        else results.append($('#em-search-empty').content.cloneNode(true));
      } catch {
        if (active === request) {
          results.replaceChildren(element('p','mt-5','暂时无法加载搜索结果'),fullResults(url,'查看站内搜索结果'));
        }
      } finally {
        clearTimeout(loading);
        clearTimeout(timeout);
        if (active === request) {
          active = null;
          results.removeAttribute('aria-busy');
        }
      }
    },280);
  },true);
})();
