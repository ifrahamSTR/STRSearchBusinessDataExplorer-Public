/* Ads Explorer tutorial · Validate → Combinations P01–P24.
   One row per combination; opening it shows, directly underneath: 1 key analytics, 2 filters for the ORIGINAL Google Sheets,
   3 representative deals, 4 decision reasoning, 5 your decision (confidence + action) with its hypothetical impact.
   Data: tutorial-data.js (patterns, per-deal evidence + ledger decisions), ads-data.js (per-deal field entry levels,
   qualified / won) and tutorial-validate.js (raw-sheet filters, funnels, examples; built by build_validate.py).
   Hypothetical impact = the notebook's own per-field ledger outcomes re-tallied under your combination-level choices;
   nothing is re-matched and nothing is written anywhere. Real IDs and sheet links appear only with the private key loaded. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, esc = AX.esc, T = AX.TUT;
  const V = () => window.ADS_VAL;
  const TS = () => T.TS;
  const F = ['campaign', 'adset', 'ad', 'click', 'referral'];
  const FL = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', click: 'Click ID', referral: 'Referral URL' };
  const CONFS = ['High', 'Medium', 'Review', 'Unresolved'];
  const ACTS = { propose: 'Propose', hold: 'Hold for review', reject: 'Reject', unres: 'Unresolved (no candidate)' };
  const LS = 'ads-tut-validate-decisions-v1';
  const CONTACT = { d1: 'contact ≤ 1 day before the deal', late: 'contact > 1 day before the deal', first: 'deal before contact', none: 'no contact' };
  const n = AX.n, N = AX.N;

  /* ================================================================ model */
  let M = null;
  function model() {
    if (M) return M;
    const C = Object.fromEntries(D.cols.map((c, i) => [c, i]));
    const ev = T.data.evidence, ci = Object.fromEntries(ev.cols.map((c, i) => [c, i]));
    const pat = {}, conf = {};
    ev.rows.forEach(r => { pat[r[0]] = ev.dict.Pattern[r[ci.Pattern]]; conf[r[0]] = ev.dict.Confidence[r[ci.Confidence]]; });
    const INS = D.codes.reason.indexOf('Insufficient confidence');
    const P = T.data.patterns.slice(0, 24);
    const byId = Object.fromEntries(P.map(p => [p.id, p]));
    P.forEach(p => { p.bAct = /^Proposed/.test(p.k.outcome) ? 'propose' : p.k.outcome === 'Hold' ? 'hold' : 'unres'; p.deals = []; });
    const deals = D.deals.map(r => {
      const d = { a: r[C.alias], p: pat[r[C.alias]], cf: conf[r[C.alias]], q: !!r[C.qual], w: !!r[C.won], e: F.map(f => r[C['e_' + f]]), re: F.map(f => r[C['re_' + f]]), dc: r[C.de_campaign] };
      d.base = d.e.map(l => l === 0 ? 'x' : l === 1 ? 'H' : l === 2 ? 'M' : '-');
      if (byId[d.p]) byId[d.p].deals.push(d);
      return d;
    });
    P.forEach(p => { const c = {}; p.deals.forEach(d => { c[d.cf] = (c[d.cf] || 0) + 1; }); p.cf = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; });
    M = { P, byId, deals, INS, base: null };
    M.base = metrics({});
    return M;
  }
  /* one deal under the user's choice for its combination → five field states (x existing, H / M proposed, - not) */
  function state(d, pol) {
    const p = M.byId[d.p];
    if (!p || !pol || (pol.act === p.bAct && pol.conf === p.k.tier)) return { f: d.base, cs: d.dc <= 1 ? 'prop' : d.dc === 2 ? 'held' : 'unres', blocked: false };
    const f = d.base.slice();
    const canProp = pol.act === 'propose' && (pol.conf === 'High' || pol.conf === 'Medium');
    const g = pol.conf === 'High' ? 'H' : 'M';
    for (let j = 0; j < 3; j++) {           // the campaign → ad set → ad chain; Click ID and Referral URL keep the ledger outcome
      if (f[j] === 'H' || f[j] === 'M') { if (!canProp) f[j] = '-'; else if (pol.conf !== p.k.tier) f[j] = g; }
      else if (canProp && p.bAct !== 'propose' && d.e[j] === 4 && d.re[j] === M.INS && (j === 0 || f[j - 1] !== '-')) f[j] = g;
    }
    const cs = (f[0] === 'H' || f[0] === 'M') ? 'prop' : pol.act === 'reject' ? 'rej' : d.dc === 3 ? 'unres' : 'held';
    return { f, cs, blocked: pol.act === 'propose' && !canProp };
  }
  function metrics(pols) {
    const m = { aff: 0, fields: 0, H: 0, M: 0, cov: [0, 0, 0], q: 0, w: 0, any: 0, prop: 0, held: 0, unres: 0, rej: 0, blocked: 0 };
    for (const d of M.deals) {
      const s = state(d, pols[d.p]);
      let ch = false, any = false;
      s.f.forEach((v, j) => { if (v === 'H') m.H++; if (v === 'M') m.M++; if (v !== '-') any = true; if (v !== d.base[j]) ch = true; if (j < 3 && v !== '-') m.cov[j]++; });
      if (s.f[0] !== '-') { if (d.q) m.q++; if (d.w) m.w++; }
      if (any) m.any++;
      if (ch) m.aff++;
      if (s.blocked) m.blocked++;
      m[s.cs]++;
    }
    m.fields = m.H + m.M;
    return m;
  }
  const TOT = () => { const t = { q: 0, w: 0 }; M.deals.forEach(d => { if (d.q) t.q++; if (d.w) t.w++; }); return t; };

  /* ================================================================ decisions (local only) */
  const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } };
  let DEC = null;
  const decs = () => DEC || (DEC = load());
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(DEC)); } catch (e) { /* private mode */ } };
  const polOf = p => { const x = decs()[p.id]; return x ? { conf: x.conf || p.k.tier, act: x.act || p.bAct, note: x.note || '' } : { conf: p.k.tier, act: p.bAct, note: '' }; };
  const changed = p => { const x = polOf(p); return x.conf !== p.k.tier || x.act !== p.bAct; };
  const allPols = () => Object.fromEntries(M.P.filter(changed).map(p => [p.id, polOf(p)]));

  /* ================================================================ helpers */
  const TABBOOK = { Pipedrive_Deals: 'pd', GHL_Contacts: 'ghl', Campaigns: 'meta', Ad_Sets: 'meta', Ads: 'meta' };
  const bookT = k => (T.data.books.find(b => b.k === k) || {}).title || k;
  const link = (book, sheet, label) => { const u = TS() && TS().url ? TS().url(book, sheet) : null; return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : esc(label); };
  const hasKey = () => !!(TS() && TS().key);
  const refLab = (kind, i) => { const r = i >= 0 ? (kind === 'camp' ? AX.camp(i) : kind === 'adset' ? AX.adset(i) : AX.ad(i)) : null; return r ? r : null; };
  const realRef = (kind, i) => hasKey() && TS().key.refs && TS().key.refs[kind] ? TS().key.refs[kind][i] : null;
  const refHtml = (kind, i) => { const r = refLab(kind, i); if (!r) return '<span class="muted">–</span>'; const real = realRef(kind, i); return `<span title="${esc(r[1])}">${esc(r[0])}</span>${real ? ` <code class="vk">${esc(real)}</code>` : ''}`; };
  const tok = s => esc(s).replace(/§(camp|adset|ad):(\d+)§/g, (m, k, i) => { const real = realRef(k, +i), r = refLab(k, +i); return real ? `<code class="vk">${esc(real)}</code>` : `<span class="keytok" title="A real Meta ID: load your private key to see it">${esc(r ? r[0] : 'ID')}</span>`; });
  const dealId = a => hasKey() ? (TS().key.deals[a] || '') : '';
  const DEC_CLS = d => /^Proposed/.test(d) ? 'prop' : d === 'Hold' ? 'held' : d === 'Preserve existing' ? 'obs' : 'miss';
  const decShort = d => ({ 'Proposed High': 'Prop. High', 'Proposed Medium': 'Prop. Med.', Hold: 'Hold', Unresolved: 'Unres.', 'Preserve existing': 'Existing' })[d] || d;
  const bar = (parts, tot) => `<span class="vbar">${parts.filter(x => x[1] > 0).map(([cls, v, t]) => `<i class="${cls}" style="width:${(100 * v / tot).toFixed(2)}%" title="${esc(t)}: ${n(v)}"></i>`).join('')}</span>`;
  const delta = (a, b, pct) => { const v = a - b; if (!v) return '<span class="muted">±0</span>'; return `<b class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '+' : '−'}${n(Math.abs(v))}${pct ? ` <small>(${v > 0 ? '+' : '−'}${(100 * Math.abs(v) / pct).toFixed(1)} pts)</small>` : ''}</b>`; };

  /* ================================================================ 1 · key analytics */
  function analytics(p) {
    const ds = p.deals, q = ds.filter(d => d.q).length, w = ds.filter(d => d.w).length, tot = TOT();
    const ev = [['P', 'Pipedrive ID'], ['G', 'GHL ID'], ['N', 'Unique name']];
    const have = ev.filter(e => p.k.src.includes(e[0])).map(e => e[1]), miss = ev.filter(e => !p.k.src.includes(e[0])).map(e => e[1]);
    if (p.k.contact === 'none') miss.unshift('GHL contact'); else have.unshift('GHL contact (' + CONTACT[p.k.contact] + ')');
    if (p.k.rej) miss.push('valid dates (a candidate was created after the deal)');
    const rows = F.map((f, j) => {
      const c = { x: 0, H: 0, M: 0, held: 0, none: 0 };
      ds.forEach(d => { const l = d.e[j]; if (l === 0) c.x++; else if (l === 1) c.H++; else if (l === 2) c.M++; else if (l === 3 || l === 4) c.held++; else c.none++; });
      return `<tr><td>${FL[f]}</td><td class="vbcell">${bar([['b-x', c.x, 'Existing'], ['b-H', c.H, 'Proposed High'], ['b-M', c.M, 'Proposed Medium'], ['b-held', c.held, 'Held (candidate exists)'], ['b-none', c.none, 'No candidate / conflict']], ds.length)}</td>
        <td class="r">${c.H + c.M ? `<b>${n(c.H + c.M)}</b>` : '<span class="muted">0</span>'}</td><td class="r">${n(c.held)}</td><td class="r">${n(c.none)}</td></tr>`;
    }).join('');
    // why it matters
    const bucket = p.bAct === 'propose' ? ['proposed campaign decisions', M.base.prop] : p.bAct === 'hold' ? ['held campaign decisions', M.base.held] : ['unresolved deals', M.base.unres];
    const flip = p.bAct === 'propose' ? { conf: p.k.tier, act: 'hold' } : { conf: 'Medium', act: 'propose' };
    const fm = p.bAct === 'unres' ? null : metrics({ [p.id]: flip });
    const lever = !fm ? 'No campaign candidate exists, so no decision can add attribution here; only better source data (a mapped name or an ID) can.'
      : p.bAct === 'propose' ? `Holding it would remove <b>${n(M.base.fields - fm.fields)}</b> proposed fields and ${n(M.base.cov[0] - fm.cov[0])} campaign attributions (${(100 * (M.base.cov[0] - fm.cov[0]) / N).toFixed(1)} pts of coverage).`
        : fm.fields > M.base.fields ? `Proposing it (at Medium) would add up to <b>${n(fm.fields - M.base.fields)}</b> fields: campaign +${n(fm.cov[0] - M.base.cov[0])}, ad set +${n(fm.cov[1] - M.base.cov[1])}, ad +${n(fm.cov[2] - M.base.cov[2])} (${(100 * (fm.cov[0] - M.base.cov[0]) / N).toFixed(1)} pts of campaign coverage).`
          : 'Even if proposed, nothing could be added: the candidates are conflicting or blocked by a guardrail.';
    const wr = ds.length ? w / ds.length : 0, wr0 = tot.w / N;
    return `<div class="vsec"><h4>1 · Key analytics</h4>
      <div class="vtiles">
        <div class="vt"><b>${n(ds.length)}</b><span>deals · ${AX.pct(ds.length, N)} of ${n(N)}</span>${bar([['b-H', ds.length, p.id]], N)}</div>
        <div class="vt"><b>${n(q)}</b><span>qualified · ${AX.pct(q, ds.length, 0)}</span></div>
        <div class="vt"><b>${n(w)}</b><span>won · ${(100 * wr).toFixed(1)}% <small class="muted">(all deals ${(100 * wr0).toFixed(1)}%)</small></span></div>
        <div class="vt"><span class="ptier t-${p.k.tier}">${esc(p.k.tier)}</span><span class="small">${esc(p.cf)}</span></div>
        <div class="vt"><span class="pdec ${DEC_CLS(p.k.outcome)}">${esc(p.k.outcome)}</span><span class="small">campaign decision · proposed to ${({ full: 'the ad', cas: 'the ad set', camp: 'the campaign', none: '— (nothing)' })[p.k.reach]}</span></div>
      </div>
      <div class="vgrid2"><div><p class="small"><b>Evidence available:</b> ${have.length ? have.map(esc).join(' · ') : '<span class="muted">none</span>'}<br><b>Missing:</b> ${miss.length ? miss.map(esc).join(' · ') : '<span class="muted">nothing</span>'}</p>
        <p class="small"><b>Why it matters.</b> ${(100 * ds.length / bucket[1]).toFixed(0)}% of all ${bucket[0]} (${n(bucket[1])}). ${lever}</p></div>
      <table class="vtbl sm"><thead><tr><th>Field</th><th>Notebook outcome for these deals</th><th class="r">Proposed</th><th class="r">Held</th><th class="r">None</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="vleg small muted"><span><i class="b-x"></i>existing</span><span><i class="b-H"></i>proposed High</span><span><i class="b-M"></i>proposed Medium</span><span><i class="b-held"></i>held, candidate exists</span><span><i class="b-none"></i>no candidate / conflict</span></div></div>`;
  }

  /* ================================================================ 2 · original-sheet filters */
  function filters(p) {
    const R = V().p[p.id]; if (!R) return '';
    const fn = R.funnel;
    const steps = R.steps.map((s, si) => {
      const head = `<tr class="vstep"><td colspan="5"><b>Step ${si + 1} · ${si === 0 ? 'Pipedrive: find the population' : si === 1 ? 'GHL: check each deal\'s contact' : 'Meta: confirm the candidate (by hand)'}</b>${si === 0 ? ` <span class="muted small">→ these filters return ${n(s.left)} rows (all within the 4,428)</span>` : si === 1 ? ` <span class="muted small">→ ${n(s.left)} of them pass the required and OR filters (contact matched by e-mail)</span>` : ''}</td></tr>`;
      const KT = { req: ['Required', 'req'], or: ['OR', 'or'], opt: ['Optional · subset', 'opt'], man: ['By hand', 'man'] };
      const rows = s.rows.map((r, i) => {
        const book = TABBOOK[r.t] || s.book, sheet = r.t, kt = KT[r.k] || KT.man;
        const vals = r.v.length > 1 && r.vc ? `<details class="vvals"><summary>${r.v.length} values · ${esc(r.v[0])} <span class="muted">(${n(r.vc[0])})</span>…</summary><ul>${r.v.map((v, i) => `<li>${tok(v)} <span class="muted">(${n(r.vc[i])})</span></li>`).join('')}</ul><button class="btn sm" data-copy="${esc(r.v.join('\n'))}">Copy values</button></details>`
          : r.v.map(v => v.startsWith('=') ? `<code class="vf">${esc(v)}</code> <button class="btn sm" data-copy="${esc(v)}">Copy</button>` : `<code>${tok(v)}</code>`).join(' ');
        const cnt = r.n != null ? ` <span class="vcnt ${r.k}" title="Members of ${p.id} this row holds for">${n(r.n)} of ${n(p.n)}</span>` : '';
        const nx = s.rows[i + 1], orEnd = r.or && r.k === 'or' && (!nx || nx.or !== r.or);
        const orf = orEnd ? (s.rows.find(x => x.or === r.or && x.orf) || {}).orf : null;
        return `<tr><td>${esc(bookT(book).replace(/ - Dec 6 2026$/, ''))}</td><td>${link(book, sheet, sheet)}</td><td><b>${esc(r.c)}</b> <span class="gs-L">${r.L}</span></td><td><span class="vkt ${kt[1]}">${kt[0]}</span> ${esc(r.f)}</td>
          <td>${vals || '<span class="muted">—</span>'}${cnt}${r.note ? `<div class="muted small">${tok(r.note)}</div>` : ''}</td></tr>` +
          (orf ? `<tr class="vorf"><td colspan="3" class="small">Sheets joins column filters with AND, so apply the OR rows above as <b>one</b> filter (on any free column):</td><td><span class="vkt req">Required</span> Custom formula is</td><td><code class="vf">${esc(orf)}</code> <button class="btn sm" data-copy="${esc(orf)}">Copy</button> <span class="vcnt req">${n(p.n)} of ${n(p.n)}</span></td></tr>` : '');
      }).join('');
      return head + rows + (s.carry ? `<tr class="vcarry"><td colspan="5">↳ ${esc(s.carry)}</td></tr>` : '');
    }).join('');
    const NOTE = {
      timing: 'Timing needs a comparison per record: GHL <b>Created</b> versus Pipedrive <b>Deal_Created_At_EST</b> (convert both to the same time zone; the 24-hour boundary decides High vs Medium).',
      conflict: 'The sources point to <b>different</b> campaigns: write down each source\'s campaign (step 2 IDs and the step 3 name match) and confirm they differ.',
      date: 'Compare the candidate\'s <b>created_time</b> with the deal date: at least one candidate was created after the deal.',
      reused: 'The campaign name matches several Campaigns rows, so the name alone cannot choose one.',
    };
    const fun = [['Paid-Meta deals', N], ['Pipedrive filters', fn[0]], ['+ GHL filters', fn[1]], [p.id, fn[2]]];
    return `<div class="vsec"><h4>2 · Filters in your original Google Sheets</h4>
      <p class="small muted">Apply step 1 to find the population, then follow single deals through steps 2–3 (a filter cannot join two workbooks). Use <i>Data → Create a filter view</i> so the source sheets stay unchanged. <b>Required</b>: every member passes · <b>OR</b>: every member passes at least one · <b>Optional</b>: narrows to a subset only · <b>By hand</b>: compare per record. Counts = members of this combination the row holds for. ${hasKey() ? '' : 'Load your private key to turn the worksheet names into links.'}</p>
      <div class="vscroll"><table class="vtbl"><thead><tr><th>Workbook</th><th>Worksheet</th><th>Column (letter)</th><th>Filter condition</th><th>Exact filter values</th></tr></thead><tbody>${steps}</tbody></table></div>
      <div class="vgrid2"><div><div class="small"><b>How far the filters get</b></div>${fun.map(([t, v]) => `<div class="vfun"><span>${esc(t)}</span>${bar([['b-H', v, t]], N)}<b>${n(v)}</b></div>`).join('')}</div>
      <div class="small">${R.others.length ? `<b>Still mixed in after the filters</b> (separate them by hand):<ul class="vul">${R.others.map(([id, c, diff]) => `<li><b>${id}</b> · ${n(c)} deals: differs in ${diff.length ? diff.map(esc).join(', ') : 'child-field decisions only'}</li>`).join('')}</ul>` : '<b>The filters isolate this combination exactly.</b>'}
        ${R.notes.length ? `<ul class="vul">${R.notes.map(k => `<li>${NOTE[k]}</li>`).join('')}</ul>` : ''}</div></div></div>`;
  }

  /* ================================================================ 3 · representative deals */
  function examples(p) {
    const R = V().p[p.id]; if (!R) return '';
    const L = V().letters.Pipedrive_Deals;
    const camps = x => [['PD', x.pc_c], ['GHL', x.gc_c], ['Name', x.n_c]].filter(c => c[1] >= 0).map(c => `${c[0]} → ${refHtml('camp', c[1])}`).join('<br>') || '<span class="muted">none</span>';
    const rows = R.ex.map(x => {
      const id = dealId(x.a);
      const loc = id ? `Deal_ID (${L.Deal_ID}) = <code class="vk">${esc(id)}</code>` : `Deal_Created_At_EST (${L.Deal_Created_At_EST}) contains <code>${esc((x.pc || '').slice(0, 16))}</code>`;
      return `<tr><td><b>${esc(x.a)}</b>${x.won ? ' <span class="vwon">won</span>' : ''}<div class="small">${loc}</div></td>
        <td class="small">${esc(x.pc)}<div class="muted">${esc(x.us || '–')} / ${esc(x.um || '–')}</div></td>
        <td class="small">${tok(x.cn || '–')}${x.kw ? `<div class="muted">Keyword: ${tok(x.kw)}</div>` : ''}${x.ct ? `<div class="muted">Content: ${tok(x.ct)}</div>` : ''}</td>
        <td class="small">${x.ps.length ? x.ps.map(esc).join('<br>') : '<span class="muted">none</span>'}</td>
        <td class="small">${x.gc ? `${esc(x.gc)}<div class="muted">${x.days != null ? `${x.days} days before the deal` : ''}</div>` : `<span class="muted">${x.gn > 1 ? x.gn + ' contacts share the e-mail' : 'no contact'}</span>`}${x.gs.length ? `<div>${x.gs.map(esc).join('<br>')}</div>` : ''}</td>
        <td class="small">${camps(x)}${x.nn > 1 ? `<div class="muted">name fits ${x.nn} campaigns</div>` : ''}</td>
        <td class="small">C ${refHtml('camp', x.c)}<br>S ${refHtml('adset', x.s)}<br>A ${refHtml('ad', x.ad)}</td>
        <td class="small">${x.dec.map((d, j) => `<div><span class="muted">${FL[F[j]]}:</span> <span class="pdec ${DEC_CLS(d)}">${esc(decShort(d))}</span></div>`).join('')}</td></tr>`;
    }).join('');
    return `<div class="vsec"><h4>3 · Representative deals <span class="muted small">${R.ex.length} of ${n(p.n)}</span></h4>
      ${hasKey() ? '' : '<p class="small muted">Real Deal_IDs and Meta IDs appear when you load your private key; until then, locate a deal by its creation time.</p>'}
      <div class="vscroll"><table class="vtbl ex"><thead><tr><th>Deal · find it in Pipedrive_Deals</th><th>Created · source / medium</th><th>UTM_Campaign · Keyword · Content</th><th>Pipedrive ID evidence</th><th>GHL contact · ID evidence</th><th>Campaign per source</th><th>Found</th><th>Notebook decision</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }

  /* ================================================================ 4 · decision reasoning */
  const WHY = {
    'High - direct Pipedrive ID': ['The deal itself carries a recognised Meta ID (in a URL parameter or a field). Nothing has to be inferred.', 'that the ID in the Pipedrive row exists in the Meta sheet and was created before the deal', 'a second, different ID on the same deal, or an ID created after the deal'],
    'High - GHL, name and timing': ['Two independent sources agree: the contact\'s landing-page ID and the deal\'s campaign name point to one campaign, and the contact was created within a day of the deal.', 'that the e-mail matches exactly one contact, that it was created ≤ 24 h before the deal, and that the utm_id campaign carries the deal\'s UTM_Campaign name', 'a contact older than a day (→ Medium) or a name pointing to another campaign (→ conflict)'],
    'Medium - GHL and name agreement': ['ID and name agree, but the contact was created more than a day before the deal: the person may have returned through another channel.', 'the time gap, and whether Pipedrive shows another source for the deal', 'evidence closer to the deal (→ High), or a later touch from another campaign (→ hold)'],
    'Medium - GHL ID within 1 day': ['Only the contact\'s landing-page ID identifies the campaign; the deal\'s campaign name is missing or unmapped. A recent contact makes the ID credible.', 'the utm_id on the landing page, that it is a real campaign, and the ≤ 24 h timing', 'a matching campaign name (→ High), or a contact older than a day (→ Review)'],
    'Review - GHL only': ['The contact\'s ID is the only evidence and the contact is older than a day (or came after the deal), so it may describe an earlier, different visit.', 'the gap between the contact and the deal, and whether the deal\'s own fields hint at the same campaign', 'a matching name or a fresh contact (→ Medium / High)'],
    'Review - exact name only': ['Only the deal\'s UTM_Campaign text points to a campaign. Names are editable and some were reused over time, so a name alone is not accepted as proof of the campaign ID.', 'that the name matches exactly one campaign (current or historical), that the campaign existed and was running on the deal date, and that no copy or later campaign used the same name', 'an ID from GHL or Pipedrive confirming the same campaign, or a documented rule that this name was never reused (could justify Medium)'],
    'Review - ID conflict': ['The sources point to different campaigns (or one source holds several IDs), so no single campaign can be chosen.', 'the campaign each source points to; whether one is a copy or duplicate of the other; which source is more recent', 'proof that the conflicting IDs are the same campaign family, or that one source is stale'],
    'Review - rejected temporal evidence': ['A candidate was created after the deal, which is impossible for the ad that produced it; the remaining evidence is weaker.', 'created_time against the deal date, including the time zone', 'a time-zone or data-entry error that explains the impossible date'],
    'Unresolved': ['No usable candidate: the campaign name maps to nothing and there is no ID.', 'that UTM_Campaign is a variant (typo, abbreviation) of a real campaign name and that the contact holds no ID', 'a reviewed name-alias table (the fuzzy review queue) or a recovered ID, which would make it a name or ID candidate'],
  };
  function reasoning(p) {
    const w = WHY[p.cf] || WHY.Unresolved;
    // why proposed / held: the ledger reasons of the fields that were not proposed
    const rc = {};
    p.deals.forEach(d => [0, 1, 2].forEach(j => { if (d.e[j] >= 3) { const k = FL[F[j]] + ': ' + D.codes.reason[d.re[j]]; rc[k] = (rc[k] || 0) + 1; } }));
    const top = Object.entries(rc).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const dec = p.bAct === 'propose' ? `It passes the proposal rules (High or Medium, valid dates, consistent hierarchy), so the campaign is proposed${p.k.reach !== 'full' ? ', but not every child field' : ' down to the ad'}.`
      : p.bAct === 'hold' ? `${p.k.tier} confidence is below the proposal threshold (High or Medium), so the candidate is held for review: nothing is proposed.`
        : 'There is nothing to propose or hold: no candidate.';
    return `<div class="vsec"><h4>4 · Decision reasoning</h4><dl class="vdl">
      <dt>Classification · ${esc(p.cf)}</dt><dd>${esc(w[0])}${p.k.contact !== 'none' && !/contact|GHL/.test(w[0]) ? ` Contact: ${esc(CONTACT[p.k.contact])}.` : ''}</dd>
      <dt>Decision · ${esc(p.k.outcome)}</dt><dd>${dec}${top.length ? `<div class="small muted">Fields not proposed: ${top.map(([k, c]) => `${esc(k)} (${n(c)})`).join(' · ')}</div>` : ''}</dd>
      <dt>Verify before agreeing</dt><dd>${esc(w[1])}. Check it on the representative deals above.</dd>
      <dt>What could change it</dt><dd>${esc(w[2])}.</dd></dl></div>`;
  }

  /* ================================================================ 5 · your decision */
  function control(p) {
    const x = polOf(p), m = metrics({ [p.id]: x }), b = M.base, tot = TOT();
    const opts = (list, v) => list.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const acts = [['propose', ACTS.propose], ['hold', ACTS.hold], ['reject', ACTS.reject]].concat(p.bAct === 'unres' ? [['unres', ACTS.unres]] : []);
    const lim = [];
    if (x.act === 'propose' && !(x.conf === 'High' || x.conf === 'Medium')) lim.push(`<b>Guardrail:</b> only High or Medium can be proposed. At ${esc(x.conf)} confidence the ${n(p.n)} deals stay unproposed; raise the confidence too if you mean it.`);
    if (x.act === 'propose' && p.bAct !== 'propose') {
      const can = p.deals.filter(d => d.e[0] === 4 && d.re[0] === M.INS).length;
      if (can < p.n) lim.push(`${n(p.n - can)} of ${n(p.n)} deals cannot be proposed: ${p.bAct === 'unres' ? 'no candidate exists' : 'conflicting candidates or a 6.2 guardrail (dates, hierarchy, existing value)'}. Guardrails are never overridden.`);
      lim.push('Ad set and ad are added only where the notebook found one consistent candidate held for confidence alone, under a proposed parent.');
    }
    if (changed(p)) lim.push('Click ID and Referral URL keep the notebook outcome: their rules depend on the contact, not on this campaign decision.');
    if (x.act === p.bAct && x.conf !== p.k.tier && x.act === 'propose') lim.push('High vs Medium changes the approval group (High-only vs High + Medium), not coverage.');
    if (x.act === 'reject') lim.push('Reject and Hold have the same effect on coverage; Reject is recorded as your recommendation.');
    const rowsI = impactRows(m, b, tot);
    return `<div class="vsec vctl" data-p="${p.id}"><h4>5 · Your decision <span class="hyptag">hypothetical · nothing is written</span></h4>
      <div class="vgrid2"><div>
        <div class="vbase small">Notebook: <span class="ptier t-${p.k.tier}">${esc(p.k.tier)}</span> · <span class="pdec ${DEC_CLS(p.k.outcome)}">${esc(p.k.outcome)}</span></div>
        <label class="vfld">Your confidence <select data-k="conf">${opts(CONFS.map(c => [c, c]), x.conf)}</select></label>
        <label class="vfld">Your action <select data-k="act">${opts(acts, x.act)}</select></label>
        <label class="vfld">Note <input type="text" data-k="note" maxlength="240" value="${esc(x.note)}" placeholder="Why (optional)"></label>
        <button class="btn sm" data-a="reset1" ${changed(p) || x.note ? '' : 'disabled'}>Reset to notebook</button>
        ${lim.length ? `<ul class="vul vlim">${lim.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}</div>
      <table class="vtbl sm imp"><thead><tr><th>Effect of this combination alone</th><th class="r">Notebook</th><th class="r">Yours</th><th class="r">Δ</th></tr></thead><tbody>${rowsI}</tbody></table></div></div>`;
  }
  function impactRows(m, b, tot) {
    const R = [
      ['Deals affected', b.aff, m.aff, 0], ['Proposed fields', b.fields, m.fields, 0], ['· High', b.H, m.H, 0], ['· Medium', b.M, m.M, 0],
      ['Campaign coverage', b.cov[0], m.cov[0], N], ['Ad set coverage', b.cov[1], m.cov[1], N], ['Ad coverage', b.cov[2], m.cov[2], N],
      ['Qualified deals with a campaign', b.q, m.q, tot.q], ['Won deals with a campaign', b.w, m.w, tot.w], ['Deals with any attribution field', b.any, m.any, N],
      ['Campaign held', b.held, m.held, 0], ['Campaign unresolved', b.unres, m.unres, 0], ['Rejected by you', b.rej, m.rej, 0],
    ];
    return R.map(([t, x, y, d]) => `<tr><td>${t}</td><td class="r">${n(x)}${d ? ` <small class="muted">${AX.pct(x, d)}</small>` : ''}</td><td class="r">${n(y)}${d ? ` <small class="muted">${AX.pct(y, d)}</small>` : ''}</td><td class="r">${delta(y, x, d)}</td></tr>`).join('');
  }

  /* ================================================================ cumulative summary + export */
  function summary() {
    const pols = allPols(), ids = Object.keys(pols), m = metrics(pols), b = M.base, tot = TOT();
    const noted = M.P.filter(p => polOf(p).note && !pols[p.id]);
    return `<div class="card vsum"><div class="vsum-h"><div><h3>Your decisions across P01–P24</h3>
        <p class="sub">${ids.length ? `${ids.length} combination${ids.length > 1 ? 's' : ''} changed: ${ids.map(id => `<button class="chipbtn on" data-open="${id}">${id} → ${esc(ACTS[pols[id].act])}${pols[id].conf !== M.byId[id].k.tier ? ' · ' + esc(pols[id].conf) : ''}</button>`).join(' ')}` : 'No changes yet: every combination follows the notebook. Open a combination and use section 5.'}${noted.length ? ` · ${noted.length} note${noted.length > 1 ? 's' : ''} on unchanged combinations` : ''}</p>
        <p class="small muted">Hypothetical re-tally of the notebook's own field-level outcomes. Nothing is re-matched, approved or written. Saved in this browser only.</p></div>
        <div class="vsum-a"><button class="btn sm" data-a="copy">Copy summary</button><button class="btn sm" data-a="csv">Download CSV</button><button class="btn sm" data-a="json">Download JSON</button><button class="btn sm" data-a="resetall" ${ids.length || noted.length ? '' : 'disabled'}>Reset all</button></div></div>
      ${ids.length ? `<table class="vtbl sm imp"><thead><tr><th>Combined impact</th><th class="r">Notebook</th><th class="r">Yours</th><th class="r">Δ</th></tr></thead><tbody>${impactRows(m, b, tot)}</tbody></table>${m.blocked ? `<p class="small vlim">${n(m.blocked)} deals marked Propose below Medium confidence stay unproposed (guardrail).</p>` : ''}` : ''}</div>`;
  }
  function exportRows() {
    return M.P.map(p => { const x = polOf(p), m = changed(p) ? metrics({ [p.id]: x }) : M.base; return { id: p.id, deals: p.n, notebook_confidence: p.k.tier, notebook_decision: p.k.outcome, classification: p.cf, your_confidence: x.conf, your_action: ACTS[x.act], changed: changed(p), note: x.note, fields_delta: m.fields - M.base.fields, campaign_coverage_delta: m.cov[0] - M.base.cov[0], adset_coverage_delta: m.cov[1] - M.base.cov[1], ad_coverage_delta: m.cov[2] - M.base.cov[2] }; });
  }
  function textSummary() {
    const pols = allPols(), m = metrics(pols), b = M.base, rows = exportRows().filter(r => r.changed || r.note);
    const pt = (a, d) => (100 * a / d).toFixed(1) + '%';
    return ['Ads attribution: proposed changes to the notebook decisions (hypothetical; nothing approved or written)', '',
      rows.length ? rows.map(r => `- ${r.id} (${r.deals} deals, ${r.classification}): notebook ${r.notebook_confidence} / ${r.notebook_decision} → mine ${r.your_confidence} / ${r.your_action}${r.changed ? ` [fields ${r.fields_delta >= 0 ? '+' : ''}${r.fields_delta}, campaign coverage ${r.campaign_coverage_delta >= 0 ? '+' : ''}${r.campaign_coverage_delta}]` : ' [unchanged]'}${r.note ? ` — ${r.note}` : ''}`).join('\n') : '- No changes: I agree with the notebook on P01–P24.', '',
      'Combined impact (notebook → mine):',
      `- Proposed fields: ${b.fields} → ${m.fields} (High ${b.H} → ${m.H}, Medium ${b.M} → ${m.M})`,
      `- Campaign coverage: ${b.cov[0]} (${pt(b.cov[0], N)}) → ${m.cov[0]} (${pt(m.cov[0], N)}); ad set ${b.cov[1]} → ${m.cov[1]}; ad ${b.cov[2]} → ${m.cov[2]}`,
      `- Qualified with a campaign: ${b.q} → ${m.q}; won with a campaign: ${b.w} → ${m.w}`,
      `- Deals with any attribution field: ${b.any} → ${m.any}`,
      `- Campaign held ${b.held} → ${m.held}; unresolved ${b.unres} → ${m.unres}; rejected ${b.rej} → ${m.rej}; deals affected: ${m.aff}`,
      '', 'Method: per-field outcomes from the review ledger, re-tallied by combination. Guardrails (dates, conflicts, hierarchy, no overwrite) are never overridden; Click ID and Referral URL keep the ledger outcome.'].join('\n');
  }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function csv(rows) { const ks = Object.keys(rows[0]); const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v); return [ks.join(',')].concat(rows.map(r => ks.map(k => q(r[k])).join(','))).join('\n'); }

  /* ================================================================ render */
  T.VAL = { render };
  function render(el, opt) {
    model();
    const P = M.P, X = T.data.exceptions, fams = T.data.families;
    const st = { open: null, contact: 'all', outcome: 'all', src: new Set(), rej: false };
    const rowHtml = opt.rowHtml;
    el.innerHTML = `<div class="vsum-host"></div>
      <div class="card tcard"><div class="pfilters"><span class="pf"><span class="pfl">Contact</span><span class="seg-c"></span></span><span class="pf"><span class="pfl">Campaign decision</span><span class="seg-o"></span></span>
          <span class="pf"><span class="pfl">Evidence</span>${['P', 'G', 'N'].map(x => `<button class="chipbtn" data-src="${x}">${({ P: 'Pipedrive ID', G: 'GHL ID', N: 'Unique name' })[x]}</button>`).join('')}<button class="chipbtn" data-rej="1">Date rejected</button></span>
          <span class="pf vkey">${hasKey() ? '<span class="okc small">✓ private key loaded</span>' : '<label class="btn sm">Load private key…<input type="file" accept=".json" hidden></label>'}</span></div>
        <div class="pmatrix" role="table"></div>
        <details class="more"><summary>Rare exceptions: ${X.length} variants in ${fams.length} families (${n(X.reduce((a, p) => a + p.n, 0))} deals), secondary to P01–P24</summary><div class="more-body"><div class="fams"></div></div></details></div>`;
    const head = `<div class="pr ph" role="row"><span>#</span><span>Contact</span><span title="Pipedrive ID">PD</span><span title="GHL ID">GHL</span><span title="Campaign name on the deal">Name</span><span title="Candidate created after the deal">Date</span><span>Campaign evidence</span><span title="Candidates found: campaign / ad set / ad">Depth</span><span>Tier</span><span>Campaign decision</span><span title="Fields proposed">Proposed to</span><span>Deals</span><span title="Won deals">Won</span></div>`;
    const pass = p => (st.contact === 'all' || p.k.contact === st.contact) && (st.outcome === 'all' || (st.outcome === 'prop' ? /^Proposed/.test(p.k.outcome) : p.k.outcome === st.outcome)) && [...st.src].every(x => p.k.src.includes(x)) && (!st.rej || p.k.rej);
    const detail = p => `<div class="vdetail" data-d="${p.id}">${analytics(p)}${filters(p)}${examples(p)}${reasoning(p)}${control(p)}</div>`;
    const mark = p => { if (!changed(p)) return ''; const x = polOf(p); return `<span class="vmine" title="Your decision">→ ${esc(ACTS[x.act])}${x.conf !== p.k.tier ? ' · ' + esc(x.conf) : ''}</span>`; };
    const draw = () => {
      const list = P.filter(pass);
      el.querySelector('.pmatrix').innerHTML = head + (list.map(p => rowHtml(p, mark(p)).replace('class="pr ', `class="pr ${st.open === p.id ? 'on ' : ''}${changed(p) ? 'mine ' : ''}`).replace('aria-expanded="false"', `aria-expanded="${st.open === p.id}"`) + (st.open === p.id ? detail(p) : '')).join('') || '<p class="muted" style="padding:.6rem">No combination matches these filters.</p>') +
        `<div class="pfoot muted small">${list.length} of ${P.length} combinations · ${n(list.reduce((a, p) => a + p.n, 0))} of ${n(N)} deals · click a row to open it</div>`;
      el.querySelector('.vsum-host').innerHTML = summary();
    };
    const famHtml = () => `<div class="fam fh"><span>Family</span><span>Campaign status</span><span>Decision</span><span>Variants</span><span>Deals</span></div>` + fams.map(f => `<details class="vfam"><summary class="fam"><span class="pid">${f.id}</span><span>${esc(f.status)}</span><span class="pdec ${DEC_CLS(f.outcome)}">${esc(f.outcome)}</span><span class="muted">${f.variants.length} variants</span><span><b>${n(f.n)}</b> <small class="muted">${AX.pct(f.n, N)}</small></span></summary>
      <ul class="vul small">${f.variants.map(id => X.find(x => x.id === id)).filter(Boolean).map(x => `<li><b>${x.id}</b> · ${n(x.n)} deals · ${esc(T.patSentence(x.k))}</li>`).join('')}</ul></details>`).join('');
    el.querySelector('.fams').innerHTML = famHtml();
    AX.seg(el.querySelector('.seg-c'), [['all', 'All'], ['d1', '≤ 1 day'], ['late', '> 1 day'], ['first', 'Deal first'], ['none', 'None']], 'all', v => { st.contact = v; draw(); });
    AX.seg(el.querySelector('.seg-o'), [['all', 'All'], ['prop', 'Proposed'], ['Hold', 'Hold'], ['Unresolved', 'Unresolved']], 'all', v => { st.outcome = v; draw(); });
    const set = (p, k, v) => { const d = decs(); const cur = polOf(p); d[p.id] = Object.assign(cur, { [k]: v }); if (d[p.id].conf === p.k.tier && d[p.id].act === p.bAct && !d[p.id].note) delete d[p.id]; save(); };
    const redrawOpen = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
    el.addEventListener('click', e => {
      const c = e.target.closest('[data-copy]');
      if (c) { navigator.clipboard.writeText(c.dataset.copy).then(() => { const t = c.textContent; c.textContent = 'Copied'; setTimeout(() => { c.textContent = t; }, 1200); }); return; }
      const ch = e.target.closest('.pfilters .chipbtn');
      if (ch) { if (ch.dataset.src) { st.src.has(ch.dataset.src) ? st.src.delete(ch.dataset.src) : st.src.add(ch.dataset.src); ch.classList.toggle('on'); } if (ch.dataset.rej) { st.rej = !st.rej; ch.classList.toggle('on'); } return draw(); }
      const o = e.target.closest('[data-open]');
      if (o) { st.open = o.dataset.open; draw(); const r = el.querySelector(`.pr[data-p="${st.open}"]`); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const a = e.target.closest('[data-a]');
      if (a) {
        const k = a.dataset.a;
        if (k === 'reset1') { delete decs()[a.closest('.vctl').dataset.p]; save(); return redrawOpen(); }
        if (k === 'resetall') { if (!confirm('Reset all your decisions to the notebook baseline?')) return; DEC = {}; save(); return redrawOpen(); }
        if (k === 'copy') { navigator.clipboard.writeText(textSummary()).then(() => { a.textContent = 'Copied'; setTimeout(() => { a.textContent = 'Copy summary'; }, 1200); }); return; }
        if (k === 'csv') return download('ads-attribution-my-decisions.csv', csv(exportRows()), 'text/csv');
        if (k === 'json') return download('ads-attribution-my-decisions.json', JSON.stringify({ note: 'Hypothetical review of the notebook decisions; nothing approved or written.', summary: textSummary(), combinations: exportRows() }, null, 1), 'application/json');
        return;
      }
      const r = e.target.closest('.pr[data-p]');
      if (r) { st.open = st.open === r.dataset.p ? null : r.dataset.p; draw(); if (st.open) el.querySelector(`.pr[data-p="${st.open}"]`).scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    el.addEventListener('change', e => {
      const s = e.target.closest('.vctl [data-k]');
      if (s) { set(M.byId[s.closest('.vctl').dataset.p], s.dataset.k, s.value); return redrawOpen(); }
      const f = e.target.closest('.vkey input[type=file]');
      if (f && f.files.length) TS().addFiles([...f.files], true).catch(err => alert(err.message));
    });
    TS().onChange(() => { if (!el.isConnected) return; const k = el.querySelector('.vkey'); if (k) k.innerHTML = hasKey() ? '<span class="okc small">✓ private key loaded</span>' : '<label class="btn sm">Load private key…<input type="file" accept=".json" hidden></label>'; redrawOpen(); });
    if (opt.open) st.open = opt.open;
    draw();
  }
})();
