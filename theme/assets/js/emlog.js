// Runs before Chirpy's deferred page bundle. Only adapt the HTML produced by EMLOG.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  function element(name, classes = '', text = '') {
    const el = document.createElement(name);
    el.className = classes;
    if (text) el.textContent = text;
    return el;
  }

  function codeBlock(pre) {
    const code = $('code', pre);
    const language = ((code?.className || pre.className).match(/language-([\w+#-]+)/)?.[1] || 'plaintext').toLowerCase();
    if (language === 'mermaid') return;
    const source = (code || pre).textContent.replace(/\n$/, '');
    const block = element('div', 'language-' + language + ' highlighter-rouge');
    const header = element('div', 'code-header');
    const label = element('span');
    label.dataset.labelText = ({js:'JavaScript',javascript:'JavaScript',ts:'TypeScript',bash:'Shell',sh:'Shell',plaintext:'Text'})[language] || language;
    label.append(element('i','fas fa-code fa-fw small'));
    const copy = element('button');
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
    if (window.Prism && Object.hasOwn(Prism.languages, language) && typeof Prism.languages[language] === 'object') {
      const classes = {comment:'c', keyword:'k', string:'s', number:'m', function:'nf', operator:'o', boolean:'kc',
        property:'na', tag:'nt', builtin:'nb', variable:'nv', 'class-name':'nc', constant:'no', punctuation:'p', regex:'sr'};
      lines.innerHTML = Prism.highlight(source,Prism.languages[language],language);
      for (const token of lines.querySelectorAll('.token')) {
        const cls = classes[token.classList[1]];
        if (cls) token.classList.add(cls);
      }
    }
    cell.append(lines);
    row.append(gutter,cell);
    wrapper.append(table);
    highlight.append(wrapper);
    block.append(header,highlight);
    pre.replaceWith(block);
  }

  const content = $('main article > .content');
  if (content) {
    for (const h of content.querySelectorAll('h2,h3,h4,h5')) {
      if ($('.anchor', h)) continue;
      const slug = h.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-|-$/g,'') || 'section';
      if (!h.id) {
        let id = slug;
        for (let i = 1; document.getElementById(id); i++) id = slug + '-' + i;
        h.id = id;
      }
      const span = element('span','me-2');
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
    for (const img of content.querySelectorAll('img[src]')) {
      if (img.closest('picture,.img-link') || !/^https?:/i.test(img.src)) continue;
      let link = img.closest('a');
      if (!link) {
        link = element('a','popup');
        link.href = img.src;
        img.replaceWith(link);
        link.append(img);
      }
      img.loading = 'lazy';
      link.classList.add('img-link','shimmer');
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
    for (const box of content.querySelectorAll('blockquote')) {
      const p = $('p',box);
      const first = p?.firstChild;
      const marker = first?.nodeType === 3 && first.textContent.match(/^\[!(TIP|NOTE|IMPORTANT|WARNING|CAUTION)\]\s*/i);
      if (!marker) continue;
      const type = {TIP:'tip',NOTE:'info',IMPORTANT:'info',WARNING:'warning',CAUTION:'danger'}[marker[1].toUpperCase()];
      box.classList.add('prompt-'+type);
      first.textContent = first.textContent.slice(marker[0].length);
      if (first.nextSibling?.nodeName === 'BR') first.nextSibling.remove();
    }
  }

  const form = $('#commentform');
  if (form) {
    for (const button of document.querySelectorAll('[data-reply]')) button.onclick = () => {
      form.elements.pid.value = button.dataset.reply;
      $('#cancel-reply').hidden = false;
      form.elements.comment.focus();
    };
    $('#cancel-reply').onclick = () => {
      form.elements.pid.value = 0;
      $('#cancel-reply').hidden = true;
    };
  }

  const input = $('#search-input');
  const results = $('#search-results');
  let timer, active;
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
    results.replaceChildren();
  }
  $('#search-cancel').addEventListener('click',reset);
  input.addEventListener('input', () => {
    reset();
    const query = input.value.trim();
    if (!query) return;
    const url = new URL($('#avatar').href);
    url.searchParams.set('keyword',query);
    timer = setTimeout(async () => {
      active = new AbortController();
      try {
        const response = await fetch(url.href + '&chirpy_results=1', {signal:active.signal});
        const {data} = await response.json();
        if (!Array.isArray(data)) throw Error('Search unavailable');
        results.replaceChildren(...data.map(resultCard));
        if (!data.length) results.append($('#em-search-empty').content.cloneNode(true));
      } catch (e) {
        if (e.name !== 'AbortError') {
          const fallback = element('a','mt-5','查看站内搜索结果');
          fallback.href = url.href;
          results.replaceChildren(fallback);
        }
      }
    },180);
  });
})();
