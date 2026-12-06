import { profile, seo } from './profile';

const person = {
  '@type': 'Person',
  '@id': `${seo.canonical}#person`,
  name: profile.name,
  alternateName: 'Muhammad Afief Abdurrahman',
  jobTitle: 'Full-Stack Engineer',
  description: seo.description,
  url: seo.canonical,
  image: seo.ogImage,
  email: `mailto:${profile.email}`,
  sameAs: profile.links.map((link) => link.href),
  alumniOf: {
    '@type': 'CollegeOrUniversity',
    name: 'Institut Teknologi Bandung',
    sameAs: 'https://www.itb.ac.id/',
  },
  knowsAbout: ['Go', 'TypeScript', 'Next.js', 'Kotlin', 'Swift', 'PostgreSQL', 'AI agents'],
  homeLocation: {
    '@type': 'Place',
    address: { '@type': 'PostalAddress', addressCountry: 'ID' },
  },
};

const website = {
  '@type': 'WebSite',
  '@id': `${seo.canonical}#website`,
  url: seo.canonical,
  name: profile.name,
  description: seo.description,
  inLanguage: 'en',
  publisher: { '@id': person['@id'] },
};

export const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [person, website],
};
