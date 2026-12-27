import fs from 'node:fs';

export const table=(head,rows)=>'<div class="viewport" tabindex="0"><table><thead><tr>'+
  head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
export function reportPage(model,file,title,sub,content) {
  const version=model.version;
  const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} · Chirpy ${version}</title><style>
  :root{color-scheme:light dark;--ink:#20232a;--faint:#616773;--blue:#1769a8;--line:#dde1e7;--surface:#f7f9fc}
  @media(prefers-color-scheme:dark){:root{--ink:#ddd;--faint:#b2b5bf;--blue:#8bc8ff;--line:#393b41;--surface:#24262b}}
  *{box-sizing:border-box}body{font:16px/1.7 system-ui,sans-serif;margin:0 auto;max-width:68rem;padding:clamp(.85rem,4vw,3rem);color:var(--ink)}
  header,footer{color:var(--faint);font-size:.88rem}header,footer,p,li,summary{overflow-wrap:anywhere}h1{font-size:clamp(1.7rem,5vw,2.6rem);line-height:1.3}
  h2{margin-top:2rem;font-size:1.2rem}strong{color:var(--blue)}.intro{background:var(--surface);border-left:.25rem solid var(--blue);padding:1rem}
  .viewport{overflow:auto}table{font-variant-numeric:tabular-nums;border-collapse:collapse;width:100%;white-space:nowrap}
  th,td{border-bottom:1px solid var(--line);text-align:right;padding:.6rem .7rem}th:first-child,td:first-child{text-align:left}
  footer{margin-top:2.5rem;border-top:1px solid var(--line);padding-top:1rem}meter{accent-color:var(--blue)}
  </style><header>Chirpy for EMLOG　/　${version}　·　独立环境测试</header>
  <h1>${title}</h1><p class="intro">${sub}</p>${content}
  <footer>安装包 SHA-256　${model.sha}${model.baseline?'<br>对照安装包 SHA-256　'+model.baseline:''}</footer></html>`;
  fs.writeFileSync(file,html);
  return file;
}
