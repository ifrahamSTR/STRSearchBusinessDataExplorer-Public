/* Attribution Workspace: Meta is the reference, GHL is cleaned first, Pipedrive comes after (joined by e-mail).
   Data: data/workspace-data.js (build_workspace.py → ghl_clusters.py, the same code as notebook Chapter 10) and the Meta
   refs of data/ads-data.js. Public build: Meta IDs are aliases; loading the private key file shows the real IDs locally. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, W = window.ADS_WS;
  const n = AX.n, esc = AX.esc, $ = AX.$, $$ = AX.$$;
  const top = document.getElementById('ws-top'), tabsEl = document.getElementById('ws-tabs');
  if (!W) { top.innerHTML = '<p class="muted">Workspace data missing.</p>'; return; }
  const LV = ['campaign', 'adset', 'ad'], LVL = { campaign: 'Campaign ID', adset: 'Ad Set ID', ad: 'Ad ID', fbclid: 'fbclid' };
  const REFK = { campaign: 'camp', adset: 'adset', ad: 'ad' }, REALPOS = { camp: 7, adset: 6, ad: 5 };
  const COLOF = { campaign: 'T', adset: 'U', ad: 'V' };
  const pc = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '–';
  const OPS = { contains: 'Text contains', is: 'Text is exactly', empty: 'Is empty', starts: 'Text starts with', not_empty: 'Is not empty' };

  /* ------------------------------------------------------------ real IDs: private build, or the private key file */
  const KEY_LS = 'ads-ws-meta-ids-v1';
  let keyRefs = null;
  try { keyRefs = JSON.parse(localStorage.getItem(KEY_LS) || 'null'); } catch (e) { keyRefs = null; }
  const ref = (lv, i) => D.refs[REFK[lv]][i];
  const realId = (lv, i) => {
    const r = ref(lv, i); if (!r) return null;
    return r[REALPOS[REFK[lv]]] || (keyRefs && keyRefs[REFK[lv]] ? keyRefs[REFK[lv]][i] : null);
  };
  const hasIds = () => AX.isPrivate || !!keyRefs;
  const idText = (lv, i) => realId(lv, i) || ref(lv, i)[0];
  const nameOf = (lv, i) => (ref(lv, i) || [])[1] || '(no name in Meta)';

  /* ------------------------------------------------------------ small helpers */
  const copyBtn = (val, title) => `<button type="button" class="ws-copy" data-copy="${esc(val)}" title="${esc(title || 'Copy')}" aria-label="Copy ${esc(title || val)}">⧉</button>`;
  const idCell = (lv, i) => {
    const real = realId(lv, i), a = ref(lv, i)[0];
    return `<span class="ws-id${real ? '' : ' is-alias'}" title="${esc(nameOf(lv, i))}">${esc(real || a)}</span>${copyBtn(real || a, real ? 'Copy ID' : 'Alias only: load the private key to copy the real ID')}`;
  };
  const tval = v => Array.isArray(v) ? (hasIds() ? idText(v[0], v[1]) : ref(v[0], v[1])[0]) : v;
  const filterValue = f => {
    const v = f[2];
    if (f.length === 4) return (v || '') + idText(f[3][0], f[3][1]);
    if (v && typeof v === 'object') return v.p + '=';
    return v;
  };
  const ranges = rr => rr.map(([a, b]) => a === b ? a : a + '–' + b).join(', ');
  const rowList = rr => rr.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k)).join(', ');
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    navigator.clipboard.writeText(b.dataset.copy).then(() => { b.classList.add('ok'); b.textContent = '✓'; setTimeout(() => { b.classList.remove('ok'); b.textContent = '⧉'; }, 1100); });
  });

  /* ------------------------------------------------------------ completion marks (this browser) */
  const MARK_LS = 'ads-ws-marks-v1';
  let marks = {};
  try { marks = JSON.parse(localStorage.getItem(MARK_LS) || '{}'); } catch (e) { marks = {}; }
  const saveMarks = () => localStorage.setItem(MARK_LS, JSON.stringify(marks));
  const gKey = (c, g) => c.label + '|' + JSON.stringify(g.fills) + '|' + JSON.stringify(g.filters);

  /* ------------------------------------------------------------ 1: completeness */
  function renderTop() {
    const C = W.completeness;
    const asof = document.getElementById('asof');
    if (asof) asof.textContent = 'Sheets read ' + W.read.slice(8, 10).replace(/^0/, '') + ' Dec 2026';
    const rows = ['campaign', 'adset', 'ad', 'fbclid'].map(k => {
      const c = C[k];
      return `<tr><th scope="row">${LVL[k]}</th><td class="r">${n(c.orig)}</td><td class="r ws-w">${c.written ? '+' + n(c.written) : '0'}</td>
        <td class="r ws-p">${c.proposed ? '+' + n(c.proposed) : '0'}</td><td class="r"><b>${n(c.current)}</b></td><td class="r">${n(c.n - c.current)}</td>
        <td class="r"><b>${pc(c.current, c.n)}</b>${c.proposed ? ` <span class="muted small">→ ${pc(c.current + c.proposed, c.n)}</span>` : ''}</td></tr>`;
    }).join('');
    top.innerHTML = `
      <div class="ws-head"><div><p class="kicker">Meta → GHL → Pipedrive</p><h1>Attribution Workspace</h1>
        <p class="ws-sub">All ${n(W.n)} GHL contacts. Meta is the reference; GHL is completed first in <code>Copy of GHL_Contacts</code>; Pipedrive follows, joined by e-mail. The raw <code>GHL_Contacts</code> tab is never written.</p></div>
        <div class="ws-key" id="wsKey"></div></div>
      <div class="tbl-wrap"><table class="tbl ws-comp"><thead><tr><th>Parameter</th><th class="r">Originally valid</th><th class="r">Recovered · written</th><th class="r">Recovered · proposed</th><th class="r">Currently valid</th><th class="r">Missing</th><th class="r">Coverage now → with proposals</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small muted ws-note"><span class="ws-w">Written</span> = values in <code>Copy of GHL_Contacts</code> today that the raw tab does not have (P001 test backfill for the IDs; landing-page click IDs for fbclid), read back from the sheet. <span class="ws-p">Proposed</span> = values the GHL clusters below would fill; nothing proposed has been written.</p>`;
    renderKey();
  }

  function renderKey() {
    const el = document.getElementById('wsKey'); if (!el) return;
    if (AX.isPrivate) { el.innerHTML = '<span class="pill">private build · real IDs</span>'; return; }
    el.innerHTML = keyRefs
      ? `<span class="pill rs-new">real Meta IDs loaded</span> <button class="btn sm" type="button" id="wsForget">Forget</button>`
      : `<label class="btn sm" title="Ads_Tutorial_Private_Key.json — stays in this browser">Show real Meta IDs…<input type="file" accept=".json" id="wsKeyIn" hidden></label>`;
    const inp = document.getElementById('wsKeyIn');
    if (inp) inp.addEventListener('change', async () => {
      try {
        const k = JSON.parse(await inp.files[0].text());
        if (!k.refs || !k.refs.camp) throw new Error('not the private key file');
        keyRefs = { camp: k.refs.camp, adset: k.refs.adset, ad: k.refs.ad };
        localStorage.setItem(KEY_LS, JSON.stringify(keyRefs));
        renderAll();
      } catch (e) { alert('Could not read the key: ' + e.message); }
    });
    const f = document.getElementById('wsForget');
    if (f) f.addEventListener('click', () => { localStorage.removeItem(KEY_LS); keyRefs = null; renderAll(); });
  }

  /* ------------------------------------------------------------ tabs */
  const TABS = [['meta', 'Meta Clusters'], ['ghl', 'GHL Clusters'], ['pipedrive', 'Pipedrive Clusters']];
  let tab = (location.hash || '').replace('#', '');
  if (!TABS.some(t => t[0] === tab)) tab = 'ghl';
  function renderTabs() {
    tabsEl.innerHTML = `<div class="ws-tabbar" role="tablist">${TABS.map(([k, l]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div>
      <div class="ws-panel" id="wsPanel-meta" role="tabpanel" ${tab === 'meta' ? '' : 'hidden'}></div>
      <div class="ws-panel" id="wsPanel-ghl" role="tabpanel" ${tab === 'ghl' ? '' : 'hidden'}></div>
      <div class="ws-panel" id="wsPanel-pipedrive" role="tabpanel" ${tab === 'pipedrive' ? '' : 'hidden'}></div>`;
    $('.ws-tabbar', tabsEl).addEventListener('click', e => {
      const b = e.target.closest('[data-tab]'); if (!b) return;
      tab = b.dataset.tab; history.replaceState(null, '', '#' + tab);
      $$('[data-tab]', tabsEl).forEach(x => x.setAttribute('aria-selected', x === b));
      TABS.forEach(([k]) => { document.getElementById('wsPanel-' + k).hidden = k !== tab; });
      show(tab);
    });
    show(tab);
  }
  const drawn = {};
  function show(k) {
    if (drawn[k]) return; drawn[k] = true;
    ({ meta: renderMeta, ghl: renderGhl, pipedrive: renderPipedrive })[k]();
  }

  /* ------------------------------------------------------------ 3: GHL clusters */
  const gs = { fam: 'ids', q: '', conf: '', status: '', open: new Set(), all: new Set(), rec: new Set() };
  function clusterStatus(c) {
    if (c.recoverable === 0) return c.done ? 'complete' : 'blocked';
    return c.to_fill ? 'to fill' : 'complete';
  }
  function completion(c) {
    if (gs.fam === 'fb') {
      if (c.id === 'F01') return `<span class="ws-st done">complete</span> <span class="muted small">${n(c.done)} written</span>`;
      return c.done ? '<span class="ws-st done">complete</span>' : `<span class="ws-st ${c.conf === 'Review' ? 'rev' : 'none'}">${c.conf === 'Review' ? 'review' : 'nothing to recover'}</span>`;
    }
    if (c.recoverable === 0) return c.done ? `<span class="ws-st done">complete</span>` : `<span class="ws-st ${c.conf === 'Review' ? 'rev' : 'none'}">${c.conf === 'Review' ? 'review' : 'no evidence'}</span>`;
    const filled = c.recoverable - c.to_fill, mk = c.groups.filter(g => marks[gKey(c, g)]).length;
    const w = (100 * filled / c.recoverable).toFixed(1);
    return `<div class="ws-prog" title="${n(filled)} of ${n(c.recoverable)} recoverable contacts already hold the value in the copy"><i style="width:${w}%"></i></div>
      <span class="small">${c.to_fill ? n(c.to_fill) + ' to fill' : 'complete'}</span>${mk ? ` <span class="small muted">· ${mk}/${c.groups.length} groups marked</span>` : ''}${marks['v|' + c.label] ? ' <span class="pill rs-new" title="Pattern marked as validated in this browser">validated</span>' : ''}`;
  }
  const confPill = c => `<span class="ws-conf ${c.toLowerCase()}">${c}</span>`;
  function matchQ(c, q) {
    if (!q) return true;
    if ((c.id + ' ' + c.label).toLowerCase().includes(q)) return true;
    return (c.groups || []).some(g => Object.entries(g.fills).some(([lv, i]) => (idText(lv, i) + ' ' + nameOf(lv, i) + ' ' + ref(lv, i)[0]).toLowerCase().includes(q))
      || g.filters.some(f => String(filterValue(f)).toLowerCase().includes(q)) || g.todo.some(([a, b]) => +q >= a && +q <= b));
  }
  function renderGhl() {
    const el = document.getElementById('wsPanel-ghl');
    el.innerHTML = `<div class="ws-tools"><div id="wsFam"></div>
        <input type="search" id="wsQ" placeholder="Search cluster, pattern, Meta name or ID, sheet row…" aria-label="Search clusters">
        <select id="wsConf" aria-label="Confidence"><option value="">All confidence</option><option>High</option><option>Medium</option><option>Review</option><option>None</option></select>
        <select id="wsStatus" aria-label="Status"><option value="">All statuses</option><option value="to fill">To fill</option><option value="complete">Complete</option><option value="blocked">Blocked / review</option></select>
        <span class="small muted" id="wsCount"></span></div>
      <div class="tbl-wrap"><table class="tbl ws-cl"><thead><tr><th></th><th>Cluster</th><th>Attribution pattern</th><th class="r">Contacts</th><th>Missing</th><th>Confidence</th><th>Completion</th></tr></thead><tbody id="wsBody"></tbody></table></div>
      <p class="small muted ws-note">Clusters use GHL only (own IDs, landing-page parameters, UTM names) against the Meta reference; Pipedrive plays no part. Sorted by recoverable contacts. Filters apply to <code>Copy of GHL_Contacts</code> and are simulated on the live copy in step order: complete the groups in order and each filter selects exactly its rows. Method: notebook Chapter 10.</p>`;
    AX.seg($('#wsFam', el), [['ids', `Meta IDs · ${W.clusters.length}`], ['fb', `fbclid · ${W.fb_clusters.length}`]], gs.fam, v => { gs.fam = v; drawGhl(); });
    $('#wsQ', el).addEventListener('input', e => { gs.q = e.target.value.trim().toLowerCase(); drawGhl(); });
    $('#wsConf', el).addEventListener('change', e => { gs.conf = e.target.value; drawGhl(); });
    $('#wsStatus', el).addEventListener('change', e => { gs.status = e.target.value; drawGhl(); });
    $('#wsBody', el).addEventListener('click', onGhlClick);
    $('#wsBody', el).addEventListener('change', onGhlChange);
    drawGhl();
  }
  function list() {
    const src = gs.fam === 'fb' ? W.fb_clusters : W.clusters;
    return src.filter(c => (!gs.conf || c.conf === gs.conf) && (!gs.status || (gs.status === 'blocked' ? ['blocked'].includes(clusterStatus(c)) || c.conf === 'Review' : clusterStatus(c) === gs.status)) && matchQ(c, gs.q));
  }
  function drawGhl() {
    const L = list(), body = document.getElementById('wsBody');
    document.getElementById('wsCount').textContent = `${L.length} clusters · ${n(L.reduce((s, c) => s + c.contacts, 0))} contacts`;
    body.innerHTML = L.map(c => {
      const open = gs.open.has(c.id);
      return `<tr class="ws-row${open ? ' is-open' : ''}" data-c="${c.id}"><td><button type="button" class="ws-tog" aria-expanded="${open}" aria-label="Expand ${c.id}">${open ? '▾' : '▸'}</button></td>
        <td class="ws-cid">${c.id}</td><td class="ws-pat">${esc(c.label)}</td><td class="r">${n(c.contacts)}</td>
        <td>${c.missing.length ? c.missing.map(m => `<span class="ws-miss">${esc(m)}</span>`).join('') : '<span class="muted small">none</span>'}</td>
        <td>${confPill(c.conf)}</td><td class="ws-comp-cell">${completion(c)}</td></tr>
        ${open ? `<tr class="ws-detail"><td></td><td colspan="6">${gs.fam === 'fb' ? fbDetail(c) : detail(c)}</td></tr>` : ''}`;
    }).join('') || '<tr><td colspan="7" class="muted">No cluster matches.</td></tr>';
  }
  function filterHtml(f) {
    const [col, op] = f, v = filterValue(f), h = W.headers[col] || '';
    const alias = f.length === 4 && !realId(f[3][0], f[3][1]);
    return `<li><b>${col}</b> <span class="muted">${esc(h)}</span> · ${OPS[op]}${op === 'empty' || op === 'not_empty' ? '' : ` <code${alias ? ' class="is-alias" title="Alias — load the private key to see and copy the real ID"' : ''}>${esc(v)}</code>${copyBtn(v, 'Copy filter value')}`}</li>`;
  }
  function fillHtml(g) {
    return LV.filter(lv => g.fills[lv] != null).map(lv => `<div class="ws-fill"><b>${COLOF[lv]}</b> <span class="muted">${LVL[lv]}</span> = ${idCell(lv, g.fills[lv])}<div class="small muted ws-nm">${esc(nameOf(lv, g.fills[lv]))}</div></div>`).join('');
  }
  function samplesHtml(g) {
    const cur = v => v === '' ? '<span class="muted">blank</span>' : typeof v === 'number' ? '' : esc(v);
    return `<table class="tbl ws-sm"><thead><tr><th>Row</th><th>Created</th><th>utm_campaign (O)</th><th>utm_term (Q)</th><th>utm_content (P)</th><th>Landing-page parameters</th><th>Now T · U · V</th></tr></thead><tbody>
      ${g.samples.map(s => `<tr><td>${s[0]}${copyBtn(String(s[0]), 'Copy row number')}</td><td>${esc(s[1])}</td><td>${esc(tval(s[2]))}</td><td>${esc(tval(s[3]))}</td><td>${esc(tval(s[4]))}</td><td class="small">${esc(s[5])}</td>
        <td class="small">${s[6].map((v, k) => typeof v === 'number' ? esc(idText(LV[k], v)) : cur(v)).join(' · ')}</td></tr>`).join('')}</tbody></table>`;
  }
  function detail(c) {
    const issues = Object.entries(c.issues || {}).map(([k, v]) => `${esc(k)} ${n(v)}`).join(' · ');
    const head = `<div class="ws-dh"><span><b>${c.id}</b> · ${n(c.contacts)} contacts · ${c.fill.length ? `fill ${c.fill.join(', ')} from ${esc(c.sources.join(' + '))}` : 'nothing to fill'}${c.p001 ? ` · ${n(c.p001)} P001 contacts (previously validated, kept)` : ''}</span>
      ${c.recoverable ? `<label class="small"><input type="checkbox" data-v="${esc(c.label)}" ${marks['v|' + c.label] ? 'checked' : ''}> Pattern validated</label>` : ''}</div>
      ${issues ? `<p class="small muted">Open issues: ${issues}</p>` : ''}`;
    if (!c.groups.length) {
      return head + (c.rows ? `<p class="small">Sheet rows: <span class="ws-rows">${ranges(c.rows)}</span>${copyBtn(rowList(c.rows), 'Copy row numbers')}</p>` : '<p class="small muted">No values to fill: the contacts carry no usable Meta evidence.</p>');
    }
    const showAll = gs.all.has(c.id), G = showAll ? c.groups : c.groups.slice(0, 8);
    const rows = G.map(g => {
      const k = gKey(c, g), rec = gs.rec.has(k);
      const check = g.to_fill === 0 ? '<span class="ws-st done">complete in the copy</span>'
        : g.exact ? `<span class="ws-ok">✓ exact</span> <span class="small muted">selects ${n(g.filter_rows)}${g.also ? `, ${n(g.also)} already/also correct` : ''}</span>`
          : `<span class="ws-warn">${g.skip.length ? `skip ${g.skip.length} row${g.skip.length > 1 ? 's' : ''}` : 'check'}</span> <span class="small muted">selects ${n(g.filter_rows)}</span>${g.skip.length ? `<div class="small">Leave unchanged: ${g.skip.join(', ')}${copyBtn(g.skip.join(', '), 'Copy rows to skip')}</div>` : ''}`;
      return `<tr><td class="r">${g.step}</td><td>${fillHtml(g)}</td><td><ul class="ws-flt">${g.filters.map(filterHtml).join('')}</ul></td>
        <td class="r"><b>${n(g.to_fill)}</b>${g.written ? `<div class="small muted">${n(g.written)} written</div>` : ''}${g.kept ? `<div class="small muted">${n(g.kept)} kept</div>` : ''}${g.earlier ? `<div class="small muted">${n(g.earlier)} by an earlier step</div>` : ''}</td>
        <td>${check}</td>
        <td><label class="small"><input type="checkbox" data-k="${esc(k)}" ${marks[k] ? 'checked' : ''}> filled</label><div><button type="button" class="btn sm" data-rec="${esc(k)}">${rec ? 'Hide' : 'Records'}</button></div></td></tr>
        ${rec ? `<tr class="ws-recs"><td></td><td colspan="5">${samplesHtml(g)}${g.todo.length ? `<p class="small">Rows to fill: <span class="ws-rows">${ranges(g.todo)}</span>${copyBtn(rowList(g.todo), 'Copy all row numbers')}</p>` : ''}</td></tr>` : ''}`;
    }).join('');
    return head + `<table class="tbl ws-g"><thead><tr><th class="r">Step</th><th>Values to fill</th><th>Google Sheets filter · Copy of GHL_Contacts</th><th class="r">Rows to fill</th><th>Filter check</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      ${c.groups.length > 8 ? `<button type="button" class="btn sm" data-all="${c.id}">${showAll ? 'Show fewer' : `Show all ${c.groups.length} fill groups`}</button>` : ''}`;
  }
  function fbDetail(c) {
    return `<div class="ws-dh"><span><b>${c.id}</b> · ${n(c.contacts)} contacts · ${esc(c.note)}</span></div>
      ${c.filters.length ? `<p class="small">Filter · Copy of GHL_Contacts:</p><ul class="ws-flt">${c.filters.map(filterHtml).join('')}</ul>` : ''}
      <p class="small muted">Each click ID comes from that contact's own landing-page URL; click IDs are never copied between contacts. Per-contact provenance is in the private audit file.</p>`;
  }
  function onGhlClick(e) {
    const t = e.target.closest('.ws-tog, [data-rec], [data-all]');
    if (!t) return;
    if (t.dataset.rec) { gs.rec.has(t.dataset.rec) ? gs.rec.delete(t.dataset.rec) : gs.rec.add(t.dataset.rec); return drawGhl(); }
    if (t.dataset.all) { gs.all.has(t.dataset.all) ? gs.all.delete(t.dataset.all) : gs.all.add(t.dataset.all); return drawGhl(); }
    const id = t.closest('tr').dataset.c; gs.open.has(id) ? gs.open.delete(id) : gs.open.add(id); drawGhl();
  }
  function onGhlChange(e) {
    const t = e.target;
    const k = t.dataset.k ? t.dataset.k : t.dataset.v ? 'v|' + t.dataset.v : null; if (!k) return;
    if (t.checked) marks[k] = new Date().toISOString().slice(0, 10); else delete marks[k];
    saveMarks(); drawGhl();
  }

  /* ------------------------------------------------------------ 2: Meta clusters (Campaign → Ad set → Ad) */
  const ms = { q: '', rep: false, open: new Set() };
  function renderMeta() {
    const el = document.getElementById('wsPanel-meta');
    el.innerHTML = `<div class="ws-tools"><input type="search" id="wsMq" placeholder="Search campaign, ad set or ad: name, ID or alias…" aria-label="Search Meta objects">
        <label class="small"><input type="checkbox" id="wsRep"> Only repeated names</label><span class="small muted" id="wsMcount"></span></div>
      <div class="tbl-wrap"><table class="tbl ws-meta"><thead><tr><th></th><th>Object</th><th>Name</th><th>ID</th><th>Created</th><th class="r">Children</th><th class="r">GHL now</th><th class="r">Proposed</th></tr></thead><tbody id="wsMbody"></tbody></table></div>
      <p class="small muted ws-note">Meta Object Lookups of 6 Dec 2026: ${n(D.refs.camp.length)} campaigns, ${n(D.refs.adset.length)} ad sets (${n(D.refs.adset.filter(r => !r[1]).length)} known only from the Ads tab, no name), ${n(D.refs.ad.length)} ads. <span class="ws-rep">repeated ×n</span> = the same name on n objects of that level. GHL now / proposed = contacts carrying the object in the copy / that the clusters would add.</p>`;
    $('#wsMq', el).addEventListener('input', e => { ms.q = e.target.value.trim().toLowerCase(); drawMeta(); });
    $('#wsRep', el).addEventListener('change', e => { ms.rep = e.target.checked; drawMeta(); });
    $('#wsMbody', el).addEventListener('click', e => {
      const t = e.target.closest('.ws-tog'); if (!t) return;
      const k = t.closest('tr').dataset.m; ms.open.has(k) ? ms.open.delete(k) : ms.open.add(k); drawMeta();
    });
    drawMeta();
  }
  const kids = { camp: {}, adset: {} };
  D.refs.adset.forEach((r, i) => { (kids.camp[r[2]] = kids.camp[r[2]] || []).push(i); });
  D.refs.ad.forEach((r, i) => { (kids.adset[r[2]] = kids.adset[r[2]] || []).push(i); });
  function hit(lv, i, q) {
    const r = ref(lv, i);
    return (r[0] + ' ' + (r[1] || '') + ' ' + (realId(lv, i) || '')).toLowerCase().includes(q);
  }
  function drawMeta() {
    const q = ms.q, rep = ms.rep, M = W.meta;
    const isRep = (lv, i) => M[lv][i][2] > 1;
    const out = []; let shown = 0;
    D.refs.camp.forEach((c, ci) => {
      const sets = kids.camp[ci] || [];
      const setHit = si => hit('adset', si, q) || (kids.adset[si] || []).some(ai => hit('ad', ai, q));
      const setRep = si => isRep('adset', si) || (kids.adset[si] || []).some(ai => isRep('ad', ai));
      const cMatch = (!q || hit('campaign', ci, q) || sets.some(setHit)) && (!rep || isRep('campaign', ci) || sets.some(setRep));
      if (!cMatch) return;
      shown++;
      const ck = 'c' + ci, cOpen = ms.open.has(ck) || (!!q && !hit('campaign', ci, q)) || (rep && !isRep('campaign', ci));
      out.push(metaRow('campaign', ci, ck, cOpen, 0, sets.length));
      if (!cOpen) return;
      sets.forEach(si => {
        if (q && !hit('campaign', ci, q) && !setHit(si)) return;
        if (rep && !isRep('campaign', ci) && !setRep(si)) return;
        const sk = 's' + si, ads = kids.adset[si] || [];
        const sOpen = ms.open.has(sk) || (!!q && !hit('adset', si, q) && !hit('campaign', ci, q)) || (rep && !isRep('adset', si));
        out.push(metaRow('adset', si, sk, sOpen, 1, ads.length));
        if (!sOpen) return;
        ads.forEach(ai => {
          if (q && !hit('campaign', ci, q) && !hit('adset', si, q) && !hit('ad', ai, q)) return;
          if (rep && !isRep('campaign', ci) && !isRep('adset', si) && !isRep('ad', ai)) return;
          out.push(metaRow('ad', ai, 'a' + ai, false, 2, null));
        });
      });
    });
    document.getElementById('wsMbody').innerHTML = out.join('') || '<tr><td colspan="8" class="muted">No Meta object matches.</td></tr>';
    document.getElementById('wsMcount').textContent = `${shown} campaigns`;
  }
  function metaRow(lv, i, key, open, depth, nkids) {
    const r = ref(lv, i), m = W.meta[lv][i], created = lv === 'campaign' ? r[2] : r[3];
    const nm = r[1] ? esc(r[1]) : '<span class="muted">(no name in Meta)</span>';
    return `<tr class="ws-m${depth}" data-m="${key}"><td>${nkids != null ? `<button type="button" class="ws-tog" aria-expanded="${open}" aria-label="Expand">${open ? '▾' : '▸'}</button>` : ''}</td>
      <td class="ws-lv" style="padding-left:${0.4 + depth * 1.1}rem">${{ campaign: 'Campaign', adset: 'Ad set', ad: 'Ad' }[lv]} <span class="muted small">${r[0]}</span></td>
      <td>${nm}${r[1] ? copyBtn(r[1], 'Copy name') : ''}${m[2] > 1 ? ` <span class="ws-rep" title="${m[2]} ${lv === 'campaign' ? 'campaigns' : lv === 'adset' ? 'ad sets' : 'ads'} share this name">repeated ×${m[2]}</span>` : ''}</td>
      <td class="ws-idc">${idCell(lv, i)}</td><td class="small">${esc(created || '–')}</td><td class="r small">${nkids != null ? n(nkids) : ''}</td>
      <td class="r">${m[0] ? n(m[0]) : '<span class="muted">0</span>'}</td><td class="r ws-p">${m[1] ? '+' + n(m[1]) : ''}</td></tr>`;
  }

  /* ------------------------------------------------------------ 4: Pipedrive clusters (the existing tutorial, unchanged) */
  function renderPipedrive() {
    const el = document.getElementById('wsPanel-pipedrive');
    el.innerHTML = `<p class="small muted ws-note ws-pd">Handled after GHL: Pipedrive deals will be joined to the completed GHL contacts by e-mail. Nothing is written to Pipedrive. Below are the existing Pipedrive combinations (P001–P130) and their tutorial, unchanged.</p>
      <section id="tutorial"><div id="tutorial-root"><p class="muted">Loading the Pipedrive combinations…</p></div></section>`;
    const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.body.append(s); });
    ['assets/js/model.js', 'assets/js/inspector.js', 'assets/js/sec-tutorial.js'].reduce((p, s) => p.then(() => load(s)), Promise.resolve())
      .then(() => { AX.renderTutorial(); AX.openTutorial('free', 2); })
      .catch(err => { document.getElementById('tutorial-root').innerHTML = `<p class="muted">${esc(err.message)}</p>`; });
  }

  function renderAll() {
    renderTop();
    if (drawn.ghl) drawGhl();
    if (drawn.meta) drawMeta();
  }

  AX.theme && document.getElementById('themeBtn').addEventListener('click', AX.theme.toggle);
  renderTop();
  renderTabs();
  AX.ready = true;
})();
