import test from 'node:test';
import assert from 'node:assert/strict';
import { computeChart, computeDay } from '../lib/astro/chart.ts';
import { vimSub, vimshottari } from '../lib/astro/dashas.ts';
import { ashtakoota } from '../lib/astro/match.ts';
import { zoneOffset } from '../lib/astro/time.ts';

// India at independence: a chart published in many textbooks.
const india = await computeChart({ date: '1947-08-15', time: '00:00', tz: 'Asia/Kolkata', lat: 28.6139, lon: 77.209 });
test('India 1947: Vrishabha lagna, Pushya Moon, five grahas in Karka', () => {
  assert.equal(india.lagna.sign, 1);
  assert.equal(india.planets[1].nak, 7);
  assert.equal(india.planets.filter(p => p.sign === 3).length, 5);
  assert.equal(india.panchanga.vara, 4); // still Thursday: before sunrise
});
test('Sarvashtakavarga always totals 337', () => {
  assert.equal(india.ashtakavarga.sav.reduce((a, b) => a + b), 337);
  assert.deepEqual(india.ashtakavarga.bav.map(r => r.reduce((a, b) => a + b)), [48, 49, 39, 54, 56, 52, 39]);
});
test('Vimshottari periods join up and add to 120 years', () => {
  const v = vimshottari(india.planets[1].lon, india.jd);
  assert.equal(v[0].lord, 6);
  assert.ok(Math.abs(v[8].end - v[0].start - 120 * 365.25) < 1e-6);
  const s = vimSub(v[2]); s.forEach((p, i) => i && assert.equal(p.start, s[i - 1].end)); assert.equal(s[8].end, v[2].end);
});
test('Panchanga for Pune, 1 January 2027', async () => {
  const d = await computeDay('2027-01-01', { lat: 18.5204, lon: 73.8567, tz: 'Asia/Kolkata' });
  assert.equal(d.tithi.name, 'Navami'); assert.equal(d.tithi.paksha, 'Krishna'); assert.equal(d.nakshatra.index, 13); assert.equal(d.month.index, 8);
});
test('Same nakshatra gives nadi dosha; total never exceeds 36', () => {
  assert.equal(ashtakoota(100, 100).kootas[7].score, 0);
  for (let a = 1; a < 360; a += 7) for (let b = 1; b < 360; b += 7) { const t = ashtakoota(a, b).total; assert.ok(t >= 0 && t <= 36); }
});
test('Historical Indian war time is honoured', () => {
  assert.equal(zoneOffset(Date.UTC(1943, 5, 1), 'Asia/Kolkata'), 6.5);
  assert.equal(zoneOffset(Date.UTC(1998, 9, 5), 'Asia/Kolkata'), 5.5);
});
test('Report for AI carries the key facts', async () => {
  const { chartReport, dashaLines } = await import('../lib/report.ts'); const { computeTransits } = await import('../lib/astro/chart.ts');
  const b = { date: '1947-08-15', time: '00:00', tz: 'Asia/Kolkata', lat: 28.6139, lon: 77.209 }, t = await computeTransits(2461398.5);
  const r = chartReport(b, india, t, { place: 'New Delhi' }, 'https://example.org');
  for (const s of ['Lagna (ascendant): Taurus', 'Pushya', 'D60 Shashtyamsha', 'Mahadasha', 'Sade Sati']) assert.ok(r.includes(s), s);
  assert.ok(!/undefined|NaN|\[object/.test(r)); assert.ok(r.length < 30000);
  assert.ok(dashaLines(india.planets[1].lon, india.jd, 2461398, 2461763, 3, b.tz).length > 1);
});
