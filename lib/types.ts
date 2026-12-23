export type Profile = {
  id: string; name: string; gender: 'male' | 'female' | ''; date: string; time: string; tz: string; offset: number | null;
  lat: number; lon: number; place: string; group: string; notes: string; created: string; updated: string;
  summary?: { lagna: number; moon: number; nak: number; pada: number };
};
/** `backup` is the hash of the key that lets the person's own Google Sheet read their charts.
 *  `recovery` is the hash of the current recovery code; older accounts may not have one yet. */
export type Auth = { salt: string; hash: string; recovery: string | null; backup: string | null };
