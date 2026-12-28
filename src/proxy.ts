import type { NextRequest } from 'next/server';
import { auth } from '@/server/auth';

/** Sends anyone without a session to sign in, and renews sessions. Every page and action still checks for itself. */
export default function proxy(request: NextRequest) {
  return auth().middleware({ loginUrl: '/sign-in' })(request);
}
export const config = { matcher: ['/overview/:path*', '/assets/:path*', '/transactions/:path*', '/markets/:path*', '/analytics', '/alerts', '/tools', '/zakat', '/goals/:path*', '/inflation', '/report', '/assistant/:path*', '/sharing/:path*', '/calendar', '/debts/:path*', '/property', '/what-if', '/import', '/quick', '/legacy', '/price-alerts', '/settings/:path*', '/start', '/second-step', '/checkup/:path*', '/purchase', '/plans/:path*', '/owed/:path*', '/cars', '/challenges', '/learn/:path*', '/year', '/insights', '/telegram', '/week', '/prices', '/feedback', '/api/chat', '/api/use', '/api/calendar', '/api/legacy', '/api/export', '/api/report', '/api/photos/:path*'] };
