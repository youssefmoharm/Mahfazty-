// A local stand-in for Neon Auth, which is a hosted Better Auth. Same routes, cookie names and email-code flow,
// but accounts live in memory and codes are readable at /codes instead of being emailed. For tests only.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { toNodeHandler } from 'better-auth/node';
import { emailOTP } from 'better-auth/plugins';

export function startAuth(port) {
  const codes = {}, store = { user: [], session: [], account: [], verification: [], rateLimit: [] };
  const auth = betterAuth({
    baseURL: `http://localhost:${port}`, basePath: '/neondb/auth', secret: 'only-for-local-tests-0123456789abcdef',
    database: memoryAdapter(store), telemetry: { enabled: false }, rateLimit: { enabled: false }, trustedOrigins: ['http://localhost:*'],
    emailAndPassword: { enabled: true, requireEmailVerification: true, revokeSessionsOnPasswordReset: true },
    emailVerification: { autoSignInAfterVerification: true, sendOnSignUp: true, sendOnSignIn: true },
    user: { deleteUser: { enabled: true } },
    advanced: { cookiePrefix: 'neon-auth', useSecureCookies: true, database: { generateId: () => randomUUID() } },
    plugins: [emailOTP({ overrideDefaultEmailVerification: true, async sendVerificationOTP({ email, otp }) { codes[email] = otp; } })],
  });
  const handle = toNodeHandler(auth);
  const server = createServer((req, res) => (req.url === '/codes' ? res.end(JSON.stringify(codes)) : handle(req, res)));
  return new Promise(done => server.listen(port, () => done({ codes, close: () => server.close() })));
}
