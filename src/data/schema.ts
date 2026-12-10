import { profile, experience } from './profile';

// ProfilePage is the type Google reads for a page about one person.
export function profilePage(site: URL | undefined): Record<string, unknown> {
  const sameAs = profile.links.filter((l) => l.href.startsWith('https://')).map((l) => l.href);
  const person = {
    '@type': 'Person',
    name: profile.name,
    jobTitle: profile.role,
    description: profile.pitch,
    url: new URL('/', site).href,
    image: new URL('/og.png', site).href,
    worksFor: { '@type': 'Organization', name: experience[0]?.company },
    address: { '@type': 'PostalAddress', addressRegion: 'Mallorca', addressCountry: 'ES' },
    sameAs,
  };
  return { '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: person };
}
