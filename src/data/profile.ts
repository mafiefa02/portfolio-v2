import tokens from '@afiefabd/design/tokens.json';
import { SITE } from './site';

export type Link = { label: string; href: string };

export type Highlight = { text: string; metric?: string };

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
    summary: 'Full-stack work on merchant onboarding, device logistics and field-sales tools.',
    highlights: [
      { text: 'Courier booking that picks the cheapest rate, with cancel, retry and returns' },
      {
        metric: '257k → 10',
        text: 'A list page read 257k database blocks to show 10 rows. Paginating first fixed it.',
      },
      { text: 'Monthly stock count with a frozen snapshot and a signed record' },
      { metric: '0 jumps', text: 'Loading screens that never make the page jump, checked in CI' },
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
        metric: '~3000×',
        text: 'Cut a report’s BigQuery scans from 15 GiB to 4.97 MB with a clustered current-state table',
      },
      {
        text: 'An “Ask AI” tool that turns plain English into ClickHouse SQL, with streaming tool calls and row-level security',
      },
      { metric: 'iOS + Android', text: 'Built both native apps and shipped them to Google Play' },
      {
        metric: '2.4M states',
        text: 'Found a race condition by model-checking every order of events',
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
    text: 'My taste written down once, so every app and every AI agent builds the same way: tokens, rules with reasons, and a lint that catches drift.',
    metric: '48 rules',
    stack: ['Web, SwiftUI, Compose', 'npm @afiefabd/design'],
    link: 'https://design.afiefabd.com',
    status: 'live',
  },
  {
    name: 'MBS Samarinda',
    kind: 'Client · school group',
    time: '2026',
    text: 'Sites for three schools, a CMS, and online admissions where families register, upload documents and pay.',
    metric: '127 merged PRs',
    stack: ['Next.js', 'Strapi', 'Better Auth', 'Drizzle', 'Docker'],
    link: 'https://github.com/mbs-samarinda/mbs',
    status: 'live',
  },
  {
    name: 'WordleX',
    kind: 'Side project',
    time: '2026',
    text: 'A daily word game in English, Indonesian, Sundanese and Javanese.',
    metric: '4 languages',
    stack: ['TanStack Start', 'Fastify', 'Supabase'],
    link: 'https://wordlex.afiefabd.com',
    status: 'live',
  },
  {
    name: 'Agent workbench',
    kind: 'Tooling',
    time: '2026',
    text: 'A machine that runs my AI agents in parallel, with rules, task claims and a live load page.',
    metric: '~3,000 agent threads',
    stack: ['Go', 'Claude Code', 'Tailscale'],
    status: 'live',
  },
  {
    name: 'Genta',
    kind: 'Side project',
    time: '2025 – now',
    text: 'A desktop app that rings school bells on schedule, with presets, custom audio and auto-updates.',
    stack: ['Tauri', 'Rust', 'SQLite'],
    link: 'https://github.com/mafiefa02/genta',
    status: 'live',
  },
  {
    name: 'EUREKA! ITB 2024',
    kind: 'National physics olympiad',
    time: '2024',
    text: 'Public site and internal dashboard for registration, verification, announcements and scoring. I led three developers.',
    metric: '10,000+ visitors',
    stack: ['Next.js', 'Postgres', 'Drizzle'],
    link: 'https://eurekaitb.com',
    status: 'live',
  },
  {
    name: 'atur-kelas',
    kind: 'Side project',
    time: '2025',
    text: 'Builds clash-free weekly timetables for Indonesian schools.',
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
