import fs from 'node:fs';
import { Liquid } from 'liquidjs';
import { parse } from 'yaml';
import { once, bind, home, post, item, link, paginator, collections } from './bindings.mjs';

const guard = "<?php if (!defined('EMLOG_ROOT')) { exit('error!'); } ?>\n";
const normalize = s => s.replaceAll('include_cached ', 'include ').replaceAll('.[tab_name]', '[tab_name]');
const strip = s => s.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/^---\n---\n/, '');

export function compile(src, out, theme) {
  const read = file => {
    const s = fs.readFileSync(src + '/' + file,'utf8').replaceAll('\r\n','\n');
    if (s.includes('<?')) throw Error('Unexpected PHP in ' + file);
    return s;
  };
  const data = name => parse(read('_data/' + name + '.yml'));
  const layout = name => read('_layouts/' + name + '.html');
  const include = name => read('_includes/' + name + '.html');
  const front = text => parse(text.split('---\n')[1]);
  const dir = src + '/partials';
  fs.mkdirSync(dir);
  fs.mkdirSync(out + '/views');
  const write = (name, text) => fs.writeFileSync(dir + '/' + name + '.html', normalize(text));
  const engine = new Liquid({partials:dir, dynamicPartials:false, jekyllInclude:true, strictFilters:true});
  const locale = data('locales/zh-CN');
  const origin = data('origin/basic');
  const tabs = fs.readdirSync(src + '/_tabs').filter(f => f.endsWith('.md')).map(file => {
    const key = file.slice(0,-3);
    const {order, icon} = front(read('_tabs/' + file));
    if (!['categories','archives','tags','about'].includes(key)) throw Error('New tab: ' + key);
    return {key, order, icon, title:locale.tabs[key]};
  }).sort((a,b)=>a.order-b.order);
  const path = "<?= ch_e(TEMPLATE_URL) ?>";
  const blog = "<?= ch_e(BLOG_URL) ?>";
  const site = {
    theme:'jekyll-theme-chirpy', title:'<?= ch_e($name) ?>', tagline:'<?= ch_e($tagline) ?>',
    lang:'zh-CN', toc:true, assets:{self_host:{enabled:true}}, avatar:'<?= ch_e($avatar) ?>',
    social:{links:[blog], name:'<?= ch_e($owner) ?>'},
    data:{locales:{'zh-CN':locale}, contact:data('contact'), share:data('share'), origin:{basic:origin}},
    baseurl:'', pwa:{enabled:false}
  };
  engine.registerFilter('relative_url', s => {
    if (s === '/') return blog;
    if (s === '/feed.xml') return blog + 'rss.php';
    if (s === 'categories/' || s === 'tags/') return blog + '?chirpy=' + s.slice(0,-1);
    if (s.startsWith('/assets/')) return path + s.slice(1);
    return s;
  });
  engine.registerFilter('xml_escape', value => value);
  engine.registerFilter('markdownify', value => value);
  engine.registerFilter('uri_escape', () => '<?= $shareTitle ?>');
  engine.registerFilter('absolute_url', () => '<?= $shareUrl ?>');
  engine.registerFilter('url_encode', value => value);
  engine.registerFilter('date_to_xmlschema', value => "<?= date('c', " + value + ") ?>");
  engine.registerFilter('date', (value, pattern) => {
    if (value === 'now') return "<?= ch_e($years) ?>";
    if (pattern === '%s') return "<?= (int)" + value + " ?>";
    return "<?= date('Y/m/d', " + value + ") ?>";
  });
  engine.registerFilter('number_of_words', value => value === '阅读' ? 2 : 180);
  const context = {site, theme, jekyll:{environment:'production'}, type:'basic', lang:site.lang,
    post:item, tab:{...link('tab'),icon:"<?= ch_e($tab['icon']) ?>"}, tag:link('tag'), category:link('category')};
  const render = (text, vars = {}) => engine.parseAndRenderSync(normalize(text), {...context,...vars});
  for (const name of ['origin-type','lang','favicons','jsdelivr-combine','search-results','datetime',
    'post-summary','post-edit']) write(name,include(name));
  let sharing = once(include('post-sharing'), '<a href="{{ link }}"',
    '<?php if (ch_option("share_{{ share.type | downcase }}") !== "0"): ?><a href="{{ link }}"');
  sharing = once(sharing, '</a>', '</a><?php endif; ?>');
  sharing = once(sharing, '<button\n      id="copy-link"', `<?php require View::getView('sharing'); ?>
    <button
      id="copy-link"`);
  write('post-sharing', sharing);
  const trigger = '<button type="button" id="search-trigger"';
  let topbar = once(include('topbar'),'<span>{{ site.data.locales[include.lang].tabs.home | capitalize }}</span>',
    `<?php if ($section !== ''): ?><span><a href="${blog}">{{ site.data.locales[include.lang].tabs.home }}</a></span>
      <?php if ($section === '归档'): ?><span><a href="${blog}?chirpy=archives"><?= ch_e($section) ?></a></span><?php endif; ?>
      <span><?= ch_e($title) ?></span><?php else: ?><span>{{ site.data.locales[include.lang].tabs.home | capitalize }}</span><?php endif; ?>`);
  topbar = once(topbar,'{{- site.data.locales[include.lang].title | default: site.title -}}',
    "<?= ch_e($section !== '' ? $section : $name) ?>");
  write('topbar',once(topbar,trigger,
    '<?php if ($widgetHtml !== ""): ?><button type="button" id="ch-widget-trigger" class="btn btn-link" aria-label="打开边栏" aria-haspopup="dialog" aria-expanded="false"><i class="fas fa-list fa-fw" aria-hidden="true"></i></button><?php endif; ?>' + trigger));
  write('post-paginator',paginator(include('post-paginator')));
  write('post-nav', bind(include('post-nav'),{'if page.previous.url':'$previous', 'if page.next.url':'$next'}));
  write('read-time',once(once(include('read-time'), '{{ words }}', '<?= $words ?>'), '{{- read_time -}}','<?= $minutes ?>'));
  write('media-url','{{ include.src }}');
  write('toc-status','');
  write('toc', bind(include('toc'), {'if enable_toc':'$toc'}));
  write('refactor-content','{{ include.content }}');
  write('metadata-hook', `<link rel="alternate" type="application/rss+xml" href="${blog}rss.php">
    <?php if ($pwa): ?><link rel="manifest" href="${blog}?chirpy_pwa=manifest">
    <script defer data-ch-pwa="<?= ch_e($pwa) ?>" data-scope="${blog}" src="${path}assets/js/pwa.js"<?php if (ch_option('pwa_ios')==='1'): ?> data-ios<?php endif; ?><?php if (ch_option('pwa_follow')==='1'): ?> data-follow<?php endif; ?>></script><?php endif; ?>
    <?php ch_index_head(); ?>`);
  let head = once(include('head'), /{%[- ]+capture seo_tags[\s\S]*?{{ seo_tags }}/, `<meta name="description" content="<?= ch_e($metaDescription) ?>">
    <meta name="keywords" content="<?= ch_e($keywords) ?>">
    <meta property="og:title" content="<?= ch_e($title) ?>">
    <?php if ($shareImage): ?><meta property="og:image" content="<?= ch_e($shareImage) ?>"><?php endif; ?>`);
  head = once(head, /<title>[\s\S]*?<\/title>/, '<title><?= ch_e($documentTitle) ?></title>');
  head = once(head, '</head>', `<?php if ($navigation || $qr || $profileTitle !== '' || $profileSubtitle !== ''): ?><link rel="stylesheet" href="${path}assets/css/navigation.css"><?php endif; ?>
    <?php if ($navigation || $qr): ?><script defer src="${path}assets/js/navigation.js"></script><?php endif; ?>
    <?php if ($section !== '' || $kind === 'password' || $empty): ?><link rel="stylesheet" href="${path}assets/css/listing.css"><?php endif; ?>` +
    '<?php if ($isArticle): ?><link rel="stylesheet" href="' + path +
    'assets/css/article.css"><?php endif; ?><?php if ($githubAlerts): ?><link rel="stylesheet" href="' + path +
    'assets/css/alerts.css"><?php endif; ?><?php if ($widgetHtml !== ""): ?><link rel="stylesheet" href="' + path +
    'assets/css/widgets.css"><script defer src="' + path + 'assets/js/widgets.js"></script><?php endif; ?></head>');
  write('head',head);
  let js = bind(include('js-selector'), {'if page.math':'$math'});
  js = once(js, '{% assign urls = site.data.origin[type].search.js %}', "{% assign urls = '' %}");
  js = once(js, '{% include jsdelivr-combine.html urls=urls %}', "{% assign urls = urls | remove_first: ',' %}{% include jsdelivr-combine.html urls=urls %}");
  js = once(js, /{% if page.mermaid %}[\s\S]*?{% endif %}/,'');
  js = once(js, '<script defer src="{{ script | relative_url }}"></script>', `
    <?php if ($mermaid && !$diagramLoader): ?><script defer src="${path}${origin.mermaid.js.slice(1)}"></script><?php endif; ?>
    <?php if ($diagramLoader || $lazyMath): ?><script defer data-ch-defer <?php if ($clickDiagrams): ?>data-click-diagrams <?php endif; ?><?php if ($clickMath): ?>data-click-math <?php endif; ?>src="${path}assets/js/deferred.js"
      <?php if ($diagramLoader): ?><?= $lazyDiagrams ? '' : 'data-immediate' ?> data-diagrams="${path}${origin.mermaid.js.slice(1)}"<?php endif; ?>
      <?php if ($lazyMath): ?>data-config="${path}assets/js/data/mathjax.js" data-math="${path}${origin.mathjax.js.slice(1)}"<?php endif; ?>></script><?php endif; ?>
    <?php foreach ($prismPacks as $pack): ?><script defer src="${path}assets/lib/prism/<?= ch_e($pack) ?>.js"></script><?php endforeach; ?>
    <script defer src="${path}assets/js/emlog.js"></script>
    <?php if ($kind === 'post'): ?><script defer src="${path}assets/js/reader.js"></script><?php endif; ?>
    <script defer src="{{ script | relative_url }}"></script>`);
  write('js-selector',once(js,'<?php if ($math): ?>','<?php if ($math && !$lazyMath): ?>'));
  let side = once(include('sidebar'), /{% capture tab_name %}[\s\S]*?{% endcapture %}/,'');
  side = once(side,'<ul class="nav">','<?php if ($navigation): require View::getView("menu"); else: ?><ul class="nav">');
  side = once(side,'</nav>','<?php endif; ch_index_navi_ext(); ?></nav>');
  side = once(side,`{% if page.layout == 'home' %}{{ " active" }}{% endif %}`,
    `{% if page.layout == 'home' %}<?php if ($section === ''): ?> active<?php endif; ?>{% endif %}`);
  side = once(side,'<span class="icon-border"></span>','<?php if ($contacts): ?><span class="icon-border"></span><?php endif; ?>');
  side = once(side,'aria-label="{{ entry.type }}"','aria-label="{{ entry.type }}"<?php if (!empty($entry["qr"])): ?> data-ch-qr aria-haspopup="dialog"<?php endif; ?>');
  side = once(side, /{{ site.data.locales\[include.lang\].tabs.\[tab_name\].*?}}/, '{{ tab.title }}');
  side = once(side, /{% case entry.type %}[\s\S]*?{% endcase %}/, '{% assign url = entry.url %}');
  side = once(side, '{% for entry in site.data.contact %}', '{% for entry in contacts %}');
  side = bind(side, {'for tab in site.tabs':'$tabs as $tab','if tab.url == page.url':"$tab['active']",
    'for entry in contacts':'$contacts as $entry'});
  context.entry = {url:"<?= ch_e($entry['url']) ?>",type:"<?= ch_e($entry['type']) ?>",icon:"<?= ch_e($entry['icon']) ?>"};
  write('sidebar',side);
  const platform = once(include('footer'),'https://jekyllrb.com','https://www.emlog.net/');
  const footer = once(once(platform,'>Jekyll<','>EMLOG<'),
    'https://github.com/cotes2020/jekyll-theme-chirpy','https://github.com/9jianxian/emtemp-chirpy');
  const license = '<?php if ($ccBy): ?>';
  const legacyFooter = bind(footer,{'if site.data.locales[include.lang].copyright.brief':'$ccBy'});
  const credited = once(legacyFooter,license,
    '<?php if ($noticeFooter !== ""): ?><span><?= ch_e($noticeFooter) ?></span><?php elseif ($ccBy): ?>');
  write('footer', once(credited,'</footer>',"<?php require View::getView('site_notes'); ?>\n</footer>"));
  for (const [name, list, variable] of [
    ['update-list','update_list','$recent'],['trending-tags','trending_tags','$trending'],['related-posts','relate_posts','$related']
  ]) {
    let value = include(name);
    const start = '{% if ' + list + '.size > 0 %}';
    if (!value.includes(start)) throw Error('Missing list in ' + name);
    value = value.slice(value.indexOf(start)).replaceAll(/{% assign .*?%}/g,'')
      .replaceAll('{{ url }}','{{ post.url }}').replaceAll('{{ url | relative_url }}','{{ post.url }}')
      .replaceAll('{{ tag_name }}','{{ post.title }}');
    const loop = value.match(/{% (for \w+ in \w+) %}/)[1];
    write(name,bind(value, {['if '+list+'.size > 0']:variable,[loop]: variable + ' as $item'}));
  }

  // Keep the search result template. Use EMLOG's native search and visibility rules.
  const loader = include('search-loader');
  const template = loader.match(/{% capture result_elem %}([\s\S]*?){% endcapture %}/)[1];
  const noResults = loader.match(/{% capture not_found %}([\s\S]*?){% endcapture %}/)[1];
  write('search-loader', `<template id="em-search-card">${template}</template>
    <template id="em-search-empty">${noResults}</template>
    <?php require View::getView('footer'); ?>`);
  const writeView = (name, html) => {
    const clean = html.replaceAll(/<!--[\s\S]*?-->/g, '').replaceAll(/\n[ \t]*\n/g,'\n');
    if (/{[{%]|undefined|\[object Object\]|href=""|src=""/.test(clean)) throw Error('Unresolved output: ' + name);
    fs.writeFileSync(out + '/views/' + name + '.php',guard + clean);
  };
  const config = { tabs, contact:site.data.contact, labels:locale.tabs, notFound:front(read('assets/404.html')).title,
    assetsCommit:theme.assets };
  fs.writeFileSync(out + '/views/config.json',JSON.stringify(config));
  writeView('missing', render(strip(read('assets/404.html'))));
  const article = front(layout('post'));
  for (const name of ['home','post','page','categories','category','tags','tag','archives']) {
    const isPost = name === 'post';
    const tab = ['tags','archives','categories'].includes(name);
    const page = {
      layout:name, url:name === 'home' ? '/' : name === 'category' || name === 'tag' ? '/' + (name === 'category' ? 'categories' : 'tags') + '/entry' : '/' + name,
      collection:tab ? 'tabs':'', title:'<?= ch_e($title) ?>', description:'<?= ch_e($description) ?>',
      date:'$date', last_modified_at:'$modified', image:{path:'<?= ch_e($image) ?>',alt:'<?= ch_e($caption) ?>'},
      previous: link('previous'),next:link('next'),toc:isPost,content:isPost?'<h2':''
    };
    const vars = {page, site:{...site, social:isPost ? {links:['<?= ch_e($authorUrl) ?>'],name:'<?= ch_e($authorName) ?>'} : site.social}};
    let text = strip(layout(name));
    if (name === 'home') text = home(text);
    else if (isPost) text = post(text);
    else if (name !== 'page') text = collections(name, text);
    let body = render(text, {...vars, content:'<?= $body ?>'});
    if (isPost) body = once(body, license,
      '<?php if ($noticeText !== ""): ?>' +
      '<?php if ($noticeUrl): ?><a rel="license noopener noreferrer" href="<?= ch_e($noticeUrl) ?>"><?php endif; ?>' +
      '<?= nl2br(ch_e($noticeText)) ?><?php if ($noticeUrl): ?></a><?php endif; ?><?php elseif ($ccBy): ?>');
    if (name === 'home') {
      const heading = layout('category').match(/<h1 [\s\S]+?<\/h1>/)?.[0];
      if (!heading) throw Error('Review upstream category heading');
      const title = once(once(heading,'far fa-folder-open','<?= ch_e($listIcon) ?>'),
        '{{ page.posts | size }}','<?= $total ?>');
      body = `<?php if ($section !== ''): ?><header class="ch-list-heading">${render(title,vars)}</header><?php endif; ?>` + body;
    }
    if (name === 'archives') {
      body = '<?php if ($window) ch_timeline_links($window); ?>' + body +
        '<?php if ($window && $window["pages"] > 1) ch_timeline_links($window); ?>';
    }
    if (name === 'tags') {
      body = '<?php if ($tagFilter): ?><div id="ch-tag-filter" class="mx-xl-2 mb-3" hidden>' +
        '<input type="search" class="form-control" aria-label="筛选标签" placeholder="筛选标签" aria-controls="tags">' +
        '<output class="text-muted small" aria-live="polite"></output></div>' +
        '<script defer src="<?= ch_e(TEMPLATE_URL) ?>assets/js/filter.js"></script><?php endif; ?>' + body;
    }
    if (name !== 'page' && !isPost) body += '<?php if ($empty): require View::getView("empty"); endif; ?>';
    if (!['home','post','page'].includes(name)) body = render(strip(layout('page')), {...vars,content:body});
    let shell = strip(layout('default'));
    // The local service worker activates silently; omit the upstream update UI.
    shell = once(shell, /{% if site\.pwa\.enabled %}\s*{% include_cached notification\.html lang=lang %}\s*{% endif %}/, '');
    const access = /<div class="access">\s*{% include_cached update-list\.html lang=lang %}\s*{% include_cached trending-tags\.html lang=lang %}\s*<\/div>/;
    const originalPanel = shell.match(access);
    if (!originalPanel) throw Error('Review upstream panel layout');
    shell = once(shell,access,'<?php if ($emSidebar): ?><?= $widgetHtml ?><?php else: ?>' +
      originalPanel[0] + '\n<?php endif; ?>');
    shell = shell.replace(/{% for _include in layout\.(\w+)_includes %}[\s\S]*?{% endfor %}/g, (_,area) => {
      if (area === 'script') return '';
      const parts = isPost ? article[area+'_includes'] : [];
      return parts.map(key=>'{% include ' + key + '.html lang=lang %}').join('\n') +
        (area === 'tail' && (isPost || name === 'page') ? "<?php require View::getView('comments'); ?>" : '');
    });
    let html = render(shell, {page,layout:{layout:'default'}, content:body});
    if (isPost || name === 'page' || name === 'home') {
      // Keep the original asset paths and ordering. A new upstream tag must be reviewed.
      const gate = (file, condition) => {
        const url = path + file.slice(1);
        const tag = file.endsWith('.css') ? '<link rel="stylesheet" href="' + url + '">' :
          '<script defer src="' + url + '"></script>';
        html = once(html, tag, '<?php if (' + condition + '): ?>' + tag + '<?php endif; ?>');
      };
      for (const type of ['css','js']) {
        if (isPost) gate(origin.toc[type], '$toc');
        gate(origin['lazy-polyfill'][type], '$hasMedia');
        if (name !== 'home') gate(origin.glightbox[type], '$lightbox');
      }
      if (name !== 'home') gate(origin.clipboard.js, '$clipboard');
      const bundle = '<script defer src="'+path+'assets/js/emlog.js"></script>';
      if (name !== 'home') html=once(html,'<body>',`<body<?php if ($lightbox): ?> data-ch-legacy<?php endif; ?>>`);
      const extras = [['$playback','playback']].map(([condition,file])=>
        '\n    <?php if (' + condition + '): ?><link rel="stylesheet" href="' + path +
        'assets/css/'+file+'.css"><script defer src="' + path + 'assets/js/'+file+'.js"></script><?php endif; ?>');
      if (name !== 'home') extras.unshift(`
    <?php if ($viewer): ?><link rel="stylesheet" href="${path}assets/css/viewer.css">
    <script defer data-limit="<?= $viewLimit ?>"<?php if ($gallery): ?> data-gallery<?php endif; ?><?php if ($zoom): ?> data-diagram<?php endif; ?><?php if ($viewCaption): ?> data-caption<?php endif; ?><?php if ($viewDownload): ?> data-download<?php endif; ?> src="${path}assets/js/viewer.js"></script><?php endif; ?>`);
      html = once(html,bundle,bundle + extras.join(''));
    }
    writeView(name, html);
  }
  const math = render(strip(read('assets/js/data/mathjax.js')));
  fs.mkdirSync(out + '/assets/js/data',{recursive:true});
  fs.writeFileSync(out + '/assets/js/data/mathjax.js', math +
    "\nMathJax.loader = {paths: {fonts: new URL('../../lib/mathjax',document.currentScript.src).href}};\n");
  return render(strip(read('assets/css/jekyll-theme-chirpy.scss')));
}
