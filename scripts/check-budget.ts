import { gzipSync } from 'node:zlib';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
// What a visitor downloads before touching anything, per page: someone reading
// a post never fetches the home page's scripts. It was 5 KB until the
// experiments bench: Vite wraps every lazy import() in a ~0.9 KB loader that
// no setting turns off, and the tabs need their own few hundred bytes.
const MAX_FIRST_JS_GZIP = 6 * 1024;
// Each experiment that downloads when its tab is first opened.
const MAX_LAZY_JS_GZIP = 4 * 1024;
const MAX_HTML_GZIP = 30 * 1024;

// JSON-LD sits in a <script> tag but is data, not code the browser runs.
const INLINE_SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const SCRIPT_SRC = /<script\b[^>]*\bsrc=["']([^"']+)["']/gi;
// Static imports only: `import(` is a lazy load and stays out of the first visit.
const STATIC_IMPORT = /\b(?:import|export)\s*(?:[\w*{}\s,$]*?\bfrom\s*)?["']((?:\.{1,2})?\/[^"']+)["']/g;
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
const jsFiles = files.filter((f) => f.endsWith('.js'));
const jsSize = new Map(await Promise.all(jsFiles.map(async (f) => [f, gzipped(await readFile(f, 'utf8'))] as const)));

const at = (from: string, spec: string) => (spec.startsWith('/') ? join(DIST, spec) : resolve(from, spec));

async function followImports(code: string, from: string, eager: Set<string>) {
  for (const [, spec] of code.matchAll(STATIC_IMPORT)) await firstLoad(at(from, spec!), eager);
}

async function firstLoad(file: string, eager: Set<string>) {
  if (eager.has(file)) return;
  // A file the page asks for but the build never wrote would otherwise just
  // drop out of the count, and the budget would pass for the wrong reason.
  if (!jsSize.has(file)) return failures.push(`${relative(DIST, file)} is loaded by the page but missing`);
  eager.add(file);
  await followImports(await readFile(file, 'utf8'), dirname(file), eager);
}

// A chunk is lazy only if no page loads it up front.
const eagerAnywhere = new Set<string>();

for (const file of files.filter((f) => f.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  const size = gzipped(html);
  const name = relative(DIST, file);
  console.log(`${name}\n  html   ${kb(size)}`);
  if (size > MAX_HTML_GZIP) failures.push(`${name} is ${kb(size)} gzipped, over ${kb(MAX_HTML_GZIP)}`);

  const eager = new Set<string>();
  let total = 0;
  for (const [, attrs, body] of html.matchAll(INLINE_SCRIPT)) {
    if (isJson(attrs!) || !body!.trim()) continue;
    const inline = gzipped(body!);
    total += inline;
    console.log(`  inline ${kb(inline)}`);
    await followImports(body!, dirname(file), eager);
  }
  for (const [, src] of html.matchAll(SCRIPT_SRC)) {
    if (!/^https?:/.test(src!)) await firstLoad(at(dirname(file), src!), eager);
  }
  for (const js of eager) {
    total += jsSize.get(js)!;
    eagerAnywhere.add(js);
    console.log(`  first  ${relative(DIST, js)}  ${kb(jsSize.get(js)!)}`);
  }
  console.log(`  first-load JS ${kb(total)} (budget ${kb(MAX_FIRST_JS_GZIP)})`);
  if (total > MAX_FIRST_JS_GZIP) failures.push(`${name} loads ${kb(total)} of JS gzipped up front, over ${kb(MAX_FIRST_JS_GZIP)}`);
}

for (const [file, size] of jsSize) {
  if (eagerAnywhere.has(file)) continue;
  console.log(`lazy   ${relative(DIST, file)}  ${kb(size)}`);
  if (size > MAX_LAZY_JS_GZIP) failures.push(`${relative(DIST, file)} is ${kb(size)} gzipped, over ${kb(MAX_LAZY_JS_GZIP)}`);
}

if (failures.length) {
  console.error(`\nBudget failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('Budget OK.');
