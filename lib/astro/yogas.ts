import { EXALT_SIGN, GRAHAS as G, SIGNS, SIGN_LORD, houseFrom } from './constants.ts';

export type Yoga = { name: string; kind: 'raja' | 'dhana' | 'chandra' | 'surya' | 'other' | 'challenge'; why: string; says: string };

/** Houses a graha aspects by full (sign) drishti. */
export const aspectsOf = (g: number) => g === 2 ? [4, 7, 8] : g === 4 ? [5, 7, 9] : g === 6 ? [3, 7, 10] : [7];

export function findYogas(signs: number[], lagna: number, lons: number[]): Yoga[] {
  const out: Yoga[] = [];
  const add = (name: string, kind: Yoga['kind'], why: string, says: string) => out.push({ name, kind, why, says });
  const house = (g: number) => houseFrom(lagna, signs[g]);
  const lordOf = (h: number) => SIGN_LORD[(lagna + h - 1) % 12];
  const kendra = (h: number) => [1, 4, 7, 10].includes(h);
  const strong = (g: number) => signs[g] === EXALT_SIGN[g] || SIGN_LORD[signs[g]] === g;
  const names = (gs: number[]) => gs.map(g => G[g]).join(', ');
  const from = (base: number, h: number, pool: number[]) => pool.filter(g => houseFrom(base, signs[g]) === h);
  const aspects = (a: number, b: number) => aspectsOf(a).includes(houseFrom(signs[a], signs[b]));
  const linked = (a: number, b: number) =>
    signs[a] === signs[b] ? 'together in ' + SIGNS[signs[a]]
      : SIGN_LORD[signs[a]] === b && SIGN_LORD[signs[b]] === a ? 'in exchange (parivartana)'
        : aspects(a, b) && aspects(b, a) ? 'in mutual aspect' : '';

  ([[2, 'Ruchaka'], [3, 'Bhadra'], [4, 'Hamsa'], [5, 'Malavya'], [6, 'Shasha']] as [number, string][]).forEach(([g, n]) => {
    if (strong(g) && kendra(house(g))) add(`${n} (Pancha Mahapurusha)`, 'raja', `${G[g]} in ${SIGNS[signs[g]]}, own or exalted, in house ${house(g)}`, 'One of the five great-person yogas; the graha’s qualities show clearly.');
  });
  if (kendra(houseFrom(signs[1], signs[4]))) add('Gajakesari', 'chandra', `Guru in house ${houseFrom(signs[1], signs[4])} from Chandra`, 'Good name, wisdom and lasting respect.');
  if (signs[0] === signs[3]) add('Budha-Aditya', 'surya', `Surya and Budha together in ${SIGNS[signs[0]]}`, 'Intelligence and skill. Weaker when Budha is closely combust.');
  if (signs[1] === signs[2] || houseFrom(signs[1], signs[2]) === 7) add('Chandra-Mangala', 'dhana', 'Chandra and Mangala joined or opposite', 'Drive for earning and enterprise.');

  const tara = [2, 3, 4, 5, 6];
  const m2 = from(signs[1], 2, tara), m12 = from(signs[1], 12, tara);
  if (m2.length && m12.length) add('Durudhara', 'chandra', `${names(m2)} in 2nd and ${names(m12)} in 12th from Chandra`, 'Comforts, resources and generosity.');
  else if (m2.length) add('Sunapha', 'chandra', `${names(m2)} in 2nd from Chandra`, 'Self-earned wealth and good repute.');
  else if (m12.length) add('Anapha', 'chandra', `${names(m12)} in 12th from Chandra`, 'Health, composure and good conduct.');
  else {
    const mates = tara.filter(g => signs[g] === signs[1]), kend = tara.filter(g => kendra(house(g)) || kendra(houseFrom(signs[1], signs[g])));
    add(kend.length || mates.length ? 'Kemadruma, cancelled' : 'Kemadruma', kend.length || mates.length ? 'chandra' : 'challenge',
      'No graha in the 2nd or 12th from Chandra' + (kend.length || mates.length ? `; cancelled by ${names([...new Set([...mates, ...kend])])} in a kendra or with Chandra` : ''),
      'Periods of feeling unsupported; cancellation removes most of its force.');
  }
  const s2 = from(signs[0], 2, tara), s12 = from(signs[0], 12, tara);
  if (s2.length && s12.length) add('Ubhayachari', 'surya', `${names(s2)} in 2nd and ${names(s12)} in 12th from Surya`, 'Balance, eloquence and standing.');
  else if (s2.length) add('Vesi', 'surya', `${names(s2)} in 2nd from Surya`, 'Truthfulness and steady fortune.');
  else if (s12.length) add('Vasi', 'surya', `${names(s12)} in 12th from Surya`, 'Capability and influence.');

  const ben = [3, 4, 5];
  const adhi = ben.filter(g => [6, 7, 8].includes(houseFrom(signs[1], signs[g])));
  if (adhi.length >= 2) add(adhi.length === 3 ? 'Adhi' : 'Adhi, partial', 'raja', `${names(adhi)} in 6th, 7th or 8th from Chandra`, 'Leadership, courtesy and reliability.');
  const amala = [3, 4, 5].filter(g => house(g) === 10 || houseFrom(signs[1], signs[g]) === 10);
  if (amala.length) add('Amala', 'raja', `${names(amala)} in 10th from Lagna or Chandra`, 'Clean reputation through work.');
  const vasu = ben.filter(g => [3, 6, 10, 11].includes(houseFrom(signs[1], signs[g])) || [3, 6, 10, 11].includes(house(g)));
  if (vasu.length === 3) add('Vasumati', 'dhana', 'Budha, Guru and Shukra in upachaya houses', 'Growing wealth and independence.');
  if ([3, 4, 5].every(g => [1, 2, 4, 5, 7, 9, 10].includes(house(g)))) add('Saraswati', 'raja', 'Budha, Guru and Shukra in kendra, trikona or 2nd', 'Learning, arts and speech.');
  if (strong(lordOf(9)) && (kendra(house(lordOf(9))) || [5, 9].includes(house(lordOf(9))))) add('Lakshmi', 'dhana', `9th lord ${G[lordOf(9)]} strong in house ${house(lordOf(9))}`, 'Fortune and grace.');

  // Lords of kendras and trikonas in relationship
  const seen = new Set<string>();
  for (const k of [1, 4, 7, 10]) for (const t of [1, 5, 9]) {
    const a = lordOf(k), b = lordOf(t);
    if (k === t) continue;
    if (a === b) {
      if (k !== 1 && t !== 1 && !seen.has('yk')) { seen.add('yk'); add('Yogakaraka', 'raja', `${G[a]} rules both a kendra (${k}) and a trikona (${t})`, 'This graha can lift the whole chart in its periods.'); }
      continue;
    }
    const how = linked(a, b), key = [a, b].sort().join();
    if (how && !seen.has(key)) {
      seen.add(key);
      add(k === 10 && t === 9 ? 'Dharma-Karmadhipati Raja Yoga' : 'Raja Yoga', 'raja', `Lords of ${k} and ${t}, ${G[a]} and ${G[b]}, ${how}`, 'Rise in position, mostly in the periods of these two.');
    }
  }
  const dh = new Set<string>();
  for (const [a, b] of [[2, 11], [2, 5], [2, 9], [5, 11], [9, 11]]) {
    const x = lordOf(a), y = lordOf(b), key = [x, y].sort().join();
    if (x === y || dh.has(key)) continue;
    const how = linked(x, y);
    if (how) { dh.add(key); add('Dhana Yoga', 'dhana', `Lords of ${a} and ${b}, ${G[x]} and ${G[y]}, ${how}`, 'Supports earning and saving.'); }
  }
  ([[6, 'Harsha'], [8, 'Sarala'], [12, 'Vimala']] as [number, string][]).forEach(([h, n]) => {
    const l = lordOf(h);
    if ([6, 8, 12].includes(house(l))) add(`${n} (Viparita Raja)`, 'raja', `Lord of ${h}, ${G[l]}, in house ${house(l)}`, 'Gain that comes after, or out of, difficulty.');
  });
  for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++)
    if (signs[a] !== signs[b] && SIGN_LORD[signs[a]] === b && SIGN_LORD[signs[b]] === a) add('Parivartana', 'other', `${G[a]} and ${G[b]} exchange signs (houses ${house(a)} and ${house(b)})`, 'The two houses act as one.');

  for (let g = 0; g < 7; g++) {
    if (signs[g] !== (EXALT_SIGN[g] + 6) % 12) continue;
    const disp = SIGN_LORD[signs[g]], exLord = SIGN_LORD[EXALT_SIGN[g]], exaltedHere = EXALT_SIGN.indexOf(signs[g]);
    const reasons: string[] = [];
    const inK = (p: number) => kendra(house(p)) || kendra(houseFrom(signs[1], signs[p]));
    if (disp !== g && inK(disp)) reasons.push(`its sign lord ${G[disp]} is in a kendra`);
    if (exLord !== g && exLord !== disp && inK(exLord)) reasons.push(`${G[exLord]}, lord of its exaltation sign, is in a kendra`);
    if (exaltedHere >= 0 && exaltedHere !== disp && inK(exaltedHere)) reasons.push(`${G[exaltedHere]}, exalted in this sign, is in a kendra`);
    if (signs[disp] === signs[g] && disp !== g) reasons.push(`it sits with its sign lord ${G[disp]}`);
    else if (aspects(disp, g)) reasons.push(`its sign lord ${G[disp]} aspects it`);
    if (reasons.length) add(`Neecha Bhanga: ${G[g]}`, 'raja', `${G[g]} is debilitated, but ${reasons.join('; ')}`, 'Debility is cancelled; results improve with effort and time.');
    else add(`Neecha ${G[g]}`, 'challenge', `${G[g]} debilitated in ${SIGNS[signs[g]]} without cancellation`, 'This graha needs conscious support.');
  }
  if (signs[4] === signs[7] || signs[4] === signs[8]) add('Guru-Chandala', 'challenge', `Guru with ${signs[4] === signs[7] ? 'Rahu' : 'Ketu'}`, 'Unconventional beliefs; questions tradition before accepting it.');
  if (signs[1] === signs[7] || signs[1] === signs[8] || signs[0] === signs[7] || signs[0] === signs[8]) add('Grahana', 'challenge', 'Surya or Chandra with a node', 'Intensity around self or mind; the closer the degrees, the stronger.');
  if ([6, 8, 12].includes(houseFrom(signs[4], signs[1])) && !kendra(house(1))) add('Shakata', 'challenge', `Chandra in house ${houseFrom(signs[4], signs[1])} from Guru`, 'Fortune rises and falls in cycles.');

  const rel = lons.slice(0, 7).map(l => (l - lons[7] + 360) % 360);
  if (rel.every(r => r < 180) || rel.every(r => r > 180)) add('Kala Sarpa', 'challenge', 'All seven grahas lie on one side of the Rahu–Ketu axis', 'Popular in modern practice; not described in BPHS, so weigh it lightly.');
  return out;
}

export function mangalDosha(signs: number[], lagna: number) {
  const mars = signs[2], bad = [1, 2, 4, 7, 8, 12];
  const refs = ([['Lagna', lagna], ['Chandra', signs[1]], ['Shukra', signs[5]]] as [string, number][])
    .map(([name, s]) => ({ name, house: houseFrom(s, mars), dosha: bad.includes(houseFrom(s, mars)) }));
  const relief: string[] = [];
  if ([0, 7].includes(mars)) relief.push('Mangala is in its own sign');
  if (mars === 9) relief.push('Mangala is exalted');
  if (signs[4] === mars) relief.push('Mangala is with Guru');
  else if (aspectsOf(4).includes(houseFrom(signs[4], mars))) relief.push('Guru aspects Mangala');
  const h = houseFrom(lagna, mars);
  if (h === 2 && [2, 5].includes(mars)) relief.push('Mangala in the 2nd in a sign of Budha');
  if (h === 4 && [0, 7].includes(mars)) relief.push('Mangala in the 4th in its own sign');
  if (h === 7 && [3, 9].includes(mars)) relief.push('Mangala in the 7th in Karka or Makara');
  if (h === 8 && [8, 11].includes(mars)) relief.push('Mangala in the 8th in a sign of Guru');
  if (h === 12 && [1, 6].includes(mars)) relief.push('Mangala in the 12th in a sign of Shukra');
  if ([4, 10].includes(mars)) relief.push('Mangala is in Simha or Kumbha, exempt in many traditions');
  return { refs, present: refs[0].dosha || refs[1].dosha, relief };
}
