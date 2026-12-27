import { Liquid } from 'liquidjs';
import { parse } from 'yaml';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

// Render reference markup from upstream, without any of the EMLOG bindings.
export function reference(root, source) {
  const read = file => fs.readFileSync(source + '/' + file,'utf8').replaceAll('\r\n','\n');
  const logs = JSON.parse(execFileSync('php',['tests/fixture.php', root, 'fixture=1']));
  const engine = new Liquid({partials:source + '/_includes', jekyllInclude:true,dynamicPartials:false});
  engine.registerFilter('relative_url', x=>x);
  engine.registerFilter('where_exp', posts=>posts.filter(p=>!p.pin));
  engine.registerFilter('where', (posts,key,value)=>posts.filter(p=>String(p[key])===value));
  engine.registerFilter('date_to_xmlschema', x=>x);
  engine.registerFilter('date', (x,pattern)=>pattern==='%s' ? Date.parse(x)/1000 : x.slice(0,10).replaceAll('-','/'));
  // Ruby Liquid divides integers with integer division. LiquidJS uses floats.
  engine.registerFilter('divided_by', (words,wpm)=>Math.floor(words/wpm));
  engine.registerFilter('number_of_words', text=>text.match(/[\p{Script=Han}]|[\w]+/gu)?.length || 0);
  const posts = logs.map(row=>({
    title: row.log_title, url:row.log_url, pin:row.top==='y',description:row.excerpt,
    date:new Date(row.date*1000).toISOString(),
    categories:[[],['技术笔记'],['技术笔记','开发'],['随笔']][row.sortid]
  }));
  const site = {lang:'zh-CN',data:{locales:{'zh-CN':parse(read('_data/locales/zh-CN.yml'))}},posts,
    social:{name:'Chirpy',links:['/blog/?author=1']}};
  const home = engine.parseAndRenderSync(read('_layouts/home.html').replace(/^---[\s\S]*?---/,''),
    {site,page:{},paginator:{page:1,per_page:5,total_pages:1,posts}});
  const reader = readingReference(engine,read,site,posts);
  const layout = layoutReference(engine,read,site,posts);
  const header = engine.parseAndRenderSync(read('_layouts/post.html').match(/<header>[\s\S]*?<\/header>/)[0],
    {site,lang:site.lang,page:{...posts[1],description:'代码、表格与公式的排版示例。'},content:logs[1].excerpt});
  // Match the Kramdown GFM checkbox boundary from the production Jekyll fixture.
  // The checkbox and its label are adjacent, including before inline markup.
  const tasks = engine.parseAndRenderSync(read('_includes/refactor-content.html'), {
    include: {content: '<ul class="task-list">' +
      ['已完成任务', '另一个已完成任务', '未完成任务', '另一个未完成任务', '<del>已取消任务</del>（带删除线）']
        .map((label,i) => '<li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" disabled="disabled"' +
          (i < 2 ? ' checked="checked"' : '') + ' />' + label + '</li>').join('') + '</ul>'}
  });
  // Fixed Kramdown/Rouge examples, independent of the PHP renderer and Prism.
  // The code header, label and copy control still come from the locked include.
  const notes='<div class="footnotes" role="doc-endnotes"><ol>'+
    ['第一条脚注','第二条脚注'].map((text,i)=>'<li id="fn:'+i+'"><p>'+text+
      '&nbsp;<a href="#fnref:'+i+'" class="reversefootnote" role="doc-backlink">&#8617;&#xfe0e;</a></p></li>').join('')+
    '</ol></div>';
  const code=engine.parseAndRenderSync(read('_includes/refactor-content.html'),{site,include:{lang:site.lang,content:
    '<div class="language-js highlighter-rouge"><div class="highlight"><code><table class="rouge-table"><tbody><tr>'+
    '<td class="rouge-gutter gl"><pre class="lineno">1\n2\n</pre></td><td class="rouge-code"><pre>'+
    '<span class="kd">const</span> <span class="nx">label</span> <span class="o">=</span> '+
    '<span class="dl">\'</span><span class="s1">Chirpy</span><span class="dl">\'</span><span class="p">;</span>\n'+
    '<span class="nx">console</span><span class="p">.</span><span class="nf">log</span><span class="p">(</span>'+
    '<span class="nx">label</span><span class="p">);</span>\n</pre></td></tr></tbody></table></code></div></div>'}});
  // Keep original Liquid loops for navigation, pagination, tags and archives.
  const tabs=fs.readdirSync(source+'/_tabs').filter(f=>f.endsWith('.md')).map(file=>{
    const key=file.slice(0,-3);
    const {order,icon}=parse(read('_tabs/'+file).split('---\n')[1]);
    return {url:'/'+key+'/',order,icon,title:site.data.locales[site.lang].tabs[key]};
  }).sort((a,b)=>a.order-b.order);
  const nav=engine.parseAndRenderSync(read('_includes/sidebar.html').match(/<nav [\s\S]+?<\/nav>/)[0]
    .replace('.[tab_name]','[tab_name]'),{site:{...site,tabs},page:{layout:'home'},include:{lang:site.lang}});
  const pagination=engine.parseAndRenderSync(read('_includes/post-paginator.html'),{
    site:{paginate_path:'/page/:num/'},paginator:{page:5,total_pages:28,previous_page:4,previous_page_path:'/page/4/',next_page_path:'/page/6/'}});
  engine.registerFilter('date',(date,pattern)=>{
    const [year,month,day]=date.slice(0,10).split('-');
    return {'%Y':year,'%s':Date.parse(date)/1000,'%d':day,'/ %m':'/ '+month}[pattern];
  });
  const archives=engine.parseAndRenderSync(read('_layouts/archives.html').replace(/^---[\s\S]+?---/,''),
    {site,lang:site.lang});
  const tags=Object.fromEntries(['EMLOG','Git','JavaScript','Markdown','MySQL','PHP','写作','工具','开源','设计'].map(t=>[t,[1,2]]));
  const tagIndex=engine.parseAndRenderSync(read('_layouts/tags.html').replace(/^---[\s\S]+?---/,''),
    {site:{...site,tags}});
  const search=engine.parseAndRenderSync(read('_includes/search-loader.html').match(/{% capture result_elem %}([\s\S]+?){% endcapture %}/)[1],
    {site,include:{lang:site.lang}}).replace('{title}',posts[0].title).replace('{content}',posts[0].description)
    .replace('{url}',posts[0].url).replace('{categories}','<div class="me-sm-4"><i class="far fa-folder fa-fw"></i>技术笔记, 开发</div>')
    .replace('{tags}','<div><i class="fa fa-tag fa-fw"></i>写作, Markdown</div>');
  return {home,header,tasks,notes,code,nav,pagination,archives,tagIndex,search,reader,layout};
}

// Share raw text with PHP. Generate the reference exclusively from locked Liquid.
function layoutReference(engine,read,site,posts) {
  const s=JSON.parse(fs.readFileSync('tests/layout.json'));
  const lang=site.lang;
  const items=posts.map(p=>({...p}));
  for (const [i,k] of ['title','second','short','empty'].entries()) {
    items[i].title=s[k];
    items[i].description=['短摘要',''][i-2] ?? s.description;
  }
  items[0].image={path:'/blog/samples/landscape.svg'};
  const context={lang,include:{lang},site:{...site,title:s.site,tagline:s.tagline,
    posts:items,social:{...site.social,name:s.author}}};
  const render=(template,extra={})=>engine.parseAndRenderSync(template,{...context,...extra});
  const wrap=(input,layout)=>render(read('_includes/refactor-content.html'),{page:{layout},include:{lang,content:input}});
  const cards=wrap(render(read('_layouts/home.html').replace(/^---[\s\S]*?---/,''),{
    page:{layout:'home'},paginator:{page:1,per_page:5,total_pages:1,posts:items}}),'home');
  const profile=render(read('_includes/sidebar.html').match(/<header [\s\S]*?<\/header>/)[0]);
  const year=new Intl.DateTimeFormat('en-US',{year:'numeric',timeZone:'Asia/Shanghai'}).format(new Date());
  const footer=render(read('_includes/footer.html').replace("{{ 'now' | date: '%Y' }}",year).replace('>Jekyll<','>EMLOG<'));
  const makeHeader=image=>wrap(render(read('_layouts/post.html').match(/<header>[\s\S]*?<\/header>/)[0],
    {page:{...items[1],title:s.title,image},content:'一段文字'}),'post');
  return {cards,profile,footer,plain:makeHeader(null),cover:makeHeader({path:'/blog/samples/landscape.svg',alt:s.caption})};
}

function readingReference(engine,read,site,posts) {
  const layout=read('_layouts/post.html');
  const withCover={...posts[1],description:'代码、表格与公式的排版示例。',
    image:{path:'/blog/samples/landscape.svg',alt:'湖边的日落'},previous:posts[0],next:posts[2],
    categories:['技术笔记','开发'],tags:['Markdown','写作'],toc:true,content:'<h2>湖边散步</h2>',layout:'post'};
  const lang=site.lang;
  const vars={lang,include:{lang},page:withCover,
    site:{...site,toc:true,title:'Chirpy',data:{...site.data,share:parse(read('_data/share.yml'))}}};
  const render=(text,extra={})=>engine.parseAndRenderSync(text,{...vars,...extra});
  const media=(content,page=withCover)=>render(read('_includes/refactor-content.html'),{page,include:{lang,content}});
  const header=media(render(layout.match(/<header>[\s\S]*?<\/header>/)[0],{content:posts[1].description}));
  const photo=media('<p><img src="/blog/samples/landscape.svg" alt="湖边的日落"><em>湖边的日落</em></p>');
  const pictured=posts.map((p,i)=>i?p:{...p,image:{path:'/blog/content/templates/chirpy-emlog/assets/img/favicons/web-app-manifest-512x512.png'}});
  const home=media(render(read('_layouts/home.html').replace(/^---[\s\S]*?---/,''),
    {site:{...site,posts:pictured},page:{layout:'home'},paginator:{page:1,per_page:5,total_pages:1,posts:pictured}}),{layout:'home'});
  const nav=render(read('_includes/post-nav.html'));
  const disabled=render(read('_includes/post-nav.html'),{page:{}});
  const tail=render(layout.match(/<div class="post-tail-wrapper[\s\S]*?<!-- div\.post-tail-wrapper -->/)[0]);
  const related=render(read('_includes/related-posts.html').split('{% if relate_posts.size > 0 %}').pop()
    .replace(/{% endif %}\s*$/,''),{relate_posts:posts.slice(1,4)});
  const toc=render(read('_includes/toc.html'));
  const popup=render(layout.match(/<dialog id="toc-popup"[\s\S]*?<\/dialog>/)[0]);
  return {header,photo,home,nav,disabled,tail,related,toc,popup};
}
