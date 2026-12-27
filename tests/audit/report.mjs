import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function publish(report,dir) {
  const output='dist/chirpy-audit-'+report.version+'.html';
  const images={};
  const measurements=[['view','page','region','jekyll','emlog','pixels','percent']];
  for(const row of report.records) for(const shot of Object.values(row.shots)) {
    for(const key of ['a','b','diff']) {
      if(shot[key]) images[shot[key]]='data:image/png;base64,'+fs.readFileSync(path.join(dir,shot[key]),'base64');
    }
  }
  for(const row of report.records) for(const [region,shot] of Object.entries(row.shots)) {
    if (!shot.size) shot.size=[shot.a,shot.b].map(file=>{
      if (!file) return '-';
      const png=fs.readFileSync(path.join(dir,file));
      return png.readUInt32BE(16)+'×'+png.readUInt32BE(20);
    });
    measurements.push([row.mode,row.id,region,...(shot.size||['-','-']),shot.pixels??'-',shot.percent??'-']);
  }
  fs.writeFileSync(dir+'/measurements.tsv',measurements.map(fields=>fields.join('\t')).join('\n')+'\n');
  const data=JSON.stringify({report,images}).replaceAll('<','\\u003c');
  const html=fs.readFileSync(new URL('./report.html',import.meta.url),'utf8');
  fs.writeFileSync(output,html.replace('/*DATA*/',()=>data));
  console.log(output,Object.keys(images).length,'PNG files embedded');
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const dir='.work/audit/report';
  publish(JSON.parse(fs.readFileSync(dir+'/results.json','utf8')),dir);
}
