// FLUX FORGE :: build entry :: rewritten source.
// revision 2: annotation verified, executable bytes unchanged.
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(process.argv[1] || '.');
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyRecursive(source, destination) {
  const stats = statSync(source);
  if (stats.isDirectory()) {
    mkdirSync(destination, { recursive: true });
    const entries = readdirSync(source);
    for (let i = 0; i < entries.length; i++) {
      copyRecursive(join(source, entries[i]), join(destination, entries[i]));
    }
    return;
  }
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

function buildEntry() {
  mkdirSync(out, { recursive: true });
  copyRecursive(join(here, 'game'), join(out, 'game'));
  copyRecursive(join(here, 'screenshots'), join(out, 'screenshots'));

  const caps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 16777216,
    game_path_max_bytes: 1000
  };

  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log('FLUX FORGE dossier written to ' + out);
}

try {
  buildEntry();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
