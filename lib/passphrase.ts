import { createHash } from 'node:crypto';
import { need } from './input';

/** Checks a new passphrase and returns it. */
export async function choosePassphrase(value: unknown, username: string) {
  const pass = String(value ?? '');
  need(pass.length >= 10 && pass.length <= 200, 'Use a passphrase of 10 to 200 characters.');
  need(new Set(pass).size >= 5, 'That passphrase repeats too few characters. Choose another.');
  need(!pass.toLowerCase().includes(username), 'Don’t use your username inside the passphrase.');
  // Known leaks: only the first 5 characters of a hash leave the server, never the passphrase (haveibeenpwned.com).
  const h = createHash('sha1').update(pass).digest('hex').toUpperCase();
  const list = await fetch('https://api.pwnedpasswords.com/range/' + h.slice(0, 5), { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(2500) }).then(r => (r.ok ? r.text() : ''), () => '');
  need(!list.split('\n').some(l => { const [tail, n] = l.trim().split(':'); return tail === h.slice(5) && Number(n) > 0; }), 'That passphrase has appeared in a known data leak. Choose another.');
  return pass;
}
