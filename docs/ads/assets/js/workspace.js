/* Attribution Workspace: Meta is the reference, GHL is cleaned first, Pipedrive comes after (joined by e-mail).
   Data: data/workspace-data.js (build_workspace.py → ghl_fillups.py, the same code as GHL Fill Ups.ipynb) and the Meta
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
  const ranges = rr => rr.map(([a, b]) => a === b ? a : a + '–' + b).join(', ');
  const rowList = rr => rr.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k)).join(', ');
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    const was = b.textContent;
    navigator.clipboard.writeText(b.dataset.copy).then(() => { b.classList.add('ok'); b.textContent = was === '⧉' ? '✓' : 'Copied ✓'; setTimeout(() => { b.classList.remove('ok'); b.textContent = was; }, 1100); });
  });

  /* ------------------------------------------------------------ 1: coverage — before / written 11 Dec / now, on two bases */
  function renderTop() {
    const C = W.completeness, E = W.executed, M = C.campaign.meta_n;
    const asof = document.getElementById('asof');
    if (asof) asof.textContent = 'Sheet read ' + W.read.slice(8, 10).replace(/^0/, '') + ' Dec 2026, after execution';
    const bar = (a, b) => `<span class="ws-bar" aria-hidden="true"><i style="width:${b ? (100 * a / b).toFixed(1) : 0}%"></i></span>`;
    const rows = ['campaign', 'adset', 'ad', 'fbclid'].map(k => {
      const c = C[k];
      return `<tr><th scope="row">${LVL[k]}</th><td class="r muted">${n(c.before)}</td>
        <td class="r">${c.written ? `<span class="ws-w">+${n(c.written)}</span>` : `<span class="small muted">${c.prior ? '+' + n(c.prior) + ' on 10 Dec' : '–'}</span>`}</td>
        <td class="r"><b>${n(c.current)}</b></td>
        <td class="ws-covm">${bar(c.meta_now, c.meta_n)} <b>${pc(c.meta_now, c.meta_n)}</b> <span class="small muted">${n(c.meta_now)} / ${n(c.meta_n)}</span></td>
        <td class="r">${pc(c.current, c.n)}</td>
        <td class="r">${c.manual ? `<span class="ws-man">${n(c.manual)}</span>` : '<span class="muted">–</span>'}</td></tr>`;
    }).join('');
    const ev = Object.fromEntries(W.evidence.map(e => [e.key, e]));
    const st = E.steps.map(s => `${esc(s.step.replace(/^\d+b? /, ''))} ${n(Object.values(s.cells).reduce((a, x) => a + x, 0))}`).join(' · ');
    top.innerHTML = `
      <div class="ws-head"><div><p class="kicker">Meta → GHL → Pipedrive</p><h1>Attribution Workspace</h1>
        <p class="ws-sub"><span class="ws-done">Executed ${E.date.slice(8)} Dec</span> ${n(E.cells)} cells written to <code>Copy of GHL_Contacts</code> in ${n(E.contacts)} contacts and read back (${n(E.readback)} / ${n(E.cells)} match): ${st}. Raw <code>GHL_Contacts</code>, column S (fbclid) and Pipedrive untouched.</p></div>
        <div class="ws-key" id="wsKey"></div></div>
      <div class="tbl-wrap"><table class="tbl ws-comp"><thead><tr><th>Parameter</th><th class="r">Valid before</th><th class="r">Written 11 Dec</th><th class="r">Valid now</th>
        <th>Coverage · contacts with Meta-ad evidence (${n(M)})</th><th class="r">Coverage · all ${n(W.n)}</th><th class="r">Awaiting a decision</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small muted ws-note"><b>Meta-ad evidence</b> = ${n(M)} contacts: a Meta ID in the copy (${n(ev.id.contacts)}), a Meta ID or Meta object name in their own fields with a decision pending (${n(ev.pending.contacts)}), or a paid Meta source tag only (${n(ev.tag.contacts)}). <b>Not failures:</b> ${n(ev.none.contacts)} contacts with no Meta evidence (organic or another channel) and ${n(ev.fbclid.contacts)} with only a Facebook / Instagram click ID, which may be organic. <span class="ws-man">Awaiting a decision</span> = contacts with that level pending in the table below.</p>`;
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
  const TABS = [['ghl', 'GHL Decisions'], ['meta', 'Meta Reference'], ['pipedrive', 'Pipedrive Clusters']];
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

  /* ------------------------------------------------------------ 3: GHL — the remaining decisions, most contacts first */
  const CAT = { R: 'Ready to automate', M: 'Decision pending', D: 'Completed', N: 'Nothing left to recover' };
  const LABEL_ = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', '*': 'Per contact' };
  const GROUPS = [['all', 'All'], ['map', 'Approve a mapping'], ['pick', 'Pick a candidate'], ['later', 'Later visit'], ['fix', 'Contradictions']];
  const groupOf = d => /Later visit/.test(d.group) ? 'later' : /Stale|contradict/.test(d.group) ? 'fix' : /shared/.test(d.group) ? 'pick' : 'map';
  const PAGE = 25;
  const gs = { g: 'all', q: '', open: new Set(), all: false };
  function pyLine(d) {
    if (d.lv === '*') return /Later visit/.test(d.group) ? 'APPROVE_LATER_VISITS = True' : '';
    if (d.cands.length !== 1) return '';
    const id = realId(d.lv, d.cands[0]);
    return id ? `DECISIONS[("${d.lv}", ${JSON.stringify(d.name)})] = "${id}"` : '';
  }
  function decMatch(d, q) {
    if (gs.g !== 'all' && groupOf(d) !== gs.g) return false;
    if (!q) return true;
    if ((d.id + ' ' + d.name + ' ' + d.reason + ' ' + d.group).toLowerCase().includes(q)) return true;
    if (d.lv !== '*' && d.cands.some(i => (idText(d.lv, i) + ' ' + nameOf(d.lv, i)).toLowerCase().includes(q))) return true;
    return /^\d+$/.test(q) && d.rows.some(([a, b]) => +q >= a && +q <= b);
  }
  function renderGhl() {
    const el = document.getElementById('wsPanel-ghl');
    const tot = W.decisions.length, nc = new Set(W.decisions.flatMap(d => d.rows.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k)))).size;
    el.innerHTML = `<div class="ws-dechead"><h2>Remaining decisions</h2><span class="small muted">${n(tot)} decisions · ${n(nc)} contacts · most contacts first. Each one is taken once and fills every contact listed.</span></div>
      <div class="ws-tools"><div id="wsGrp"></div>
        <input type="search" id="wsQ" placeholder="Search UTM name, Meta name or ID, sheet row…" aria-label="Search decisions">
        <span class="small muted" id="wsCount"></span></div>
      <div class="tbl-wrap"><table class="tbl ws-dec"><thead><tr><th></th><th>#</th><th class="r">Contacts</th><th>Level</th><th>UTM name</th><th>Proposed Meta object</th><th>Why it needs you</th><th>Action</th></tr></thead><tbody id="wsBody"></tbody></table></div>
      <div id="wsMore"></div>
      <details class="ws-plan"><summary><b>Where all ${n(W.n)} contacts stand</b> <span class="small muted">— every contact in exactly one cluster, recomputed on the updated sheet</span></summary><div id="wsStand"></div></details>
      <p class="small muted ws-note">Take a decision in <code>GHL Fill Ups.ipynb</code>, Chapter 7: one <code>DECISIONS</code> line per UTM name (the Action column copies it when the real Meta ID is loaded), or <code>APPROVE_LATER_VISITS = True</code>. Rerun Chapters 3–8: the notebook writes only the newly decided cells, checks every Contact Id and reads the cells back. The private <code>GHL_FillUps_Executed_2026-12-11.xlsx</code> lists every contact of every decision with its current T · U · V.</p>`;
    AX.seg($('#wsGrp', el), GROUPS.map(([k, l]) => [k, l + (k === 'all' ? '' : ' · ' + W.decisions.filter(d => groupOf(d) === k).length)]), gs.g, v => { gs.g = v; drawGhl(); });
    $('#wsQ', el).addEventListener('input', e => { gs.q = e.target.value.trim().toLowerCase(); drawGhl(); });
    $('#wsBody', el).addEventListener('click', e => {
      const t = e.target.closest('.ws-tog'); if (!t) return;
      const id = t.closest('tr').dataset.c; gs.open.has(id) ? gs.open.delete(id) : gs.open.add(id); drawGhl();
    });
    el.addEventListener('click', e => { if (e.target.id === 'wsAll') { gs.all = !gs.all; drawGhl(); } });
    drawStand(); drawGhl();
  }
  function candHtml(d) {
    if (d.lv === '*') return '<span class="small muted">differs per contact</span>';
    if (!d.cands.length) return '<span class="small muted">–</span>';
    const shown = d.cands.slice(0, 3).map(i => `<div class="ws-cand">${idCell(d.lv, i)} <span class="small muted">${esc(nameOf(d.lv, i))}</span></div>`).join('');
    return shown + (d.cands.length > 3 ? `<div class="small muted">+${d.cands.length - 3} more (expand)</div>` : '');
  }
  function drawGhl() {
    const L = W.decisions.filter(d => decMatch(d, gs.q)), body = document.getElementById('wsBody');
    const show = gs.all || gs.q ? L : L.slice(0, PAGE);
    document.getElementById('wsCount').textContent = `${L.length} decisions · ${n(L.reduce((s, d) => s + d.contacts, 0))} contact-decisions`;
    body.innerHTML = show.map(d => {
      const open = gs.open.has(d.id), py = pyLine(d);
      const lvl = d.lv === '*' ? d.levels.map(l => LABEL_[l]).join(', ') : LABEL_[d.lv];
      const act = `<div class="small">${esc(d.action)}</div>${py ? `<button type="button" class="btn sm ws-py" data-copy="${esc(py)}" title="${esc(py)}">Copy notebook line</button>` : d.lv !== '*' && d.cands.length === 1 && !hasIds() ? '<span class="small muted">load the key to copy the line</span>' : ''}`;
      return `<tr class="ws-row${open ? ' is-open' : ''}" data-c="${d.id}"><td><button type="button" class="ws-tog" aria-expanded="${open}" aria-label="Expand ${d.id}">${open ? '▾' : '▸'}</button></td>
        <td class="ws-cid">${d.id}</td><td class="r"><b>${n(d.contacts)}</b></td><td class="small">${lvl}</td>
        <td>${d.name ? esc(d.name) + copyBtn(d.name, 'Copy UTM name') : '<span class="small muted">–</span>'}</td>
        <td>${candHtml(d)}</td><td class="small">${esc(d.reason)}${d.support ? `<div class="muted">${n(d.support)} ID-backed contacts carry the name</div>` : ''}</td><td>${act}</td></tr>
        ${open ? `<tr class="ws-detail"><td></td><td colspan="7">${decDetail(d)}</td></tr>` : ''}`;
    }).join('') || '<tr><td colspan="8" class="muted">No decision matches.</td></tr>';
    document.getElementById('wsMore').innerHTML = !gs.q && L.length > PAGE ? `<button type="button" class="btn sm" id="wsAll">${gs.all ? 'Show the first ' + PAGE : 'Show all ' + L.length + ' decisions'}</button>` : '';
  }
  function decDetail(d) {
    const cands = d.lv !== '*' && d.cands.length > 3 ? `<div class="ws-cands">${d.cands.map(i => `<div class="ws-cand">${idCell(d.lv, i)} <span class="small muted">${esc(nameOf(d.lv, i))}</span></div>`).join('')}</div>` : '';
    return `${cands}<p class="small">${esc(d.group)}. Sheet rows (${n(d.contacts)}): <span class="ws-rows">${ranges(d.rows.slice(0, 80))}${d.rows.length > 80 ? ' …' : ''}</span>${copyBtn(rowList(d.rows), 'Copy row numbers')}${d.p001 ? ` <span class="muted">· ${n(d.p001)} carry P001 values</span>` : ''}</p>`;
  }
  function drawStand() {
    const fam = (title, L) => `<tr class="ws-fam"><td colspan="4"><b>${title}</b></td></tr>` + L.map(c => `<tr><td class="ws-cid">${c.id}</td><td><span class="ws-cat c-${c.cat}">${CAT[c.cat]}</span></td><td class="small">${esc(c.label)}</td><td class="r">${n(c.contacts)}</td></tr>`).join('');
    const ev = W.evidence.map(e => `<tr><td colspan="2" class="small">${e.meta ? '<b>Meta-ad evidence</b>' : '<span class="muted">not counted</span>'}</td><td class="small">${esc(e.label)}</td><td class="r">${n(e.contacts)}</td></tr>`).join('');
    document.getElementById('wsStand').innerHTML = `<div class="tbl-wrap"><table class="tbl ws-g"><thead><tr><th>Cluster</th><th>Status</th><th>Description</th><th class="r">Contacts</th></tr></thead><tbody>
      ${fam('Campaign · Ad set · Ad IDs', W.clusters)}${fam('fbclid (column S, written 10 Dec)', W.fb_clusters)}${`<tr class="ws-fam"><td colspan="4"><b>Meta-advertising evidence</b></td></tr>` + ev}</tbody></table></div>`;
  }

  /* ------------------------------------------------------------ 2: Meta clusters (Campaign → Ad set → Ad) */
  const ms = { q: '', rep: false, open: new Set() };
  function renderMeta() {
    const el = document.getElementById('wsPanel-meta');
    el.innerHTML = `<div class="ws-tools"><input type="search" id="wsMq" placeholder="Search campaign, ad set or ad: name, ID or alias…" aria-label="Search Meta objects">
        <label class="small"><input type="checkbox" id="wsRep"> Only repeated names</label><span class="small muted" id="wsMcount"></span></div>
      <div class="tbl-wrap"><table class="tbl ws-meta"><thead><tr><th></th><th>Object</th><th>Name</th><th>ID</th><th>Created</th><th class="r">Children</th><th class="r">GHL now</th><th class="r">Written 11 Dec</th></tr></thead><tbody id="wsMbody"></tbody></table></div>
      <p class="small muted ws-note">Meta Object Lookups of 6 Dec 2026: ${n(D.refs.camp.length)} campaigns, ${n(D.refs.adset.length)} ad sets (${n(D.refs.adset.filter(r => !r[1]).length)} known only from the Ads tab, no name), ${n(D.refs.ad.length)} ads. <span class="ws-rep">repeated ×n</span> = the same name on n objects of that level. GHL now = contacts carrying the object in the copy; written 11 Dec = of those, added by the deterministic fill-up.</p>`;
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
