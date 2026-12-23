import { NAKSHATRAS, SIGNS } from './astro/constants.ts';
import type { Profile } from './types.ts';

export const COLUMNS = ['Name', 'Gender', 'Birth date', 'Birth time', 'Place', 'Latitude', 'Longitude', 'Time zone', 'UTC offset', 'Group', 'Lagna', 'Rashi', 'Nakshatra', 'Notes', 'Added', 'Updated', 'ID'];
/** One chart as text, in the order of COLUMNS. */
export const backupRow = (p: Profile): string[] => [p.name, p.gender, p.date, p.time, p.place, String(p.lat), String(p.lon), p.tz, p.offset === null ? '' : String(p.offset), p.group,
  p.summary ? SIGNS[p.summary.lagna] : '', p.summary ? SIGNS[p.summary.moon] : '', p.summary ? `${NAKSHATRAS[p.summary.nak]} ${p.summary.pada}` : '', p.notes, p.created, p.updated, p.id];

/** The script a person pastes into their own Google Sheet. */
export const sheetScript = (site: string, key: string) => `/**
 * Keeps a copy of your Jataka charts in this sheet, updated every hour.
 * Run "setup" once. Charts deleted in Jataka stay here, marked as removed.
 * The key below can only read your charts. Don't share this script.
 * @OnlyCurrentDoc
 */
const SITE = ${JSON.stringify(site)};
const KEY = ${JSON.stringify(key)};
const HEAD = ${JSON.stringify([...COLUMNS, 'Removed from Jataka'])};

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('menu').forSpreadsheet(SpreadsheetApp.getActive()).onOpen().create();
  menu();
  sync();
}
function menu() {
  SpreadsheetApp.getUi().createMenu('Jataka').addItem('Update now', 'sync').addToUi();
}
function sync() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const r = UrlFetchApp.fetch(SITE + '/api/backup', { headers: { Authorization: 'Bearer ' + KEY }, muteHttpExceptions: true });
    // If Jataka cannot be reached, stop here: the rows already in the sheet are never touched.
    if (r.getResponseCode() !== 200) throw new Error('Jataka answered ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
    const charts = JSON.parse(r.getContentText()).charts;
    if (!Array.isArray(charts)) throw new Error('Unexpected answer from Jataka');
    const book = SpreadsheetApp.getActive(), sheet = book.getSheetByName('Charts') || book.insertSheet('Charts', 0);
    const id = HEAD.indexOf('ID'), gone = HEAD.length - 1, now = new Date().toISOString();
    const old = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEAD.length).getDisplayValues().map(row => row.map(v => v.replace(/^'+/, ''))) : [];
    const live = new Set(charts.map(c => c[id]));
    const kept = old.filter(row => row[id] && !live.has(row[id])).map(row => { row[gone] = row[gone] || now; return row; });
    charts.sort((a, b) => a[0].localeCompare(b[0]));
    // A leading ' keeps names or notes such as "=1+1" as plain text.
    const rows = charts.map(c => c.concat('')).concat(kept).map(row => row.map(v => /^[=+\\-@'](?!\\d)/.test(v) ? "'" + v : v));
    if (sheet.getMaxColumns() < HEAD.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), HEAD.length - sheet.getMaxColumns());
    if (sheet.getMaxRows() < rows.length + 1) sheet.insertRowsAfter(sheet.getMaxRows(), rows.length + 1 - sheet.getMaxRows());
    sheet.getRange(1, 1, rows.length + 1, HEAD.length).setNumberFormat('@').setValues([HEAD].concat(rows));
    if (old.length > rows.length) sheet.getRange(rows.length + 2, 1, old.length - rows.length, HEAD.length).clearContent();
    sheet.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } finally { lock.releaseLock(); }
}
`;
