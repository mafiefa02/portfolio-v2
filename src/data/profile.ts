// Spelled the way Node needs too, because scripts/build-og.ts reads this file without a bundler.
import tokens from '@afiefabd/design/tokens.json' with { type: 'json' };
import { SITE } from './site.ts';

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
  /** Agent-only: work worth knowing that the page leaves out to stay short. */
  notes?: string[];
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
  links?: Link[];
  status: 'live' | 'past';
};

export const profile = {
  name: 'Afief Abdurrahman',
  fullName: 'Muhammad Afief Abdurrahman',
  tagline: 'I build software with a team of AI agents.',
  subline: 'Full-stack engineer in Indonesia · Go, TypeScript, Next.js, Kotlin, Swift',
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
  title: 'Afief Abdurrahman, Full-Stack Engineer in Indonesia',
  description:
    'Muhammad Afief Abdurrahman is a full-stack engineer in Indonesia who builds web and mobile apps in Go, Next.js, Kotlin and Swift with a team of AI agents.',
  ogImage: `${SITE}/og.png`,
  ogImageAlt: 'Afief Abdurrahman, I build software with a team of AI agents.',
  // The token hex is #rrggbbaa; the colour is opaque, so the alpha byte goes.
  themeColor: tokens.accentPresets.ink.light.primary.hex.slice(0, 7),
};

export const jobs: Job[] = [
  {
    role: 'Full-stack Engineer',
    org: 'Payments company, Indonesia',
    time: 'Aug 2026 – now',
    summary:
      'A QRIS payments platform for merchants: onboarding, live transactions, payment devices and field sales. Go, Postgres, web and native mobile.',
    highlights: [
      {
        text: 'Merchants see every incoming payment the moment it lands.',
        detail:
          'Full-stack features on the merchant app: account onboarding, QRIS/NMID access, real-time incoming-transaction monitoring, and store profile and settings.',
      },
      {
        text: 'Automated courier booking for payment devices, from the cheapest rate to returns.',
        detail:
          'Courier booking that compares courier rates and books the cheapest, with cancel, retry and return flows. Part of wider work across merchant, service, SIM-card and monitoring data for QRIS soundbox deployments.',
      },
      {
        text: 'Traced slow pages to their root cause in the database and fixed them there.',
        detail:
          'A list page read 257k database blocks to show 10 rows. Paginating before reading the rows fixed it: 257k blocks down to the 10 rows on screen.',
      },
      {
        metric: '0 jumps',
        text: 'Set quality bars that CI enforces, like pages that never jump while loading.',
        detail: 'Loading screens that never make the page jump (no layout shift), enforced by a check in CI.',
      },
    ],
    notes: ['Monthly stock count that works from a frozen snapshot of the stock and ends in a signed record.'],
    stack: ['Go', 'Postgres', 'Next.js', 'Kotlin', 'SwiftUI', 'Kubernetes'],
  },
  {
    role: 'Full-stack Engineer, part-time',
    org: 'Home-inventory startup · Upwork',
    time: 'Jun 2026 – now',
    summary: 'A platform where households catalogue everything they own, on the web and native iOS and Android apps.',
    highlights: [
      {
        text: 'Made sharing a household safe: invite people, and take access back when needed.',
        detail:
          'Multi-member households: secure single-use invites, membership fan-out, revocation, and Firestore rules that isolate each household. Live household workflows over 13,000–14,000+ inventory rows.',
      },
      {
        text: 'Made uploading a thousand photos at once just work.',
        detail:
          'Redesigned the upload pipeline for batches of 1,000–2,000 photos: resumable uploads, ingestion triggered by Cloud Storage, HEIC conversion, self-healing reconciliation, and completion tracked on the server.',
      },
      {
        metric: '~3000×',
        text: 'Reshaped how reports store data, so each one reads a sliver of what it did.',
        detail:
          'Replaced a ~36 GiB log-replay view with a typed, clustered current-state table synced from Firestore. Production parity held at 167,115 rows while BigQuery scans fell from ~15 GiB to 4.97 MB (about 3000× less data read).',
      },
      {
        metric: 'iOS + Android',
        text: 'Built native apps for both platforms and shipped them to Google Play.',
        detail: 'Built the native iOS (SwiftUI) and Android (Jetpack Compose) apps and shipped them to Google Play.',
      },
    ],
    notes: [
      'AI review pipeline with immediate, sequenced and Vertex AI batch grading modes, queue-drain scheduling, retry limits, terminal failure handling, and admin run-now controls.',
      'Found a race condition by model-checking every order of events: 2.4M states explored.',
    ],
    stack: ['Next.js', 'Firebase', 'BigQuery', 'Vertex AI', 'SwiftUI', 'Compose'],
  },
  {
    role: 'Full-stack Engineer, part-time',
    org: 'Campaign fundraising startup · Upwork',
    time: 'Feb – Jun 2026',
    summary:
      'A fundraising CRM and call-time platform for US political campaigns. I wrote the designs for its reporting, AI chat and onboarding.',
    highlights: [
      {
        text: 'Designed an AI chat that answers campaign staff from their own data, safely. The team built it from my design.',
        detail:
          'Designed the reporting GUI and “Ask AI” chat, then left before building it; the team went on to build it from this design with some changes. Design: reports built from insights that share a time range and filters; a chat on the Vercel AI SDK whose streaming tool calls (get_schema, create_insight, edit_insight, run SQL) turn plain English into ClickHouse SQL; AI-written SQL runs under the same per-organisation row policies as the manual SQL editor.',
      },
      {
        text: 'Built the reporting backbone, so heavy reports never slow down the live dialer.',
        detail:
          'Wrote the reporting design doc, then built it: Postgres replicated to ClickHouse in real time with PeerDB change data capture; organisation isolation with ClickHouse row policies generated from one list of replicated tables, including parent and child organisations; a ClickHouse view migration system (views defined in code, a generated snapshot, locking); and analytics integration tests in GitHub Actions on Docker Compose.',
      },
      {
        text: 'Designed and led automated customer onboarding, from invite to signed contract and payment.',
        detail:
          'Design doc and lead for automating onboarding back-office work: an Inngest workflow that provisions the Clerk organisation and invitations, single-use Stripe Checkout Sessions (chosen over Payment Links, which allowed duplicate subscriptions), a contract-signing page with versioned templates, the signed PDF stored privately and emailed, reminder and drip emails on days 1, 3, 7 and 12, and steps that are safe to re-run.',
      },
      {
        text: 'Gave users control over exports: pick what to export, or just one saved list.',
        detail:
          'Selective export: an export modal, an ID filter in the Inngest export workflow, and a reusable record picker with infinite scroll, covered by integration and Playwright end-to-end tests.',
      },
    ],
    notes: [
      'Put the existing Twilio code behind a provider-agnostic telecom interface, so other phone providers can be added later.',
      'Split large static contact lists into several lists, with a server-side check and integration tests.',
      'Split large pull requests into reviewable pieces; design docs went through review with the tech lead and founder before becoming tickets.',
    ],
    stack: ['Next.js', 'Supabase', 'ClickHouse', 'Inngest', 'Clerk', 'Vercel AI SDK'],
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
    text: 'Bandung · React and Vue; a modular codebase that cut feature build time by about 20%',
    time: 'Mar – Dec 2025',
  },
  {
    name: 'Frontend Engineer (contract)',
    text: 'E-commerce startup · Real-time buyer–seller chat, checkout, calendar-style scheduling',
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
    text: 'A daily word game in English, Afrikaans and three languages of Indonesia.',
    detail: 'A daily word game in English, Indonesian, Sundanese, Javanese and Afrikaans, with 5, 6 and 7 letters.',
    metric: '5 languages',
    stack: ['Astro', 'Effect', 'Supabase'],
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
    text: 'A desktop app that rings school bells on schedule. I’m rewriting it as version 2, which isn’t ready yet.',
    detail:
      'A Windows app that rings scheduled bells from the system tray, with or without internet. Version 1, built with Tauri and Rust, is the released one, with schedule presets, custom bell audio and auto-updates. Version 2 is a rewrite in Electron and TypeScript. It is in alpha and not ready for use.',
    stack: ['Electron', 'TypeScript', 'SQLite'],
    link: 'https://github.com/mafiefa02/genta',
    status: 'live',
  },
  {
    name: 'EUREKA! ITB 2024',
    kind: 'National physics competition',
    time: '2024',
    text: 'Led a five-person dev team to build the site and dashboard for a national physics competition.',
    detail:
      'Public site and participant dashboard for a national physics competition run by HIMAFI ITB, with two tracks for high school and university students: a physics olympiad and a scientific-writing contest. The dashboard handled sign-up, teams, payment-proof upload and review, abstract and full-paper uploads, staged rounds and email. Its accounts also signed participants in to the online exam platform. I led the five-person dev team and wrote most of the commits in both repos. The site had 10,000+ visitors.',
    metric: '10,000+ visitors',
    stack: ['Next.js', 'Postgres', 'Drizzle', 'Auth.js'],
    link: 'https://eureka-itb24.vercel.app',
    links: [
      { label: 'Dashboard', href: 'https://dashboard.eurekaitb.com/login' },
      { label: 'Site code', href: 'https://github.com/EUREKA-ITB/eureka-itb24' },
      { label: 'Dashboard code', href: 'https://github.com/EUREKA-ITB/eureka-itb24-dashboard' },
    ],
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
