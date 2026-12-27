import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const env={...process.env};
if (!env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('.work/browsers'))
  env.PLAYWRIGHT_BROWSERS_PATH=path.resolve('.work/browsers');
if (process.argv.includes('--pwa'))
  execFileSync(process.execPath,['tests/audit/run.mjs','--pwa-only','--pwa-engines'],{stdio:'inherit',env});
else for (const engine of ['firefox','webkit'])
  execFileSync(process.execPath,['tests/browser.mjs','dist/chirpy-emlog',engine],{stdio:'inherit',env});
