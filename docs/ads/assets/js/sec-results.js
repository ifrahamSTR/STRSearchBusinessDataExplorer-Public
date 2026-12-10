/* Results first: where attribution started, what each method recovered, what is left, and every record with its provenance.
   Data: data/results-data.js (build_results.py). Units are kept apart: Pipedrive deals vs the GHL contacts linked to them. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, R = window.ADS_RESULTS;
  if (!R) return;
  const n = AX.n, esc = AX.esc;
  const LV = ['campaign', 'adset', 'ad'], LVL = { campaign: 'Campaign ID', adset: 'Ad Set ID', ad: 'Ad ID', complete: 'Complete attribution' };
  const pc = (a, b, d = 1) => b ? (100 * a / b).toFixed(d) + '%' : '–';
  const pp = (a, b) => (a >= b ? '+' : '−') + Math.abs(a - b).toFixed(1) + ' pts';
  let unit = 'deals';
  const U = () => unit === 'deals' ? R.deals : R.contacts;
  const UNIT = { deals: { one: 'deal', many: 'deals', src: 'Pipedrive deals in the paid-Meta scope' }, contacts: { one: 'contact', many: 'contacts', src: 'GHL contacts linked to those deals' } };
  const col = T => ({ orig: T.deemph, prev: T.accent, lp: T.kicker, miss: T.track });

  function seg(T, l) {
    const c = col(T), w = v => (100 * v / l.n).toFixed(2) + '%';
    return `<div class="rs-bar" role="img" aria-label="${pc(l.final, l.n)} covered">
      <i style="width:${w(l.orig)};background:${c.orig}"></i><i style="width:${w(l.prev)};background:${c.prev}"></i><i style="width:${w(l.lp)};background:${c.lp}"></i></div>`;
  }

  /* ------------------------------------------------------------ GHL contact click IDs (fbclid): all contacts vs the deal-linked subset */
  function fbclidCard(T) {
    const F = R.contacts.fbclid;
    if (!F) return '';
    const a = F.all, L = F.linked, c = col(T);
    const k = (label, v, sub, color, big) => `<div class="kpi${big ? ' kpi-big' : ''}" style="--k:${color}"><div class="kl">${label}</div><div class="kv">${v}</div>${sub ? `<div class="kp">${sub}</div>` : ''}</div>`;
    const kp = [
      k('Total GHL contacts', n(a.n), 'every contact in GHL_Contacts', T.deemph2),
      k('Originally valid fbclid', n(a.orig_valid), pc(a.orig_valid, a.n) + ' of contacts', T.deemph),
      k('Missing before recovery', n(a.missing_before), `${n(a.orig_missing)} blank + ${n(a.orig_invalid)} placeholder`, T.deemph2),
      k('Recovered from own URL', '+' + n(a.recovered), `written to the copy · ${n(a.recovered_pending)} pending`, T.kicker),
      k('Final valid fbclid', n(a.final_valid), 'in Copy of GHL_Contacts', T.accent),
      k('Remaining missing', n(a.remaining), `${n(a['no click ID in URLs'])} with no click ID in any URL`, T.deemph2),
      k('Initial coverage', pc(a.orig_valid, a.n), 'raw GHL_Contacts', T.deemph),
      k('Final coverage', pc(a.final_valid, a.n), 'Copy of GHL_Contacts', T.accent, 1),
      k('Improvement', pp(100 * a.final_valid / a.n, 100 * a.orig_valid / a.n), 'percentage points', T.accent, 1),
      k('Conflicts held for review', n(a['conflict held']), `+ ${n(a.existing_vs_url_conflict)} existing kept, URL names another click`, T.deemph2),
    ].join('');
    const bar = f => `<div class="rs-bar" role="img" aria-label="${pc(f.final_valid, f.n)} with a valid click ID"><i style="width:${(100 * f.orig_valid / f.n).toFixed(2)}%;background:${c.orig}"></i><i style="width:${(100 * f.recovered / f.n).toFixed(2)}%;background:${c.lp}"></i></div>`;
    const row = (label, f, cls) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${label}</th>${[a, L].map(f).join('')}</tr>`;
    const td = v => `<td class="r">${v}</td>`;
    const rows = [
      row('Contacts', f => td(n(f.n))),
      row('Originally valid fbclid', f => td(n(f.orig_valid))),
      row('Missing or invalid before', f => td(n(f.missing_before))),
      row('Recovered · written to the copy and read back', f => `<td class="r rs-lp">+${n(f.recovered_written)}</td>`),
      row('Recovered · proposed, not yet written', f => td(n(f.recovered_pending))),
      row('Final valid fbclid', f => td(`<b>${n(f.final_valid)}</b>`), 'rs-total'),
      row('Remaining missing', f => td(n(f.remaining))),
      row('Initial → final coverage', f => td(`${pc(f.orig_valid, f.n)} → <b>${pc(f.final_valid, f.n)}</b>`)),
      row('Improvement', f => td(pp(100 * f.final_valid / f.n, 100 * f.orig_valid / f.n))),
      row('Conflicts held (two click IDs in the URLs)', f => td(n(f['conflict held']))),
      row('Existing value kept, URL names another click', f => td(n(f.existing_vs_url_conflict))),
      row('', f => `<td style="min-width:150px">${bar(f)}</td>`),
    ].join('');
    return `
      <div class="card rs-cmp rs-fb">
        <div class="card-head"><div><p class="panel-num">Meta click ID · fbclid · all GHL contacts</p><h3>Click IDs recovered from each contact's own landing page</h3>
          <p class="sub">Population = all ${n(a.n)} GHL contacts, not only the ${n(L.n)} linked to Pipedrive deals; the subset is shown beside it. Originally valid = the raw <code>GHL_Contacts</code> tab, which stays untouched. A click ID is recovered only when the contact's own URL carries exactly one valid <code>fbclid</code>; existing values are never replaced and nothing is inferred from campaign, ad set or ad IDs.</p></div>
          <div class="legend rs-legend"><span><i style="background:${c.orig}"></i>Originally valid</span><span><i style="background:${c.lp}"></i>Recovered · written</span></div></div>
        <div class="kpis rs-kpis">${kp}</div>
        <div class="tbl-wrap"><table class="tbl rs-tbl rs-fbt"><thead><tr><th>fbclid</th><th class="r">All GHL contacts</th><th class="r">Linked to Pipedrive deals</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="small muted" style="margin:.7rem 0 0"><span class="pill rs-new">written · verified</span> ${n(a.recovered_written)} click IDs were written to <code>Copy of GHL_Contacts</code> (column S, plain text) on ${esc(F.written)} and read back cell by cell; no other cell changed. <span class="pill">proposed</span> ${n(a.recovered_pending)} click IDs await review. ${n(a.existing_vs_url_conflict)} contacts already had a valid click ID while their landing page names a different click: the existing value is kept and listed for review. ${n(a.recovered_shared)} recovered click IDs are shared with another contact (the raw data shows the same pattern) and are flagged in the private audit file. The campaign, ad set and ad recoveries above remain proposals, except the P001 contacts.</p>
      </div>`;
  }

  /* ------------------------------------------------------------ 1 + 2: KPIs and the before / after table */
  function results() {
    const el = AX.root('results'), T = AX.theme.tokens(), u = U(), N = u.n, c = u.levels.campaign, uu = UNIT[unit];
    const invalidNote = unit === 'deals' ? 'Pipedrive carried no Meta IDs on any deal'
      : `${n(u.orig.campaign['workflow ID'] || 0)} workflow IDs + ${n(u.orig.campaign.blank || 0)} blank`;
    const k = (label, v, sub, color, big) => `<div class="kpi${big ? ' kpi-big' : ''}" style="--k:${color}"><div class="kl">${label}</div><div class="kv">${v}</div>${sub ? `<div class="kp">${sub}</div>` : ''}</div>`;
    const kp = [
      k('Total records in scope', n(N), uu.src, T.deemph2),
      k('Valid attribution originally', n(c.orig), pc(c.orig, N) + ' of ' + uu.many, T.deemph),
      k('Missing or invalid originally', n(N - c.orig), invalidNote, T.deemph2),
      k('Recovered by previous methods', n(c.prev), unit === 'deals' ? `incl. ${n(R.deals.p001)} P001 deals validated by hand` : 'from the revised deal recovery', T.accent),
      k('Added by landing-page parsing', n(c.lp), 'proposed · awaiting review', T.kicker),
      k('Total attributed', n(c.final), 'valid Meta campaign ID', T.accent),
      k('Remaining unresolved', n(N - c.final), pc(N - c.final, N) + ' of ' + uu.many, T.deemph2),
      k('Initial coverage', pc(c.orig, N), 'campaign level', T.deemph),
      k('Final coverage', pc(c.final, N), 'campaign level', T.accent, 1),
      k('Improvement', pp(100 * c.final / N, 100 * c.orig / N), 'percentage points', T.accent, 1),
    ].join('');
    const rows = [...LV, 'complete'].map(key => {
      const l = u.levels[key];
      return `<tr${key === 'complete' ? ' class="rs-total"' : ''}><th scope="row">${LVL[key]}</th><td class="r">${n(l.orig)}</td><td class="r">${n(l.prev)}</td><td class="r rs-lp">${l.lp ? '+' + n(l.lp) : '0'}</td>
        <td class="r"><b>${n(l.final)}</b></td><td class="r">${n(l.n - l.final)}</td><td class="r"><b>${pc(l.final, l.n)}</b></td><td style="min-width:150px">${seg(T, l)}</td></tr>`;
    }).join('');
    el.innerHTML = `
      <p class="kicker">Meta ads attribution · 8 Dec 2026 snapshots · revised recovery + landing-page pass</p>
      <h1>${unit === 'deals' ? `From ${pc(c.orig, N)} to ${pc(c.final, N)} of Meta deals attributed to a campaign` : `From ${pc(c.orig, N)} to ${pc(c.final, N)} of linked GHL contacts carrying a valid campaign ID`}</h1>
      <p class="lede">${unit === 'deals'
        ? `None of the ${n(N)} paid-Meta deals carried a Meta ID in Pipedrive. Matching each deal to its GHL contact, Meta's object names and the landing-page URLs now attributes ${n(c.final)} of them to a campaign, ${n(u.levels.complete.final)} all the way to the individual ad.`
        : `Of the ${n(N)} GHL contacts behind those deals, ${n(c.orig)} had a valid Meta campaign ID in GHL; ${n(u.orig.campaign['workflow ID'] || 0)} held a GHL workflow ID instead, which is not a Meta ID. With the deal recovery and each contact's own landing page, ${n(c.final)} now have one.`}</p>
      <div class="rs-unit"><span class="small muted">Count</span><div id="rsUnit"></div><span class="small muted">${unit === 'deals' ? 'One row per Pipedrive deal. A contact with several deals counts once in the contact view.' : 'One row per GHL contact linked to at least one deal in scope: ' + n(R.deals.n) + ' deals → ' + n(N) + ' contacts (' + n(R.deals.n - R.deals.linked) + ' deals have no GHL contact; a few contacts have several deals).'}</span></div>
      <div class="kpis rs-kpis">${kp}</div>
      <div class="card rs-cmp">
        <div class="card-head"><div><p class="panel-num">Before and after · ${n(N)} ${uu.many}</p><h3>Attribution completeness by level</h3>
          <p class="sub">Originally valid = the IDs in the original extract (${unit === 'deals' ? 'Pipedrive Campaign_ID / AdSet_ID / Ad_ID' : 'GHL campaign_id / adset_id / ad_id; workflow IDs do not count'}), not any backfilled copy. Each later column counts only records the earlier columns had not covered, so the columns add up to Final valid.</p></div>
          <div class="legend rs-legend"><span><i style="background:${col(T).orig}"></i>Originally valid</span><span><i style="background:${col(T).prev}"></i>Previously recovered</span><span><i style="background:${col(T).lp}"></i>Landing page</span></div></div>
        <div class="tbl-wrap"><table class="tbl rs-tbl"><thead><tr><th>Attribution level</th><th class="r">Originally valid</th><th class="r">Previously recovered</th><th class="r">Landing page recovery</th><th class="r">Final valid</th><th class="r">Remaining missing</th><th class="r">Final coverage</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="small muted" style="margin:.7rem 0 0">${unit === 'deals'
          ? `Status: previously recovered = proposals of the revised recovery (High + Medium); the ${n(R.deals.p001)} deals of combination P001 were validated by hand and their contacts written to the GHL test copy. Landing page = new proposals, pending review. Nothing has been written to Pipedrive. Complete attribution = campaign, ad set and ad all valid and consistent.`
          : `Previously recovered = the deal recovery carried to the contact when the evidence came from that contact (or it was created within 24 h of the deal); ${n(R.contacts.p001_written)} of them (P001) are written and verified in the GHL test copy. Landing page = IDs in the contact's own landing-page URL, proposed. ${n(R.contacts.flags['workflow IDs replaced (campaign)'] || 0)} workflow IDs would be replaced by a Meta campaign ID.`}</p>
      </div>
      ${unit === 'contacts' ? fbclidCard(T) : ''}`;
    AX.seg(AX.$('#rsUnit'), [['deals', `Deals · ${n(R.deals.n)}`], ['contacts', `GHL contacts · ${n(R.contacts.n)}`]], unit, v => { unit = v; results(); gaps(); });
  }

  /* ------------------------------------------------------------ 3: methods and incremental contributions */
  function recovery() {
    const el = AX.root('recovery'), T = AX.theme.tokens(), Dd = R.deals, N = Dd.n, lp = Dd.lp;
    const kindLab = k => k === 'id' ? '<span class="pill">Exact ID</span>' : '<span class="pill">Inferred · names</span>';
    const stageLab = s => s === 'landing page' ? '<span class="pill rs-new">Landing page · new</span>' : '<span class="pill">Previous</span>';
    const tot = Dd.levels.campaign.final;
    const mrows = Dd.methods.map(([lab, kind, conf, src, v]) => `<tr${src === 'landing page' ? ' class="rs-hl"' : ''}><td>${esc(lab)}</td><td>${kindLab(kind)}</td><td>${esc(conf)}</td><td>${stageLab(src)}</td><td class="r"><b>${n(v)}</b></td><td class="r">${pc(v, N)}</td></tr>`).join('');
    const ch = {}; ['adset', 'ad'].forEach(l => Dd.child[l].forEach(([lab, kind, src, v]) => { const key = lab + '|' + kind + '|' + src; (ch[key] = ch[key] || { lab, kind, src })[l] = v; }));
    const crows = Object.values(ch).map(x => `<tr${x.src === 'landing page' ? ' class="rs-hl"' : ''}><td>${esc(x.lab)}</td><td>${kindLab(x.kind)}</td><td>${stageLab(x.src)}</td><td class="r">${n(x.adset || 0)}</td><td class="r">${n(x.ad || 0)}</td></tr>`).join('');
    const EV = [['Exact ID match', T.accent], ['Inferred match (names)', T.seq[3]], ['Conflicting evidence', T.bad], ['Held for review (evidence too weak)', T.kicker], ['Unrecoverable (no usable evidence)', T.deemph2]];
    const evBar = EV.map(([k, c]) => `<i style="width:${(100 * (Dd.evidence[k] || 0) / N).toFixed(2)}%;background:${c}" title="${esc(k)}: ${n(Dd.evidence[k] || 0)}"></i>`).join('');
    const evList = EV.map(([k, c]) => `<tr><td><i class="rs-dot" style="background:${c}"></i>${esc(k)}</td><td class="r"><b>${n(Dd.evidence[k] || 0)}</b></td><td class="r">${pc(Dd.evidence[k] || 0, N)}</td></tr>`).join('');
    const fb = k => Dd.fbclid[k] || 0, fbY = fb('fbclid|attributed') + fb('fbclid|not attributed'), fbN = fb('no fbclid|attributed') + fb('no fbclid|not attributed');
    const us = Dd.usable, gs = Dd.ghl_id_source, cf = lp.confirm, u = lp.urls, C = R.contacts;
    el.innerHTML = `
      <div class="sec-head"><p class="kicker">Recovery methods</p><h2>Each record counted once, under the method that recovered it</h2>
        <p class="lede">Methods are applied in order (original → previous recovery → landing page) and a record is credited only to the first method that covers it, so nothing is double-counted. Confidence and provenance stay on every record in the table further down.</p></div>
      <div class="grid g-73">
        <div class="card"><p class="panel-num">Campaign level · ${n(N)} deals</p><h3>${n(tot)} deals attributed to a campaign, by method</h3>
          <p class="sub">Exact ID = a Meta ID found in a URL or a contact field and checked against Meta. Inferred = a campaign name matched to Meta with timing proof.</p>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Method</th><th>Evidence</th><th>Confidence</th><th>Stage</th><th class="r">Deals</th><th class="r">of scope</th></tr></thead>
          <tbody>${mrows}<tr class="rs-total"><td colspan="4">Attributed to a campaign</td><td class="r"><b>${n(tot)}</b></td><td class="r">${pc(tot, N)}</td></tr></tbody></table></div>
          <h4 style="margin:1.1rem 0 .4rem">Ad set and ad, by method</h4>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Method</th><th>Evidence</th><th>Stage</th><th class="r">Ad sets</th><th class="r">Ads</th></tr></thead><tbody>${crows}
            <tr class="rs-total"><td colspan="3">Recovered</td><td class="r"><b>${n(Dd.levels.adset.final)}</b></td><td class="r"><b>${n(Dd.levels.ad.final)}</b></td></tr></tbody></table></div>
          <p class="small muted" style="margin:.6rem 0 0">The GHL contact IDs behind the previous recovery came mostly from landing pages already: ${n(gs['landing page'] || 0)} deals from the landing-page URL, ${n(gs['contact column'] || 0)} from the contact's ID columns, ${n(gs.both || 0)} from both.</p></div>
        <div class="grid" style="align-content:start">
          <div class="card"><p class="panel-num">Every deal once · campaign level</p><h3>Evidence profile</h3>
            <div class="rs-bar rs-bar-lg">${evBar}</div>
            <table class="tbl" style="margin-top:.6rem"><tbody>${evList}</tbody></table></div>
          <div class="card"><p class="panel-num">Click IDs · ${n(N)} deals</p><h3>An fbclid is not an attribution</h3>
            <table class="tbl"><thead><tr><th></th><th class="r">Attributed</th><th class="r">Not attributed</th><th class="r">Total</th></tr></thead><tbody>
              <tr><td>With fbclid</td><td class="r">${n(fb('fbclid|attributed'))}</td><td class="r">${n(fb('fbclid|not attributed'))}</td><td class="r"><b>${n(fbY)}</b></td></tr>
              <tr><td>Without fbclid</td><td class="r">${n(fb('no fbclid|attributed'))}</td><td class="r">${n(fb('no fbclid|not attributed'))}</td><td class="r"><b>${n(fbN)}</b></td></tr></tbody></table>
            <p class="small muted" style="margin:.5rem 0 0">${n(fb('fbclid|not attributed'))} deals carry a Meta click ID but no recoverable campaign; ${n(fb('no fbclid|attributed'))} are attributed without one. fbclid = in the deal's Referral URL, the contact's fbclid field or its landing page.</p></div>
          <div class="card"><p class="panel-num">Landing-page parameters · ${n(N)} deals</p><h3>Usable URLs</h3>
            <table class="tbl"><tbody><tr><td>Valid Meta IDs in a URL</td><td class="r"><b>${n(us['valid Meta IDs in a URL'] || 0)}</b></td></tr><tr><td>UTM names only</td><td class="r">${n(us['UTM names only'] || 0)}</td></tr><tr><td>No landing-page parameters</td><td class="r">${n(us['no landing-page parameters'] || 0)}</td></tr></tbody></table>
            <p class="small muted" style="margin:.5rem 0 0">URLs = the deal's Pipedrive Referral URL and its GHL contact's landing page.</p></div>
        </div>
      </div>
      <div class="grid g2" style="margin-top:1.1rem">
        <div class="card rs-find"><p class="panel-num">New · landing-page pass</p><h3>A "#" in ad names hid the IDs in ${n(u.pd_ids_repaired - u.pd_ids_notebook)} Pipedrive URLs</h3>
          <p>Ad names such as <em>Video Ad #1</em> were written into Pipedrive's Referral URL without encoding. A URL reader treats everything after "#" as a page anchor, so <code>utm_id</code>, <code>adset_id</code>, <code>ad_id</code> and <code>fbclid</code> were cut off. Reading the whole parameter string fixes it:</p>
          <table class="tbl"><tbody>
            <tr><td>Referral URLs with readable Meta IDs</td><td class="r">${n(u.pd_ids_notebook)} → <b>${n(u.pd_ids_repaired)}</b> of ${n(u.pd_urls)}</td></tr>
            <tr><td>Referral URLs with a readable fbclid</td><td class="r">${n(u.pd_fbclid_notebook)} → <b>${n(u.pd_fbclid_repaired)}</b></td></tr>
            <tr class="rs-hl"><td>Newly recovered (deterministic, High)</td><td class="r"><b>${n(Dd.levels.campaign.lp)}</b> campaigns · <b>${n(Dd.levels.adset.lp)}</b> ad sets · <b>${n(Dd.levels.ad.lp)}</b> ads</td></tr>
            <tr><td>Confirm an earlier proposal (same ID)</td><td class="r">${n(cf['campaign|agrees'] || 0)} · ${n(cf['adset|agrees'] || 0)} · ${n(cf['ad|agrees'] || 0)} &nbsp;<span class="pill gain">0 disagree</span></td></tr>
            <tr><td>Conflicting, held</td><td class="r">${n(lp.conflicts.campaign)} · ${n(lp.conflicts.adset)} · ${n(lp.conflicts.ad)}</td></tr>
            <tr><td>Parent not recovered, held</td><td class="r">${n(lp.held.campaign)} · ${n(lp.held.adset)} · ${n(lp.held.ad)}</td></tr></tbody></table>
          <p class="small muted" style="margin:.5rem 0 0">GHL landing pages are encoded correctly (${n(u.ghl_ids_notebook)} → ${n(u.ghl_ids_repaired)} of ${n(u.ghl_urls)} with IDs) and were already used by the previous recovery. Every earlier name-based proposal that a repaired URL can check (most from P001) agrees with the URL's ID.</p></div>
        <div class="card"><p class="panel-num">GHL contacts · ${n(C.n)} linked to the deals</p><h3>Each contact's own landing page</h3>
          <p class="sub">A contact's landing page is its own capture, so a Meta ID there is deterministic for the contact even when the deal's timing rules hold the deal back.</p>
          <table class="tbl"><tbody>
            <tr class="rs-hl"><td>Added from the contact's own landing page</td><td class="r"><b>${n(C.levels.campaign.lp)}</b> campaigns · <b>${n(C.levels.adset.lp)}</b> ad sets · <b>${n(C.levels.ad.lp)}</b> ads</td></tr>
            <tr><td>Previous recovery confirmed by the landing page</td><td class="r">${n(C.flags['previous confirmed by own landing page'] || 0)} &nbsp;<span class="pill gain">0 contradicted</span></td></tr>
            <tr><td>Workflow IDs replaced by a Meta campaign ID</td><td class="r">${n(C.flags['workflow IDs replaced (campaign)'] || 0)} of ${n(C.orig.campaign['workflow ID'] || 0)}</td></tr>
            <tr><td>Original GHL ID differs from the contact's landing page (kept, flagged)</td><td class="r">${n(C.flags['original contradicted by own landing page'] || 0)}</td></tr>
            <tr><td>All ${n(C.all_ghl.n)} GHL contacts: campaign missing or a workflow ID, landing page names one</td><td class="r">${n(C.all_ghl['missing campaign, own landing page names one'] || 0)}</td></tr></tbody></table></div>
      </div>`;
  }

  /* ------------------------------------------------------------ 4: what is left */
  function gaps() {
    const el = AX.root('gaps'), T = AX.theme.tokens(), Dd = R.deals, N = Dd.n;
    const block = l => {
      const list = Dd.gaps[l], tot = list.reduce((s, x) => s + x[1], 0), mx = Math.max(...list.map(x => x[1]));
      return `<div class="card"><p class="panel-num">${LVL[l]} · ${n(tot)} of ${n(N)} deals</p><h3>${pc(tot, N)} not recovered</h3>
        <table class="tbl rs-gap"><tbody>${list.map(([lab, v]) => `<tr><td>${esc(lab)}</td><td style="width:38%"><div class="rs-bar"><i style="width:${(100 * v / mx).toFixed(1)}%;background:${lab.startsWith('Conflict') ? T.bad : lab.startsWith('Parent') ? T.deemph : T.kicker}"></i></div></td><td class="r"><b>${n(v)}</b></td></tr>`).join('')}</tbody></table></div>`;
    };
    const C = R.contacts, cs = C.status;
    el.innerHTML = `
      <div class="sec-head"><p class="kicker">Remaining gaps</p><h2>What is still unattributed, and why</h2>
        <p class="lede">Most remaining deals have only a campaign <em>name</em> on the deal, a name Meta does not know, or evidence that contradicts itself. Ad sets and ads are mostly missing because their campaign is.</p></div>
      <div class="grid g3">${LV.map(block).join('')}</div>
      <div class="card" style="margin-top:1.1rem"><p class="panel-num">GHL contacts · ${n(C.n)}</p><h3>Contacts still without a valid ID</h3>
        <table class="tbl"><thead><tr><th>Level</th><th class="r">Missing</th><th class="r">Conflicting (held)</th><th class="r">Remaining</th><th class="r">of contacts</th></tr></thead><tbody>
        ${LV.map(l => { const m = cs[l].missing || 0, c = cs[l].conflict || 0; return `<tr><td>${LVL[l]}</td><td class="r">${n(m)}</td><td class="r">${n(c)}</td><td class="r"><b>${n(m + c)}</b></td><td class="r">${pc(m + c, C.n)}</td></tr>`; }).join('')}</tbody></table>
        <p class="small muted" style="margin:.5rem 0 0">Proposed landing-page recoveries (deals and contacts) are listed for review in a private workbook next to the source extracts; no source sheet has been changed.</p></div>`;
  }

  /* ------------------------------------------------------------ 5: every record, with provenance */
  const PAGE = 50;
  const st = { lvl: 'campaign', status: 'all', meth: 'all', conf: 'all', fb: 'all', lp: 'all', tm: 'all', q: '', page: 0 };
  const C_ = R.cols.reduce((o, c, i) => (o[c] = i, o), {});
  const dIdx = new Map(D.deals.map((r, i) => [r[AX.C.alias], i]));
  const LPU = ['none', 'UTM names only', 'Meta IDs'];
  function label(r, l) {
    const x = r[C_[l]], s = R.status[x[0]], m = x[0] === 1 || x[0] === 2 ? R.methods[x[1]] : R.reasons[x[1]];
    const ref = x[3] >= 0 ? AX.refLabel(l, x[3]) : null;
    return { s, m, conf: x[2], ref, kind: x[4] };
  }
  function filtered() {
    const q = st.q.trim().toLowerCase();
    return R.rows.filter(r => {
      const x = r[C_[st.lvl]];
      if (st.status !== 'all' && R.status[x[0]] !== st.status) return false;
      if (st.meth !== 'all' && (x[0] === 1 || x[0] === 2 ? R.methods[x[1]] : R.reasons[x[1]]) !== st.meth) return false;
      if (st.conf !== 'all' && x[2] !== st.conf) return false;
      if (st.fb !== 'all' && String(r[C_.fbclid]) !== st.fb) return false;
      if (st.lp !== 'all' && String(r[C_.lp]) !== st.lp) return false;
      if (st.tm !== 'all' && String(r[C_.timing]) !== st.tm) return false;
      if (q && !(r[C_.alias].toLowerCase().includes(q) || (C_.deal_id != null && String(r[C_.deal_id]).includes(q)) || String(r[C_.combo]).toLowerCase() === q)) return false;
      return true;
    });
  }
  const pillCls = s => s === 'landing page' ? 'pill rs-new' : s === 'previous' || s === 'original' ? 'pill gain' : s === 'conflict' ? 'pill loss' : 'pill';
  function cell(r, l) {
    const x = label(r, l);
    const id = x.ref ? `<div class="mono small">${esc(AX.isPrivate && x.ref.id ? x.ref.id : x.ref.alias)}</div>` : '';
    return `<td><span class="${pillCls(x.s)}">${esc(x.s)}</span>${x.conf && x.conf !== '–' ? ` <span class="small muted">${esc(x.conf)}</span>` : ''}<div class="small muted">${esc(x.m)}</div>${id}</td>`;
  }
  function records() {
    const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PAGE));
    st.page = Math.min(st.page, pages - 1);
    AX.$('#auCount').textContent = `${n(list.length)} of ${n(R.rows.length)} deals`;
    AX.$('#auBody').innerHTML = list.slice(st.page * PAGE, st.page * PAGE + PAGE).map(r => `<tr class="click" data-a="${esc(r[C_.alias])}">
      <td class="mono">${esc(C_.deal_id != null ? r[C_.deal_id] : r[C_.alias])}${r[C_.won] ? ' <span class="pill gain">won</span>' : ''}</td><td>${esc(r[C_.month])}</td><td>${esc(R.timing[r[C_.timing]])}</td>
      <td>${r[C_.fbclid] ? 'yes' : '–'}</td><td>${LPU[r[C_.lp]]}</td>${LV.map(l => cell(r, l)).join('')}<td class="mono">${esc(r[C_.combo])}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">No deals match these filters.</td></tr>';
    AX.$('#auPager').innerHTML = `<button class="btn" data-p="-1" ${st.page ? '' : 'disabled'}>‹ Previous</button><span>${st.page + 1} / ${pages}</span><button class="btn" data-p="1" ${st.page < pages - 1 ? '' : 'disabled'}>Next ›</button>`;
  }
  function methOptions() {
    const vals = new Set(R.rows.map(r => { const x = r[C_[st.lvl]]; return x[0] === 1 || x[0] === 2 ? R.methods[x[1]] : R.reasons[x[1]]; }));
    AX.$('#auMeth').innerHTML = '<option value="all">Any method or reason</option>' + [...vals].sort().map(v => `<option${v === st.meth ? ' selected' : ''}>${esc(v)}</option>`).join('');
  }
  function csv() {
    const head = ['deal', 'month', 'won', 'contact_timing', 'fbclid', 'landing_page_params', 'combination'];
    LV.forEach(l => head.push(l + '_status', l + '_method_or_reason', l + '_confidence', l + '_evidence', l + '_id'));
    const lines = [head.join(',')].concat(filtered().map(r => {
      const v = [C_.deal_id != null ? r[C_.deal_id] : r[C_.alias], r[C_.month], r[C_.won], R.timing[r[C_.timing]], r[C_.fbclid], LPU[r[C_.lp]], r[C_.combo]];
      LV.forEach(l => { const x = label(r, l); v.push(x.s, x.m, x.conf, x.kind === 'id' ? 'exact ID' : x.kind === 'name' ? 'inferred (names)' : '', x.ref ? (AX.isPrivate && x.ref.id ? x.ref.id : x.ref.alias) : ''); });
      return v.map(s => /[",\n]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : s).join(',');
    }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = 'attribution-records-' + st.lvl + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function audit() {
    const el = AX.root('audit');
    const opt = (id, items, lab) => `<select class="select" id="${id}" aria-label="${lab}">${items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>`;
    el.innerHTML = `
      <div class="sec-head"><p class="kicker">Records</p><h2>Every deal, its result and its provenance</h2>
        <p class="lede">Filter by level, outcome, method, confidence or evidence. ${AX.isPrivate ? 'Private build: Pipedrive deal numbers and real Meta IDs.' : 'Public build: stable aliases replace deal numbers and Meta IDs; no e-mails, contact IDs or URLs.'} Click a deal for its full evidence path.</p></div>
      <div class="card">
        <div class="rec-tools">
          ${opt('auLvl', [['campaign', 'Filter on: Campaign'], ['adset', 'Filter on: Ad set'], ['ad', 'Filter on: Ad']], 'Level to filter on')}
          ${opt('auStatus', [['all', 'Any outcome'], ...R.status.map(s => [s, s[0].toUpperCase() + s.slice(1)])], 'Outcome')}
          <select class="select" id="auMeth" aria-label="Method or reason"></select>
          ${opt('auConf', [['all', 'Any confidence'], ['High', 'High'], ['Medium', 'Medium']], 'Confidence')}
          ${opt('auFb', [['all', 'fbclid: any'], ['1', 'With fbclid'], ['0', 'Without fbclid']], 'fbclid')}
          ${opt('auLp', [['all', 'Landing page: any'], ['2', 'URL has Meta IDs'], ['1', 'URL has UTM names only'], ['0', 'No URL parameters']], 'Landing page parameters')}
          ${opt('auTm', [['all', 'Contact timing: any'], ...R.timing.map((t, i) => [String(i), 'Contact ' + t])], 'Contact timing')}
          <input class="search" id="auQ" placeholder="${C_.deal_id != null ? 'Deal ID, alias' : 'Deal alias'} or combination (P001)" aria-label="Search deals">
          <button class="btn" id="auCsv" type="button">Download CSV</button>
          <span class="count" id="auCount"></span></div>
        <div class="tbl-wrap"><table class="tbl rs-rec"><thead><tr><th>Deal</th><th>Created</th><th>Contact</th><th>fbclid</th><th>Landing page</th><th>Campaign</th><th>Ad set</th><th>Ad</th><th>Combination</th></tr></thead><tbody id="auBody"></tbody></table></div>
        <div class="pager" id="auPager"></div></div>`;
    const bind = (id, key, after) => AX.$('#' + id).addEventListener('change', e => { st[key] = e.target.value; st.page = 0; if (after) after(); records(); });
    bind('auLvl', 'lvl', () => { st.meth = 'all'; methOptions(); }); bind('auStatus', 'status'); bind('auMeth', 'meth'); bind('auConf', 'conf'); bind('auFb', 'fb'); bind('auLp', 'lp'); bind('auTm', 'tm');
    AX.$('#auQ').addEventListener('input', e => { st.q = e.target.value; st.page = 0; records(); });
    AX.$('#auCsv').addEventListener('click', csv);
    AX.$('#auPager').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { st.page += +b.dataset.p; records(); } });
    AX.$('#auBody').addEventListener('click', e => { const tr = e.target.closest('tr[data-a]'); if (!tr) return; const i = dIdx.get(tr.dataset.a); if (i != null) AX.inspect(i); });
    methOptions(); records();
  }

  AX.renderResults = function () { results(); };
  AX.renderRecovery = recovery;
  AX.renderGaps = gaps;
  AX.renderAudit = audit;
  AX.renderTechnical = function () {
    AX.root('technical').innerHTML = `<div class="sec-head"><p class="kicker">Technical methodology and tutorial</p><h2>How the recovery works, step by step</h2>
      <p class="lede">The sections below document the investigation in full: the interactive tutorial (reproduce and validate every rule on the raw sheets), the systems and evidence paths, the scenario simulator, findings, roadmap and the definitions and reconciliation checks.</p>
      <div class="chips">${[['tutorial', 'Tutorial'], ['overview', 'Investigation overview'], ['systems', 'Systems'], ['journey', 'Journey'], ['connections', 'Connections'], ['simulator', 'Simulator'], ['findings', 'Findings'], ['roadmap', 'Roadmap'], ['method', 'Method & checks']].map(([h, t]) => `<a class="chip" href="#${h}">${t}</a>`).join('')}
      <span class="chip ok">${R.checks.filter(c => c.ok).length}/${R.checks.length} results checks pass</span></div></div>`;
  };
  AX.on('theme', () => { results(); recovery(); gaps(); });
})();
