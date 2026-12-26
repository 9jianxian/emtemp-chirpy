import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = process.argv[2];
const page = query => execFileSync('php', ['tests/fixture.php',root,query],{encoding:'utf8'});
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
  ['pw=1',['name="logpwd"']],['missing=1',['404: Page not found']],['chirpy=about',['一本关于技术与生活的笔记']]
]) {
  const html = page(query);
  for (const s of ['hook-index_head','hook-index_footer','id="sidebar"','id="main-wrapper"','id="search-input"',...checks]) {
    assert(html.includes(s), query + ' missing ' + s);
  }
  assert(!/Warning:|Fatal error|<\?|{{|{%|legacy-render|legacy-excerpt|legacy-summary|unused-body/.test(html));
  for (const [,asset] of html.matchAll(/(?:src|href)="\/blog\/content\/templates\/chirpy-emlog\/([^"]+)"/g)) {
    assert(fs.existsSync(root+'/'+asset), 'Missing asset ' + asset);
  }
}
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
assert.deepEqual(search('foo&sources=1').slice(0,3),['原始摘要','原始正文','']);
assert.equal(search('foo&private=1')[0], '此文章受密码保护。');
assert.doesNotMatch(page('private=1'), /protected-(body|excerpt)/);
assert(!page('tag=%3Cscript%3Ebad').includes('<script>bad'));
assert(!page('post=1&plain=1').includes('id="toc"'));
assert.match(page('post=2&extended=1'), /<div class="plain">\s*<p><strong>普通段落<\/strong><\/p>\s*<\/div>/);
assert.match(page('post=2&rich=1'), /\$\$x\^2 \+ y\^2 = z\^2\$\$\s*<pre><code class="language-mermaid">/);
assert(page('keyword=escape').includes('&lt;img src=x onerror=alert(1)&gt;'));
assert.equal(JSON.parse(page('keyword=none&chirpy_results=1')).data.length,0);
console.log('PHP fixtures and local assets passed.');
