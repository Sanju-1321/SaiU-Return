import type { MetadataRoute } from 'next';

/** The board is public; claims, staff screens and admin are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/browse', '/items/', '/legal/'],
        disallow: ['/admin', '/staff', '/claims', '/auth', '/report', '/api'],
      },
    ],
  };
}
