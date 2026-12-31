import type { NextConfig } from 'next';

// Everything a page loads or talks to is our own, so even a script that got in could not send someone's records elsewhere. Next puts
// small scripts and styles in the page itself, which is why those are allowed inline. Pictures are shrunk in the browser through blob: addresses.
const dev = process.env.NODE_ENV === 'development', CSP = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", `connect-src 'self'${dev ? ' ws:' : ''}`,
  "media-src 'self' blob:", "worker-src 'self' blob:", "frame-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join('; ');
const headers = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
  { key: 'Content-Security-Policy', value: CSP },
];
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'pdfkit'],
  // The weekly restore rehearsal builds its empty database from these.
  outputFileTracingIncludes: { '/api/cron/backup': ['./db/migrations/*.sql'], '/api/report': ['./src/assets/report/*', './node_modules/pdfkit/js/data/*'], '/api/legacy': ['./src/assets/report/*', './node_modules/pdfkit/js/data/*'] },
  headers: async () => [{ source: '/(.*)', headers },
    // Type and logos rarely change, so a weak connection does not ask about them again on every page.
    { source: '/brand/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, stale-while-revalidate=86400' }] },
    { source: '/brand/:file(.*\\.(?:svg|png|jpg))', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }] }],
};
export default config;
