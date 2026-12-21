/* Attribution Workspace: Meta is the reference, GHL is cleaned first, Pipedrive comes after (joined by e-mail).
   Data: data/workspace-data.js (build_workspace.py → ghl_fillups.py, reassess_decisions.py, pipedrive_join.py) and the Meta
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

  if (AX.WSV) AX.WSV.init({ idCell, idText, nameOf, hasIds, copyBtn });

  /* ------------------------------------------------------------ header: where the work stands (all tabs) */
  const fmtDay = s => (s || '').slice(8, 10).replace(/^0/, '') + ' Dec';
  const bars = (parts, total) => `<span class="ws-sbar" aria-hidden="true">${parts.map(([v, c]) => v > 0 ? `<i class="${c}" style="width:${(100 * v / total).toFixed(2)}%"></i>` : '').join('')}</span>`;
  const F = window.ADS_WSF;
  function renderTop() {
    const E = W.executed, RS = W.reassess.summary, P = W.pd.summary, nDec = W.reassess.decisions.length;
    const asof = document.getElementById('asof');
    if (asof) asof.textContent = 'Sheet read ' + fmtDay(W.read) + ' 2026 · reassessed ' + fmtDay(W.reassess.date) + (F ? ' · filled-up tabs built ' + F.built.slice(0, 10) : '');
    const steps = F ? [
      ['done', '10 Dec', 'fbclid extracted', `${n(W.completeness.fbclid.prior)} contacts`],
      ['done', '11 Dec', 'Deterministic IDs written', `${n(E.cells)} cells · ${n(E.contacts)} contacts, read back`],
      ['done', '12 Dec', 'Validated recoveries filled up (no P001 values)', `${n(F.tabs.ghl.cells)} cells · ${n(F.tabs.ghl.contacts)} contacts in GHL_Contacts (filled up)`],
      ['done', '12 Dec', 'Pipedrive filled up', `${n(F.tabs.pd.deals)} deals (complete or GHL as far as it goes) in Pipedrive_Deals (filled up)`],
      ['now', 'next', 'Your decisions · Pipedrive investigation', `${F.decisions.n} decisions · ${n(F.decisions.contacts)} contacts`]] : [
      ['done', '10 Dec', 'fbclid extracted', `${n(W.completeness.fbclid.prior)} contacts`],
      ['done', '11 Dec', 'Deterministic IDs written', `${n(E.cells)} cells · ${n(E.contacts)} contacts, read back`],
      ['done', '12 Dec', 'Decisions reassessed with Meta', `${RS.decisions_before} → ${nDec} decisions`],
      ['now', 'next', 'Your approvals', `${n(RS.fill_contacts)} deterministic contacts · ${nDec} decisions`],
      ['todo', 'after GHL', 'Pipedrive handover', `${n(P.matched)} of ${n(P.deals)} deals join by e-mail · Carson approves`]];
    top.innerHTML = `<div class="ws-head"><div><p class="kicker">Meta → GHL → Pipedrive</p><h1>Attribution Workspace</h1>
        <p class="ws-sub">${F ? `GHL is cleaned first, with Meta as the reference; Pipedrive then receives GHL's values through an e-mail join. The recovered values are in new <code>(filled up)</code> tabs inside the three Google Sheets (GHL, Meta Objects, Pipedrive): green cells, with provenance columns. Every original tab is unchanged, and two Colab notebooks reproduce the tabs from the original tabs, with writing off by default. No production system was updated.` : `GHL is cleaned first, with Meta as the reference; Pipedrive then receives GHL's cleaned values through an e-mail join. Only <code>Copy of GHL_Contacts</code> has been written, every cell read back. The raw <code>GHL_Contacts</code> tab, Meta and Pipedrive are untouched.`}</p></div>
        <div class="ws-key" id="wsKey"></div></div>
      <ol class="ws-flow" aria-label="Workflow progress">${steps.map(([st, d, t, x], i) => `<li class="is-${st}"><span class="ws-fn">${st === 'done' ? '✓' : i + 1}</span><div><b>${t}</b><span class="small muted">${d} · ${x}</span></div></li>`).join('')}</ol>`;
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
  const TABS = [['meta', 'Meta'], ['ghl', 'GHL'], ['pipedrive', 'Pipedrive']];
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


  /* ------------------------------------------------------------ headline statistics + the unmatched-deals table (filled-up overlay) */
  const kpiHtml = (items, cls) => `<div class="kpis ${cls || ''}">${items.map(k => `<div class="kpi${k.go ? ' kpi-go' : ''}" style="--k:${k.c || 'var(--accent)'}"${k.go ? ` data-go="${k.go}" tabindex="0" role="button" title="Open the table"` : ''}><div class="kl">${k.l}</div><div class="kv">${k.v}</div><div class="kp">${k.p || ''}</div>${k.d ? `<div class="kd">${k.d}</div>` : ''}</div>`).join('')}</div>`;
  function ghlKpis() {
    const C = F.coverage, L = { fbclid: 'fbclid', campaign: 'Campaign ID', adset: 'Ad Set ID', ad: 'Ad ID' }, T = F.tabs.ghl;
    const rows = ['fbclid', 'campaign', 'adset', 'ad'].map(k => { const c = C[k];
      return `<tr><th scope="row">${L[k]}</th><td class="r muted">${n(c.original_all)}</td><td class="r"><b>${n(c.filled_all)}</b></td><td class="r"><span class="ws-w"><b>+${n(c.filled_all - c.original_all)}</b></span></td>
        <td class="ws-pcell">${bars([[c.original_all, 'o'], [c.filled_all - c.original_all, 'w']], c.all)}</td>
        <td class="r small">${pc(c.original_all, c.all)} → <b>${pc(c.filled_all, c.all)}</b></td><td class="r small">${pc(c.original_meta, c.meta)} → <b>${pc(c.filled_meta, c.meta)}</b></td>
        <td class="r">${k === 'fbclid' ? '<span class="muted">–</span>' : `<span class="ws-man">${n(c.pending)}</span>`}</td></tr>`; }).join('');
    return `<section class="ws-sec ws-kpis"><div class="ws-sech"><h2>GHL in numbers</h2><span class="small muted">from the original sheet to <code>GHL_Contacts (filled up)</code></span></div>
      ${kpiHtml([
        { l: 'Contacts in GHL', v: n(C.campaign.all), p: `${n(C.campaign.meta)} have Meta-advertising evidence (${pc(C.campaign.meta, C.campaign.all)})` },
        { l: 'Contacts with a recovered value', v: n(T.contacts), c: 'var(--l-done)', p: `${n(T.cells)} cells written, in green` },
        { l: 'Validated recoveries', v: n(F.validated.contacts), c: 'var(--l-valid)', p: `${n(F.validated.cells)} cells · plus ${n(F.either.filled)} Ad IDs from ad names` },
        { l: 'Decisions still open', v: n(F.decisions.n), c: 'var(--l-decide)', p: `${n(F.decisions.contacts)} contacts wait on you (N01–N${F.decisions.n})` }], 'k4')}
      <div class="tbl-wrap"><table class="tbl ws-before-after"><thead><tr><th>Parameter</th><th class="r">Initially</th><th class="r">After fill up</th><th class="r">Recovered</th><th>Initially <span class="ws-lg o"></span> · recovered <span class="ws-lg w"></span></th><th class="r">All ${n(C.campaign.all)} contacts</th><th class="r">${n(C.campaign.meta)} with Meta evidence</th><th class="r">Still in a decision</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small muted">Initially = the original <code>GHL_Contacts</code> tab; after = <code>GHL_Contacts (filled up)</code>. Contacts without Meta evidence (organic or other channels) are not missing attribution, so the Meta-evidence column is the fair coverage.</p></section>`;
  }
  function ghlPushHtml() {
    const C = F.regroup && F.regroup.candidates, L = F.launchos; if (!C && !L) return '';
    const R = F.regroup, PU = {}; ((C && C.pushed) || []).forEach(u => { PU[u.group] = u; });
    const a12 = R.approved, ct = (C && C.contacts) || {};
    const prow = (g, day, deals, contacts, note) => `<tr><th scope="row">${g}</th><td>${day}</td><td class="r"><b>${n(deals)}</b></td><td class="r">${n(contacts)}</td><td class="small muted">${note}</td></tr>`;
    const push = C ? `<div class="ws-sech"><h2>What the Pipedrive pushes mean for GHL</h2><span class="small muted">GHL is the source of the four IDs; Pipedrive received them through the push notebook · live Sheets checked ${dayOf(C.date)} Dec</span></div>
      <p class="small">The values in <code>GHL_Contacts (filled up)</code> <code>S:V</code> are unchanged since the 18 Dec export (all ${n(F.coverage.campaign.all)} contacts re-read). Every pushed deal carries exactly the four values of its GHL contact; if a contact is edited by hand afterwards, GHL and Pipedrive part ways (the three A1 contacts in the Pipedrive tab). Pushed groups and the GHL contacts behind them:</p>
      <div class="tbl-wrap"><table class="tbl small"><thead><tr><th>Group</th><th>Pushed</th><th class="r">Deals in Pipedrive</th><th class="r">Contacts of the group's deals</th><th>Note</th></tr></thead><tbody>
        ${prow('A1 + A2', '12 Dec', a12.deals, (ct.A1 || 0) + (ct.A2 || 0), 'Launch OS, all four IDs; 3 A1 contacts edited by hand since')}
        ${PU.A3 ? prow('A3', dayOf(PU.A3.date) + ' Dec', PU.A3.steps.reduce((a, [, k]) => a + k, 0), ct.A3 || 0, 'Launch OS copy campaign') : ''}
        ${PU.A4 ? prow('A4', dayOf(PU.A4.date) + ' Dec', PU.A4.steps.reduce((a, [, k]) => a + k, 0) + (PU.A4.earlier || 0), ct.A4 || 0, `other campaigns; the contact column also counts the ${n(PU.A4.awaiting)} A4 deals added 18 Dec, which are not pushed`) : ''}
      </tbody></table></div>` : '';
    const lo = L ? `<div class="ws-sech"><h2>For the LaunchOS team</h2><span class="small muted">tab <code>For LaunchOS Team</code> in the GHL workbook · column AH · read ${dayOf(L.date)} Dec</span></div>
      ${kpiHtml([
        { l: 'Priority 1 · only LaunchOS can supply', v: n(L.tiers['1']), c: 'var(--l-decide)', p: 'Meta or blank source, a name that is not in the Meta export, and no evidence in our own data' },
        { l: 'Priority 0.5 · listed, not LaunchOS work', v: n(L.tiers['0.5']), c: 'var(--l-valid)', p: 'on the not-in-Meta list; 1,723 can be mapped from our own data, 254 come from a non-Meta source' },
        { l: 'Priority 0 · not on the list', v: n(L.tiers['0']), c: 'var(--l-none)', p: `${n(L.n)} contacts in the tab; ${L.fills ? n(L.fills) + ' fill cells returned' : 'LaunchOS has not returned any fill yet'}` }], 'k3')}
      <p class="small muted">Filter <b>= 1</b> for the LaunchOS work, <b>&gt; 0</b> for all ${n(L.tiers['1'] + L.tiers['0.5'])} listed contacts. The six <code>LaunchOS:</code> columns (<code>AI:AN</code>) are where their campaign, ad set and ad ID and name come back; they are read as a separate source and never overwrite <code>T:V</code>.</p>` : '';
    return `<section class="ws-sec ws-kpis" id="wsGhlSince">${push}${lo}</section>`;
  }
  function pdKpis() {
    const P = F.pd, U = F.unmatched, D = P.deals, Fl = F.tabs.pd.deals, cov = P.coverage;
    const mk = {}; P.clusters.forEach(c => { mk[c.cat] = (mk[c.cat] || 0) + c.deals; });
    const noData = D - U.n - Fl, u23 = noData - (mk.P || 0) - (mk.I || 0);
    const rows = [['fbclid', 'fbclid'], ['campaign', 'Campaign ID'], ['adset', 'Ad Set ID'], ['ad', 'Ad ID']].map(([k, l]) => { const c = cov[k];
      return `<tr><th scope="row">${l}</th><td class="r muted">${n(c.before)}</td><td class="r"><b>${n(c.after)}</b></td><td class="r"><span class="ws-w"><b>+${n(c.after - c.before)}</b></span></td>
        <td class="ws-pcell">${bars([[c.before, 'o'], [c.after - c.before, 'w']], D)}</td><td class="r small">${pc(c.before, D)} → <b>${pc(c.after, D)}</b></td><td class="r">${n(D - c.after)}</td></tr>`; }).join('');
    return `<section class="ws-sec ws-kpis"><div class="ws-sech"><h2>Pipedrive in numbers</h2><span class="small muted">${n(D)} deals of interest (paid Meta source) out of ${n(U.total_deals)} deals in <code>Pipedrive_Deals</code></span></div>
      ${kpiHtml([
        { l: 'Deals of interest', v: n(D), p: `${n(P.clusters.reduce((a, c) => a + c.won, 0))} won` },
        { l: 'E-mail found in GHL', v: n(P.matched), c: 'var(--l-valid)', p: `${pc(P.matched, D)} of the deals` },
        { l: 'No GHL contact with the e-mail', v: n(U.n), c: 'var(--l-unres)', go: 'wsUnm', p: `${pc(U.n, D)} · ${n(U.won)} of them won`, d: 'open the table with the e-mails ↓' },
        { l: 'E-mail found, no usable data', v: n(noData), c: 'var(--l-decide)', p: `${pc(noData, D)} · ${n(mk.P || 0)} wait on a GHL decision` },
        { l: 'Filled up', v: n(Fl), c: 'var(--l-done)', p: `${pc(Fl, D)} of the deals · ${n(F.tabs.pd.cells)} cells` }])}
      <div class="ws-two"><div class="tbl-wrap"><table class="tbl ws-before-after"><thead><tr><th>Parameter</th><th class="r">Initially</th><th class="r">After fill up</th><th class="r">Recovered</th><th>Initially <span class="ws-lg o"></span> · recovered <span class="ws-lg w"></span></th><th class="r">Coverage of ${n(D)} deals</th><th class="r">Still blank</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="tbl-wrap"><table class="tbl ws-before-after"><thead><tr><th>Why the other deals have no Campaign ID</th><th class="r">Deals</th><th class="r">Share</th></tr></thead><tbody>
        <tr><td><a href="#wsUnm" data-go="wsUnm">No GHL contact with the deal's e-mail</a></td><td class="r"><b>${n(U.n)}</b></td><td class="r small">${pc(U.n, D)}</td></tr>
        <tr><td>GHL contact found, but no Meta ID or created after the deal</td><td class="r"><b>${n(u23)}</b></td><td class="r small">${pc(u23, D)}</td></tr>
        <tr><td>Waits on one of your GHL decisions</td><td class="r"><b>${n(mk.P || 0)}</b></td><td class="r small">${pc(mk.P || 0, D)}</td></tr>
        <tr><td>GHL contacts disagree (to investigate)</td><td class="r"><b>${n(mk.I || 0)}</b></td><td class="r small">${pc(mk.I || 0, D)}</td></tr>
        <tr><td class="muted">Filled up (Campaign ID)</td><td class="r muted">${n(cov.campaign.after)}</td><td class="r small muted">${pc(cov.campaign.after, D)}</td></tr></tbody></table></div></div>
      <p class="small muted">Initially, the Click / Campaign / Ad Set / Ad ID columns of <code>Pipedrive_Deals</code> are blank in every deal; fbclid and the IDs come only from the GHL contacts that share the deal's e-mail.</p></section>`;
  }
  /* ------------------------------------------------------------ regrouping of 12 Dec (attribution_v3): one classification, separate dimensions */
  function regroupHtml(kind) {
    const R = F.regroup; if (!R) return '';
    const A = R.approved, tone = c => /hold/.test(c) ? 'var(--l-decide)' : ({ A: 'var(--l-done)', B: 'var(--l-valid)', C: 'var(--l-decide)', D: 'var(--l-none)' })[c[0]];
    const meth = `<table class="tbl small"><thead><tr><th>Method</th><th>Evidence family (the weakest value of a record decides)</th><th>Confidence</th></tr></thead><tbody>${R.methods.map(([m, l, c]) => `<tr><th scope="row">${m}</th><td>${l}</td><td>${c}</td></tr>`).join('')}</tbody></table>`;
    const how = (col, pcol) => `<details class="wv-j"><summary><b>Reproduce it in the Google Sheet</b> <span class="small muted">— the regrouping is written in the filled-up tab, from column <code>${col}</code></span></summary><div class="wv-jb small">
      <p>Each record carries its group, completeness, confidence, method and campaign class in plain columns, so every count on this page is one formula away. Examples in a spare cell of the filled-up tab:</p>
      <ul><li><code>=COUNTIF(${col}:${col},"${pcol ? 'A1' : 'K1'}*")</code> — ${pcol ? 'deals of group A1' : 'contacts of group K1'}</li>${pcol ? `<li><code>=COUNTIF(${pcol}:${pcol},"approved")</code> — deals in the approved push scope (A1 + A2)</li><li><code>=FILTER(A:A,LEFT(${col}:${col},2)="A2")</code> — the approved deals resting on validated UTM names</li>` : `<li><code>=COUNTIFS(${col}:${col},"K1*",AG:AG,"Launch OS")</code> — complete Launch OS contacts</li>`}</ul>
      <p>The three notebooks compute these columns with the same code (<code>attribution_v3.py</code>), from the original tabs.</p></div></details>`;
    if (kind === 'ghl') {
      const rows = R.contacts.map(g => `<tr><th scope="row">${g.code}</th><td><b>${g.name}</b><div class="small muted">${g.def}</div></td><td class="r">${n(g['Launch OS'])}</td><td class="r">${n(g.Other)}</td><td class="r">${n(g.none)}</td><td class="r"><b>${n(g['Launch OS'] + g.Other + g.none)}</b></td></tr>`).join('');
      return `<section class="ws-sec ws-kpis"><div class="ws-sech"><h2>Regrouped contacts (12 Dec)</h2><span class="small muted">one group per contact, built from the evidence behind each value; the earlier lanes and decisions below are the history that led here</span></div>
        <div class="ws-two"><div class="tbl-wrap"><table class="tbl ws-before-after"><thead><tr><th>Group</th><th>Definition</th><th class="r">Launch OS</th><th class="r">Other campaign</th><th class="r">No campaign</th><th class="r">Contacts</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="tbl-wrap">${meth}<p class="small muted">Contacts with any value, by weakest method: ${R.contact_methods.map(([m, k]) => `${m} ${n(k)}`).join(' · ')}. Every value comes from the contact's own IDs, its UTM names and the Meta lookups; no P001 value is used.</p></div></div>${how('AC')}</section>`;
    }
    /* 16 Dec re-check (candidates): current deals per group next to the 12 Dec ones; A3–A5 and the A1 holds extend the table */
    const C = R.candidates, nowK = {}, nowW = {}, PU = {};
    if (C) (C.pushed || []).forEach(u => { PU[u.group] = u; });
    if (C) {
      const nh = C.hold.length; nowK.A1 = R.groups[0].deals - nh; nowW.A1 = R.groups[0].won; nowK.A2 = C.approved_clean - nowK.A1; nowW.A2 = R.groups[1].won; nowK.B1 = 0; nowW.B1 = 0;
      C.left.forEach(([c, k, w]) => { nowK[c] = k; nowW[c] = w; });
    }
    const rowsAll = C ? [R.groups[0], { code: 'A1 hold', name: 'A1, GHL edited after the push', def: 'pushed 12 Dec with the correct values; their GHL contact was changed by hand afterwards (restore the GHL cells)', push: 'pushed · GHL to fix', deals: 0, now: C.hold.length, wnow: 0, prev: 'A1' }, R.groups[1],
      ...C.groups.map(g => ({ code: g.code, name: g.name, def: g.def, push: PU[g.code] ? `pushed ${PU[g.code].date.slice(8).replace(/^0/, '')} Dec` : 'candidate · awaiting OK', deals: 0, now: g.deals, wnow: g.won, prev: g.from })),
      ...R.groups.slice(2)].map(g => g.now === undefined ? { ...g, now: nowK[g.code], wnow: nowW[g.code] } : g) : R.groups;
    const grows = rowsAll.map(g => `<tr><th scope="row"><span class="ws-lg" style="background:${tone(g.code)}"></span> ${g.code}</th><td><b>${esc(g.name)}</b><div class="small muted">${esc(g.def)}</div></td><td>${g.push}${C && g.code === 'B1' ? ' → A3 / A4' : ''}</td>${C ? `<td class="r muted">${g.deals ? n(g.deals) : '–'}</td><td class="r"><b>${n(g.now)}</b></td><td class="r">${n(g.wnow)}</td>` : `<td class="r"><b>${n(g.deals)}</b></td><td class="r">${n(g.won)}</td>`}<td class="small muted">${g.prev}</td></tr>`).join('');
    const total = R.groups.reduce((a, g) => a + g.deals, 0);
    const later = C ? C.left.filter(([c]) => c[0] === 'B').reduce((a, [, k]) => a + k, 0) : R.groups.filter(g => g.code[0] === 'B').reduce((a, g) => a + g.deals, 0);
    const candN = C ? C.groups.reduce((a, g) => a + g.deals, 0) : 0;
    const pushedN = C ? Object.values(PU).reduce((a, u) => a + (u.earlier || 0) + u.steps.reduce((b, [, k]) => b + k, 0), 0) : 0;
    const awN = C ? Object.values(PU).reduce((a, u) => a + (u.awaiting || 0), 0) : 0, heldN = C ? Object.values(PU).reduce((a, u) => a + (u.blocked || 0), 0) : 0;
    const camp = R.by_camp.map(r => `<tr><td>${esc(r.name)}</td><td class="r">${n(r.A1)}</td><td class="r">${n(r.A2)}</td><td class="r"><b>${n(r.deals)}</b></td></tr>`).join('');
    const meths = R.by_method.map(r => `<tr><td>${r.m} ${r.label} <span class="muted">(${r.conf})</span></td><td class="r">${n(r.A1)}</td><td class="r">${n(r.A2)}</td></tr>`).join('');
    const cnt = g => C ? g.now : g.deals;
    const bar = rowsAll.filter(g => cnt(g)).map(g => `<span style="flex:${cnt(g)};background:${tone(g.code)}" title="${g.code} ${esc(g.name)}: ${n(cnt(g))}">${cnt(g) > total / 25 ? g.code : ''}</span>`).join('');
    return `<section class="ws-sec ws-kpis"><div class="ws-sech"><h2>Regrouped deals and the push (12 Dec${C ? `, re-checked ${C.date.slice(8).replace(/^0/, '')} Dec` : ''})</h2><span class="small muted">Carson: “push the Launch OS campaigns where ALL four IDs are present” · ${C ? 'A1 + A2 pushed to Pipedrive on 12 Dec (902 deals, every value read back) · counts are today’s Sheets, incl. the manual fills' : 'nothing pushed under this approval yet'}</span></div>
      ${C ? `<p class="small"><b>Already in Pipedrive:</b> all ${n(A.deals)} A1 + A2 deals (pushed 12 Dec: a 5-deal test, then 200 and 697; ${n(4 * A.deals)} values, all verified), plus ${n(R.pushed.deals)} deals from the 11 Dec test (now in A4)${Object.values(PU).map(u => { const k = u.steps.reduce((a, [, kk]) => a + kk, 0); const gd = (C.groups.find(g => g.code === u.group) || {}).deals || k; return `, and ${u.blocked || u.earlier || u.awaiting ? `${n(k)} of the ${n(gd)} ${u.group} deals (the other ${n(gd - k)}: ${u.earlier ? `${n(u.earlier)} already pushed on 11 Dec` : ''}${u.earlier && u.blocked ? ', ' : ''}${u.blocked ? `${n(u.blocked)} held back by the notebook’s live check` : ''}${u.awaiting ? `${u.earlier || u.blocked ? ', ' : ''}${n(u.awaiting)} added on 18 Dec by manual name validation, not pushed yet` : ''})` : `all ${n(k)} ${u.group} deals`} (pushed ${u.date.slice(8).replace(/^0/, '')} Dec: ${u.steps.map(([t, k]) => `${t === 'test' ? 'a 5-deal test' : 'then ' + n(k)}`).join(', ')}; ${n(u.steps.reduce((a, [, , v]) => a + v, 0))} values, all read back)`; }).join('')}. The remaining deals (A5${awN ? ' and the A4 additions' : ''}) are pushed the same way with the notebook <i>Pipedrive API Pushes (A3, A4, A5)</i>, each after its own 5-deal test.</p>` : ''}${!C && R.pushed ? `<p class="small"><b>Already in Pipedrive:</b> ${n(R.pushed.deals)} deals (${n(R.pushed.values)} values) from the 11 Dec test push, all group ${Object.keys(R.pushed.groups).join(', ')}${C ? ' (now candidate group A4)' : ''}: correct values, but outside this approval (not Launch OS). The push notebook keeps them as done and needs a new test inside the approved scope.</p>` : ''}
      ${kpiHtml([
        C ? { l: 'Pushed 12 Dec (A1 + A2)', v: n(A.deals), c: 'var(--l-done)', p: `${n(4 * A.deals)} values verified · ${n(C.approved_clean)} still match GHL, ${n(C.hold.length)} GHL edited since` }
          : { l: 'Meet the approval', v: n(A.deals), c: 'var(--l-done)', p: `Launch OS + Campaign, Ad Set, Ad and Click ID · ${n(4 * A.deals)} field values` },
        { l: 'A1 · High', v: n(C ? nowK.A1 : A.a1), c: 'var(--l-done)', p: 'direct IDs and Meta hierarchy only' },
        { l: 'A2 · Medium', v: n(C ? nowK.A2 : A.a2), c: 'var(--l-done)', p: 'at least one value from validated UTM names' },
        C ? { l: 'New candidates (A3–A5)', v: n(candN), c: 'var(--l-done)', p: `all four IDs validated · ${n(pushedN)} in Pipedrive (A3, A4), ${n(candN - pushedN)} not pushed yet (A5${awN ? `, ${n(awN)} A4 added 18 Dec` : ''}${heldN ? `, ${n(heldN)} held back` : ''})`, go: 'wsCand', d: 'Details below ↓' } : null,
        { l: 'Kept for a later approval (B)', v: n(later), c: 'var(--l-valid)', p: C ? 'B2 + B3: partial attribution' : 'other campaigns or partial attribution' }].filter(Boolean), C ? 'k5' : 'k4')}
      <div class="ws-v3bar" role="img" aria-label="The ${n(total)} deals by group">${bar}</div>
      <div class="tbl-wrap"><table class="tbl ws-before-after${C ? ' ws-apc' : ''}"><thead><tr><th>Group</th><th>Definition</th><th>Push status</th>${C ? '<th class="r">12 Dec</th><th class="r">Deals today</th><th class="r">Won</th>' : '<th class="r">Deals</th><th class="r">Won</th>'}<th>Previous grouping</th></tr></thead><tbody>${grows}<tr><th></th><td><b>All deals of interest</b></td><td></td>${C ? `<td class="r muted">${n(total)}</td>` : ''}<td class="r"><b>${n(total)}</b></td><td></td><td></td></tr></tbody></table></div>
      <div class="ws-two"><div class="tbl-wrap"><table class="tbl small"><thead><tr><th>Launch OS campaign</th><th class="r">A1</th><th class="r">A2</th><th class="r">Deals</th></tr></thead><tbody>${camp}</tbody></table>${C ? `<p class="small muted">12 Dec counts; the ${n(C.hold.length)} A1 deals whose GHL was edited are all on Call Funnel: VIDEOS - Direct Response - Launch OS.</p>` : ''}</div>
      <div class="tbl-wrap"><table class="tbl small"><thead><tr><th>Weakest method</th><th class="r">A1</th><th class="r">A2</th></tr></thead><tbody>${meths}</tbody></table>${meth}</div></div>
      <details class="wv-j"><summary><b>All four fields, other campaigns (B1 on 12 Dec)</b> <span class="small muted">— ${C ? 're-checked 16 Dec: all now candidates A3 (Launch OS copy campaign) or A4' : 'not covered by this approval, kept for a later one'}</span></summary><div class="wv-jb"><table class="tbl small"><tbody>${R.b1.map(([nm, k]) => `<tr><td>${esc(nm)}</td><td class="r">${n(k)}</td></tr>`).join('')}</tbody></table></div></details>
      ${how('DS', 'DT')}</section>`;
  }
  /* ------------------------------------------------------------ 16 Dec: additional approval candidates on the live values (approval_candidates.py) */
  function candHtml() {
    const C = F.regroup && F.regroup.candidates; if (!C) return '';
    const G = C.groups, by = k => G.find(g => g.code === k) || { deals: 0 }, M = C.manual, bt = C.backtest;
    const pct = ([ok, bad]) => (100 * ok / Math.max(1, ok + bad)).toFixed(1) + '%';
    const conf = o => Object.entries(o).map(([k, v]) => `${esc(k)} ${n(v)}`).join(' · ');
    const rows = G.map(g => `<tr><th scope="row"><span class="ws-lg" style="background:var(--l-done)"></span> ${g.code}</th><td><b>${esc(g.name)}</b><div class="small muted">${esc(g.def)}</div></td><td class="small">${esc(g.from)}</td><td class="r"><b>${n(g.deals)}</b></td><td class="r">${n(g.won)}</td><td class="r">${n(g.contacts)}</td><td class="small">${conf(g.conf)}</td></tr>`).join('');
    const tut = g => `<details class="wv-j"><summary><b>Validate ${g.code} yourself</b> <span class="small muted">— ${n(g.deals)} deals · exact filters and values to paste</span></summary><div class="wv-jb small">
      <ol>${g.steps.map(s => `<li>${s}</li>`).join('')}</ol>
      ${g.camps && g.camps.length > 1 ? `<p class="muted">Campaigns: ${g.camps.map(([c, k]) => `${esc(c)} ${n(k)}`).join(' · ')}</p>` : ''}
      ${g.pushed ? `<p>${n(g.pushed)} of these deals are already in Pipedrive from the 11 Dec test push (correct values).</p>` : ''}
      ${g.list_note ? `<p>${esc(g.list_note)}</p>` : ''}
      ${g.list ? `<table class="tbl small"><thead><tr><th>Deal</th><th class="r">Pipedrive row</th><th>GHL row</th><th>Ad</th><th>Status</th><th>Source of the four IDs</th></tr></thead><tbody>${g.list.map(d => `<tr><td>${esc(d.deal)} ${copyBtn(d.deal, 'Copy deal ID')}</td><td class="r">${n(d.pd_row)}</td><td>${d.ghl.join(', ')}</td><td>${esc(d.ad)}</td><td>${d.won ? 'Won' : ''}</td><td class="muted">${esc(d.src)}</td></tr>`).join('')}</tbody></table>` : ''}</div></details>`;
    const left = C.left.reduce((a, [, k]) => a + k, 0), MV = C.mv, mvUn = MV ? MV.decisions.reduce((a, d) => a + d.unresolved, 0) : 0;
    const mvHtml = MV ? `<details class="wv-j" id="wsMv"><summary><b>N04 / N05 manual name validation (${MV.date.slice(8).replace(/^0/, '')} Dec)</b> <span class="small muted">— ${n(MV.n)} complete recoveries added to A4 (Medium) · ${n(mvUn)} unresolved moved to ${MV.n23}</span></summary><div class="wv-jb small">
      <p><b>How these were recovered.</b> ${esc(MV.basis)}</p>
      <div class="tbl-wrap"><table class="tbl small"><thead><tr><th>Decision</th><th>Campaign</th><th class="r">Deals</th><th class="r">Complete (A4)</th><th class="r">Unresolved → ${MV.n23}</th><th class="r">Contacts still open in it</th></tr></thead><tbody>${MV.decisions.map(d => `<tr><td><b>${d.id}</b></td><td>${esc(d.name)}</td><td class="r">${n(d.deals)}</td><td class="r"><b>${n(d.complete)}</b></td><td class="r">${n(d.unresolved)}</td><td class="r">${n(d.open)}</td></tr>`).join('')}</tbody></table></div>
      <p>The ${n(MV.n)} complete recoveries (${n(MV.won)} won) have all four IDs in <code>GHL_Contacts (filled up)</code> (<code>S:V</code>) and <code>Pipedrive_Deals (filled up)</code> (<code>BD:BH</code>), passed the same four rules as every other deal, and are <b>not pushed</b>: they wait for your OK. The ${n(mvUn)} unresolved N04 deals keep the campaign that was confirmed (GHL <code>T</code>) and the original evidence; ad set and ad stay blank, they form the decision <b>${MV.n23}</b> and the Pipedrive cluster <b>${MV.p_cluster}</b>, and wait for a later investigation. The other contacts of N04 and N05 are unchanged and still need their approve / reject decision.</p></div></details>` : '';
    return `<section class="ws-sec ws-kpis" id="wsCand"><div class="ws-sech"><h2>Additional approval candidates (${esc(C.date)})</h2><span class="small muted">Carson: manual matching is fine when we are confident · no push until all four IDs are aligned and validated · ${(C.pushed || []).length ? (C.pushed || []).map(u => u.group + ' pushed ' + u.date.slice(8).replace(/^0/, '') + ' Dec').join(', ') + '; the rest not pushed' : 'nothing pushed'} · no manual fill overwritten</span></div>
      ${kpiHtml([
        { l: 'A3 · Launch OS copy campaign', v: n(by('A3').deals), c: 'var(--l-done)', p: (C.pushed || []).some(u => u.group === 'A3') ? 'pushed 16 Dec · all values read back' : 'all four IDs, direct IDs or Meta parents' },
        { l: 'A4 · Other campaigns', v: n(by('A4').deals), c: 'var(--l-done)', p: (C.pushed || []).some(u => u.group === 'A4') ? `pushed 17 Dec · 609 deals (2,436 values read back) + 5 from 11 Dec · 1 held back${(C.pushed.find(u => u.group === 'A4') || {}).awaiting ? ` · +${n(C.pushed.find(u => u.group === 'A4').awaiting)} added 18 Dec (manual name validation), not pushed` : ''}` : 'all four IDs · outside the Launch OS scope' },
        { l: 'A5 · Your manual fills', v: n(by('A5').deals), c: 'var(--l-done)', p: 'all four IDs, corroborated' },
        { l: 'A1, GHL edited', v: n(C.hold.length), c: 'var(--l-decide)', p: 'pushed 12 Dec; GHL changed by hand since' }], 'k4')}
      ${C.recheck ? `<p class="small"><b>Live re-check, ${dayOf(C.date)} Dec.</b> The live Sheets were read again: GHL <code>S:V</code> and <code>O:Q</code> (${n(F.coverage.campaign.all)} contacts) and Pipedrive <code>A</code> and <code>BD:BH</code> (${n(C.recheck.pd_deal_ids.rows - 1)} deals). ${Object.values(C.recheck).reduce((a, v) => a + v.changed, 0) ? `${n(Object.values(C.recheck).reduce((a, v) => a + v.changed, 0))} rows differ from the 18 Dec export.` : 'No row differs from the 18 Dec export, so every number in this section still stands.'} The push history in Drive (<code>push_history.md</code> and <code>ledger.jsonl</code> of the push notebook) ends with the A4 entry of 17 Dec: ${(C.pushed || []).length ? 'A1 + A2 (12 Dec), ' + C.pushed.map(u => u.group + ' (' + dayOf(u.date) + ' Dec)').join(', ') : 'nothing'} are in Pipedrive; A5 and the ${n((C.pushed.find(u => u.group === 'A4') || {}).awaiting || 0)} A4 deals added on 18 Dec have not been run.</p>` : ''}
      <div><p class="small"><b>The four rules, checked on today's Sheets</b> (GHL <code>S:V</code>, Pipedrive <code>BD:BH</code>, Meta Ads / Ad_Sets tabs):</p><ol class="small">
        <li><b>Populated</b>: a click-ID-shaped fbclid and campaign, ad set and ad IDs that exist in Meta.</li>
        <li><b>Distinct, correct hierarchy</b>: the ad's ad set and the ad set's campaign in Meta are the record's own IDs.</li>
        <li><b>GHL = Pipedrive</b>: the proposed Pipedrive values equal the four values of the deal's GHL contact; every other contact of the deal that carries IDs agrees; no landing-page ID (utm_id, fbc_id, h_ad_id) contradicts.</li>
        <li><b>Confident</b>: direct IDs or Meta parents (A3, most of A4), back-tested names or, from 18 Dec, the N04 / N05 manual name validation (A4 Medium), or for manual fills the contact's own campaign and ad names, the ad set ID direct-ID contacts carry for that name, and an ad that existed when the contact was created. Names agree with the URL's ad ID on ${pct(bt.VIDEOS)} of VIDEOS contacts and ${pct(bt.other)} of others.</li></ol></div>
      <div class="tbl-wrap"><table class="tbl ws-apc"><thead><tr><th>Group</th><th>Definition</th><th>From</th><th class="r">Deals</th><th class="r">Won</th><th class="r">GHL contacts</th><th>Confidence</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${G.map(tut).join('')}
      ${mvHtml}
      <details class="wv-j"><summary><b>A1, GHL edited after the push (${n(C.hold.length)})</b> <span class="small muted">— pushed on 12 Dec; their GHL contact was changed by hand afterwards</span></summary><div class="wv-jb small">
        <p>GHL rows ${C.hold.map(h => h.ghl.join(', ')).join(' · ')}. The Pipedrive values (from the contact's own landing-page IDs) are unchanged and correct; the GHL cells now hold an ad set / ad that is not a Meta ID (a rounded or drag-filled number) or an ad that contradicts the contact's own <code>h_ad_id</code>. These deals were pushed on 12 Dec with the Pipedrive values, so Pipedrive is right; restore the GHL cells so GHL matches again. ${C.hold[0] && C.hold[0].deal ? `Deals: ${C.hold.map(h => esc(h.deal)).join(', ')}.` : ''}</p></div></details>
      <details class="wv-j"><summary><b>Your manual fills</b> <span class="small muted">— ${n(M.ghl_rows)} GHL contacts and ${n(M.pd_deals.length)} Pipedrive deal changed by hand since the 12 Dec write</span></summary><div class="wv-jb small">
        <p>The GHL fills touch ${n(M.deals_touched)} deals; ${n(by('A5').list ? by('A5').list.filter(d => d.src.startsWith('GHL')).length : by('A5').deals - M.pd_deals.length)} of them qualify, plus the Pipedrive fill (A5). Not usable: ${Object.entries(M.ids_not_in_meta).map(([k, v]) => `${n(v)} ${k} IDs`).join(', ')} that do not exist in Meta: they step up by one from row to row (…798, …799, …800) — a fill-down series or a 17-digit ID pasted as a number; and ${n(M.url_contradictions)} contacts whose fill contradicts their own landing-page IDs. Paste IDs as plain text (Format › Number › Plain text) and do not drag-fill them.</p></div></details>
      <details class="wv-j"><summary><b>Left for the LaunchOS team</b> <span class="small muted">— ${n(left)} deals still uncertain; their incomplete GHL contacts are on the GHL tab “For LaunchOS Team” (D2 deals have no GHL contact)${F.launchos ? `; priority 1 for ${n(F.launchos.tiers['1'])} contacts, see the GHL tab` : ''}</span></summary><div class="wv-jb"><table class="tbl small"><thead><tr><th>Group</th><th class="r">Deals</th><th class="r">Won</th></tr></thead><tbody>${C.left.map(([c, k, w]) => `<tr><td>${c}</td><td class="r">${n(k)}</td><td class="r">${n(w)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
  }
  const unm = { kind: 'all', status: 'all', match: 'all', q: '', shown: 50 };
  const dayOf = d => String(d).slice(8).replace(/^0/, '');
  const bandOf = r => r.outcome === 'Candidate' ? (r.best >= 85 ? 'High' : r.best >= 60 ? 'Medium' : 'Low') : '';
  const bestTxt = r => r.outcome === 'No match' ? '<span class="muted">none</span>' : `<b>${r.best}</b> ${r.outcome === 'Candidate' ? bandOf(r) : '<span class="muted">suggestion</span>'}${r.four ? ' · <span class="ws-w">four IDs</span>' : ''}<div class="small muted" style="min-width:14rem">${esc(r.how)}</div>`;
  function matchHtml(U) {
    const M = U.match, T = M.by_status, sts = ['Won', 'Open', 'Lost'], tot = o => sts.reduce((a, k) => a + T[k][o], 0), sum = o => sts.reduce((a, k) => a + o[k], 0);
    const row = k => `<tr><th scope="row">${k}</th><td class="r"><b>${n(T[k].Candidate)}</b></td><td class="r">${n(T[k]['Suggestion only'])}</td><td class="r muted">${n(T[k]['No match'])}</td><td class="r">${n(M.four_candidate[k])}</td><td class="r">${n(M.four_any[k])}</td></tr>`;
    return `<div class="wsu-match"><p class="small"><b>Potential matches (${dayOf(M.date)} Dec).</b> The review tab <code>U01 - Missing Email Potential Matches</code> (GHL workbook) now holds all ${n(M.deals)} deals in ${n(M.rows)} rows: ${n(M.candidate_rows)} candidate rows for ${n(tot('Candidate'))} deals (identity confidence 40–100: ${n(M.bands.High)} High, ${n(M.bands.Medium)} Medium, ${n(M.bands.Low)} Low by each deal's best candidate), ${n(M.suggestion_rows)} unreviewed low-confidence suggestion rows for ${n(tot('Suggestion only'))} more deals (score ${M.scores.suggestion_min}–${M.scores.suggestion_max}) and ${n(tot('No match'))} deals with no match at all. ${n(M.hand_deals)} deals were checked by hand; you have ticked ${n(M.ticked_rows)} rows on ${n(M.ticked_deals)} deals.</p>
      <div class="tbl-wrap"><table class="tbl small"><thead><tr><th>Status</th><th class="r">Candidate</th><th class="r">Suggestion only</th><th class="r">No match</th><th class="r">Candidate carries all four IDs</th><th class="r">Any match carries all four IDs</th></tr></thead><tbody>${sts.map(row).join('')}<tr><th scope="row">All</th><td class="r"><b>${n(tot('Candidate'))}</b></td><td class="r">${n(tot('Suggestion only'))}</td><td class="r muted">${n(tot('No match'))}</td><td class="r">${n(sum(M.four_candidate))}</td><td class="r">${n(sum(M.four_any))}</td></tr></tbody></table></div>
      <p class="small muted">Review only: nothing here is applied to GHL or Pipedrive. A match can feed an A-group only after you tick it and the four rules (“Additional approval candidates”, above) pass for its deal. “Four IDs” = the matched GHL contact already carries a click ID, campaign, ad set and ad in <code>GHL_Contacts (filled up)</code>.</p></div>`;
  }
  function unmHtml() {
    const U = F.unmatched;
    return `<details class="wv-j" id="wsUnm"><summary><b>5 · The ${n(U.n)} deals with no GHL contact</b> <span class="small muted">— the deal's e-mail is in no GHL contact${U.private ? ', with the e-mails' : ' (e-mails are hidden in the public build)'}</span></summary><div class="wv-jb">
      <div class="ws-chips">${U.kinds.map(([k, v]) => `<span><b>${n(v)}</b> ${esc(k)}</span>`).join('')}<span><b>${n(U.won)}</b> won</span></div>
      ${U.match ? matchHtml(U) : ''}
      <p class="small muted">Every deal below carries a paid Meta source in Pipedrive, but no GHL contact has its e-mail, so nothing can be filled by e-mail. Typical causes: the visitor used another e-mail on the booking form than on the GHL form, a typo, or the deal was created by hand. “One edit away” and “same name, other domain” list the closest GHL e-mail, to check by hand. Nothing is changed in GHL or Pipedrive.</p>
      <div class="wsu-bar"><input type="search" id="wsuQ" placeholder="${U.private ? 'Search e-mail, campaign, stage, row…' : 'Search campaign, stage, row…'}" aria-label="Filter the deals">
        <select id="wsuKind" aria-label="Kind"><option value="all">All kinds</option>${U.kinds.map(([k]) => `<option>${esc(k)}</option>`).join('')}</select>
        <select id="wsuStatus" aria-label="Status"><option value="all">Won, lost, open</option><option>Won</option><option>Lost</option><option>Open</option></select>
        ${U.match ? '<select id="wsuMatch" aria-label="Potential match"><option value="all">Any match result</option><option>Candidate</option><option>Suggestion only</option><option>No match</option></select>' : ''}
        ${U.private ? '<button type="button" class="btn sm" id="wsuCopy">Copy e-mails</button>' : ''}<span class="small muted" id="wsuCount"></span></div>
      <div class="tbl-wrap wsu-wrap"><table class="tbl ws-sm wsu"><thead><tr><th>Sheet row</th>${U.private ? '<th>Deal</th><th>E-mail in Pipedrive</th>' : ''}<th>Kind</th>${U.private ? '<th>Closest GHL e-mail</th>' : ''}<th>Created</th><th>Stage</th><th>Status</th>${U.match ? '<th>Best match</th>' : ''}<th>Source</th><th>Campaign (Pipedrive UTM)</th></tr></thead><tbody id="wsuBody"></tbody></table></div>
      <button type="button" class="btn sm" id="wsuMore">Show more</button></div></details>`;
  }
  function wireUnm(el) {
    const U = F.unmatched, body = $('#wsuBody', el); if (!body) return;
    const rows = () => { const q = unm.q.toLowerCase(); return U.rows.filter(r => (unm.kind === 'all' || r.kind === unm.kind) && (unm.status === 'all' || r.status === unm.status) && (unm.match === 'all' || r.outcome === unm.match)
      && (!q || [r.row, r.email, r.close, r.kind, r.stage, r.src, r.camp, r.deal, r.outcome, r.how].join(' ').toLowerCase().includes(q))); };
    const draw = () => { const rs = rows();
      body.innerHTML = rs.slice(0, unm.shown).map(r => `<tr><td class="ws-cid">${r.row}</td>${U.private ? `<td class="small">${esc(r.deal)}</td><td class="small nowrap"><b>${esc(r.email)}</b></td>` : ''}<td class="small nowrap">${esc(r.kind)}</td>${U.private ? `<td class="small nowrap">${esc(r.close)}</td>` : ''}<td class="small nowrap">${esc(r.created)}</td><td class="small nowrap">${esc(r.stage)}</td><td class="small"><span class="ws-cat ${r.status === 'Won' ? 'c-D' : r.status === 'Lost' ? 'c-N' : 'c-R'}">${r.status}</span></td>${U.match ? `<td class="small">${bestTxt(r)}</td>` : ''}<td class="small">${esc(r.src)}</td><td class="small">${esc(r.camp)}</td></tr>`).join('') || `<tr><td colspan="10" class="muted">No deal matches the filter.</td></tr>`;
      $('#wsuCount', el).textContent = `${n(rs.length)} of ${n(U.n)} deals`; $('#wsuMore', el).style.display = rs.length > unm.shown ? '' : 'none'; };
    $('#wsuQ', el).addEventListener('input', e => { unm.q = e.target.value; unm.shown = 50; draw(); });
    $('#wsuKind', el).addEventListener('change', e => { unm.kind = e.target.value; unm.shown = 50; draw(); });
    $('#wsuStatus', el).addEventListener('change', e => { unm.status = e.target.value; unm.shown = 50; draw(); });
    const mt = $('#wsuMatch', el); if (mt) mt.addEventListener('change', e => { unm.match = e.target.value; unm.shown = 50; draw(); });
    $('#wsuMore', el).addEventListener('click', () => { unm.shown += 100; draw(); });
    const cp = $('#wsuCopy', el);
    if (cp) cp.addEventListener('click', () => navigator.clipboard.writeText(['row\tdeal\te-mail\tkind\tclosest GHL e-mail\tcreated\tstage\tstatus\tbest match\tmatch result\tsource\tcampaign'].concat(rows().map(r => [r.row, r.deal, r.email, r.kind, r.close, r.created, r.stage, r.status, r.best || '', r.outcome || '', r.src, r.camp].join('\t'))).join('\n')).then(() => { cp.textContent = 'Copied ✓'; setTimeout(() => { cp.textContent = 'Copy e-mails'; }, 1200); }));
    el.querySelectorAll('[data-go]').forEach(k => { const go = () => { const d = document.getElementById(k.dataset.go); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
      k.addEventListener('click', e => { e.preventDefault(); go(); }); k.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    draw();
  }

  /* ------------------------------------------------------------ GHL: the cluster board first (ws-clusters.js), then the journey */
  const CAT = { R: 'Deterministic · awaiting OK', M: 'Needs your approval', X: 'Insufficient / contradictory', D: 'Completed', N: 'Nothing to recover' };
  const LABEL_ = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', '*': 'Per contact' };
  const gs = { base: 'all' };
  function renderGhl() {
    const el = document.getElementById('wsPanel-ghl');
    if (!AX.WSV || !window.ADS_WSV) { el.innerHTML = '<p class="muted">Validation data missing (data/workspace-val.js).</p>'; return; }
    const slots = {
      stand: `<details class="ws-plan"><summary><b>Where all ${n(W.n)} contacts stand</b> <span class="small muted">— Meta-advertising evidence classes and the status clusters</span></summary><div id="wsStand"></div></details>`,
      meth: `<div id="wsMeth"></div>`,
      prog: `<details class="ws-plan"><summary><b>Coverage table</b> <span class="small muted">— original · written · proposals, on all contacts or the Meta-evidence base</span></summary><div class="ws-sech"><span></span><div id="wsBase"></div></div>
        <div class="tbl-wrap"><table class="tbl ws-prog4"><thead><tr><th>Parameter</th><th class="r">Original</th><th class="r">${F ? 'Filled up' : 'Now (written)'}</th><th>Original <span class="ws-lg o"></span> · ${F ? 'filled up since' : 'written since'} <span class="ws-lg w"></span>${F ? '' : ' · deterministic proposal <span class="ws-lg p"></span>'}</th><th class="r">Coverage</th><th class="r">In a decision</th></tr></thead><tbody id="wsProg"></tbody></table></div>
        <p class="small muted ws-note" id="wsBaseNote"></p></details>`,
      load: `<div id="wsLoad"></div><div id="wsDet"></div>
        <details class="ws-plan"><summary><b>The 76 decisions of 11 Dec → what happened to each</b> <span class="small muted">— traceability (Q001–Q076)</span></summary><div id="wsOld"></div></details>`,
      rules: `<details class="ws-plan"><summary><b>How the reassessment decides</b> <span class="small muted">— rules, independence, and the replay on known IDs (support for the evidence, never a substitute)</span></summary><div id="wsRules"></div></details>`
    };
    el.innerHTML = `${F ? regroupHtml('ghl') + ghlKpis() + ghlPushHtml() : ''}<div id="wvGhl"></div>${AX.WSV.journey(slots)}
      <p class="small muted ws-note">Approved choices are added to <code>GHL Fill Ups</code> (Colab) as an explicit, reviewable table, so the cleaned tab stays reproducible from the original sheets; the notebook writes only those cells and reads them back. Audit files (private): <code>GHL_Decisions_Reassessment_${W.reassess.date}.xlsx</code>, <code>GHL_FillUps_Executed_2026-12-11.xlsx</code>.</p>`;
    AX.WSV.ghlBoard(document.getElementById('wvGhl'));
    AX.seg($('#wsBase', el), [['all', 'All ' + n(W.n) + ' contacts'], ['meta', 'Meta-ad evidence · ' + n(W.completeness.campaign.meta_n)]], gs.base, v => { gs.base = v; drawProg(); });
    drawProg(); drawMeth(); drawLoad(); drawStand(); drawOld(); drawRules();
  }
  function drawProg() {
    if (F) {
      const meta = gs.base === 'meta', tot = meta ? F.coverage.campaign.meta : F.coverage.campaign.all;
      document.getElementById('wsProg').innerHTML = ['fbclid', 'campaign', 'adset', 'ad'].map(k => {
        const c = F.coverage[k], o = meta ? c.original_meta : c.original_all, now = meta ? c.filled_meta : c.filled_all;
        return `<tr><th scope="row">${LVL[k]}</th><td class="r muted">${n(o)}</td><td class="r"><b>${n(now)}</b> <span class="ws-w small">+${n(now - o)}</span></td>
          <td class="ws-pcell">${bars([[o, 'o'], [now - o, 'w']], tot)}</td><td class="r"><b>${pc(now, tot)}</b></td>
          <td class="r">${k === 'fbclid' ? '<span class="muted">–</span>' : `<span class="ws-man">${n(c.pending)}</span>`}</td></tr>`;
      }).join('');
      document.getElementById('wsBaseNote').innerHTML = meta
        ? `<b>Meta-ad evidence</b> = ${n(F.coverage.campaign.meta)} contacts: a valid Meta ID after the fill, an open decision, or a paid Meta source tag. This is the fair denominator for attribution coverage.`
        : `All ${n(F.coverage.campaign.all)} GHL contacts; most have no Meta evidence (organic or another channel), so their blank IDs are not missing attribution. Original = the raw <code>GHL_Contacts</code> tab; filled up = <code>GHL_Contacts (filled up)</code>. "In a decision" = contacts with that level open in a decision below.`;
      return;
    }
    const C = W.completeness, meta = gs.base === 'meta', pend = W.reassess.summary.pending_by_level;
    const tot = meta ? C.campaign.meta_n : W.n;
    document.getElementById('wsProg').innerHTML = ['fbclid', 'campaign', 'adset', 'ad'].map(k => {
      const c = C[k], o = meta ? c.orig_meta : c.orig, now = meta ? c.meta_now : c.current, p = c.prop_det || 0;
      return `<tr><th scope="row">${LVL[k]}</th><td class="r muted">${n(o)}</td><td class="r"><b>${n(now)}</b> <span class="ws-w small">+${n(now - o)}</span></td>
        <td class="ws-pcell">${bars([[o, 'o'], [now - o, 'w'], [p, 'p']], tot)}</td>
        <td class="r"><b>${pc(now, tot)}</b>${p ? `<div class="small ws-p">→ ${pc(now + p, tot)} with proposal</div>` : ''}</td>
        <td class="r">${k === 'fbclid' ? '<span class="muted">–</span>' : `<span class="ws-man">${n(pend[k])}</span>`}</td></tr>`;
    }).join('');
    const ev = Object.fromEntries(W.evidence.map(e => [e.key, e]));
    document.getElementById('wsBaseNote').innerHTML = meta
      ? `<b>Meta-ad evidence</b> = ${n(C.campaign.meta_n)} contacts: a Meta ID in the copy (${n(ev.id.contacts)}), a Meta ID or Meta object name in their own fields with a decision pending (${n(ev.pending.contacts)}), or a paid Meta source tag only (${n(ev.tag.contacts)}). This is the fair denominator for attribution coverage.`
      : `All ${n(W.n)} GHL contacts. <b>${n(ev.none.contacts)} have no Meta evidence</b> (organic or another channel) and ${n(ev.fbclid.contacts)} only a Facebook / Instagram click ID (may be organic): their blank IDs are not missing attribution. Original = the raw <code>GHL_Contacts</code> tab; now = <code>Copy of GHL_Contacts</code>; proposals are not written. "In a decision" = contacts with that level open in a decision below.`;
  }
  const STEP_LABEL = { '4 fbclid': ['fbclid from the contact\'s own landing page / referrer', 'Ch 4'], '5 landing page IDs': ['Campaign / Ad Set / Ad IDs written in the landing page or UTM values', 'Ch 5'],
    '6 Meta parents': ['Parent IDs from the Meta hierarchy', 'Ch 6'], '6 corrections': ['Invalid IDs corrected (GHL workflow IDs)', 'Ch 6'],
    '8 ad names unique in a verified ad set': ['Ad names unique inside a verified ad set', 'Ch 8'],
    '9 validated recovery': ['Validated recoveries (one Meta chain, back-tested evidence)', 'Ch 9'], '9 ad name in either role': ['Ad IDs from ad names read in either role', 'Ch 9'],
    '9 manual name validation': ['Manual name validation of N04 and N05 (name-based, Medium)', '18 Dec'] };
  function drawMeth() {
    if (F) W.methods = F.steps.map(s => ({ label: (STEP_LABEL[s.step] || [s.step])[0], date: (STEP_LABEL[s.step] || [, ''])[1], cells: s.cells, contacts: s.contacts }));
    if (F) W.recovered_contacts = F.tabs.ghl.contacts;
    const M = W.methods, max = Math.max(...M.map(m => Object.values(m.cells).reduce((a, x) => a + x, 0)));
    const cellsOf = m => Object.values(m.cells).reduce((a, x) => a + x, 0);
    const tc = M.reduce((s, m) => s + cellsOf(m), 0);
    document.getElementById('wsMeth').innerHTML = `<div class="tbl-wrap"><table class="tbl ws-meth"><thead><tr><th>Method</th><th>When</th><th class="r">fbclid</th><th class="r">Campaign</th><th class="r">Ad set</th><th class="r">Ad</th><th>Cells</th><th class="r">Contacts</th></tr></thead><tbody>
      ${M.map(m => `<tr><td>${esc(m.label)}</td><td class="small muted">${m.date}</td>${['fbclid', 'campaign', 'adset', 'ad'].map(k => `<td class="r">${m.cells[k] ? n(m.cells[k]) : '<span class="muted">–</span>'}</td>`).join('')}
        <td class="ws-mcell">${bars([[cellsOf(m), 'w']], max)} <b>${n(cellsOf(m))}</b></td><td class="r">${n(m.contacts)}</td></tr>`).join('')}
      <tr class="ws-tot"><td><b>Total</b></td><td></td><td colspan="4"></td><td><b>${n(tc)}</b> cells</td><td class="r"><b>${n(W.recovered_contacts)}</b> <span class="small muted">unique</span></td></tr></tbody></table></div>`;
  }
  function drawLoad() {
    const R = W.reassess, RS = R.summary, WL = W.workload, nd = R.decisions.length;
    const st = [['10 Dec plan', WL.groups_10dec, `${WL.clusters_10dec} clusters · ${n(WL.groups_10dec)} fill groups`],
      ['11 Dec, after execution', RS.decisions_before, `${RS.decisions_before} decisions · ${n(RS.contacts_before)} contacts`],
      ['12 Dec, after the Meta reassessment', nd, `${nd} decisions · ${n(RS.contacts_after)} contacts <span class="muted">+ one OK for ${n(RS.fill_contacts)} deterministic contacts</span>`]];
    if (F) st.push(['Filled up, P001 removed (12 Dec)', F.decisions.n, `${F.decisions.n} decisions · ${n(F.decisions.contacts)} contacts <span class="muted">· the ${n(F.validated.contacts)} validated contacts are filled up</span>`]);
    document.getElementById('wsLoad').innerHTML = `<div class="ws-load">${st.map(([t, v, x]) => `<div class="ws-lrow"><span class="small">${t}</span>${bars([[v, 'm']], WL.groups_10dec)}<span class="small">${x}</span></div>`).join('')}</div>`;
    const bt = R.backtest.filter(b => b.trusted && W.reassess.det_evidence[b.sig]);
    if (F) { document.getElementById('wsDet').innerHTML = `<div class="ws-detbox"><div><span class="ws-cat c-D">Validated recoveries · filled up</span>
      <b>${n(F.validated.contacts)} contacts</b> resolve to exactly one Meta object with back-tested evidence (${n(RS.fill_levels.adset || 0)} Ad Set IDs, ${n(RS.fill_levels.campaign || 0)} Campaign IDs): they are filled in green in <code>GHL_Contacts (filled up)</code>. Further, <b>${n(F.either.filled)}</b> Ad IDs come from ad names read in either role (H07). No P001 value is used: the contacts P001 had filled went through the same UTM rules as every other contact. What still needs you is below: ${F.decisions.n} decisions.</div></div>`; return; }
    document.getElementById('wsDet').innerHTML = `<div class="ws-detbox"><div><span class="ws-cat c-R">Deterministic · not written</span>
      <b>${n(RS.fill_contacts)} contacts</b> resolve to exactly one Meta object: ${n(RS.fill_levels.adset || 0)} Ad Set IDs and ${n(RS.fill_levels.campaign || 0)} Campaign IDs.
      ${RS.fill_levels.adset ? `Every ad set is one without a Meta name, pinned by the contact's verified campaign + its ad name + the ad set name that ≥ 2 other contacts showed next to that ad set ID (their IDs from the raw tab or their own URL).` : ''}
      Back-test of the evidence patterns used: ${bt.map(b => `${LABEL_[b.level]} — ${esc(b.evidence)}: ${n(b.tested)} predictions, ${b.wrong} wrong`).join('; ')}. Every proposal equals the 11 Dec queue's own single candidate.
      Clears ${R.cleared.length} decisions fully (${R.cleared.join(', ')}) and parts of others. <b>Your OK writes them</b>, from the notebook, to <code>Copy of GHL_Contacts</code> only.</div></div>`;
  }
  function drawStand() {
    const fam = (title, L) => `<tr class="ws-fam"><td colspan="5"><b>${title}</b></td></tr>` + L.map(c => `<tr><td class="ws-cid">${c.id}</td><td><span class="ws-cat c-${c.cat}">${CAT[c.cat] || c.cat}</span></td><td class="small">${esc(c.label)}</td><td class="r">${n(c.contacts)}</td><td class="r small muted">${c.meta != null ? n(c.meta) : ''}</td></tr>`).join('');
    const ev = W.evidence.map(e => `<tr><td colspan="2" class="small">${e.meta ? '<b>Meta-ad evidence</b>' : '<span class="muted">not counted</span>'}</td><td class="small">${esc(e.label)}</td><td class="r">${n(e.contacts)}</td><td></td></tr>`).join('');
    const fb = W.fb_clusters.map(c => ({ ...c, cat: c.cat }));
    document.getElementById('wsStand').innerHTML = `<div class="tbl-wrap"><table class="tbl ws-g"><thead><tr><th>Cluster</th><th>Status</th><th>Description</th><th class="r">Contacts</th><th class="r">with Meta evidence</th></tr></thead><tbody>
      ${fam('Campaign · Ad set · Ad IDs', W.reassess.clusters)}${fam('fbclid (column S, written 10 Dec)', fb)}<tr class="ws-fam"><td colspan="5"><b>Meta-advertising evidence</b></td></tr>${ev}</tbody></table></div>`;
  }
  function drawOld() {
    const O = W.reassess.old, st = { cleared: 'c-D', 'partly cleared': 'c-R', open: 'c-M' };
    document.getElementById('wsOld').innerHTML = `<div class="tbl-wrap"><table class="tbl ws-g ws-sm"><thead><tr><th>11 Dec</th><th class="r">Contacts</th><th>Level</th><th>UTM name</th><th class="r">Deterministic</th><th class="r">Approval</th><th class="r">Insufficient / contradictory</th><th>Status</th></tr></thead><tbody>
      ${O.map(o => `<tr><td class="ws-cid">${o.id}</td><td class="r">${n(o.contacts)}</td><td>${LABEL_[o.level]}</td><td>${esc(o.name || '–')}</td><td class="r">${o.det ? n(o.det) : ''}</td><td class="r">${o.manual ? n(o.manual) : ''}</td><td class="r">${o.insufficient ? n(o.insufficient) : ''}</td><td><span class="ws-cat ${st[o.status]}">${o.status}</span></td></tr>`).join('')}</tbody></table></div>`;
  }
  function drawRules() {
    const R = W.reassess;
    document.getElementById('wsRules').innerHTML = `<ul class="small ws-rl">
      <li>Every open contact is matched against all Meta chains (campaign → ad set → ad). A chain survives only if it agrees with the valid IDs already in the row, every object existed on the contact's creation date, and each level's UTM name matches the object's Meta name. Names that Meta does not know at that level are ignored, never used against a chain.</li>
      <li>Ad sets without a Meta name (${R.summary.unnamed_adsets}; ${R.summary.unnamed_with_alias} have an independent alias) match a name only through an <b>alias</b>: the same name next to that ad set ID on ≥ 2 contacts whose IDs come from the raw tab or their own URL, never next to another ad set of the campaign, and never a Meta ad name. Values written on 10–11 Dec, P001 and earlier proposals are never alias evidence.</li>
      <li>A level is deterministic when every surviving chain gives the same object <b>and</b> its evidence pattern passed a leave-one-out back-test on ID-backed contacts (≥ 100 predictions, 0 wrong). One fitting object without such a back-test goes to you; several fitting objects, later visits and contradictions stay separate.</li></ul>
      <div class="tbl-wrap"><table class="tbl ws-g ws-sm"><thead><tr><th>Level predicted</th><th>Evidence pattern</th><th class="r">Predictions</th><th class="r">Wrong</th><th>Trusted</th></tr></thead><tbody>
      ${R.backtest.map(b => `<tr><td>${LABEL_[b.level]}</td><td>${esc(b.evidence)}</td><td class="r">${n(b.tested)}</td><td class="r">${b.wrong}</td><td>${b.trusted ? '<span class="ws-ok">yes</span>' : '<span class="muted">no</span>'}</td></tr>`).join('')}</tbody></table></div>`;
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
    const al = lv === 'adset' ? ((W.meta_alias || {})[i] || []).join(' ') : '';
    return (r[0] + ' ' + (r[1] || '') + ' ' + al + ' ' + (realId(lv, i) || '')).toLowerCase().includes(q);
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
    const al = lv === 'adset' && !r[1] ? (W.meta_alias || {})[i] : null;
    const nm = r[1] ? esc(r[1]) : `<span class="muted">(no name in Meta)</span>${al ? ` <span class="ws-alias" title="Independent alias: the name seen next to this ad set ID on ≥ 2 contacts whose IDs came from the raw tab or their own URL">seen as ${al.map(esc).join(' · ')}</span>` : ''}`;
    return `<tr class="ws-m${depth}" data-m="${key}"><td>${nkids != null ? `<button type="button" class="ws-tog" aria-expanded="${open}" aria-label="Expand">${open ? '▾' : '▸'}</button>` : ''}</td>
      <td class="ws-lv" style="padding-left:${0.4 + depth * 1.1}rem">${{ campaign: 'Campaign', adset: 'Ad set', ad: 'Ad' }[lv]} <span class="muted small">${r[0]}</span></td>
      <td>${nm}${r[1] ? copyBtn(r[1], 'Copy name') : ''}${m[2] > 1 ? ` <span class="ws-rep" title="${m[2]} ${lv === 'campaign' ? 'campaigns' : lv === 'adset' ? 'ad sets' : 'ads'} share this name">repeated ×${m[2]}</span>` : ''}</td>
      <td class="ws-idc">${idCell(lv, i)}</td><td class="small">${esc(created || '–')}</td><td class="r small">${nkids != null ? n(nkids) : ''}</td>
      <td class="r">${m[0] ? n(m[0]) : '<span class="muted">0</span>'}</td><td class="r ws-p">${m[1] ? '+' + n(m[1]) : ''}</td></tr>`;
  }

  /* ------------------------------------------------------------ Pipedrive: what the GHL e-mail join gives the 4,428 deals */
  const ps = { base: 'all' };
  function renderPipedrive() {
    const el = document.getElementById('wsPanel-pipedrive'), P = W.pd, S = P.summary;
    const ag = S.agree.campaign;
    const Cn = (F ? F.pd.clusters : P.clusters).filter(c => c.cat === 'C').reduce((s, c) => s + c.deals, 0);
    const fun = F ? [['Deals of interest', F.pd.deals], ['A GHL contact has the e-mail', F.pd.matched], ['Filled up (complete, or GHL as far as it goes)', F.tabs.pd.deals], ['Complete from GHL', Cn]]
      : [['Deals of interest', S.deals], ['A GHL contact has the e-mail', S.matched], ['With Meta-advertising evidence', S.meta_ev], ['Complete from GHL today', Cn]];
    el.innerHTML = `${F ? regroupHtml('pd') + candHtml() + pdKpis() : ''}<div id="wvPd"></div>
      <section class="ws-sec wv-journey"><div class="ws-sech"><h2>How the GHL join reaches the deals</h2><span class="small muted">coverage, the join, the previous combinations · open any step</span></div>
      <details class="wv-j" open><summary><b>1 · The join funnel</b> <span class="small muted">— from ${n(S.deals)} deals to the ones GHL completes today</span></summary><div class="wv-jb">
        <div class="tbl-wrap"><table class="tbl wv-jt"><tbody>${fun.map(([l, v]) => `<tr><td>${l}</td><td class="wv-jbar"><span class="wv-bar"><i class="s-done" style="width:${(100 * v / S.deals).toFixed(2)}%" data-tip="${l}: ${n(v)}"></i></span></td><td class="r"><b>${n(v)}</b></td><td class="r small">${pc(v, S.deals)}</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted">${F ? `Each deal is joined to every GHL contact with the same e-mail (trimmed, case-insensitive). Values come only from <code>GHL_Contacts (filled up)</code>. A contact created more than a day after the deal does not attribute it (${n(F.pd.later)} deals have only such contacts).` : `Each deal is joined to every GHL contact with the same e-mail (trimmed, case-insensitive). Values come only from <code>Copy of GHL_Contacts</code>; pending GHL proposals are shown separately and are never counted as actual.`}</p></div></details>
      <details class="wv-j"><summary><b>2 · Coverage of the ${n(S.deals)} deals</b> <span class="small muted">— Pipedrive's own fields, the previous Explorer basis, GHL actual and pending</span></summary><div class="wv-jb"><div class="ws-sech"><span></span><div id="wsPbase"></div></div>
        <div class="tbl-wrap"><table class="tbl ws-pdc"><thead><tr><th>Parameter</th><th class="r">Pipedrive's own fields</th><th class="r">Previous Explorer basis</th><th class="r">${F ? 'Pipedrive (filled up)' : 'GHL join · actual'}</th><th class="r">+ deterministic GHL proposals</th><th class="r">+ GHL manual decisions</th><th>GHL actual <span class="ws-lg w"></span> · deterministic <span class="ws-lg p"></span> · manual <span class="ws-lg q"></span> · <span class="ws-lg x"></span> previous</th></tr></thead><tbody id="wsPcov"></tbody></table></div>
        <p class="small muted ws-note" id="wsPnote"></p></div></details>
      <details class="wv-j"><summary><b>3 · The join, checked before any value is assigned</b>${F ? ' <span class="small muted">(12 Dec analysis)</span>' : ''} <span class="small muted">— matches, several contacts, conflicts, contacts created after the deal</span></summary><div class="wv-jb"><div class="ws-chips">
          <span><b>${n(S.matched)}</b> deals match a GHL contact</span><span><b>${n(S.unmatched)}</b> unmatched (no GHL contact with the e-mail)</span>
          <span><b>${n(S.multi_contact)}</b> with several GHL contacts</span><span><b>${n(S.conflict_deals)}</b> conflicting GHL attribution</span>
          <span><b>${n(S.dup_email_deals)}</b> deals share an e-mail with another deal (each receives the same values)</span>
          <span><b>${n(S.later_deals)}</b> GHL contact created after the deal</span>
          <span>GHL agrees with the previous basis on <b>${n(ag.agree || 0)} : ${n(ag.differs || 0)}</b> campaigns</span></div></div></details>
      <details class="wv-j"><summary><b>4 · The previous combinations P001–P130</b> <span class="small muted">— kept for traceability: what the join did to each</span></summary><div class="wv-jb"><div class="ws-chips">${['no longer needed', 'partly resolved', 'unchanged'].map(k => `<span><b>${S.old_status[k] || 0}</b> ${k}</span>`).join('')}</div>
        <details class="ws-plan"><summary><b>Each previous combination → its deals' new clusters</b> <span class="small muted">— traceability</span></summary><div class="tbl-wrap"><table class="tbl ws-g ws-sm"><thead><tr><th>Previous</th><th class="r">Deals</th><th class="r">Complete from GHL</th><th class="r">Gain a level</th><th>Status</th><th>New clusters of its deals</th></tr></thead><tbody>
        ${P.old.map(o => `<tr><td class="ws-cid">${o.id}</td><td class="r">${n(o.deals)}</td><td class="r">${n(o.complete)}</td><td class="r">${n(o.gained)}</td><td><span class="ws-cat ${o.status === 'no longer needed' ? 'c-D' : o.status === 'partly resolved' ? 'c-R' : 'c-N'}">${o.status}</span></td><td class="small">${Object.entries(o.new).map(([k, v]) => `${k} ${n(v)}`).join(' · ')}</td></tr>`).join('')}</tbody></table></div></details>
        <details class="ws-plan" id="wsTut"><summary><b>Previous combination tutorial (P001–P130)</b> <span class="small muted">— kept for traceability, built on the 8 Dec snapshots</span></summary><section id="tutorial"><div id="tutorial-root"><p class="muted">Opens on demand…</p></div></section></details></div></details>${F ? unmHtml() : ''}</section>
      <p class="small muted ws-note">${F ? `Nothing is written to Pipedrive itself (no API updates). The values are in the <code>Pipedrive_Deals (filled up)</code> tab of the Pipedrive Google Sheet (BD Click_ID, BF Ad_ID, BG AdSet_ID, BH Campaign_ID, green); the notebook <i>Pipedrive Fill Ups</i> reproduces it.` : `Analysis only: nothing is written to Pipedrive. The handover writes GHL's cleaned values after GHL is complete and approved. Per-deal audit (private): <code>Pipedrive_GHL_Join_Analysis_${P.date}.xlsx</code>.`}</p>`;
    AX.WSV && window.ADS_WSV && AX.WSV.pdBoard(document.getElementById('wvPd'));
    if (F) wireUnm(el);
    AX.seg($('#wsPbase', el), [['all', 'All ' + n(S.deals) + ' deals'], ['meta', 'Deals with Meta evidence · ' + n(S.meta_ev)]], ps.base, v => { ps.base = v; drawPcov(); });
    drawPcov();
    $('#wsTut', el).addEventListener('toggle', e => {
      if (!e.target.open || e.target.dataset.loaded) return; e.target.dataset.loaded = '1';
      const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.body.append(s); });
      ['assets/js/model.js', 'assets/js/inspector.js', 'assets/js/sec-tutorial.js'].reduce((p, s) => p.then(() => load(s)), Promise.resolve())
        .then(() => { AX.renderTutorial(); AX.openTutorial('free', 2); })
        .catch(err => { document.getElementById('tutorial-root').innerHTML = `<p class="muted">${esc(err.message)}</p>`; });
    });
  }
  const PCAT = { C: 'Complete from GHL', P: 'Waits on GHL decisions', G: 'GHL as far as it goes', I: 'Investigate', U: 'No paid Meta evidence' };
  function drawPcov() {
    if (F) {
      const tot = F.pd.deals;
      document.getElementById('wsPcov').innerHTML = ['fbclid', 'campaign', 'adset', 'ad'].map(k => {
        const c = F.pd.coverage[k];
        return `<tr><th scope="row">${LVL[k]}</th><td class="r muted">${n(c.before)}</td><td class="r"><span class="muted">–</span></td><td class="r"><b>${n(c.after)}</b> <span class="small muted">${pc(c.after, tot)}</span></td><td class="r">–</td><td class="r">–</td>
          <td class="ws-pcell"><span class="ws-pw">${bars([[c.after, 'w']], tot)}</span></td></tr>`;
      }).join('');
      document.getElementById('wsPnote').innerHTML = `<b>Filled up</b> = <code>Pipedrive_Deals (filled up)</code>: values GHL settles for complete (C) and GHL-as-far-as-it-goes (G) deals. Pipedrive's own Click / Campaign / Ad Set / Ad ID fields are blank in every deal. The remaining deals wait on a GHL decision (P), need a look (I), or have no Meta evidence in GHL (U). Denominator: the ${n(tot)} deals of interest.`;
      return;
    }
    const S = W.pd.summary, meta = ps.base === 'meta', tot = meta ? S.meta_ev : S.deals;
    document.getElementById('wsPcov').innerHTML = ['fbclid', 'campaign', 'adset', 'ad'].map(k => {
      const c = S.coverage[k], g = k === 'fbclid' && meta ? S.fbclid_meta : c.ghl, d = c.ghl_det - c.ghl, m = c.ghl_all - c.ghl_det;
      return `<tr><th scope="row">${LVL[k]}</th><td class="r muted">${n(c.pd_raw)}</td><td class="r">${c.prev == null ? '<span class="muted">–</span>' : n(c.prev)}</td>
        <td class="r"><b>${n(g)}</b> <span class="small muted">${pc(g, tot)}</span></td><td class="r">${d ? '+' + n(d) : '–'}</td><td class="r">${m ? '+' + n(m) : '–'}</td>
        <td class="ws-pcell"><span class="ws-pw">${bars([[g, 'w'], [d, 'p'], [m, 'q']], tot)}${c.prev != null ? `<span class="ws-prev" style="left:${(100 * c.prev / tot).toFixed(2)}%" title="Previous Explorer basis ${n(c.prev)}"></span>` : ''}</span></td></tr>`;
    }).join('');
    document.getElementById('wsPnote').innerHTML = `<b>Actual</b> = values already in <code>Copy of GHL_Contacts</code>; <b>proposals</b> are not written. The previous Explorer basis (8 Dec snapshots, Pipedrive and GHL names combined) reached further at ad set / ad level; with GHL as the only source, those deals sit in the P and I clusters below until the GHL decisions are taken. Pipedrive's own Campaign / Ad Set / Ad / Click ID fields are blank in every deal; its own IDs come only from its URL / UTM fields.${meta ? ` Denominator: ${n(S.meta_ev)} deals with Meta evidence (a GHL or Pipedrive Meta ID, a pending GHL proposal or decision, or a previous value).` : ''}`;
  }

  function renderAll() {
    renderTop();
    if (drawn.meta) drawMeta();
    ['ghl', 'pipedrive'].forEach(k => { if (drawn[k]) { drawn[k] = false; if (k === tab) show(k); } });
  }

  AX.theme && document.getElementById('themeBtn').addEventListener('click', AX.theme.toggle);
  renderTop();
  renderTabs();
  AX.ready = true;
})();
