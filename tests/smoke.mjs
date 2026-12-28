import assert from 'node:assert/strict';
import fs from 'node:fs';
import {checkWorker} from './worker.mjs';
import { execFileSync, spawnSync } from 'node:child_process';
const root = process.argv[2];
execFileSync('php',['tests/catalog.php',root],{stdio:'inherit'});
const page = query => execFileSync('php', ['tests/fixture.php',root,query],{encoding:'utf8'});
// No database or Storage classes are loaded here. Any attempted access fails.
for (const [role,login] of [['visitor',0],['writer',1],['editor',1],['admin',0]]) {
  execFileSync('php',['-r',`define('EMLOG_ROOT',getcwd());
    define('ROLE',$argv[2]);define('ISLOGIN',(bool)$argv[3]);
    require $argv[1].'/callback.php';
    callback_init();callback_up();callback_rm();ChirpyMenuRegistration::reconcile(false,true);`,
    root,role,String(login)]);
}
const footerPage=page('pwa=1&footerPlan=1');
assert.match(footerPage,/<footer\b[\s\S]*?class="ch-site-notes"[\s\S]*?桂公网安备[\s\S]*?<\/footer>\s*<\/div>[\s\S]*?hook-index_footer/);
const customInstall=/id="ch-install"|安装此站点为应用/;
assert.doesNotMatch(footerPage,customInstall);
for (const marker of ['class="ch-site-notes"','hook-index_footer'])
  assert.equal(footerPage.split(marker).length,2,marker);
assert.doesNotMatch(page(''),/ch-site-notes/);
const hosted='delivery&hosted=https://static.example.org/b/';
const native=page('post=2&photos&native&dimensions&steady');
assert.match(native,/<img [^>]*width="1200" height="630"[^>]*alt="HTML"/);
assert.match(native,/<img [^>]*width="360" height="560"/);
assert.match(native,/data-ch-steady/);
assert.doesNotMatch(native,/data-ch-attachment/);
assert.doesNotMatch(page('post=2&photos&native&protected&dimensions&image_ratio=1'),/data-ch-space|width="1200" height="630"/);
const trusted=page('post=2&policy');
assert.match(trusted,/rel="nofollow noopener noreferrer"/);
assert.doesNotMatch(trusted,/href="javascript:|class="post-tag ch-consent"|data-ch-space|data-ch-steady/);
assert.match(trusted,/<b data-sample="trusted">/);
assert.doesNotMatch(page('post=2&policy&safe_content'),/<b data-sample="trusted">|<iframe |<video controls/);
for(const mode of ['privacy','click_media']) {
  const html=page('post=2&policy&image_ratio=1&'+mode);
  assert.equal(html.match(/<template data-ch-media>/g)?.length,5);
  assert.match(html,/data-ch-space="1"/);
}
for(const mode of ['privacy','csp=2']) assert.doesNotMatch(page(hosted+'&'+mode),/data-host=|data-libs=/);
assert.match(page(hosted+'&csp=1'),/data-host=/);
assert.doesNotMatch(page('post=2&invalid_cover'),/invalid-cover/);
for (const query of ['','pwa=wrong','post=2&protected&pwa=offline','preview=1&pwa=offline']) {
  assert.doesNotMatch(page(query),/chirpy_pwa=|js\/pwa\.js|id="ch-install"|id="notification"/);
}
const signed=hosted+'&signedIn&pwa=offline';
const noInstall=/chirpy_pwa=|js\/pwa\.js|id="ch-install"|id="notification"/;
for (const query of ['signedIn','signedIn&pwa=wrong',signed+'&missing',signed+'&pw',signed+'&preview=1'])
  assert.doesNotMatch(page(query),noInstall,query);
const indexes=['categories','tags','archives'].map(key=>'post=9&indexTemplate='+key);
for (const route of ['','post=2','post=9','chirpy=tags',...indexes]) {
  const html=page(signed+'&'+route);
  assert.match(html,/href="\/blog\/\?chirpy_pwa=manifest"/,route);
  assert.match(html,/data-ch-pwa="offline"/,route);
  assert.doesNotMatch(html,/id="notification"|aria-label="Update"/,route);
  assert.doesNotMatch(html,customInstall,route);
  assert.doesNotMatch(html,/data-host=|data-libs=|theme-cdn\.min\.js/,route);
}
for (const route of ['post=2','post=9',...indexes]) {
  for (const state of ['protected','draft','pending','scheduled','unknownStatus'])
    assert.doesNotMatch(page(signed+'&'+route+'&'+state),noInstall,route+' '+state);
}
const signedInstall=page('signedIn&pwa=1&post=2');
assert.match(signedInstall,/data-ch-pwa="1"/);
assert.doesNotMatch(signedInstall,/id="notification"/);
const install=page('pwa=1');
assert.match(install,/href="\/blog\/\?chirpy_pwa=manifest"/);
assert.doesNotMatch(install,/id="notification"/);
const offline=page(hosted+'&pwa=offline');
for (const html of [install,signedInstall,offline,page('pwa=1&pwa_ios=1')]) assert.doesNotMatch(html,customInstall);
assert.match(offline,/data-ch-pwa="offline" data-scope="\/blog\/" src="\/blog\/content\/templates\/chirpy-emlog\/assets\/js\/pwa.js\?v=/);
assert.doesNotMatch(offline,/id="notification"|aria-label="Update"/);
assert.doesNotMatch(offline.replace(/<template data-ch-assets>[\s\S]*?<\/template>/g,''),/href="https:\/\/static\.example\.org\/b\/.*manifest/);
assert(!fs.existsSync(root+'/assets/img/favicons/site.webmanifest'));
await checkWorker(page,root);
assert.match(page(hosted),/data-host="https:\/\/static.example.org\/b\/"/);
assert.doesNotMatch(page(hosted),/theme-cdn\.min|body\.js/);
assert.doesNotMatch(page('delivery'),/host\.min\.js|data-ch-assets|body\.js|data-retry|data-click/);
assert.match(page('post=2&rich=1&image_retry&click_math&click_diagrams'),/data-retry/);
assert.doesNotMatch(page('post=2&protected&hero&header_thumbs&brand'),/data-ch-responsive|og:image|data-ch-select/);
assert.match(page('post=2&photos&edge&responsive'),/fetchpriority="low"/);
assert.doesNotMatch(page('post=2&photos&edge'),/fetchpriority="low"/);
assert.match(page('delivery'),/theme-cdn\.min\.js/);
assert.doesNotMatch(page('delivery'),/data-remember|lib\/compact|data-low-cpu/);
assert.match(page('delivery&font=smart'),/compact\/smart\.css/);
assert.match(page('delivery&font=minimal'),/compact\/minimal\.css/);
assert.match(page('delivery&remember'),/data-remember/);
assert.match(page('delivery&mirror=https://static.example.org/lib'),/data-mirror="https:\/\/static.example.org\/lib\/"/);
for (const base of ['http://example.org','https://a:b@example.org','https://example.org/../path','https://host.tld/?bad=1']) {
  assert.doesNotMatch(page('delivery&hosted='+encodeURIComponent(base)),/data-host=/);
  assert.doesNotMatch(page('delivery&mirror='+encodeURIComponent(base)),/theme-cdn|data-mirror|fonts\/cdn/);
}
const commit=JSON.parse(fs.readFileSync(root+'/upstream.json')).assets;
const publicBase='https://mirror.example.org/gh/cotes2020/chirpy-static-assets@{commit}/';
const customSource=hosted+'&source=public&mirror='+encodeURIComponent(publicBase);
assert(page(customSource).includes('data-mirror="'+publicBase.replace('{commit}',commit)+'"'));
assert.doesNotMatch(page(customSource),/data-host=/);
for(const value of ['https://{commit}.example.org/','https://x.org/{commit}/{commit}/','https://x.org/{other}/']) {
  assert.doesNotMatch(page('delivery&source=public&mirror='+encodeURIComponent(value)),/theme-cdn|data-host=|fonts\/cdn/);
}
assert.doesNotMatch(page('delivery&source=hosted'),/theme-cdn|data-host=|fonts\/cdn/);
assert.match(page('bound&unpublished'),/\?chirpy=about/);
const notice='post=2&custom&notice='+encodeURIComponent('A <b>test</b>\nB')+'&notice_footer=hello&notice_url=';
const customHTML=page(notice+encodeURIComponent('https://example.org/license'));
assert.match(customHTML,/href="https:\/\/example.org\/license">A &lt;b&gt;test&lt;\/b&gt;<br/);
assert.match(customHTML,/<span>hello<\/span>/);
assert.doesNotMatch(customHTML,/creativecommons|CC BY/);
assert.doesNotMatch(page(notice+'javascript:bad'),/javascript:bad|rel="license/);
assert.doesNotMatch(page('post=2&custom'),/creativecommons|CC BY/);
assert.match(page('post=2'),/CC BY 4.0/);
assert.doesNotMatch(page('delivery&mirror=https://example.org/&local'),/theme-cdn|data-mirror/);
assert.doesNotMatch(page('cardThumbs&protected'),/data-ch-responsive/);
assert.deepEqual([...page('post=2&farCode').matchAll(/prism\/(\w+)\.js/g)].map(m=>m[1]),['prism','python']);
for (const q of ['local','pw=1','post=2&preview','post=2&protected&photos']) {
  assert.doesNotMatch(page(hosted+'&'+q),/host\.min\.js|data-ch-assets/);
  assert.doesNotMatch(page('delivery&'+q),/theme-cdn|cdn\.min\.css|fonts\/cdn\.css/,q);
}
for(const key of ['only','none']) assert.equal(JSON.parse(page('keyword='+key+'&chirpy_results=1&no_settings')).code,0);
for (const flags of ['','&dimensions','&previews','&dimensions&previews','&dimensions&previews&protected']) {
  const html=page('post=2&photos&edge'+flags);
  const photos=html.match(/<img [^>]*content\/uploadfile\/[^>]*>/g);
  assert.equal(photos.length,8);
  assert(!html.includes('data-ch-attachment'));
  const sized=flags.includes('dimensions') && !flags.includes('protected');
  const preview=flags.includes('previews') && !flags.includes('protected');
  assert.equal(photos.filter(p=>p.includes('width="1200" height="630"')).length,sized?2:0);
  assert.equal(photos.filter(p=>p.includes('width="360" height="560"')).length,sized?1:0);
  assert.equal(photos.filter(p=>p.includes('data-ch-thumb="/blog/content/uploadfile/202612/thum-lake.jpg"')).length,preview?2:0);
  assert.match(photos[7],/width="87" height="41" loading="eager"/);
  assert(photos.slice(3,7).every(p=>!p.includes(' width=')&&!p.includes('data-ch-thumb')));
}
for (const [query,checks] of [
  ['', ['id="post-list"', 'col-md-12','hook-index_loglist_top','page=10','fa-thumbtack']],
  ['cover=1&page=5',['col-md-7','preview-img shimmer','?page=4','?page=6']],
  ['post=2',['data-toc="true"', 'hook-log_related','id="toc"','id="commentform"', 'id="copy-link"', 'id="related-posts"']],
  ['post=1&plain=1',['data-toc="false"']],['post=2&rich=1',['tex-chtml.js','mermaid.min.js']],
  ['post=2&extended=1',['<mark>标记</mark>','class="footnotes"','<strong>容器内段落</strong>','<!--plugin-preserved-->']],
  ['post=9&tasks=1',['<ul class="task-list">','<del>已取消任务</del>','class="fas fa-check-circle fa-fw checked"','class="far fa-circle fa-fw"']],
  ['post=9',['dynamic-title','代码示例']],['chirpy=categories',['card categories','id="l_1"','开发']],
  ['chirpy=archives',['id="archives"','2025','2026']],['chirpy=tags',['id="tags"','?tag=Markdown']],
  ['uc=archives',['id="archives"']],['uc=categories',['card categories']],
  ['sort=1',['id="page-category"']],['tag=Test',['id="page-tag"']],['empty=1',['id="post-list"']],
  ['keyword=none',['id="post-list"']],['author=1',['id="post-list"']],['record=202101',['id="post-list"']],
  ['menu=1',['class="nav ch-menu"']],[hosted,['data-host=']],['post=2&discussion=off',['hook-log_related']],
  ['post=9&indexTemplate=tags',['id="tags"']],
  ['pw=1',['name="logpwd"']],['missing=1',['404: Page not found']],['chirpy=about',['一本关于技术与生活的笔记']]
]) {
  const html = page(query);
  const list = html.match(/id="post-list"|<ul class="content ps-0">/);
  const article = query.startsWith('post=') && !query.includes('indexTemplate=');
  const markers = [...html.matchAll(/<!--hook-(\w+)-->/g)].map(m=>m[1]);
  assert.deepEqual(markers,['index_head','index_navi_ext',...(list?['index_loglist_top']:[]),
    ...(article?['log_related']:[]),'index_footer'],query);
  assert.match(html.replace(/<template data-ch-assets>[\s\S]*?<\/template>/g,''),/<head\b[\s\S]*?hook-index_head[\s\S]*?<\/head>/);
  assert.match(html,/<\/ul>\s*<!--hook-index_navi_ext-->\s*<\/nav>/);
  if (list) assert(html.indexOf('hook-index_loglist_top') < list.index,query);
  if (article && html.includes('id="comments"')) assert(html.indexOf('hook-log_related') < html.indexOf('id="comments"'),query);
  for (const s of ['id="sidebar"','id="main-wrapper"','id="search-input"',...checks]) {
    assert(html.includes(s), query + ' missing ' + s);
  }
  assert(!/Warning:|Fatal error|<\?|{{|{%|legacy-render|legacy-excerpt|legacy-summary|unused-body/.test(html));
  for (const [,asset] of html.matchAll(/(?:src|href)="\/blog\/content\/templates\/chirpy-emlog\/([^"]+)"/g)) {
    assert(fs.existsSync(root+'/'+asset.split('?')[0]), 'Missing asset ' + asset);
  }
}
const tagPage=page('chirpy=tags&tagcase=1');
const readPage=page('post=2&reading=1');
assert.match(readPage,/<img [^>]*loading="lazy" decoding="async"/);
assert.match(page('post=2&zero=1'),/class="post-desc[^"]*">0<\/p>/);
assert.match(page('post=2&banner=1'),/width="1200" height="630" loading="eager" fetchpriority="high"/);
assert.doesNotMatch(page('post=2&distant=1'),/data-ch-defer|deferred\.js/);
assert.doesNotMatch(page('post=2&plain=1&delayDiagram=1&delayMath=1'),/deferred\.js|loading-attribute-polyfill/);
for (const [key,delayed,immediate] of [['delayMath','tex-chtml','mermaid.min'],['delayDiagram','mermaid.min','tex-chtml']]) {
  const html=page('post=2&distant=1&'+key+'=1');
  assert(html.includes('data-ch-defer'));
  const scripts=Array.from(html.matchAll(/<script [^>]*?src="([^"]+)"/g),m=>m[1]);
  assert(scripts.some(s=>s.includes(immediate+'.js')));
  assert(!scripts.some(s=>s.includes(delayed+'.js')));
}
assert.equal((readPage.match(/as="font" type="font\/woff2" crossorigin/g)||[]).length,2);
assert.match(readPage,/jekyll-theme-chirpy\.css\?v=[a-f0-9]{12}"/);
assert.doesNotMatch(readPage,/data-ch-(depth|progress|resume|share)|qr\.js/);
assert.match(readPage,/data-toc="true"/);
assert.match(page('post=2&toc=off'),/data-toc="false"/);
assert.match(page('post=2&depth=2&toc=5'),/data-ch-depth="5"/);
assert.match(page('post=2&depth=off&toc=3'),/data-ch-depth="3"/);
assert.doesNotMatch(page('post=2&toc=invalid'),/data-ch-depth/);
assert.doesNotMatch(page('post=2&reader=1&protected=1&reading=1'),/data-ch-resume|<a [^>]*class="popup img-link preview-img/);
assert.doesNotMatch(page('post=2&reader=1&preview=1'),/data-ch-resume/);
assert.doesNotMatch(page('post=2&sharing=none'),/intent\/tweet|sharer\.php|t\.me\/share|data-ch-share/);
assert.doesNotMatch(page('media=1'),/portrait\.svg|secret\.svg|javascript:alert|color:red/);
const gallery=page('media=1&reader=1');
assert.match(gallery,/src="\/blog\/samples\/portrait\.svg"/);
assert.match(gallery,/data-ch-dark="\/blog\/samples\/night\.svg"/);
assert.match(gallery,/object-position:25% 60%/);
assert.doesNotMatch(gallery,/secret\.svg|javascript:alert|color:red/);
assert.doesNotMatch(page('media=1&reader=1&keyword=only&chirpy_results=1'),/night\.svg|landscape\.svg|secret\.svg|portrait\.svg/);
assert.doesNotMatch(page('media=1&reader=1&sort=2'),/portrait\.svg|night\.svg/);
assert(fs.existsSync(root+'/assets/lib/qr.js') && fs.existsSync(root+'/assets/lib/qr.LICENSE'));
for (const path of ['','menu=empty','post=1','chirpy=about','widgets=all']) {
  assert.doesNotMatch(page(path),/navigation\.(js|css)|ch-menu|data-ch-qr/);
}
const linksPage=page('menu=1&profile=1&post=9');
assert.match(linksPage,/class="nav ch-menu"/);
assert.equal(linksPage.match(/<span>读书<\/span>/g)?.length,1);
assert.match(linksPage,/fa-fw fas fa-book/);
assert.match(linksPage,/href="\/blog\/\?post=9" aria-current="page"/);
assert.match(linksPage,/href="https:\/\/example.org\/\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer"/);
assert.doesNotMatch(linksPage,/bad class|javascript:alert|危险菜单|隐藏菜单|aria-label="rss"/);
for(const text of ['山间小记','在代码与山水间','2021–','京公网安备','作品集','微信二维码','fab fa-discord','与大家分享 &lt;心得&gt;']) assert(linksPage.includes(text),text);
assert.match(page('profile=1&chirpy=about'),/你好 &amp; 欢迎<br[^>]*>\s*&lt;script&gt;/);
assert.match(page('bound=1&post=9'),/nav-item active">\s*<a href="\/blog\/\?post=9"/);
assert.match(page('keyword=none'),/没有找到相关文章/);
assert.doesNotMatch(page('keyword=none'),/class="pagination/);
assert.match(page('author=1'),/林间\s*<span class="lead/);
assert.match(page('record=20240506'),/2024 年 5 月 6 日/);
assert.match(page('keyword=%3Ctest%3E&sid=5&page=2'),/href="\/blog\/\?keyword=%3Ctest%3E&amp;sid=5"/);
assert.match(page('tag=C%2B%2B%20%26%20C%23&rewrite=1&page=3'),/href="\/blog\/tag\/C%2B%2B%20%26%20C%23\/page\/4"/);
assert.match(page('tag=C%2B%2B%20%26%20C%23&page=2'),/href="\/blog\/\?tag=C%2B%2B%20%26%20C%23"/);
assert.match(page('record=202405&many=1&page=28'),/href="\/blog\/\?record=202405&amp;page=27"/);
assert.match(page('keyword=0'),/搜索「0」/);
assert.match(page('rewrite=1&page=2'),/class="page-link"\s+href="\/blog\/"/);
assert.equal((page('chirpy=archives&archivecase=1').match(/<span class="date day"/g)||[]).length,125);
assert.match(page('chirpy=tags&untagged=1'),/ch-empty/);
assert.match(page('missing=1'),/返回首页/);
assert.deepEqual(JSON.parse(page('menu=1&profile=1&keyword=probe&chirpy_results=1')),JSON.parse(page('keyword=probe&chirpy_results=1')));
const widgetIds=html=>[...html.matchAll(/data-widget="([^"]+)"/g)].map(m=>m[1]);
for (const path of ['','post=1','chirpy=tags','missing=1','pw=1']) {
  const defaultPanel=page(path);
  assert.match(defaultPanel,/id="access-lastmod"/);
  assert.doesNotMatch(defaultPanel,/ch-widget|widgets\.(css|js)|hook-diff_side|data-widget=/);
}
const full=page('widgets=all&record=202602');
assert.deepEqual(widgetIds(full),['newlog','tag','calendar','blogger','sort','archive','newcomm','hotlog','link',
  'twitter','search','custom_wg_2','custom_wg_5']);
for (const part of ['hook-diff_side','<strong>欢迎阅读</strong>','<strong>公开动态</strong>','友人 &amp; 站点',
  '&lt;动态&gt;', 'href="/blog/?post=2&amp;comment-page=2#23"','href="/blog/?record=202602"',
  'href="https://example.org/?a=2&amp;b=3"','assets/css/widgets.css','assets/js/widgets.js']) assert(full.includes(part),part);
assert.doesNotMatch(full,/受保护评论|private@example.net|危险地址|隐藏微语|旧版微语|过期缓存标签|<动态>/);
assert.deepEqual(widgetIds(page('widgets=short&post=2')),['search','newlog','custom_wg_2']);
assert.doesNotMatch(page('widgets=empty'),/id="access-lastmod"|ch-widget|widgets\.(css|js)|data-widget=/);
const plugins=page('widgets=plugins');
assert.deepEqual(widgetIds(plugins),['reader_books','search','reader_notes','newlog']);
assert.equal(plugins.match(/id="reader-pick"/g)?.length,1);
assert(plugins.indexOf('id="reader-pick"') < plugins.indexOf('id="reader-books"'));
assert.equal(plugins.match(/阅读 &amp; 设计/g)?.length,1);
assert.doesNotMatch(plugins,/unexpected-widget|未启用/);
assert.match(page('widgets=hook'),/id="reader-pick"/);
for (const path of ['plugin_active=1','widgets=missing']) {
  assert.doesNotMatch(page(path),/ch-widget|widgets\.(css|js)|reader-pick|unexpected-widget/);
}
const titles=page('widgets=untitled');
assert.deepEqual(widgetIds(titles),['plain','untitled','no_title','search']);
assert(titles.includes('<h4>A &amp; &lt;B&gt; &quot;C&quot;</h4>'));
assert.equal(titles.match(/data-title=""/g)?.length,2);
const broken=spawnSync('php',['tests/fixture.php',root,'widgets=broken'],{encoding:'utf8'});
assert.equal(broken.status,0);
assert.deepEqual(widgetIds(broken.stdout),['buffered','newlog']);
assert.match(broken.stdout,/<p>嵌套缓冲<\/p>/);
assert.doesNotMatch(broken.stdout+broken.stderr,/private-partial-output|private-exception-message/);
assert.deepEqual(JSON.parse(page('widgets=plugins&keyword=probe&chirpy_results=1')),JSON.parse(page('keyword=probe&chirpy_results=1')));
assert.deepEqual(JSON.parse(page('widgets=all&keyword=probe&chirpy_results=1')),JSON.parse(page('keyword=probe&chirpy_results=1')));
assert.doesNotMatch(tagPage,/过期缓存标签|未发布|无关联|错位|错误编号/);
const tagCounts=[...tagPage.matchAll(/<a class="tag" href="([^"]+)">\s*([^<]+)<span class="text-muted">(\d+)<\/span>/g)];
assert.equal(tagCounts.length,11);
const cpp='编程 C++ & C#';
const cppLink='/blog/?tag='+encodeURIComponent(cpp);
assert.deepEqual(tagCounts.find(m=>m[1]===cppLink)?.slice(2),['编程 C++ &amp; C#','3']);
assert.deepEqual(tagCounts.find(m=>m[1]==='/blog/?tag=A%26amp%3BB')?.slice(2),['A&amp;amp;B','2']);
assert.doesNotMatch(page('chirpy=tags&untagged=1'), /热门标签|class="tag"|过期缓存标签/);
assert.doesNotMatch(page('post=5&tagcase=1&untagged=1'), /class="post-tags"/);
const preview=page('post=38&preview=1&tagcase=1');
assert.equal(preview.match(/>未发布<\/a>/g)?.length,1);
assert.match(preview,/<div class="post-tags">[^]+?>未发布<\/a>/);
const tagResults=JSON.parse(page('keyword=probe&chirpy_results=1&tagcase=1')).data;
assert.deepEqual(tagResults.slice(0,4).map(row=>row.tags),['A&amp;B, '+cpp,cpp,cpp,'A&amp;B']);
assert.deepEqual(Object.keys(tagResults[0]).sort(),['categories','content','tags','title','url']);
const summaries = ['手写摘要与重点、链接 & 旧字','正文回退 [code] 与 任务','此文章受密码保护。','0','汉'.repeat(197)+'...'];
for (const query of ['summaries=1','keyword=summaries','post=1&summaries=1']) {
  const html = page(query);
  assert.doesNotMatch(html,/legacy-summary|protected-(body|excerpt)|unused-body|style-noise|script-noise|player id/);
  const visible = query.startsWith('post=') ? summaries.slice(1,4) : summaries;
  for (const text of visible) assert(html.includes('<p>'+text.replaceAll('&','&amp;')+'</p>'),query+' missing '+text);
}
const search = query => {
  const response = page('chirpy_results=1&keyword='+query);
  assert.doesNotMatch(response,/legacy-summary|protected-(body|excerpt)|unused-body|secret/);
  return JSON.parse(response).data.map(row=>row.content);
};
assert.deepEqual(search('summaries'), summaries);
const mixed=['排版与 [!TIP] 示例。','记得备份。','正文内容。','表格说明。',''];
assert.deepEqual(search('x&complexCards=1'), mixed);
assert.deepEqual(search('x&complexCards=1&github_alerts=1'), mixed);
for (const q of ['complexCards=1','keyword=x&complexCards=1','post=1&complexCards=1&plain=1']) {
  assert.equal(page(q+'&github_alerts=1'),page(q),q+' summaries and resources unchanged');
}
for (const route of ['post=2','post=9']) {
  const q=route+'&alerts=1';
  const original=page(q);
  assert.doesNotMatch(original,/markdown-alert|alerts\.css/);
  for (const state of ['0','invalid']) assert.equal(page(q+'&github_alerts='+state),original);
  for (const extra of ['','&safe_content=1']) {
    const html=page(q+'&github_alerts=1'+extra);
    assert.equal(html.split('/css/alerts.css?v=').length-1,1);
    if (route==='post=2') assert.equal(html.match(/title="\d+ 字"/)[0],original.match(/title="\d+ 字"/)[0]);
    assert.deepEqual([...html.matchAll(/<div class="markdown-alert markdown-alert-(\w+)">\s*<p class="markdown-alert-title"><svg [^>]+aria-hidden="true"[^>]*><path [^>]+><\/svg>(\w+)<\/p>/g)]
      .map(m=>m.slice(1)),['Note','Tip','Important','Warning','Caution','Note'].map(t=>[t.toLowerCase(),t]));
    assert.match(html,/<blockquote>\s*<p>普通引用里的 \[!TIP\] 保留原样。<\/p>\s*<div class="markdown-alert markdown-alert-note">/);
    assert.match(html,/<p>\[!TIP\] 转义<\/p>/);
    assert.match(html,/<p>\[!NOTEBOOK\] 未知标记<\/p>/);
    assert.match(html,/<code class="language-md">&gt; \[!WARNING\]/);
    assert.doesNotMatch(html,/<blockquote class="prompt-/);
  }
}
assert.match(page(hosted+'&post=2&alerts=1&github_alerts=1'),/\/css\/alerts\.css\?v=/);
for (const q of ['complexCards=1','keyword=x&complexCards=1','post=1&complexCards=1']) {
  const html=page(q);
  for (const line of mixed.slice(1,4)) assert(html.includes('<p>'+line+'</p>'),q+' '+line);
  assert.doesNotMatch(html,/graph LR|单元|const x=42|unused-body/);
}
assert.match(page('complexCards=1&reader=1'),/samples\/portrait\.svg/);
for (const route of ['post=2','post=9&safe_content=1']) {
  const html=page(route+'&formulas=standard');
  assert(html.includes('\\nabla \\cdot \\mathbf{B} &amp;= 0 \\\\'));
  assert(html.includes('\\sum_{\\sigma \\in S_n} \\operatorname{sgn}(\\sigma) \\prod_{i=1}'));
  const mixed=page(route+'&formulas=mixed');
  assert(mixed.includes('\\\\nabla \\\\cdot \\\\mathbf{B} &amp;= 0 \\\\\\\\'));
  assert(mixed.includes('\\\\sum_{\\\\sigma \\\\in S_n} \\\\operatorname{sgn}(\\\\sigma) \\\\prod_{i=1}'));
  assert(mixed.includes('a_{11} &amp; a_{12} &amp; a_{13} \\\\'));
}
const mathEdges=page('post=2&mathEdges');
assert(mathEdges.includes('\\(a_i + b_j = \\frac{1}{2}\\)'));
assert(mathEdges.includes('x &amp;= 1 \\\\[3pt]'));
assert(mathEdges.includes('$$a \\\\ b$$'));
assert(mathEdges.includes('<code>$\\\\frac{3}{4}$</code>'));
assert(mathEdges.includes('<code class="language-tex">$$\\\\frac{5}{6}$$</code>'));
assert(mathEdges.includes('[x] 和 [!NOTE] 是转义标记。'));
for (const q of ['post=9&complex=1','post=2&complex=1']) {
  const html=page(q);
  assert.match(html,/<blockquote class="prompt-tip">\s*<p>试试 <code>Tab/);
  assert.match(html,/<blockquote class="prompt-info">\s*<p>第一段。<\/p>\s*<p>第二段/);
  assert.match(html,/<p>\[!TIP\] 保留示例/);
  assert.match(html,/<code>\[!WARNING\]<\/code>/);
  assert.doesNotMatch(html,/data-diagram(?: |>)/);
}
for (const q of ['post=2&plain=1&zoom=1','post=9&literalMath=1','pw=1','missing=1','']) {
  assert.doesNotMatch(page(q),/\/(?:tocbot|glightbox|clipboard|mermaid|mathjax|prism)\/|\/viewer\.(js|css)/,q);
}
assert.doesNotMatch(page('post=9&justDiagram=1'),/\/prism\/|\/mathjax\/|\/viewer\.(js|css)/);
assert.match(page('post=9&justDiagram=1&zoom=1'),/data-diagram [^>]*\/viewer\.js/);
const viewerQuery='post=2&reading=1';
for(const mode of ['','&viewer=enhanced','&viewer=invalid&viewer_max=bad']) {
  const html=page(viewerQuery+mode);
  assert.match(html,/data-limit="8" data-gallery data-caption src="[^"]*viewer.js/);
  assert.doesNotMatch(html,/glightbox\.min|data-ch-legacy/);
}
assert.match(page(viewerQuery+'&viewer=legacy'),/glightbox\.min\.js/);
assert.doesNotMatch(page(viewerQuery+'&viewer=legacy'),/\/viewer\.(js|css)/);
assert.doesNotMatch(page(viewerQuery+'&viewer=off'),/\/viewer\.(js|css)|glightbox\.min/);
assert.doesNotMatch(page(viewerQuery+'&protected&viewer_download=1'),/data-download/);
assert.match(page(viewerQuery+'&viewer_max=4&viewer_download=1&viewer_caption=0'),/data-limit="4" data-gallery data-download src=/);
assert.doesNotMatch(page('post=2&justDiagram=1&speed=1'),/\/playback\./);
assert.doesNotMatch(page('post=9&guide=1&zoom=1'),/data-diagram(?: |>)|\/playback\./);
assert.match(page('post=9&guide=1&speed=1'),/\/playback\.js/);
assert.doesNotMatch(page('chirpy=tags'),/ch-tag-filter|assets\/js\/filter\.js/);
assert.doesNotMatch(page('chirpy=archives&ch_year=1990&ch_part=3'),/class="ch-timeline/);
assert.match(page('chirpy=archives&emptyArchive'),/暂时没有可显示的内容/);
assert.match(page('chirpy=tags&filter'),/assets\/js\/filter\.js\?v=/);
assert.doesNotMatch(page('post=9'),/ch-comment-fold/);
assert.doesNotMatch(page('post=2&fold'),/ch-comment-fold/);
assert.match(page('post=9&fold'),/<details class="ch-comment-fold">/);
assert.doesNotMatch(page('post=2&toc=off'),/\/tocbot\//);
assert.deepEqual(search('foo&sources=1').slice(0,3),['原始摘要','原始正文','']);
assert.equal(search('foo&private=1')[0], '此文章受密码保护。');
assert.doesNotMatch(page('private=1'), /protected-(body|excerpt)/);
assert(!page('tag=%3Cscript%3Ebad').includes('<script>bad'));
assert(!page('post=1&plain=1').includes('id="toc"'));
for (const q of ['','post=1&plain=1','post=9&extended=1','missing=1','pw=1']) {
  assert.doesNotMatch(page(q),/assets\/lib\/prism/);
}
assert.doesNotMatch(page(''),/assets\/css\/article.css/);
assert.deepEqual([...page('post=2').matchAll(/prism\/(\w+)\.js/g)].map(m=>m[1]),['prism']);
const discussion=q=>page('post=2&discussion='+q);
assert.doesNotMatch(discussion('off'),/id="comments"|name="pid"/);
assert.match(discussion('closed'),/谢谢分享。/);
assert.doesNotMatch(discussion('closed'),/id="commentform"|data-reply=/);
assert.match(discussion('login'),/登录后发表评论/);
assert.doesNotMatch(discussion('login'),/id="commentform"|data-reply=/);
assert.match(discussion('login&preview=1'),/id="commentform"/);
assert.match(discussion('empty'),/id="commentform"/);
assert.doesNotMatch(discussion('thread'),/private@example\.net|javascript:alert/);
assert.doesNotMatch(discussion('thread&preview=1&editor=1'),/name="comname"|id="captcha"|评论审核通过后显示/);
assert.match(discussion('thread&preview=1'),/评论审核通过后显示/);
assert.doesNotMatch(page('post=2&banner='),/<figcaption/);
assert.match(page('post=2&banner=%3Cscript%3E'),/<figcaption[^>]*>&lt;script&gt;<\/figcaption>/);
assert.match(page('post=2&extended=1'), /<div class="plain">\s*<p><strong>普通段落<\/strong><\/p>\s*<\/div>/);
assert.match(page('post=2&rich=1'), /\$\$x\^2 \+ y\^2 = z\^2\$\$\s*<pre><code class="language-mermaid">/);
assert(page('keyword=escape').includes('&lt;img src=x onerror=alert(1)&gt;'));
assert.equal(JSON.parse(page('keyword=none&chirpy_results=1')).data.length,0);
console.log('PHP fixtures and local assets passed.');
