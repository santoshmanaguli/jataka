import type { NextConfig } from 'next';
export default {
  poweredByHeader: false,
  serverExternalPackages: ['@kuntay/swisseph', 'pg'],
  outputFileTracingIncludes: { '/**': ['./node_modules/@kuntay/swisseph/wasm/*', './data/places.json'] },
  headers: async () => [
    { source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }, { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' } ] },
    { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }, { key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none'" }] },
  ],
} satisfies NextConfig;
