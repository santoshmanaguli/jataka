import type { NextConfig } from 'next';
const dev = process.env.NODE_ENV === 'development';
const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
export default {
  poweredByHeader: false,
  serverExternalPackages: ['@kuntay/swisseph', 'pg'],
  outputFileTracingIncludes: { '/api/**': ['./node_modules/@kuntay/swisseph/wasm/*'] },
  headers: async () => [
    { source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' } ] },
    { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
  ],
} satisfies NextConfig;
