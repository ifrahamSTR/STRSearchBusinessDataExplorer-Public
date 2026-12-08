/* The analytical journey: the notebook from beginning to end, one entry per meaningful step. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, NB = D.NB;
  const N = NB.population.pd_candidates;

  /* ---------- reusable mini charts ---------- */
  function hstack(id, cats, series, o = {}) {
    return AX.chart(id, T => AX.base(T, {
      grid: { left: o.left || 90, right: o.right || 24, top: o.top != null ? o.top : 28, bottom: o.bottom || 8, containLabel: false },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 }, icon: 'roundRect' },
      tooltip: AX.tip(T, { trigger: 'item', formatter: p => `<b>${AX.esc(p.name)}</b><br>${p.marker}${AX.esc(p.seriesName)}: <b>${AX.n(p.value)}</b>${o.total ? ' (' + AX.pct(p.value, o.total(p.dataIndex)) + ')' : ''}` }),
      xAxis: AX.axisVal(T, { max: o.max, show: o.showX !== false }),
      yAxis: AX.axisCat(T, cats, { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontSize: 11.5, fontWeight: 600 } }),
      series: series(T).map(s => Object.assign({ type: 'bar', stack: o.stack === false ? undefined : 'a', barWidth: o.bw || 18, itemStyle: { borderColor: T.surface, borderWidth: 1 },
        label: { show: !!s.lab, position: s.labPos || 'insideLeft', color: s.labColor || '#fff', fontSize: 10.5, fontWeight: 600, formatter: p => p.value > (o.minLab || 0) ? AX.n(p.value) : '' } }, s)),
    }));
  }
  function heat(id, xs, ys, data, o = {}) {
    return AX.chart(id, T => AX.base(T, {
      grid: { left: o.left || 150, right: 10, top: o.top || 36, bottom: 8 },
      tooltip: AX.tip(T, { formatter: p => `<b>${AX.esc(ys[p.value[1]])}</b><br>${AX.esc(xs[p.value[0]])}: <b>${AX.n(p.value[2])}</b>` }),
      xAxis: { type: 'category', data: xs, position: 'top', axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: T.label, fontSize: 10.5, interval: 0, lineHeight: 13 }, splitArea: { show: false } },
      yAxis: { type: 'category', data: ys, inverse: true, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: T.ink2, fontSize: 11, fontWeight: 600 } },
      visualMap: { show: false, min: 0, max: o.max || Math.max(...data.map(d => d[2])), inRange: { color: [T.seq[0], T.seq[2], T.seq[4], T.seq[6]] } },
      series: [{ type: 'heatmap', data, itemStyle: { borderColor: T.surface, borderWidth: 2, borderRadius: 3 },
        label: { show: true, fontSize: 10.5, fontWeight: 600, formatter: p => p.value[2] ? AX.n(p.value[2]) : '', color: T.inkStrong } }],
    }));
  }

  function euler() {
    const u = NB.population.pd_meta_utm, c = NB.population.pd_meta_crm, b = NB.population.pd_both;
    return `<svg viewBox="0 0 420 190" style="width:100%;height:auto" role="img" aria-label="UTM ${u}, CRM ${c}, overlap ${b}">
      <circle cx="150" cy="95" r="80" fill="var(--b-contact)" fill-opacity=".18" stroke="var(--b-contact)" stroke-width="2"/>
      <circle cx="262" cy="95" r="84" fill="var(--b-obs)" fill-opacity=".18" stroke="var(--b-obs)" stroke-width="2"/>
      <text x="112" y="92" text-anchor="middle" style="font-weight:700;fill:var(--ink-strong);font-size:17px">${AX.n(u - b)}</text><text x="112" y="110" text-anchor="middle" style="fill:var(--ink-muted);font-size:11px">UTM only</text>
      <text x="206" y="92" text-anchor="middle" style="font-weight:700;fill:var(--ink-strong);font-size:17px">${AX.n(b)}</text><text x="206" y="110" text-anchor="middle" style="fill:var(--ink-muted);font-size:11px">both</text>
      <text x="300" y="92" text-anchor="middle" style="font-weight:700;fill:var(--ink-strong);font-size:17px">${AX.n(c - b)}</text><text x="300" y="110" text-anchor="middle" style="fill:var(--ink-muted);font-size:11px">CRM source only</text>
      <text x="150" y="14" text-anchor="middle" style="fill:var(--ink-2);font-size:11.5px;font-weight:600">UTM: paid Meta (${AX.n(u)})</text>
      <text x="262" y="186" text-anchor="middle" style="fill:var(--ink-2);font-size:11.5px;font-weight:600">CRM source fields (${AX.n(c)})</text>
      <text x="400" y="30" text-anchor="end" style="fill:var(--ink-strong);font-size:13px;font-weight:700">= ${AX.n(N)}</text></svg>`;
  }

  function upsetScope() {
    const names = ['Uncertain UTM', 'Pipedrive ID', 'GHL contact ID ≤ 1 day', 'Exact campaign name'];
    const combos = NB.scope_combos.slice().sort((a, b) => b[4] - a[4]);
    const W = 500, H = 210, x0 = 196, cw = (W - x0 - 10) / combos.length, max = combos[0][4];
    let s = '';
    combos.forEach((c, k) => {
      const x = x0 + k * cw + cw / 2, h = 90 * c[4] / max;
      s += `<rect x="${x - 8}" y="${100 - h}" width="16" height="${h}" rx="3" fill="var(--accent)"/><text x="${x}" y="${96 - h}" text-anchor="middle" style="font-size:10.5px;font-weight:700;fill:var(--ink-strong)">${c[4]}</text>`;
      const on = [0, 1, 2, 3].filter(j => c[j]);
      names.forEach((_, j) => { s += `<circle cx="${x}" cy="${118 + j * 22}" r="5.5" fill="${c[j] ? 'var(--ink-strong)' : 'var(--chart-deemph-2)'}"/>`; });
      if (on.length > 1) s += `<line x1="${x}" x2="${x}" y1="${118 + on[0] * 22}" y2="${118 + on[on.length - 1] * 22}" stroke="var(--ink-strong)" stroke-width="2"/>`;
    });
    names.forEach((n, j) => { s += `<text x="${x0 - 10}" y="${122 + j * 22}" text-anchor="end" style="font-size:11px;fill:var(--ink-2);font-weight:600">${n} (${NB.scope.flags[['meta_review', 'direct_meta_evidence', 'ghl_meta_evidence', 'name_evidence'][j]]})</text>`; });
    return `<svg viewBox="0 -16 ${W} ${H + 16}" style="width:100%;height:auto" role="img" aria-label="Evidence combinations of the 850 scope-review deals">${s}</svg>`;
  }

  /* ---------- steps ---------- */
  const STEPS = [
    { ref: '§2', title: 'Build a trustworthy Meta reference', tags: ['surprise'],
      q: 'Which campaigns, ad sets and ads exist, and do their IDs and parents agree?',
      a: 'Load the three Meta tabs as text; check that IDs are unique and digit-only; check every parent link; combine ad set links from the Ad_Sets and Ads tabs.',
      f: `All IDs are clean and every parent agrees, but <b>103 ad sets</b> referenced by ads are missing from the Ad_Sets tab, so they have no name or date. Names repeat: <b>287 of 377</b> ad names map to more than one ad.`,
      w: 'Every later match is validated against this reference. The 103 undated ad sets resurface as 1,279 candidates whose dates cannot be checked.',
      viz: id => hstack(id, ['Campaigns', 'Ad sets', 'Ads'], T => [
        { name: 'Name maps to one ID', data: [39, 69, 90], color: T.seq[4] },
        { name: 'Name shared by several IDs', data: [1, 13, 287], color: T.b.amb, lab: false }], { left: 74, total: i => [40, 82, 377][i] }),
      note: 'Distinct names per object. Ad sets: 100 listed + 103 recovered from the Ads tab = 203.' },
    { ref: '§3', title: 'Decide which deals count as paid Meta', tags: ['decision'],
      q: 'Which Pipedrive deals likely came from paid Meta ads?',
      a: 'Two independent classifications: paid-Meta UTM source and medium on the deal, and the CRM source fields. Take the union.',
      f: `Only <b>${AX.n(NB.population.pd_both)}</b> deals satisfy both; the union is <b>${AX.n(N)}</b>. ${NB.population.pd_uncertain} more look uncertain, for example a Meta source with no medium, or an unexpanded <code>{{site_source_name}}</code> macro.`,
      w: 'This fixes the denominator for every percentage on this site. Possible misses are audited later (step 10), not silently added.',
      html: euler },
    { ref: '§3', title: 'Link each deal to its contact', tags: ['dead', 'decision'],
      q: 'Can each deal be linked to the GHL contact that holds its click evidence?',
      a: 'First the GHL ID stored on the deal; then the normalised e-mail, accepting only e-mails that occur once in GHL.',
      f: `The GHL ID field is empty on all ${AX.n(N)} deals: a dead end. E-mail links <b>${AX.n(NB.identity.unique_email)}</b> deals uniquely and <b>0</b> ambiguously; <b>${NB.identity.no_email_match}</b> have no GHL contact.`,
      w: 'A matching person is not proof of the same advertising interaction, so every contact-based link is labelled inferred and later needs timing corroboration.',
      viz: id => hstack(id, ['GHL ID on deal', 'E-mail match'], T => [
        { name: 'Linked', data: [0, NB.identity.unique_email], color: T.b.contact, lab: true },
        { name: 'Several contacts', data: [0, 0], color: T.b.amb },
        { name: 'Not linked', data: [N, NB.identity.no_email_match], color: T.deemph2, lab: true, labColor: T.inkStrong }], { left: 100, max: N, total: () => N, minLab: 0 }) },
    { ref: '§4', title: 'Mine the landing URLs stored on contacts', tags: ['found'],
      q: 'Are stable IDs hidden in the landing-page parameters?',
      a: 'Parse every stored landing URL, keep parameters with a single value, test each against the Meta reference, derive parents from verified children, and reject contradictory evidence.',
      f: `Across all ${AX.n(NB.sources.ghl_contacts)} contacts: <b>${AX.n(NB.ghl_recovery.resolved_all.campaign)}</b> campaign, <b>${AX.n(NB.ghl_recovery.resolved_all.adset)}</b> ad set and <b>${AX.n(NB.ghl_recovery.resolved_all.ad)}</b> ad IDs without conflicts (${NB.ghl_recovery.conflict_contacts} contacts conflicted). <b>${AX.n(NB.ghl_recovery.click_new)}</b> click IDs existed only in URLs, lifting click IDs from ${AX.n(NB.ghl_recovery.click_existing)} to ${AX.n(NB.ghl_recovery.click_total)}.`,
      w: 'This is where most usable evidence comes from. It is contact-level: it describes a click by this person, not necessarily the click that created the deal.',
      viz: id => hstack(id, ['Campaign ID', 'Ad set ID', 'Ad ID', 'Click ID'], T => [
        { name: 'Paid-Meta contacts', data: [NB.ghl_recovery.resolved_paid_meta.campaign, NB.ghl_recovery.resolved_paid_meta.adset, NB.ghl_recovery.resolved_paid_meta.ad, null], color: T.seq[6], lab: true },
        { name: 'Other contacts', data: [NB.ghl_recovery.resolved_all.campaign - NB.ghl_recovery.resolved_paid_meta.campaign, NB.ghl_recovery.resolved_all.adset - NB.ghl_recovery.resolved_paid_meta.adset, NB.ghl_recovery.resolved_all.ad - NB.ghl_recovery.resolved_paid_meta.ad, null], color: T.seq[3] },
        { name: 'Click ID in the fbclid field', data: [null, null, null, NB.ghl_recovery.click_existing - (NB.ghl_recovery.click_existing + NB.ghl_recovery.click_new - NB.ghl_recovery.click_total)], color: T.b.contact, lab: true },
        { name: 'Click ID only in the URL', data: [null, null, null, NB.ghl_recovery.click_new], color: T.series[2], lab: true }], { left: 82 }),
      note: 'Resolved IDs across all GHL contacts (notebook section 4). Click ID total excludes 185 conflicting pairs.' },
    { ref: '§5.1–5.4', title: 'Check what Pipedrive itself knows', tags: ['surprise'],
      q: 'Does the deal carry any IDs of its own?',
      a: 'Test UTM_Campaign, UTM_Content, Keyword and the ID fields against the Meta reference, then parse the deal\'s Referral URL.',
      f: `${AX.n(NB.pd_direct_evidence.UTM_Campaign[0])} deals have a campaign name but only <b>20</b> are IDs; <b>92</b> Keywords are ad set IDs; <b>11</b> contents are ad IDs. In the manual corrections tab, all <b>84</b> Keyword values were ad set IDs. URL parsing adds 30 / 29 / 29, giving <b>144 / 132 / 40</b> campaign / ad set / ad IDs with 0 conflicts.`,
      w: `Deal-level IDs are the strongest evidence (High tier) but exist for about 3% of deals. Where both systems have a campaign ID they agree ${NB.pd_vs_ghl.campaign_id[2]} of ${NB.pd_vs_ghl.campaign_id[2] + NB.pd_vs_ghl.campaign_id[3]} times.`,
      viz: id => hstack(id, ['UTM_Campaign', 'UTM_Content', 'Keyword'], T => [
        { name: 'Is a Meta ID', data: [20, 11, 92], color: T.b.obs, lab: false },
        { name: 'Populated, not an ID', data: [4390 - 20, 1948 - 11, 373 - 92], color: T.b.name, lab: true, labColor: '#111' }], { left: 96, total: i => [4390, 1948, 373][i] }),
      note: 'Populated values among the 4,428 deals, tested against the Meta reference.' },
    { ref: '§5.5–5.7', title: 'Does contact evidence belong to the deal?', tags: ['decision'],
      q: 'When the contact\'s campaign and the deal\'s campaign name disagree, is it timing or naming?',
      a: 'Compare the deal\'s UTM campaign with the contact\'s campaign (name, ID and current Meta name) and measure the time from contact to deal.',
      f: `<b>${AX.n(NB.timing['Within 1 day'])}</b> of ${AX.n(NB.identity.unique_email)} linked deals were created within a day of their contact. <b>${NB.timing_x_agreement['Campaign discrepancy'][2]}</b> of the ${AX.n(NB.campaign_agreement['Campaign discrepancy'])} campaign discrepancies fall inside that same window.`,
      w: 'A short gap supports a match but cannot prove the same click. Most discrepancies are not explained by timing, so names were tested against IDs next. Contradictions are kept, never overwritten.',
      viz: id => heat(id, ['Deal >1 d\nbefore', 'Deal ≤1 d\nbefore', '≤ 1 day', '1–7 d', '7–30 d', '30–90 d', '> 90 d'], Object.keys(NB.timing_x_agreement),
        Object.values(NB.timing_x_agreement).flatMap((row, y) => row.map((v, x) => [x, y, v])), { left: 160, top: 40 }) },
    { ref: '§5.8–5.10', title: 'Can names stand in for IDs?', tags: ['surprise', 'guard'],
      q: 'Can historical campaign names fill the gaps without creating false matches?',
      a: 'Build an alias table from current Meta names plus historical names captured next to a campaign ID in the same URL. Accept only names that map to exactly one ID, then compare with ID evidence.',
      f: `${NB.aliases.names} names, ${NB.aliases.one_id} unique. Names missing from the table tell another story: <b>"call funnel: videos dr launch os"</b> (866 deals) is backed by ID evidence for <b>seven different campaigns</b>.`,
      w: 'Even an exact string match can be wrong. Name-only evidence stays in the Review tier; confidence needs an ID, a second source or timing.',
      viz: id => AX.chart(id, T => network(T)), note: 'Unmapped historical names (left) and the campaigns that GHL IDs within one day point to (right). Line width = supporting deals.' },
    { ref: '§5.11–5.13', title: 'Reject time travel, then consolidate', tags: ['guard'],
      q: 'Which candidates are chronologically possible, and how do the sources combine?',
      a: 'Drop campaign evidence created after the deal; combine Pipedrive, GHL and exact-name candidates; flag disagreements as conflicts; assign preliminary confidence classes.',
      f: `<b>${NB.rejected_temporal_deals}</b> deals had evidence for a campaign created after the deal (47 from GHL, 1 from a name). <b>${AX.n(NB.campaign_candidates)}</b> deals (85.8%) keep a consistent campaign candidate; 154 conflict and 474 are unresolved.`,
      w: 'The classes drive every later decision. High: a direct Pipedrive ID, or GHL + name + timing. Medium: GHL within a day, or GHL + name. Everything else is Review.',
      viz: id => hstack(id, ['Evidence', 'Confidence'], T => {
        const st = NB.campaign_status, cf = NB.campaign_confidence;
        return [
          { name: 'Direct Pipedrive ID', data: [st['Direct Pipedrive evidence'], cf['High - direct Pipedrive ID']], color: T.b.obs },
          { name: 'GHL + name (+ timing)', data: [st['GHL and name agreement'], cf['High - GHL, name and timing'] + cf['Medium - GHL and name agreement']], color: T.seq[4] },
          { name: 'GHL only', data: [st['GHL evidence only'], cf['Medium - GHL ID within 1 day'] + cf['Review - GHL only']], color: T.b.contact },
          { name: 'Name only', data: [st['Exact name evidence only'], cf['Review - exact name only']], color: T.b.name },
          { name: 'Rejected date (Review)', data: [0, cf['Review - rejected temporal evidence']], color: T.series[4] },
          { name: 'Conflict', data: [st['Cross-source conflict - review'] + st['Internal ID conflict - review'], cf['Review - ID conflict']], color: T.b.amb },
          { name: 'Unresolved', data: [st.Unresolved, cf.Unresolved], color: T.deemph2 }];
      }, { left: 82, max: N, total: () => N }),
      note: 'Top: which sources produced the campaign candidate. Bottom: the same 4,428 deals by confidence class. 42 candidates (4 direct Pipedrive, 38 name-only) are sent to Review because other evidence for them was dated after the deal.' },
    { ref: '§5.14–5.16', title: 'Search ad sets and ads inside their parent', tags: ['found'],
      q: 'Can ad set and ad names be matched without ambiguity?',
      a: 'Restrict every name lookup to the candidate\'s parent: ad sets within the campaign, ads within the ad set.',
      f: `Name uniqueness rises from <b>64.9% to 87.6%</b> for ad sets and from <b>26.1% to 98.4%</b> for ads. Result: <b>${AX.n(NB.adset_candidates)}</b> ad set and <b>${AX.n(NB.ad_candidates)}</b> ad candidates.`,
      w: 'Parent constraints make names usable. Children inherit their parent\'s uncertainty, and conflicts are never forced.',
      viz: id => AX.chart(id, T => {
        const u = NB.name_uniqueness, r = k => +(100 * u[k][1] / u[k][0]).toFixed(1);
        const cats = ['Ad set', 'Ad'];
        return AX.base(T, {
          grid: { left: 60, right: 30, top: 26, bottom: 24 },
          legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
          tooltip: AX.tip(T, { formatter: p => `<b>${p.name}</b><br>${p.seriesName}: <b>${p.value}%</b> of name groups are unique` }),
          xAxis: AX.axisVal(T, { min: 0, max: 100, axisLabel: { color: T.label, fontSize: 11, formatter: '{value}%' } }),
          yAxis: AX.axisCat(T, cats, { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontWeight: 600 } }),
          series: [
            { type: 'line', data: [[r('Ad Set - global'), 0], [r('Ad Set - within campaign'), 0]], encode: { x: 0, y: 1 }, lineStyle: { color: T.deemph, width: 3 }, symbol: 'none', silent: true, tooltip: { show: false } },
            { type: 'line', data: [[r('Ad - global'), 1], [r('Ad - within ad set'), 1]], encode: { x: 0, y: 1 }, lineStyle: { color: T.deemph, width: 3 }, symbol: 'none', silent: true, tooltip: { show: false } },
            { name: 'Searched globally', type: 'scatter', data: [[r('Ad Set - global'), 0], [r('Ad - global'), 1]], symbolSize: 13, itemStyle: { color: T.b.name, borderColor: T.surface, borderWidth: 2 }, label: { show: true, position: 'bottom', formatter: p => p.value[0] + '%', color: T.ink2, fontSize: 11 } },
            { name: 'Searched within the parent', type: 'scatter', data: [[r('Ad Set - within campaign'), 0], [r('Ad - within ad set'), 1]], symbolSize: 13, itemStyle: { color: T.seq[6], borderColor: T.surface, borderWidth: 2 }, label: { show: true, position: 'bottom', formatter: p => p.value[0] + '%', color: T.ink2, fontSize: 11, fontWeight: 700 } },
          ].map(s => Object.assign(s, { tooltip: s.tooltip || { formatter: p => `<b>${cats[p.value[1]]}</b><br>${p.seriesName}: <b>${p.value[0]}%</b> of name groups unique` } })),
        });
      }) },
    { ref: '§5.17–5.18', title: 'Audit scope and hierarchy', tags: ['guard'],
      q: 'Are we missing paid-Meta deals, or assigning impossible IDs?',
      a: `Scan the ${AX.n(NB.scope.outside)} deals outside the population for Meta evidence; re-check every retained candidate\'s hierarchy and creation date.`,
      f: `<b>${NB.scope.review}</b> more deals show paid-Meta evidence, mostly GHL contact IDs, and are held for a separate scope review. Hierarchy conflicts: <b>0</b>. No candidate was created after its deal, but <b>${AX.n(NB.temporal_audit['Ad Set'][3])}</b> ad set candidates have no date.`,
      w: 'Missing dates are unknown evidence, not passed checks. Scope candidates stay separate so other channels (creator partners, partnerships) are not reclassified as paid Meta.',
      html: upsetScope, note: 'Evidence combinations of the 850 scope-review deals (UpSet): each column is one combination of the four flags below.' },
    { ref: '§5.19', title: 'Fuzzy matching: suggestions only', tags: ['dead'],
      q: 'Could near-identical names recover more?',
      a: 'Normalise names, compare within the parent, and keep up to three chronologically possible suggestions at ≥ 80% similarity.',
      f: `Suggestions for <b>${NB.fuzzy.campaign[0]}</b> campaign, <b>${NB.fuzzy.adset[0]}</b> ad set and <b>${NB.fuzzy.ad[0]}</b> ad gaps. A 100% normalised match can still be wrong: "Call Funnel: VIDEOS DR Launch OS" scores 100% on one campaign and 96.7% on another.`,
      w: 'Never approved on similarity alone. Kept as a review queue (scenario S5 shows them as possibilities), never as accepted IDs.',
      viz: id => AX.chart(id, T => {
        const bins = [80, 85, 90, 95, 99, 100.01], lab = ['80–85', '85–90', '90–95', '95–99', '99–100'];
        const byRank = [1, 2, 3].map(r => lab.map((_, b) => D.fuzzy.filter(x => x[6] === r && x[5] >= bins[b] && x[5] < bins[b + 1]).length));
        return AX.base(T, {
          grid: { left: 44, right: 10, top: 28, bottom: 22 },
          legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
          tooltip: AX.tip(T, { trigger: 'axis', axisPointer: { type: 'shadow' } }),
          xAxis: AX.axisCat(T, lab.map(l => l + '%')), yAxis: AX.axisVal(T),
          series: ['Top suggestion', 'Second', 'Third'].map((n, k) => ({ name: n, type: 'bar', stack: 'a', barWidth: 22, data: byRank[k], itemStyle: { color: [T.b.sugg, T.seq[3], T.deemph][k], borderColor: T.surface, borderWidth: 1 } })),
        });
      }), note: `All ${AX.n(D.fuzzy.length)} suggestions by similarity. Most top suggestions are near-perfect matches, which is exactly why similarity alone cannot decide.` },
    { ref: '§5.20', title: 'Consolidate click IDs and referral URLs', tags: ['found'],
      q: 'Which click ID and landing URL belongs on each deal?',
      a: 'Combine the Pipedrive field and URL with the GHL field and URL; accept agreement or a single source, flag disagreement for review.',
      f: `Click ID candidates for <b>${AX.n(NB.consolidated['Click ID'])}</b> deals (${AX.n(NB.click_source.GHL)} from GHL alone), <b>${NB.click_source['Conflict - review']}</b> conflicts. Referral URL candidates for <b>${AX.n(NB.consolidated['Referral URL'])}</b>, <b>${NB.referral_source['Conflict - review']}</b> conflicts.`,
      w: 'Full URL strings are preserved, since different strings may be the same interaction. GHL-only click evidence still needs corroboration in 6.2.',
      viz: id => hstack(id, ['Click ID', 'Referral URL'], T => [
        { name: 'Pipedrive', data: [NB.click_source.Pipedrive, NB.referral_source.Pipedrive], color: T.b.obs },
        { name: 'Both agree', data: [NB.click_source['Both agree'], NB.referral_source['Both agree']], color: T.seq[6] },
        { name: 'GHL only', data: [NB.click_source.GHL, NB.referral_source.GHL], color: T.b.contact, lab: true },
        { name: 'Conflict', data: [NB.click_source['Conflict - review'], NB.referral_source['Conflict - review']], color: T.b.amb },
        { name: 'Unresolved', data: [NB.click_source.Unresolved, NB.referral_source.Unresolved], color: T.deemph2, lab: true, labColor: T.inkStrong }], { left: 84, max: N, total: () => N, minLab: 400 }) },
    { ref: '§5.21', title: 'Reverse the hierarchy (bottom-up)', tags: ['dead'],
      q: 'Can a verified ad or ad set ID recover a missing parent?',
      a: 'From each verified child, derive its parents through the Meta hierarchy and compare with existing candidates and creation dates.',
      f: `<b>94</b> proposals, all with conflicts: <b>72</b> repeat an earlier conflict and <b>22</b> have conflicting evidence. <b>0</b> consistent new proposals.`,
      w: 'A dead end, kept as a review queue; candidate columns stay unchanged.',
      viz: id => hstack(id, ['Bottom-up'], T => [
        { name: 'Consistent proposal', data: [0], color: T.seq[6] },
        { name: 'Previous conflict', data: [72], color: T.b.amb, lab: true },
        { name: 'Conflicting evidence', data: [22], color: T.series[4], lab: true }], { left: 74, bw: 22 }) },
    { ref: '§6.1–6.4', title: 'From candidates to a reviewable proposal', tags: ['decision', 'guard'],
      q: 'Which missing fields could be added without overwriting anything?',
      a: 'Tier each field (High, Medium, Review), then apply the proposal guardrails: dated objects, compatible parents, corroborated GHL click / URL evidence, and no contradiction with existing values.',
      f: `<b>${AX.n(NB.proposal.fields)}</b> fields on <b>${AX.n(NB.proposal.deals)}</b> deals (${NB.proposal.high} High, ${AX.n(NB.proposal.medium)} Medium), all pending approval. Existing values are never overwritten (474 referral URLs preserved).`,
      w: 'This proposal is scenario S2 in the simulator. Production writes wait for explicit approval of the exact deal, field and value.',
      viz: id => heat(id, ['High', 'Medium', 'Review', 'Unresolved'], Object.keys(NB.tiers), Object.values(NB.tiers).flatMap((row, y) => row.map((v, x) => [x, y, v])), { left: 96, top: 24, max: 3000 }),
      note: '6.1 confidence tiers by field (deals). Tiers are rules, not probabilities.' },
  ];

  function network(T) {
    const rows = D.agg.name_evidence.filter(r => r[5] >= 8);
    const names = [...new Set(rows.map(r => r[0]))];
    const camps = [...new Set(rows.map(r => r[1]))];
    const H = 300;
    const nodes = names.map((n, k) => ({ id: 'n' + k, name: n, x: 0, y: (k + .5) * H / names.length, symbolSize: 10 + Math.sqrt(rows.find(r => r[0] === n)[5]) / 1.6,
      itemStyle: { color: T.b.name }, label: { show: true, position: 'left', color: T.ink2, fontSize: 11, formatter: `${n}  (${rows.find(r => r[0] === n)[5]})` } }))
      .concat(camps.map((c, k) => ({ id: 'c' + c, name: AX.campName(c), x: 100, y: (k + .5) * H / camps.length, symbolSize: 11,
        itemStyle: { color: T.b.obs }, label: { show: true, position: 'right', color: T.ink2, fontSize: 11, formatter: (AX.camp(c) || [''])[0] + ' ' + AX.campName(c) } })));
    const links = rows.map(r => ({ source: 'n' + names.indexOf(r[0]), target: 'c' + r[1], value: r[2], lineStyle: { width: Math.max(1, Math.sqrt(r[2]) * .9), color: T.b.contact, opacity: .55, curveness: .15 } }));
    return AX.base(T, {
      tooltip: AX.tip(T, { formatter: p => p.dataType === 'edge' ? `<b>${AX.esc(names[+p.data.source.slice(1)])}</b><br>→ ${AX.esc(AX.campName(+p.data.target.slice(1)))}<br>${p.data.value} deals with a GHL campaign ID within one day` : `<b>${AX.esc(p.name)}</b>` }),
      series: [{ type: 'graph', layout: 'none', data: nodes, links, left: 230, right: 250, top: 14, bottom: 14, roam: false, emphasis: { focus: 'adjacency', lineStyle: { opacity: .9 } } }],
    });
  }

  AX.renderJourney = function () {
    const el = AX.root('journey');
    const tagName = { surprise: 'Surprise', dead: 'Dead end', decision: 'Decision', guard: 'Guardrail', found: 'Recovered' };
    el.innerHTML = `<div class="sec-head"><p class="kicker">02 · The analytical journey</p><h2>Fourteen steps from "deal" back to "ad"</h2>
      <p class="lede">The notebook, step by step: what each step asked, how it approached the problem, what it found (including the dead ends) and why that mattered for the next step. Section numbers refer to the notebook.</p>
      <div class="legend">${Object.entries(tagName).map(([k, v]) => `<span><span class="tag ${k}">${v}</span></span>`).join('')}</div></div>
      <div class="journey">${STEPS.map((s, k) => `
        <article class="step" id="step-${k + 1}">
          <div class="step-rail"><div class="step-n">${k + 1}</div><div class="step-ref">${s.ref}</div></div>
          <div class="card step-card">
            <div><div class="tags">${s.tags.map(t => `<span class="tag ${t}">${tagName[t]}</span>`).join('')}</div>
              <h3>${s.title}</h3>
              <dl class="qa"><dt>Question</dt><dd>${s.q}</dd><dt>Approach</dt><dd>${s.a}</dd><dt>Found</dt><dd>${s.f}</dd><dt>Why it mattered</dt><dd>${s.w}</dd></dl></div>
            <div>${s.html ? s.html() : `<div class="chart ${s.h || (k === 6 ? 'h280' : k === 5 ? 'h260' : 'h180')}" id="jv${k}"></div>`}${s.note ? `<p class="figure-note">${s.note}</p>` : ''}</div>
          </div></article>`).join('')}</div>`;
    STEPS.forEach((s, k) => { if (s.viz) s.viz('jv' + k); });
  };
})();
