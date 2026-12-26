import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const env={...process.env};
if (!env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('.work/browsers'))
  env.PLAYWRIGHT_BROWSERS_PATH=path.resolve('.work/browsers');
for (const engine of ['firefox','webkit'])
  execFileSync(process.execPath,['tests/browser.mjs','dist/chirpy-emlog',engine],{stdio:'inherit',env});
