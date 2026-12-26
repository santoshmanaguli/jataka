// Jataka's own icons, 24 px. Each has a solid form for the page you are on.
const ICON: Record<string, (on: boolean) => React.ReactNode> = {
  charts: on => <><path d="M3.5 3.5h17v17h-17z" fill={on ? 'currentColor' : 'none'} /><path d="M3.5 3.5l17 17M20.5 3.5l-17 17M12 3.5L20.5 12 12 20.5 3.5 12z" stroke={on ? 'var(--ground)' : 'currentColor'} strokeWidth={on ? 1.4 : 1.6} /></>,
  match: on => <><circle cx="8.7" cy="12" r="5.7" fill={on ? 'currentColor' : 'none'} /><circle cx="15.3" cy="12" r="5.7" fill={on ? 'currentColor' : 'none'} fillOpacity=".55" /></>,
  compare: on => <><rect x="2.8" y="4" width="8" height="16" rx="2" fill={on ? 'currentColor' : 'none'} /><rect x="13.2" y="4" width="8" height="16" rx="2" fill={on ? 'currentColor' : 'none'} fillOpacity=".55" /></>,
  new: on => <><rect x="3" y="3" width="18" height="18" rx="5" fill={on ? 'currentColor' : 'none'} /><path d="M12 7.5v9M7.5 12h9" stroke={on ? 'var(--ground)' : 'currentColor'} /></>,
  day: on => <><circle cx="12" cy="12" r="4.2" fill={on ? 'currentColor' : 'none'} /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" /></>,
  options: on => <><path d="M3 7h9M18.5 7H21M3 17h2.500M12 17h9" /><circle cx="15.2" cy="7" r="3" fill={on ? 'currentColor' : 'none'} /><circle cx="8.700" cy="17" r="3" fill={on ? 'currentColor' : 'none'} /></>,
  ai: on => <path d="M12 3c.9 5.300 3.700 8.100 9 9-5.300.9-8.100 3.700-9 9-.9-5.300-3.700-8.100-9-9 5.300-.9 8.100-3.700 9-9z" fill={on ? 'currentColor' : 'none'} />,
  signin: on => <><circle cx="12" cy="8" r="4.300" fill={on ? 'currentColor' : 'none'} /><path d="M3.800 20.500c.9-4 4.100-6 8.200-6s7.300 2 8.200 6" /></>,
};
const Icon = ({ name, on }: { name: string; on: boolean }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[name](on)}</svg>;

/** A sidebar on wide screens; a top bar and a bottom bar on phones. `base` is '/' when this is not the app page itself. */
export default function Nav({ page, base = '', user, accounts }: { page: string; base?: string; user?: string | null; accounts?: boolean }) {
  const item = (href: string, icon: string, text: string, cls = '') => <a key={icon + cls} className={cls || undefined} href={href} aria-current={page === icon ? 'page' : undefined}><Icon name={icon} on={page === icon} /><span>{text}</span></a>;
  const at = (h: string) => `${base}#${h}`;
  return <header className="bar"><a className="brand" href={at('charts')}><svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="4"><circle cx="32" cy="32" r="28" /><circle cx="32" cy="32" r="17" /></g><g fill="currentColor"><circle cx="32" cy="32" r="8" /><circle cx="52" cy="12" r="6.500" /></g></svg><span>Jataka</span></a>
    <div className="top-end">{item('/ai', 'ai', 'Jataka for AI')}{item(at('options'), 'options', 'Settings')}</div>
    <nav aria-label="Main">{item(at('charts'), 'charts', 'Charts')}{item(at('match'), 'match', 'Match')}{item(at('compare'), 'compare', 'Compare')}{item(at('new'), 'new', 'Add chart')}{item(at('day'), 'day', 'Panchanga')}
      {accounts && (user ? <a href={at('account')} aria-current={page === 'account' ? 'page' : undefined}><i className="face">{user[0]}</i><span>{user}</span></a> : item(at('signin'), 'signin', 'Sign in'))}
      {item('/ai', 'ai', 'Jataka for AI', 'low')}{item(at('options'), 'options', 'Settings', 'wide-only')}</nav></header>;
}
