import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const LIST = fileURLToPath(new URL('./banned-terms.local', import.meta.url));
const TEXT = new Set(['.html', '.css', '.js', '.xml', '.txt', '.json', '.svg']);

// The repo is public, so the terms the page must never show can't live in it.
// They come from a gitignored file locally, or the BANNED_TERMS env var on the host.
// One term per line: `/regex/flags`, or plain text matched case-insensitively.
async function loadTerms(): Promise<string[]> {
  const raw = process.env.BANNED_TERMS ?? (await readFile(LIST, 'utf8').catch(() => ''));
  return raw
    .split(/\r?\n|;/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

function toPattern(term: string): RegExp {
  const literal = /^\/(.+)\/([a-z]*)$/.exec(term);
  if (literal) return new RegExp(literal[1]!, literal[2]);
  return new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

const BANNED = (await loadTerms()).map((term, i) => ({ label: `term #${i + 1}`, pattern: toPattern(term) }));
if (!BANNED.length) {
  console.warn('Content check skipped: no scripts/banned-terms.local file and no BANNED_TERMS env var.');
  process.exit(0);
}

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? walk(path) : [path];
    }),
  );
  return files.flat();
}

const files = (await walk(DIST)).filter((f) => TEXT.has(extname(f)));
const failures: string[] = [];

for (const file of files) {
  const text = await readFile(file, 'utf8');
  for (const { label, pattern } of BANNED) {
    if (pattern.test(text)) failures.push(`${relative(DIST, file)} contains "${label}"`);
  }
}

console.log(`Scanned ${files.length} text files in dist/ for ${BANNED.length} banned terms.`);
if (failures.length) {
  console.error(`\nContent check failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('Content OK.');
