import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

// `DRAFTS=1 astro build` lets the tests and a local preview see drafts.
const showDrafts = import.meta.env.DEV || process.env.DRAFTS === '1';

/** Every page reads posts through here, so a draft never leaks onto one of them. */
export async function getPosts() {
  const posts = await getCollection('blog', ({ data }) => showDrafts || !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const postUrl = (post: Post) => `/blog/${post.id}/`;

const WORDS_PER_MINUTE = 230;

export const readingMinutes = (post: Post) =>
  Math.max(1, Math.round((post.body ?? '').split(/\s+/).filter(Boolean).length / WORDS_PER_MINUTE));

// Dates are written as days, which parse to UTC midnight, so they print in UTC.
// A build west of Greenwich would otherwise show the day before.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthYear = (date: Date) => `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
export const fullDate = (date: Date) => `${date.getUTCDate()} ${monthYear(date)}`;

/** The /blog page and the RSS feed describe the writing the same way. */
export const writing = {
  title: 'Writing · Afief Abdurrahman',
  heading: 'Notes on physics, interfaces and the tools in between',
  description:
    'Notes by Afief Abdurrahman on physics, interfaces and the tools in between, from the experiments on this site to the code behind them.',
};
