---
title: How this blog works
description: A tour of the blog on this site, written with every feature it has, from math and code to the contents list that follows you down the page.
date: 2026-12-20
---

This blog lives inside the same Astro app as the rest of the site. A post is a Markdown file, the build turns it into plain HTML, and the page you are reading starts with less than 3 KB of JavaScript. This first post doubles as a test page: it uses every feature the blog has.

## Writing a post

Each post is one file in `src/content/blog/`. The file name becomes the address, so `how-this-blog-works.md` lives at `/blog/how-this-blog-works/`. A short block at the top describes the post:

```yaml
title: How this blog works
description: A tour of this blog, using every feature it has.
date: 2026-12-20
draft: false
```

The build checks that block before it builds anything:

1. The title and the date must be there.
2. The description must be 50 to 160 characters, because search engines show it under the link.
3. A post marked `draft: true` shows while I write it locally and never reaches the live site.

> A post that breaks the rules fails the build, so a broken page can't go live by accident.

## Math without the weight

I studied physics, so equations had to work. Inline math sits in a sentence, like the period of a small swing, $T = 2\pi\sqrt{L/g}$. Display math gets its own line:

$$
t_\text{read} = \max\left(1,\ \operatorname{round}\frac{w}{230}\right)
$$

That is the reading time at the top of each post: $w$ words at 230 words a minute, never less than one minute. KaTeX turns the math into HTML when the site builds, so your browser downloads no math library at all.

## Code that follows the theme

Code blocks are coloured when the site builds, and the colours switch with light and dark mode. This is the heart of the script that marks the section you are reading in the contents list beside the post on wider screens:

```ts
const mark = () => {
  const line = innerHeight / 3;
  const current = sections.findLastIndex(
    ({ head }) => head.getBoundingClientRect().top < line,
  );
  sections.forEach(({ link }, i) => {
    if (i === current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
};
```

It runs on scroll, at most once per frame. A heading counts as read once it passes the top third of the screen, and reaching the bottom of the post marks the last section.

## Small by default

Every page has a budget, and the build fails when a page goes over it:

- **8 KB** of JavaScript on first load, counted per page.
- **30 KB** of HTML.
- **4 KB** for each piece of JavaScript that loads later.

This page uses about 2.6 KB of its 8 KB. The riverbed at the bottom adds about 3 KB, and only once you scroll near it.

---

## Following along

New posts show up in three places:

- The *Writing* section on the [home page](/).
- The list of all posts at [/blog](/blog/).
- The [RSS feed](/rss.xml), for feed readers.
