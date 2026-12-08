/* Systems and data architecture: the system map, field availability, identifier anatomy, Meta hierarchy. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, NB = D.NB, P = D.profile;
  const ghlField = Object.fromEntries(P.ghl.fields.map(([f, a, m]) => [f, { all: a, meta: m }]));
  const pdField = Object.fromEntries(P.pd);
  const param = Object.fromEntries(P.ghl.params.map(([k, a, m]) => [k, { all: a, meta: m }]));

  const NODES = {
    meta: { x: 20, y: 40, w: 244, h: 156, kick: 'META ADS', title: 'Campaign → Ad set → Ad',
      lines: [`${NB.sources.meta_campaigns} campaigns · ${NB.hierarchy.adset_master} ad sets · ${AX.n(NB.sources.meta_ads)} ads`, `${NB.hierarchy.adsets_missing_from_lookup} ad sets known only from the Ads tab`, 'Stable 17-digit IDs; names editable', 'Creative ID: deferred'],
      detail: `<h4>Meta Object Lookups (6 Dec 2026)</h4><p>Campaigns (41), Ad_Sets (100) and Ads (1,349) tabs with names, status, objective and created dates. Every ID is unique and digit-only and every parent link agrees. <b>103 ad set IDs</b> referenced by ads are missing from the Ad_Sets tab, so the reference holds 203 ad sets, 103 of them without a name or a creation date. That gap later leaves <b>${AX.n(NB.temporal_audit['Ad Set'][3])} ad set candidates</b> with no date to check against the deal.</p><p class="small muted">Names are not unique: 1 of 40 campaign names, 13 of 82 ad set names and 287 of 377 ad names map to more than one ID.</p>` },
    url: { x: 304, y: 40, w: 232, h: 156, kick: 'LANDING PAGE URL', title: 'UTMs + Meta parameters',
      lines: ['utm_source / medium / campaign', 'utm_id · fbc_id · h_ad_id IDs', 'fbclid click ID', `${AX.n(P.ghl.landing_with_params)} stored URLs carry parameters`],
      detail: `<h4>The landing URL is where the stable IDs travel</h4><p>When someone clicks an ad, the URL carries names (utm_campaign, utm_term, utm_content) and, for part of the history, IDs (utm_id = campaign, fbc_id = ad set, h_ad_id = ad) plus Meta's click ID (fbclid). GHL stores the full landing page on the contact. Parameter meanings were <b>verified against the Meta lookups</b>, not assumed from their names. See the anatomy below.</p>` },
    ghl: { x: 576, y: 40, w: 244, h: 156, kick: 'GO HIGH LEVEL (GHL)', title: 'Contact records',
      lines: [`${AX.n(NB.sources.ghl_contacts)} contacts · ${AX.n(NB.population.ghl_paid_meta)} paid Meta`, `landing_page on ${AX.n(ghlField.landing_page.all)} · fbclid on ${AX.n(ghlField.fbclid.all)}`, `campaign_id field on ${AX.n(ghlField.campaign_id.all)}`, `Google click ID on ${ghlField.GoogleClickID.all} (out of scope)`],
      detail: `<h4>GHL contacts hold most of the evidence</h4><p>The contact keeps UTM fields, a fbclid field, campaign / ad set / ad ID fields and the full landing URL. Parsing those URLs recovered <b>${AX.n(NB.ghl_recovery.resolved_all.campaign)}</b> campaign, <b>${AX.n(NB.ghl_recovery.resolved_all.adset)}</b> ad set and <b>${AX.n(NB.ghl_recovery.resolved_all.ad)}</b> ad IDs across all contacts without conflicts, and <b>${AX.n(NB.ghl_recovery.click_new)}</b> extra click IDs. But it is contact-level evidence: one person, possibly several clicks.</p><p class="small muted">Google Ads click IDs (GoogleClickID) exist on ${ghlField.GoogleClickID.all} contacts; this investigation covers Meta only.</p>` },
    pd: { x: 908, y: 40, w: 252, h: 156, kick: 'PIPEDRIVE', title: 'Deals (the reporting target)',
      lines: [`${AX.n(NB.sources.pd_deals)} deals · ${AX.n(NB.population.pd_candidates)} paid Meta`, 'Campaign / Ad set / Ad ID fields: 0', `GHL ID: 0 · Click ID: 0 · Referral URL: ${pdField['Referral URL']}`, `UTM campaign name on ${AX.n(pdField['UTM campaign (name)'])}`],
      detail: `<h4>Pipedrive has the target fields, but they are empty</h4><p>Pipedrive has six attribution custom fields (Campaign, Ad Set, Ad, Click ID, Referral URL, Creative). In the working population all are empty except <b>${pdField['Referral URL']}</b> referral URLs, and the GHL ID field that would link a deal to its contact is empty on every deal. What the deals do have is names: UTM campaign on ${AX.n(pdField['UTM campaign (name)'])}, UTM content on ${AX.n(pdField['UTM content (ad name)'])} and Keyword on ${pdField['Keyword / UTM term (ad set name)']}. Only ${NB.pd_direct_evidence.UTM_Campaign[1]} campaign names, ${NB.pd_direct_evidence.Keyword[2]} keywords and ${NB.pd_direct_evidence.UTM_Content[3]} contents are actual Meta IDs.</p>` },
    sheets: { x: 120, y: 318, w: 380, h: 92, kick: 'GOOGLE SHEETS · LANDING LAYER', title: 'Three workbooks, read as strings',
      lines: ['Meta Object Lookups – Dec 6 · DIM – GHL Contacts', 'DIM – Pipedrive_API (+ corrections tabs)'],
      detail: `<h4>Google Sheets is the shared landing layer</h4><p>The notebook reads all three systems from Google Sheets with gspread, as strings, so IDs are not rounded on import (rounding that already happened inside a sheet cannot be reversed). The workbooks also hold manual "Campaign_Corrections" tabs: in Pipedrive's, all 84 Keyword values turned out to be ad set IDs.</p>` },
    sync: { x: 540, y: 318, w: 300, h: 92, kick: 'SYNC LAYER (AIRBYTE / API JOBS)', title: 'Outside this analysis',
      lines: ['How the sheets are refreshed is not in the', 'notebook; extracts carry date_last_run only'], dashed: true,
      detail: `<h4>The sync layer is not part of the evidence</h4><p>The extracts carry <code>date_last_run</code> stamps, but no Airbyte or other sync metadata, and the notebook does not reference a sync tool. The investigation therefore starts at the Google Sheets snapshots. A permanent pipeline (Roadmap) would land the same IDs in a warehouse directly.</p>` },
    nb: { x: 880, y: 318, w: 280, h: 92, kick: 'COLAB NOTEBOOK → REVIEW PACKAGE', title: 'Read-only analysis',
      lines: ['9 private CSVs: proposals, evidence, queues', 'No API calls · no writes'],
      detail: `<h4>The notebook only reads</h4><p>Sections 2–6 build reference tables, match identities, recover IDs, validate them and prepare a field-level proposal. Section 6.4 exports a private review package (coverage, 5,702 pending fields, all 22,140 field decisions, per-deal evidence, exceptions and the scope, fuzzy and bottom-up queues). Sections 7 (approved writes) and 8 (read-back) have not started.</p>` },
  };
  const EDGES = [
    { from: 'meta', to: 'url', cls: 'obs', label: 'ad click → URL parameters', path: 'M264,96 L304,96' },
    { from: 'url', to: 'ghl', cls: 'obs', label: 'stored on contact', path: 'M536,96 L576,96' },
    { from: 'ghl', to: 'pd', cls: 'inf', label: `e-mail: ${AX.n(NB.identity.unique_email)}`, path: 'M820,86 L908,86' },
    { from: 'ghl', to: 'pd', cls: 'broken', label: 'GHL ID: 0', path: 'M820,150 L908,150' },
    { from: 'pd', to: 'meta', cls: 'broken', label: 'Campaign / Ad set / Ad ID fields: 0 of 4,428', path: 'M1034,40 C1034,-10 142,-10 142,40' },
    { from: 'pd', to: 'meta', cls: 'name', label: `UTM names → name matching (${AX.n(NB.name_potential['Unique ID candidate'])} unique)`, path: 'M1000,196 C1000,262 200,262 200,196' },
    { from: 'meta', to: 'sheets', cls: 'data', path: 'M120,196 L200,318' },
    { from: 'ghl', to: 'sheets', cls: 'data', path: 'M698,196 C698,280 470,270 440,318' },
    { from: 'pd', to: 'sheets', cls: 'data', path: 'M1000,196 C1000,300 520,290 480,318' },
    { from: 'sheets', to: 'nb', cls: 'data', path: 'M500,400 C700,430 820,420 880,384' },
    { from: 'sync', to: 'sheets', cls: 'data', path: 'M540,364 L500,364' },
  ];

  function sysmap(active) {
    let s = '';
    EDGES.forEach((e, k) => {
      s += `<path id="sysE${k}" class="edge ${e.cls}" d="${e.path}"/>`;
      if (e.cls === 'obs' || e.cls === 'inf' || e.cls === 'name') s += `<circle class="flowdot" r="3.2" fill="var(--b-${e.cls === 'inf' ? 'contact' : e.cls})"><animateMotion dur="2.6s" repeatCount="indefinite"><mpath href="#sysE${k}"/></animateMotion></circle>`;
    });
    Object.entries(NODES).forEach(([k, n]) => {
      s += `<g class="node ${k === active ? 'is-on' : ''}" data-node="${k}" tabindex="0" role="button" aria-label="${n.kick}: ${n.title}">
        <rect class="box" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="12" ${n.dashed ? 'style="stroke-dasharray:6 5"' : ''}/>
        <text class="n-kick" x="${n.x + 14}" y="${n.y + 22}">${n.kick}</text>
        <text class="n-title" x="${n.x + 14}" y="${n.y + 42}">${AX.esc(n.title)}</text>
        ${n.lines.map((l, i) => `<text class="n-line ${i ? 'm' : ''}" x="${n.x + 14}" y="${n.y + 64 + i * 19}">${AX.esc(l)}</text>`).join('')}</g>`;
    });
    // edge labels on top
    const lab = (x, y, t, anchor) => `<rect class="e-lab-bg" x="${anchor === 'middle' ? x - t.length * 3.2 - 6 : x - 4}" y="${y - 12}" width="${t.length * 6.4 + 12}" height="17" rx="4"/><text class="e-lab" x="${x}" y="${y}" text-anchor="${anchor || 'start'}">${AX.esc(t)}</text>`;
    s += lab(591, 8, EDGES[4].label, 'middle');
    s += lab(600, 268, EDGES[5].label, 'middle');
    s += lab(864, 76, EDGES[2].label, 'middle').replace('e-lab"', 'e-lab" style="font-size:10px"');
    s += lab(864, 140, EDGES[3].label, 'middle').replace('e-lab"', 'e-lab" style="font-size:10px"');
    return `<svg viewBox="0 -20 1180 440" role="group" aria-label="System map">${s}</svg>`;
  }

  function availability() {
    const rows = [
      ['Campaign ID', pdField['Campaign ID'], ghlField.campaign_id, 'id'],
      ['Ad set ID', pdField['Ad Set ID'], ghlField.adset_id, 'id'],
      ['Ad ID', pdField['Ad ID'], ghlField.ad_id, 'id'],
      ['Click ID (fbclid)', pdField['Click ID (fbclid)'], ghlField.fbclid, 'ck'],
      ['Landing / referral URL', pdField['Referral URL'], ghlField.landing_page, 'ck'],
      ['Campaign name (utm_campaign)', pdField['UTM campaign (name)'], ghlField.utm_campaign, 'nm'],
      ['Ad set name (utm_term / Keyword)', pdField['Keyword / UTM term (ad set name)'], ghlField.utm_term, 'nm'],
      ['Ad name (utm_content)', pdField['UTM content (ad name)'], ghlField.utm_content, 'nm'],
      ['GHL contact ID on the deal', pdField['GHL contact ID'], null, 'id'],
      ['Creative ID', pdField['Creative ID'], null, 'id'],
    ];
    const N = NB.population.pd_candidates, G = NB.population.ghl_paid_meta, GA = NB.sources.ghl_contacts;
    const bar = (v, n, k) => v == null ? '<span class="muted small">not in this system</span>' :
      `<div style="display:flex;align-items:center;gap:.5rem"><div class="meter ${v / n > .5 ? 'good' : ''}" style="flex:1"><b style="width:${Math.max(v ? 1.5 : 0, 100 * v / n)}%;background:${v === 0 ? 'transparent' : k === 'nm' ? 'var(--b-name)' : k === 'ck' ? 'var(--b-contact)' : 'var(--b-obs)'}"></b></div><span class="num small" style="width:92px;text-align:right">${AX.n(v)} · ${AX.pct(v, n, 0)}</span></div>`;
    return `<table class="tbl"><thead><tr><th>Identifier</th><th>Pipedrive · ${AX.n(N)} paid-Meta deals</th><th>GHL · ${AX.n(G)} paid-Meta contacts</th><th>GHL · all ${AX.n(GA)} contacts</th></tr></thead><tbody>${
      rows.map(([l, p, g, k]) => `<tr><td><b>${l}</b></td><td>${bar(p, N, k)}</td><td>${g ? bar(g.meta, G, k) : bar(null)}</td><td>${g ? bar(g.all, GA, k) : bar(null)}</td></tr>`).join('')}</tbody></table>`;
  }

  const TOKENS = [
    ['https://<landing page>/?', 'cl', null, 'The page the ad sends people to. GHL stores the full URL on the contact (landing_page); Pipedrive has a Referral URL field.'],
    ['utm_source=fb', 'nm', 'utm_source', 'Platform. Paid Meta = fb / ig / facebook / instagram / meta / an / th / threads / audience_network with medium paid / paid_ads.'],
    ['&utm_medium=paid', 'nm', 'utm_medium', 'Paid vs organic. Combined with source to define the paid-Meta population (UTM route: 2,587 deals).'],
    ['&utm_campaign=<campaign name>', 'nm', 'utm_campaign', 'A campaign NAME. Editable and reusable: the same historical name pointed to seven campaign IDs.'],
    ['&utm_id=<campaign ID>', 'id', 'utm_id', 'The campaign ID. Validated against the Meta campaign list; also used to learn historical campaign names (alias table).'],
    ['&utm_term=<ad set name>', 'nm', 'utm_term', 'An ad set NAME (Pipedrive stores it as Keyword). Unique within its campaign 87.6% of the time, globally only 64.9%.'],
    ['&utm_content=<ad name>', 'nm', 'utm_content', 'An ad NAME. Unique within its ad set 98.4% of the time, globally only 26.1%.'],
    ['&fbc_id=<ad set ID>', 'id', 'fbc_id', 'Despite its name, this parameter matched ad set IDs in the Meta lookups.'],
    ['&h_ad_id=<ad ID>', 'id', 'h_ad_id', 'The ad ID. Its parents (ad set, campaign) follow from the Meta hierarchy.'],
    ['&fbclid=<click ID>', 'ck', 'fbclid', 'Meta\'s click identifier for one click. Recovered from URLs for 4,301 contacts that lacked it in the fbclid field.'],
  ];
  function anatomy() {
    return `<div class="anatomy" id="anat">${TOKENS.map(([t, c], k) => `<span class="tok ${c}" data-k="${k}" tabindex="0">${AX.esc(t)}</span>`).join('')}</div>
      <div class="legend" style="margin-top:.6rem"><span><i class="sw" style="background:var(--b-obs)"></i>stable ID</span><span><i class="sw" style="background:var(--b-name)"></i>name (can change)</span><span><i class="sw" style="background:var(--b-contact)"></i>click / URL</span><span class="muted">Illustrative structure, not a record. Hover or focus a part.</span></div>
      <div class="tok-detail card" id="tokDetail" style="box-shadow:none"></div>`;
  }
  function tokDetail(k) {
    const [t, , key, txt] = TOKENS[k];
    const c = key && param[key];
    return `<b class="mono">${AX.esc(t.replace(/^&/, ''))}</b><p style="margin:.3rem 0">${txt}</p>${c ? `<p class="small muted" style="margin:0">Present in <b>${AX.n(c.all)}</b> stored GHL landing URLs (${AX.n(c.meta)} on paid-Meta contacts).</p>` : ''}`;
  }

  function sunburst(T) {
    const camps = D.refs.camp, sets = D.refs.adset;
    const children = camps.map((c, ci) => {
      const ch = sets.filter(s => s[2] === ci).map(s => ({ name: s[1] || s[0] + ' (no name)', value: Math.max(1, s[5]), listed: s[4],
        itemStyle: { color: s[4] ? T.seq[4] : T.b.name, borderColor: T.surface, borderWidth: 1 } }));
      return { name: c[1], value: ch.reduce((a, b) => a + b.value, 0), children: ch, itemStyle: { color: c[3] === 'ACTIVE' ? T.seq[6] : T.deemph, borderColor: T.surface, borderWidth: 1.5 } };
    });
    return AX.base(T, {
      tooltip: AX.tip(T, { formatter: p => { const d = p.data; if (d.children) return `<b>${AX.esc(d.name)}</b><br>${d.children.length} ad sets · ${AX.n(d.value)} ads`; return `<b>${AX.esc(d.name)}</b><br>${d.listed ? 'Listed in the Ad_Sets tab' : 'Known only from the Ads tab: no name, no date'}<br>${AX.n(d.value)} ads`; } }),
      series: [{ type: 'sunburst', radius: ['25%', '96%'], data: children, sort: null, nodeClick: false,
        label: { show: false }, emphasis: { focus: 'ancestor' },
        levels: [{}, { r0: '25%', r: '57%', label: { show: false } }, { r0: '58%', r: '96%', label: { show: false } }] }],
      graphic: [{ type: 'text', left: 'center', top: 'middle', style: { text: '41\ncampaigns', fill: T.inkStrong, font: '600 11px Inter', lineHeight: 14, textAlign: 'center' } }],
    });
  }

  AX.renderSystems = function () {
    const el = AX.root('systems');
    el.innerHTML = `
      <div class="sec-head"><p class="kicker">01 · Systems and data architecture</p>
        <h2>Four systems, one missing link</h2>
        <p class="lede">An ad click travels from Meta through a landing URL into a GHL contact, and a sales call later creates a Pipedrive deal. The IDs that would connect the deal back to the ad were never copied onto it. Click a system to see what it holds.</p></div>
      <div class="sysmap" id="sysmap"></div>
      <div class="legend" style="margin-top:.7rem"><span><i class="sw" style="background:var(--b-obs)"></i>observed: IDs carried by the system itself</span><span><i class="sw" style="background:var(--b-contact)"></i>inferred: identity by e-mail</span><span><i class="sw" style="background:var(--b-name)"></i>inferred: name matching</span><span><i class="sw" style="background:var(--b-amb)"></i>broken: field exists but is empty</span><span><i class="sw" style="background:var(--chart-deemph)"></i>data extract</span></div>
      <div class="card sys-detail" id="sysDetail"></div>
      <div class="card" style="margin-top:1.4rem"><p class="panel-num">Availability</p><h3>Where each identifier exists</h3><p class="sub">Share of records with the field populated. Names are everywhere; stable IDs live almost only on the contact.</p><div class="tbl-wrap" id="avail"></div></div>
      <div class="grid g-37" style="margin-top:1.1rem">
        <div class="card"><p class="panel-num">Meta reference</p><h3>The Meta hierarchy we matched against</h3><p class="sub">Inner ring: 41 campaigns (green = active). Outer ring: 203 ad sets sized by ads; amber = 103 ad sets found only through their ads, with no name or creation date.</p><div class="chart h360" id="sunb"></div></div>
        <div class="card"><p class="panel-num">Identifier anatomy</p><h3>Names versus stable IDs in one landing URL</h3><p class="sub">The same click can carry a campaign's name and its ID. Only the ID survives a rename.</p>${anatomy()}</div>
      </div>`;
    let active = 'pd';
    const sm = AX.$('#sysmap'), det = AX.$('#sysDetail');
    const drawMap = () => { sm.innerHTML = sysmap(active); det.innerHTML = NODES[active].detail; };
    drawMap();
    const pick = e => { const g = e.target.closest('[data-node]'); if (!g) return; active = g.dataset.node; drawMap(); const n = sm.querySelector(`[data-node="${active}"]`); if (n && e.type === 'keydown') n.focus(); };
    sm.addEventListener('click', pick);
    sm.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
    AX.$('#avail').innerHTML = availability();
    AX.chart('sunb', T => sunburst(T));
    const td = AX.$('#tokDetail'), an = AX.$('#anat');
    const setTok = k => { AX.$$('.tok', an).forEach(t => t.classList.toggle('is-on', +t.dataset.k === k)); td.innerHTML = tokDetail(k); };
    setTok(4);
    an.addEventListener('mouseover', e => { const t = e.target.closest('.tok'); if (t) setTok(+t.dataset.k); });
    an.addEventListener('focusin', e => { const t = e.target.closest('.tok'); if (t) setTok(+t.dataset.k); });
  };
})();
