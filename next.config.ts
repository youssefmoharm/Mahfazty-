import type { NextConfig } from 'next';

const headers = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'pdfkit'],
  // The weekly restore rehearsal builds its empty database from these.
  outputFileTracingIncludes: { '/api/cron/backup': ['./db/migrations/*.sql'], '/api/report': ['./src/assets/report/*', './node_modules/pdfkit/js/data/*'], '/api/legacy': ['./src/assets/report/*', './node_modules/pdfkit/js/data/*'] },
  headers: async () => [{ source: '/(.*)', headers },
    // Type and logos rarely change, so a weak connection does not ask about them again on every page.
    { source: '/brand/fonts/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, stale-while-revalidate=86400' }] },
    { source: '/brand/:file*.svg', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }] }],
};
export default config;
