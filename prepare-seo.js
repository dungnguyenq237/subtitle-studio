// V1 compatibility shim. The V2 static build (src/build/build.ts) now generates every page, sitemap.xml,
// robots.txt and ads.txt (with the same publisher validation) into dist/. `npm test` runs it via posttest.
// Running this file directly performs the same production build.
import { spawnSync } from 'node:child_process';
const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/build/build.ts', '--strict'], { stdio: 'inherit' });
process.exit(result.status ?? 1);
