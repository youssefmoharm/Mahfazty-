import { describe, expect, test } from 'vitest';
import { checkCode, codeAt, deviceName, fromBase32, hashRecovery, newRecoveryCodes, newSecret, readRecovery, setupLink, stepAt, toBase32 } from '@/lib/two-step';

// The published examples of RFC 6238, appendix B, for SHA-1.
const RFC = toBase32(Buffer.from('12345678901234567890'));
describe('codes from an authenticator app', () => {
  test('match the published examples', () => {
    for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037']] as const) expect(codeAt(RFC, stepAt(seconds * 1000))).toBe(code);
  });
  test('a secret survives being written as text, and each one is new', () => {
    const s = newSecret(); expect(s).toMatch(/^[A-Z2-7]{32}$/); expect(toBase32(fromBase32(s))).toBe(s); expect(newSecret()).not.toBe(s);
    expect(setupLink(s, 'a+b@example.com')).toBe(`otpauth://totp/Mahfazty%3Aa%2Bb%40example.com?secret=${s}&issuer=Mahfazty`);
  });
  test('a code works once, and up to half a minute either side', () => {
    const now = 1_800_000_000_000, step = stepAt(now), ok = (d: number, last = 0) => checkCode(RFC, codeAt(RFC, step + d), last, now);
    expect([ok(0), ok(-1), ok(1)]).toEqual([step, step - 1, step + 1]); expect(ok(-2)).toBeNull(); expect(ok(2)).toBeNull();
    expect(ok(0, step)).toBeNull(); expect(ok(-1, step)).toBeNull(); expect(ok(1, step)).toBe(step + 1);
    for (const bad of ['', '12345', 'abcdef', '1234567']) expect(checkCode(RFC, bad, 0, now)).toBeNull();
  });
});
test('recovery codes are read however they are typed, and only their hashes depend on the person', () => {
  const codes = newRecoveryCodes(); expect(new Set(codes).size).toBe(10); for (const c of codes) expect(c).toMatch(/^[a-z2-7]{5}-[a-z2-7]{5}$/);
  const c = codes[0]!; expect(readRecovery(` ${c.toUpperCase().replace('-', ' ')} `)).toBe(c); expect(readRecovery('123456')).toBeNull();
  expect(hashRecovery(c, 'a')).toHaveLength(64); expect(hashRecovery(c, 'a')).not.toBe(hashRecovery(c, 'b'));
});
test('devices are named by what people recognise', () => {
  expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari, iPhone');
  expect(deviceName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0')).toBe('Edge, Windows');
  expect(deviceName('Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36')).toBe('Chrome, Android'); expect(deviceName('curl/8')).toBe('');
});
