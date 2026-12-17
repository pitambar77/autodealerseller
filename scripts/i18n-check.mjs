// Lists texts in the code that have no Swahili yet: every tx("…") / tx('…') with a plain string.
//   npm run i18n:check            → prints the missing texts
//   npm run i18n:check -- --json  → prints them as a JSON object ready to fill in and merge into src/i18n/sw.json
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
const sw = JSON.parse(fs.readFileSync(path.join(root, 'i18n', 'sw.json'), 'utf8'));
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (/\.(jsx?|mjs)$/.test(f.name)) files.push(p);
  }
})(root);

const missing = new Map();
const re = /\btx\(\s*(["'])((?:\\.|(?!\1)[^\\])*)\1/g;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(re)) {
    let text;
    try {
      text = JSON.parse(`"${m[2].replace(/\\'/g, "'").replace(/"/g, '\\"')}"`);
    } catch {
      continue;
    }
    const key = text.trim();
    if (!key || !/[A-Za-z]{2,}/.test(key) || sw[key]) continue;
    if (!missing.has(key)) missing.set(key, path.relative(root, file));
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify(Object.fromEntries([...missing.keys()].map((k) => [k, ''])), null, 2));
else {
  for (const [k, f] of missing) console.log(`${f}\t${JSON.stringify(k)}`);
  console.log(`\n${missing.size} text(s) without Swahili. Texts admins write themselves can be translated in Admin → Website content → Translations.`);
}
