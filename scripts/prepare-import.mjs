import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initialState, phraseRows } from '../public/js/engine.js';
const dir = path.dirname(fileURLToPath(import.meta.url));
const uid = process.argv[2];
if (!uid || !/^[A-Za-z0-9_-]{10,128}$/.test(uid)) {
  console.error('Uso: node scripts/prepare-import.mjs UID_FIREBASE_DEL_CONDUTTORE > firebase-initial-data.json');
  process.exit(1);
}
const phrases = JSON.parse(fs.readFileSync(path.resolve(dir, '../seed/phrases.json'), 'utf8'));
phrases.forEach(phraseRows); // fallisce prima di creare il file se una frase non entra
const data = {
  conductors: { [uid]: true },
  games: { flora: { private: { phrases, tiePhrase: {p:"la fortuna aiuta gli audaci",c:"Proverbio"} }, public: initialState(), requests: {} } }
};
process.stdout.write(JSON.stringify(data, null, 2) + '\n');
