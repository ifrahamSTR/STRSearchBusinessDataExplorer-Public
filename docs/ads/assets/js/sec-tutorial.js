/* 00 · Understanding the data — interactive tutorial. Collapsed by default; the tutorial's data and code
   load only when it is opened. Flow: Learn (data + method) → Reproduce (original sheets, filter recipes)
   → Validate (cases, every observed combination, notebook figures) → Experiment (policies on every deal)
   → Decide (copyable recommendation). Every replay uses tut-engine.js, verified against the notebook on all
   deals at build time; every recipe count was computed from the raw workbooks (tut_sheets.py). */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, esc = AX.esc;
  const T = AX.TUT = AX.TUT || {};
  const CH = [
    { k: 'learn', t: 'Learn', s: 'The data, then the method, step by step' },
    { k: 'reproduce', t: 'Reproduce', s: 'Filter the original sheets yourself' },
    { k: 'validate', t: 'Validate', s: 'Every observed combination: evidence, filters, examples, your call' },
    { k: 'experiment', t: 'Experiment', s: 'Change a rule, see which deals move' },
    { k: 'decide', t: 'Decide', s: 'What to recommend, investigate, improve' },
  ];
  const st = { open: false, loaded: false, mode: 'guided', ch: 0, seen: new Set([0]), learn: 'data', val: 'patterns', go: null };

  /* ---------------------------------------------------------------- banner (always rendered) */
  AX.renderTutorial = function () {
    const el = AX.root('tutorial');
    const nb = D.NB;
    el.innerHTML = `<div class="tut-banner" id="tutBanner">
      <div class="tb-text"><p class="kicker">00 · Start here</p><h2>Understanding the data <span>— interactive tutorial</span></h2>
        <p class="lede">Learn the data and the attribution method, reproduce every finding from the original Google Sheets, check it against the notebook, change the assumptions, and leave with a defensible recommendation. Real, pseudonymised deals; raw rows stay on your computer.</p>
        <div class="tb-actions"><button class="btn primary" data-t="guided">Start the guided tour</button><button class="btn" data-t="free">Explore freely</button><span class="muted small" id="tutLoad"></span></div></div>
      <ol class="tb-chapters">${CH.map((c, i) => `<li><button type="button" data-t="free" data-ch="${i}"><i>${i + 1}</i><b>${c.t}</b><span>${c.s}</span></button></li>`).join('')}</ol>
      <div class="tb-facts"><span><b>3</b> source workbooks</span><span><b>${AX.n(nb.sources.pd_deals)}</b> deals · <b>${AX.n(nb.sources.ghl_contacts)}</b> contacts · <b>${AX.n(nb.sources.meta_ads)}</b> ads</span><span>filter recipes on the <b>original</b> sheets</span><span>rule replay = notebook on <b>every</b> deal</span></div>
    </div><div class="tut-body" id="tutBody" hidden></div>`;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-t]'); if (!b || !el.querySelector('#tutBanner').contains(b)) return;
      open(b.dataset.t, b.dataset.ch != null ? +b.dataset.ch : 0);
    });
    if (location.hash === '#tutorial') open('guided', 0);
    const nav = document.querySelector('.site-nav a[href="#tutorial"]');
    if (nav) nav.addEventListener('click', () => { if (!st.open) open('guided', 0); });
  };

  function loadScripts(list) {
    return list.reduce((p, src) => p.then(() => new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.body.append(s);
    })), Promise.resolve());
  }
  function open(mode, ch) {
    st.mode = mode; st.ch = ch || 0; st.open = true;
    const body = document.getElementById('tutBody'), banner = document.getElementById('tutBanner');
    banner.classList.add('is-open');
    const go = () => { body.hidden = false; build(); document.getElementById('tutorial').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (st.loaded) return go();
    document.getElementById('tutLoad').textContent = 'Loading the tutorial…';
    loadScripts(['data/tutorial-data.js', 'assets/js/tut-engine.js', 'assets/js/tut-viewer.js', 'assets/js/tut-sheets.js', 'data/tutorial-validate.js', 'assets/js/tut-validate.js']).then(() => {
      T.data = window.ADS_TUT;
      T.E = window.ADS_TUT_ENGINE(D.refs, T.data.ts);
      T.TS.byId = Object.fromEntries(T.data.recipes.map(r => [r.id, r]));
      T.onReproduce = (alias, meta) => goReproduce({ deal: alias, title: meta && meta.title });
      T.TS.restore();
      // the published examples are replayed again here: the browser engine must equal the notebook
      const ids = Object.keys(T.data.recs);
      T.browserParity = { n: ids.length, bad: ids.filter(a => T.E.parity(T.data.recs[a], T.E.run(T.data.recs[a])).length) };
      st.loaded = true; document.getElementById('tutLoad').textContent = '';
      go();
    }).catch(err => { document.getElementById('tutLoad').textContent = err.message; console.error(err); });
  }
  function close() {
    st.open = false;
    document.getElementById('tutBody').hidden = true;
    document.getElementById('tutBanner').classList.remove('is-open');
    document.getElementById('tutorial').scrollIntoView({ block: 'start' });
  }
  AX.openTutorial = open;

  /* ---------------------------------------------------------------- shell */
  function build() {
    const body = document.getElementById('tutBody');
    const par = T.data.parity;
    body.innerHTML = `<div class="tut-bar">
        <div class="seg" id="tutMode"></div>
        <nav class="tut-tabs" role="tablist">${CH.map((c, i) => `<button role="tab" data-ch="${i}" aria-selected="${i === st.ch}"><i>${i + 1}</i>${c.t}</button>`).join('')}</nav>
        <button class="btn sm" data-a="close" title="Collapse the tutorial">Collapse ▴</button></div>
      <div class="tut-prog" aria-hidden="true"><span style="width:${(100 * (st.ch + 1) / CH.length).toFixed(0)}%"></span></div>
      <div class="tut-verify"><span class="okc">✓</span> Rule replay identical to the notebook on <b>${AX.n(par.deals_identical)}</b> of ${AX.n(par.deals)} deals (${AX.n(par.field_decisions_identical)} of ${AX.n(par.field_decisions)} field decisions); re-checked in your browser on the ${T.browserParity.n} published example deals${T.browserParity.bad.length ? ` — <b class="bad">${T.browserParity.bad.length} differ</b>` : ' ✓'}. <b>${T.data.recipes.filter(r => r.nb).length}</b> notebook figures reproduced from the raw workbooks. <span class="tut-local"></span></div>
      ${T.legend()}
      <div class="tut-ch" id="tutCh"></div>
      <div class="tut-foot" id="tutFoot"></div>`;
    AX.seg(body.querySelector('#tutMode'), [['guided', 'Guided'], ['free', 'Free exploration']], st.mode, v => { st.mode = v; chapter(st.ch); });
    body.onclick = e => {
      const b = e.target.closest('[data-ch],[data-a]'); if (!b || !body.contains(b)) return;
      if (b.closest('.tview')) return;
      if (b.dataset.a === 'close') return close();
      if (b.dataset.ch != null && b.closest('.tut-tabs, .tut-foot, .goto')) chapter(+b.dataset.ch);
    };
    chapter(st.ch);
  }
  function chapter(i) {
    st.ch = i; st.seen.add(i);
    const body = document.getElementById('tutBody');
    body.querySelectorAll('.tut-tabs button').forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.classList.toggle('seen', st.seen.has(j)); });
    body.querySelector('.tut-prog span').style.width = (100 * (i + 1) / CH.length).toFixed(0) + '%';
    const el = body.querySelector('#tutCh');
    el.innerHTML = '';
    ({ learn: chLearn, reproduce: chReproduce, validate: chValidate, experiment: chExperiment, decide: chDecide })[CH[i].k](el);
    body.querySelector('#tutFoot').innerHTML = `${i > 0 ? `<button class="btn" data-ch="${i - 1}">← ${CH[i - 1].t}</button>` : '<span></span>'}
      <span class="muted small">${st.mode === 'guided' ? `Chapter ${i + 1} of ${CH.length}` : 'Free exploration: jump to any chapter above'}</span>
      ${i < CH.length - 1 ? `<button class="btn primary" data-ch="${i + 1}">${CH[i + 1].t} →</button>` : `<a class="btn primary" href="#simulator">Open the scenario simulator ↓</a>`}`;
  }
  /* cross-chapter jump into Reproduce: {recipe} | {deal} | {book, sheet} */
  function goReproduce(go) {
    st.go = go;
    chapter(CH.findIndex(c => c.k === 'reproduce'));
    document.getElementById('tutorial').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  T.goReproduce = goReproduce;
  const guided = () => st.mode === 'guided';
  const intro = (title, text) => `<div class="ch-intro"><h3>${title}</h3><p>${text}</p></div>`;

  /* ================================================================ 1 · SOURCES */
  function chSources(el) {
    const S = T.data.sources, nb = D.NB;
    el.innerHTML = intro('Three workbooks that were never designed to be joined',
      'Meta knows which ads exist; GHL knows who filled in a form and the link they arrived on; Pipedrive knows the sales opportunity. Attribution means stitching these together — and no single field connects all three.') +
      `<div class="wb3">${[
        ['meta', 'Meta Object Lookups', `${nb.sources.meta_campaigns} campaigns · ${nb.sources.meta_adsets_listed} ad sets listed · ${AX.n(nb.sources.meta_ads)} ads`, 'Which campaigns, ad sets and ads exist; their IDs, names, parents and creation dates.', 'Nothing about people, clicks or deals. 103 ad sets appear only through their ads (no name, no date).'],
        ['ghl', 'GHL Contacts', `${AX.n(nb.sources.ghl_contacts)} contacts · ${AX.n(nb.population.ghl_paid_meta)} paid Meta`, 'Who filled in a form, when, with which UTM tags, and the landing URL (often with IDs and the click ID).', 'Only the contact\'s first touch. Does not know about deals; its contact ID is never stored in Pipedrive.'],
        ['pd', 'Pipedrive Deals', `${AX.n(nb.sources.pd_deals)} deals · ${AX.n(AX.N)} paid Meta`, 'The sales opportunity: person e-mail, created time, outcome, UTM names copied from the lead.', 'Every Meta ID field is empty. Names, not IDs; a bare referral URL on 474 deals.']]
        .map(([k, n, c, knows, not]) => `<div class="wb ${k}"><div class="wb-h"><span class="sysdot ${k}"></span><b>${n}</b></div><div class="wb-c">${c}</div><p><b>Knows</b> ${knows}</p><p><b>Does not know</b> ${not}</p><button class="btn sm wb-open" data-wb="${k}">Open the workbook →</button></div>`).join('')}</div>
      <div class="card tcard"><div class="card-head"><div><h3>How the systems connect</h3><p class="sub">Build the picture one layer at a time. Solid = a stored ID; dashed = an inferred link; red = a link that does not exist.</p></div>
        <div class="card-tools"><span class="relnav"></span></div></div><div class="reldiag"></div><p class="relnote"></p></div>
      <div class="card tcard"><div class="card-head"><div><h3>Inside the tables</h3><p class="sub">The columns that matter, how complete they are, and sanitised example rows. Click a column to see what it means and where it appears.</p></div><div class="card-tools"><span class="tblseg"></span></div></div>
        <div class="tblx"><div class="tblx-cols"></div><div class="tblx-side"><div class="tblx-def"></div><div class="tblx-rows"></div></div></div></div>
      <div class="grid g2 tcard2">
        <div class="card"><h3>Campaign, ad set, ad, click, contact, deal</h3><p class="sub">Six different things, at six different grains.</p><div class="grains"></div></div>
        <div class="card"><h3>Why the person is not the click</h3><p class="sub">A unique e-mail finds the right <b>person</b>. It does not say which of that person's ad clicks produced the deal.</p><div class="personclick"></div>
          <details class="more"><summary>Keys, joins and cardinality</summary><div class="more-body">${keysTable()}</div></details></div>
      </div>
      <details class="card tcard glossary"><summary><h3 style="display:inline">Glossary</h3> <span class="muted small">— ${GLOSSARY.length} terms</span></summary><input type="search" class="gl-q" placeholder="Filter terms…" aria-label="Filter glossary"><dl class="gl"></dl></details>`;
    el.querySelector('.wb3').addEventListener('click', e => { const b = e.target.closest('[data-wb]'); if (b) goReproduce({ book: b.dataset.wb, sheet: { meta: 'Campaigns', ghl: 'GHL_Contacts', pd: 'Pipedrive_Deals' }[b.dataset.wb] }); });
    relDiagram(el.querySelector('.reldiag'), el.querySelector('.relnav'), el.querySelector('.relnote'));
    tableExplorer(el);
    grains(el.querySelector('.grains'));
    personClick(el.querySelector('.personclick'));
    const gl = el.querySelector('.gl'), q = el.querySelector('.gl-q');
    const drawGl = () => { const s = q.value.trim().toLowerCase(); gl.innerHTML = GLOSSARY.filter(([t, d]) => !s || (t + d).toLowerCase().includes(s)).map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join(''); };
    q.addEventListener('input', drawGl); drawGl();
  }

  const GLOSSARY = [
    ['Campaign', 'Top of Meta\'s hierarchy: an objective and budget envelope. 41 in the lookups.'],
    ['Ad set', 'Audience, placement and budget inside one campaign. 203 known (100 listed + 103 only seen through their ads).'],
    ['Ad', 'The creative a person actually saw and clicked, inside one ad set. 1,349.'],
    ['Meta ID', 'A stable 17-digit identifier. Unlike names, never reused or renamed.'],
    ['fbclid / click ID', 'A token Meta appends to the link on each ad click. Identifies a click (a session), not a person or an ad.'],
    ['UTM tags', 'utm_source / medium / campaign / content / term labels added to ad links; mostly names, sometimes IDs.'],
    ['utm_id, h_ad_id, fbc_id', 'URL parameters that carry the campaign, ad and ad set IDs on this account\'s links.'],
    ['Landing URL', 'The full address a visitor arrived on, stored by GHL. Its query string is the richest evidence.'],
    ['Referral URL', 'A Pipedrive field: mostly a bare referrer (facebook.com), occasionally the full landing URL.'],
    ['GHL contact', 'A person in Go High Level (the form / CRM layer), keyed by contact ID, matched to deals by e-mail.'],
    ['Deal', 'A Pipedrive sales opportunity for a person. The record the backfill would update.'],
    ['Working population', `The ${AX.n(AX.N)} deals marked paid Meta by UTM source/medium or CRM source.`],
    ['Unique e-mail match', 'A deal is linked to a contact only when exactly one GHL contact has the same (trimmed, lower-cased) e-mail.'],
    ['Primary key', 'The column that identifies a row uniquely (campaign_id, Contact Id, Deal_ID).'],
    ['Foreign key', 'A column pointing at another table\'s key (an ad\'s adset_id, an ad set\'s campaign_id).'],
    ['Parent recovery', 'Deriving the ad set and campaign from an ad ID (or the campaign from an ad set ID) through the Meta hierarchy.'],
    ['Exact name match', 'Matching a deal\'s campaign name to a Meta campaign after trimming + lower-casing, using current and historical names. Kept only if the name maps to one ID.'],
    ['Reused name', 'A name used by several campaigns (or ad sets / ads). Carries no identifying information on its own.'],
    ['Temporal validation', 'Rejecting a candidate created after the deal: it cannot have produced the deal.'],
    ['One-day window', 'Contact created 0–1 day before the deal: the notebook\'s condition for treating contact evidence as this deal\'s click.'],
    ['Cross-source conflict', 'Two sources point to different campaigns. Nothing is assigned; held for review.'],
    ['Internal conflict', 'One system holds two different IDs for the same level. That system\'s evidence is unusable.'],
    ['Hierarchy restriction', 'Searching ad set names only inside the recovered campaign, and ad names only inside the recovered ad set.'],
    ['Tier', 'High / Medium / Review / Unresolved: the notebook\'s rule-based grade. Not a probability.'],
    ['Guardrail', 'A 6.2 rule a candidate must pass to be proposed (date known, compatible parent, no conflict, …).'],
    ['Proposed', 'Would be written if approved. All 5,702 proposals are pending; 0 were written.'],
    ['Hold', 'A candidate exists but is not proposed. It stays in the review package.'],
    ['Fuzzy / bottom-up suggestion', 'Review-only hints (string similarity, reverse hierarchy). Never accepted as IDs; similarity is not a probability.'],
  ];

  function keysTable() {
    return `<table class="tbl"><thead><tr><th>From</th><th>To</th><th>Join</th><th>Cardinality</th><th>Strength</th></tr></thead><tbody>
      <tr><td>Ad</td><td>Ad set</td><td>adset_id</td><td>many → 1</td><td>exact</td></tr>
      <tr><td>Ad set</td><td>Campaign</td><td>campaign_id</td><td>many → 1</td><td>exact</td></tr>
      <tr><td>Click</td><td>Ad</td><td>URL IDs (h_ad_id …)</td><td>many → 1</td><td>exact when present</td></tr>
      <tr><td>Contact</td><td>Click</td><td>fbclid / landing URL</td><td>1 → first click only</td><td>observed, but one touch</td></tr>
      <tr><td>Deal</td><td>Contact</td><td>e-mail (unique)</td><td>many → 1</td><td>person-level</td></tr>
      <tr><td>Deal</td><td>Campaign</td><td>UTM_Campaign name</td><td>many → many</td><td>weak: names repeat</td></tr>
      <tr><td>Deal</td><td>Contact</td><td>GHL ID</td><td>–</td><td><b class="bad">never filled</b></td></tr></tbody></table>`;
  }

  /* progressive relationship diagram */
  function relDiagram(host, nav, note) {
    const steps = [
      ['Meta hierarchy', 'Every ad sits in one ad set, every ad set in one campaign. IDs are stable; names are not.'],
      ['A click on an ad', 'Clicking an ad opens the landing page with tracking parameters: utm_* names, often utm_id / fbc_id / h_ad_id, and a fresh fbclid.'],
      ['The form → GHL', 'Filling in the form creates (or updates) a GHL contact that stores the UTM tags and the landing URL.'],
      ['The deal → Pipedrive', 'A Pipedrive deal is created for the person. It copies UTM names and the e-mail — but none of the IDs.'],
      ['What we can join', 'Recovery has to go around: deal → (e-mail) → contact → (URL IDs) → Meta, or deal → (name) → campaign. The direct link (GHL ID on the deal) does not exist.'],
    ];
    let k = guided() ? 0 : steps.length - 1;
    const W = 1000, H = 300;
    const box = (x, y, w, h, t, sub, cls) => `<g class="rb ${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text x="${x + 12}" y="${y + 22}" class="t">${t}</text>${sub ? `<text x="${x + 12}" y="${y + 40}" class="s">${sub}</text>` : ''}</g>`;
    const draw = () => {
      const on = i => k >= i ? 'on' : 'off';
      host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Relationship diagram, step ${k + 1}">
        <g class="lyr ${on(0)}">${box(20, 20, 220, 56, 'Campaign', 'campaign_id · name · created', 'meta')}${box(40, 100, 200, 56, 'Ad set', 'adset_id → campaign_id', 'meta')}${box(60, 180, 180, 56, 'Ad', 'ad_id → adset_id', 'meta')}
          <path class="lk obs" d="M60,76 L60,100"/><path class="lk obs" d="M80,156 L80,180"/><text class="lt" x="70" y="92">1 → many</text><text class="lt" x="90" y="172">1 → many</text></g>
        <g class="lyr ${on(1)}">${box(300, 180, 200, 76, 'Click → landing page', 'utm_* · utm_id · h_ad_id', 'web')}<text class="s2" x="312" y="248">fbclid (one per click)</text><path class="lk obs" d="M240,208 L300,208"/></g>
        <g class="lyr ${on(2)}">${box(560, 180, 190, 76, 'GHL contact', 'e-mail · created · UTM', 'ghl')}<text class="s2" x="572" y="248">landing_page · fbclid</text><path class="lk obs" d="M500,218 L560,218"/></g>
        <g class="lyr ${on(3)}">${box(800, 180, 180, 76, 'Pipedrive deal', 'e-mail · created', 'pd')}<text class="s2" x="812" y="248">UTM names · IDs empty</text><path class="lk inf" d="M750,212 L800,212"/><text class="lt" x="752" y="204">e-mail</text></g>
        <g class="lyr ${on(4)}"><path class="lk inf" d="M655,180 C655,110 400,40 240,46"/><text class="lt b" x="420" y="78">IDs from the landing URL (via the contact)</text>
          <path class="lk name" d="M890,180 C890,90 600,20 240,34"/><text class="lt b" x="700" y="58">campaign name (exact match, can be ambiguous)</text>
          <path class="lk miss" d="M890,256 C890,292 655,292 655,256"/><text class="lt bad" x="700" y="296">GHL ID on the deal: never stored</text></g>
      </svg>`;
      nav.innerHTML = steps.map((s, i) => `<button class="btn sm ${i === k ? 'primary' : ''}" data-r="${i}">${i + 1}</button>`).join('') + (k < steps.length - 1 ? `<button class="btn sm" data-r="${k + 1}">Next layer →</button>` : '');
      note.innerHTML = `<b>${k + 1}. ${steps[k][0]}.</b> ${steps[k][1]}`;
    };
    nav.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { k = +b.dataset.r; draw(); } });
    draw();
  }

  function tableExplorer(el) {
    const S = T.data.sources;
    const tables = S.meta.concat(S.ghl, S.pd);
    let ti = 4, ci = 6;
    const seg = el.querySelector('.tblseg');
    AX.seg(seg, tables.map((t, i) => [String(i), t.name]), String(ti), v => { ti = +v; ci = 0; draw(); });
    const ROLE = { pk: 'PK', fk: 'FK', key: 'join key', name: 'name', id: 'Meta ID', click: 'click ID', url: 'URL', date: 'date', filter: 'filter', target: 'target', attr: 'attribute' };
    const cases = S.samples.cases.map(a => T.data.recs[a]).filter(Boolean);
    function sampleRows(t) {
      const cell = (v, R) => {
        if (v == null) return '<span class="vmiss">empty</span>';
        if (typeof v === 'string') return esc(v.length > 46 ? v.slice(0, 46) + '…' : v);
        if (v.r) { const r = v.r[0] === 'campaign' ? AX.camp(v.r[1]) : v.r[0] === 'adset' ? AX.adset(v.r[1]) : AX.ad(v.r[1]); return `<span class="rchip mini"><b>${esc(r[0])}</b></span>`; }
        if (v.k) return `<span class="kchip">click ${esc(v.k)}</span>`;
        if (v.u != null) { const U = R.urls[v.u]; return `<span class="vurl">${esc(U.h)}${U.p.length ? '?' + U.p.map(p => esc(p[0])).slice(0, 4).join('&') + (U.p.length > 4 ? '…' : '') : ''}</span>`; }
        if (v.m) return `<span class="vmask">${esc(v.m)}</span>`;
        return '';
      };
      if (t.name === 'Campaigns') return { cols: ['campaign_id', 'name', 'created_time', 'effective_status', 'objective'], rows: S.samples.camp.map(r => [`<span class="rchip mini"><b>${r[0]}</b></span>`, esc(r[1]), r[2], r[3], esc(AX.camp(D.refs.camp.findIndex(c => c[0] === r[0]))[4] || '')]) };
      if (t.name === 'Ad_Sets') { const ids = uniqDefined(cases.map(R => R.act.cand[1])).slice(0, 3); return { cols: ['adset_id', 'campaign_id', 'name', 'created_time'], rows: ids.map(i => { const r = AX.adset(i); return [`<span class="rchip mini"><b>${r[0]}</b></span>`, `<span class="rchip mini"><b>${AX.camp(r[2])[0]}</b></span>`, esc(r[1] || '—'), (T.data.ts.adset[i] || '—').slice(0, 10)]; }) }; }
      if (t.name === 'Ads') { const ids = uniqDefined(cases.map(R => R.act.cand[2])).slice(0, 3); return { cols: ['id', 'adset_id', 'campaign_id', 'name', 'created_time'], rows: ids.map(i => { const r = AX.ad(i), s = AX.adset(r[2]); return [`<span class="rchip mini"><b>${r[0]}</b></span>`, `<span class="rchip mini"><b>${s[0]}</b></span>`, `<span class="rchip mini"><b>${AX.camp(s[2])[0]}</b></span>`, esc(r[1]), (T.data.ts.ad[i] || '').slice(0, 10)]; }) }; }
      if (t.name === 'GHL_Contacts') { const cs = cases.filter(R => R.g); const cols = ['Email', 'Created', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'campaign_id', 'adset_id', 'ad_id', 'fbclid', 'landing_page'];
        return { cols, rows: cs.map(R => cols.map(c => c === 'Email' ? '<span class="vmask">hidden</span>' : c === 'Created' ? T.dd(R.g.t) : cell(R.g.f[c], R))) }; }
      const cols = ['Deal_ID', 'Deal_Created_At_EST', 'pd_primary_email', 'UTM_Source', 'UTM_Medium', 'PD_Source', 'UTM_Campaign', 'UTM_Content', 'Keyword', 'Campaign_ID', 'AdSet_ID', 'Ad_ID', 'Click_ID', 'Referral URL', 'GHL ID'];
      return { cols, rows: cases.map(R => cols.map(c => c === 'Deal_ID' ? `<b>${esc(R.a)}</b>` : c === 'Deal_Created_At_EST' ? T.dd(R.t) : c === 'pd_primary_email' ? '<span class="vmask">hidden</span>' : cell(R.pd.f[c], R))) };
    }
    function draw() {
      const t = tables[ti];
      const sub = t.sub;
      el.querySelector('.tblx-cols').innerHTML = `<div class="tx-h"><b>${esc(t.name)}</b> · ${AX.n(t.rows)} rows${sub ? ` · ${AX.n(sub[1])} ${esc(sub[0])}` : ''}</div>` + t.cols.map((c, i) => {
        const p = t.rows ? c[2] / t.rows : 0, p2 = sub && c[3] != null ? c[3] / sub[1] : null;
        return `<button class="txc ${i === ci ? 'on' : ''}" data-c="${i}"><span class="txn">${esc(c[0])}</span><span class="role r-${c[1]}">${ROLE[c[1]] || c[1]}</span>
          <span class="bars"><span class="cbar" title="${AX.n(c[2])} of ${AX.n(t.rows)} rows filled"><i style="width:${(100 * p).toFixed(1)}%"></i></span>${p2 != null ? `<span class="cbar sub" title="${AX.n(c[3])} of ${AX.n(sub[1])} ${esc(sub[0])}"><i style="width:${(100 * p2).toFixed(1)}%"></i></span>` : ''}</span>
          <span class="txp">${(100 * p).toFixed(0)}%${p2 != null ? ` · ${(100 * p2).toFixed(0)}%` : ''}</span></button>`;
      }).join('') + `<p class="muted small">Bars: share of rows filled${sub ? ` — all rows / ${esc(sub[0])}` : ''}.</p>`;
      const c = t.cols[ci];
      el.querySelector('.tblx-def').innerHTML = `<div class="kicker" style="margin:0">${esc(t.name)} · ${ROLE[c[1]] || c[1]}</div><h4>${esc(c[0])}</h4><p>${esc(c[4] || '—')}</p><p class="muted small">Filled on ${AX.n(c[2])} of ${AX.n(t.rows)} rows${sub && c[3] != null ? `; ${AX.n(c[3])} of ${AX.n(sub[1])} ${esc(sub[0])}` : ''}.</p>`;
      const sr = sampleRows(t);
      const hi = sr.cols.indexOf(c[0]);
      el.querySelector('.tblx-rows').innerHTML = `<div class="tm-h">Sanitised example rows</div><div class="tscroll"><table class="tbl srows"><thead><tr>${sr.cols.map((x, j) => `<th class="${j === hi ? 'hi' : ''}">${esc(x)}</th>`).join('')}</tr></thead><tbody>${sr.rows.map(r => `<tr>${r.map((v, j) => `<td class="${j === hi ? 'hi' : ''}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted small">IDs shown as stable aliases (C##, S###, A####, D-####); e-mails, click IDs and URL hosts are masked. <button class="btn sm" data-open-ws="1">Open the full worksheet →</button></p>`;
      const sc = el.querySelector('.tblx-rows .tscroll'), th = sc.querySelector('th.hi');
      sc.scrollLeft = th ? Math.max(0, th.offsetLeft - 60) : 0;
    }
    el.querySelector('.tblx-cols').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { ci = +b.dataset.c; draw(); } });
    el.querySelector('.tblx-rows').addEventListener('click', e => { if (!e.target.closest('[data-open-ws]')) return; const t = tables[ti]; goReproduce({ book: S.meta.includes(t) ? 'meta' : S.ghl.includes(t) ? 'ghl' : 'pd', sheet: t.name, focus: t.cols[ci][0] }); });
    draw();
  }
  const uniqDefined = a => [...new Set(a.filter(x => x != null))];

  function grains(host) {
    const R = T.data.recs[T.data.cases[0].deal];
    const c = AX.camp(R.act.cand[0]);
    host.innerHTML = `<div class="grain">
      <div class="gr g-camp"><b>Campaign</b><span>${esc(c[0])} has ${c[5]} ad sets and ${c[6]} ads</span>
        <div class="gr g-set"><b>Ad set</b><span>audience + budget</span>
          <div class="gr g-ad"><b>Ad</b><span>the creative that was clicked</span></div></div></div>
      <div class="gr-flow"><div class="gr g-click"><b>Click</b><span>one fbclid per click</span></div><span class="arr">→</span><div class="gr g-contact"><b>Contact</b><span>a person (e-mail), first touch only</span></div><span class="arr">→</span><div class="gr g-deal"><b>Deal</b><span>an opportunity for that person</span></div></div>
      <p class="muted small">IDs at the first three grains are stable and exact. The last three are linked by a click token, an e-mail and timing — each weaker than the one before.</p></div>`;
  }
  function personClick(host) {
    const W = 520;
    host.innerHTML = `<svg viewBox="0 0 ${W} 150" width="100%" role="img" aria-label="One person, several ad clicks, one deal: which click produced it?">
      <line x1="20" x2="${W - 20}" y1="74" y2="74" class="tl-axis"/>
      ${[[60, 'Ad A click', 'k1'], [170, 'Ad B click', 'k2'], [380, 'Ad C click', 'k3']].map(([x, t, k]) => `<g class="pc-click"><circle cx="${x}" cy="74" r="7"/><text x="${x}" y="54" text-anchor="middle">${t}</text><text x="${x}" y="100" text-anchor="middle" class="s">fbclid ${k}</text></g>`).join('')}
      <g class="pc-contact"><rect x="40" y="110" width="44" height="22" rx="5"/><text x="62" y="125" text-anchor="middle">form</text></g>
      <text x="96" y="125" class="s">GHL stores the FIRST touch (Ad A)</text>
      <g class="pc-deal"><rect x="420" y="62" width="70" height="24" rx="6"/><text x="455" y="78" text-anchor="middle">deal</text></g>
      <path d="M455,62 C455,12 380,12 380,40" class="pc-q"/><text x="468" y="30" class="s">which click?</text></svg>
      <p class="small">That is why contact evidence only reaches <b>High</b> when the contact was created within a day of the deal: ${AX.n(T.data.stats.within)} of ${AX.n(T.data.stats.contact)} matched deals qualify; ${AX.n(T.data.stats.late)} were created more than a day after their contact.</p>`;
  }

  /* ================================================================ 2 · ENGINE */
  function chEngine(el) {
    const s = T.data.stats, N = AX.N;
    const funnel = [
      ['Paid-Meta deals', N, 'Working population', 0, 'R20'],
      ['Matched to a contact', s.contact, 'unique e-mail', 2, 'R27'],
      ['A recognised Meta ID', s.anyId, `on contact or deal · ${AX.n(s.urlId)} from URLs`, 3],
      ['Any campaign evidence', s.anyCampaignSource, 'ID or unique name', 5],
      ['Consistent campaign', s.campaign, `after dates + conflicts · ${AX.n(s.rejected)} with a rejected date`, 7, 'R55'],
      ['Ad set / ad found', s.adset, `${AX.n(s.ad)} down to the ad`, 8],
      ['Proposed (pending)', s.proposedDeals, `${AX.n(s.proposedFields)} fields · 0 written`, 10, 'R56'],
    ];
    const max = N;
    el.innerHTML = intro('One record, eleven steps',
      'The notebook processes every deal the same way. Step through one real deal below: each step highlights the fields it reads, draws the connections it makes and explains the rule — the same rule that produced the notebook\'s decision. With <b>Think first</b> on, answer each key step before the explanation appears.') +
      `<div class="card tcard"><h3>How far the whole population gets</h3><p class="sub">Each bar is a stage of the method. Click a stage to jump the replay below to that step.</p>
        <div class="funnel">${funnel.map(([t, n, sub, step, rid]) => `<div class="fnrow"><button class="fn" data-step="${step}"><span class="fn-t">${t}</span><span class="fn-bar"><i style="width:${(100 * n / max).toFixed(1)}%"></i></span><span class="fn-n"><b>${AX.n(n)}</b> <span class="muted">${AX.pct(n, N, 0)}</span></span><span class="fn-s">${sub}</span></button>${rid ? `<button class="btn sm fn-r" data-rid="${rid}" title="Reproduce this number from the original sheet">Reproduce ${rid} →</button>` : '<span></span>'}</div>`).join('')}</div>
        <div class="goto small">See the same funnel by scenario in <a href="#overview">Overview</a> and <a href="#connections">Connections</a>.</div></div>
      <div class="viewer-host"></div>`;
    const c = T.data.cases[0];
    const v = T.viewer(el.querySelector('.viewer-host'), { predict: guided() });
    v.load(c.deal, { kicker: 'Worked example · ' + c.title, title: c.title, lede: c.lede, n: c.n });
    el.querySelector('.funnel').addEventListener('click', e => { const r = e.target.closest('[data-rid]'); if (r) return goReproduce({ recipe: r.dataset.rid }); const b = e.target.closest('[data-step]'); if (b) { v.setStep(+b.dataset.step); el.querySelector('.viewer-host').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  }

  /* ================================================================ 3 · CASES */
  const KIND = { success: ['Recovered', 'prop'], weak: ['Weak evidence: held', 'held'], partial: ['Partly recovered', 'prop'], ambiguous: ['Ambiguous', 'held'], conflicting: ['Conflicting', 'conf'], rejected: ['Rejected', 'rej'], unsuccessful: ['Not recoverable', 'miss'] };
  function chCases(el) {
    const cases = T.data.cases.filter(c => c.key !== 'agree');
    el.innerHTML = `<p class="ch-sub">${cases.length} deals chosen by rule from the data to cover every kind of path: successful, partial, ambiguous, conflicting, rejected and unrecoverable. Each opens in the same replay. With <b>Think first</b> on, reason through each step before the answer is shown; then reproduce the deal in the original sheets.</p>
      <div class="cases"><div class="case-list" role="list">${cases.map((c, i) => {
        const R = T.data.recs[c.deal], d = R.act.led[0][0], K = KIND[c.kind] || ['', 'held'];
        const cls = /^Proposed/.test(d) ? 'prop' : d === 'Hold' ? 'held' : 'miss';
        return `<button class="case ${i === 0 ? 'on' : ''}" data-i="${i}" role="listitem"><span class="cn">${i + 1}</span><span class="cb"><span class="ckind k-${K[1]}">${K[0]}</span><b>${esc(c.title)}</b><span>${esc(c.lede)}</span></span><span class="cm">${T.stateChip(cls)}<span class="muted small">${AX.n(c.n)} deals</span></span></button>`;
      }).join('')}</div><div><div class="case-repro"></div><div class="viewer-host"></div></div></div>`;
    const v = T.viewer(el.querySelector('.viewer-host'), { predict: guided() });
    const loadCase = i => {
      const c = cases[i];
      v.load(c.deal, { kicker: `Case ${i + 1} of ${cases.length} · ${(KIND[c.kind] || [''])[0]}`, title: c.title, lede: c.lede, n: c.n });
      el.querySelectorAll('.case').forEach((b, j) => b.classList.toggle('on', j === i));
      const p = T.data.patterns.find(x => x.id === c.pat);
      el.querySelector('.case-repro').innerHTML = `<span class="muted small">Comparable deals: combination <b>${esc(c.pat)}</b> (${AX.n(p ? p.n : 0)} deals).</span>
        <button class="btn sm" data-a="deal">Find this deal in the sheets →</button><button class="btn sm" data-a="pat">Filter the comparable deals →</button>`;
      el.querySelector('.case-repro').onclick = e => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        if (b.dataset.a === 'deal') goReproduce({ deal: c.deal, title: c.title });
        else goReproduce({ recipe: patRecipe(p) });
      };
    };
    el.querySelector('.case-list').addEventListener('click', e => { const b = e.target.closest('.case'); if (b) loadCase(+b.dataset.i); });
    loadCase(0);
  }
  /* recipe objects for an observed combination (on the public Deal_Evidence table) */
  function patRecipe(p) {
    if (!p) return null;
    const where = p.where || { c: 'Pattern', op: 'eq', v: p.id };
    return { id: p.id, title: `Combination ${p.id}: ${patSentence(p.k)}`, book: 'ev', sheet: 'Deal_Evidence', where,
      expect: { rows: p.n }, show: ['Deal', 'Pattern'].concat(TS().cols(where)), why: 'Every dimension of the combination is a column of the derived evidence table.' };
  }
  const TS = () => T.TS;

  /* ================================================================ 4 · PATTERNS */
  const CONTACT = { d1: ['Contact within 24 h', '●'], d7: ['Contact 1–7 days', '◕'], d30: ['Contact 7–30 days', '◑'], o30: ['Contact over 30 days', '◔'], after: ['Contact after deal', '◌'], none: ['No contact', '○'] };
  const NAME = { unique: 'unique', reused: 'reused', unmapped: 'unmapped', blank: 'blank' };
  const DEC = d => /^Proposed High/.test(d) ? 'prop' : /^Proposed/.test(d) ? 'prop med' : d === 'Hold' ? 'held' : 'miss';
  const CHK = { id: 'an ID', name: 'a name only', gname: 'a GHL name with timing proof', pname: 'a Pipedrive name only', conf: 'conflicting / ambiguous', none: 'nothing usable' };
  function patSentence(k) {
    const src = k.src === '-' ? 'no campaign evidence' : k.src.split('').map(x => ({ P: 'a Pipedrive ID', G: 'a GHL ID', N: 'a unique name' })[x]).join(' + ');
    const kids = k.depth.length > 1 ? `; ad set evidence: ${CHK[k.sk]}${k.depth === 'csa' ? `, ad evidence: ${CHK[k.ak]}` : ''}` : '';
    return `${CONTACT[k.contact][0]}; campaign from ${src}${k.name === 'reused' ? ' (the deal\'s campaign name is reused by several campaigns)' : k.name === 'unmapped' ? ' (the campaign name maps to nothing)' : ''}${k.rej ? '; a candidate was created after the deal' : ''} → ${k.status}${kids}. Revised result: tier ${k.tier}; campaign ${k.outcome.toLowerCase()}${k.reach !== 'none' && k.reach !== 'camp' ? `, proposed down to ${k.reach === 'full' ? 'the ad' : 'the ad set'}` : ''}.`;
  }
  T.patSentence = patSentence;
  /* Validate → Combinations (every observed combination; tut-validate.js): one row per combination, its analysis directly underneath */
  function chPatterns(el) {
    const dot = (on, cls) => `<span class="pdt ${on ? 'on ' + cls : ''}">${on ? '●' : '·'}</span>`;
    const P = T.data.patterns, N = AX.N;
    const rowHtml = (p, mine, lv) => {   // lv: the selected level's tier / decision cells (Validate level tabs)
      const k = p.k;
      return `<button class="pr " role="row" data-p="${p.id}" aria-expanded="false" title="${esc(patSentence(k))}"><span class="pid">${p.id}</span><span class="pc c-${k.contact}">${CONTACT[k.contact][1]} <small>${esc(CONTACT[k.contact][0])}</small></span>
        ${dot(k.src.includes('P'), 'obs')}${dot(k.src.includes('G'), 'inf')}<span class="pn n-${k.name}">${k.src.includes('N') ? '● unique' : esc(NAME[k.name])}</span>
        <span class="pdt ${k.rej ? 'on rej' : ''}">${k.rej ? '✕' : '·'}</span><span class="pst">${esc(k.status)}</span>
        <span class="pdepth">${['c', 's', 'a'].map((x, j) => `<i class="${k.depth.length > j && k.depth !== '-' ? 'on' : ''}">${'CSA'[j]}</i>`).join('')}</span><span class="pck" title="Evidence under the ad set · under the ad (GHL nm = a GHL name with timing proof, PD nm = a Pipedrive name only, confl. = conflicting / ambiguous)">${[k.sk, k.ak].map(x => ({ id: 'ID', name: 'name', gname: 'GHL nm', pname: 'PD nm', conf: 'confl.', none: '–' })[x]).join(' · ')}</span>
        ${lv ? lv.tier : `<span class="ptier t-${k.tier}">${k.tier}</span>`}<span class="pdec-w">${lv ? lv.dec : `<span class="pdec ${DEC(k.outcome)}">${esc(k.outcome)}</span>`}${mine || ''}</span>
        <span class="preach">${({ full: 'ad', cas: 'ad set', camp: 'campaign', none: '—' })[(lv && lv.reach) || k.reach]}</span>
        <span class="pn2"><span class="pbar"><i style="width:${Math.max(1.5, 100 * p.n / P[0].n).toFixed(1)}%"></i></span><b>${AX.n(p.n)}</b><small>${AX.pct(p.n, N)}</small></span><span class="pw">${p.won || ''}</span></button>`;
    };
    el.innerHTML = `<p class="ch-sub">All ${P.length} observed-evidence combinations, ranked by deal count (${AX.n(P.reduce((a, p) => a + p.n, 0))} of ${AX.n(N)} deals: every deal is in exactly one). A combination is formed from the evidence only, as the <b>revised recovery</b> reads it: contact timing, sources, name status, campaign status, date check, depth found and the kind of ad set / ad evidence (ID, GHL name with timing proof, Pipedrive name only, conflicting / ambiguous). Confidence and decision are results shown beside it, never part of it; switch the basis to compare the revised recovery with Contact Origin and the original notebook. Pick a level (Campaign, Ad set, Ad or all three) and open a combination: why it matters, Filter by values for your original worksheets, real example deals, the reasoning per level, and your own decision per level.</p><div class="val-combos"></div>`;
    T.VAL.render(el.querySelector('.val-combos'), { rowHtml, open: st.valOpen });
  }

  /* ================================================================ record-level experiments */
  function recordExperiments(el) {
    const C = Object.fromEntries(T.data.cases.map(c => [c.key, c]));
    const presets = [
      ['agree', { dropGhl: true }, 'Remove the contact', 'The full-agreement case without its GHL contact: only the campaign name is left. Will the campaign still be proposed?'],
      ['temporal', { noTemporal: true }, 'Trust impossible dates', 'Switch off date validation on the impossible-timing case. Does accepting a campaign created after the deal fix anything?'],
      ['hier', { noHierarchy: true }, 'Search names everywhere', 'Drop the hierarchy restriction: the ad set name is searched in every campaign. What happens to the ad set?'],
      ['agree', { inject: 'auto' }, 'Introduce a conflict', 'Give the contact a second campaign ID. One conflicting ID is enough to block the whole chain.'],
      ['late', { window: 3650 }, 'Ignore timing', 'Treat any contact as "within the window", however long before the deal. Which grade does the late contact reach?'],
      ['name', { dropName: true }, 'No name matching', 'The name-only case without name matching: is there anything left?'],
    ].filter(p => C[p[0]]);
    el.innerHTML = `<h3 class="sec-h">One record, one assumption</h3><p class="ch-sub">Predict first, then see exactly which rule reacts. The notebook's decision stays visible next to the hypothetical one.</p><div class="presets">${presets.map((p, i) => `<button class="preset" data-i="${i}"><span class="kicker" style="margin:0">${esc(C[p[0]].title)}</span><b>${esc(p[2])}</b><span>${esc(p[3])}</span></button>`).join('')}</div>
      <div class="viewer-host"></div>`;
    const v = T.viewer(el.querySelector('.viewer-host'), { predict: true, startStep: 10 });
    const run = i => {
      const [ck, opt, title] = presets[i], c = C[ck];
      v.load(c.deal, { kicker: 'Experiment · hypothetical', title: `${title} — ${c.title}`, lede: c.lede, n: c.n });
      const o = Object.assign({}, opt);
      if (o.inject === 'auto') {
        const base = v.state.base, R = T.data.recs[c.deal];
        const pick = D.refs.camp.map((_, j) => j).find(j => j !== base.cc && T.data.ts.camp[j] && T.data.ts.camp[j] <= R.t);
        o.inject = pick;
      }
      v.state.expOpen = true;
      v.setOpt(o);
      el.querySelectorAll('.preset').forEach((b, j) => b.classList.toggle('on', j === i));
    };
    el.querySelector('.presets').addEventListener('click', e => { const b = e.target.closest('.preset'); if (b) run(+b.dataset.i); });
    run(0);
  }
  /* ================================================================ 1 · LEARN */
  function chLearn(el) {
    el.innerHTML = `<div class="subnav"><span class="seg-l"></span><span class="muted small">Start with the data, then follow one deal through the method.</span></div><div class="learn-body"></div>`;
    const draw = () => { const b = el.querySelector('.learn-body'); b.innerHTML = ''; (st.learn === 'data' ? chSources : chEngine)(b); };
    AX.seg(el.querySelector('.seg-l'), [['data', '1a · The data'], ['method', '1b · The method, step by step']], st.learn, v => { st.learn = v; draw(); });
    draw();
  }

  /* ================================================================ 2 · REPRODUCE */
  const TOPICS = { meta: 'Meta lookups', ghl: 'GHL contacts', pd: 'Pipedrive deals', rv: 'Review ledger (6.2)', ev: 'Derived evidence', rx: 'Revised recovery · manual checks' };
  const LOCAL = [['meta', 'Meta Object Lookups - Dec 6 2026.xlsx'], ['ghl', 'DIM - Go High Level Contacts Table.xlsx'], ['pd', 'DIM - Pipedrive_API.xlsx'],
    ['rv', 'Meta_Attribution_…_Review_Snapshot.zip'], ['key', 'Ads_Tutorial_Private_Key.json']];
  T.verify = T.verify || {};
  function dealRecipes(a) {
    const R = T.data.recs[a]; if (!R) return [];
    const dv = { key: 'deal', a }, ds = { key: 'deal_sheet', a }, nG = T.data.dealx[a];
    const out = [
      { id: a + '·1', title: `${a} in the derived evidence table`, book: 'ev', sheet: 'Deal_Evidence', where: { c: 'Deal', op: 'eq', v: a }, expect: { rows: 1 }, show: ['Deal', 'Contact', 'Days_contact_to_deal', 'Campaign_status', 'Tier_campaign', 'Dec_campaign'], why: 'Public. The derived columns summarise what the notebook found for this deal.' },
      { id: a + '·2', title: `The deal row in Pipedrive_Deals`, book: 'pd', sheet: 'Pipedrive_Deals', where: { c: 'Deal_ID', op: 'eq', v: ds }, expect: { rows: 1 }, show: ['Deal_ID', 'Deal_Created_At_EST', 'pd_primary_email', 'UTM_Source', 'UTM_Medium', 'UTM_Campaign', 'UTM_Content', 'Keyword', 'Referral URL', 'Campaign_ID'], why: 'The raw deal: names, not IDs. Note the e-mail: it is the only key to GHL. (Deal_ID is stored as text with “.0” in this sheet.)' },
      { id: a + '·3', title: 'Its GHL contact (join on e-mail)', book: 'ghl', sheet: 'GHL_Contacts', where: { c: 'Email', op: 'isin', q: { book: 'pd', sheet: 'Pipedrive_Deals', where: { c: 'Deal_ID', op: 'eq', v: ds }, col: 'pd_primary_email' } }, expect: { rows: nG }, show: ['Created', 'Email', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'campaign_id', 'adset_id', 'ad_id', 'fbclid ', 'landing_page'], why: nG ? 'Compare Created with the deal\'s time, and read the landing URL\'s parameters (utm_id, h_ad_id, fbc_id).' : 'No contact has this e-mail: the deal can only use its own fields and the campaign name.' },
      { id: a + '·4', title: 'Its five decisions in the review ledger', book: 'rv', sheet: '04_all_field_decisions.csv', where: { c: 'Deal_ID', op: 'eq', v: dv }, expect: { rows: 5 }, show: ['Deal_ID', 'Object', 'Candidate_value', 'Confidence', 'Evidence_source', 'Decision', 'Reason', 'Days_contact_to_deal'], why: 'One row per target field: the notebook\'s decision and reason. The tutorial replay must give the same.' },
    ];
    const cc = R.act.cand[0];
    if (cc != null) out.push({ id: a + '·5', title: `The candidate campaign ${AX.camp(cc)[0]} in Meta`, book: 'meta', sheet: 'Campaigns', where: { c: 'campaign_id', op: 'eq', v: { key: 'camp', a: cc } }, expect: { rows: 1 }, show: ['campaign_id', 'name', 'created_time'], why: 'Check its created_time is before the deal (the temporal test) and its name against UTM_Campaign.' });
    return out;
  }
  function chReproduce(el) {
    const L = T.data.recipes, go = st.go; st.go = null;
    const lib = Object.keys(TOPICS).map(k => [k, L.filter(r => r.topic === k)]);
    el.innerHTML = intro('Reproduce every finding from the original sheets',
      'Each recipe names the exact workbook, worksheet, columns, filter logic and joins, and the count you should get. Apply it here — on your own copy of the files, read locally — or follow the Google Sheets steps. Where a raw filter cannot express the logic (timing, consolidated decisions), the recipe runs on the derived evidence table, whose columns are explained below.') +
      `<div class="card rp-files"><div class="rpf-h"><div><h3>Your files <span class="muted small">— read in this browser only; nothing is uploaded or published</span></h3>
          <p class="sub">Choose the files in <i>8 Dec 26 Ads Data</i>: the three workbooks, the review snapshot ZIP and your private key file (aliases → real IDs + Google Sheet links). Without them you still get every worksheet's structure and the derived table.</p></div>
          <div class="rpf-btn"><label class="btn primary">Choose files…<input type="file" multiple accept=".xlsx,.zip,.json" hidden data-pick="files"></label><label class="btn">Choose folder…<input type="file" webkitdirectory hidden data-pick="dir"></label>
          <label class="tgl"><input type="checkbox" class="rp-rem" checked> Remember on this computer</label><button class="btn sm" data-a="forget">Forget files</button></div></div>
        <div class="rpf-list"></div></div>
      <div class="rp-books"></div>
      <div class="rp-main"><aside class="rp-lib card"><div class="rpl-h"><input type="search" class="rp-q" placeholder="Search recipes…" aria-label="Search recipes"><button class="btn sm" data-a="verify" title="Run every recipe on your loaded files and compare with the expected counts">Verify all</button></div><div class="rpl"></div></aside>
        <div class="rp-detail card"></div></div>
      <div class="rp-grid card"></div>
      <details class="card tcard"><summary><h3 style="display:inline">How the derived columns are computed</h3> <span class="muted small">— and how to rebuild them in Google Sheets</span></summary><div class="more-body">${derivedDoc()}</div></details>
      <details class="card tcard"><summary><h3 style="display:inline">Reproducing in Google Sheets: the method</h3></summary><div class="more-body">${sheetsGuide()}</div></details>`;
    const grid = TS().grid(el.querySelector('.rp-grid'));
    let cur = null;
    const fileList = () => {
      el.querySelector('.rpf-list').innerHTML = LOCAL.map(([k, f]) => { const on = k === 'key' ? !!TS().key : TS().has(k); return `<span class="rpf ${on ? 'on' : ''}"><i>${on ? '✓' : '○'}</i><b>${esc(k === 'key' ? 'Private key' : TS().bookTitle(k))}</b><span class="muted small">${esc(f)}</span></span>`; }).join('');
      const tl = document.querySelector('.tut-local'); if (tl) tl.innerHTML = Object.keys(TS().local).length ? `<span class="okc">Local files loaded: ${Object.keys(TS().local).length}.</span>` : '';
    };
    const books = () => {
      el.querySelector('.rp-books').innerHTML = T.data.books.map(B => {
        const url = TS().url(B.k);
        return `<details class="card rpb ${B.k}"><summary><span class="sysdot ${B.k === 'ev' ? 'pd' : B.k === 'rv' ? 'ghl' : B.k}"></span><b>${esc(B.title)}</b><span class="muted small">${B.sheets.length} worksheet${B.sheets.length > 1 ? 's' : ''}${B.public ? ' · public, pseudonymised' : TS().has(B.k) ? ' · loaded locally ✓' : ' · confidential: load locally'}</span>${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">Google Sheet ↗</a>` : B.var ? `<span class="muted small" title="The link is in your private key file; it is not published because the sheet holds personal data">link: private key</span>` : ''}</summary>
          <div class="rpb-ws">${B.sheets.map((s, j) => `<button class="ws ${s.used ? 'used' : ''}" data-book="${B.k}" data-sheet="${esc(s.name)}"><span class="mono">${j + 1}</span><b>${esc(s.name)}</b><span class="muted small">${AX.n(s.rows)} × ${s.ncol}</span>${s.used ? '<span class="usedtag">read by the notebook</span>' : ''}</button>`).join('')}</div></details>`;
      }).join('');
    };
    const status = r => { const v = T.verify[r.id]; return v ? `<i class="vs ${v.ok ? 'ok' : 'bad'}" title="${v.ok ? 'Verified on your files' : 'Differs on your files'}">${v.ok ? '✓' : '✗'}</i>` : ''; };
    const drawLib = () => {
      const qv = el.querySelector('.rp-q').value.trim().toLowerCase();
      el.querySelector('.rpl').innerHTML = lib.map(([k, rs]) => {
        const list = rs.filter(r => !qv || (r.id + r.title + r.sheet + (r.why || '')).toLowerCase().includes(qv));
        return list.length ? `<div class="rpl-g"><div class="rpl-t">${TOPICS[k]}</div>${list.map(r => `<button class="rpi ${cur && cur.id === r.id ? 'on' : ''}" data-r="${r.id}"><span class="rid">${r.id}</span><span class="rti">${esc(r.title)}</span><span class="rn">${AX.n(r.expect.rows)}${status(r)}</span></button>`).join('')}</div>` : '';
      }).join('');
    };
    const card = (rc, lead) => {
      const gs = TS().sheets(rc), ex = rc.expect || {}, needKey = TS().usesKey(rc);
      return `<div class="rcard">${lead || ''}<div class="kicker" style="margin:0">${esc(rc.id || '')} · ${esc(TOPICS[rc.book] || rc.book)}</div><h3>${esc(rc.title)}</h3>${rc.why ? `<p class="sub">${esc(rc.why)}</p>` : ''}
        <dl class="rc-dl"><dt>Workbook</dt><dd>${esc(TS().bookTitle(rc.book))}</dd><dt>Worksheet</dt><dd><code>${esc(rc.sheet)}</code></dd>
          <dt>Columns</dt><dd>${TS().cols(rc.where).concat((rc.show || []).filter(c => !TS().cols(rc.where).includes(c))).slice(0, 10).map(c => `<code>${esc(c)}</code>`).join(' ')}</dd>
          <dt>Filter</dt><dd>${TS().logic(rc.where)}<p class="muted small" style="margin:.3rem 0 0">Values compare after trimming spaces and ignoring case, as the notebook's <code>normalize()</code> does.</p></dd>
          ${rc.join ? `<dt>Join</dt><dd>${esc(rc.join)}</dd>` : ''}
          <dt>Expected</dt><dd><b>${AX.n(ex.rows)}</b> rows${ex.distinct != null ? ` · <b>${AX.n(ex.distinct)}</b> distinct <code>${esc(rc.distinct)}</code>` : ''}${rc.nb ? ` <span class="nbref">= notebook: ${esc(rc.nb[1])} (${AX.n(rc.nb[0])}) ✓</span>` : ''}${rc.nb2 ? ` <span class="nbref">${esc(rc.nb2[1])}: ${AX.n(rc.nb2[0])} ✓</span>` : ''}${rc.rvx ? ` <span class="nbref">= ${esc(rc.rvx[1])} (${AX.n(rc.rvx[0])}) ✓</span>` : ''}</dd></dl>
        <div class="rc-act"><button class="btn primary" data-a="apply">Apply filters ↓</button>${needKey && !TS().key ? '<span class="muted small">Uses a confidential value: load your private key to apply it to the raw sheet.</span>' : ''}</div>
        <details class="more"><summary>Do it in Google Sheets</summary><div class="more-body">
          <ol class="gs-steps"><li>Open the original${TS().url(rc.book, rc.sheet) ? ` (<a href="${esc(TS().url(rc.book, rc.sheet))}" target="_blank" rel="noopener">${esc(rc.sheet)} ↗</a>)` : ''} and work in a <b>copy</b> or a filter view: never edit the source.</li>
            <li>Paste in an empty cell to count:<div class="gsf"><code>${esc(gs.count)}</code><button class="btn sm" data-copy="${esc(gs.count)}">Copy</button></div>${gs.distinct ? `Distinct values:<div class="gsf"><code>${esc(gs.distinct)}</code><button class="btn sm" data-copy="${esc(gs.distinct)}">Copy</button></div>` : ''}</li>
            <li>To list the rows instead, in an empty tab:<div class="gsf"><code>${esc(gs.filter)}</code><button class="btn sm" data-copy="${esc(gs.filter)}">Copy</button></div></li>
            ${gs.notes.map(n => `<li>${n}</li>`).join('')}
            ${rc.book === 'ev' ? '<li>This recipe runs on the derived table: download it (button above the grid) and import it with <i>File → Import → Upload → Insert new sheet</i>.</li>' : ''}
            ${rc.book === 'rv' ? '<li>The ledger is <code>04_all_field_decisions.csv</code> inside the review snapshot ZIP: import it as a new sheet first.</li>' : ''}
          </ol>${gs.broken ? '<p class="muted small">Part of this logic needs the two-step procedure above.</p>' : ''}</div></details></div>`;
    };
    const showRecipe = (rc, lead) => {
      cur = rc;
      const d = el.querySelector('.rp-detail');
      d.innerHTML = card(rc, lead);
      d.querySelector('[data-a="apply"]').onclick = () => { grid.show(rc.book, rc.sheet, { recipe: rc }).then(() => remember(rc)); el.querySelector('.rp-grid').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      drawLib();
    };
    const remember = rc => { const s2 = grid.state; if (s2.res && rc.id && rc.expect) T.verify[rc.id] = { ok: s2.res.rows === rc.expect.rows && (rc.expect.distinct == null || s2.res.distinct === rc.expect.distinct) }; drawLib(); };
    const showDeal = (a, title) => {
      const rs = dealRecipes(a), d = el.querySelector('.rp-detail');
      cur = { id: 'deal:' + a };
      d.innerHTML = `<div class="kicker" style="margin:0">Investigation · ${esc(title || 'deal')}</div><h3>Find deal ${esc(a)} in every source</h3>
        <p class="sub">Five filters, in order. The first is public; the others read your local files${TS().key ? '' : ' and need your private key (the alias → real ID map)'}.</p>
        <ol class="dsteps">${rs.map((r, i) => `<li><button class="dstep" data-i="${i}"><b>${esc(r.title)}</b><span class="muted small">${esc(TS().bookTitle(r.book))} › ${esc(r.sheet)} · expect ${AX.n(r.expect.rows)} row${r.expect.rows === 1 ? '' : 's'}</span></button></li>`).join('')}</ol><div class="dcard"></div>`;
      const pickStep = i => { d.querySelectorAll('.dstep').forEach((b, j) => b.classList.toggle('on', j === i)); d.querySelector('.dcard').innerHTML = card(rs[i]); d.querySelector('.dcard [data-a="apply"]').onclick = () => { grid.show(rs[i].book, rs[i].sheet, { recipe: rs[i] }); el.querySelector('.rp-grid').scrollIntoView({ behavior: 'smooth', block: 'start' }); }; };
      d.querySelector('.dsteps').onclick = e => { const b = e.target.closest('.dstep'); if (b) pickStep(+b.dataset.i); };
      pickStep(0);
      grid.show(rs[0].book, rs[0].sheet, { recipe: rs[0] });
      drawLib();
    };
    el.addEventListener('click', e => {
      const c = e.target.closest('[data-copy]'); if (c) { navigator.clipboard.writeText(c.dataset.copy).then(() => { c.textContent = 'Copied'; setTimeout(() => { c.textContent = 'Copy'; }, 1200); }); return; }
      const r = e.target.closest('.rpi'); if (r) return showRecipe(T.TS.byId[r.dataset.r]);
      const w = e.target.closest('.ws'); if (w) { grid.show(w.dataset.book, w.dataset.sheet); el.querySelector('.rp-grid').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const a = e.target.closest('[data-a]'); if (!a || a.closest('.rp-detail') || a.closest('.tgrid')) return;
      if (a.dataset.a === 'forget') TS().forget();
      if (a.dataset.a === 'verify') verifyAll(a);
      if (a.dataset.a === 'csv') downloadEvidence();
    });
    el.addEventListener('change', async e => {
      const inp = e.target.closest('[data-pick]'); if (!inp) return;
      const files = [...inp.files]; inp.value = '';
      const got = await TS().addFiles(files, el.querySelector('.rp-rem').checked);
      if (!got.length) alert('None of the chosen files is one of the expected workbooks, the review ZIP or the key file.');
    });
    el.querySelector('.rp-q').addEventListener('input', drawLib);
    async function verifyAll(btn) {
      const todo = L.filter(r => TS().has(r.book) && TS().needs(r).every(([b]) => TS().has(b)));
      if (!todo.length) { alert('Load at least one workbook first.'); return; }
      btn.disabled = true;
      for (let i = 0; i < todo.length; i++) {
        btn.textContent = `Verifying ${i + 1}/${todo.length}…`;
        try { const res = await TS().run(todo[i]); T.verify[todo[i].id] = { ok: res.rows === todo[i].expect.rows && (todo[i].expect.distinct == null || res.distinct === todo[i].expect.distinct), rows: res.rows }; }
        catch (err) { T.verify[todo[i].id] = { ok: false, err: err.message }; }
        drawLib();
      }
      const ok = todo.filter(r => T.verify[r.id].ok).length;
      btn.disabled = false; btn.textContent = `Verified ${ok}/${todo.length}`;
    }
    function downloadEvidence() {
      TS().table('ev', 'Deal_Evidence').then(t => {
        const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        const csv = [t.cols].concat(t.rows).map(r => r.map(q).join(',')).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = TS().key ? 'Deal_Evidence_PRIVATE_with_Deal_IDs.csv' : 'Deal_Evidence.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
    }
    const gridTools = () => { const g = el.querySelector('.rp-grid .tg-open'); if (g && !g.querySelector('[data-a="csv"]') && grid.state.book === 'ev') g.insertAdjacentHTML('beforeend', `<button class="btn sm" data-a="csv">Download as CSV${TS().key ? ' (with real Deal_IDs: private)' : ''}</button>`); };
    new MutationObserver(gridTools).observe(el.querySelector('.rp-grid'), { childList: true, subtree: true });
    TS().onChange(() => { if (!el.isConnected) return; fileList(); books(); if (grid.state.book) grid.show(grid.state.book, grid.state.sheet, { recipe: grid.state.rc }); if (cur && T.TS.byId[cur.id]) showRecipe(cur); });
    fileList(); books(); drawLib();
    if (go && go.deal) showDeal(go.deal, go.title);
    else if (go && go.recipe) { const rc = typeof go.recipe === 'string' ? T.TS.byId[go.recipe] : go.recipe; showRecipe(rc); grid.show(rc.book, rc.sheet, { recipe: rc }); }
    else {
      showRecipe(T.TS.byId.R20);
      if (go && go.book) { grid.show(go.book, go.sheet, go.focus ? { recipe: { title: 'Column: ' + go.focus, where: null, show: [go.focus] } } : {}); }
      else grid.show('pd', 'Pipedrive_Deals', { recipe: T.TS.byId.R20 });
    }
  }
  function derivedDoc() {
    const rows = [
      ['Contact', 'within 24 hours / 1-7 days / 7-30 days / over 30 days / contact after deal / no contact', '§3 + §5.7', 'Join the deal to GHL on e-mail (trim + lower-case, exactly one contact). Days = deal created − contact created, both in UTC.', 'UTC from <code>2026-12-07 08:11:39-05:00</code>: <code>=DATEVALUE(LEFT(A2,10))+TIMEVALUE(MID(A2,12,8))-VALUE(MID(A2,20,3))/24</code> (same for GHL <code>Created</code>, which uses a “T”). Days = PD − GHL. Contact = IF(no unique contact,"no contact",IF(days&lt;0,"contact after deal",IF(days&lt;=1,"within 24 hours",IF(days&lt;=7,"1-7 days",IF(days&lt;=30,"7-30 days","over 30 days"))))).'],
      ['Days_contact_to_deal', 'number', '§5.7', 'As above, rounded to 0.01 days.', 'As above.'],
      ['Ev_Pipedrive_ID', 'yes / no', '§5.5 recover_ids', 'A recognised campaign (or a parent derived from an ad set / ad ID) in the deal\'s own fields or its Referral URL parameters, without internal conflict.', 'Keyword / UTM fields or URL parameters looked up in Meta Campaigns / Ad_Sets / Ads (COUNTIF ≥ 1).'],
      ['Ev_GHL_ID', 'yes / no', '§4 recover_ids', 'The same on the matched contact: campaign_id, utm_id / h_ad_id / fbc_id in landing_page, or IDs in UTM fields.', 'REGEXEXTRACT(landing_page,"utm_id=(\\d+)") then COUNTIF in Campaigns.'],
      ['Ev_Unique_name', 'yes / no', '§5.8–5.10', 'UTM_Campaign (trim + lower-case) maps to exactly one campaign across current names and historical names seen in landing URLs.', 'COUNTIF(LOWER(Campaigns!B:B), name) = 1 covers current names only.'],
      ['Name_status', 'unique / reused / unmapped / blank', '§5.9', 'How many campaigns the deal\'s campaign name maps to.', ''],
      ['Campaign_status', 'notebook status', '§5.12', 'Consolidation of the sources above after date checks: agreement, single source, conflict or unresolved.', 'Not a single filter: use this column.'],
      ['Rejected_evidence / Date_flag', 'yes / no', '§5.11', 'Rejected_evidence: some campaign evidence was created after the deal (48 deals). Date_flag: the rejection (or a date conflict) decided the outcome (42).', 'created_time of the candidate &gt; deal created (both UTC).'],
      ['Depth', 'none / campaign / ad set / ad', '§5.14–5.16', 'How far down the hierarchy a consistent candidate was found.', ''],
      ['Tier_*, Dec_*, Reason_campaign', 'High / Medium / Review / Unresolved; ledger decision', '§6.1 / §6.2', 'Exactly the review ledger values (04_all_field_decisions.csv).', 'Import the ledger CSV and filter by Deal_ID.'],
      ['Adset_evidence / Ad_evidence', 'ID / name only / none', '§5.15–5.16', 'The kind of evidence under the candidate ad set / ad: an ID (Pipedrive or GHL), only a name, or nothing usable (including conflicts).', 'From the ledger Evidence_source of the Ad set / Ad rows.'],
      ['Contact_origin', 'yes / no', 'tutorial', 'The contact is older than the one-day window and its ID and the deal\'s campaign name agree (Campaign_status = GHL and name agreement, Contact = 1-7 days / 7-30 days / over 30 days).', 'Filter Contact is one of 1-7 days, 7-30 days, over 30 days and Campaign_status = GHL and name agreement.'],
      ['Pattern', `P001 … P${String(T.data.patterns.length).padStart(3, '0')}`, 'tutorial', 'The observed combination (every one is listed, ranked by deal count; there is no top-N cut and no exception list) of the evidence dimensions above: contact timing, sources, name status, campaign status, date check, depth and the ad set / ad evidence. Confidence and decision are results and never form a combination.', ''],
      ['Exp_* / Exp_*_fields', 'decision / count', 'tutorial (hypothetical)', 'The campaign decision and number of proposed fields if one rule is changed (see Experiment). Not notebook outputs.', ''],
      ['Exp_co_changed', 'count', 'tutorial (hypothetical)', 'Fields whose decision differs under the Contact Origin alternative (Experiment).', ''],
    ];
    return `<table class="tbl ddoc"><thead><tr><th>Column</th><th>Values</th><th>Notebook</th><th>How it is derived</th><th>In Google Sheets</th></tr></thead><tbody>${rows.map(r => `<tr><td><code>${r[0]}</code></td><td class="small">${r[1]}</td><td class="small">${r[2]}</td><td class="small">${r[3]}</td><td class="small">${r[4]}</td></tr>`).join('')}</tbody></table>`;
  }
  function sheetsGuide() {
    return `<ol class="gs-guide"><li><b>Never edit the sources.</b> Use <i>Data → Create a filter view</i> (private to you) or <i>File → Make a copy</i>. The snapshot used here is from 7–8 Dec 2026; the live sheets keep changing, so live counts can be higher.</li>
      <li><b>Normalise as the notebook does.</b> Compare <code>LOWER(TRIM(cell))</code>. A cell holding only a space is “not empty” to a spreadsheet but empty to the notebook (recipe R26 vs R26b).</li>
      <li><b>AND</b> = multiply conditions; <b>OR</b> = add them and test &gt; 0. The generated formulas use <code>SUMPRODUCT</code> to count and <code>FILTER</code> to list.</li>
      <li><b>Joins across workbooks.</b> Bring the other workbook's key column into a helper tab with <code>IMPORTRANGE</code>, then use <code>COUNTIF</code>: = 0 no match, = 1 unique match, &gt; 1 ambiguous.</li>
      <li><b>IDs are text.</b> Meta IDs have 17–18 digits and lose precision as numbers; Pipedrive's Deal_ID is stored as text with “.0”.</li>
      <li><b>Derived logic</b> (timing, consolidation, tiers) is in the Deal_Evidence table: download it as CSV and import it as a new tab. With your private key loaded the download includes real Deal_IDs, so you can <code>XLOOKUP</code> it against Pipedrive_Deals: keep that file private.</li></ol>`;
  }

  /* ================================================================ 3 · VALIDATE */
  function chValidate(el) {
    el.innerHTML = intro('Judge each decision yourself',
      'Select a combination, check it in your original sheets and on real deals, and record whether you agree with the notebook.') +
      `<div class="subnav"><span class="seg-v"></span></div><div class="val-body"></div>`;
    const draw = () => { const b = el.querySelector('.val-body'); b.innerHTML = ''; ({ cases: chCases, patterns: chPatterns, figures: chFigures })[st.val](b); };
    AX.seg(el.querySelector('.seg-v'), [['patterns', `Combinations (${T.data.patterns.length})`], ['cases', `Guided cases (${T.data.cases.length - 1})`], ['figures', 'Notebook figures']], st.val, v => { st.val = v; draw(); });
    draw();
  }
  function chFigures(el) {
    const L = T.data.recipes.filter(r => r.nb), par = T.data.parity;
    el.innerHTML = `<p class="ch-sub">Each figure the notebook states, recomputed from the raw workbooks by an independent filter (build time) and — after you load your files — again in your browser. The decision logic itself is checked by replaying the rules on every deal.</p>
      <div class="card"><table class="tbl figs"><thead><tr><th>Notebook figure</th><th class="r">Notebook</th><th>Recipe</th><th class="r">Raw-data result</th><th>Your files</th><th></th></tr></thead><tbody>
      ${L.map(r => { const v = T.verify[r.id], kind = r.nb[2] || 'rows', got = r.expect[kind]; return `<tr><td>${esc(r.nb[1])}</td><td class="r">${AX.n(r.nb[0])}</td><td><b>${r.id}</b> <span class="muted small">${esc(r.title)}</span></td><td class="r">${AX.n(got)} ${got === r.nb[0] ? '<span class="okc">✓</span>' : '<span class="bad">✗</span>'}</td><td>${v ? (v.ok ? '<span class="okc">✓ verified</span>' : '<span class="bad">✗ differs</span>') : '<span class="muted small">not run</span>'}</td><td><button class="btn sm" data-r="${r.id}">Reproduce →</button></td></tr>`; }).join('')}
      <tr class="sumrow"><td>Every field decision (6.2 ledger)</td><td class="r">${AX.n(par.field_decisions)}</td><td><b>Rule replay</b> <span class="muted small">tut-engine.js on every deal</span></td><td class="r">${AX.n(par.field_decisions_identical)} identical <span class="okc">✓</span></td><td><span class="muted small">${T.browserParity.n - T.browserParity.bad.length}/${T.browserParity.n} examples re-checked here</span></td><td></td></tr></tbody></table>
      <p class="muted small">Run every recipe on your own files with <b>Verify all</b> in Reproduce.</p></div>`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) goReproduce({ recipe: b.dataset.r }); });
  }

  /* ================================================================ 4 · EXPERIMENT */
  function chExperiment(el) {
    const P = T.data.policies, nb = P.find(p => p.k === 'nb'), N = AX.N;
    const d = (x, y) => { const v = x - y; return v === 0 ? '<span class="muted">±0</span>' : `<span class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '+' : '−'}${AX.n(Math.abs(v))}</span>`; };
    el.innerHTML = intro('Change an assumption, see which deals move',
      'Each policy re-runs the notebook\'s own rules on all deals with one assumption changed. These are hypothetical: the notebook\'s decision is the baseline, and every changed deal can be filtered and replayed.') +
      `<div class="card tcard"><h3>Policies on all ${AX.n(N)} deals</h3><p class="sub">Proposed = would be written if approved. The notebook is the baseline; <b>Revised recovery</b> (the basis the combinations are formed on) and <b>Contact Origin</b> (the previous results) are labelled alternative bases. Click a policy to see which deals change and why.</p>
        <table class="tbl pol"><thead><tr><th>Policy</th><th class="r">Deals with a proposal</th><th class="r">Fields proposed</th><th class="r">High</th><th class="r">Medium</th><th class="r">Campaign decision changes</th></tr></thead><tbody>
        ${P.map(p => `<tr class="${p.k === 'nb' ? 'base' : p.k === 'co' || p.k === 'rv' ? 'alt' : ''}" data-p="${p.k}"><td><b>${esc(p.t)}</b><div class="muted small">${esc(p.d)}</div></td><td class="r">${AX.n(p.m.deals)} ${p.k === 'nb' ? '' : d(p.m.deals, nb.m.deals)}</td><td class="r">${AX.n(p.m.fields)} ${p.k === 'nb' ? '' : d(p.m.fields, nb.m.fields)}</td><td class="r">${AX.n(p.m.high)}</td><td class="r">${AX.n(p.m.medium)}</td><td class="r">${p.k === 'nb' ? '<span class="muted">baseline</span>' : `<b>${AX.n(p.ctr)}</b><div class="muted small">${AX.n(p.changed)} deals with any field change${Object.entries(p.m.chg || {}).filter(([f, v]) => v && f !== 'campaign').length ? ': ' + Object.entries(p.m.chg).filter(([f, v]) => v && f !== 'campaign').map(([f, v]) => `${({ adset: 'ad set', ad: 'ad', click: 'Click ID', referral: 'Referral URL' })[f]} ${AX.n(v)}`).join(', ') : ''}</div>`}</td></tr>`).join('')}</tbody></table>
        <div class="pol-detail"></div></div>
      <div class="card tcard sims"><h3>The approval scenarios in the explorer</h3><p class="sub">The explorer's simulator applies approval policies to the notebook's actual proposals (no rule changes). Campaign field connected per scenario:</p><div class="simrow"></div></div>
      <div class="rec-exp"></div>`;
    const det = el.querySelector('.pol-detail');
    const FNL = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', click: 'Click ID', referral: 'Referral URL' }, FNK = Object.keys(FNL);
    const LB = T.data.decide.ledger.by_obj, keep = f => (LB[f] && LB[f]['Preserve existing']) || 0;
    /* Contact Origin vs the original notebook baseline: coverage = existing + proposed fields, as a share of all deals */
    function coPanel(p) {
      const cw = p.cw;
      const rows = FNK.map(f => { const b = nb.m.by[f] + keep(f), c = p.m.by[f] + keep(f); return `<tr><td><b>${FNL[f]}</b></td><td class="r">${AX.n(b)} <small class="muted">${AX.pct(b, N)}</small></td><td class="r">${AX.n(c)} <small class="muted">${AX.pct(c, N)}</small></td><td class="r">${d(c, b)}${c !== b ? ` <small class="muted">${(100 * (c - b) / N).toFixed(1)} pts</small>` : ''}</td></tr>`; }).join('');
      return `<div class="hyptag co">Alternative basis · hypothetical · Contact Origin</div>
        <p class="small">${esc(p.d)}</p>
        <table class="tbl cotbl"><thead><tr><th>Coverage (existing + proposed fields, share of ${AX.n(N)} deals)</th><th class="r">Original notebook</th><th class="r">Contact Origin</th><th class="r">Difference</th></tr></thead><tbody>${rows}
          <tr class="sum"><td><b>Proposed fields (all five)</b></td><td class="r">${AX.n(nb.m.fields)}</td><td class="r">${AX.n(p.m.fields)}</td><td class="r">${d(p.m.fields, nb.m.fields)}</td></tr>
          <tr><td>· High / Medium</td><td class="r">${AX.n(nb.m.high)} / ${AX.n(nb.m.medium)}</td><td class="r">${AX.n(p.m.high)} / ${AX.n(p.m.medium)}</td><td class="r">${d(p.m.high, nb.m.high)} / ${d(p.m.medium, nb.m.medium)}</td></tr>
          <tr><td>Deals with the full hierarchy proposed (campaign + ad set + ad)</td><td class="r">${AX.n(nb.m.full)} <small class="muted">${AX.pct(nb.m.full, N)}</small></td><td class="r">${AX.n(p.m.full)} <small class="muted">${AX.pct(p.m.full, N)}</small></td><td class="r">${d(p.m.full, nb.m.full)} <small class="muted">${(100 * (p.m.full - nb.m.full) / N).toFixed(1)} pts</small></td></tr></tbody></table>
        <ul class="vul small">
          <li><b>${AX.n(cw.origin.n)} deals are Contact Origin:</b> the contact is older than the one-day window, its ID and the deal's campaign name agree. Their campaign stays <b>Medium</b> (labelled “Contact origin”), as in the notebook.</li>
          <li><b>${AX.n(cw.fields.n)} of them gain an ad set and an ad</b> (Medium, Contact origin): the contact's own IDs come from the same record as the accepted campaign, so the contact's age no longer holds them. Their parent must still be proposed, dated and consistent.</li>
          <li>Unchanged: campaign decisions (${AX.n(p.ctr)} change), Click ID and Referral URL (the conservative one-day rules stay), conflicts, creation-date checks, hierarchy checks and existing-field protection. Contacts created <i>after</i> the deal are never Contact Origin.</li></ul>
        <div class="pf-btns"><button class="btn sm" data-a="origin">Filter the ${AX.n(cw.origin.n)} Contact Origin deals →</button><button class="btn sm" data-a="fields">Filter the ${AX.n(cw.fields.n)} deals whose ad set / ad change →</button>${cw.ex.some(a => T.data.recs[a]) ? '<button class="btn sm" data-a="replay">Replay an example ↓</button>' : ''}</div>`;
    }
    function coClick(e, p) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const cw = p.cw, a = b.dataset.a;
      if (a === 'origin') return goReproduce({ recipe: { id: 'Exp_co', title: 'Contact Origin: older contacts whose ID and name agree', book: 'ev', sheet: 'Deal_Evidence', where: cw.origin.where, expect: { rows: cw.origin.n }, show: ['Deal', 'Contact', 'Days_contact_to_deal', 'Campaign_status', 'Dec_campaign', 'Dec_adset', 'Dec_ad', 'Exp_co_fields'], why: 'Hypothetical: the observed condition of the Contact Origin class (Contact_origin = yes).' } });
      if (a === 'fields') return goReproduce({ recipe: { id: 'Exp_co', title: 'Contact Origin: deals whose ad set / ad decisions change', book: 'ev', sheet: 'Deal_Evidence', where: cw.fields.where, expect: { rows: cw.fields.n }, show: ['Deal', 'Contact', 'Dec_adset', 'Dec_ad', 'Proposed_fields', 'Exp_co_fields', 'Exp_co_changed'], why: 'Hypothetical: Exp_co_changed counts the fields that differ from the notebook decision.' } });
      if (a === 'replay') {
        const x = cw.ex.find(y => T.data.recs[y]);
        const host = el.querySelector('.rec-exp'); host.innerHTML = '<h3 class="sec-h">Replay under Contact Origin</h3><div class="viewer-host"></div>';
        const v = T.viewer(host.querySelector('.viewer-host'), { predict: true, startStep: 10 });
        v.load(x, { kicker: 'Experiment · hypothetical · Contact Origin', title: 'Ad set and ad follow the accepted campaign', n: cw.fields.n }); v.state.expOpen = true; v.setOpt(Object.assign({}, p.o));
        host.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    /* Revised recovery (recovery_v2.py): the notebook's 6.1 / 6.2 code on revised candidates; compared with Contact Origin
       (the previous results) and the original notebook. No engine option: the per-deal results are build outputs. */
    function rvPanel(p) {
      const R = p.ra, B = R.basis, t = R.tot, pc = (v, of) => ` <small class="muted">${AX.pct(v, of)}</small>`;
      const LV = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', click: 'Click ID', referral: 'Referral URL', full: 'Full hierarchy' };
      const covRows = ['campaign', 'adset', 'ad', 'full', 'click', 'referral'].map(f => { const c = R.cov[f]; return `<tr class="${f === 'full' ? 'sum' : ''}"><td><b>${LV[f]}</b></td>${c.map(x => `<td class="r">${AX.n(x[0])}${pc(x[0], t.n)}</td>`).join('')}<td class="r">${d(c[2][0], c[1][0])}</td><td class="r">${AX.n(c[0][1])} → <b>${AX.n(c[2][1])}</b></td><td class="r">${AX.n(c[0][2])} → <b>${AX.n(c[2][2])}</b></td></tr>`; }).join('');
      const fr = R.fields;
      const newT = ['campaign', 'adset', 'ad'].map(f => R.new[f].length ? R.new[f].map((x, i) => `<tr>${i ? '' : `<td rowspan="${R.new[f].length}"><b>${LV[f]}</b></td>`}<td>${esc(x[0])}</td><td class="r"><b>${AX.n(x[1])}</b></td><td class="r">${AX.n(x[2])}</td><td class="r">${AX.n(x[3])}</td></tr>`).join('') : '').join('');
      const lostT = ['campaign', 'adset', 'ad'].flatMap(f => R.lost[f].map(x => `${LV[f]}: ${AX.n(x[2])} · ${esc(x[1])} (${esc(x[0])})`));
      const heldT = ['campaign', 'adset', 'ad'].map(f => R.held[f].map((x, i) => `<tr>${i ? '' : `<td rowspan="${R.held[f].length}"><b>${LV[f]}</b></td>`}<td><span class="pdec ${DEC(x[0])}">${esc(x[0])}</span></td><td>${esc(x[1])}</td><td>${esc(x[2])}</td><td class="r">${AX.n(x[3])}</td></tr>`).join('')).join('');
      const ag = R.agree.map(x => `<tr><td>${esc(x[0])}</td><td class="r">${AX.n(x[1])}</td><td class="r">${AX.n(x[2])}</td><td class="r">${(100 * x[2] / (x[1] + x[2])).toFixed(1)}%</td></tr>`).join('');
      const m = R.man, cref = AX.camp(m.camp), dl = j => m.lv[j].map(o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k.replace('Proposed ', 'Prop. '))} ${AX.n(v)}`).join(' · '));
      const md = m.deal, rvLab = { 0: '', 1: md.lab[0], 2: md.lab[1] };
      return `<div class="hyptag co">Revised recovery · the basis the combinations are formed on · hypothetical until approved</div>
        <p class="small">${esc(p.d)}</p>
        <table class="tbl cotbl"><thead><tr><th>Existing + proposed, share of ${AX.n(t.n)} deals</th>${B.map(b => `<th class="r">${esc(b)}</th>`).join('')}<th class="r">Δ vs Contact Origin</th><th class="r">Qualified (of ${AX.n(t.q)}): notebook → revised</th><th class="r">Won (of ${AX.n(t.w)})</th></tr></thead><tbody>${covRows}
          <tr class="sum"><td><b>Proposed fields (all five)</b> <small class="muted">High / Medium</small></td>${fr.map(x => `<td class="r">${AX.n(x[0])} <small class="muted">${AX.n(x[1])} / ${AX.n(x[2])}</small></td>`).join('')}<td class="r">${d(fr[2][0], fr[1][0])}</td><td></td><td></td></tr>
          <tr><td>Deals with any proposal</td>${fr.map(x => `<td class="r">${AX.n(x[3])}</td>`).join('')}<td class="r">${d(fr[2][3], fr[1][3])}</td><td></td><td></td></tr></tbody></table>
        <p class="small muted">Coverage rows count proposed fields only (existing values are preserved and never overwritten: Referral URL keeps its ${AX.n(474)} existing values). High stays ${AX.n(fr[2][1])}: no new rule reaches High.</p>
        <h4 class="sec-h4">What the revised rules add, against Contact Origin (the previous results)</h4>
        <table class="tbl cotbl"><thead><tr><th>Level</th><th>Method</th><th class="r">Deals</th><th class="r">Qualified</th><th class="r">Won</th></tr></thead><tbody>${newT}</tbody></table>
        <p class="small muted">Name fields used by the new name-based proposals (a deal can use several): ad set — ${R.byfield.adset.map(x => `${esc(x[0])} ${AX.n(x[1])}`).join(' · ')}; ad — ${R.byfield.ad.map(x => `${esc(x[0])} ${AX.n(x[1])}`).join(' · ')}.
          Confidence of the new proposals: all Medium except ${AX.n((R.newtier.adset['Proposed High'] || 0) + (R.newtier.ad['Proposed High'] || 0))} High (ID evidence under a newly accepted parent).
          ${lostT.length ? `No longer proposed: ${lostT.join('; ')} — new captures contradict the earlier evidence, so they are held rather than chosen by majority.` : ''}</p>
        <h4 class="sec-h4">Why held deals can now be proposed</h4>
        <ul class="vul small">
          <li><b>Campaign (R8, ${AX.n(R.r8["agrees with the deal's name"] + R.r8['deal name blank / unmapped / reused (contains it)'])} deals):</b> the deal's name alone was Review. A contact created within 24 h of the deal that names the same campaign (GHL utm_campaign or the landing page's utm_campaign=) adds a second, timed capture. Held instead: ${AX.n(R.r8['contradicts the deal\'s name'] || 0)} where it contradicts the deal's name (→ conflict), ${AX.n(R.r8['GHL-named campaign not dated before the deal'] || 0)} where that campaign is not dated on or before the deal, ${AX.n(R.r8['GHL captures name two campaigns'] || 0)} naming two campaigns.</li>
          <li><b>Ad set / ad names (R2–R5, R7):</b> every name field is read at both levels (this campaign family wrote the ad set into UTM_Content / utm_content and the ad into utm_term), names narrow each other across levels (“Video Ad #1” ran in three ad sets; the ad set name picks one), and Pipedrive + GHL captures are intersected. A name-only result is Medium only with GHL timing proof (contact within 24 h, or the contact origin) under an accepted parent.</li>
          <li><b>Historical names (R1):</b> ${AX.n(R.r1.maps)} (campaign, name) → ad set mappings learned only from records carrying the ID in the same capture, each supported by two or more contacts or deals and never contradicted; ${AX.n(R.r1.single_support)} single-capture names were not used. The notebook's alias table paired names with any recovered ID, so ad names had become ad set aliases.</li>
          <li><b>Ad set dates (R6):</b> on ${AX.n(R.r6)} deals the proposed ad set exists only through Ads (no Ad_Sets row) and is dated by its earliest ad — an ad set cannot be younger than its own ads. Decisive for ${AX.n((R.new.adset.find(x => /R6/.test(x[0])) || [0, 0])[1])} deals; the others also pass through their own dated ad.</li></ul>
        <h4 class="sec-h4">What must stay held, and why</h4>
        <table class="tbl cotbl"><thead><tr><th>Level</th><th>Revised decision</th><th>Reason</th><th>Evidence</th><th class="r">Deals</th></tr></thead><tbody>${heldT}</tbody></table>
        <p class="small muted">Pipedrive-only names carry no capture time and are often copied from an earlier first touch; measured against an ID on the same deal they disagree about one time in five, so they stay Review. Conflicts, ambiguous names, impossible dates, hierarchy breaks and existing values are never proposed. Repeated copies of one capture are not counted as independent corroboration.</p>
        <details class="vhow small"><summary>Measured agreement of name evidence with an ID on the same deal (untouched snapshot)</summary>
          <table class="tbl cotbl"><thead><tr><th>Comparison</th><th class="r">Agree</th><th class="r">Disagree</th><th class="r">Disagree %</th></tr></thead><tbody>${ag}</tbody></table></details>
        <h4 class="sec-h4">Manual validation examples, rechecked on the untouched snapshot</h4>
        <ul class="vul small">
          <li><b>${cref ? esc(cref[0]) : 'Campaign'}</b> <span class="muted">${cref ? esc(cref[1]) : ''}</span>: ${AX.n(m.n)} paid-Meta deals (recipe R31). Campaign — ${B.map((b, i) => `${esc(b)}: ${dl(0)[i]}`).join('; ')}. Ad set — ${B.map((b, i) => `${esc(b)}: ${dl(1)[i]}`).join('; ')}. Ad — ${B.map((b, i) => `${esc(b)}: ${dl(2)[i]}`).join('; ')}.</li>
          <li>Its three ad sets exist only through Ads (none on Ad_Sets): ${m.sets.map(x => `${esc(x[0])} ${esc((AX.adset(x[1]) || ['?'])[0])} proposed on ${AX.n(x[5])} → <b>${AX.n(x[3])}</b> deals, its “Video Ad #1” ${esc((AX.ad(x[2]) || ['?'])[0])} on ${AX.n(x[6])} → <b>${AX.n(x[4])}</b>`).join('; ')} (original notebook → revised recovery). UTM_Content holds the ad set name on 1,041 deals (R32); GHL utm_content “Video Ad #1” on 185 contacts, split by utm_term (R15), 18 with an ad ID (R16).</li>
          <li><b>${esc(md.a)}</b> (the deal checked by hand): no IDs on the contact; the landing page carries the campaign ID and the contact was created about an hour before the deal. Campaign ${esc(md.dec[0][2])} (${esc(md.cs)}); ad set ${esc(md.dec[1][0])} → <b>${esc(md.dec[1][2])}</b> and ad ${esc(md.dec[2][0])} → <b>${esc(md.dec[2][2])}</b> (${esc(rvLab[1])}), ad set ${esc((AX.adset(md.cand[1]) || ['?'])[0])}, ad ${esc((AX.ad(md.cand[2]) || ['?'])[0])}.</li></ul>
        <div class="pf-btns"><button class="btn sm" data-a="rvnew">Filter the ${AX.n(R.wnew.n)} deals with a new proposal →</button>${['R31', 'R32', 'R15', 'R16', 'R61', 'R62', 'R63', 'R64'].map(r => `<button class="btn sm" data-a="rec" data-r="${r}">${r} →</button>`).join('')}</div>`;
    }
    function rvClick(e, p) {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'rec') return goReproduce({ recipe: b.dataset.r });
      if (b.dataset.a === 'rvnew') return goReproduce({ recipe: { id: 'Exp_rv', title: 'Revised recovery: deals with a field proposed that the notebook does not propose', book: 'ev', sheet: 'Deal_Evidence', where: p.ra.wnew.where, expect: { rows: p.ra.wnew.n }, show: ['Deal', 'Contact', 'Dec_campaign', 'Rv_dec_campaign', 'Dec_adset', 'Rv_dec_adset', 'Dec_ad', 'Rv_dec_ad', 'Rv_adset_label', 'Rv_adset_fields'], why: 'Dec_* = the original notebook; Rv_* = the revised recovery (the notebook\'s 6.2 code on revised candidates).' } });
    }
    const v0 = { v: null };
    const showPol = k => {
      const p = P.find(x => x.k === k); el.querySelectorAll('tr[data-p]').forEach(r => r.classList.toggle('on', r.dataset.p === k));
      if (k === 'nb') { det.innerHTML = '<p class="muted small">The baseline equals the review ledger on every deal.</p>'; return; }
      if (k === 'co') { det.innerHTML = coPanel(p); det.onclick = e => coClick(e, p); return; }
      if (k === 'rv') { det.innerHTML = rvPanel(p); det.onclick = e => rvClick(e, p); return; }
      det.innerHTML = `<div class="hyptag">Hypothetical · ${esc(p.t)}</div><p class="small">${esc(p.d)} Field totals move by ${d(p.m.fields, nb.m.fields)} (High ${d(p.m.high, nb.m.high)}, Medium ${d(p.m.medium, nb.m.medium)}).</p>
        ${p.tr.length ? `<table class="tbl trs"><thead><tr><th>Campaign decision: notebook → policy</th><th class="r">Deals</th><th></th></tr></thead><tbody>${p.tr.map((t, i) => `<tr><td><span class="pdec ${DEC(t.from)}">${esc(t.from)}</span> → <span class="pdec ${DEC(t.to)}">${esc(t.to)}</span></td><td class="r"><b>${AX.n(t.n)}</b></td><td class="r"><button class="btn sm" data-tr="${i}" data-a="filter">Filter these deals →</button>${t.ex.some(a => T.data.recs[a]) ? `<button class="btn sm" data-tr="${i}" data-a="replay">Replay an example ↓</button>` : ''}</td></tr>`).join('')}</tbody></table>${p.ctr > p.tr.reduce((a, t) => a + t.n, 0) ? '<p class="muted small">Smaller transitions not listed; “Filter all changes” includes them.</p>' : ''}
          <button class="btn sm" data-a="all">Filter all ${AX.n(p.ctr)} campaign changes →</button>` : '<p class="muted">No campaign decision changes under this policy.</p>'}`;
      det.onclick = e => {
        const b = e.target.closest('[data-a]'); if (!b) return;
        const t = p.tr[+b.dataset.tr];
        if (b.dataset.a === 'all') return goReproduce({ recipe: { id: 'Exp_' + p.k, title: `${p.t}: deals whose campaign decision changes`, book: 'ev', sheet: 'Deal_Evidence', where: p.anyw, expect: { rows: p.ctr }, show: ['Deal', 'Dec_campaign', 'Exp_' + p.k, 'Contact', 'Campaign_status'], why: 'Hypothetical policy column vs the notebook decision.' } });
        if (b.dataset.a === 'filter') return goReproduce({ recipe: { id: 'Exp_' + p.k, title: `${p.t}: ${t.from} → ${t.to}`, book: 'ev', sheet: 'Deal_Evidence', where: t.where, expect: { rows: t.n }, show: ['Deal', 'Dec_campaign', 'Exp_' + p.k, 'Contact', 'Days_contact_to_deal', 'Campaign_status'], why: 'Hypothetical: the policy column is a re-run of the rules, not a notebook output.' } });
        if (b.dataset.a === 'replay') {
          const a = t.ex.find(x => T.data.recs[x]);
          const host = el.querySelector('.rec-exp'); host.innerHTML = '<h3 class="sec-h">Replay under the policy</h3><div class="viewer-host"></div>';
          const v = T.viewer(host.querySelector('.viewer-host'), { predict: true, startStep: 10 });
          v.load(a, { kicker: 'Experiment · hypothetical · ' + p.t, title: `${t.from} → ${t.to}`, n: t.n }); v.state.expOpen = true; v.setOpt(Object.assign({}, p.o));
          host.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      };
    };
    el.querySelector('.pol').addEventListener('click', e => { const r = e.target.closest('tr[data-p]'); if (r) showPol(r.dataset.p); });
    const M = AX.M, SC = D.scenarios;
    el.querySelector('.simrow').innerHTML = SC.map((s, k) => { const c = M.summary(k).fields.campaign.conn + (k === 5 ? M.summary(k).fields.campaign.byEntry[5] : 0); return `<button class="simb" data-s="${k}"><span class="sk">${s.key}</span><b>${esc(s.label)}</b><span class="muted small">${AX.n(c)} deals · ${AX.pct(c, N)}</span></button>`; }).join('');
    el.querySelector('.simrow').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; const t = document.querySelector(`#scenList .scen[data-s="${b.dataset.s}"]`); if (t) t.click(); document.getElementById('simulator').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    showPol('rv');
    recordExperiments(el.querySelector('.rec-exp'));
  }

  /* ================================================================ 5 · DECIDE */
  function chDecide(el) {
    const s = T.data.stats, N = AX.N, Ld = T.data.decide.ledger, P = Object.fromEntries(T.data.policies.map(p => [p.k, p])), nb = P.nb;
    const E = T.data.evidence, col = c => E.cols.indexOf(c), dv = (r, c) => E.dict[c] ? E.dict[c][r[col(c)]] : r[col(c)];
    const count = f => E.rows.reduce((a, r) => a + (f(r) ? 1 : 0), 0);
    const high = Ld.groups.High || 0, med = Ld.groups.Medium || 0;
    const highDeals = count(r => ['campaign', 'adset', 'ad', 'click', 'referral'].some(f => dv(r, 'Dec_' + f) === 'Proposed High'));
    const medCamp = count(r => dv(r, 'Dec_campaign') === 'Proposed Medium');
    const medGhlOnly = count(r => dv(r, 'Dec_campaign') === 'Proposed Medium' && dv(r, 'Campaign_status') === 'GHL evidence only');
    const medOld = count(r => dv(r, 'Dec_campaign') === 'Proposed Medium' && dv(r, 'Campaign_status') === 'GHL and name agreement' && dv(r, 'Contact') !== 'within 24 hours');
    const highAgree = count(r => dv(r, 'Dec_campaign') === 'Proposed High' && dv(r, 'Campaign_status') === 'GHL and name agreement');
    const highDirect = count(r => dv(r, 'Dec_campaign') === 'Proposed High' && dv(r, 'Campaign_status') === 'Direct Pipedrive evidence');
    const nameOnly = count(r => dv(r, 'Campaign_status') === 'Exact name evidence only');
    const nameOnlyProp = count(r => dv(r, 'Campaign_status') === 'Exact name evidence only' && /^Proposed/.test(dv(r, 'Dec_campaign')));
    const conflicts = (s.cs['Cross-source conflict - review'] || 0), internal = (s.cs['Internal ID conflict - review'] || 0);
    const fx = (p, k) => p.m[k] - nb.m[k];
    const ITEMS = [
      { id: 'scope', g: 'rec', t: 'Approve in stages, High group first', q: 'Which proposals should be approved for the first write?',
        ev: [`${AX.n(s.proposedFields)} fields on ${AX.n(s.proposedDeals)} deals are proposed; none written.`, `High group: ${AX.n(high)} fields on ${AX.n(highDeals)} deals. Medium group: ${AX.n(med)} fields.`, `High campaign proposals: ${AX.n(highAgree)} where the contact's ID (contact ≤ 1 day old) agrees with the deal's campaign name, ${AX.n(highDirect)} where the deal itself carries the ID.`, `Medium campaign proposals (${AX.n(medCamp)}): ${AX.n(medGhlOnly)} rest on the contact's ID alone, no name support; ${AX.n(medOld)} have ID + name agreement but a contact more than a day older than the deal.`],
        opts: ['High group first: §7 live re-check → small test batch → read-back, then Medium after a sample review', 'High and Medium together', 'Campaign field only, all tiers'], def: 0,
        why: 'High has two independent confirmations (an ID plus agreement and timing, or an ID on the deal itself). Medium lacks one of them, so a person should check a sample before it is written.', recipes: ['R42', 'R41'] },
      { id: 'window', g: 'rec', t: 'Keep the one-day contact window', q: 'Should contact evidence count when the contact is older than a day?',
        ev: [`${AX.n(s.within)} matched deals are within a day; ${AX.n(s.late)} are older.`, `7 days: ${fx(P.w7, 'deals') >= 0 ? '+' : ''}${AX.n(fx(P.w7, 'deals'))} deals, ${fx(P.w7, 'fields') >= 0 ? '+' : ''}${AX.n(fx(P.w7, 'fields'))} fields. 30 days: +${AX.n(fx(P.w30, 'fields'))} fields. Any age: +${AX.n(fx(P.wany, 'fields'))} fields across ${AX.n(P.wany.changed)} deals.`],
        opts: ['Keep 1 day', 'Widen to 7 days', 'Widen to 30 days'], def: 0,
        why: 'Widening barely adds deals; it mostly upgrades fields on contacts whose deal-producing click is unproven (GHL keeps the first touch).', recipes: ['R50', 'R51'] },
      { id: 'origin', g: 'rec', t: 'Contact Origin as a separate, labelled Medium group', q: 'When no stronger deal-level evidence exists, may the contact the deal came from stand in for the deal?',
        ev: [`${AX.n(P.co.cw.origin.n)} deals have a contact older than a day whose ID and the deal's own campaign name agree. The notebook already proposes their campaign at Medium.`, `Contact Origin also proposes their contact's ad set and ad (${AX.n(P.co.cw.fields.n)} deals): ${fx(P.co, 'fields') >= 0 ? '+' : ''}${AX.n(fx(P.co, 'fields'))} fields, full hierarchy ${AX.n(nb.m.full)} → ${AX.n(P.co.m.full)} deals (${AX.pct(P.co.m.full, N)}).`, 'Click ID and Referral URL keep the conservative one-day rule; conflicts, dates, hierarchy and existing fields are unchanged. The name agreement is repeated evidence from the same contact record, so it supports origin, not the booking click.'],
        opts: ['Approve it as its own Medium group, labelled Contact Origin, after a sample check against the booking records', 'Keep the notebook rules: hold ad set and ad for older contacts'], def: 0,
        why: 'Contact-origin attribution answers which ad brought the person in. It is consistent across the three levels and clearly labelled; whether it is the attribution you want for the deal is a business decision.', recipes: ['R51'] },
      { id: 'revised', g: 'rec', t: 'Adopt the revised recovery as labelled Medium groups', q: 'Should names read in any field, intersected across Pipedrive and GHL and timed by a GHL contact, propose campaign, ad set and ad?',
        ev: P.rv ? [`Proposed fields ${AX.n(nb.m.fields)} (notebook) → ${AX.n(P.co.m.fields)} (Contact Origin) → ${AX.n(P.rv.m.fields)} (revised); full hierarchy ${AX.n(nb.m.full)} → ${AX.n(P.co.m.full)} → ${AX.n(P.rv.m.full)} deals (${AX.pct(P.rv.m.full, N)}). High is unchanged (${AX.n(P.rv.m.high)}).`,
          `Campaign: ${AX.n(P.rv.ra.new.campaign.reduce((a, x) => a + x[1], 0))} name-only deals gain a timed GHL capture of the same campaign (R61). Ad set / ad: names in UTM_Content / utm_content / utm_term, combined across levels; Medium only under an accepted parent with GHL timing proof (R62).`,
          `Still held: Pipedrive-only names (${AX.n((P.rv.ra.held.adset.find(x => x[2] === 'Pipedrive name only') || [0, 0, 0, 0])[3])} ad sets, R63), conflicts and ambiguous names (${AX.n((P.rv.ra.held.adset.find(x => x[2] === 'conflicting / ambiguous') || [0, 0, 0, 0])[3])} ad sets, R64), impossible dates and hierarchy breaks.`] : [],
        opts: ['Approve as its own Medium groups (GHL campaign name within 24 h; GHL name within 24 h / contact origin) after a sample check', 'Approve only the campaign rule (R8) for now', 'Keep the notebook rules'], def: 0,
        why: 'Every new proposal rests on two captures that agree, one of them timed within 24 h of the deal; measured against IDs on the same deals, such names disagree with them about 1.3% of the time. Nothing reaches High, and no safeguard was relaxed.', recipes: ['R61', 'R62', 'R63', 'R64'] },
      { id: 'names', g: 'rec', t: 'Keep name-only deals on hold; use names only as corroboration', q: 'How should deals supported only by an exact campaign name be handled?',
        ev: [`${AX.n(nameOnly)} deals have only name evidence for the campaign; ${nameOnlyProp ? AX.n(nameOnlyProp) + ' are proposed' : 'none is proposed: the notebook holds them all (Review tier)'}.`, `As corroboration names matter: without name matching, ${AX.n(-fx(P.noname, 'deals'))} fewer deals would have a proposal (${AX.n(-fx(P.noname, 'fields'))} fewer fields).`, 'Only names that map to exactly one campaign are used; reused names never are.'],
        opts: ['Keep held; spot-check a sample of name-only deals before changing the rule', 'Allow unique-name matches as Medium proposals', 'Drop name matching entirely'], def: 0,
        why: 'Names are editable and some were reused; a unique name is useful corroboration of an ID, but on its own it is weaker than an ID.', recipes: ['R05', 'R43'] },
      { id: 'conflict', g: 'inv', t: 'Keep conflicts on hold and review them', q: 'What happens to deals whose sources disagree?',
        ev: [`${AX.n(conflicts)} cross-source and ${AX.n(internal)} internal conflicts; nothing is assigned to them.`], opts: ['Keep on hold; review a list', 'Pick the majority source'], def: 0,
        why: 'There is no ground truth to break a tie; a majority rule would assign IDs with unknown error.', recipes: ['R53'] },
      { id: 'dates', g: 'inv', t: 'Fetch the missing ad set dates from Meta', q: 'How should candidates without a creation date be treated?',
        ev: [`${AX.n(T.data.recipes.find(r => r.id === 'R04').expect.distinct)} ad sets are known only through their ads: no name, no creation date.`, `${AX.n(s.rejected)} deals had evidence created after the deal (rejected).`, `Without date validation: ${fx(P.notime, 'deals') >= 0 ? '+' : ''}${AX.n(fx(P.notime, 'deals'))} deals, ${fx(P.notime, 'fields') >= 0 ? '+' : ''}${AX.n(fx(P.notime, 'fields'))} fields.`],
        opts: ['Missing date = unverified (hold); fetch created_time via the Meta API', 'Treat a missing date as passing'], def: 0,
        why: 'A missing date is unknown, not a pass; impossible dates do occur.', recipes: ['R04', 'R54'] },
      { id: 'scopeq', g: 'inv', t: 'Review the additional scope candidates separately', q: 'Should deals outside the paid-Meta population be added?',
        ev: [`${AX.n(T.data.decide.scope_queue)} deals outside the ${AX.n(N)} look possibly Meta-related and are held in a separate queue.`], opts: ['Review separately; do not merge yet', 'Add them to the population'], def: 0,
        why: 'Re-classifying other channels as Meta would change every denominator.', recipes: ['R20'] },
      { id: 'ids', g: 'imp', t: 'Write Meta IDs onto the deal at creation', ev: ['Campaign_ID, AdSet_ID and Ad_ID are empty on every paid-Meta deal (R24 = 0).', `${AX.n(s.urlId)} deals have IDs only inside a URL.`], why: 'Map GHL campaign_id / adset_id / ad_id and the landing-URL utm_id / fbc_id / h_ad_id into the Pipedrive fields when the deal is created.', recipes: ['R24', 'R12'] },
      { id: 'ghlid', g: 'imp', t: 'Store the GHL contact ID on every deal', ev: [`GHL ID is empty on all ${AX.n(N)} deals (R25 = 0); ${AX.n(N - s.contact)} deals could not be matched by e-mail.`], why: 'A stored ID removes the dependency on a unique e-mail.', recipes: ['R25', 'R28'] },
      { id: 'click', g: 'imp', t: 'Keep the deal-level click and landing URL', ev: [`${AX.n(s.late)} contacts are more than a day older than their deal: GHL keeps the first touch, not the click that produced the deal.`, '132 Referral URL cells hold a single space.'], why: 'Capture fbclid and the full landing URL on the deal itself, and trim values on write.', recipes: ['R51', 'R26'] },
      { id: 'macros', g: 'imp', t: 'Put ID parameters on every ad URL', ev: [`${AX.n(T.data.recipes.find(r => r.id === 'R12').expect.rows)} of ${AX.n(T.data.recipes.find(r => r.id === 'R10').expect.rows)} paid-Meta contacts arrived with the campaign ID (utm_id) in the URL; the rest rely on names.`, `Reused names: ${AX.n(T.data.recipes.find(r => r.id === 'R05').expect.distinct)} campaign, ${AX.n(T.data.recipes.find(r => r.id === 'R06').expect.distinct)} ad set and ${AX.n(T.data.recipes.find(r => r.id === 'R07').expect.distinct)} ad names.`], why: 'Use Meta\'s ID macros ({{campaign.id}}, {{adset.id}}, {{ad.id}}) on every ad, so recovery never depends on names that change and repeat.', recipes: ['R12', 'R07'] },
      { id: 'export', g: 'imp', t: 'Export complete Meta lookups', ev: [`${AX.n(T.data.recipes.find(r => r.id === 'R04').expect.distinct)} ad sets are missing from the Ad_Sets tab.`], why: 'Include every ad set (archived too) with created_time.', recipes: ['R04'] },
    ];
    const KEY = 'ads-tut-decide-v1';
    const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
    const state = id => saved[id] || {};
    const G = { rec: ['Recommend', 'What to recommend for approval'], inv: ['Investigate', 'What needs more evidence first'], imp: ['Improve', 'What to change going forward'] };
    el.innerHTML = intro('Decide: what to recommend, investigate and improve',
      'Each point states the evidence (with the recipe that reproduces it), the options and a reasoned default. Change any choice or add a note; the summary below updates and can be copied. Choices stay in this browser.') +
      Object.keys(G).map(g => `<div class="card tcard dec-g"><h3>${G[g][0]} <span class="muted small">— ${G[g][1]}</span></h3>${ITEMS.filter(i => i.g === g).map(i => {
        const S = state(i.id), pick = S.pick != null ? S.pick : i.def;
        return `<div class="dec ${S.off ? 'off' : ''}" data-id="${i.id}"><label class="dec-on"><input type="checkbox" ${S.off ? '' : 'checked'} data-k="on"> Include</label><div class="dec-b"><b>${esc(i.t)}</b>${i.q ? `<div class="muted small">${esc(i.q)}</div>` : ''}
          <ul class="dec-ev">${i.ev.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          ${i.opts ? `<div class="dec-opts">${i.opts.map((o, j) => `<label class="${j === i.def ? 'rec' : ''}"><input type="radio" name="d-${i.id}" value="${j}" ${j === pick ? 'checked' : ''} data-k="pick"> ${esc(o)}${j === i.def ? ' <span class="rectag">suggested</span>' : ''}</label>`).join('')}</div>` : ''}
          <p class="small dec-why"><b>Why.</b> ${esc(i.why)}</p>
          <div class="dec-foot">${i.recipes.map(r => `<button class="btn sm" data-r="${r}">Reproduce ${r} →</button>`).join('')}<input class="dec-note" data-k="note" placeholder="Your note (optional)" value="${esc(S.note || '')}"></div></div></div>`;
      }).join('')}</div>`).join('') +
      `<div class="card tcard"><div class="card-head"><div><h3>Decision summary</h3><p class="sub">Plain text, ready to paste into an e-mail or a doc. Numbers come from the 8 Dec snapshot.</p></div><div class="card-tools"><button class="btn primary" data-a="copy">Copy summary</button></div></div><textarea class="dec-sum" readonly rows="22" aria-label="Decision summary"></textarea></div>`;
    const summary = () => {
      const lines = [`Meta attribution backfill: recommendation for review (8 Dec 2026 snapshot)`, '',
        `Basis: ${AX.n(N)} paid-Meta deals; ${AX.n(s.proposedFields)} fields proposed on ${AX.n(s.proposedDeals)} deals (${AX.n(high)} High, ${AX.n(med)} Medium); nothing written. Rule replay matches the notebook on ${AX.n(T.data.parity.deals_identical)}/${AX.n(T.data.parity.deals)} deals; ${T.data.recipes.filter(r => r.nb).length} notebook figures reproduced from the raw sheets.`, ''];
      Object.keys(G).forEach(g => {
        const its = ITEMS.filter(i => i.g === g && !state(i.id).off); if (!its.length) return;
        lines.push(G[g][0].toUpperCase());
        its.forEach(i => { const S = state(i.id), pick = S.pick != null ? S.pick : i.def; lines.push(`- ${i.opts ? i.opts[pick] : i.t}. ${i.ev[0]}${S.note ? ' Note: ' + S.note : ''}`); });
        lines.push('');
      });
      lines.push('Hypothetical policies (e.g. wider timing windows) are rule re-runs for comparison, not notebook results. No production updates have been made.');
      el.querySelector('.dec-sum').value = lines.join('\n');
    };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* ignore */ } summary(); };
    el.addEventListener('change', e => {
      const d = e.target.closest('.dec'); if (!d) return; const id = d.dataset.id, k = e.target.dataset.k; saved[id] = saved[id] || {};
      if (k === 'on') { saved[id].off = !e.target.checked; d.classList.toggle('off', !e.target.checked); }
      if (k === 'pick') saved[id].pick = +e.target.value;
      save();
    });
    el.addEventListener('input', e => { if (e.target.dataset.k !== 'note') return; const id = e.target.closest('.dec').dataset.id; saved[id] = saved[id] || {}; saved[id].note = e.target.value; save(); });
    el.addEventListener('click', e => {
      const r = e.target.closest('[data-r]'); if (r) return goReproduce({ recipe: r.dataset.r });
      const c = e.target.closest('[data-a="copy"]'); if (c) navigator.clipboard.writeText(el.querySelector('.dec-sum').value).then(() => { c.textContent = 'Copied ✓'; setTimeout(() => { c.textContent = 'Copy summary'; }, 1500); });
    });
    summary();
  }
})();
