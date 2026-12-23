export type Profile = {
  id: string; name: string; gender: 'male' | 'female' | ''; date: string; time: string; tz: string; offset: number | null;
  lat: number; lon: number; place: string; group: string; notes: string; created: string; updated: string;
  summary?: { lagna: number; moon: number; nak: number; pada: number };
};
export type Auth = { salt: string; hash: string; usedCode: string };
