import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/** A Postgres address, under any name the hosting service uses for it. */
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
// Without APP_SECRET, sessions are signed with the storage credential, which only the server holds.
const base = () => process.env.APP_SECRET || databaseUrl() || process.env.BLOB_READ_WRITE_TOKEN || '';
export const canSign = () => base().length >= 32;
const key = (purpose: string, secret = base()) => Buffer.from(hkdfSync('sha256', secret, 'jataka', purpose, 32));

/** Encrypts with APP_SECRET when it is set. Otherwise the text relies on the database's own encryption at rest. */
export function seal(text: string) {
  if (!process.env.APP_SECRET) return text;
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key('storage', process.env.APP_SECRET), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
/** Reads both forms, so APP_SECRET can be added later without losing earlier charts. */
export function open(stored: string) {
  if (stored.startsWith('{')) return stored;
  if (!process.env.APP_SECRET) throw new Error('APP_SECRET is needed to read these charts');
  const b = Buffer.from(stored, 'base64'), d = createDecipheriv('aes-256-gcm', key('storage', process.env.APP_SECRET), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
export const salt = () => randomBytes(16).toString('hex');
export const hashPassphrase = (p: string, s: string) => new Promise<string>((ok, no) =>
  scrypt(p.normalize('NFKC'), s, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));

const sign = (s: string) => createHmac('sha256', key('session')).update(s).digest('base64url');
export const SESSION_DAYS = 30;
export function newSession(user: string) {
  const body = `${Date.now() + SESSION_DAYS * 86400000}.${Buffer.from(user).toString('base64url')}.${randomBytes(9).toString('base64url')}`;
  return `${body}.${sign(body)}`;
}
/** The signed-in username, or null. */
export function sessionUser(token?: string) {
  const i = token?.lastIndexOf('.') ?? -1;
  if (!token || i < 0 || !canSign()) return null;
  const body = token.slice(0, i), [exp, user] = body.split('.');
  return same(sign(body), token.slice(i + 1)) && Number(exp) > Date.now() ? Buffer.from(user, 'base64url').toString() : null;
}
