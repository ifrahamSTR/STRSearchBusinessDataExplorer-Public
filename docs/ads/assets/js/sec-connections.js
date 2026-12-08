/* Data connections and reconstruction: evidence flow, overlapping sources, recovery waterfall,
   break points and individual paths. Scenario-independent (the evidence itself). */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, C = AX.C, M = AX.M, NB = D.NB;
  const rows = D.deals, N = AX.N;

  function sankey(T) {
    const lab = { obs: 'observed', contact: 'via contact', name: 'by name', amb: 'ambiguous', miss: 'missing' };
    const col = { obs: T.b.obs, contact: T.b.contact, name: T.b.name, amb: T.b.amb, miss: T.deemph };
    const links = new Map(), add = (a, b) => links.set(a + '|' + b, (links.get(a + '|' + b) || 0) + 1);
    const nodeCol = {};
    rows.forEach((r, i) => {
      const pop = D.codes.pop[r[C.pop]];
      const idn = r[C.ghl] ? 'GHL contact found' : 'No GHL contact';
      const cb = M.basis(i, 'campaign');
      const cn = 'Campaign ' + lab[cb]; nodeCol[cn] = col[cb];
      const sb = M.basis(i, 'adset'), ab = M.basis(i, 'ad');
      const sn = sb === 'miss' ? (cb === 'amb' || cb === 'miss' ? 'No ad set (no campaign)' : 'No ad set evidence') : 'Ad set ' + lab[sb];
      nodeCol[sn] = sb === 'miss' ? T.deemph2 : col[sb];
      const an = ab === 'miss' ? 'No ad' : 'Ad ' + lab[ab];
      nodeCol[an] = ab === 'miss' ? T.deemph2 : col[ab];
      add(pop, idn); add(idn, cn); add(cn, sn); add(sn, an);
    });
    nodeCol['UTM only'] = nodeCol['CRM source only'] = nodeCol['UTM and CRM'] = T.deemph;
    nodeCol['GHL contact found'] = T.b.contact; nodeCol['No GHL contact'] = T.deemph2;
    const names = new Set(); links.forEach((_, k) => k.split('|').forEach(n => names.add(n)));
    return AX.base(T, {
      tooltip: AX.tip(T, { formatter: p => p.dataType === 'edge' ? `${AX.esc(p.data.source)} → ${AX.esc(p.data.target)}<br><b>${AX.n(p.data.value)}</b> deals (${AX.pct(p.data.value, N)})` : `<b>${AX.esc(p.name)}</b><br>${AX.n(p.value)} deals (${AX.pct(p.value, N)})` }),
      series: [{ type: 'sankey', left: 4, right: 150, top: 10, bottom: 10, nodeWidth: 12, nodeGap: 13, layoutIterations: 64, draggable: false,
        emphasis: { focus: 'adjacency' },
        data: [...names].map(n => ({ name: n, itemStyle: { color: nodeCol[n] || T.deemph, borderColor: T.surface } })),
        links: [...links].map(([k, v]) => { const [s, t] = k.split('|'); return { source: s, target: t, value: v }; }),
        lineStyle: { color: 'gradient', opacity: .32, curveness: .5 },
        label: { color: T.ink, fontSize: 11.5, fontWeight: 600, formatter: p => `${p.name}  ${AX.n(p.value)}` } }],
    });
  }

  function upset(kind) {
    const T = AX.theme.tokens();
    const data = D.agg.upset[kind];
    const srcs = kind === 'campaign' ? D.codes.camp_src : D.codes.child_src;
    const combos = new Map();
    data.forEach(([keys, basis, n]) => { const k = keys.join('+'); if (!combos.has(k)) combos.set(k, { keys, by: {}, n: 0 }); const c = combos.get(k); c.by[basis] = (c.by[basis] || 0) + n; c.n += n; });
    const list = [...combos.values()].sort((a, b) => b.n - a.n);
    const x0 = 110, cw = Math.min(58, 600 / list.length), W = x0 + cw * list.length + 10, top = 20, bh = 170, max = list[0].n;
    const order = ['obs', 'contact', 'name', 'amb', 'miss'];
    const colr = { obs: T.b.obs, contact: T.b.contact, name: T.b.name, amb: T.b.amb, miss: T.deemph };
    let s = '';
    list.forEach((c, k) => {
      const x = x0 + k * cw + cw / 2;
      let y = top + bh;
      order.forEach(b => {
        const v = c.by[b] || 0; if (!v) return;
        const h = bh * v / max;
        s += `<rect x="${x - 11}" y="${y - h}" width="22" height="${Math.max(h - 1, .5)}" fill="${colr[b]}" data-tip="${AX.esc((c.keys.join(' + ') || 'No evidence') + ' — ' + AX.BASIS[b].label + ': ' + AX.n(v))}"/>`;
        y -= h;
      });
      s += `<text x="${x}" y="${y - 5}" text-anchor="middle" style="font-size:10.5px;font-weight:700;fill:var(--ink-strong)">${AX.n(c.n)}</text>`;
      const on = srcs.map((src, j) => c.keys.includes(src) ? j : -1).filter(j => j >= 0);
      srcs.forEach((_, j) => { s += `<circle cx="${x}" cy="${top + bh + 22 + j * 20}" r="5.5" fill="${c.keys.includes(srcs[j]) ? T.inkStrong : T.deemph2}"/>`; });
      if (on.length > 1) s += `<line x1="${x}" x2="${x}" y1="${top + bh + 22 + on[0] * 20}" y2="${top + bh + 22 + on[on.length - 1] * 20}" stroke="${T.inkStrong}" stroke-width="2"/>`;
    });
    srcs.forEach((src, j) => { s += `<text x="${x0 - 12}" y="${top + bh + 26 + j * 20}" text-anchor="end" style="font-size:11.5px;fill:var(--ink-2);font-weight:600">${src}</text>`; });
    const H = top + bh + 30 + srcs.length * 20;
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Evidence source combinations for ${kind}">${s}</svg>`;
  }

  function waterfall(T) {
    const st = NB.campaign_status;
    const steps = [
      ['Working deals', N, 'total', 'Working\ndeals'],
      ['No campaign evidence', -st.Unresolved, 'loss', 'No\ncampaign\nevidence'],
      ['Campaign conflicts', -(st['Cross-source conflict - review'] + st['Internal ID conflict - review']), 'amb', 'Campaign\nconflicts'],
      ['Campaign candidate', NB.campaign_candidates, 'total', 'Campaign\ncandidate'],
      ['No ad set evidence', -NB.adset_status.Unresolved, 'loss', 'No ad set\nevidence'],
      ['Ad set conflicts / ambiguous', -(NB.adset_status['Conflicting evidence - review'] + NB.adset_status['Ambiguous - review']), 'amb', 'Ad set\nconflict /\nambiguous'],
      ['Ad set candidate', NB.adset_candidates, 'total', 'Ad set\ncandidate'],
      ['No ad evidence', -NB.ad_status.Unresolved, 'loss', 'No ad\nevidence'],
      ['Ad conflicts', -NB.ad_status['Conflicting evidence - review'], 'amb', 'Ad\nconflicts'],
      ['Ad candidate', NB.ad_candidates, 'total', 'Ad\ncandidate'],
    ];
    let level = 0;
    const base = [], val = [], colors = [];
    steps.forEach(([, v, t]) => {
      if (t === 'total') { base.push(0); val.push(v); level = v; colors.push(T.seq[6]); }
      else { level += v; base.push(level); val.push(-v); colors.push(t === 'amb' ? T.b.amb : T.deemph); }
    });
    return AX.base(T, {
      grid: { left: 50, right: 16, top: 24, bottom: 60 },
      tooltip: AX.tip(T, { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ps => { const p = ps.find(x => x.seriesName === 'v'); const s = steps[p.dataIndex]; return `<b>${s[0]}</b><br>${s[2] === 'total' ? AX.n(s[1]) + ' deals (' + AX.pct(s[1], N) + ')' : AX.signed(s[1]) + ' deals'}`; } }),
      xAxis: AX.axisCat(T, steps.map(s => s[3] || s[0]), { axisLabel: { color: T.ink2, fontSize: 10, interval: 0, lineHeight: 12 } }),
      yAxis: AX.axisVal(T, { max: N }),
      series: [
        { type: 'bar', stack: 'w', data: base, itemStyle: { color: 'transparent' }, silent: true, barWidth: 30 },
        { name: 'v', type: 'bar', stack: 'w', barWidth: 30, data: val.map((v, k) => ({ value: v, itemStyle: { color: colors[k], borderRadius: 3 } })),
          label: { show: true, position: 'top', color: T.inkStrong, fontSize: 11, fontWeight: 650, formatter: p => steps[p.dataIndex][2] === 'total' ? AX.n(p.value) : '−' + AX.n(p.value) } },
      ],
    });
  }

  function breaks(T) {
    const groups = [
      ['Already in Pipedrive', r => r.de === 4, T.e[0]],
      ['Proposed High', r => r.de === 0, T.e[1]],
      ['Proposed Medium', r => r.de === 1, T.e[2]],
      ['Held: insufficient confidence', r => r.de === 2 && r.re === 'Insufficient confidence', T.e[4]],
      ['Held: 6.2 guardrail', r => r.de === 2 && /corroborated|Invalid|Click evidence|Missing Ad Set|differs/.test(r.re), T.e[3]],
      ['Held: conflict or ambiguity', r => r.de === 2 && /Conflict or ambiguous/.test(r.re), T.b.amb],
      ['No candidate', r => r.de === 3, T.deemph2],
    ];
    const F = AX.FIELDS;
    const counts = groups.map(() => F.map(() => 0));
    rows.forEach(rw => F.forEach((f, j) => {
      const r = { de: rw[C['de_' + f]], re: D.codes.reason[rw[C['re_' + f]]] };
      const g = groups.findIndex(gr => gr[1](r)); if (g >= 0) counts[g][j]++;
    }));
    return AX.base(T, {
      grid: { left: 92, right: 16, top: 48, bottom: 8 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { formatter: p => `<b>${AX.FL[F[p.dataIndex]]}</b><br>${p.marker}${p.seriesName}: <b>${AX.n(p.value)}</b> deals (${AX.pct(p.value, N)})` }),
      xAxis: AX.axisVal(T, { max: N }),
      yAxis: AX.axisCat(T, F.map(f => AX.FL[f]), { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontWeight: 600 } }),
      series: groups.map((g, k) => ({ name: g[0], type: 'bar', stack: 'b', barWidth: 20, data: counts[k], itemStyle: { color: g[2], borderColor: T.surface, borderWidth: 1 },
        label: { show: true, color: k === 0 || k === 1 ? '#fff' : T.inkStrong, fontSize: 10, fontWeight: 600, formatter: p => p.value > 260 ? AX.n(p.value) : '' } })),
    });
  }

  const EXAMPLES = [
    { t: 'Full chain, observed on the deal', d: 'Pipedrive\'s own URL carries the campaign, ad set and ad IDs.', f: i => M.status(i, 'campaign') === 'Direct Pipedrive evidence' && M.e(i, 'ad') <= 2 },
    { t: 'Full chain through the contact', d: 'GHL IDs within a day of the deal; Medium approval group.', f: i => M.e(i, 'campaign') === 2 && M.e(i, 'adset') === 2 && M.e(i, 'ad') === 2 && M.basis(i, 'campaign') === 'contact' },
    { t: 'Campaign by name only', d: 'Only the UTM campaign name matches; stays in Review.', f: i => M.conf(i) === 'Review - exact name only' && M.e(i, 'adset') === 6 },
    { t: 'Sources disagree', d: 'Pipedrive, GHL or the name point to different campaigns.', f: i => M.status(i, 'campaign') === 'Cross-source conflict - review' },
    { t: 'Evidence dated after the deal', d: 'A campaign created after the deal was rejected.', f: i => M.conf(i) === 'Review - rejected temporal evidence' },
    { t: 'No contact, deal fields only', d: 'No GHL contact; the deal\'s campaign name is the only clue.', f: i => !rows[i][C.ghl] && M.e(i, 'campaign') <= 4 },
    { t: 'Click ID conflict', d: 'Two different click IDs for one deal; held for review.', f: i => rows[i][C.click_conflict] === 1 && M.e(i, 'campaign') <= 2 },
    { t: 'Bottom-up conflict', d: 'A verified ad implies a parent that contradicts the candidate.', f: i => rows[i][C.bottomup] === 2 },
    { t: 'Untraceable', d: 'No usable evidence for any field.', f: i => M.level(i, 4) === 'none' && !rows[i][C.ghl] },
  ];

  AX.renderConnections = function () {
    const el = AX.root('connections');
    el.innerHTML = `<div class="sec-head"><p class="kicker">03 · Data connections and reconstruction</p><h2>The relationships we could establish, and where they break</h2>
      <p class="lede">Every one of the ${AX.n(N)} deals, followed from population to contact to campaign, ad set and ad. Colours show the strongest evidence behind each link; the review package's decisions are unchanged.</p></div>
      <div class="card"><div class="card-head"><div><p class="panel-num">Evidence flow</p><h3>From deal to ad, by evidence basis</h3><p class="sub">Hover a band to isolate it. "Via contact" links rest on the e-mail match; "by name" links on a name lookup inside the parent.</p></div></div>
        <div class="chart" style="height:640px" id="cxSankey"></div></div>
      <div class="grid g2" style="margin-top:1.1rem">
        <div class="card"><div class="card-head"><div><p class="panel-num">Overlapping evidence</p><h3>Which sources agree, and on how many deals</h3><p class="sub">Each column is one combination of sources (dots). Bar colour = the resulting status; magenta means the sources disagreed.</p></div><div class="card-tools"><div id="upSeg"></div></div></div>
          <div id="upset"></div></div>
        <div class="card"><p class="panel-num">Recovery waterfall</p><h3>How far down the hierarchy the evidence reaches</h3><p class="sub">Children are only searched inside a resolved parent, so each level can only shrink.</p><div class="chart h360" id="cxWf"></div></div>
      </div>
      <div class="card" style="margin-top:1.1rem"><p class="panel-num">Where it breaks</p><h3>What happens to every field of every deal</h3><p class="sub">The 6.2 decision for each deal × field. Held fields have a candidate that did not pass; "no candidate" fields have nothing to propose.</p><div class="chart h280" id="cxBreak"></div>
        <details class="more"><summary>The 6.2 guardrails in full</summary><div class="more-body"><p>Campaign and ad need known creation dates; an undated ad set needs a consistent, dated child ad. A child proceeds only with a compatible existing or proposed parent. GHL-only click / URL candidates need aligned contact timing, matching campaign evidence and paid-Meta contact evidence. Click / URL pairs are held if their click IDs disagree, and URL candidates whose Meta IDs contradict the hierarchy are held. Malformed URL parameters are not proof of attribution. Existing fields are never overwritten.</p></div></details></div>
      <div class="card" style="margin-top:1.1rem"><div class="card-head"><div><p class="panel-num">Individual paths</p><h3>Inspect a deal's complete connection path</h3><p class="sub">Representative deals for each pattern (first match in the review package's order), or search any deal by its ${AX.isPrivate ? 'alias or Pipedrive deal number' : 'alias'}.</p></div>
        <div class="card-tools"><input class="search" id="cxSearch" placeholder="${AX.isPrivate ? 'D-0001 or deal #' : 'e.g. D-0001'}" aria-label="Find a deal"><button class="btn" id="cxGo" type="button">Open</button></div></div>
        <div class="grid g3" id="cxEx"></div></div>`;
    AX.chart('cxSankey', T => sankey(T));
    let kind = 'campaign';
    const up = AX.$('#upset'), draw = () => { up.innerHTML = upset(kind); };
    AX.seg(AX.$('#upSeg'), [['campaign', 'Campaign'], ['adset', 'Ad set'], ['ad', 'Ad']], kind, v => { kind = v; draw(); });
    draw(); AX.on('theme', draw);
    up.addEventListener('mousemove', e => { const t = e.target.getAttribute && e.target.getAttribute('data-tip'); if (t) AX.showTip(AX.esc(t), e.clientX, e.clientY); else AX.hideTip(); });
    up.addEventListener('mouseleave', AX.hideTip);
    AX.chart('cxWf', T => waterfall(T));
    AX.chart('cxBreak', T => breaks(T));
    AX.$('#cxEx').innerHTML = EXAMPLES.map((x, k) => {
      let i = -1; for (let j = 0; j < N; j++) if (x.f(j)) { i = j; break; }
      x.i = i;
      return `<button type="button" class="card scen" style="padding-left:1rem" data-ex="${k}" ${i < 0 ? 'disabled' : ''}><span class="sl">${x.t}</span><span class="sr">${x.d}</span><span class="sr mono" style="margin-top:.35rem">${i >= 0 ? rows[i][C.alias] + ' · open path →' : 'no example'}</span></button>`;
    }).join('');
    AX.$('#cxEx').addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (b) AX.inspect(EXAMPLES[+b.dataset.ex].i); });
    const go = () => {
      const q = AX.$('#cxSearch').value.trim().toUpperCase();
      let i = rows.findIndex(r => r[C.alias] === q || r[C.alias] === 'D-' + q.replace(/^D-?/, '').padStart(4, '0'));
      if (i < 0 && AX.isPrivate) i = D.priv.deal_id.indexOf(q.replace(/^#/, ''));
      if (i >= 0) AX.inspect(i); else AX.$('#cxSearch').setCustomValidity('No deal with that id in the working population'), AX.$('#cxSearch').reportValidity(), AX.$('#cxSearch').setCustomValidity('');
    };
    AX.$('#cxGo').addEventListener('click', go);
    AX.$('#cxSearch').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  };
})();
