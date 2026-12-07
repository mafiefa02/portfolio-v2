import type { APIRoute } from 'astro';
import { awards, earlier, earlierRoles, education, jobs, profile, projects } from '../data/profile';

export const GET: APIRoute = () =>
  Response.json({
    name: profile.name,
    headline: profile.tagline,
    roles: profile.subline,
    about: profile.intro,
    email: profile.email,
    links: profile.links,
    jobs,
    earlierRoles,
    projects,
    earlierProjects: earlier,
    awards,
    education,
  });
