'use client';
import { useEffect, useRef, useState } from 'react';
import type { Profile } from '@/lib/types';
import { clearDevice, cloud, device } from './backend';
import { api, saveFile } from './lib';

type Done = { user: string; recovery?: string };
export type AuthPage = 'signin' | 'signup' | 'reset';

function Secret({ label, value, set, fresh, hint }: { label: string; value: string; set: (v: string) => void; fresh?: boolean; hint?: string }) {
  const [show, setShow] = useState(false);
  return <div className="field"><label>{label}<span className="secret"><input name={fresh ? 'new-password' : 'password'} type={show ? 'text' : 'password'} value={value} onChange={e => set(e.target.value)} required minLength={fresh ? 10 : 1} maxLength={200} autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="off" spellCheck={false} />
    <button type="button" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? 'Hide passphrase' : 'Show passphrase'}>{show ? 'Hide' : 'Show'}</button></span></label>{hint && <small>{hint}</small>}</div>;
}
const HINT = 'At least 10 characters. Three or four unrelated words are strong and easy to remember.';

/** Shown once, right after a code is made: the only way back in without the passphrase. */
function RecoveryCode({ code, user, onDone, button }: { code: string; user: string; onDone: () => void; button: string }) {
  const [kept, setKept] = useState(false), [msg, setMsg] = useState('');
  return <><h1>Save your recovery code</h1><p>If you forget your passphrase, this code is the only way back into your account. It is shown once, and each code works once.</p>
    <p className="code" aria-label="Recovery code">{code}</p>
    <div className="row"><button onClick={() => navigator.clipboard.writeText(code).then(() => setMsg('Copied'), () => setMsg('Copying was blocked. Write it down instead.'))}>Copy code</button>
      <button onClick={() => { saveFile('jataka-recovery-code.txt', `Jataka recovery code\nSite: ${location.origin}\nUsername: ${user}\nCode: ${code}\n`, 'text/plain'); setMsg('File saved'); }}>Download</button></div>
    <p role="status" className="quiet">{msg}</p>
    <label className="check"><input type="checkbox" checked={kept} onChange={e => setKept(e.target.checked)} />I have saved this code somewhere safe</label>
    <button className="primary wide" disabled={!kept} onClick={onDone}>{button}</button></>;
}

export function AuthScreen({ page, onDone }: { page: AuthPage; onDone: (user: string) => void }) {
  const [name, setName] = useState(''), [pass, setPass] = useState(''), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState<Done | null>(null);
  const top = useRef<HTMLElement>(null);
  useEffect(() => { top.current?.querySelector('h1')?.focus(); }, [done]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api<Done>(page === 'signin' ? 'login' : page, { username: name, passphrase: pass, code });
      if (r.recovery) setDone(r); else onDone(r.user);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  if (done?.recovery) return <section className="auth" ref={top}><RecoveryCode code={done.recovery} user={done.user} button="Continue to my charts" onDone={() => onDone(done.user)} /></section>;
  const T = { signin: ['Sign in', 'Open your charts on this device.', 'Sign in'], signup: ['Create your account', 'Keep your charts together on your phone and computer. No email needed.', 'Create account'], reset: ['Reset your passphrase', 'Use the recovery code you saved when you created your account.', 'Set new passphrase'] }[page];
  return <section className="auth" ref={top}><h1 tabIndex={-1}>{T[0]}</h1><p>{T[1]}</p>
    <form onSubmit={submit}>
      <label className="field">Username<input name="username" value={name} onChange={e => setName(e.target.value)} required minLength={3} maxLength={30} autoComplete="username" autoCapitalize="off" spellCheck={false} />{page === 'signup' && <small>3 to 30 letters or digits. Dots, dashes and underscores are fine.</small>}</label>
      {page === 'reset' && <label className="field">Recovery code<input name="recovery-code" value={code} onChange={e => setCode(e.target.value)} required autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" /></label>}
      <Secret label={page === 'reset' ? 'New passphrase' : 'Passphrase'} value={pass} set={setPass} fresh={page !== 'signin'} hint={page === 'signin' ? undefined : HINT} />
      {err && <p className="error" role="alert">{err}</p>}
      <button className="primary wide" disabled={busy}>{busy ? 'One moment…' : T[2]}</button>
    </form>
    <p className="alt">{page === 'signin' ? <><a href="#reset">Forgot passphrase?</a><span>New here? <a href="#signup">Create an account</a></span></> : <span>{page === 'signup' ? 'Already have an account?' : 'Remembered it?'} <a href="#signin">Sign in</a></span>}</p>
    {page === 'reset' && <p className="quiet">No code? If you are still signed in on another device, open Account there and make a new one. Otherwise the account can’t be recovered, because we hold no email address to check that it is yours.</p>}
    <p className="quiet"><a href="#charts">Continue without an account</a></p></section>;
}

export function AccountPage({ user, onUser, reload }: { user: string; onUser: (u: string | null) => void; reload: () => void }) {
  const [here, setHere] = useState<Profile[]>([]), [hasCode, setHasCode] = useState<boolean | null>(null), [open, setOpen] = useState<'' | 'pass' | 'code' | 'close'>(''), [current, setCurrent] = useState(''), [next, setNext] = useState(''), [code, setCode] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { device.list().then(setHere); api<{ recovery: boolean }>('account').then(a => setHasCode(a.recovery), () => {}); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); setMsg(''); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const show = (w: typeof open) => { setOpen(open === w ? '' : w); setCurrent(''); setNext(''); setErr(''); setMsg(''); };
  if (code) return <section className="auth"><RecoveryCode code={code} user={user} button="Done" onDone={() => { setCode(''); setHasCode(true); setOpen(''); setCurrent(''); }} /></section>;
  const problem = err && <p className="error" role="alert">{err}</p>;
  return <><header className="page-head"><div><h1>Account</h1><p>Signed in as {user}</p></div><button onClick={() => run(async () => { await api('logout', {}); onUser(null); })}>Sign out</button></header>
    {hasCode === false && <div className="notice"><p><b>You have no recovery code yet.</b> Without one, a forgotten passphrase means losing this account.</p>{open !== 'code' && <button className="primary" onClick={() => show('code')}>Make a recovery code</button>}</div>}
    {here.length > 0 && <div className="notice"><p>{here.length} {here.length === 1 ? 'chart is' : 'charts are'} saved only in this browser.</p><button disabled={busy} onClick={() => run(async () => { const r = await cloud.restore(here); clearDevice(); setHere([]); setMsg(`${r.restored} ${r.restored === 1 ? 'chart' : 'charts'} moved to your account`); reload(); })}>Move to my account</button></div>}
    <p role="status" className="quiet">{msg}</p>{!open && problem}
    <ul className="settings">
      <li><div><h2>Passphrase</h2><p>Changing it signs out every other device.</p></div><button aria-expanded={open === 'pass'} onClick={() => show('pass')}>Change passphrase</button>
        {open === 'pass' && <form onSubmit={e => { e.preventDefault(); run(async () => { await api('passphrase', { current, passphrase: next }); show(''); setOpen(''); setMsg('Passphrase changed. Other devices are signed out.'); }); }}><input type="text" name="username" value={user} autoComplete="username" readOnly hidden /><Secret label="Current passphrase" value={current} set={setCurrent} /><Secret label="New passphrase" value={next} set={setNext} fresh hint={HINT} />{problem}<button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save new passphrase'}</button></form>}</li>
      <li><div><h2>Recovery code</h2><p>{hasCode ? 'You have one. Making a new code cancels the old one.' : 'The only way back in if you forget your passphrase.'}</p></div><button aria-expanded={open === 'code'} onClick={() => show('code')}>Make a new code</button>
        {open === 'code' && <form onSubmit={e => { e.preventDefault(); run(async () => { const r = await api<{ recovery: string }>('recovery', { current }); setCode(r.recovery); }); }}><Secret label="Current passphrase" value={current} set={setCurrent} />{problem}<button className="primary" disabled={busy}>{busy ? 'One moment…' : 'Show my new code'}</button></form>}</li>
      <li><div><h2>Delete account</h2><p>Removes every chart and note in it, for good. Download a backup in Settings first if you may want them.</p></div><button className="danger" aria-expanded={open === 'close'} onClick={() => show('close')}>Delete account</button>
        {open === 'close' && <form onSubmit={e => { e.preventDefault(); run(async () => { await api('close', { current }); onUser(null); }); }}><Secret label="Enter your passphrase to confirm" value={current} set={setCurrent} />{problem}<button className="danger" disabled={busy}>{busy ? 'Deleting…' : 'Delete account and all charts'}</button></form>}</li>
    </ul></>;
}
