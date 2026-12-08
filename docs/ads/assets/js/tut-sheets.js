/* Tutorial · spreadsheets. Reads the ORIGINAL workbooks from the user's own computer (nothing is uploaded or
   published), shows any worksheet in a filterable / sortable grid, and evaluates the tutorial's filter recipes.
   The reader and the recipe rules mirror ads/pipeline/tut_sheets.py, which computed every expected count at
   build time; loading the real files lets the browser re-check them.
   Without local files the grid shows the published structure (worksheets, columns, row counts) and the public,
   pseudonymised Deal_Evidence table. */
(function () {
  'use strict';
  const AX = window.AX, esc = AX.esc;
  const T = AX.TUT = AX.TUT || {};
  const TS = T.TS = {};
  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const norm = v => String(v == null ? '' : v).trim().toLowerCase();

  /* ================================================================ zip + xlsx + csv */
  async function u8(file, a, b) { return new Uint8Array(await file.slice(a, b).arrayBuffer()); }
  async function openZip(file) {
    const tailLen = Math.min(file.size, 66000), tail = await u8(file, file.size - tailLen, file.size);
    const dv = new DataView(tail.buffer);
    let p = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { p = i; break; }
    if (p < 0) throw new Error(file.name + ' is not a zip / xlsx file');
    const n = dv.getUint16(p + 10, true), size = dv.getUint32(p + 12, true), off = dv.getUint32(p + 16, true);
    const cd = await u8(file, off, off + size), cv = new DataView(cd.buffer), dec = new TextDecoder();
    const entries = new Map();
    for (let i = 0, q = 0; i < n; i++) {
      const method = cv.getUint16(q + 10, true), csize = cv.getUint32(q + 20, true), nl = cv.getUint16(q + 28, true), xl = cv.getUint16(q + 30, true), cl = cv.getUint16(q + 32, true), lo = cv.getUint32(q + 42, true);
      entries.set(dec.decode(cd.subarray(q + 46, q + 46 + nl)), { method, csize, lo });
      q += 46 + nl + xl + cl;
    }
    async function stream(name) {
      const e = entries.get(name); if (!e) throw new Error('Missing ' + name + ' in ' + file.name);
      const h = new DataView((await u8(file, e.lo, e.lo + 30)).buffer);
      const start = e.lo + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const s = file.slice(start, start + e.csize).stream();
      return e.method === 8 ? s.pipeThrough(new DecompressionStream('deflate-raw')) : s;
    }
    const text = async name => new Response(await stream(name)).text();  // Response decodes the UTF-8 bytes
    return { file, entries, stream, text };
  }
  const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  const unesc = s => s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] != null ? ENT[e] : m));
  const tText = s => unesc((s.match(/<t(?:\s[^>]*)?>[\s\S]*?<\/t>/g) || []).map(t => t.replace(/^<t(?:\s[^>]*)?>/, '').slice(0, -4)).join(''));
  const colIndex = L => { let n = 0; for (const ch of L) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  TS.letter = i => { let s = ''; i += 1; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
  const pad = n => String(n).padStart(2, '0');
  function serial(v) {
    const f = parseFloat(v); if (!(f >= 0 && f < 2958466)) return v;
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(f * 86400) * 1000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  }

  async function openXlsx(file) {
    const z = await openZip(file);
    const wb = await z.text('xl/workbook.xml'), rels = await z.text('xl/_rels/workbook.xml.rels');
    const attrs = s => Object.fromEntries([...s.matchAll(/([\w:]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const rmap = {};
    for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) { const a = attrs(m[1]); rmap[a.Id] = a.Target.replace(/^\//, '').replace('xl/', ''); }
    const sheets = [...wb.matchAll(/<sheet\b([^>]*)\/?>/g)].map(m => { const a = attrs(m[1]); return [unesc(a.name), 'xl/' + rmap[a['r:id']]]; });
    let ss = null, dates = null;
    async function prep() {
      if (ss) return;
      const sx = z.entries.has('xl/sharedStrings.xml') ? await z.text('xl/sharedStrings.xml') : '';
      ss = []; const re = /<si>([\s\S]*?)<\/si>/g; let m;
      while ((m = re.exec(sx))) ss.push(tText(m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')));
      const st = await z.text('xl/styles.xml'), custom = {};
      for (const m2 of st.matchAll(/<numFmt [^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g)) {
        const code = unesc(m2[2]).replace(/"[^"]*"|\[[^\]]*\]|\\./g, '').toLowerCase();
        custom[+m2[1]] = /[yd]/.test(code) || /h.*m|m.*s/.test(code);
      }
      const xfs = (st.match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/) || [, ''])[1];
      const DATE = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);
      dates = [...xfs.matchAll(/<xf [^>]*?numFmtId="(\d+)"/g)].map(m3 => DATE.has(+m3[1]) || !!custom[+m3[1]]);
    }
    function rowCells(body) {
      const cells = {}; const re = /<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let m;
      while ((m = re.exec(body))) {
        const at = m[2], inner = m[3] || '', t = (at.match(/\bt="(\w+)"/) || [, 'n'])[1];
        let v;
        if (t === 'inlineStr') v = tText(inner);
        else {
          const vm = inner.match(/<v>([\s\S]*?)<\/v>/); if (!vm) continue;
          v = unesc(vm[1]);
          if (t === 's') v = ss[+v];
          else if (t === 'b') v = v === '1' ? 'TRUE' : 'FALSE';
          else if (t === 'n') { const s = at.match(/\bs="(\d+)"/); if (s && dates[+s[1]]) v = serial(v); }
        }
        if (v !== '') cells[colIndex(m[1])] = v;
      }
      return cells;
    }
    async function read(name, onProgress) {
      await prep();
      const part = (sheets.find(s => s[0] === name) || [])[1]; if (!part) throw new Error('No worksheet ' + name);
      const rd = (await z.stream(part)).pipeThrough(new TextDecoderStream()).getReader();
      const rows = []; let buf = '', got = 0;
      const re = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g;
      for (;;) {
        const { value, done } = await rd.read();
        if (value) { buf += value; got += value.length; }
        let last = 0, m; re.lastIndex = 0;
        while ((m = re.exec(buf))) { rows.push(rowCells(m[1] || '')); last = re.lastIndex; }
        buf = buf.slice(last);
        if (onProgress) onProgress(rows.length);
        if (done) break;
      }
      if (!rows.length) return { cols: [], rows: [] };
      const head = rows[0], keys = Object.keys(head).map(Number), ncol = keys.length ? Math.max(...keys) + 1 : 0;
      const cols = Array.from({ length: ncol }, (_, i) => head[i] || '');
      const data = new Array(rows.length - 1);
      for (let r = 1; r < rows.length; r++) { const o = rows[r], a = new Array(ncol); for (let i = 0; i < ncol; i++) a[i] = o[i] || ''; data[r - 1] = a; }
      while (data.length && !data[data.length - 1].some(Boolean)) data.pop();
      return { cols, rows: data };
    }
    return { kind: 'xlsx', file, sheets: sheets.map(s => s[0]), read };
  }

  function parseCsv(text) {
    const rows = []; let row = [], f = '', q = false, i = 0;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
      else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); if (row.length > 1 || row[0] !== '') rows.push(row); }
    const cols = rows.shift() || [];
    return { cols, rows: rows.map(r => cols.map((_, j) => r[j] == null ? '' : r[j])) };
  }
  async function openCsvZip(file) {
    const z = await openZip(file);
    const names = [...z.entries.keys()].filter(n => /\.csv$/i.test(n));
    const base = n => n.split('/').pop();
    return { kind: 'zip', file, sheets: names.map(base), read: async name => parseCsv(await z.text(names.find(n => base(n) === name))) };
  }

  /* ================================================================ local files: identify, remember (IndexedDB) */
  const KINDS = [
    ['meta', /meta object lookups.*\.xlsx$/i], ['ghl', /go high level contacts.*\.xlsx$/i], ['pd', /pipedrive_api.*\.xlsx$/i],
    ['rv', /review_snapshot.*\.zip$/i], ['key', /tutorial_private_key.*\.json$/i]];
  TS.local = {}; TS.key = null; TS.cache = {};
  const listeners = new Set();
  TS.onChange = f => listeners.add(f);
  const changed = () => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  async function addFile(file) {
    const k = (KINDS.find(([, re]) => re.test(file.name)) || [])[0];
    if (!k) return null;
    if (k === 'key') { TS.key = JSON.parse(await file.text()); TS.local.key = { file }; return k; }
    TS.local[k] = k === 'rv' ? await openCsvZip(file) : await openXlsx(file);
    Object.keys(TS.cache).filter(c => c.startsWith(k + '/')).forEach(c => delete TS.cache[c]);
    return k;
  }
  TS.addFiles = async function (files, remember) {
    const got = [];
    for (const f of files) { try { const k = await addFile(f); if (k) got.push([k, f]); } catch (e) { console.error(e); } }
    if (remember && got.length) await idb('put', got).catch(() => {});
    changed();
    return got.map(g => g[0]);
  };
  TS.forget = async function () { TS.local = {}; TS.key = null; TS.cache = {}; await idb('clear').catch(() => {}); changed(); };
  function idb(op, items) {
    return new Promise((res, rej) => {
      const r = indexedDB.open('ads-tutorial-local', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const db = r.result, tx = db.transaction('files', op === 'get' ? 'readonly' : 'readwrite'), s = tx.objectStore('files');
        let out;
        if (op === 'put') items.forEach(([k, f]) => s.put(f, k));
        else if (op === 'clear') s.clear();
        else { const all = s.getAll(); all.onsuccess = () => { out = all.result; }; }
        tx.oncomplete = () => { db.close(); res(out); }; tx.onerror = () => rej(tx.error);
      };
    });
  }
  TS.restore = async function () {
    try { const files = await idb('get'); if (files && files.length) { for (const f of files) await addFile(f); changed(); } } catch (e) { /* storage unavailable */ }
  };
  TS.has = k => k === 'ev' || !!TS.local[k];

  /* ================================================================ tables */
  let EVT = null;
  function evidence() {
    if (EVT) return EVT;
    const E = T.data.evidence;
    const rows = E.rows.map(r => r.map((v, j) => { const c = E.cols[j]; return E.dict[c] ? E.dict[c][v] : (v == null ? '' : String(v)); }));
    return (EVT = { cols: E.cols, rows });
  }
  /* returns {cols, rows} (possibly after async load); null if the book is not available */
  TS.table = async function (book, sheet, onProgress) {
    if (book === 'ev') {
      const t = evidence();
      if (!TS.key) return t;
      const k = 'ev/key';
      if (!TS.cache[k]) { const cols = t.cols.slice(); cols.splice(1, 0, 'Deal_ID'); TS.cache[k] = { cols, rows: t.rows.map(r => { const a = r.slice(); a.splice(1, 0, TS.key.deals[r[0]] || ''); return a; }) }; }
      return TS.cache[k];
    }
    const B = TS.local[book]; if (!B) return null;
    const k = book + '/' + sheet;
    if (!TS.cache[k]) TS.cache[k] = B.read(sheet, onProgress);
    return TS.cache[k];
  };

  /* ================================================================ recipes */
  class NeedKey extends Error {}
  class NeedBook extends Error { constructor(b) { super('needs ' + b); this.book = b; } }
  TS.NeedKey = NeedKey; TS.NeedBook = NeedBook;
  function resolve(v) {
    if (v && typeof v === 'object' && v.key) {
      if (!TS.key) throw new NeedKey();
      if (v.key === 'deal') return TS.key.deals[v.a];
      if (v.key === 'deal_sheet') return TS.key.deals_sheet[v.a];
      return TS.key.refs[v.key][v.a];
    }
    return v;
  }
  /* collect every table a recipe needs (so they can be loaded first) */
  function needs(node, book, sheet, acc) {
    acc = acc || new Set(); if (!node) return acc;
    acc.add(book + '|' + sheet);
    if (node.all) node.all.forEach(n => needs(n, book, sheet, acc));
    else if (node.any) node.any.forEach(n => needs(n, book, sheet, acc));
    else if (node.ref) { const r = TS.byId[node.ref]; needs(r.where, r.book, r.sheet, acc); }
    else if (node.op === 'lookup') acc.add(node.book + '|' + node.sheet);
    else if (node.op === 'isin') needs(node.q.where, node.q.book, node.q.sheet, acc).add(node.q.book + '|' + node.q.sheet);
    return acc;
  }
  TS.needs = rc => [...needs(rc.where, rc.book, rc.sheet)].map(s => s.split('|'));
  function usesKey(node) { return !!node && JSON.stringify(node).includes('"key":'); }
  TS.usesKey = rc => usesKey(rc.where);

  async function compile(node, book, sheet, tabs) {
    const { cols } = tabs[book + '|' + sheet];
    if (node.all || node.any) {
      const fs = await Promise.all((node.all || node.any).map(n => compile(n, book, sheet, tabs)));
      return node.all ? r => fs.every(f => f(r)) : r => fs.some(f => f(r));
    }
    if (node.ref) { const rc = TS.byId[node.ref]; return compile(rc.where, rc.book, rc.sheet, tabs); }
    const i = cols.indexOf(node.c); if (i < 0) throw new Error(`Column "${node.c}" not found in ${sheet}`);
    const op = node.op;
    if (op === 'blank') return r => r[i] === '';
    if (op === 'notblank') return r => r[i] !== '';
    if (op === 'in' || op === 'eq' || op === 'ne') {
      const vs = new Set((op === 'in' ? node.v : [node.v]).map(x => norm(resolve(x))));
      return op === 'ne' ? r => !vs.has(norm(r[i])) : r => vs.has(norm(r[i]));
    }
    if (op === 'contains') { const s = norm(node.v); return r => norm(r[i]).includes(s); }
    if (op === 'starts') { const s = norm(node.v); return r => norm(r[i]).startsWith(s); }
    if (op === 'regex') { const rx = new RegExp(node.v, 'i'); return r => rx.test(r[i].trim()); }
    if (op === 'ge' || op === 'le') { const x = parseFloat(node.v); return r => { const y = Number(r[i]); if (r[i] === '' || isNaN(y)) return false; return op === 'ge' ? y >= x : y <= x; }; }
    if (op === 'dup' || op === 'lookup') {
      const tb = op === 'dup' ? tabs[book + '|' + sheet] : tabs[node.book + '|' + node.sheet];
      const j = tb.cols.indexOf(op === 'dup' ? node.c : node.tc), cnt = new Map();
      for (const r of tb.rows) { const x = norm(r[j]); if (x && (node.valid !== 'email' || EMAIL.test(x))) cnt.set(x, (cnt.get(x) || 0) + 1); }
      if (op === 'dup') return r => (cnt.get(norm(r[i])) || 0) > 1;
      const cmp = { eq0: n => n === 0, eq1: n => n === 1, gt1: n => n > 1, ge1: n => n >= 1 }[node.cmp];
      return r => cmp(cnt.get(norm(r[i])) || 0);
    }
    if (op === 'isin') {
      const q = node.q, tb = tabs[q.book + '|' + q.sheet], f = await compile(q.where, q.book, q.sheet, tabs), j = tb.cols.indexOf(q.col);
      const vals = new Set(); for (const r of tb.rows) if (f(r)) { const x = norm(r[j]); if (x) vals.add(x); }
      return r => vals.has(norm(r[i]));
    }
    throw new Error('Unknown operator ' + op);
  }
  /* run a recipe: {rows, distinct?, hits: indices} — throws NeedBook / NeedKey */
  TS.run = async function (rc, onProgress) {
    const tabs = {};
    for (const [b, s] of TS.needs(rc).concat([[rc.book, rc.sheet]])) {
      const t = await TS.table(b, s, onProgress); if (!t) throw new NeedBook(b); tabs[b + '|' + s] = t;
    }
    if (usesKey(rc.where) && !TS.key) throw new NeedKey();
    const t = tabs[rc.book + '|' + rc.sheet];
    const f = rc.where ? await compile(rc.where, rc.book, rc.sheet, tabs) : () => true;
    const hits = []; t.rows.forEach((r, k) => { if (f(r)) hits.push(k); });
    const out = { rows: hits.length, hits, table: t };
    if (rc.distinct) { const j = t.cols.indexOf(rc.distinct); out.distinct = new Set(hits.map(k => norm(t.rows[k][j])).filter(Boolean)).size; }
    return out;
  };
  TS.cols = function (node, acc) {
    acc = acc || []; if (!node) return acc;
    if (node.all || node.any) (node.all || node.any).forEach(n => TS.cols(n, acc));
    else if (node.ref) TS.cols(TS.byId[node.ref].where, acc);
    else if (!acc.includes(node.c)) acc.push(node.c);
    return acc;
  };

  /* ---------------------------------------------------------------- human-readable logic */
  const OPS = { in: 'is one of', eq: 'equals', ne: 'is not', blank: 'is empty', notblank: 'is not empty', contains: 'contains', starts: 'starts with', regex: 'matches', ge: '≥', le: '≤', dup: 'appears on more than one row', lookup: '', isin: 'is among' };
  const CMP = { eq0: 'has no match in', eq1: 'has exactly one match in', gt1: 'has several matches in', ge1: 'is found in' };
  const tokenTxt = v => {
    if (v && typeof v === 'object' && v.key) {
      if (TS.key) { try { return esc(resolve(v)); } catch (e) { /* fall through */ } }
      const lab = v.key === 'camp' ? AX.camp(v.a)[0] : v.key === 'adset' ? AX.adset(v.a)[0] : v.key === 'ad' ? AX.ad(v.a)[0] : v.a;
      return `<span class="keytok" title="The real value is confidential. Load your private key file to see it.">real ${v.key === 'deal' || v.key === 'deal_sheet' ? 'Deal_ID' : 'ID'} of ${esc(lab)}</span>`;
    }
    return `“${esc(v)}”`;
  };
  TS.logic = function (node, lvl) {
    lvl = lvl || 0;
    if (!node) return '<span class="muted">every row</span>';
    if (node.all || node.any) {
      const k = node.all ? 'ALL' : 'ANY';
      return `<div class="lg lg-${k.toLowerCase()}"><span class="lg-k">${k} of</span>${(node.all || node.any).map(n => `<div class="lg-i">${TS.logic(n, lvl + 1)}</div>`).join('')}</div>`;
    }
    if (node.ref) { const r = TS.byId[node.ref]; return `<span class="lg-ref" title="${esc(r.title)}">rows of <b>${esc(r.id)}</b> · ${esc(r.title)}</span>`; }
    const col = `<code class="lg-c">${esc(node.c)}</code>`;
    if (node.op === 'lookup') return `${col} ${CMP[node.cmp]} <code class="lg-c">${esc(node.sheet)}.${esc(node.tc)}</code>${node.valid === 'email' ? ' <span class="muted small">(valid e-mails)</span>' : ''}`;
    if (node.op === 'isin') return `${col} is among <code class="lg-c">${esc(node.q.sheet)}.${esc(node.q.col)}</code> where ${TS.logic(node.q.where, lvl + 1)}`;
    if (node.op === 'in') return `${col} is one of ${node.v.map(x => `<span class="lg-v">${esc(x)}</span>`).join('')}`;
    if (node.v == null) return `${col} ${OPS[node.op]}`;
    return `${col} ${OPS[node.op]} ${node.op === 'regex' ? `<code>${esc(node.v)}</code>` : tokenTxt(node.v)}`;
  };

  /* ---------------------------------------------------------------- Google Sheets formulas */
  TS.schema = (book, sheet) => { const B = T.data.books.find(b => b.k === book); const S = B && B.sheets.find(s => s.name === sheet); return S && S.cols ? S.cols : null; };
  const qs = s => `'${String(s).replace(/'/g, "''")}'`;
  const rx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/"/g, '""');
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  function gsExpr(node, book, sheet, notes) {
    const cols = TS.schema(book, sheet) || [];
    if (node.all || node.any) {
      const parts = (node.all || node.any).map(n => gsExpr(n, book, sheet, notes));
      return node.all ? parts.map(p => `(${p})`).join('*') : `SIGN(${parts.map(p => `(${p})`).join('+')})`;
    }
    if (node.ref) { const r = TS.byId[node.ref]; return gsExpr(r.where, r.book, r.sheet, notes); }
    const j = cols.indexOf(node.c), L = j >= 0 ? TS.letter(j) : '?';
    const rng = `${qs(sheet)}!${L}2:${L}`, nr = `LOWER(TRIM(${rng}))`;
    let v = node.v; try { v = resolve(v); } catch (e) { v = '<real value: load key>'; }
    switch (node.op) {
      case 'blank': return `LEN(${rng})=0`;
      case 'notblank': return `LEN(${rng})>0`;
      case 'in': return `REGEXMATCH(${nr},"^(${node.v.map(x => rx(norm(x))).join('|')})$")`;
      case 'eq': return `${nr}=${q(norm(v))}`;
      case 'ne': return `${nr}<>${q(norm(v))}`;
      case 'contains': return `ISNUMBER(SEARCH(${q(v)},${rng}))`;
      case 'starts': return `LEFT(${nr},${String(v).length})=${q(norm(v))}`;
      case 'regex': return `REGEXMATCH(TRIM(${rng}),"(?i)${String(v).replace(/"/g, '""')}")`;
      case 'ge': return `IFERROR(VALUE(${rng}),-1E+99)>=${v}`;
      case 'le': return `IFERROR(VALUE(${rng}),1E+99)<=${v}`;
      case 'dup': return `(COUNTIF(${rng},${rng})>1)*(LEN(${rng})>0)`;
      case 'lookup': {
        const tcols = TS.schema(node.book, node.sheet) || [], tj = tcols.indexOf(node.tc), TL = tj >= 0 ? TS.letter(tj) : '?';
        const same = node.book === book, target = same ? `${qs(node.sheet)}!${TL}2:${TL}` : `${qs('Lookup_' + node.tc.replace(/\W/g, ''))}!A2:A`;
        if (!same) notes.push(`Add a tab <b>Lookup_${esc(node.tc.replace(/\W/g, ''))}</b> to your scratch copy and put in A1: <code>=IMPORTRANGE("${esc(sheetUrl(node.book) || '<' + node.book + ' workbook URL>')}","${esc(node.sheet)}!${TL}:${TL}")</code> (then click <i>Allow access</i>).`);
        if (node.valid === 'email') notes.push('The notebook ignores malformed e-mails in this lookup; COUNTIF does not, which can differ on a handful of rows.');
        const c = `COUNTIF(${target},${rng})`;
        return { eq0: `${c}=0`, eq1: `${c}=1`, gt1: `${c}>1`, ge1: `${c}>=1` }[node.cmp];
      }
      case 'isin': notes.push(`Two steps: first filter <b>${esc(node.q.sheet)}</b> (${TS.logic(node.q.where)}) and copy its <code>${esc(node.q.col)}</code>; then filter this tab's <code>${esc(node.c)}</code> for that value.`); return '…';
      default: return '?';
    }
  }
  TS.sheets = function (rc) {
    const cols = TS.schema(rc.book, rc.sheet) || [], notes = [];
    const guard = `(LEN(${qs(rc.sheet)}!A2:A)>0)`;
    const ex = rc.where ? gsExpr(rc.where, rc.book, rc.sheet, notes) : '1';
    const last = TS.letter(Math.max(0, cols.length - 1));
    const out = { count: `=SUMPRODUCT(${guard}*(${ex}))`, filter: `=FILTER(${qs(rc.sheet)}!A2:${last}, ${guard}*(${ex}))`, notes };
    if (rc.distinct) { const L = TS.letter(cols.indexOf(rc.distinct)); out.distinct = `=COUNTUNIQUE(FILTER(${qs(rc.sheet)}!${L}2:${L}, ${guard}*(${ex})))`; }
    out.broken = /\?|…/.test(ex);
    return out;
  };
  function sheetUrl(book, sheet) {
    if (!TS.key || !TS.key.sheets || !TS.key.sheets[book]) return null;
    const S = TS.key.sheets[book]; const g = sheet != null && S.gids[sheet] != null ? '#gid=' + S.gids[sheet] : '';
    return S.url + g;
  }
  TS.url = sheetUrl;

  /* ================================================================ grid */
  const ROWH = 26;
  /* TS.grid(host, {onState}) -> {show(book, sheet, {recipe, expect}), ...} */
  TS.grid = function (host, cfg) {
    cfg = cfg || {};
    const st = { book: null, sheet: null, t: null, rc: null, hits: null, view: null, q: '', colf: {}, sort: null, focus: [], only: false, res: null, err: null, loading: 0 };
    host.classList.add('tgrid');
    function frame() {
      host.innerHTML = `<div class="tg-top"><div class="tg-path"></div><div class="tg-tools"><input type="search" class="tg-q" placeholder="Search all cells…" aria-label="Search this worksheet"><label class="tgl"><input type="checkbox" class="tg-only"> Recipe columns only</label><button class="btn sm" data-g="clear">Clear filters</button><span class="tg-open"></span></div></div>
        <div class="tg-recipe"></div><div class="tg-body"></div>`;
      host.querySelector('.tg-q').addEventListener('input', e => { st.q = e.target.value; refilter(); });
      host.querySelector('.tg-only').addEventListener('change', e => { st.only = e.target.checked; drawTable(); });
      host.addEventListener('click', onClick);
    }
    frame();
    function onClick(e) {
      const b = e.target.closest('[data-g],[data-sort],[data-tab]'); if (!b || !host.contains(b)) return;
      if (b.dataset.tab != null) { show(st.book, b.dataset.tab); return; }
      if (b.dataset.sort != null) { const j = +b.dataset.sort; st.sort = st.sort && st.sort[0] === j ? (st.sort[1] === 1 ? [j, -1] : null) : [j, 1]; resort(); return; }
      if (b.dataset.g === 'clear') { st.rc = null; st.hits = null; st.res = null; st.q = ''; st.colf = {}; host.querySelector('.tg-q').value = ''; show(st.book, st.sheet); }
      if (b.dataset.g === 'droprc') { st.rc = null; st.hits = null; st.res = null; refilter(); drawRecipe(); }
    }
    async function show(book, sheet, opts) {
      opts = opts || {};
      st.book = book; st.sheet = sheet; st.rc = opts.recipe || null; st.res = null; st.err = null; st.hits = null; st.sort = null; st.colf = {};
      st.focus = opts.recipe ? (opts.recipe.show || []).concat(TS.cols(opts.recipe.where)).filter((c, i, a) => a.indexOf(c) === i) : [];
      drawPath();
      const body = host.querySelector('.tg-body');
      if (!TS.has(book)) { st.t = null; drawRecipe(); body.innerHTML = schemaView(book, sheet); return; }
      body.innerHTML = `<div class="tg-loading"><span class="spin"></span> Reading <b>${esc(sheet)}</b> from your file… <span class="tg-n"></span></div>`;
      const prog = n => { const x = body.querySelector('.tg-n'); if (x) x.textContent = AX.n(n) + ' rows'; };
      try {
        st.t = await TS.table(book, sheet, prog);
        if (st.rc) { try { st.res = await TS.run(st.rc, prog); st.hits = new Set(st.res.hits); } catch (e) { st.err = e; } }
      } catch (e) { st.t = null; st.err = e; body.innerHTML = `<p class="bad">${esc(e.message)}</p>`; console.error(e); return; }
      drawRecipe(); refilter();
      if (cfg.onState) cfg.onState(st);
    }
    function drawPath() {
      const B = T.data.books.find(b => b.k === st.book);
      const url = sheetUrl(st.book, st.sheet);
      host.querySelector('.tg-path').innerHTML = `<span class="sysdot ${st.book === 'ev' ? 'pd' : st.book}"></span><b>${esc(B ? B.title : st.book)}</b>
        <span class="tg-tabs" role="tablist">${(B ? B.sheets : []).map(s => `<button role="tab" data-tab="${esc(s.name)}" aria-selected="${s.name === st.sheet}" class="${s.used ? 'used' : ''}" title="${AX.n(s.rows)} rows × ${s.ncol} columns${s.used ? ' · read by the notebook' : ''}">${esc(s.name)}</button>`).join('')}</span>`;
      host.querySelector('.tg-open').innerHTML = url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">Open in Google Sheets ↗</a>` : '';
    }
    function drawRecipe() {
      const el = host.querySelector('.tg-recipe');
      if (!st.rc) { el.innerHTML = ''; el.hidden = true; return; }
      el.hidden = false;
      const rc = st.rc, ex = rc.expect || {};
      let status = '';
      if (st.err instanceof NeedKey) status = `<span class="tg-st warn">This filter uses a confidential value. Load your private key file to apply it.</span>`;
      else if (st.err instanceof NeedBook) status = `<span class="tg-st warn">Also needs the <b>${esc(bookTitle(st.err.book))}</b> file.</span>`;
      else if (st.err) status = `<span class="tg-st bad">${esc(st.err.message)}</span>`;
      else if (st.res) {
        const ok = ex.rows == null || (st.res.rows === ex.rows && (ex.distinct == null || st.res.distinct === ex.distinct));
        status = `<span class="tg-st ${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${AX.n(st.res.rows)} row${st.res.rows === 1 ? '' : 's'}${st.res.distinct != null ? ` · ${AX.n(st.res.distinct)} distinct ${esc(rc.distinct)}` : ''}${ex.rows != null ? (ok ? ' — matches the expected count' : ` — expected ${AX.n(ex.rows)}`) : ''}</span>`;
      } else if (ex.rows != null) status = `<span class="tg-st">Expected: <b>${AX.n(ex.rows)}</b> row${ex.rows === 1 ? '' : 's'}${ex.distinct != null ? ` · ${AX.n(ex.distinct)} distinct ${esc(rc.distinct)}` : ''}</span>`;
      el.innerHTML = `<div class="tg-rh"><span class="kicker" style="margin:0">Applied filter${rc.id ? ' · ' + esc(rc.id) : ''}</span><b>${esc(rc.title || '')}</b>${status}<button class="btn sm" data-g="droprc" title="Remove the recipe filter">✕</button></div><div class="tg-logic">${TS.logic(rc.where)}</div>`;
    }
    function refilter() {
      const t = st.t; if (!t) return;
      const qq = norm(st.q), cf = Object.entries(st.colf).filter(([, v]) => v).map(([j, v]) => [+j, norm(v)]);
      const base = st.hits ? [...st.hits] : t.rows.map((_, k) => k);
      st.view = base.filter(k => { const r = t.rows[k]; return (!qq || r.some(c => c && norm(c).includes(qq))) && cf.every(([j, v]) => norm(r[j]).includes(v)); });
      resort();
    }
    function resort() {
      if (st.sort && st.t) {
        const [j, d] = st.sort, R = st.t.rows;
        st.view.sort((a, b) => { const x = R[a][j], y = R[b][j], nx = Number(x), ny = Number(y); if (x === '' && y !== '') return 1; if (y === '' && x !== '') return -1; return (x !== '' && y !== '' && !isNaN(nx) && !isNaN(ny) ? nx - ny : x.localeCompare(y)) * d; });
      } else if (st.view) st.view.sort((a, b) => a - b);
      drawTable();
    }
    function visibleCols() {
      const t = st.t, all = t.cols.map((c, j) => j);
      if (!st.only || !st.focus.length) return all;
      const f = all.filter(j => st.focus.includes(t.cols[j])); return f.length ? f : all;
    }
    function drawTable() {
      const t = st.t, body = host.querySelector('.tg-body'); if (!t) return;
      const vc = visibleCols(), foc = new Set(st.focus);
      const w = j => Math.min(260, Math.max(90, 9 * Math.min(28, (t.cols[j] || '').length) + 28));
      const tw = 56 + vc.reduce((a, j) => a + w(j), 0);
      body.innerHTML = `<div class="tg-count"><b>${AX.n(st.view.length)}</b> of ${AX.n(t.rows.length)} rows${st.rc || st.q || Object.values(st.colf).some(Boolean) ? ' match' : ''} · ${t.cols.length} columns <span class="muted">· row numbers are the sheet's own (header = row 1)</span></div>
        <div class="tg-scroll"><div class="tg-inner" style="width:${tw}px">
          <div class="tg-head"><div class="tg-rn">#</div>${vc.map(j => `<div class="tg-hc ${foc.has(t.cols[j]) ? 'foc' : ''}" style="width:${w(j)}px"><button class="tg-sort" data-sort="${j}" title="Sort by ${esc(t.cols[j])}"><span class="tg-L">${TS.letter(j)}</span><span class="tg-cn">${esc(t.cols[j] || '(blank header)')}</span><span class="tg-ar">${st.sort && st.sort[0] === j ? (st.sort[1] === 1 ? '▲' : '▼') : ''}</span></button><input class="tg-cf" data-cf="${j}" value="${esc(st.colf[j] || '')}" placeholder="filter" aria-label="Filter ${esc(t.cols[j])}"></div>`).join('')}</div>
          <div class="tg-rows" style="height:${st.view.length * ROWH}px"></div></div></div>`;
      const sc = body.querySelector('.tg-scroll'), rows = body.querySelector('.tg-rows');
      const paint = () => {
        const top = sc.scrollTop, h = sc.clientHeight, a = Math.max(0, Math.floor(top / ROWH) - 10), b = Math.min(st.view.length, Math.ceil((top + h) / ROWH) + 10);
        let html = '';
        for (let p = a; p < b; p++) {
          const k = st.view[p], r = t.rows[k];
          html += `<div class="tg-r" style="top:${p * ROWH}px"><div class="tg-rn">${k + 2}</div>${vc.map(j => { const v = r[j]; return `<div class="tg-c ${foc.has(t.cols[j]) ? 'foc' : ''} ${v === '' ? 'e' : ''}" style="width:${w(j)}px" title="${esc(v.length > 60 ? v.slice(0, 400) : '')}">${esc(v.length > 120 ? v.slice(0, 120) + '…' : v)}</div>`; }).join('')}</div>`;
        }
        rows.innerHTML = html;
      };
      sc.addEventListener('scroll', () => requestAnimationFrame(paint));
      body.querySelectorAll('.tg-cf').forEach(inp => inp.addEventListener('input', e => { st.colf[+e.target.dataset.cf] = e.target.value; clearTimeout(st._t); st._t = setTimeout(() => { const pos = e.target.selectionStart, j = e.target.dataset.cf; refilter(); const n = host.querySelector(`.tg-cf[data-cf="${j}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 220); }));
      paint();
      const f = body.querySelector('.tg-hc.foc');
      if (f && !st.only) sc.scrollLeft = Math.max(0, f.offsetLeft - 70);
    }
    function schemaView(book, sheet) {
      const B = T.data.books.find(b => b.k === book), S = B && B.sheets.find(s => s.name === sheet);
      if (!S) return '<p class="muted">Unknown worksheet.</p>';
      const foc = new Set(st.focus), src = (T.data.sources[book] || []).find(t => t.name === sheet);
      const info = c => src ? (src.cols.find(x => x[0] === c) || null) : null;
      const pctOf = (x) => src && src.rows ? AX.pct(x[2], src.rows, 0) : '';
      return `<div class="tg-schema"><div class="tg-lock"><b>Raw rows are confidential and are not published.</b> Load <i>${esc(B.file || '')}</i> from your computer (button above) to browse, filter and sort all ${AX.n(S.rows)} rows here, locally — nothing is uploaded. Below: the worksheet's exact structure.</div>
        ${S.cols ? `<table class="tbl tg-cols"><thead><tr><th>Col</th><th>Column name (exact)</th><th>Role in the method</th><th>Filled</th></tr></thead><tbody>${S.cols.map((c, j) => { const x = info(c); return `<tr class="${foc.has(c) ? 'foc' : ''}"><td class="mono">${TS.letter(j)}</td><td><code>${esc(c)}</code></td><td class="small">${x ? esc(x[4] || '') : ''}</td><td class="small">${x ? pctOf(x) : ''}</td></tr>`; }).join('')}</tbody></table>`
          : `<p class="muted small">${AX.n(S.rows)} rows × ${S.ncol} columns. Not read by the notebook; its column names are shown only when you load the file.</p>`}</div>`;
    }
    return { show, get state() { return st; } };
  };
  const bookTitle = k => { const B = T.data.books.find(b => b.k === k); return B ? B.title : k; };
  TS.bookTitle = bookTitle;
})();
