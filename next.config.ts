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
  headers: async () => [{ source: '/(.*)', headers }],
};
export default config;
