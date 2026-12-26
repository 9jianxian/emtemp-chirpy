import fs from 'node:fs';
import { once } from './bindings.mjs';

// Pin the actual releases, not the PHP version constants (Extended v2.3.0 still reports 2.2.1).
const packages = [
  { repo:'erusev/parsedown', version:'1.8.0', commit:'96baaad00f71ba04d76e45b4620f54d3beabd6f7',
    file:'Parsedown.php', license:'LICENSE.txt' },
  { repo:'erusev/parsedown-extra', version:'0.9.0', commit:'5b5b9b9d000792c7ac631aec23a6688e0b6d3dc5',
    file:'ParsedownExtra.php', license:'LICENSE.txt' },
  { repo:'BenjaminHoegh/ParsedownExtended', version:'v2.3.0', commit:'4c78094d54a0be31a197ceb224eca8606aa08199',
    file:'src/ParsedownExtended.php', license:'LICENSE.md' }
];

// EMLOG has already loaded a global Parsedown by the time the article hook runs.
// Keep the three classes private to the theme, including Extended's parent lookup.
function isolate(php, file) {
  const header = "namespace Chirpy\\Markdown;\n\nif (!defined('EMLOG_ROOT')) { exit('error!'); }";
  if (file === 'src/ParsedownExtended.php') {
    php = once(php, /namespace BenjaminHoegh\\ParsedownExtended;\s*class_alias\([^\n]+;/, header);
    php = once(php, 'extends \\ParsedownExtendedParentAlias', 'extends ParsedownExtra');
    php = once(php, "class_exists('ParsedownExtra')", 'class_exists(ParsedownExtra::class)');
    php = once(php, '\\Parsedown::version', 'Parsedown::version');
    return once(php, '\\ParsedownExtra::version', 'ParsedownExtra::version');
  }
  const imports = file === 'ParsedownExtra.php' ? '\nuse DOMDocument, DOMElement, Exception;' : '';
  return once(php, /^<\?php/, '<?php\n' + header + imports);
}

export function bundleMarkdown(checkout, stage, out) {
  const dir = out + '/lib/markdown';
  fs.mkdirSync(dir,{recursive:true});
  for (const {repo,version,commit,file,license} of packages) {
    const name = repo.split('/')[1].replace('ParsedownExtended','parsedown-extended');
    const src = stage + '/' + name;
    checkout(name, 'https://github.com/' + repo + '.git', commit, src);
    const code = fs.readFileSync(src+'/'+file,'utf8').replaceAll('\r\n','\n');
    fs.writeFileSync(dir+'/'+file.split('/').at(-1),isolate(code,file));
    fs.copyFileSync(src+'/'+license,dir+'/'+name+'-'+license);
    console.log(repo + ' ' + version);
  }
  fs.writeFileSync(dir+'/versions.json',JSON.stringify(packages,null,2));
}
