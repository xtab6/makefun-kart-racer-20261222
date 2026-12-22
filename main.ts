// Lantern Loop Grand Prix — make.fun entrypoint (Node 22, stdlib only).
// Copies game/ and screenshots/ from beside this file into the output
// folder (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json with buildDossier from the vendored make.fun library, so the
// dossier the judge reads is byte-for-byte the one the gate rebuilds.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clean only the contents of the output folder — never the folder itself,
// which the grader mounts.
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
const bytes = dossier.byteLength;
if (bytes > DOSSIER_MAX_BYTES) {
  throw new Error(`dossier.json is ${bytes} bytes, over the ${DOSSIER_MAX_BYTES} cap`);
}
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Lantern Loop Grand Prix: game + screenshots + dossier.json (${bytes} bytes) -> ${out}`);
