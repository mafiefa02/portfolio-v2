import tokens from '@afiefabd/design/tokens.json';
import { SITE } from './site';

export type Link = { label: string; href: string };

/** `text` is the one-line summary the page shows. `detail` is the full record
    agents read through get_experience, so it keeps the specifics the page drops. */
export type Highlight = { text: string; detail: string; metric?: string };

export type Job = {
  role: string;
  org: string;
  time: string;
  summary: string;
  highlights: Highlight[];
  stack: string[];
};

export type Row = { name: string; text: string; time: string };

export type Project = {
  name: string;
  kind: string;
  time: string;
  text: string;
  detail: string;
  metric?: string;
  stack: string[];
  link?: string;
  status: 'live' | 'past';
};

export const profile = {
  name: 'Afief Abdurrahman',
  tagline: 'I build software with a team of AI agents.',
  subline: 'Full-stack engineer · Go, TypeScript, Next.js, Kotlin, Swift',
  intro:
    'I studied physics, so I treat software like an experiment: change one thing, measure it, keep what holds up. These days I direct AI agents that write most of the code, and I own the decisions, the reviews and the proof that it works.',
  email: 'afief@afiefabd.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/mafiefa02' },
    { label: 'LinkedIn', href: 'https://linkedin.com/in/mafiefa/' },
    { label: 'Upwork', href: 'https://www.upwork.com/freelancers/~0120241e9c7a598527' },
  ] satisfies Link[],
};

export const seo = {
  canonical: `${SITE}/`,
  title: 'Afief Abdurrahman, Full-Stack Engineer',
  description:
    'Afief Abdurrahman is a full-stack engineer in Indonesia who builds web and mobile software with a team of AI agents.',
  ogImage: `${SITE}/og.png`,
  ogImageAlt: 'Afief Abdurrahman, I build software with a team of AI agents.',
  // The token hex is #rrggbbaa; the colour is opaque, so the alpha byte goes.
  themeColor: tokens.accentPresets.ink.light.primary.hex.slice(0, 7),
};

export const jobs: Job[] = [
  {
    role: 'Software Engineer',
    org: 'Retail tech company, Indonesia',
    time: 'Aug 2026 – now',
    summary:
      'Full-stack across Go, Postgres, web and native mobile, on merchant onboarding, device logistics and field-sales tools.',
    highlights: [
      {
        text: 'Automated courier booking, from the cheapest rate to returns.',
        detail:
          'Courier booking that compares courier rates and books the cheapest, with cancel, retry and return flows.',
      },
      {
        text: 'Traced slow pages to their root cause in the database and fixed them there.',
        detail:
          'A list page read 257k database blocks to show 10 rows. Paginating before reading the rows fixed it: 257k blocks down to the 10 rows on screen.',
      },
      {
        text: 'Built monthly stock counts that end in a signed record.',
        detail: 'Monthly stock count that works from a frozen snapshot of the stock and ends in a signed record.',
      },
      {
        metric: '0 jumps',
        text: 'Set quality bars that CI enforces, like pages that never jump while loading.',
        detail: 'Loading screens that never make the page jump (no layout shift), enforced by a check in CI.',
      },
    ],
    stack: ['Go', 'Postgres', 'Next.js', 'Kotlin', 'SwiftUI', 'Kubernetes'],
  },
  {
    role: 'Software Engineer',
    org: 'Freelance on Upwork · 2 clients',
    time: 'Feb 2026 – now',
    summary:
      'A home-inventory platform with native iOS and Android apps, and a reporting platform people query in plain English.',
    highlights: [
      {
        text: 'Brought AI into the product: people ask in plain English and get answers from their own data, safely.',
        detail:
          'An “Ask AI” tool that turns plain English into ClickHouse SQL, streams its tool calls to the user as it works, and applies row-level security so each user only sees the rows they may see.',
      },
      {
        metric: '~3000×',
        text: 'Reshaped how reports store data, so each one reads a sliver of what it did.',
        detail:
          'Cut a report’s BigQuery scans from 15 GiB to 4.97 MB (about 3000× less data read) by moving it onto a clustered current-state table.',
      },
      {
        metric: 'iOS + Android',
        text: 'Built native apps for both platforms and shipped them to Google Play.',
        detail:
          'Built the native iOS (SwiftUI) and Android (Jetpack Compose) apps for the home-inventory platform and shipped them to Google Play.',
      },
      {
        text: 'Caught a rare timing bug by checking every possible order of events.',
        detail: 'Found a race condition by model-checking every order of events: 2.4M states explored.',
      },
    ],
    stack: ['Next.js', 'ClickHouse', 'BigQuery', 'Firebase', 'SwiftUI', 'Compose'],
  },
];

export const earlierRoles: Row[] = [
  {
    name: 'Junior Software Engineer',
    text: 'Digital agency, Jakarta · ASP.NET and Go backends',
    time: 'Dec 2025 – Jun 2026',
  },
  {
    name: 'Frontend Engineer (freelance)',
    text: 'Bandung · Modular React and Vue, strict linting, faster renders',
    time: 'Mar – Dec 2025',
  },
  {
    name: 'Frontend Engineer (contract)',
    text: 'E-commerce startup · Real-time chat, checkout, scheduling',
    time: 'May – Sep 2024',
  },
];

export const projects: Project[] = [
  {
    name: 'Design system',
    kind: 'Open source · this site uses it',
    time: '2026',
    text: 'A design system for web, iOS and Android that my AI agents follow too.',
    detail:
      'My taste written down once, so every app and every AI agent builds the same way: design tokens, rules with the reason for each, and a lint that catches drift. One source for web, SwiftUI and Compose, published on npm as @afiefabd/design. This site uses it.',
    metric: '48 rules',
    stack: ['Web, SwiftUI, Compose', 'npm @afiefabd/design'],
    link: 'https://design.afiefabd.com',
    status: 'live',
  },
  {
    name: 'MBS Samarinda',
    kind: 'Client · school group',
    time: '2026',
    text: 'Websites and online admissions for a group of three schools.',
    detail:
      'Sites for three schools in one school group, a CMS, and online admissions where families register, upload documents and pay.',
    metric: '127 merged PRs',
    stack: ['Next.js', 'Strapi', 'Better Auth', 'Drizzle', 'Docker'],
    link: 'https://github.com/mbs-samarinda/mbs',
    status: 'live',
  },
  {
    name: 'WordleX',
    kind: 'Side project',
    time: '2026',
    text: 'A daily word game in English and three languages of Indonesia.',
    detail: 'A daily word game in English, Indonesian, Sundanese and Javanese.',
    metric: '4 languages',
    stack: ['TanStack Start', 'Fastify', 'Supabase'],
    link: 'https://wordlex.afiefabd.com',
    status: 'live',
  },
  {
    name: 'Agent workbench',
    kind: 'Tooling',
    time: '2026',
    text: 'My own setup for running many AI agents at once without them colliding.',
    detail:
      'A machine that runs my AI agents in parallel: shared rules every agent follows, task claims so two agents never take the same step, and a live page showing the machine’s load. About 3,000 agent threads so far.',
    metric: '~3,000 agent threads',
    stack: ['Go', 'Claude Code', 'Tailscale'],
    status: 'live',
  },
  {
    name: 'Genta',
    kind: 'Side project',
    time: '2025 – now',
    text: 'A desktop app that rings school bells on schedule.',
    detail: 'A desktop app that rings school bells on schedule, with schedule presets, custom bell audio and auto-updates.',
    stack: ['Tauri', 'Rust', 'SQLite'],
    link: 'https://github.com/mafiefa02/genta',
    status: 'live',
  },
  {
    name: 'EUREKA! ITB 2024',
    kind: 'National physics olympiad',
    time: '2024',
    text: 'Led a team of three to build the site and dashboard for a national physics olympiad.',
    detail:
      'Public site and internal dashboard for a national physics olympiad: registration, verification, announcements and scoring. I led a team of three developers. The site had 10,000+ visitors.',
    metric: '10,000+ visitors',
    stack: ['Next.js', 'Postgres', 'Drizzle'],
    link: 'https://eurekaitb.com',
    status: 'live',
  },
  {
    name: 'atur-kelas',
    kind: 'Side project',
    time: '2025',
    text: 'Builds clash-free weekly timetables for schools.',
    detail: 'Builds clash-free weekly timetables for Indonesian schools. Retired.',
    stack: ['TanStack Start', 'Drizzle'],
    link: 'https://github.com/mafiefa02/atur-kelas',
    status: 'past',
  },
];

export const earlier: Row[] = [
  { name: 'IS HIMAFI ITB', text: 'Learning site for 200+ students', time: '2023' },
  { name: 'XVI Cinema', text: 'Movie ticket booking, COMPFEST', time: '2023' },
  { name: 'Santri Tertib', text: 'School discipline records', time: '2023' },
];

export const awards: Row[] = [
  { name: 'Global Hackatom Indonesia 2025', text: '2nd place, national', time: 'Jul 2025' },
  { name: 'Bangkit Academy', text: 'Top 50 Product Capstone', time: 'Jun 2024' },
  { name: 'ITB GEMASTIK 2024', text: 'Top 3, software development selection', time: 'Jun 2024' },
];

export const education: Row[] = [
  { name: 'Institut Teknologi Bandung', text: 'B.Sc. Physics, minor in Mathematics', time: '2021 – 2025' },
  { name: 'Bangkit Academy', text: 'Machine Learning path graduate (Google, Tokopedia, Gojek, Traveloka)', time: '2024' },
];
