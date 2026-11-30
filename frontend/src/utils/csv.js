// CSV downloads for admin reports. The BOM makes Excel open UTF-8 (₹, names) correctly.

export const downloadCsv = (filename, rows) => {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** dd-mm-yyyy in IST — sorts and reads cleanly in Excel / accounting tools */
export const csvDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' }).replace(/\//g, '-') : '');

export const csvDateTime = (d) => (d
  ? new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false }).replace(/\//g, '-').replace(',', '')
  : '');

/** "2026-11-16" — for file names */
export const fileStamp = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** "-from-2026-11-01-to-2026-11-15" (or "") — appended to file names when a date range is set */
export const rangeSuffix = (from, to) => `${from ? `-from-${from}` : ''}${to ? `-to-${to}` : ''}`;

/**
 * Parses CSV text (RFC 4180: quoted cells may hold commas, quotes and line breaks)
 * into an array of rows. Handles the Excel BOM and CRLF line endings.
 */
export const parseCsv = (text) => {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
};

/** CSV text → objects keyed by the header row (header names trimmed) */
export const csvToObjects = (text) => {
  const [header = [], ...body] = parseCsv(text);
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? '']).filter(([k]) => k)));
};
