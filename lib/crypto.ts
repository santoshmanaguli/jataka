import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import type { Auth } from './types.ts';

/** A Postgres address, under any name the hosting service uses for it. */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
// Without APP_SECRET, sessions are signed with the storage credential, which only the server holds.
const base = () => process.env.APP_SECRET || databaseUrl();
export const canSign = () => base().length >= 32;
const key = (purpose: string, secret = base()) => Buffer.from(hkdfSync('sha256', secret, 'jataka', purpose, 32));

/** Encrypts with APP_SECRET when it is set, bound to its owner so rows cannot be swapped between people. */
export function seal(text: string, owner: string) {
  if (!process.env.APP_SECRET) return text;
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key('storage', process.env.APP_SECRET), iv).setAAD(Buffer.from(owner));
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export const isPlain = (stored: string) => stored.startsWith('{');
/** Reads both forms, so APP_SECRET can be added later without losing earlier charts. */
export function open(stored: string, owner: string) {
  if (isPlain(stored)) return stored;
  if (!process.env.APP_SECRET) throw new Error('APP_SECRET is needed to read these charts');
  const b = Buffer.from(stored, 'base64'), d = createDecipheriv('aes-256-gcm', key('storage', process.env.APP_SECRET), b.subarray(0, 12)).setAAD(Buffer.from(owner));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
export const salt = () => randomBytes(16).toString('hex');
export const hashPassphrase = (p: string, s: string) => new Promise<string>((ok, no) =>
  scrypt(p.normalize('NFKC'), s, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));

// Recovery codes: 100 random bits, in letters and digits that cannot be confused with each other.
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const newRecovery = () => Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('')).join('-');
export const hashRecovery = (code: string) => sha('recovery:' + code.toUpperCase().replace(/[^A-Z0-9]/g, ''));

const mac = (purpose: string, s: string) => createHmac('sha256', key(purpose)).update(s).digest('base64url');
/** A one-way name for rate-limit counters, so no addresses or usernames are stored. */
export const counter = (s: string) => mac('counter', s);

export const SESSION_DAYS = 30;
// Every session names the passphrase it was made with, so changing the passphrase ends the others.
const version = (hash: string) => mac('version', hash).slice(0, 16);
export function newSession(user: string, auth: Auth) {
  const body = `${Date.now() + SESSION_DAYS * 86400000}.${Buffer.from(user).toString('base64url')}.${version(auth.hash)}.${randomBytes(9).toString('base64url')}`;
  return `${body}.${mac('session', body)}`;
}
export function readSession(token?: string) {
  const i = token?.lastIndexOf('.') ?? -1;
  if (!token || i < 0 || token.length > 400 || !canSign()) return null;
  const body = token.slice(0, i), [exp, user, made] = body.split('.');
  if (!same(mac('session', body), token.slice(i + 1)) || !(Number(exp) > Date.now())) return null;
  return { user: Buffer.from(user, 'base64url').toString(), matches: (auth: Auth) => same(made, version(auth.hash)) };
}

/** A key that can only read one person's charts, for their own backup sheet. */
export const newBackupKey = (user: string) => `jataka_${Buffer.from(user).toString('base64url')}_${randomBytes(32).toString('hex')}`;
export const hashBackupKey = (k: string) => sha('backup:' + k);
export const backupKeyUser = (k: string) => { const m = /^jataka_([\w-]{4,44})_[0-9a-f]{64}$/.exec(k); return m ? Buffer.from(m[1], 'base64url').toString() : null; };
