/** Dev loop: rebuild on source changes and serve dist/ at http://127.0.0.1:8000 */
import { spawn, spawnSync } from 'node:child_process';
import { watch } from 'node:fs';

const build = () => spawnSync(process.execPath, ['--import', 'tsx', 'src/build/build.ts'], { stdio: 'inherit', env: { ...process.env, SKIP_ROOT_MIRROR: '1' } });
build();
spawn(process.execPath, ['scripts/serve.mjs', 'dist', '8000'], { stdio: 'inherit' });
let timer: ReturnType<typeof setTimeout> | undefined;
for (const dir of ['src', 'public']) {
  watch(dir, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 250); });
}
