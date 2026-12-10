// main.ts — hands the game in: copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit library, unchanged.
// Deterministic: same repository, same bytes, twice. Never removes the
// output directory itself; empties its contents only.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = import.meta.dirname;
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) {
  rmSync(join(out, name), { recursive: true, force: true });
}
for (const dir of ['game', 'screenshots']) {
  const src = join(repo, dir);
  if (!existsSync(src)) throw new Error(`missing ${dir}/ in repository`);
  cpSync(src, join(out, dir), { recursive: true });
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
console.log('dossier written');
