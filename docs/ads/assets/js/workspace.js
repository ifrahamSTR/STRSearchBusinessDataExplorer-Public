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
      ['done', '12 Dec', 'P001 reassessed · validated recoveries filled up', `${n(F.tabs.ghl.cells)} cells · ${n(F.tabs.ghl.contacts)} contacts in GHL_Contacts (filled up)`],
      ['done', '12 Dec', 'Pipedrive filled up', `${n(F.tabs.pd.deals)} deals (complete or GHL as far as it goes) in Pipedrive_Deals (filled up)`],
      ['now', 'next', 'Your decisions · Pipedrive investigation', `${F.decisions.n} decisions · ${n(F.decisions.contacts)} contacts`]] : [
      ['done', '10 Dec', 'fbclid extracted', `${n(W.completeness.fbclid.prior)} contacts`],
      ['done', '11 Dec', 'Deterministic IDs written', `${n(E.cells)} cells · ${n(E.contacts)} contacts, read back`],
      ['done', '12 Dec', 'Decisions reassessed with Meta', `${RS.decisions_before} → ${nDec} decisions`],
      ['now', 'next', 'Your approvals', `${n(RS.fill_contacts)} deterministic contacts · ${nDec} decisions`],
      ['todo', 'after GHL', 'Pipedrive handover', `${n(P.matched)} of ${n(P.deals)} deals join by e-mail · Carson approves`]];
    top.innerHTML = `<div class="ws-head"><div><p class="kicker">Meta → GHL → Pipedrive</p><h1>Attribution Workspace</h1>
        <p class="ws-sub">${F ? `GHL is cleaned first, with Meta as the reference; Pipedrive then receives GHL's values through an e-mail join. The recovered values are in new <code>(filled up)</code> tabs inside the three workbooks: green cells, with provenance columns. Every original sheet is unchanged, and two Colab notebooks reproduce the tabs from the original sheets. No production system was updated.` : `GHL is cleaned first, with Meta as the reference; Pipedrive then receives GHL's cleaned values through an e-mail join. Only <code>Copy of GHL_Contacts</code> has been written, every cell read back. The raw <code>GHL_Contacts</code> tab, Meta and Pipedrive are untouched.`}</p></div>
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
    el.innerHTML = `<div id="wvGhl"></div>${AX.WSV.journey(slots)}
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
    '8 P001 (reassessed)': ['P001 values kept by the reassessment', 'Ch 8'], '8 ad names unique in a verified ad set': ['Ad names unique inside a verified ad set', 'Ch 8'],
    '9 validated recovery': ['Validated recoveries (one Meta chain, back-tested evidence)', 'Ch 9'], '9 ad name in either role': ['Ad IDs from ad names read in either role', 'Ch 9'] };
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
    if (F) st.push(['After the P001 reassessment (filled up)', F.decisions.n, `${F.decisions.n} decisions · ${n(F.decisions.contacts)} contacts <span class="muted">· the ${n(RS.fill_contacts)} validated contacts are filled up</span>`]);
    document.getElementById('wsLoad').innerHTML = `<div class="ws-load">${st.map(([t, v, x]) => `<div class="ws-lrow"><span class="small">${t}</span>${bars([[v, 'm']], WL.groups_10dec)}<span class="small">${x}</span></div>`).join('')}</div>`;
    const bt = R.backtest.filter(b => b.trusted && W.reassess.det_evidence[b.sig]);
    if (F) { document.getElementById('wsDet').innerHTML = `<div class="ws-detbox"><div><span class="ws-cat c-D">Validated recoveries · filled up</span>
      <b>${n(F.validated.contacts)} contacts</b> resolve to exactly one Meta object with back-tested evidence (${n(RS.fill_levels.adset || 0)} Ad Set IDs, ${n(RS.fill_levels.campaign || 0)} Campaign IDs): they are filled in green in <code>GHL_Contacts (filled up)</code>. Further, <b>${n(F.either.filled)}</b> Ad IDs come from ad names read in either role (H07), and the P001 reassessment keeps values for ${n((F.steps.find(x => x.step.startsWith('8 P001')) || {}).contacts || 0)} of 1,047 P001 contacts, in full or in part (H06). What still needs you is below: ${F.decisions.n} decisions.</div></div>`; return; }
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
    el.innerHTML = `<div id="wvPd"></div>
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
        <details class="ws-plan" id="wsTut"><summary><b>Previous combination tutorial (P001–P130)</b> <span class="small muted">— kept for traceability, built on the 8 Dec snapshots</span></summary><section id="tutorial"><div id="tutorial-root"><p class="muted">Opens on demand…</p></div></section></details></div></details></section>
      <p class="small muted ws-note">${F ? `Nothing is written to Pipedrive itself (no API updates). The values are in the <code>Pipedrive_Deals (filled up)</code> tab of <code>DIM - Pipedrive_API.xlsx</code> (BD Click_ID, BF Ad_ID, BG AdSet_ID, BH Campaign_ID, green); the notebook <i>Pipedrive Fill Ups</i> reproduces it.` : `Analysis only: nothing is written to Pipedrive. The handover writes GHL's cleaned values after GHL is complete and approved. Per-deal audit (private): <code>Pipedrive_GHL_Join_Analysis_${P.date}.xlsx</code>.`}</p>`;
    AX.WSV && window.ADS_WSV && AX.WSV.pdBoard(document.getElementById('wvPd'));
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
