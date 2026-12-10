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
    navigator.clipboard.writeText(b.dataset.copy).then(() => { b.classList.add('ok'); b.textContent = '✓'; setTimeout(() => { b.classList.remove('ok'); b.textContent = '⧉'; }, 1100); });
  });

  /* ------------------------------------------------------------ 1: completeness — original / actual / automatable / manual */
  function renderTop() {
    const C = W.completeness;
    const asof = document.getElementById('asof');
    if (asof) asof.textContent = 'Sheets read ' + W.read.slice(8, 10).replace(/^0/, '') + ' Dec 2026';
    const rows = ['campaign', 'adset', 'ad', 'fbclid'].map(k => {
      const c = C[k];
      return `<tr><th scope="row">${LVL[k]}</th><td class="r">${n(c.orig)}</td><td class="r"><b>${n(c.current)}</b>${c.written ? ` <span class="small ws-w">+${n(c.written)} written</span>` : ''}</td>
        <td class="r ws-p">${c.auto ? '+' + n(c.auto) : '0'}</td><td class="r"><b>${n(c.after)}</b></td>
        <td class="r ws-man">${c.manual ? n(c.manual) : '0'}</td><td class="r muted">${n(c.none)}</td>
        <td class="r">${pc(c.current, c.n)}${c.after !== c.current ? ` <span class="small">→ <b>${pc(c.after, c.n)}</b></span>` : ''}</td></tr>`;
    }).join('');
    top.innerHTML = `
      <div class="ws-head"><div><p class="kicker">Meta → GHL → Pipedrive</p><h1>Attribution Workspace</h1>
        <p class="ws-sub">All ${n(W.n)} GHL contacts. Meta is the reference; GHL is completed first in <code>Copy of GHL_Contacts</code>; Pipedrive follows, joined by e-mail. The raw <code>GHL_Contacts</code> tab is never written.</p></div>
        <div class="ws-key" id="wsKey"></div></div>
      <div class="tbl-wrap"><table class="tbl ws-comp"><thead><tr><th>Parameter</th><th class="r">Originally valid</th><th class="r">Valid in the copy now</th><th class="r">Safely automatable <span class="ws-sim">simulated</span></th><th class="r">After automation</th><th class="r">Manual opportunities</th><th class="r">No evidence</th><th class="r">Coverage now → after</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small muted ws-note"><b>Originally valid</b> = the raw <code>GHL_Contacts</code> tab. <b>Valid in the copy now</b> = read back from <code>Copy of GHL_Contacts</code> (<span class="ws-w">written</span>: P001 test backfill for the IDs, landing-page click IDs for fbclid). <span class="ws-p">Safely automatable</span> = cells the GHL Fill Ups notebook would write, simulated on the live copy; ${W.executed ? 'executed' : '<b>not written yet — Campaign, Ad Set and Ad writebacks wait for review</b>'}. <span class="ws-man">Manual opportunities</span> = contacts whose value depends on a pending decision.</p>`;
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

  /* ------------------------------------------------------------ 3: GHL clusters — one cluster per kind of decision */
  const CAT = { R: 'Ready to automate', M: 'Manual validation', D: 'Completed', N: 'Unrecoverable' };
  const CATS = [['act', 'Actionable'], ['R', 'Ready to automate'], ['M', 'Manual validation'], ['D', 'Completed'], ['N', 'Unrecoverable'], ['all', 'All']];
  const RULE = { 'explicit:url': 'ID in URL', 'explicit:utm': 'ID as UTM value', hierarchy: 'Meta parent', correction: 'correction', name: 'validated name' };
  const gs = { fam: 'ids', cat: 'act', q: '', open: new Set() };
  const catPill = c => `<span class="ws-cat c-${c}">${CAT[c]}</span>`;
  const refName = (lv, i) => `${esc(idText(lv, i))} <span class="muted small">${esc(nameOf(lv, i))}</span>`;
  function status(c) {
    if (gs.fam === 'fb') return c.cat === 'D' ? '<span class="ws-st done">complete</span>' : c.cat === 'M' ? '<span class="ws-st rev">kept · listed for review</span>' : '<span class="ws-st none">nothing to recover</span>';
    if (c.cat === 'R') return `<span class="ws-st sim">simulated · not written</span>`;
    if (c.cat === 'M') return `<span class="ws-st rev">${n(c.decisions_n)} decision${c.decisions_n === 1 ? '' : 's'}</span>`;
    if (c.cat === 'D') return '<span class="ws-st done">complete</span>';
    return '<span class="ws-st none">no evidence</span>';
  }
  function work(c) {
    if (gs.fam === 'fb') return '';
    if (c.cat === 'R') return `${n(c.cells)} cells` + (c.partial ? `<div class="small muted">${n(c.partial)} contacts keep a level with no evidence</div>` : '');
    if (c.cat === 'M') return (c.cells ? `${n(c.cells)} cells automated first` : '') + (c.waiting ? `<div class="small muted">${n(c.waiting)} children wait for the parent</div>` : '');
    return '';
  }
  function matchQ(c, q) {
    if (!q) return true;
    if ((c.id + ' ' + c.label + ' ' + CAT[c.cat]).toLowerCase().includes(q)) return true;
    if ((c.decisions || []).some(d => (d[2] + ' ' + d[1]).toLowerCase().includes(q) || (Array.isArray(d[3]) && d[3].some(i => (idText(d[0], i) + ' ' + nameOf(d[0], i)).toLowerCase().includes(q))))) return true;
    return (c.rows || []).some(([a, b]) => +q >= a && +q <= b);
  }
  function renderGhl() {
    const el = document.getElementById('wsPanel-ghl');
    el.innerHTML = `<div class="ws-tools"><div id="wsFam"></div><div id="wsCat"></div>
        <input type="search" id="wsQ" placeholder="Search cluster, UTM name, Meta name or ID, sheet row…" aria-label="Search clusters">
        <span class="small muted" id="wsCount"></span></div>
      <div id="wsPlan"></div>
      <div class="tbl-wrap"><table class="tbl ws-cl"><thead><tr><th></th><th>Cluster</th><th>Category</th><th>Description</th><th class="r">Contacts</th><th>Work</th><th>Status</th></tr></thead><tbody id="wsBody"></tbody></table></div>
      <div id="wsPrev"></div>`;
    AX.seg($('#wsFam', el), [['ids', `Meta IDs · ${W.clusters.length}`], ['fb', `fbclid · ${W.fb_clusters.length}`]], gs.fam, v => { gs.fam = v; drawGhl(); });
    AX.seg($('#wsCat', el), CATS.map(([k, l]) => [k, l]), gs.cat, v => { gs.cat = v; drawGhl(); });
    $('#wsQ', el).addEventListener('input', e => { gs.q = e.target.value.trim().toLowerCase(); drawGhl(); });
    $('#wsBody', el).addEventListener('click', e => {
      const t = e.target.closest('.ws-tog'); if (!t) return;
      const id = t.closest('tr').dataset.c; gs.open.has(id) ? gs.open.delete(id) : gs.open.add(id); drawGhl();
    });
    drawPlan(); drawPrev(); drawGhl();
  }
  function list() {
    const src = gs.fam === 'fb' ? W.fb_clusters : W.clusters;
    return src.filter(c => (gs.cat === 'all' || (gs.cat === 'act' ? (c.cat === 'R' || c.cat === 'M') : c.cat === gs.cat)) && matchQ(c, gs.q));
  }
  function drawGhl() {
    const L = list(), body = document.getElementById('wsBody');
    document.getElementById('wsCount').textContent = `${L.length} clusters · ${n(L.reduce((s, c) => s + c.contacts, 0))} contacts`;
    document.getElementById('wsPlan').hidden = gs.fam === 'fb';
    document.getElementById('wsPrev').hidden = gs.fam === 'fb';
    body.innerHTML = L.map(c => {
      const open = gs.open.has(c.id);
      return `<tr class="ws-row${open ? ' is-open' : ''}" data-c="${c.id}"><td><button type="button" class="ws-tog" aria-expanded="${open}" aria-label="Expand ${c.id}">${open ? '▾' : '▸'}</button></td>
        <td class="ws-cid">${c.id}</td><td>${catPill(c.cat)}</td><td class="ws-pat">${esc(c.label)}</td><td class="r">${n(c.contacts)}</td>
        <td class="small">${work(c)}</td><td>${status(c)}</td></tr>
        ${open ? `<tr class="ws-detail"><td></td><td colspan="6">${gs.fam === 'fb' ? fbDetail(c) : detail(c)}</td></tr>` : ''}`;
    }).join('') || `<tr><td colspan="7" class="muted">No cluster in this view.${gs.cat !== 'all' ? ' Completed and unrecoverable clusters are under their own filters.' : ''}</td></tr>`;
  }
  function drawPlan() {
    const S = W.steps, bt = W.backtest, P = W.policy;
    const held = s => Object.entries(s.held).map(([k, v]) => `${esc(k)} ${n(v)}`).join(' · ');
    const rows = S.map(s => `<tr><td>${esc(s.step)}</td>${LV.map(lv => `<td class="r">${s.cells[lv] ? n(s.cells[lv]) : '<span class="muted">0</span>'}</td>`).join('')}
      <td class="r"><b>${n(LV.reduce((a, lv) => a + s.cells[lv], 0))}</b></td><td class="r">${n(s.contacts)}</td>
      <td class="small">${held(s) || '<span class="muted">–</span>'}${s.flagged ? `<div class="muted">${n(s.flagged)} cells flagged: the UTM name names another object (ID kept)</div>` : ''}</td></tr>`).join('');
    const tot = LV.map(lv => S.reduce((a, s) => a + s.cells[lv], 0));
    const b = lv => bt[lv].tested ? `${LABEL_[lv]} ${n(bt[lv].tested - bt[lv].wrong)}/${n(bt[lv].tested)} right${bt[lv].trusted ? ' → rule trusted' : ' → name by name only'}` : `${LABEL_[lv]} no test cases → name by name only`;
    document.getElementById('wsPlan').innerHTML = `<details class="ws-plan" open><summary><b>Automation plan</b> <span class="ws-sim">simulated on the live copy · not written</span> <span class="small muted">— GHL Fill Ups.ipynb, Chapters 3–7; each step reads the state the previous one leaves</span></summary>
      <div class="tbl-wrap"><table class="tbl ws-steps"><thead><tr><th>Step</th><th class="r">Campaign (T)</th><th class="r">Ad set (U)</th><th class="r">Ad (V)</th><th class="r">Cells</th><th class="r">Contacts</th><th>Held for review</th></tr></thead>
      <tbody>${rows}<tr class="ws-tot"><td>Total</td>${tot.map(x => `<td class="r"><b>${n(x)}</b></td>`).join('')}<td class="r"><b>${n(tot.reduce((a, x) => a + x, 0))}</b></td><td></td><td></td></tr></tbody></table></div>
      <p class="small muted ws-note">Only blank or invalid cells are planned (never a valid ID; column S fbclid untouched). Names: a UTM name fills an ID when ≥ ${P.min_name_support} other contacts show it next to the same ID-backed object and never next to another; for ads, a name unique inside its ad set is trusted because the back-test passed. Back-test (hide known IDs, predict from the name): ${LV.map(b).join(' · ')}.</p></details>`;
  }
  const LABEL_ = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad' };
  function drawPrev() {
    const P = W.previous, T = P.totals;
    const rows = P.mapping.map(m => `<tr><td class="ws-cid">${m.id}</td><td class="small">${esc(m.label)}</td><td class="r">${n(m.contacts)}</td><td class="r">${m.to_fill ? n(m.to_fill) : ''}</td>
      <td class="r ws-p">${m.same ? n(m.same) : ''}</td><td class="r ws-man">${m.manual ? n(m.manual) : ''}${m.part ? ` <span class="small">+${m.part} partly</span>` : ''}</td><td class="r">${m.diff ? `<span class="ws-warn">${m.diff}</span>` : ''}</td>
      <td class="r">${m.groups || ''}</td><td class="small">${esc(m.verdict)}</td><td class="small">${m.new.map(([k, v]) => `${k} ${n(v)}`).join(' · ')}</td></tr>`).join('');
    document.getElementById('wsPrev').innerHTML = `<details class="ws-plan"><summary><b>Previous queue</b> <span class="small muted">— ${P.clusters} clusters / ${P.groups} manual filter groups (10 Dec) → this queue: ${n(P.groups_eliminated)} groups eliminated, ${n(P.groups_partly)} partly, ${n(P.groups_left)} left as decisions</span></summary>
      <p class="small">Of ${n(T.to_fill)} contacts the previous queue would fill, <b>${n(T.same)}</b> are filled by automation with the same values, ${n(T.part)} partly, ${n(T.manual)} need a decision, ${n(T.diff)} get a different value (an ID in the URL outranks a stale UTM name); ${n(T.extra)} more contacts are newly filled.</p>
      <div class="tbl-wrap"><table class="tbl ws-prev"><thead><tr><th>Cluster</th><th>Previous pattern</th><th class="r">Contacts</th><th class="r">To fill</th><th class="r">Automated · same</th><th class="r">Decision</th><th class="r">Different</th><th class="r">Filter groups</th><th>Verdict</th><th>Now in</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }
  function samplesHtml(c) {
    const cur = (v, k) => Array.isArray(v) ? esc(idText(v[0], v[1])) : v === '' ? '<span class="muted">blank</span>' : `<span class="ws-warn">${esc(v)}</span>`;
    const ev = s => esc(s).replace(/‹(\w+):(\d+)›/g, (m, lv, i) => esc(idText(lv, +i))).replace(/‹ID›/g, 'ID');
    return `<table class="tbl ws-sm"><thead><tr><th>Row</th><th>Created</th><th>utm_campaign (O)</th><th>utm_term (Q)</th><th>utm_content (P)</th><th>URL parameters</th><th>Now T · U · V</th><th>${c.cat === 'M' ? 'Planned · pending' : 'Planned (simulated)'}</th></tr></thead><tbody>
      ${c.samples.map(s => `<tr><td>${s[0]}${copyBtn(String(s[0]), 'Copy row number')}</td><td>${esc(s[1])}</td><td>${esc(tval(s[2]))}</td><td>${esc(tval(s[3]))}</td><td>${esc(tval(s[4]))}</td><td class="small">${esc(s[5])}</td>
        <td class="small">${s[6].map(cur).join(' · ')}</td>
        <td class="small">${s[7].map(f => `<div><b>${COLOF[f[0]]}</b> ${esc(idText(f[0], f[1]))} <span class="muted">${esc(RULE[f[2]] || f[2])} · ${ev(f[3])}</span>${f[4] ? ' <span class="ws-warn" title="' + esc(f[4]) + '">name differs</span>' : ''}</div>`).join('')}
          ${s[8].map(r => `<div class="ws-man">${LABEL_[r[0]]}: ${esc(r[1])}</div>`).join('')}</td></tr>`).join('')}</tbody></table>`;
  }
  function decisionsHtml(c) {
    const rows = c.decisions.map(d => {
      const [lv, why, name, cand, k, sup] = d;
      const prop = Array.isArray(cand) ? cand.map(i => `<div>${idCell(lv, i)} <span class="small muted">${esc(nameOf(lv, i))}</span></div>`).join('') : cand ? `<span class="muted small">${n(cand)} different objects (per contact)</span>` : '<span class="muted small">–</span>';
      return `<tr><td>${LABEL_[lv]}</td><td>${name ? esc(name) + copyBtn(name, 'Copy UTM name') : '<span class="muted small">per contact</span>'}</td><td class="small">${esc(why)}</td><td>${prop}</td><td class="r">${n(k)}</td><td class="r">${sup ? n(sup) : '<span class="muted">0</span>'}</td></tr>`;
    }).join('');
    return `<table class="tbl ws-g"><thead><tr><th>Level</th><th>UTM name</th><th>Why it needs you</th><th>Meta object (proposed / candidates)</th><th class="r">Contacts</th><th class="r">ID-backed contacts with the name</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="small muted">Approve in the notebook, Chapter 7: <code>DECISIONS = {("${c.decisions[0][0]}", "&lt;UTM name&gt;"): "&lt;Meta ID&gt;"}</code> — one line per name; every contact carrying that name is filled, and its ad set / ad are re-evaluated inside the approved parent.</p>`;
  }
  function detail(c) {
    let body = '';
    if (c.cat === 'R') {
      const st = {}; (c.steps || []).forEach(([s, lv, k]) => { (st[s] = st[s] || {})[lv] = k; });
      body = `<table class="tbl ws-g"><thead><tr><th>Step</th>${LV.map(lv => `<th class="r">${LABEL_[lv]}</th>`).join('')}</tr></thead><tbody>${Object.entries(st).map(([s, o]) => `<tr><td>${esc(s)}</td>${LV.map(lv => `<td class="r">${o[lv] ? n(o[lv]) : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>
        ${c.flagged ? `<p class="small">${n(c.flagged)} cells flagged: the contact's UTM name names another Meta object; the ID is kept (names travel with duplicated ads). Listed in the private audit workbook.</p>` : ''}
        <p class="small muted">No filters, no manual steps: the notebook writes these cells per row after checking the Contact Id and the current value; a rerun writes nothing.</p>`;
    } else if (c.cat === 'M') {
      body = decisionsHtml(c);
    } else if (c.cat === 'D') {
      body = `<p class="small muted">Nothing to do: the copy already holds every value the GHL evidence supports.${c.p001 ? ` ${n(c.p001)} contacts carry P001 values (kept).` : ''}</p>`;
    } else {
      body = '<p class="small muted">No Meta ID and no usable UTM name in the contact\'s own fields. These contacts can only be completed later from Pipedrive (by e-mail join).</p>';
    }
    return `<div class="ws-dh"><span><b>${c.id}</b> · ${CAT[c.cat]} · ${n(c.contacts)} contacts${c.p001 ? ` · ${n(c.p001)} P001` : ''}</span></div>${body}
      <details class="ws-recs"><summary class="small">Representative records</summary>${samplesHtml(c)}</details>
      ${c.rows ? `<p class="small">Sheet rows: <span class="ws-rows">${ranges(c.rows.slice(0, 60))}${c.rows.length > 60 ? ' …' : ''}</span>${copyBtn(rowList(c.rows), 'Copy row numbers')}</p>` : ''}`;
  }
  function fbDetail(c) {
    return `<div class="ws-dh"><span><b>${c.id}</b> · ${n(c.contacts)} contacts · ${esc(c.note)}</span></div>
      <p class="small muted">Each click ID comes from that contact's own landing-page URL; click IDs are never copied between contacts. Per-contact provenance is in the private audit file.</p>`;
  }

  /* ------------------------------------------------------------ 2: Meta clusters (Campaign → Ad set → Ad) */
  const ms = { q: '', rep: false, open: new Set() };
  function renderMeta() {
    const el = document.getElementById('wsPanel-meta');
    el.innerHTML = `<div class="ws-tools"><input type="search" id="wsMq" placeholder="Search campaign, ad set or ad: name, ID or alias…" aria-label="Search Meta objects">
        <label class="small"><input type="checkbox" id="wsRep"> Only repeated names</label><span class="small muted" id="wsMcount"></span></div>
      <div class="tbl-wrap"><table class="tbl ws-meta"><thead><tr><th></th><th>Object</th><th>Name</th><th>ID</th><th>Created</th><th class="r">Children</th><th class="r">GHL now</th><th class="r">Automatable</th></tr></thead><tbody id="wsMbody"></tbody></table></div>
      <p class="small muted ws-note">Meta Object Lookups of 6 Dec 2026: ${n(D.refs.camp.length)} campaigns, ${n(D.refs.adset.length)} ad sets (${n(D.refs.adset.filter(r => !r[1]).length)} known only from the Ads tab, no name), ${n(D.refs.ad.length)} ads. <span class="ws-rep">repeated ×n</span> = the same name on n objects of that level. GHL now / automatable = contacts carrying the object in the copy / that the simulated GHL Fill Ups would add.</p>`;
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
