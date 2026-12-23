import type { MetadataRoute } from 'next';
/** AI readers are welcome, birth-chart links included; those carry a noindex header. */
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } }; }
