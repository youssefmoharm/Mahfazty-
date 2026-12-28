// The codes an authenticator app shows (RFC 6238), and the recovery codes for when the phone is gone. No database here.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', STEP = 30;
export function toBase32(b: Buffer): string {
  let bits = 0, held = 0, out = '';
  for (const x of b) { held = (held << 8) | x; bits += 8; while (bits >= 5) { bits -= 5; out += ABC[(held >>> bits) & 31]; } held &= (1 << bits) - 1; }
  return bits ? out + ABC[(held << (5 - bits)) & 31] : out;
}
export function fromBase32(s: string): Buffer {
  let bits = 0, held = 0; const out: number[] = [];
  for (const c of s) { held = (held << 5) | ABC.indexOf(c); bits += 5; if (bits >= 8) { bits -= 8; out.push((held >>> bits) & 255); held &= (1 << bits) - 1; } }
  return Buffer.from(out);
}
export const newSecret = () => toBase32(randomBytes(20));
export const stepAt = (now = Date.now()) => Math.floor(now / 1000 / STEP);
export function codeAt(secret: string, step: number): string {
  const n = Buffer.alloc(8); n.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', fromBase32(secret)).update(n).digest(), at = h[h.length - 1]! & 15;
  return String((h.readUInt32BE(at) & 0x7fffffff) % 1e6).padStart(6, '0');
}
/** The step a code belongs to, or null. One step either side is allowed for a clock that is a little off, and a step already used never is again. */
export function checkCode(secret: string, code: string, lastStep: number, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  for (const step of [0, -1, 1].map(d => stepAt(now) + d)) if (step > lastStep && timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) return step;
  return null;
}
/** What the authenticator app reads from the QR code. */
export const setupLink = (secret: string, email: string) => `otpauth://totp/${encodeURIComponent(`Mahfazty:${email}`)}?secret=${secret}&issuer=Mahfazty`;

/** Ten codes of 50 random bits each, written so they are easy to copy by hand. */
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => { const s = toBase32(randomBytes(7)).slice(0, 10).toLowerCase(); return `${s.slice(0, 5)}-${s.slice(5)}`; });
/** A recovery code as it was made, however it was typed; null when it can't be one. */
export const readRecovery = (typed: string) => { const s = typed.toLowerCase().replace(/[^a-z2-7]/g, ''); return s.length === 10 ? `${s.slice(0, 5)}-${s.slice(5)}` : null; };
export const hashRecovery = (code: string, userId: string) => createHash('sha256').update(`${userId}:${code}`).digest('hex');

/** The browser and the system it runs on, from what the browser says about itself. */
export function deviceName(agent: string): string {
  const pick = (list: [RegExp, string][]) => list.find(([r]) => r.test(agent))?.[1] ?? '';
  const browser = pick([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/CriOS|Chrome/, 'Chrome'], [/Safari/, 'Safari']]);
  const system = pick([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Mac OS X|Macintosh/, 'Mac'], [/CrOS/, 'ChromeOS'], [/Linux/, 'Linux']]);
  return [browser, system].filter(Boolean).join(', ');
}
