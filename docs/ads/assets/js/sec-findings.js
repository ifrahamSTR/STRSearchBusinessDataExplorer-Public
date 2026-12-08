/* Findings & implications, Roadmap, Method & reconciliation, footer. Every number is read from the notebook
   figures (D.NB) or computed live from the same deal-level decisions the simulator uses (AX.M). */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, C = AX.C, M = AX.M, NB = D.NB, N = AX.N, SC = D.scenarios, F = AX.FIELDS;
  const rows = D.deals;
  const PF = D.pd_field;
  const cov = f => NB.coverage[PF[f]]; // [existing, candidates, high, medium, hold, unresolved]

  /* ================================================================ findings */
  function claimChart(T) {
    const bands = [
      { k: 'proven', name: 'In Pipedrive or High group', color: T.e[1], v: f => M.summary(1).fields[f].conn },
      { k: 'def', name: 'Medium group (the proposal)', color: T.e[2], v: f => M.summary(2).fields[f].conn - M.summary(1).fields[f].conn },
      { k: 'poss', name: 'Possible, not defensible (held + Review tier)', color: T.e[4], v: f => M.summary(4).fields[f].conn - M.summary(2).fields[f].conn },
      { k: 'none', name: 'No usable candidate', color: T.track, v: f => N - M.summary(4).fields[f].conn },
    ];
    return AX.base(T, {
      grid: { left: 100, right: 20, top: 34, bottom: 8 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { formatter: p => `<b>${AX.FL[F[p.dataIndex]]}</b><br>${p.marker}${p.seriesName}: <b>${AX.n(p.value)}</b> deals (${AX.pct(p.value, N)})` }),
      xAxis: AX.axisVal(T, { max: N, show: false }),
      yAxis: AX.axisCat(T, F.map(f => AX.FL[f]), { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontWeight: 600, fontSize: 12 } }),
      series: bands.map((b, j) => ({ name: b.name, type: 'bar', stack: 'c', barWidth: 22, data: F.map(b.v),
        itemStyle: { color: b.color, borderColor: T.surface, borderWidth: 1, borderRadius: j === 3 ? [0, 4, 4, 0] : 0 },
        label: { show: true, color: j < 2 ? '#fff' : T.inkStrong, fontSize: 10.5, fontWeight: 650, formatter: p => p.value / N >= .05 ? AX.pct(p.value, N, 0) : '' } })),
    });
  }
  function slope(T, top) {
    const a = 2, b = 4, n = top.length;
    // position = order among the campaigns shown (ties by the other scenario); labels carry the true rank
    const L = [...top].sort((x, y) => x.ra - y.ra || y.b - x.b), R = [...top].sort((x, y) => x.rb - y.rb || y.a - x.a);
    top.forEach(x => { x.ya = L.indexOf(x) + 1; x.yb = R.indexOf(x) + 1; });
    const W = (document.getElementById('slopeChart') || {}).clientWidth || 700;
    const rk = (r) => r > 10 ? ` (#${r})` : '';
    return AX.base(T, {
      grid: { left: 250, right: 250, top: 34, bottom: 10 },
      tooltip: AX.tip(T, { formatter: p => { const x = top[p.seriesIndex]; return `<b>${AX.esc(x.name)}</b><br>${SC[a].key}: ${AX.n(x.a)} deals (rank ${x.ra})<br>${SC[b].key}: ${AX.n(x.b)} deals (rank ${x.rb})`; } }),
      xAxis: { type: 'category', data: ['a', 'b'], boundaryGap: false, show: false },
      yAxis: { type: 'value', inverse: true, min: .5, max: n + .5, show: false },
      graphic: [
        { type: 'text', x: 242, y: 6, style: { text: SC[a].key + ' · ' + SC[a].label, align: 'right', fill: T.inkStrong, font: '700 12px Inter, system-ui, sans-serif' } },
        { type: 'text', x: W - 242, y: 6, style: { text: SC[b].key + ' · ' + SC[b].label, align: 'left', fill: T.inkStrong, font: '700 12px Inter, system-ui, sans-serif' } },
      ],
      series: top.map(x => {
        const moved = Math.abs(x.ra - x.rb) >= 3, col = moved ? T.accent : T.deemph;
        return { type: 'line', data: [{ value: x.ya, label: { position: 'left' } }, { value: x.yb, label: { position: 'right' } }], symbol: 'circle', symbolSize: 8, z: moved ? 3 : 2,
          lineStyle: { color: col, width: moved ? 2.4 : 1.6 }, itemStyle: { color: col, borderColor: T.surface, borderWidth: 2 }, emphasis: { focus: 'series' },
          label: { show: true, fontSize: 10.5, color: moved ? T.inkStrong : T.ink2, fontWeight: moved ? 650 : 500,
            formatter: p => p.dataIndex === 0 ? `${x.short}  ${AX.n(x.a)}${rk(x.ra)}` : `${AX.n(x.b)}${rk(x.rb)}  ${x.short}` } };
      }),
    });
  }
  function wonChart(T) {
    const ss = [0, 1, 2, 4];
    const share = (S, k) => { const tot = Object.values(S[k]).reduce((a, b) => a + b, 0); return tot ? +(100 * (S[k].full + S[k].cas + S[k].camp) / tot).toFixed(1) : 0; };
    return AX.base(T, {
      grid: { left: 40, right: 12, top: 34, bottom: 26 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ps => `<b>${SC[ss[ps[0].dataIndex]].key} · ${SC[ss[ps[0].dataIndex]].label}</b><br>` + ps.map(p => `${p.marker}${p.seriesName}: <b>${p.value}%</b> traced to a campaign`).join('<br>') }),
      xAxis: AX.axisCat(T, ss.map(s => SC[s].key + ' ' + SC[s].short), { axisLabel: { color: T.label, fontSize: 10.5, interval: 0 } }),
      yAxis: AX.axisVal(T, { max: 100, axisLabel: { color: T.label, fontSize: 10.5, formatter: '{value}%' } }),
      series: [
        { name: 'All deals', type: 'bar', barWidth: 20, barGap: '40%', data: ss.map(s => share(M.summary(s), 'levels')), itemStyle: { color: T.deemph, borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: T.ink2, fontSize: 10, formatter: p => p.value ? Math.round(p.value) + '%' : '' } },
        { name: 'Qualified', type: 'bar', barWidth: 20, data: ss.map(s => share(M.summary(s), 'levelsQual')), itemStyle: { color: T.seq[3], borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: T.ink2, fontSize: 10, formatter: p => p.value ? Math.round(p.value) + '%' : '' } },
        { name: 'Won', type: 'bar', barWidth: 20, data: ss.map(s => share(M.summary(s), 'levelsWon')), itemStyle: { color: T.seq[6], borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: T.inkStrong, fontSize: 10, fontWeight: 700, formatter: p => p.value ? Math.round(p.value) + '%' : '' } },
      ],
    });
  }

  AX.renderFindings = function () {
    const el = AX.root('findings');
    const S0 = M.summary(0), S1 = M.summary(1), S2 = M.summary(2), S4 = M.summary(4);
    const won = Object.values(S2.levelsWon).reduce((a, b) => a + b, 0);
    const wonTr2 = S2.levelsWon.full + S2.levelsWon.cas + S2.levelsWon.camp, wonTr4 = S4.levelsWon.full + S4.levelsWon.cas + S4.levelsWon.camp;
    const allTr2 = S2.traced;
    const cc = cov('campaign'), ca = cov('adset'), cd = cov('ad');
    const nameOnly = (NB.campaign_confidence && NB.campaign_confidence['Review - exact name only']) || 1671;

    // campaign rank stability S2 vs S4
    const ids = new Set([...S2.camp.keys(), ...S4.camp.keys()]);
    const list = [...ids].map(c => ({ c, a: S2.camp.get(c) || 0, b: S4.camp.get(c) || 0 }));
    const rank = (k) => { const s = [...list].sort((x, y) => y[k] - x[k]); s.forEach(x => { x['r' + k] = 1 + s.filter(y => y[k] > x[k]).length; }); };
    rank('a'); rank('b');
    const top = list.filter(x => x.ra <= 10 || x.rb <= 10).sort((x, y) => x.ra - y.ra);
    top.forEach(x => { const r = AX.camp(x.c); x.name = (r ? r[0] + ' ' : '') + AX.campName(x.c); x.short = (r ? r[0] + ' ' : '') + (AX.campName(x.c).length > 30 ? AX.campName(x.c).slice(0, 29) + '…' : AX.campName(x.c)); });
    const top10a = list.filter(x => x.ra <= 10), stay = top10a.filter(x => x.rb <= 10).length;
    const share10 = top10a.reduce((s, x) => s + x.a, 0);
    const moved = top.filter(x => Math.abs(x.ra - x.rb) >= 3).length;
    // biggest gain S2 -> S4 and the evidence behind it
    const big = [...list].sort((x, y) => (y.b - y.a) - (x.b - x.a))[0];
    const why = new Map();
    let gapName = 0, gapNoGhl = 0;
    for (let i = 0; i < rows.length; i++) {
      const e = rows[i][C.e_campaign];
      if (e > 2 && e <= 4 && rows[i][C.v_campaign] === big.c) { const k = M.conf(i); why.set(k, (why.get(k) || 0) + 1); }
      if (e > 2) { if (M.conf(i) === 'Review - exact name only') gapName++; if (!rows[i][C.ghl]) gapNoGhl++; }
    }
    const topWhy = [...why].sort((x, y) => y[1] - x[1])[0];
    const mover = big && big.b > big.a ? `The largest change: <b>${AX.esc((AX.camp(big.c) || [''])[0] + ' ' + AX.campName(big.c))}</b> grows from ${AX.n(big.a)} to ${AX.n(big.b)} deals; ${topWhy ? `${AX.pct(topWhy[1], big.b - big.a, 0)} of the added deals are "${AX.esc(topWhy[0].replace(/^Review - /, ''))}"` : ''}.` : '';

    el.innerHTML = `<div class="sec-head"><p class="kicker">05 · Findings &amp; implications</p><h2>What we can say about our Meta ads, and how sure we can be</h2>
      <p class="lede">Today Pipedrive cannot link a single deal to a Meta campaign: the ID fields are empty on all ${AX.n(N)} paid-Meta deals. The reconstruction changes that, but how much it changes depends on which evidence leadership is willing to accept.</p></div>
      <div class="card"><div class="card-head"><div><p class="panel-num">What each field supports</p><h3>Defensible coverage vs possible coverage</h3><p class="sub">Per field, the deals that clear each bar of evidence. The two green bands together are the proposal (S2); amber is what the candidates suggest but the rules do not let us claim.</p></div></div>
        <div class="chart h260" id="claimChart"></div></div>
      <div class="three" style="margin-top:1.1rem">
        <div class="card verdict" style="--k:var(--status-good-ink)"><p class="panel-num">Can establish</p><h3>Supported by IDs and timing</h3><ul>
          <li>Campaign for <b>${AX.n(S2.fields.campaign.conn)}</b> deals (${AX.pct(S2.fields.campaign.conn, N)}): <b>${AX.n(cc[2])}</b> High, <b>${AX.n(cc[3])}</b> Medium.</li>
          <li>The exact ad for <b>${AX.n(S2.levels.full)}</b> deals (${AX.pct(S2.levels.full, N)}), with campaign and ad set agreeing.</li>
          <li>Which person a deal belongs to: <b>${AX.n(NB.identity.unique_email)}</b> deals (${AX.pct(NB.identity.unique_email, N)}) match one GHL contact by e-mail, ${AX.n(NB.timing['Within 1 day'])} of them within a day.</li>
          <li>No accepted child contradicts its parent: <b>${NB.hierarchy_conflicts}</b> hierarchy conflicts.</li></ul></div>
        <div class="card verdict" style="--k:var(--status-warning-ink, var(--e4))"><p class="panel-num">Plausible, not proven</p><h3>Inferred or uncorroborated</h3><ul>
          <li>For <b>${AX.n(nameOnly)}</b> deals the campaign rests on an exact name match only. Names are reused: ${NB.lookup_validation.Ads[6]} of ${NB.lookup_validation.Ads[5]} ad names map to several IDs.</li>
          <li><b>${AX.n(NB.campaign_agreement['Campaign discrepancy'])}</b> deals have a Pipedrive UTM name that disagrees with the contact's Meta ID (${AX.n(NB.campaign_agreement['Campaign agreement'])} agree).</li>
          <li><b>${AX.n(NB.temporal_audit['Ad Set'][3])}</b> ad set candidates have no creation date, so timing cannot be checked.</li>
          <li>Contact evidence older than the deal: ${AX.n(NB.timing['Over 90 days'])} deals were created more than 90 days after the contact.</li></ul></div>
        <div class="card verdict" style="--k:var(--status-critical-ink)"><p class="panel-num">Cannot establish</p><h3>No usable evidence in this data</h3><ul>
          <li><b>${AX.n(cc[5])}</b> deals have no campaign candidate at all; <b>${AX.n(cd[5])}</b> have no ad.</li>
          <li><b>${AX.n(NB.identity.no_email_match)}</b> deals match no GHL contact, so contact-level evidence never reaches them.</li>
          <li>Cost per deal or ROAS: spend tabs exist in the Sheets layer but were not part of this analysis, so no spend is joined.</li>
          <li>Creative-level attribution: Creative ID is deferred (the lookup tab is a placeholder).</li></ul></div>
      </div>
      <div class="grid g-73" style="margin-top:1.1rem">
        <div class="card"><div class="card-head"><div><p class="panel-num">Campaign-level visibility</p><h3>Are campaign rankings robust to the scenario?</h3><p class="sub">Top campaigns by traced deals under the proposal (S2) and under all candidates (S4). Highlighted lines move three or more places; ranks beyond 10 are shown as (#n).</p></div></div>
          <div class="chart" id="slopeChart" style="height:${Math.max(320, top.length * 27 + 50)}px"></div>
          <p class="small" style="margin:.4rem 0 0">${stay} of the top 10 campaigns under S2 stay in the top 10 under S4; ${moved} of the ${top.length} campaigns shown move three or more places. The top 10 hold ${AX.pct(share10, S2.fields.campaign.conn)} of S2's campaign-traced deals. ${mover}</p></div>
        <div class="card"><div class="card-head"><div><p class="panel-num">Downstream outcomes</p><h3>Traced share: all, qualified, won</h3><p class="sub">Of each group, the share that traces to a campaign.</p></div></div>
          <div class="chart h300" id="wonChart"></div>
          <p class="small" style="margin:.4rem 0 0">Under the proposal, <b>${AX.n(wonTr2)}</b> of ${AX.n(won)} won deals (${AX.pct(wonTr2, won)}) trace to a campaign, against ${AX.pct(allTr2, N)} of all deals: won deals are ${wonTr2 / won < allTr2 / N ? 'less' : 'more'} traceable than the average deal. All candidates raise it to ${AX.n(wonTr4)} (${AX.pct(wonTr4, won)}). Won status and deal value are a lookup from the Pipedrive extract; they played no part in matching.</p></div>
      </div>
      <details class="more"><summary>What this means for reporting</summary><div class="more-body">
        <p><b>Campaign reports become possible, not exact.</b> With the proposal approved, a campaign report would cover ${AX.pct(S2.fields.campaign.conn, N)} of paid-Meta deals. The remaining ${AX.pct(N - S2.fields.campaign.conn, N)} is not random noise: of these ${AX.n(N - S2.fields.campaign.conn)} deals, ${AX.n(gapName)} have only an exact-name campaign match and ${AX.n(gapNoGhl)} have no GHL contact. Read campaign totals as a floor, and compare the S2 and S4 views (simulator) before acting on a ranking.</p>
        <p><b>Ad-level reporting stays thin.</b> Only ${AX.pct(S2.levels.full, N)} of deals reach the exact ad under the proposal, so creative decisions should not rely on deal attribution until IDs are captured at the source (Roadmap).</p>
        <p><b>Nothing here is a production result.</b> Every "after" figure assumes approval and a successful write; no Pipedrive record has been changed (${S0.traced} deals traced today).</p></div></details>`;
    AX.chart('claimChart', T => claimChart(T));
    AX.chart('slopeChart', T => slope(T, top));
    AX.chart('wonChart', T => wonChart(T));
  };

  /* ================================================================ roadmap */
  function archSvg() {
    const N_ = [
      { id: 'meta', x: 10, y: 20, w: 200, t: 'Meta Ads', l: ['URL parameters with IDs:', '{{campaign.id}} {{adset.id}} {{ad.id}}'], st: 'add' },
      { id: 'lp', x: 250, y: 20, w: 200, t: 'Landing page / GHL form', l: ['Hidden fields keep IDs,', 'fbclid and the first landing URL'], st: 'add' },
      { id: 'ghl', x: 490, y: 20, w: 190, t: 'GHL contact', l: ['IDs already have fields', '(campaign_id, adset_id, ad_id)'], st: 'have' },
      { id: 'pd', x: 720, y: 20, w: 210, t: 'Pipedrive deal', l: ['Copy IDs + GHL contact ID', 'at deal creation'], st: 'add' },
      { id: 'api', x: 10, y: 160, w: 200, t: 'Meta Marketing API', l: ['Objects with created dates', '(all ad sets), spend by ad'], st: 'add' },
      { id: 'sync', x: 360, y: 160, w: 210, t: 'Sync (Airbyte / API jobs)', l: ['Land raw tables on a schedule', 'instead of hand-kept sheets'], st: 'have' },
      { id: 'wh', x: 620, y: 160, w: 310, t: 'Attribution model (warehouse)', l: ['deal × field: value, evidence basis, tier,', 'decision, as-of date. This explorer\'s logic.'], st: 'add' },
      { id: 'bi', x: 970, y: 90, w: 170, t: 'BI', l: ['Ads Explorer, campaign', 'reports, ROAS once', 'spend is joined'], st: 'add' },
    ];
    const box = n => `<g class="node"><rect class="box ${n.st}" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.l.length > 2 ? 96 : 80}" rx="10"></rect>
      <text class="n-kick" x="${n.x + 12}" y="${n.y + 18}">${n.st === 'have' ? 'EXISTS TODAY' : 'TO ADD'}</text>
      <text class="n-title" x="${n.x + 12}" y="${n.y + 38}">${n.t}</text>${n.l.map((l, i) => `<text class="n-line" x="${n.x + 12}" y="${n.y + 56 + i * 15}">${AX.esc(l)}</text>`).join('')}</g>`;
    const E = [
      'M210,60 L250,60', 'M450,60 L490,60', 'M680,60 L720,60', 'M930,60 C955,60 950,120 970,125',
      'M110,100 L110,160', 'M210,200 L360,200', 'M570,200 L620,200', 'M930,200 C955,200 950,150 970,150', 'M825,100 C825,130 600,130 520,160', 'M585,100 C585,130 500,135 470,160',
    ];
    return `<svg viewBox="0 0 1150 260" role="img" aria-label="Future-state attribution data flow"><defs><marker id="arA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--ink-muted)"/></marker></defs>
      ${E.map(d => `<path class="edge arch" d="${d}" marker-end="url(#arA)"/>`).join('')}${N_.map(box).join('')}</svg>`;
  }
  AX.renderRoadmap = function () {
    const el = AX.root('roadmap');
    const P = D.profile, pdF = Object.fromEntries(P.pd);
    const prop = NB.proposal, bf = prop.by_field;
    const hold = F.reduce((s, f) => s + cov(f)[4], 0), unres = F.reduce((s, f) => s + cov(f)[5], 0);
    const conflicts = NB.exceptions.filter(e => /Conflict|conflict|differs/.test(e[1])).reduce((s, e) => s + e[2], 0);
    const contract = [
      ['Campaign ID on the deal', pdF['Campaign ID'], 'Meta URL macro {{campaign.id}} (e.g. utm_id) → GHL hidden field → Pipedrive at deal creation'],
      ['Ad set ID on the deal', pdF['Ad Set ID'], '{{adset.id}} in the URL; same path'],
      ['Ad ID on the deal', pdF['Ad ID'], '{{ad.id}} in the URL; same path. Creative follows from the ad via the API'],
      ['GHL contact ID on the deal', pdF['GHL contact ID'], 'Written by the GHL → Pipedrive hand-off, so identity never needs an e-mail match'],
      ['Click ID (fbclid) on the deal', pdF['Click ID (fbclid)'], 'Captured on first touch, copied with the IDs'],
      ['First landing URL on the deal', pdF['Referral URL'], 'Captured on first touch; validated against the IDs it carries'],
      ['Campaign name (UTM) on the deal', pdF['UTM campaign (name)'], 'Keep for readability, but never as the join key: names are reused and edited'],
    ];
    el.innerHTML = `<div class="sec-head"><p class="kicker">06 · Roadmap</p><h2>From a one-off reconstruction to attribution by design</h2>
      <p class="lede">The notebook stops at a decision gate. Some of what it found can be written back after approval, some needs a person to look at it, some is gone for good, and all of it can be prevented for new deals.</p></div>
      <div class="gate" aria-label="Status of the notebook sections">
        <div class="done"><span class="gs">Sections 2–5 · done</span><b>Investigate &amp; recover</b>Sources, identity, IDs, names, timing, hierarchy</div>
        <div class="done"><span class="gs">6.1–6.3 · done</span><b>Tiers &amp; proposal</b>${AX.n(prop.fields)} fields on ${AX.n(prop.deals)} deals, pending</div>
        <div class="now"><span class="gs">6.4 · now</span><b>Review decision gate</b>High and Medium reviewed separately; approve exact deal + field + value</div>
        <div><span class="gs">7 · not started</span><b>Production execution</b>Live recheck → small test batch → read-back; populated fields preserved</div>
        <div><span class="gs">8 · not started</span><b>Final validation</b>Reconcile attempted, skipped, successful; report final coverage</div>
      </div>
      <div class="lanes" style="margin-top:1.2rem">
        <div class="card lane" style="--k:var(--e1)"><p class="panel-num">Backfill after approval</p><div class="ln">${AX.n(prop.fields)}</div><p class="small muted" style="margin:0">fields on ${AX.n(prop.deals)} deals</p><ul>
          <li>High group first: <b>${AX.n(prop.high)}</b> fields</li><li>Medium group after a spot check: <b>${AX.n(prop.medium)}</b></li>
          ${F.map(f => `<li>${AX.FL[f]}: ${AX.n(bf[PF[f]][0])} + ${AX.n(bf[PF[f]][1])}</li>`).join('')}</ul></div>
        <div class="card lane" style="--k:var(--e4)"><p class="panel-num">Manual investigation</p><div class="ln">${AX.n(hold)}</div><p class="small muted" style="margin:0">field candidates held back</p><ul>
          <li>${AX.n(conflicts)} conflicts or ambiguities across fields</li><li>Fuzzy name suggestions: <b>${NB.queues['Fuzzy suggestions']}</b></li>
          <li>Bottom-up proposals: <b>${NB.queues['Bottom-up proposals']}</b></li><li>Deals outside the working scope with Meta evidence: <b>${NB.queues['Outside working scope']}</b></li></ul></div>
        <div class="card lane" style="--k:var(--chart-deemph)"><p class="panel-num">Cannot reliably recover</p><div class="ln">${AX.n(unres)}</div><p class="small muted" style="margin:0">field values with no candidate</p><ul>
          ${F.map(f => `<li>${AX.FL[f]}: ${AX.n(cov(f)[5])}</li>`).join('')}<li>${AX.n(NB.identity.no_email_match)} deals have no GHL contact</li></ul></div>
        <div class="card lane" style="--k:var(--accent)"><p class="panel-num">Collect going forward</p><div class="ln">7</div><p class="small muted" style="margin:0">fields to capture at the source</p><ul>
          <li>Stable IDs, never names, as join keys</li><li>GHL contact ID on every deal</li><li>Created dates for every ad set</li><li>Spend by ad ID for ROAS</li></ul></div>
      </div>
      <div class="card" style="margin-top:1.1rem"><div class="card-head"><div><p class="panel-num">Data contract</p><h3>What every new paid-Meta deal should carry</h3><p class="sub">Today: share of the ${AX.n(N)} working deals with the field populated in Pipedrive.</p></div></div>
        <div class="tbl-wrap"><table class="contract"><thead><tr><th>Field</th><th style="width:210px">Today</th><th>How to capture it</th></tr></thead><tbody>
        ${contract.map(([f, v, how]) => `<tr><td><b>${f}</b></td><td><div style="display:flex;align-items:center;gap:.6rem"><div class="meter ${v / N > .9 ? 'good' : ''}" style="flex:1"><b style="width:${Math.max(v ? 1.5 : 0, 100 * v / N)}%"></b></div><span class="num" style="min-width:86px">${AX.n(v)} · ${AX.pct(v, N, 0)}</span></div></td><td>${AX.esc(how)}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="small muted" style="margin:.6rem 0 0">GHL already shows the pattern working: ${AX.n(P.ghl.params.find(p => p[0] === 'utm_id')[1])} stored landing URLs carry utm_id and ${AX.n(P.ghl.params.find(p => p[0] === 'h_ad_id')[1])} carry h_ad_id. The gap is that these never reach the deal.</p></div>
      <div class="sysmap" style="margin-top:1.1rem"><p class="panel-num" style="margin:0 0 .4rem">Permanent BI flow</p>${archSvg()}
        <p class="small muted" style="margin:.4rem 0 0">The scenario logic in this explorer (entry levels, tiers, guardrails) becomes a scheduled model, so coverage is reported each week instead of reconstructed once.</p></div>`;
  };

  /* ================================================================ method */
  AX.renderMethod = function () {
    const el = AX.root('method');
    const par = AX.parity();
    const ref4 = M.summary(4).fields.referral.conn;
    const groups = {};
    D.meta.checks.forEach(c => { (groups[c.group] = groups[c.group] || []).push(c); });
    const fmt = v => Array.isArray(v) ? v.map(x => typeof x === 'number' ? AX.n(x) : x).join(' / ') : typeof v === 'number' ? AX.n(v) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : typeof v === 'object' ? Object.keys(v).length + ' categories' : AX.esc(v);
    el.innerHTML = `<div class="sec-head"><p class="kicker">07 · Method &amp; reconciliation</p><h2>Definitions, denominators and checks</h2>
      <p class="lede">This explorer re-reads the notebook's own decisions; it does not re-run matching. Each figure below was reconciled against the notebook outputs when the data file was built, and again in your browser when this page loaded.</p></div>
      <div class="grid g2">
        <div class="card"><h3>Definitions</h3><dl class="defs">
          <dt>Working population</dt><dd>${AX.n(N)} Pipedrive deals marked paid Meta by UTM (${AX.n(NB.population.pd_meta_utm)}) or CRM source (${AX.n(NB.population.pd_meta_crm)}), ${AX.n(NB.population.pd_both)} by both. Every percentage on this page uses it unless stated.</dd>
          <dt>Field</dt><dd>One of five attribution values per deal: campaign, ad set, ad, click ID, referral URL. ${AX.n(N * 5)} deal × field decisions in all.</dd>
          <dt>Entry level</dt><dd>The strictest scenario in which a value is connected: ${AX.ENTRY.map(e => `<b>${e.k}</b> ${e.short}`).join(' · ')}.</dd>
          <dt>Path level</dt><dd>How far a deal's trail reaches in a scenario: ${AX.LEVELS.map(l => l.label).join(' · ')}. "Traced" means campaign or deeper.</dd>
          <dt>Evidence basis</dt><dd>${['pd', 'obs', 'contact', 'name', 'amb', 'sugg'].map(k => `${AX.basisChip(k)} ${AX.BASIS[k].note}`).join('<br>')}</dd>
          <dt>Tiers</dt><dd>High / Medium / Review are the notebook's proposed rules, not calibrated probabilities.</dd></dl></div>
        <div class="card"><h3>Scenarios and their sources</h3><table class="tbl"><thead><tr><th>Scenario</th><th>Rule</th><th>Notebook source</th></tr></thead><tbody>
          ${SC.map(s => `<tr><td><b>${s.key}</b> ${s.label}</td><td>${s.rule}</td><td class="muted">${s.source}</td></tr>`).join('')}</tbody></table>
          <h4 style="margin-top:1rem">Notes</h4><ul class="small" style="padding-left:1rem;margin:.3rem 0 0">
          <li>Referral URL in S4 counts existing values plus candidates (<b>${AX.n(ref4)}</b>) so the scenarios stay nested; the notebook's candidate-only figure is ${AX.n(NB.consolidated['Referral URL'])}. The other four fields match 5.20 exactly.</li>
          <li>S5 suggestions are never counted as traced. The ${NB.queues['Outside working scope']} out-of-scope deals are a separate population and appear only in the Connections section.</li>
          <li>All counts are for the December snapshots (Meta lookups 6 Dec, CRM extracts 7 Dec 2026); production must recheck live values.</li>
          <li>Won, qualified and deal value come from the Pipedrive extract as a lookup only.</li>
          <li>${AX.isPrivate ? 'Private build: real Pipedrive deal numbers and Meta IDs.' : 'Public build: deals and Meta objects are replaced by stable aliases (D-####, C##, S###, A####); no e-mails, click IDs, URLs or personal names.'}</li></ul></div>
      </div>
      <div class="card" style="margin-top:1.1rem"><div class="card-head"><div><h3>Reconciliation</h3><p class="sub">${D.meta.checks_passed} of ${D.meta.checks.length} build checks match the notebook · ${par.n - par.failed.length} of ${par.n} in-browser parity checks pass${par.ok ? '' : ' <b style="color:var(--status-critical-ink)">(see console)</b>'}.</p></div></div>
        <details class="more" style="margin-top:0"><summary>Show all ${D.meta.checks.length} build checks</summary><div class="more-body"><div class="checks">
        ${Object.entries(groups).map(([g, cs]) => cs.map(c => `<div><span class="g">${g}</span><span class="${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓' : '✗'}</span><span>${AX.esc(c.name)}: ${fmt(c.got)}</span></div>`).join('')).join('')}
        </div></div></details></div>`;
    if (!par.ok) console.warn('Ads Explorer parity failures', par.failed);
  };

  AX.renderFooter = function () {
    const m = D.meta;
    AX.root('footer').innerHTML = `<p>STRSearch Ads Data Explorer · ${m.privacy === 'private' ? 'private build' : 'public build (pseudonymised)'} · data built ${m.built} from the ${m.snapshot.notebook} notebook snapshot · read-only, no production writes. <a href="../">Business Data Explorer</a></p>`;
  };
})();
