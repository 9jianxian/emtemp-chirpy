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
    title: row.log_title, url:row.log_url, pin:row.top==='y',description:row.log_description,
    date:new Date(row.date*1000).toISOString(),
    categories:[[],['技术笔记'],['技术笔记','开发'],['随笔']][row.sortid]
  }));
  const site = {lang:'zh-CN',data:{locales:{'zh-CN':parse(read('_data/locales/zh-CN.yml'))}},posts,
    social:{name:'Chirpy',links:['/blog/?author=1']}};
  const home = engine.parseAndRenderSync(read('_layouts/home.html').replace(/^---[\s\S]*?---/,''),
    {site,page:{},paginator:{page:1,per_page:5,total_pages:1,posts}});
  const header = engine.parseAndRenderSync(read('_layouts/post.html').match(/<header>[\s\S]*?<\/header>/)[0],
    {site,lang:site.lang,page:{...posts[1],description:'代码、表格与公式的排版示例。'},content:logs[1].log_description});
  // Supply the checkbox markup normally produced by Kramdown to Chirpy itself.
  const tasks = engine.parseAndRenderSync(read('_includes/refactor-content.html'), {
    include: {content: '<ul class="task-list">' +
      ['已完成任务', '另一个已完成任务', '未完成任务', '另一个未完成任务', '<del>已取消任务</del>（带删除线）']
        .map((label,i) => '<li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" disabled="disabled"' +
          (i < 2 ? ' checked="checked"' : '') + ' /> ' + label + '</li>').join('') + '</ul>'}
  });
  return {home,header,tasks};
}
