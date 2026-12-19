import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getPosts, postUrl, writing } from '../data/posts';
import { SITE } from '../data/site';

export const GET: APIRoute = async () =>
  rss({
    title: writing.title,
    description: writing.description,
    site: SITE,
    items: (await getPosts()).map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: postUrl(post),
    })),
  });
