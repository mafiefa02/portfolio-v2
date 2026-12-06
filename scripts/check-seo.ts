import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/data/site.ts';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const CANONICAL = `${SITE}/`;

const failures: string[] = [];
const fail = (message: string) => failures.push(message);

const html = await readFile(join(DIST, 'index.html'), 'utf8');

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" };
const decode = (value: string) => value.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, name: string) => ENTITIES[name]!);

// A quoted attribute value may itself contain `>`, so the tag pattern skips over quotes.
const TAG = (name: string) => new RegExp(`<${name}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi');

// Attributes come in any order, so read each tag into a map instead of
// matching a fixed pattern per tag.
function attrs(tag: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const [, name, double, single, bare] of tag.matchAll(
    /([a-zA-Z-:]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s">]+)))?/g,
  )) {
    map[name!.toLowerCase()] = decode(double ?? single ?? bare ?? '');
  }
  return map;
}

const metas = [...html.matchAll(TAG('meta'))].map((m) => attrs(m[0]));
const links = [...html.matchAll(TAG('link'))].map((m) => attrs(m[0]));

const meta = (key: string) =>
  metas.find((m) => m.name?.toLowerCase() === key || m.property?.toLowerCase() === key)?.content;

const h1s = html.match(/<h1\b/gi)?.length ?? 0;
if (h1s !== 1) fail(`expected exactly one <h1>, found ${h1s}`);

const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim();
if (!title) fail('no <title>');

const description = meta('description');
if (!description) fail('no meta description');
else if (description.length < 50 || description.length > 160)
  fail(`meta description is ${description.length} chars, want 50-160`);

const canonical = links.find((l) => l.rel === 'canonical')?.href;
if (canonical !== CANONICAL) fail(`canonical is ${canonical ?? 'missing'}, want ${CANONICAL}`);

for (const key of ['og:title', 'og:description', 'og:url', 'twitter:card']) {
  if (!meta(key)) fail(`no ${key}`);
}

const ogImage = meta('og:image');
if (!ogImage?.startsWith('https://')) fail(`og:image is ${ogImage ?? 'missing'}, want an absolute https URL`);

const ldScript = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
if (!ldScript) fail('no JSON-LD script');
else {
  let data: Record<string, unknown> | undefined;
  try {
    data = JSON.parse(ldScript);
  } catch (error) {
    fail(`JSON-LD is not valid JSON: ${(error as Error).message}`);
  }
  if (data) {
    const graph = data['@graph'] ?? [data];
    if (!Array.isArray(graph)) fail('JSON-LD @graph is not an array');
    else {
      const person = (graph as Record<string, unknown>[]).find((node) => node['@type'] === 'Person');
      if (!person) fail('JSON-LD has no Person node');
      else if (!person.name) fail('JSON-LD Person has no name');
    }
  }
}

for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
  // An empty alt is the right answer for a decorative image, so only a missing one fails.
  if (!('alt' in attrs(tag))) fail(`<img> without alt: ${tag}`);
}

const files = await readdir(DIST);
if (!files.includes('robots.txt')) fail('no dist/robots.txt');
if (!files.includes('sitemap-index.xml')) fail('no dist/sitemap-index.xml');

// The index only points at sitemap-0.xml, so the page URLs live in the shards.
const shards = files.filter((f) => /^sitemap-\d+\.xml$/.test(f));
if (!shards.length) fail('no sitemap-N.xml shard');
const urls = new Set<string>();
for (const shard of shards) {
  const xml = await readFile(join(DIST, shard), 'utf8');
  for (const [, url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.add(url!);
}
const listed = [...urls].sort();
if (listed.length !== 1 || listed[0] !== CANONICAL)
  fail(`sitemap lists ${JSON.stringify(listed)}, want only ${CANONICAL}`);

console.log(`SEO: title "${title}", description ${description?.length} chars, sitemap ${listed.length} URL(s).`);
if (failures.length) {
  console.error(`\nSEO check failed:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
  process.exit(1);
}
console.log('SEO OK.');
