/* Overview: what we investigated, why it matters, the attribution trail and three discoveries. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, NB = D.NB;

  function trail() {
    const T = AX.theme.tokens();
    const steps = [
      { n: NB.sources.pd_deals, lab: 'Pipedrive deals', sub: 'all channels, 7 Dec extract', drop: null },
      { n: NB.population.pd_candidates, lab: 'Paid-Meta working population', sub: 'UTM ' + AX.n(NB.population.pd_meta_utm) + ' ∪ CRM source ' + AX.n(NB.population.pd_meta_crm), drop: [AX.n(NB.scope.outside) + ' outside the paid-Meta scope', NB.scope.review + ' of them queued for scope review'] },
      { n: NB.identity.unique_email, lab: 'Linked to a GHL contact', sub: 'by unique e-mail (no GHL ID)', drop: [AX.n(NB.identity.no_email_match) + ' with no contact match'] },
      { n: NB.campaign_candidates, lab: 'Consistent campaign candidate', sub: 'any evidence, incl. name-only', drop: [AX.n(NB.population.pd_candidates - NB.campaign_candidates) + ' unresolved or conflicting'] },
      { n: NB.proposal.deals, lab: 'Proposed for backfill', sub: AX.n(NB.proposal.fields) + ' fields · High + Medium', drop: [AX.n(NB.campaign_candidates - NB.proposal.deals) + ' held back', 'Review tier or guardrails'] },
      { n: 0, lab: 'Written to Pipedrive', sub: 'pending approval', drop: ['nothing written', 'before approval'] },
    ];
    const W = 1180, H = 262, top = 34, hMax = 150, base = top + hMax, bw = 18, gap = (W - 20 - 150 - bw) / (steps.length - 1);
    const hOf = (n, k) => k === 0 ? hMax : Math.max(n ? 2 : 0, hMax * n / NB.population.pd_candidates);
    let svg = `<defs><linearGradient id="trailg" x1="0" x2="1"><stop offset="0" stop-color="${T.accent}" stop-opacity=".30"/><stop offset="1" stop-color="${T.accent}" stop-opacity=".14"/></linearGradient></defs>`;
    steps.forEach((s, k) => {
      const x = 20 + k * gap, h = hOf(s.n, k);
      if (k < steps.length - 1) {
        const x2 = x + gap, h2 = hOf(steps[k + 1].n, k + 1);
        const keepTop = k === 0 ? base - hMax * NB.population.pd_candidates / NB.population.pd_candidates : base - h2;
        // kept flow ribbon
        svg += `<path d="M${x + bw},${k === 0 ? base - hOf(NB.population.pd_candidates, 1) : base - h2} L${x2},${base - h2} L${x2},${base} L${x + bw},${base} Z" fill="url(#trailg)"/>`;
        // dropped part (from the top of this bar, curving up and away)
        if (k > 0 && h - h2 > 1) svg += `<path d="M${x + bw},${base - h} C${x + bw + gap * .35},${base - h} ${x + bw + gap * .4},${top - 18} ${x + bw + gap * .62},${top - 24} L${x + bw + gap * .62},${top - 24 + Math.max(2, (h - h2) * .35)} C${x + bw + gap * .42},${top - 14 + (h - h2) * .3} ${x + bw + gap * .32},${base - h2} ${x + bw},${base - h2} Z" fill="${T.deemph2}" opacity=".75"/>`;
        // particles
        for (let p = 0; p < 3; p++) {
          const y = base - Math.max(4, h2 * (0.2 + 0.3 * p));
          svg += `<circle r="2.6" fill="${T.accent}" opacity=".75"><animateMotion dur="${2.4 + p * .5}s" begin="${p * .7}s" repeatCount="indefinite" path="M${x + bw},${y} L${x2},${y}"/></circle>`;
        }
        void keepTop;
      }
      // bar
      if (k === 0) {
        svg += `<rect x="${x}" y="${base - hMax}" width="${bw}" height="${hMax}" rx="4" fill="${T.deemph}"/>`;
        svg += `<path d="M${x - 3},${base - 104} l${bw + 6},-8 M${x - 3},${base - 96} l${bw + 6},-8" stroke="${T.surface}" stroke-width="4"/>`;
      } else if (s.n === 0) {
        svg += `<rect x="${x}" y="${base - 2}" width="${bw}" height="2" fill="${T.muted}"/><g transform="translate(${x - 1},${base - 30})"><rect x="3" y="9" width="14" height="11" rx="2" fill="none" stroke="${T.muted}" stroke-width="1.6"/><path d="M6,9 v-3 a4,4 0 0 1 8,0 v3" fill="none" stroke="${T.muted}" stroke-width="1.6"/></g>`;
      } else {
        svg += `<rect x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="4" fill="${k >= 4 ? T.seq[6] : T.accent}"/>`;
      }
      const tx = k === 0 ? x : x - 2;
      svg += `<text class="t-num" x="${tx}" y="${base + 30}">${AX.n(s.n)}</text>`;
      svg += `<text class="t-lab" x="${tx}" y="${base + 48}">${AX.esc(s.lab)}</text>`;
      svg += `<text class="t-sub" x="${tx}" y="${base + 64}">${AX.esc(s.sub)}</text>`;
      const nx = k < steps.length - 1 ? steps[k + 1].drop : null;
      if (nx) { const tx2 = k === 0 ? x + bw + gap * .22 : x + bw + gap * .62 + 6; svg += `<text class="t-note" x="${tx2}" y="${top - 16}">${nx.map((l, i) => `<tspan x="${tx2}" dy="${i ? 13 : 0}">${AX.esc(l)}</tspan>`).join('')}</text>`; }
    });
    svg += `<text class="t-note" x="${20 + bw + 6}" y="${base - 112}">5.7× scale break</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Attribution trail from 25,038 deals to 0 written fields">${svg}</svg>`;
  }

  AX.renderOverview = function () {
    const el = AX.root('overview');
    const pk = D.meta.checks_passed;
    el.innerHTML = `
      <p class="kicker">Ads Data Explorer · Meta attribution investigation · December 2026 snapshot</p>
      <h1>Which Meta ads produced our booked deals, and how much of that can we actually prove?</h1>
      <p class="lede">An interactive account of the attribution backfill investigation: how Pipedrive deals, GHL contacts and Meta's campaign objects connect, where the trail breaks, and what each reconstruction scenario would recover. Read-only analysis; nothing has been written to Pipedrive.</p>
      <div class="chips">
        <span class="chip">Meta lookups <b>6 Dec 2026</b> · CRM extracts <b>7 Dec 2026</b></span>
        <span class="chip ok">${pk}/${D.meta.checks.length} reconciliation checks pass</span>
        <span class="chip"><b>0</b> production writes · approval pending</span>
        <span class="chip">${AX.isPrivate ? 'Private build: real deal and Meta IDs' : 'Public build: deal and Meta IDs replaced by aliases'}</span>
      </div>
      <div class="trail" id="trail"></div>
      <div class="grid g3 discoveries">
        <div class="card disc"><span class="disc-n">DISCOVERY 1</span><h3>The deals carried no ad IDs</h3>
          <div class="big">0 <small>of ${AX.n(NB.population.pd_candidates)} deals</small></div>
          <p>had a Campaign, Ad Set or Ad ID, a click ID or a GHL contact ID in Pipedrive. ${AX.n(NB.pd_direct_evidence.UTM_Campaign[0])} had a campaign <em>name</em>, and only ${NB.pd_direct_evidence.UTM_Campaign[1]} of those names were real IDs. The evidence had to be borrowed from the GHL contact, through e-mail.</p></div>
        <div class="card disc"><span class="disc-n">DISCOVERY 2</span><h3>Names are not identifiers</h3>
          <div class="big">7 <small>campaign IDs behind one name</small></div>
          <p>One historical campaign name, used on 866 deals, pointed to seven different campaigns. ${NB.lookup_validation.Ads[6]} of ${NB.lookup_validation.Ads[5]} ad names belong to more than one ad. Searching only inside the parent object lifts ad-name uniqueness from 26.1% to 98.4%.</p></div>
        <div class="card disc"><span class="disc-n">DISCOVERY 3</span><h3>Coverage is easy, defensible coverage is not</h3>
          <div class="big">${AX.pct(NB.campaign_candidates, NB.population.pd_candidates)} → ${AX.pct(NB.proposal.deals, NB.population.pd_candidates)}</div>
          <p>Deals with any consistent campaign candidate, versus deals whose campaign passes the confidence and proposal rules. At the individual ad it is ${AX.pct(NB.ad_candidates, NB.population.pd_candidates)} → ${AX.pct(NB.proposal.by_field.Ad_ID[0] + NB.proposal.by_field.Ad_ID[1], NB.population.pd_candidates)}. The simulator shows the trade-off deal by deal.</p></div>
      </div>
      <div class="basis-legend" aria-label="How evidence is labelled">
        <div class="bl-h">Every connection on this site is labelled by its evidence</div>
        ${['obs', 'contact', 'name', 'amb', 'miss'].map(k => `<div>${AX.basisChip(k).replace(AX.BASIS[k].short, AX.BASIS[k].label)}<p>${AX.BASIS[k].note}</p></div>`).join('')}
      </div>
      <details class="more"><summary>Why this matters and what "attribution" means here</summary><div class="more-body">
        <p>UTM names can change or be reused; stable Meta IDs connect a booked deal to the exact campaign, ad set and ad that produced it, and later to spend. The notebook's goal is <b>defensible historical attribution, not 100% coverage</b>: a connection is only proposed when it survives conflict, timing and hierarchy checks.</p>
        <p>Every count uses the same denominator, the <b>${AX.n(NB.population.pd_candidates)}</b> deals classified as paid Meta by UTM or CRM source. Field counts (one deal has up to five fields) and deal counts are always shown separately. Confidence tiers are rules, not probabilities.</p></div></details>`;
    const tr = AX.$('#trail');
    const draw = () => { tr.innerHTML = trail(); };
    draw();
    AX.on('theme', draw);
  };
})();
