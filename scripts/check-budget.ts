import { gzipSync } from 'node:zlib';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const MAX_JS_GZIP = 5 * 1024;
const MAX_HTML_GZIP = 30 * 1024;

// JSON-LD sits in a <script> tag but is data, not code the browser runs.
const INLINE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const isJson = (attrs: string) => /type\s*=\s*["']?application\/(ld\+)?json/i.test(attrs);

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

const gzipped = (text: string) => gzipSync(Buffer.from(text, 'utf8')).length;
const kb = (bytes: number) => `${(bytes / 1024).toFixed(2)} KB`;

const files = await walk(DIST);
const failures: string[] = [];
let jsTotal = 0;

for (const file of files.filter((f) => f.endsWith('.js'))) {
  const size = gzipped(await readFile(file, 'utf8'));
  jsTotal += size;
  console.log(`  js     ${relative(DIST, file)}  ${kb(size)}`);
}

for (const file of files.filter((f) => f.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  const size = gzipped(html);
  const name = relative(DIST, file);
  console.log(`  html   ${name}  ${kb(size)}`);
  if (size > MAX_HTML_GZIP) failures.push(`${name} is ${kb(size)} gzipped, over ${kb(MAX_HTML_GZIP)}`);

  for (const [, attrs, body] of html.matchAll(INLINE_SCRIPT)) {
    if (isJson(attrs!) || !body!.trim()) continue;
    const inline = gzipped(body!);
    jsTotal += inline;
    console.log(`  inline ${name}  ${kb(inline)}`);
  }
}

console.log(`\nTotal JS: ${kb(jsTotal)} gzipped (budget ${kb(MAX_JS_GZIP)})`);
if (jsTotal > MAX_JS_GZIP) failures.push(`total JS is ${kb(jsTotal)} gzipped, over ${kb(MAX_JS_GZIP)}`);

if (failures.length) {
  console.error(`\nBudget failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('Budget OK.');
