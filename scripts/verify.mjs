import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

const env={...process.env};
if (!env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.work/browsers'))
  env.PLAYWRIGHT_BROWSERS_PATH=resolve('.work/browsers');
function run(...args) {
  console.log('Checking',args.join(' '));
  execFileSync(process.execPath,args,{env,stdio:'inherit',windowsHide:true});
}
const mode=process.argv[2];
if (mode && mode!=='--site') throw Error('Usage: npm run verify [-- --site]');
if (!mode) {
  run('tests/browser.mjs');
  run('tests/engines.mjs');
  run('tests/audit/prepare.mjs');
  // prepare includes release:check and the theme audit used by the site reports.
  run('scripts/release.mjs','prepare');
} else {
  run('tests/audit/theme.mjs');
}
for (const arg of ['--settings-only','--pwa-only','--pwa-engines','--browsing-only','--comments-only','--widgets-only']) {
  if (arg==='--pwa-engines') run('tests/engines.mjs','--pwa');
  else run('tests/audit/run.mjs',arg);
}
run('tests/audit/cache.mjs');
if (!mode) {
  run('tests/audit/run.mjs');
  run('tests/audit/settings-reports.mjs');
}
console.log('Verification completed',mode||'full');
