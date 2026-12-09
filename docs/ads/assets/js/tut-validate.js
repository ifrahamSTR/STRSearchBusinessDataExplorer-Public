/* Ads Explorer tutorial · Validate → Combinations (every observed evidence combination, P001 onward), level by level (Campaign · Ad set · Ad · All levels).
   One row per combination; opening it shows, for the selected level: 1 key analytics, 2 "Filter by values" passes for the
   ORIGINAL worksheets as they are, 3 representative deals, 4 decision reasoning, 5 your decision per level and subgroup
   (confidence + action + note) with its hypothetical impact.
   Data: tutorial-data.js (patterns, per-deal evidence), ads-data.js (per-deal field entry levels, status / tier / decision /
   reason per field, qualified / won) and tutorial-validate.js (filter passes, evidence, examples, promotable bits; built by
   build_validate.py from the raw snapshot).
   Hypothetical impact = the notebook's own per-field outcomes re-tallied under your level choices. A child field is never
   promoted by its parent's choice: it needs its own Propose, its own consistent candidate, a proposed parent, valid dates
   and hierarchy (the notebook's 6.2 guardrails). Nothing is re-matched and nothing is written anywhere. Real IDs and sheet
   links appear only with the private key loaded.
   Basis: three, always compared with the original notebook. "Revised recovery" (recovery_v2.py: the notebook's own 6.1 / 6.2
   code on revised ad set / ad / campaign candidates) is the default and the basis the combinations are formed on; "Contact
   Origin" (tut-engine.js option contactOrigin) is the previous alternative; "Original notebook" is the baseline. Both
   alternatives are stored sparsely in tutorial-validate.js. Combinations are formed from observed evidence only (as the
   revised recovery reads it); confidence and decision are results shown per level. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, esc = AX.esc, T = AX.TUT;
  const V = () => window.ADS_VAL;
  const TS = () => T.TS;
  const F = ['campaign', 'adset', 'ad', 'click', 'referral'];
  const LVK = ['campaign', 'adset', 'ad'];
  const LVL = ['Campaign', 'Ad set', 'Ad'];
  const FL = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', click: 'Click ID', referral: 'Referral URL' };
  const CONFS = ['High', 'Medium', 'Review', 'Unresolved'];
  const ACTS = { propose: 'Propose', hold: 'Hold for review', reject: 'Reject', unres: 'Unresolved (no candidate)' };
  /* Saved decisions are keyed by combination ID, and the IDs are assigned by rank. They are therefore stored with a fingerprint of the
     grouping they were made on: after the grouping changes (this release replaced P01–P24 + exceptions with one list of every
     observed combination) older saves are ignored and removed, so they can never attach to a newly assigned ID. */
  const LS = 'ads-tut-validate-decisions-v3', OLD_LS = ['ads-tut-validate-decisions-v1', 'ads-tut-validate-decisions-v2', 'ads-tut-validate-decisions-v2-co'];
  const gsig = () => { let h = 5381; const s = T.data.patterns.map(p => `${p.id}:${p.n}:${p.k.contact}${p.k.src}${p.k.name}${p.k.status}${p.k.rej}${p.k.depth}${p.k.sk}${p.k.ak}`).join('|'); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return `${T.data.patterns.length}.${(h >>> 0).toString(36)}`; };
  let CLEARED = 0;                              // saved decisions discarded because they belonged to an older grouping
  const purge = () => { try { OLD_LS.forEach(k => { const v = localStorage.getItem(k); if (v) { try { CLEARED += Object.keys(JSON.parse(v)).length; } catch (e) { CLEARED++; } localStorage.removeItem(k); } }); } catch (e) { /* private mode */ } };
  let BASIS = 'rv';                         // 'rv' = revised recovery (default) · 'co' = Contact Origin · 'nb' = the original notebook (baseline)
  const BAS = { nb: 'Notebook', co: 'Contact Origin', rv: 'Revised recovery' };
  const BASL = { nb: 'the original notebook', co: 'Contact Origin (previous alternative)', rv: 'the revised recovery' };
  const ALT = () => BASIS !== 'nb';                 // an alternative basis: always compared with the original notebook
  const lsKey = () => BASIS === 'nb' ? LS : LS + '-' + BASIS;
  const CONTACT = { d1: 'contact within 24 hours before the deal', d7: 'contact 1–7 days before', d30: 'contact 7–30 days before', o30: 'contact over 30 days before', after: 'contact created after the deal', none: 'no contact' };
  const n = AX.n, N = AX.N;
  const HM = t => t === 'High' || t === 'Medium';

  /* ================================================================ model */
  let M = null, NB0 = null, NBD = null;          // M: the active basis · NB0 / NBD: the original notebook (metrics / deals), kept for comparison
  function build(basis) {
    const C = Object.fromEntries(D.cols.map((c, i) => [c, i]));
    const ev = T.data.evidence, ci = Object.fromEntries(ev.cols.map((c, i) => [c, i]));
    const pat = {}, conf = {};
    ev.rows.forEach(r => { pat[r[0]] = ev.dict.Pattern[r[ci.Pattern]]; conf[r[0]] = ev.dict.Confidence[r[ci.Confidence]]; });
    const P = T.data.patterns;
    const byId = Object.fromEntries(P.map(p => [p.id, p]));
    const pb = V().pb, cd = D.codes, CO = basis === 'co' ? V().co : null, RV = basis === 'rv' ? V().rv : null;
    const RS = cd.reason.concat(CO ? CO.rs : RV ? RV.rs : []), STC = cd.status.concat(RV ? RV.ss : []);
    P.forEach(p => { p.deals = []; });
    const deals = D.deals.map((r, i) => {
      const d = { i, a: r[C.alias], p: pat[r[C.alias]], cf: conf[r[C.alias]], q: !!r[C.qual], w: !!r[C.won], e: F.map(f => r[C['e_' + f]]), re: F.map(f => r[C['re_' + f]]),
        st: LVK.map(f => r[C['st_' + f]]), ti: LVK.map(f => r[C['ti_' + f]]), de: LVK.map(f => r[C['de_' + f]]), b: parseInt(pb[i], 16), o: 0 };
      const x = CO && CO.d[i];
      if (x) {                                        // Contact Origin: this deal's per-level outcomes (campaign unchanged; ad set / ad from the engine)
        d.o = x[0]; d.b = parseInt(x[1], 16);
        d.ti[1] = x[2]; d.de[1] = x[3]; d.re[1] = x[4]; d.e[1] = x[5]; d.ti[2] = x[6]; d.de[2] = x[7]; d.re[2] = x[8]; d.e[2] = x[9];
        if (d.o & 1) d.cf = CO.label;
      }
      if (RV) {                                       // Revised recovery: every level from the revised 6.2 ledger; an ad set known only through
        const y = RV.d[i];                            // its ads is dated by its earliest ad, so promotable bit 8 never applies
        if (y) { d.cf = RV.cf[y[0]]; d.b = parseInt(y[1], 16); for (let j = 0; j < 3; j++) { const o = 2 + 5 * j; d.st[j] = y[o]; d.ti[j] = y[o + 1]; d.de[j] = y[o + 2]; d.re[j] = y[o + 3]; d.e[j] = y[o + 4]; } }
        else d.b &= 7;
      }
      d.base = d.e.map(l => l === 0 ? 'x' : l === 1 ? 'H' : l === 2 ? 'M' : '-');
      d.g = LVK.map((f, j) => `${d.st[j]}.${d.ti[j]}.${d.de[j]}`);
      d.cs0 = [0, 1, 2].map(j => d.base[j] !== '-' ? 'prop' : cd.decision[d.de[j]] === 'Unresolved' ? 'unres' : 'held');
      if (byId[d.p]) byId[d.p].deals.push(d);
      return d;
    });
    P.forEach(p => {
      const c = {}; p.deals.forEach(d => { c[d.cf] = (c[d.cf] || 0) + 1; }); p.cf = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
      // notebook / basis reach: how far down the hierarchy the combination's deals are proposed (most common)
      const rc = {}; p.deals.forEach(d => { const pr = d.base.slice(0, 3).map(x => x === 'H' || x === 'M'); const k = pr[0] && pr[1] && pr[2] ? 'full' : pr[0] && pr[1] ? 'cas' : pr[0] ? 'camp' : 'none'; rc[k] = (rc[k] || 0) + 1; });
      p.reach = Object.entries(rc).sort((a, b) => b[1] - a[1])[0][0];
      // subgroups per level: same status · tier · decision (child decisions are independent of the campaign's)
      p.grp = [0, 1, 2].map(j => {
        const m = new Map();
        p.deals.forEach(d => { if (!m.has(d.g[j])) m.set(d.g[j], []); m.get(d.g[j]).push(d); });
        return [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, ds]) => {
          const dec = cd.decision[ds[0].de[j]], tier = cd.tier[ds[0].ti[j]], st = STC[ds[0].st[j]];
          const re = {}; ds.forEach(d => { const t = RS[d.re[j]]; re[t] = (re[t] || 0) + 1; });
          const prom = ds.filter(d => d.b & (1 << j)).length, prop = ds.filter(d => d.base[j] === 'H' || d.base[j] === 'M').length;
          return { k, j, p: p.id, ds, n: ds.length, dec, tier, st, re, prom, prop, q: ds.filter(d => d.q).length, w: ds.filter(d => d.w).length, org: ds.filter(d => (d.o >> j) & 1).length,
            bAct: /^Proposed/.test(dec) ? 'propose' : dec === 'Hold' ? 'hold' : dec === 'Unresolved' ? 'unres' : 'keep',
            decidable: prop + prom > 0 || dec === 'Hold' };
        });
      });
    });
    P.forEach(p => { if (basis === 'nb') p.reach0 = p.reach; });
    M = { P, byId, deals, base: null, basis, RS, STC };
    M.base = metrics({});
  }
  function model() {
    if (M) return M;
    if (!NB0) { build('nb'); NB0 = M.base; NBD = M.deals; M = null; }     // the original notebook, kept for every comparison
    build(BASIS);
    M.nb0 = NB0;
    return M;
  }
  /* the original notebook's outcome for a set of deals of the active basis (same deals, notebook arrays) */
  const nbOf = ds => metrics({}, ds.map(d => NBD[d.i]));
  const setBasis = b => { BASIS = b; M = null; DEC = null; TOTc = null; model(); };
  const keyOf = (pid, j, k) => `${pid}|${j}|${k}`;
  /* one deal under the user's choices → five field states (x existing, H / M proposed, - not) + per-level status */
  function state(d, pols) {
    const pol = j => pols[keyOf(d.p, j, d.g[j])];
    if (!pol(0) && !pol(1) && !pol(2)) return { f: d.base, cs: d.cs0, blocked: 0, guard: 0, nd: 0 };
    const f = d.base.slice(), cs = [], cd = D.codes;
    let cap = false, blocked = 0, guard = 0, nd = 0;
    for (let j = 0; j < 3; j++) {
      const x = pol(j), b = d.base[j], nbTier = cd.tier[d.ti[j]];
      const conf = x ? x.conf : nbTier, act = x ? x.act : (b === 'H' || b === 'M' ? 'propose' : 'keep');
      let v = b === 'x' ? 'x' : '-';
      if (b !== 'x' && act === 'propose') {
        const cand = b === 'H' || b === 'M' || (x && (d.b & (1 << j)));
        if (!HM(conf)) { if (x && cand) blocked++; }
        else if (cand) {
          let ok = j === 0 || f[j - 1] !== '-';                                   // parent proposed (or existing)
          if (ok && j === 1 && (d.b & 8)) {                                      // ad set not on Ad_Sets: dated by a High / Medium ad
            const xa = pol(2); if (!HM(xa ? xa.conf : cd.tier[d.ti[2]])) { ok = false; nd++; }
          }
          if (ok) v = conf === 'High' && !cap ? 'H' : 'M';
          else if (x) guard++;
        } else if (x) guard++;
      }
      f[j] = v;
      if (v === 'M') cap = true;                                                  // a child is never above a Medium parent
      cs.push(v !== '-' ? 'prop' : x && x.act === 'reject' ? 'rej' : cd.decision[d.de[j]] === 'Unresolved' ? 'unres' : 'held');
    }
    return { f, cs, blocked, guard, nd };
  }
  function metrics(pols, only) {
    const m = { aff: 0, fields: 0, H: 0, M: 0, cov: [0, 0, 0], full: 0, q: 0, w: 0, qf: 0, wf: 0, any: 0, prop: [0, 0, 0], held: [0, 0, 0], unres: [0, 0, 0], rej: [0, 0, 0], blocked: 0, guard: 0, nd: 0 };
    for (const d of (only || M.deals)) {
      const s = state(d, pols);
      let ch = false, any = false;
      s.f.forEach((v, j) => { if (v === 'H') m.H++; if (v === 'M') m.M++; if (v !== '-') any = true; if (v !== d.base[j]) ch = true; if (j < 3 && v !== '-') m.cov[j]++; });
      const full = s.f[0] !== '-' && s.f[1] !== '-' && s.f[2] !== '-';
      if (full) m.full++;
      if (s.f[0] !== '-') { if (d.q) m.q++; if (d.w) m.w++; }
      if (full) { if (d.q) m.qf++; if (d.w) m.wf++; }
      if (any) m.any++;
      if (ch) m.aff++;
      m.blocked += s.blocked; m.guard += s.guard; m.nd += s.nd;
      s.cs.forEach((c, j) => { m[c][j]++; });
    }
    m.fields = m.H + m.M;
    return m;
  }
  let TOTc = null;
  const TOT = () => TOTc || (TOTc = M.deals.reduce((t, d) => { if (d.q) t.q++; if (d.w) t.w++; return t; }, { q: 0, w: 0 }));

  /* ================================================================ decisions (local only) */
  const load = () => {
    try {
      const o = JSON.parse(localStorage.getItem(lsKey()));
      if (o && o.sig === gsig() && o.d) return o.d;
      if (o) { CLEARED += Object.keys(o.d || o).length; localStorage.removeItem(lsKey()); }
    } catch (e) { /* none */ }
    return null;
  };
  let DEC = null;
  function decs() {
    if (DEC) return DEC;
    purge();
    DEC = load() || {};
    return DEC;
  }
  const save = () => { try { localStorage.setItem(lsKey(), JSON.stringify({ sig: gsig(), d: DEC })); } catch (e) { /* private mode */ } };
  const polOf = g => { const x = decs()[keyOf(g.p, g.j, g.k)]; return { conf: (x && x.conf) || g.tier, act: (x && x.act) || g.bAct, note: (x && x.note) || '' }; };
  const changed = g => { const x = polOf(g); return x.conf !== g.tier || x.act !== g.bAct; };
  const groupsOf = p => p.grp.flat().map(g => Object.assign(g, { p: p.id }));
  const allPols = () => { const o = {}; M.P.forEach(p => groupsOf(p).forEach(g => { if (changed(g)) o[keyOf(p.id, g.j, g.k)] = polOf(g); })); return o; };
  const polsOfP = p => { const o = {}; groupsOf(p).forEach(g => { if (changed(g)) o[keyOf(p.id, g.j, g.k)] = polOf(g); }); return o; };
  const pChanged = p => groupsOf(p).some(changed);

  /* ================================================================ helpers */
  const TABBOOK = { Pipedrive_Deals: 'pd', GHL_Contacts: 'ghl', Campaigns: 'meta', Ad_Sets: 'meta', Ads: 'meta' };
  const bookT = k => ((T.data.books.find(b => b.k === k) || {}).title || k).replace(/ - Dec 6 2026$/, '');
  const link = (book, sheet, label) => { const u = TS() && TS().url ? TS().url(book, sheet) : null; return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : esc(label); };
  const hasKey = () => !!(TS() && TS().key);
  const refLab = (kind, i) => i >= 0 ? (kind === 'camp' ? AX.camp(i) : kind === 'adset' ? AX.adset(i) : AX.ad(i)) : null;
  const realRef = (kind, i) => hasKey() && TS().key.refs && TS().key.refs[kind] ? TS().key.refs[kind][i] : null;
  const refHtml = (kind, i) => { const r = refLab(kind, i); if (!r) return '<span class="muted">–</span>'; const real = realRef(kind, i); return `<span title="${esc(r[1])}">${esc(r[0])}</span>${real ? ` <code class="vk">${esc(real)}</code>` : ''}`; };
  const tok = s => esc(s).replace(/§(camp|adset|ad):(\d+)§/g, (m, k, i) => { const real = realRef(k, +i), r = refLab(k, +i); return real ? `<code class="vk">${esc(real)}</code>` : `<span class="keytok" title="A real Meta ID: load your private key to see it">${esc(r ? r[0] : 'ID')}</span>`; });
  const dealId = a => hasKey() ? (TS().key.deals[a] || '') : '';
  const DEC_CLS = d => /^Proposed/.test(d) ? 'prop' : d === 'Hold' ? 'held' : d === 'Preserve existing' ? 'obs' : 'miss';
  const decShort = d => ({ 'Proposed High': 'Prop. High', 'Proposed Medium': 'Prop. Med.', Hold: 'Hold', Unresolved: 'Unres.', 'Preserve existing': 'Existing' })[d] || d;
  const bar = (parts, tot) => `<span class="vbar">${parts.filter(x => x[1] > 0).map(([cls, v, t]) => `<i class="${cls}" style="width:${(100 * v / tot).toFixed(2)}%" title="${esc(t)}: ${n(v)}"></i>`).join('')}</span>`;
  const delta = (a, b, pct) => { const v = a - b; if (!v) return '<span class="muted">±0</span>'; return `<b class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '+' : '−'}${n(Math.abs(v))}${pct ? ` <small>(${v > 0 ? '+' : '−'}${(100 * Math.abs(v) / pct).toFixed(1)} pts)</small>` : ''}</b>`; };
  const STS = s => s.replace(' - review', '');
  const lvTitle = (j, lvs) => lvs.length > 1 ? `<h5 class="vlvh">${LVL[j]}</h5>` : '';
  const coTag = (k, tot) => k ? `<span class="co-tag" title="Contact Origin: attribution rests on the contact the deal came from (older than the one-day window); stays Medium">Contact Origin${tot ? ` · ${n(k)}` : ''}</span>` : '';
  /* dominant tier / decision of a combination at one level, for the matrix row */
  function lvCells(p, j) {
    const g = p.grp[j], top = g[0];
    const mixed = g.length > 1 ? ` <small class="vmix" title="${g.map(x => `${n(x.n)} · ${STS(x.st)} · ${x.tier} · ${x.dec}`).join('\n')}">+${g.length - 1}</small>` : '';
    return { tier: `<span class="ptier t-${top.tier}">${top.tier}</span>`, dec: `<span class="pdec ${DEC_CLS(top.dec)}">${esc(top.dec)}${mixed}</span>${g.some(x => x.org) ? '<i class="co-dot" title="Contact Origin: some deals at this level rest on the contact the deal came from">CO</i>' : ''}`, reach: p.reach };
  }

  /* ================================================================ 1 · key analytics */
  const WHYNOT = {
    'Direct Pipedrive ID': 'the deal itself carries the ID',
    'GHL ID evidence': 'the contact carries the ID (or the ID of its ad)',
    'Name-based recovery': 'only a name matches: Review on the notebook basis; on the revised basis Medium when a GHL contact within 24 h (or the contact origin) names it, Review when only Pipedrive does',
    'GHL name within 24 h and deal name agreement': 'a contact created ≤ 24 h before the deal names the campaign, and the deal\'s own name agrees (revised)',
    'GHL name within 24 h only': 'a contact created ≤ 24 h before the deal names the campaign; the deal\'s name is blank, unmapped or a reused name that includes it (revised)',
    'Conflicting evidence - review': 'ID and name point to different candidates',
    'Ambiguous - review': 'the name fits several candidates',
    Unresolved: 'no ID and no matching name', 'Campaign unresolved': 'not searched: no single campaign', 'Parent unresolved': 'not searched: no single ad set',
  };
  function coTile(p) { if (!ALT()) return ''; const m = metrics({}, p.deals), o = nbOf(p.deals), dd = m.fields - o.fields, org = p.deals.filter(d => d.o).length;
    return `<div class="vt co"><span class="small">${BAS[BASIS]} vs original notebook</span><b class="small">${dd ? `${dd > 0 ? '+' : '−'}${n(Math.abs(dd))} fields` : 'no change'}</b><span class="small muted">${BASIS === 'co' ? (org ? `${n(org)} deals rest on the contact` : 'no Contact Origin deals') : `full hierarchy ${n(o.full)} → ${n(m.full)}`}</span></div>`; }
  function analytics(p, lvs) {
    const ds = p.deals, q = ds.filter(d => d.q).length, w = ds.filter(d => d.w).length, tot = TOT();
    const tiles = `<div class="vtiles">
        <div class="vt"><b>${n(ds.length)}</b><span>deals · ${AX.pct(ds.length, N)} of ${n(N)}</span>${bar([['b-H', ds.length, p.id]], N)}</div>
        <div class="vt"><b>${n(q)}</b><span>qualified · ${AX.pct(q, ds.length, 0)}</span></div>
        <div class="vt"><b>${n(w)}</b><span>won · ${(100 * w / ds.length).toFixed(1)}% <small class="muted">(all deals ${(100 * tot.w / N).toFixed(1)}%)</small></span></div>
        <div class="vt"><span class="small">Campaign evidence</span><b class="small">${esc(p.cf)}</b><span class="small muted">${esc(CONTACT[p.k.contact])}</span></div>
        <div class="vt"><span class="small">${BAS[BASIS]} reach</span><b class="small">${({ full: 'campaign → ad set → ad', cas: 'campaign → ad set', camp: 'campaign only', none: 'nothing proposed' })[p.reach]}</b>${ALT() && p.reach !== p.reach0 ? `<span class="small muted">original notebook: ${({ full: 'campaign → ad set → ad', cas: 'campaign → ad set', camp: 'campaign only', none: 'nothing proposed' })[p.reach0]}</span>` : ''}</div>${coTile(p)}</div>`;
    const lvRow = j => {
      const L = V().p[p.id].lv[LVK[j]], c = { H: 0, M: 0, held: 0, none: 0 }, t = { High: 0, Medium: 0, Review: 0, Unresolved: 0 };
      ds.forEach(d => { const b = d.base[j]; if (b === 'H') c.H++; else if (b === 'M') c.M++; else if (d.cs0[j] === 'held') c.held++; else c.none++; t[D.codes.tier[d.ti[j]]]++; });
      return `<tr><td><b>${LVL[j]}</b></td><td class="r">${n(L.rel)}</td><td class="r">${n(L.cand)}</td><td class="vbcell">${bar([['b-H', c.H, 'Proposed High'], ['b-M', c.M, 'Proposed Medium'], ['b-held', c.held, 'Held'], ['b-none', c.none, 'Unresolved']], ds.length)}</td>
        <td class="r">${c.H + c.M ? `<b>${n(c.H + c.M)}</b>` : '0'}</td><td class="r">${n(c.held)}</td><td class="r">${n(c.none)}</td><td class="small">${CONFS.filter(x => t[x]).map(x => `<span class="ptier t-${x}">${x}</span> ${n(t[x])}`).join(' ')}</td></tr>`;
    };
    const head = `<thead><tr><th>Level</th><th class="r" title="Deals searched at this level (a child is searched only under one parent candidate)">Searched</th><th class="r" title="Deals with one consistent candidate">Candidate</th><th>${BAS[BASIS]} outcome</th><th class="r">Proposed</th><th class="r">Held</th><th class="r">Unresolved</th><th>Tier</th></tr></thead>`;
    const one = j => {
      const L = V().p[p.id].lv[LVK[j]], G = p.grp[j];
      const sub = `<table class="vtbl sm"><thead><tr><th>Subgroup · status</th><th>Tier</th><th>Decision</th><th class="r">Deals</th><th class="r">Qual.</th><th class="r">Won</th><th>Main reason</th></tr></thead><tbody>${G.map(g => {
        const r = Object.entries(g.re).sort((a, b) => b[1] - a[1])[0];
        return `<tr><td>${esc(STS(g.st))} ${coTag(g.org, g.org < g.n ? g.org : 0)}<div class="small muted">${esc(WHYNOT[g.st] || '')}</div></td><td><span class="ptier t-${g.tier}">${g.tier}</span></td><td><span class="pdec ${DEC_CLS(g.dec)}">${esc(g.dec)}</span></td><td class="r"><b>${n(g.n)}</b></td><td class="r">${n(g.q)}</td><td class="r">${n(g.w)}</td><td class="small">${esc(r[0])}</td></tr>`;
      }).join('')}</tbody></table>`;
      const ev = L.ev.filter(e => e[1]).map(e => `${esc(e[0])} <b>${n(e[1])}</b>`).join(' · ') || '<span class="muted">none</span>';
      const src = L.src.length ? `<div class="small muted">Where the IDs sit: ${L.src.sort((a, b) => b[1] - a[1]).map(s => `${esc(s[0])} ${n(s[1])}`).join(' · ')}</div>` : '';
      const meth = method(p, j, L);
      return `${lvTitle(j, lvs)}<div class="vgrid2"><div><p class="small"><b>Evidence (deals):</b> ${ev}</p>${src}<p class="small"><b>Recovery method.</b> ${meth}</p>${j > 0 && L.cu ? `<p class="small muted">${n(L.cu)} deals are not searched at this level: ${j === 1 ? 'no single campaign' : 'no single ad set'} to search under.</p>` : ''}<p class="small"><b>Why it matters.</b> ${lever(p, j)}</p></div>${sub}</div>`;
    };
    return `<div class="vsec"><h4>1 · Key analytics${lvs.length === 1 ? ` · ${LVL[lvs[0]]}` : ''}</h4>${tiles}
      <table class="vtbl sm">${head}<tbody>${lvs.map(lvRow).join('')}</tbody></table>
      <div class="vleg small muted"><span><i class="b-H"></i>proposed High</span><span><i class="b-M"></i>proposed Medium</span><span><i class="b-held"></i>held (candidate or conflict)</span><span><i class="b-none"></i>unresolved / not searched</span></div>
      ${lvs.map(one).join('')}</div>`;
  }
  function method(p, j, L) {
    const e = Object.fromEntries(L.ev.map(x => [x[0], x[1]]));
    if (j === 0) {
      const ids = (e['Pipedrive ID'] || 0) + (e['GHL ID'] || 0);
      const g8 = e['GHL campaign name ≤ 24 h (revised)'] || 0;
      if (g8 && BASIS === 'rv') return `${ids ? 'Bottom-up from an ID on the deal or contact; ' : 'No ID; '}the deal's campaign name (UTM_Campaign → Campaigns name) is confirmed by the contact's own campaign name: a GHL contact created ≤ 24 h before the deal whose utm_campaign (or landing-page utm_campaign=) names the same campaign (${n(g8)} deals, revised rule R8). ${n(L.dist)} distinct campaign${L.dist === 1 ? '' : 's'}.`;
      return !L.cand && !ids && !e['Unique campaign name'] ? 'No ID and no mapped campaign name: nothing to recover.'
        : `${ids ? `Bottom-up from an ID on the deal or contact (a campaign, ad set or ad ID traced to its campaign through Ads / Ad_Sets)` : 'No ID'}${e['Unique campaign name'] ? `${ids ? ', confirmed' : ';'} top-down by the deal's campaign name (UTM_Campaign → Campaigns name, or a historical name seen next to a utm_id in GHL)` : ''}. ${n(L.dist)} distinct campaign${L.dist === 1 ? '' : 's'}.`;
    }
    if (!L.rel) return 'Not searched: no deal has a single campaign candidate.';
    const idN = j === 1 ? (e['Pipedrive ad set / ad ID'] || 0) + (e['GHL ad set / ad ID'] || 0) : (e['Pipedrive ad ID'] || 0) + (e['GHL ad ID'] || 0);
    const nmL = L.ev.filter(x => / name$/.test(x[0]) && x[1]), nm = nmL.reduce((a, x) => a + x[1], 0);
    const parts = [];
    if (idN) parts.push(j === 1 ? 'bottom-up: an ad ID (or the ad set ID itself) on the contact or deal → Ads gives its ad set (G) and campaign (F)' : 'bottom-up: the ad ID on the contact or deal → Ads row (A)');
    if (nm) parts.push(`top-down: a name within the ${j === 1 ? 'campaign (Ad_Sets name, an ad name narrowing it to the ad sets the ad ran in, or the name GHL contacts used with that ad set ID)' : 'ad set (Ads name)'}, read from ${nmL.map(x => x[0].replace(/ name$/, '')).join(', ')} (revised recovery: any name field, every capture must agree)`);
    const s = parts.length ? parts.join('; ') + '.' : 'No ID and no name evidence.';
    return s + (L.cand ? ` ${n(L.dist)} distinct ${j === 1 ? 'ad set' : 'ad'}${L.dist === 1 ? '' : 's'}${j === 1 ? `, ${n(L.inS)} on Ad_Sets and ${n(L.dist - L.inS)} known only through Ads (dated by their ads)` : ''}.` : '');
  }
  function lever(p, j) {
    const G = p.grp[j].filter(g => g.decidable && g.bAct !== 'unres');
    if (!G.length) return 'No candidate at this level, so no decision can add attribution here; only better source data can.';
    const out = G.slice(0, 2).map(g => {
      const flip = g.bAct === 'propose' ? { conf: g.tier, act: 'hold' } : { conf: 'Medium', act: 'propose' };
      const m = metrics({ [keyOf(p.id, j, g.k)]: flip }, p.deals), b = metrics({}, p.deals);
      const d = m.cov[j] - b.cov[j], dd = m.fields - b.fields;
      const who = p.grp[j].length > 1 ? `${STS(g.st)} (${n(g.n)}): ` : '';
      if (g.bAct === 'propose') return `${who}holding it would remove ${n(-dd)} proposed fields (${LVL[j].toLowerCase()} coverage −${n(-d)}, ${(100 * -d / N).toFixed(1)} pts${j < 2 ? '; children under it are withdrawn' : ''}).`;
      return dd ? `${who}proposing it at Medium would add up to ${n(dd)} ${LVL[j].toLowerCase()} field${dd > 1 ? 's' : ''} (${(100 * d / N).toFixed(1)} pts of coverage); children stay as they are unless you propose them too.` : `${who}even if proposed, nothing could be added (${g.prom ? 'its parent is not proposed' : 'conflict, no single candidate, or a date / hierarchy guardrail'}).`;
    });
    return out.join(' ');
  }

  /* ================================================================ 2 · Filter by values in the original worksheets */
  const KT = { req: ['Required', 'req'], alt: ['Alternative path', 'or'], opt: ['Optional subset', 'opt'], man: ['Manual check', 'man'] };
  const pl = (v, w) => `${n(v)} ${w}${v === 1 ? '' : 's'}`;
  const valHtml = (v, perdeal, c) => `<button type="button" class="vval" data-pv="${c.k}|${c.vi}" aria-pressed="${isPicked(c.S, c.vw, c.ci, c.vi)}" title="Select this value: see its rows, deals and records">${v[0] === '' ? '<i>(Blanks)</i>' : tok(v[0])}</button> <span class="muted">${perdeal ? pl(v[2], 'deal') : `${pl(v[1], 'row')}${v[2] != null ? ` · ${pl(v[2], 'deal')}` : ''}`}</span>`;
  function valsCell(f, perdeal, c) {
    if (f.op) return `<span class="vkt man">condition</span> ${esc(f.op)} <code>${esc(f.x)}</code>`;
    const li = (v, i) => `<li>${valHtml(v, perdeal, Object.assign({ vi: i }, c))}</li>`;
    const head = f.v.slice(0, 5), rest = f.v.slice(5);
    return `<ul class="vvl">${head.map((v, i) => li(v, i)).join('')}</ul>${rest.length ? `<details class="vvals"><summary>${rest.length} more value${rest.length > 1 ? 's' : ''}</summary><ul class="vvl">${rest.map((v, i) => li(v, i + 5)).join('')}</ul></details>` : ''}`;
  }
  function passRows(p, x, i, j) {
    const book = TABBOOK[x.t], kt = KT[x.k], S = selOf(p.id, j);
    const cnt = x.rows == null ? `<b>per deal</b><div class="small muted">look up each deal's e-mail</div>` : `<b>${n(x.rows)}</b> row${x.rows === 1 ? '' : 's'}<div class="small muted">keeps ${n(x.mem)} of ${n(x.of)} deals</div>`;
    const rows = x.f.map((f, k) => `<tr class="${k ? 'vcont' : ''}">${k ? '' : `<td rowspan="${x.f.length}">${esc(bookT(book))}</td><td rowspan="${x.f.length}">${link(book, x.t, x.t)}</td>`}
      <td><b>${esc(f.c)}</b> <span class="gs-L">${f.L}</span></td><td>${valsCell(f, x.rows == null, { S, vw: i, ci: k, k: `${p.id}|${j}|${i}|${k}` })}</td>${k ? '' : `<td rowspan="${x.f.length}" class="r">${cnt}</td>`}</tr>`).join('');
    return `<tr class="vstep"><td colspan="5"><span class="vkt ${kt[1]}">${kt[0]}</span> <b>View ${i + 1} · ${esc(x.ti)}</b></td></tr>${rows}` +
      (x.ins || x.note ? `<tr class="vcarry"><td colspan="5">${x.ins ? `↳ ${tok(x.ins)}` : ''}${x.note ? `<div class="vnote">${tok(x.note)}</div>` : ''}</td></tr>` : '') +
      `<tr class="vinv-r" data-pl="${p.id}|${j}" data-vw="${i}" hidden><td colspan="5"></td></tr>`;
  }

  /* ================================================================ interactive filter values → their records
     Selecting values in a view (several values in a column = OR, columns = AND, exactly like Filter by values) traces them to
     the worksheet rows they leave (counted from the snapshot), the deals those rows belong to (this combination versus the
     others, by their real combinations), what else separates them, and the records themselves, which can be opened one by one
     across the three workbooks. The rows live in data/tutorial-records.js (loaded on first selection; aliases, ref tokens and
     the shown values only: no e-mails, contact IDs or URLs; real IDs resolve locally from the private key). */
  const SEL = {};
  const selOf = (pid, j) => SEL[`${pid}|${j}`] || (SEL[`${pid}|${j}`] = { vw: null, picks: {}, combo: 'sel', page: 0, rec: null });
  const isPicked = (S, vw, ci, vi) => (S.picks[`${vw}:${ci}`] || []).includes(vi);
  const hasPick = (S, vw) => Object.keys(S.picks).some(k => k.startsWith(vw + ':') && S.picks[k].length);
  const rk = v => String(v).trim() === '' ? '' : String(v).toLowerCase();   // the key Filter by values groups on
  let REC = null, RECP = null, RP = null;
  const META = { Campaigns: 'cm', Ad_Sets: 'as', Ads: 'ad' };
  const LET = (t, c) => ((V().letters || {})[t] || {})[c] || '';
  function loadRec() {
    if (REC) return Promise.resolve(REC);
    return RECP || (RECP = new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'data/tutorial-records.js';
      s.onload = () => { REC = window.ADS_REC; try { prep(); ok(REC); } catch (e) { no(e); } };
      s.onerror = () => { RECP = null; no(new Error('Could not load data/tutorial-records.js')); };
      document.body.append(s);
    }));
  }
  function prep() {
    const Vk = REC.V.map(rk), tab = {};
    [['pd', 'Pipedrive_Deals'], ['gh', 'GHL_Contacts']].forEach(([k, t]) => { const x = REC[k]; tab[t] = { rows: x.r, ci: Object.fromEntries(x.c.map((c, i) => [c, i + 2])), fl: x.c.length + 2, cr: x.c.length + 3, nd: REC.nd[k] }; });
    const rows = { Campaigns: REC.cm, Ad_Sets: REC.as, Ads: REC.ad };
    const key = {
      Campaigns: { campaign_id: r => `§camp:${r[0]}§`, name: r => Vk[r[1]] },
      Ad_Sets: { adset_id: r => `§adset:${r[0]}§`, name: r => Vk[r[1]], campaign_id: r => `§camp:${r[2]}§` },
      Ads: { id: r => `§ad:${r[0]}§`, name: r => Vk[r[1]], campaign_id: r => `§camp:${r[2]}§`, adset_id: r => `§adset:${r[3]}§` },
    };
    RP = { Vk, tab, rows, key, cm: new Map(REC.cm.map(r => [r[0], r])), as: new Map(REC.as.map(r => [r[0], r])), ad: new Map(REC.ad.map(r => [r[0], r])), byPc: new Map(), byCN: new Map(), byS: new Map(), byA: new Map(), byCK: new Map() };
    const add = (m, k, i) => { if (!m.has(k)) m.set(k, []); const a = m.get(k); if (a[a.length - 1] !== i) a.push(i); };
    REC.dl.forEach((d, i) => {
      [d[5], d[6]].forEach(c => { if (c >= 0) add(RP.byPc, c, i); });
      add(RP.byCN, pdk(i, 'UTM_Campaign'), i);
      if (d[9] >= 0) add(RP.byS, d[9], i);
      if (d[10] >= 0) add(RP.byA, d[10], i);
      [pdv(i, 'Keyword'), ghv(i, 'utm_term')].forEach(v => { if (v != null) add(RP.byCK, `${d[8]}|${RP.Vk[v]}`, i); });
    });
  }
  const pdr = i => REC.pd.r[REC.dl[i][0]], ghr = i => REC.dl[i][1] >= 0 ? REC.gh.r[REC.dl[i][1]] : null;
  const pdv = (i, c) => pdr(i)[RP.tab.Pipedrive_Deals.ci[c]];
  const ghv = (i, c) => { const r = ghr(i); return r ? r[RP.tab.GHL_Contacts.ci[c]] : null; };
  const pdk = (i, c) => RP.Vk[pdv(i, c)];
  const VS = x => x == null ? '' : REC.V[x];
  const tsOf = s => { const m = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)(?:\.\d+)?([+-]\d\d)(?::?(\d\d))?/.exec(s || ''); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${m[7]}:${m[8] || '00'}`) : NaN; };

  /* the rows a view leaves under the user's picks, and the deals that CARRY those values (what the rows lead to) */
  function evalView(x, picks, vw) {
    const t = x.t, tb = RP.tab[t], all = tb ? tb.rows : RP.rows[t];
    const conds = x.f.map((f, ci) => {
      if (f.op) return { f, flag: tb.nd.findIndex(nd => nd[0] === f.c && nd[1] === f.x) };
      const sel = picks[`${vw}:${ci}`] || [], idx = sel.length ? sel : f.v.map((_, k) => k);
      return { f, ok: new Set(idx.map(k => rk(f.v[k][0]))) };
    });
    const get = (r, c) => tb ? RP.Vk[r[tb.ci[c]]] : RP.key[t][c](r);
    const perdeal = x.rows == null;
    let rows = all.filter(r => conds.every(c => c.f.op ? (r[tb.fl] >> c.flag) & 1 : c.ok.has(get(r, c.f.c))));
    if (perdeal) rows = rows.filter(r => r[1].length);
    let unl = 0;
    if (tb) rows.forEach(r => { if (t === 'Pipedrive_Deals' ? r[1] < 0 : !r[1].length) unl++; });
    // deals: those carrying the selected values in the view's columns
    const keys = (i, c) => {
      const d = REC.dl[i], lk = x.lk;
      if (lk && lk[c]) return [pdk(i, lk[c])];
      if (t === 'Pipedrive_Deals') return [pdk(i, c)];
      if (t === 'GHL_Contacts') { const v = ghv(i, c); return v == null ? null : [RP.Vk[v]]; }
      const tk = (k, v) => v >= 0 ? [`§${k}:${v}§`] : [];
      // a name is carried to a Meta worksheet trimmed and in lower case (as the notebook compares); the revised recovery reads
      // every name field at both levels, so a deal carries all four of its name values to Ad_Sets / Ads (as build_validate.py)
      const nk = v => v == null ? [] : [String(REC.V[v]).trim().toLowerCase()];
      const names = () => nk(pdv(i, 'Keyword')).concat(nk(pdv(i, 'UTM_Content')), nk(ghv(i, 'utm_term')), nk(ghv(i, 'utm_content')));
      if (t === 'Campaigns') return c === 'campaign_id' ? tk('camp', d[5]).concat(d[6] !== d[5] ? tk('camp', d[6]) : []) : nk(pdv(i, 'UTM_Campaign'));
      if (t === 'Ad_Sets') return c === 'adset_id' ? tk('adset', d[9]) : c === 'campaign_id' ? tk('camp', d[8]) : names();
      return c === 'id' ? tk('ad', d[10]) : c === 'adset_id' ? tk('adset', d[9]) : c === 'campaign_id' ? tk('camp', d[8]) : names();
    };
    const carries = i => conds.every(c => {
      if (c.f.op) {
        if (x.lk) return true;
        const r = t === 'Pipedrive_Deals' ? pdr(i) : ghr(i);
        return !!r && ((r[tb.fl] >> c.flag) & 1) === 1;
      }
      const ks = keys(i, c.f.c);
      return ks != null && ks.some(k => c.ok.has(k));
    });
    const deals = [];
    for (let i = 0; i < REC.dl.length; i++) if (carries(i)) deals.push(i);
    return { rows, deals, unl, perdeal, tb: !!tb };
  }

  /* what separates the selected combination from the others in the same rows */
  const ATTR = [['Pipedrive_Deals', 'UTM_Source'], ['Pipedrive_Deals', 'UTM_Medium'], ['Pipedrive_Deals', 'PD_Source'], ['Pipedrive_Deals', 'PD_Sub_Source'], ['Pipedrive_Deals', 'UTM_Campaign'], ['Pipedrive_Deals', 'Keyword'], ['Pipedrive_Deals', 'UTM_Content'],
    ['GHL_Contacts', 'utm_campaign'], ['GHL_Contacts', 'campaign_id'], ['GHL_Contacts', 'adset_id'], ['GHL_Contacts', 'ad_id'], ['GHL_Contacts', 'utm_term'], ['GHL_Contacts', 'utm_content']];
  function separators(Ms, Os, x) {
    const used = new Set(x.f.map(f => x.t + '|' + f.c)), exact = [], part = [];
    for (const [t, c] of ATTR) {
      if (used.has(t + '|' + c)) continue;
      const g = t === 'Pipedrive_Deals' ? i => pdv(i, c) : i => ghv(i, c);
      if (t === 'GHL_Contacts' && Ms.some(i => ghr(i) === null)) continue;   // a GHL filter cannot reach a deal with no contact
      const m = new Map(), o = new Map(), disp = {};
      const tally = (mp, i) => { const v = g(i); if (v == null) return; const k = RP.Vk[v]; mp.set(k, (mp.get(k) || 0) + 1); disp[k] = disp[k] ?? v; };
      Ms.forEach(i => tally(m, i)); Os.forEach(i => tally(o, i));
      const vals = [...m.keys()].map(k => [VS(disp[k]), m.get(k), o.get(k) || 0, k]).sort((a, b) => b[1] - a[1]);
      const sepK = vals.filter(v => !v[2]), cover = sepK.reduce((a, v) => a + v[1], 0);
      const row = { t, c, L: LET(t, c), vals };
      if (vals.length <= 10 && sepK.length === vals.length) exact.push(row);
      else {
        const pick = vals.filter(v => v[1] > v[2]), cv = pick.reduce((a, v) => a + v[1], 0), lk = pick.reduce((a, v) => a + v[2], 0);
        if (cv && pick.length <= 8) part.push(Object.assign(row, { vals: pick, cv, lk, score: cv / Ms.length - lk / Math.max(1, Os.length) }));
      }
    }
    exact.sort((a, b) => a.vals.length - b.vals.length);
    part.sort((a, b) => b.score - a.score);
    return { exact: exact.slice(0, 3), part: exact.length ? [] : part.slice(0, 1) };
  }
  const DIMLAB = ['contact timing', 'Pipedrive ID evidence', 'GHL ID evidence', 'unique-name evidence', 'campaign-name status', 'campaign status', 'date check', 'depth found', 'ad set evidence', 'ad evidence'];
  const CTL = { d1: 'within 24 hours', d7: '1-7 days', d30: '7-30 days', o30: 'over 30 days', after: 'contact after deal', none: 'no contact' }, DEPL = { csa: 'ad', cs: 'ad set', c: 'campaign', '-': 'none' };
  const EVL = { id: 'an ID', name: 'a name only', none: 'nothing usable' };
  const dimsOf = k => [CTL[k.contact], k.src.includes('P') ? 'yes' : 'no', k.src.includes('G') ? 'yes' : 'no', k.src.includes('N') ? 'yes' : 'no', k.name, k.status, k.rej ? 'yes' : 'no', DEPL[k.depth], EVL[k.sk], EVL[k.ak]];
  const MANUAL = () => [
    `Compare GHL Created (${LET('GHL_Contacts', 'Created')}) with the deal's Deal_Created_At_EST (${LET('Pipedrive_Deals', 'Deal_Created_At_EST')}): ≤ 24 h before, older, or after`,
    `Look for a Meta ID in the deal's Referral URL (${LET('Pipedrive_Deals', 'Referral URL')})`,
    `Look for a Meta ID in the contact's campaign_id / adset_id / ad_id (${LET('GHL_Contacts', 'campaign_id')} / ${LET('GHL_Contacts', 'adset_id')} / ${LET('GHL_Contacts', 'ad_id')}) or landing_page (${LET('GHL_Contacts', 'landing_page')})`,
    `Search Campaigns name (${LET('Campaigns', 'name')}) for the deal's UTM_Campaign: one row means a unique name`,
    `Count the Campaigns rows whose name equals UTM_Campaign (none, one or several)`,
    'Write down the campaign each source points to: a conflict if they differ',
    `Compare Campaigns created_time (${LET('Campaigns', 'created_time')}) with the deal date`,
    `Look for the ad set / ad: an ad ID in Ads (${LET('Ads', 'id')}), or the Keyword / UTM_Content name in Ad_Sets / Ads`,
    `Does the deal's Keyword (ad set name) match a row in Ad_Sets, or does the contact carry an ad set ID (${LET('GHL_Contacts', 'adset_id')})? An ID, a name only, or nothing`,
    `Does the deal's UTM_Content (ad name) match a row in Ads, or does the contact carry an ad ID (${LET('GHL_Contacts', 'ad_id')})? An ID, a name only, or nothing`,
  ];
  const allPat = () => T.data.patterns;

  /* ---- panel */
  const PAGE = 8;
  const dstat = (d, j) => { const cd = D.codes; return { st: STS(M.STC[d.st[j]]), tier: cd.tier[d.ti[j]], dec: cd.decision[d.de[j]], re: M.RS[d.re[j]], org: (d.o >> j) & 1 }; };
  const fmtD = s => (s || '').slice(0, 16).replace('T', ' ');
  function invData(p, j, S) {
    const L = V().p[p.id].lv[LVK[j]], x = L.passes[S.vw], ev = evalView(x, S.picks, S.vw);
    if (j) ev.deals = ev.deals.filter(i => REC.dl[i][j === 1 ? 8 : 9] >= 0);   // deals searched at this level (they have a parent)
    const by = {};
    ev.deals.forEach(i => { const q = M.deals[i].p; (by[q] = by[q] || []).push(i); });
    const Ms = by[p.id] || [], Os = ev.deals.filter(i => M.deals[i].p !== p.id);
    return { L, x, ev, by, Ms, Os };
  }
  function invHtml(p, j, S) {
    const { L, x, ev, by, Ms, Os } = invData(p, j, S);
    const picked = x.f.map((f, ci) => (S.picks[`${S.vw}:${ci}`] || []).map(vi => `<span class="vchip" title="${esc(f.c)}">${esc(f.c)}: ${f.v[vi][0] === '' ? '<i>(Blanks)</i>' : tok(f.v[vi][0])} <button type="button" data-ia="unpick" data-ci="${ci}" data-vi="${vi}" aria-label="Remove">×</button></span>`).join('')).join('');
    const brk = Object.entries(by).filter(([q]) => q !== p.id).sort((a, b) => b[1].length - a[1].length);
    const combo = S.combo, list = (combo === 'sel' ? Ms : combo === 'oth' ? Os : combo === 'all' ? ev.deals : by[combo] || []).slice().sort((a, b) => pdr(a)[0] - pdr(b)[0]);
    const pages = Math.max(1, Math.ceil(list.length / PAGE)); S.page = Math.min(S.page, pages - 1);
    const chip = (id, label, cnt) => `<button type="button" class="chipbtn ${combo === id ? 'on' : ''}" data-ia="combo" data-c="${id}">${label} <b>${n(cnt)}</b></button>`;
    const rowsTxt = ev.perdeal ? 'per deal' : n(ev.rows.length);
    const tiles = `<div class="vtiles vtiles4">
        <div class="vt"><b>${rowsTxt}</b><span>${ev.perdeal ? 'the contacts of the deals below (their rows cannot be isolated by these values)' : `matching row${ev.rows.length === 1 ? '' : 's'} in ${esc(x.t)}`}${!ev.perdeal && ev.rows.length === x.rows ? '' : ev.perdeal ? '' : ` <small class="muted">(view: ${n(x.rows)})</small>`}</span></div>
        <div class="vt"><b>${n(Ms.length)}</b><span>deals of ${p.id}${ev.deals.length ? ` · ${AX.pct(Ms.length, ev.deals.length, 0)} of the deals found` : ''}</span></div>
        <div class="vt"><b>${n(Os.length)}</b><span>deals of other combinations</span></div>
        <div class="vt"><b>${ev.tb && !ev.perdeal ? n(ev.unl) : '–'}</b><span>${ev.tb && !ev.perdeal ? 'matching rows belonging to no paid-Meta deal' : 'rows belonging to no deal: not counted for this worksheet'}</span></div></div>`;
    const sp = Os.length ? separators(Ms, Os, x) : null;
    const need = new Set();
    const oth = brk.slice(0, 5).map(([q, ids]) => {
      const pk = allPat().find(a => a.id === q), dd = pk ? dimsOf(pk.k) : [], md = dimsOf(p.k);
      const diff = DIMLAB.map((l, k) => [l, k]).filter(([l, k]) => dd[k] !== md[k]);
      diff.forEach(([l, k]) => need.add(k));
      return `<li><b>${q}</b> · ${n(ids.length)} deals: ${diff.length ? diff.map(([l, k]) => `${esc(l)} <span class="muted">(${esc(String(dd[k]))} instead of ${esc(String(md[k]))})</span>`).join('; ') : 'same evidence; it differs only in its decisions (see the fields in the table)'}</li>`;
    }).join('') + (brk.length > 5 ? `<li class="muted">… and ${brk.length - 5} more combinations (${n(brk.slice(5).reduce((a, [, ids]) => a + ids.length, 0))} deals)</li>` : '');
    const man = [...need].sort().map(k => `<li><b>${esc(DIMLAB[k])}:</b> ${esc(MANUAL()[k])}</li>`).join('');
    const sepRow = (r, kind) => `<tr><td>${esc(bookT(TABBOOK[r.t]))}</td><td>${esc(r.t)}</td><td><b>${esc(r.c)}</b> <span class="gs-L">${r.L}</span></td>
        <td><ul class="vvl">${r.vals.map(v => `<li>${v[0] === '' ? '<i>(Blanks)</i>' : tok(v[0])} <span class="muted">${n(v[1])} of ${p.id} · ${n(v[2])} other${v[2] === 1 ? '' : 's'}</span></li>`).join('')}</ul></td>
        <td class="r">${kind === 'exact' ? '<b>exact</b>' : `keeps ${n(r.cv)} of ${n(Ms.length)} and ${n(r.lk)} of ${n(Os.length)} others`}</td></tr>`;
    const sep = !Os.length ? `<p class="small">Every deal these rows lead to belongs to ${p.id}: nothing more to separate${ev.tb && !ev.perdeal && ev.unl ? `; ${n(ev.unl)} rows belong to no paid-Meta deal` : ''}.</p>`
      : `<div class="small"><b>To separate ${p.id} from the ${n(Os.length)} other deals</b> (carry each deal to the worksheet by its e-mail or Deal_ID; the values below are present on ${p.id} deals):</div>
        ${sp.exact.length || sp.part.length ? `<div class="vscroll"><table class="vtbl sm"><thead><tr><th>Workbook</th><th>Worksheet</th><th>Existing column (letter)</th><th>Filter by values</th><th class="r">Result</th></tr></thead><tbody>${sp.exact.map(r => sepRow(r, 'exact')).join('')}${sp.part.map(r => sepRow(r, 'part')).join('')}</tbody></table></div>${sp.exact.length ? '' : '<div class="small vnote">No single column separates them exactly; the closest is above. Use the manual checks:</div>'}` : '<div class="small vnote">No column separates them: use the manual checks:</div>'}
        <ul class="vul small">${oth}</ul>${man ? `<div class="small"><b>Manual checks that tell them apart</b></div><ul class="vul small">${man}</ul>` : ''}`;
    const cur = S.rec != null && list.includes(S.rec) ? S.rec : null;
    const pg = list.slice(S.page * PAGE, S.page * PAGE + PAGE);
    const recRows = pg.map(i => recRow(i, j, cur)).join('');
    return `<div class="vinv" data-pl="${p.id}|${j}">
      <div class="vinv-h"><b>Your selection · view ${S.vw + 1}</b> ${picked} <span class="muted small">values in one column are OR, columns are AND, as in Filter by values; the view's other columns keep their values</span> <button type="button" class="btn sm" data-ia="clear">Clear selection</button></div>
      ${tiles}
      <div class="vinv-bk small"><span class="muted">Records:</span> ${chip('sel', p.id, Ms.length)} ${chip('oth', 'all others', Os.length)} ${brk.map(([q, ids]) => chip(q, q, ids.length)).join('')} ${chip('all', 'everything', ev.deals.length)}</div>
      ${sep}
      <div class="vinv-rec"><div class="vscroll"><table class="vtbl sm vrec"><thead><tr><th>Deal</th><th>Pipedrive</th><th>GHL contact</th><th>Meta · found</th><th>${LVL[j]}: status · tier · decision</th></tr></thead><tbody>${recRows || `<tr><td colspan="5" class="muted">No deals in this group.</td></tr>`}</tbody></table></div>
        <div class="vpager small"><button type="button" class="btn sm" data-ia="page" data-d="-1" ${S.page ? '' : 'disabled'}>‹ Previous</button> <span>${list.length ? `${S.page * PAGE + 1}–${Math.min(list.length, S.page * PAGE + PAGE)} of ${n(list.length)}` : '0'}</span> <button type="button" class="btn sm" data-ia="page" data-d="1" ${S.page < pages - 1 ? '' : 'disabled'}>Next ›</button>${list.length ? ' <span class="muted">· click a record to investigate it</span>' : ''}</div></div>
      ${cur != null ? card(p, j, S, list, cur) : ''}</div>`;
  }
  function recRow(i, j, cur) {
    const d = M.deals[i], pr = pdr(i), gr = ghr(i), r = REC.dl[i], f = dstat(d, j), id = dealId(d.a);
    const T_ = RP.tab.Pipedrive_Deals, cols = [['UTM_Campaign'], ['Keyword'], ['UTM_Content']][j], gcols = [['utm_campaign', 'campaign_id'], ['utm_term', 'adset_id'], ['utm_content', 'ad_id']][j];
    const found = j === 0 ? ['camp', r[8]] : j === 1 ? ['adset', r[9]] : ['ad', r[10]];
    const par = j === 0 ? '' : j === 1 ? `<div class="muted">under ${refHtml('camp', r[8])}</div>` : `<div class="muted">in ${refHtml('adset', r[9])}</div>`;
    const dt = ds => (ds == null || ds === 0) ? '<i>(Blanks)</i>' : tok(REC.V[ds]);
    return `<tr class="${cur === i ? 'on' : ''}" data-ia="rec" data-i="${i}" tabindex="0"><td><b>${esc(d.a)}</b>${d.w ? ' <span class="vwon">won</span>' : ''}<div class="small">${p0(d.p)}${id ? ` · <code class="vk">${esc(id)}</code>` : ''}</div></td>
      <td class="small">row ${n(pr[0])}<div class="muted">${esc(fmtD(pr[T_.cr]))}</div>${cols.map(c => `<div>${esc(c)}: ${dt(pr[T_.ci[c]])}</div>`).join('')}</td>
      <td class="small">${gr ? `row ${n(gr[0])}<div class="muted">${ago(r[3])}</div>${gcols.map(c => `<div>${esc(c)}: ${dt(gr[RP.tab.GHL_Contacts.ci[c]])}</div>`).join('')}` : `<span class="muted">${r[2] > 1 ? r[2] + ' contacts share the e-mail' : 'no contact'}</span>`}</td>
      <td class="small">${refHtml(found[0], found[1])}${par}</td>
      <td class="small"><span class="muted">${esc(f.st)}</span><br><span class="ptier t-${f.tier}">${f.tier}</span> <span class="pdec ${DEC_CLS(f.dec)}">${esc(decShort(f.dec))}</span><div class="muted">${esc(f.re)}</div></td></tr>`;
  }
  const ago = d => d == null ? 'after' : d * 1440 < 1 ? '< 1 min before' : d < 1 ? `${(d * 24).toFixed(1)} h before` : `${d} days before`;
  const p0 = q => `<span class="pid">${esc(q)}</span>`;
  function card(p, j, S, list, i) {
    const d = M.deals[i], r = REC.dl[i], pr = pdr(i), gr = ghr(i), pos = list.indexOf(i), id = dealId(d.a);
    const PT = RP.tab.Pipedrive_Deals, GT = RP.tab.GHL_Contacts, dv = x => (x == null || x === 0) ? '<i>(Blanks)</i>' : tok(REC.V[x]);
    const fv = (t, c, val) => `<tr><td>${c}</td><td class="gs-L">${LET(t, c.replace(/ \(.*/, ''))}</td><td>${val}</td></tr>`;
    const pdT = ['UTM_Source', 'UTM_Medium', 'UTM_Campaign', 'PD_Source', 'PD_Sub_Source', 'Keyword', 'UTM_Content'].map(c => fv('Pipedrive_Deals', c, `<code>${dv(pr[PT.ci[c]])}</code>`)).join('');
    const pfl = PT.nd.map((nd, b) => (pr[PT.fl] >> b) & 1 ? nd[1] : null).filter(Boolean);
    const ghT = gr ? ['utm_campaign', 'campaign_id', 'adset_id', 'ad_id', 'utm_term', 'utm_content'].map(c => fv('GHL_Contacts', c, `<code>${dv(gr[GT.ci[c]])}</code>`)).join('') : '';
    const gfl = gr ? GT.nd.map((nd, b) => (gr[GT.fl] >> b) & 1 ? nd[1] : null).filter(Boolean) : [];
    const dealT = tsOf(pr[PT.cr]);
    const cm = r[8] >= 0 ? RP.cm.get(r[8]) : null, as = r[9] >= 0 ? RP.as.get(r[9]) : null, ad = r[10] >= 0 ? RP.ad.get(r[10]) : null;
    const before = c => { const t = tsOf(c); return isNaN(t) || isNaN(dealT) ? '' : t <= dealT ? ' <span class="okc">≤ deal ✓</span>' : ' <span class="vnote">after the deal ✗</span>'; };
    const asAds = r[9] >= 0 && !as ? RP.rows.Ads.filter(a => a[3] === r[9]).map(a => a[4]).sort()[0] : null;
    const sevL = ['Pipedrive ad set ID', 'GHL ad set ID', 'Keyword name', 'GHL utm_term name (≤ 24 h)'], aevL = ['Pipedrive ad ID', 'GHL ad ID', 'UTM_Content name', 'GHL utm_content name (≤ 24 h)'];
    const bits = (m, labs) => labs.filter((l, k) => (m >> k) & 1).join(' + ') || 'none';
    const cands = [['Pipedrive ID', r[5]], ['GHL ID', r[6]], ['Unique name', r[7]]].filter(c => c[1] >= 0).map(c => `${c[0]} → ${refHtml('camp', c[1])}`).join(' · ') || '<span class="muted">none</span>';
    const dec3 = [0, 1, 2].map(k => { const f = dstat(d, k); return `<tr class="${k === j ? 'on' : ''}"><td>${LVL[k]}</td><td>${esc(f.st)}</td><td><span class="ptier t-${f.tier}">${f.tier}</span></td><td><span class="pdec ${DEC_CLS(f.dec)}">${esc(f.dec)}</span></td><td class="small">${esc(f.re)}</td></tr>`; }).join('');
    return `<div class="vcard"><div class="vcard-h"><b>${esc(d.a)}</b> ${p0(d.p)}${d.w ? ' <span class="vwon">won</span>' : ''}${d.q ? ' <span class="muted small">qualified</span>' : ''}
        <span class="vcard-n">Record ${pos + 1} of ${n(list.length)} <button type="button" class="btn sm" data-ia="prev" ${pos > 0 ? '' : 'disabled'}>‹ Previous</button> <button type="button" class="btn sm" data-ia="next" ${pos < list.length - 1 ? '' : 'disabled'}>Next ›</button> <button type="button" class="btn sm" data-ia="close">Close</button></span></div>
      <div class="vcard-g">
        <div><h6>1 · Pipedrive_Deals <span class="muted">${esc(bookT('pd'))}</span></h6><div class="small">Filter by values <b>Deal_ID</b> <span class="gs-L">${LET('Pipedrive_Deals', 'Deal_ID')}</span> ${id ? `= <code class="vk">${esc(id)}</code>` : '(load the private key to see it)'}, or <b>Deal_Created_At_EST</b> <span class="gs-L">${LET('Pipedrive_Deals', 'Deal_Created_At_EST')}</span> = <code>${esc(pr[PT.cr])}</code>. Snapshot row <b>${n(pr[0])}</b>.</div>
          <table class="vtbl sm"><tbody>${pdT}</tbody></table>${pfl.length ? `<div class="small">Referral URL (${LET('Pipedrive_Deals', 'Referral URL')}) contains <code>${pfl.map(esc).join('</code> <code>')}</code></div>` : `<div class="small muted">Referral URL carries no utm_id= or fbc_id=</div>`}
          <div class="small muted">The e-mail in pd_primary_email (${LET('Pipedrive_Deals', 'pd_primary_email')}) leads to GHL.</div></div>
        <div><h6>2 · GHL_Contacts <span class="muted">${esc(bookT('ghl'))}</span></h6>${gr ? `<div class="small">Filter by values <b>Email</b> <span class="gs-L">${LET('GHL_Contacts', 'Email')}</span> = the deal's pd_primary_email; <b>Created</b> <span class="gs-L">${LET('GHL_Contacts', 'Created')}</span> = <code>${esc(gr[GT.cr])}</code> (${ago(r[3])} the deal). Snapshot row <b>${n(gr[0])}</b>.</div>
          <table class="vtbl sm"><tbody>${ghT}</tbody></table>${gfl.length ? `<div class="small">landing_page (${LET('GHL_Contacts', 'landing_page')}) contains <code>${gfl.map(esc).join('</code> <code>')}</code></div>` : '<div class="small muted">landing_page carries no ID parameter</div>'}` : `<div class="small muted">${r[2] > 1 ? `${r[2]} contacts share the deal's e-mail, so none is used.` : 'No GHL contact has this e-mail.'} Filter Email (${LET('GHL_Contacts', 'Email')}) = the deal's pd_primary_email to confirm.</div>`}</div>
        <div><h6>3 · Meta objects <span class="muted">${esc(bookT('meta'))}</span></h6>
          <div class="small"><b>Campaigns</b> campaign_id (${LET('Campaigns', 'campaign_id')}) ${cm ? `${refHtml('camp', cm[0])}<br>name (${LET('Campaigns', 'name')}) <code>${dv(cm[1])}</code><br>created_time (${LET('Campaigns', 'created_time')}) <code>${esc(cm[2])}</code>${before(cm[2])}` : '<span class="muted">none found</span>'}<div class="muted">Candidates: ${cands}</div></div>
          <div class="small"><b>Ad_Sets</b> adset_id (${LET('Ad_Sets', 'adset_id')}) ${as ? `${refHtml('adset', as[0])}<br>name <code>${dv(as[1])}</code> · campaign_id (${LET('Ad_Sets', 'campaign_id')}) ${refHtml('camp', as[2])}<br>created_time (${LET('Ad_Sets', 'created_time')}) <code>${esc(as[3])}</code>${before(as[3])}` : r[9] >= 0 ? `${refHtml('adset', r[9])}<br><span class="vnote">not on Ad_Sets: known only through Ads${asAds ? `, dated by its earliest ad ${esc(asAds)}${before(asAds)}` : ''}</span>` : '<span class="muted">none found</span>'}</div>
          <div class="small"><b>Ads</b> id (${LET('Ads', 'id')}) ${ad ? `${refHtml('ad', ad[0])}<br>name <code>${dv(ad[1])}</code> · adset_id (${LET('Ads', 'adset_id')}) ${refHtml('adset', ad[3])} · campaign_id (${LET('Ads', 'campaign_id')}) ${refHtml('camp', ad[2])}<br>created_time (${LET('Ads', 'created_time')}) <code>${esc(ad[4])}</code>${before(ad[4])}` : '<span class="muted">none found</span>'}</div>
          <div class="small muted">Ad set evidence: ${esc(bits(r[11], sevL))}<br>Ad evidence: ${esc(bits(r[12], aevL))}</div></div></div>
      <table class="vtbl sm vcard-d"><thead><tr><th>Field</th><th>Status</th><th>Confidence</th><th>Decision</th><th>Reason</th></tr></thead><tbody>${dec3}</tbody></table></div>`;
  }
  /* DOM: render the panel of the active view of a level, hide the others */
  function renderInv(el, pid, j) {
    const key = `${pid}|${j}`, S = selOf(pid, j), p = M.byId[pid];
    el.querySelectorAll(`.vinv-r[data-pl="${key}"]`).forEach(tr => { tr.hidden = true; tr.firstElementChild.innerHTML = ''; });
    el.querySelectorAll(`.vval[data-pv^="${key}|"]`).forEach(b => { const [, , vw, ci, vi] = b.dataset.pv.split('|'); b.setAttribute('aria-pressed', isPicked(S, +vw, +ci, +vi)); });
    if (S.vw == null || !hasPick(S, S.vw)) return;
    const tr = el.querySelector(`.vinv-r[data-pl="${key}"][data-vw="${S.vw}"]`); if (!tr) return;
    tr.hidden = false;
    const td = tr.firstElementChild;
    if (!REC) { td.innerHTML = '<div class="vinv small muted">Loading the records behind these values…</div>'; loadRec().then(() => renderInv(el, pid, j)).catch(e => { td.innerHTML = `<div class="vinv small vnote">${esc(e.message)}</div>`; }); return; }
    td.innerHTML = invHtml(p, j, S);
  }
  const restoreInv = (el, pid) => { for (let j = 0; j < 3; j++) { const S = SEL[`${pid}|${j}`]; if (S && S.vw != null && hasPick(S, S.vw)) renderInv(el, pid, j); } };
  function invClick(el, e) {
    const b = e.target.closest('.vval');
    if (b) {
      const [pid, j, vw, ci, vi] = b.dataset.pv.split('|'), S = selOf(pid, +j), k = `${vw}:${ci}`, a = S.picks[k] || (S.picks[k] = []);
      const at = a.indexOf(+vi); if (at >= 0) a.splice(at, 1); else a.push(+vi);
      S.vw = +vw; S.page = 0; S.rec = null; S.combo = 'sel';
      renderInv(el, pid, +j); return true;
    }
    const a = e.target.closest('[data-ia]'); if (!a) return false;
    const box = a.closest('.vinv'); if (!box) return false;
    const [pid, j] = box.dataset.pl.split('|'), S = selOf(pid, +j), act = a.dataset.ia;
    const listNow = () => { const { Ms, Os, ev, by } = invData(M.byId[pid], +j, S); return (S.combo === 'sel' ? Ms : S.combo === 'oth' ? Os : S.combo === 'all' ? ev.deals : by[S.combo] || []).slice().sort((x, y) => pdr(x)[0] - pdr(y)[0]); };
    if (act === 'unpick') { const k = `${S.vw}:${a.dataset.ci}`, ar = S.picks[k] || []; S.picks[k] = ar.filter(v => v !== +a.dataset.vi); S.page = 0; S.rec = null; }
    else if (act === 'clear') { Object.keys(S.picks).filter(k => k.startsWith(S.vw + ':')).forEach(k => { S.picks[k] = []; }); S.rec = null; }
    else if (act === 'combo') { S.combo = a.dataset.c; S.page = 0; S.rec = null; }
    else if (act === 'page') S.page = Math.max(0, S.page + +a.dataset.d);
    else if (act === 'rec') S.rec = +a.dataset.i;
    else if (act === 'close') S.rec = null;
    else if (act === 'prev' || act === 'next') { const l = listNow(), at = l.indexOf(S.rec) + (act === 'next' ? 1 : -1); if (at >= 0 && at < l.length) { S.rec = l[at]; S.page = Math.floor(at / PAGE); } }
    renderInv(el, pid, +j);
    return true;
  }
  function filters(p, lvs) {
    const R = V().p[p.id]; if (!R) return '';
    const one = j => {
      const L = R.lv[LVK[j]];
      if (!L.passes.length && !L.man.length) return `${lvTitle(j, lvs)}<p class="small muted">Nothing to filter: no deal of ${p.id} has a single ${j === 1 ? 'campaign' : 'ad set'} to search under, so the ${LVL[j].toLowerCase()} is not searched.</p>`;
      const req = L.passes.filter(x => x.k === 'req'), alt = L.passes.filter(x => x.k === 'alt');
      const body = L.passes.map((x, i) => passRows(p, x, i, j)).join('');
      const iso = j === 0 ? `<p class="small">${L.others.length || L.outside ? `<b>Closest population.</b> View 1${alt.some(x => x.g === 'pop') ? ' (both paths together)' : ''} leaves ${n(L.pop + L.outside)} rows: the ${n(p.n)} deals of ${p.id}, ${L.others.length ? `${n(L.others.reduce((a, o) => a + o[1], 0))} from other combinations (${L.others.map(([id, c, diff]) => `<b>${id}</b> ${n(c)}${diff.length ? ` – differs in ${diff.map(esc).join(', ')}` : ''}`).join('; ')})` : 'no other combination'}${L.outside ? ` and ${n(L.outside)} rows outside the 4,428 paid-Meta deals` : ''}. Separate them with the checks below.` : `<b>View 1 isolates ${p.id} exactly.</b>`}</p>` : '';
      return `${lvTitle(j, lvs)}${j > 0 ? `<p class="small muted">Searched for ${n(L.rel)} of ${n(p.n)} deals (those with a single ${j === 1 ? 'campaign' : 'ad set'}). ${j === 1 ? 'Start with Ads: an ad ID gives the ad set (G) and campaign (F) in one row; Ad_Sets then confirms name and date for the ad sets it lists.' : 'Ads holds every ad: its row gives ad set (G), campaign (F) and created_time (H).'}</p>` : ''}
        ${req.length + alt.length ? '' : '<p class="small vlim">No filter keeps every deal at this level: the views below are subsets or checks.</p>'}
        <div class="vscroll"><table class="vtbl vft"><thead><tr><th>Workbook</th><th>Worksheet</th><th>Existing column (letter)</th><th>Filter by values · frequency in the filtered rows</th><th class="r">Expected count</th></tr></thead><tbody>${body}</tbody></table></div>
        ${iso}${L.man.length ? `<div class="small"><b>Manual comparisons (per deal)</b><ul class="vul">${L.man.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}`;
    };
    return `<div class="vsec"><h4>2 · Filter by values in your original worksheets${lvs.length === 1 ? ` · ${LVL[lvs[0]]}` : ''}</h4>
      <details class="vhow small"><summary>How to apply a view (no changes to the sheets)</summary><ol class="vul">
        <li>Open the worksheet (${hasKey() ? 'the names are links' : 'load your private key to turn the names into links'}) and choose <i>Data → Filter views → Create new filter view</i>: a temporary view only you see; the data and other people's view stay unchanged.</li>
        <li>For each column listed in the view: open its filter icon → <i>Filter by values</i> → <i>Clear</i> → tick exactly the values listed (search for each; <i>(Blanks)</i> is the last item). Values are matched without regard to upper / lower case.</li>
        <li>Check the row count at the bottom left against <b>Expected count</b>; then inspect the rows (↳) and note what to carry to the next worksheet.</li>
        <li>Views marked <span class="vkt or">Alternative path</span> are separate filter views (a filter view cannot OR two columns): run each, and together they cover the deals. <span class="vkt opt">Optional subset</span> narrows to some deals; <span class="vkt man">Manual check</span> confirms something is absent or compares per deal. A <span class="vkt man">condition</span> (Text contains) is used only where an ID exists solely inside a URL.</li>
        <li>Close the view (×) when done; come back here and record your decision in section 5.</li></ol></details>
      ${lvs.length > 1 ? lvs.map(j => `<details class="vlvd" ${j === 0 ? 'open' : ''}><summary>${LVL[j]} · ${V().p[p.id].lv[LVK[j]].passes.length} views</summary>${one(j)}</details>`).join('') : one(lvs[0])}
      <p class="small muted">Rows = what the view leaves in the worksheet; deals = how many of ${p.id}'s deals a value or view stands for. IDs show as aliases until your private key is loaded.</p></div>`;
  }

  /* ================================================================ 3 · representative deals */
  function examples(p, lvs) {
    const R = V().p[p.id]; if (!R) return '';
    const L = V().letters, A = new Map(M.deals.map(d => [d.a, d])), cd = D.codes;
    const find = x => { const id = dealId(x.a); return `Pipedrive_Deals ${id ? `Deal_ID (${L.Pipedrive_Deals.Deal_ID}) = <code class="vk">${esc(id)}</code>` : `Deal_Created_At_EST (${L.Pipedrive_Deals.Deal_Created_At_EST}) = <code>${esc(x.pc)}</code>`}${x.gc ? `<br>GHL_Contacts Created (${L.GHL_Contacts.Created}) = <code>${esc(x.gc)}</code>` : ''}`; };
    const nb = (x, j) => { const d = A.get(x.a); if (!d) return ''; const dec = cd.decision[d.de[j]]; return `<span class="muted">${esc(STS(M.STC[d.st[j]]))} · </span><span class="ptier t-${cd.tier[d.ti[j]]}">${cd.tier[d.ti[j]]}</span> <span class="pdec ${DEC_CLS(dec)}">${esc(decShort(dec))}</span>${(d.o >> j) & 1 ? ` ${coTag(1)}` : ''}${dec === 'Hold' || dec === 'Unresolved' ? `<div class="small muted">${esc(M.RS[d.re[j]])}</div>` : ''}`; };
    const lp = (x, ks) => ks.filter(k => x.lp[k]).map(k => `${k}=${tok(x.lp[k])}`).join(' · ');
    const flags = (f, labs) => f && f.length ? labs.filter((l, i) => f[i]).join(' + ') || 'none' : '—';
    const cols = {
      0: x => [`${tok(x.cn || '–')}${x.gcn ? `<div class="muted">GHL utm_campaign: ${tok(x.gcn)}</div>` : ''}${x.gid[0] ? `<div class="muted">GHL campaign_id: ${tok(x.gid[0])}</div>` : ''}${lp(x, ['utm_id']) ? `<div class="muted">landing ${lp(x, ['utm_id'])}</div>` : ''}`,
        `${[['PD', x.pc_c], ['GHL', x.gc_c], ['Name', x.n_c]].filter(c => c[1] >= 0).map(c => `${c[0]} → ${refHtml('camp', c[1])}`).join('<br>') || '<span class="muted">none</span>'}${x.nn > 1 ? `<div class="muted">name fits ${x.nn} campaigns</div>` : ''}`,
        `${refHtml('camp', x.c)}${x.t[0] ? `<div class="muted">created ${esc(x.t[0])}</div>` : ''}`],
      1: x => [`${x.kw ? `Keyword: ${tok(x.kw)}` : '<span class="muted">Keyword blank</span>'}${x.ct ? `<div class="muted">UTM_Content: ${tok(x.ct)}</div>` : ''}${x.gtm ? `<div class="muted">GHL utm_term: ${tok(x.gtm)}</div>` : ''}${x.gct ? `<div class="muted">GHL utm_content: ${tok(x.gct)}</div>` : ''}${x.gid[1] ? `<div class="muted">GHL adset_id: ${tok(x.gid[1])}</div>` : ''}${lp(x, ['adset_id', 'fbc_id']) ? `<div class="muted">landing ${lp(x, ['adset_id', 'fbc_id'])}</div>` : ''}`,
        flags(x.sev, ['PD ID', 'GHL ID', 'Keyword name', 'utm_term name', 'UTM_Content name', 'utm_content name', 'landing utm_term', 'landing utm_content']),
        `${refHtml('adset', x.s)}${x.s >= 0 ? `<div class="muted">${x.inS ? `on Ad_Sets · created ${esc(x.t[1])}` : 'only in Ads (dated by its ads)'}</div><div class="muted">under ${refHtml('camp', x.c)}</div>` : ''}`],
      2: x => [`${x.ct ? `UTM_Content: ${tok(x.ct)}` : '<span class="muted">UTM_Content blank</span>'}${x.gct ? `<div class="muted">GHL utm_content: ${tok(x.gct)}</div>` : ''}${x.gtm ? `<div class="muted">GHL utm_term: ${tok(x.gtm)}</div>` : ''}${x.gid[2] ? `<div class="muted">GHL ad_id: ${tok(x.gid[2])}</div>` : ''}${lp(x, ['h_ad_id', 'ad_id']) ? `<div class="muted">landing ${lp(x, ['h_ad_id', 'ad_id'])}</div>` : ''}`,
        flags(x.aev, ['PD ID', 'GHL ID', 'Keyword name', 'utm_term name', 'UTM_Content name', 'utm_content name', 'landing utm_term', 'landing utm_content']),
        `${refHtml('ad', x.ad)}${x.ad >= 0 ? `<div class="muted">created ${esc(x.t[2])}</div><div class="muted">in ${refHtml('adset', x.s)}</div>` : ''}`],
    };
    const HEAD = { 0: ['Campaign name · GHL', 'Campaign per source', 'Campaign found'], 1: ['Ad set evidence (raw)', 'Evidence used', 'Ad set found · parent'], 2: ['Ad evidence (raw)', 'Evidence used', 'Ad found · parent'] };
    const one = j => {
      const ex = R.ex.filter(x => j === 0 ? !x.add : true);
      const rows = ex.map(x => { const c = cols[j](x); return `<tr><td><b>${esc(x.a)}</b>${x.won ? ' <span class="vwon">won</span>' : ''}${x.add ? ` <span class="vadd" title="Added to show a different ${x.add} decision">+${esc(x.add)}</span>` : ''}<div class="small">${find(x)}</div></td>
        <td class="small">${esc(x.pc)}<div class="muted">${esc(x.us || '–')} / ${esc(x.um || '–')}</div>${x.gc ? `<div class="muted">contact ${x.days != null ? `${x.days} days before` : 'after the deal'}</div>` : `<div class="muted">${x.gn > 1 ? x.gn + ' contacts share the e-mail' : 'no contact'}</div>`}</td>
        <td class="small">${c[0]}</td><td class="small">${c[1]}</td><td class="small">${c[2]}</td><td class="small">${nb(x, j)}</td></tr>`; }).join('');
      return `${lvTitle(j, lvs)}<div class="vscroll"><table class="vtbl ex"><thead><tr><th>Deal · locate it</th><th>Created · source / medium · contact</th><th>${HEAD[j][0]}</th><th>${HEAD[j][1]}</th><th>${HEAD[j][2]}</th><th>${BAS[BASIS]}: status · tier · decision</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    };
    const all = () => `<div class="vscroll"><table class="vtbl ex"><thead><tr><th>Deal · locate it</th><th>Created</th><th>Campaign</th><th>Ad set</th><th>Ad</th></tr></thead><tbody>${R.ex.map(x => `<tr><td><b>${esc(x.a)}</b>${x.won ? ' <span class="vwon">won</span>' : ''}<div class="small">${find(x)}</div></td><td class="small">${esc(x.pc)}</td>${[0, 1, 2].map(j => `<td class="small">${cols[j](x)[2]}<div>${nb(x, j)}</div></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    return `<div class="vsec"><h4>3 · Representative deals <span class="muted small">${R.ex.length} of ${n(p.n)}</span></h4>
      <p class="small muted">${hasKey() ? 'Real Deal_IDs and Meta IDs shown from your private key.' : 'Locate a deal by the filter value shown (Filter by values → search). Real Deal_IDs and Meta IDs appear when you load your private key.'} Deals marked +ad set / +ad were added because their decision at that level differs from the others.</p>
      ${lvs.length > 1 ? all() : one(lvs[0])}</div>`;
  }

  /* ================================================================ 4 · decision reasoning */
  const WHY = {
    'High - direct Pipedrive ID': ['The deal itself carries a recognised Meta ID (in a URL parameter or a field). Nothing has to be inferred.', 'that the ID in the Pipedrive row exists in the Meta sheet and was created before the deal', 'a second, different ID on the same deal, or an ID created after the deal'],
    'High - GHL, name and timing': ['Two independent sources agree: the contact\'s landing-page ID and the deal\'s campaign name point to one campaign, and the contact was created within a day of the deal.', 'that the e-mail matches exactly one contact, that it was created ≤ 24 h before the deal, and that the utm_id campaign carries the deal\'s UTM_Campaign name', 'a contact older than a day (→ Medium) or a name pointing to another campaign (→ conflict)'],
    'Medium - Contact origin (GHL ID + name)': ['The contact existed before the deal (older than the one-day window) and its campaign ID and the deal\'s own campaign name agree. The click that produced this deal is not proven, so this is contact-origin attribution: the ad that brought the person in. It stays Medium and is labelled Contact Origin (an alternative basis, never High).', 'that the e-mail matches exactly one contact, the gap between contact and deal, that the contact\'s utm_id campaign carries the deal\'s UTM_Campaign name, and whether Pipedrive shows another source for the deal', 'evidence closer to the deal (→ High), a later touch from another campaign (→ hold), or a decision that contact origin is not the attribution wanted for the deal'],
    'Medium - GHL and name agreement': ['ID and name agree, but the contact was created more than a day before the deal: the person may have returned through another channel.', 'the time gap, and whether Pipedrive shows another source for the deal', 'evidence closer to the deal (→ High), or a later touch from another campaign (→ hold)'],
    'Medium - GHL ID within 1 day': ['Only the contact\'s landing-page ID identifies the campaign; the deal\'s campaign name is missing or unmapped. A recent contact makes the ID credible.', 'the utm_id on the landing page, that it is a real campaign, and the ≤ 24 h timing', 'a matching campaign name (→ High), or a contact older than a day (→ Review)'],
    'Review - GHL only': ['The contact\'s ID is the only evidence and the contact is older than a day (or came after the deal), so it may describe an earlier, different visit.', 'the gap between the contact and the deal, and whether the deal\'s own fields hint at the same campaign', 'a matching name or a fresh contact (→ Medium / High)'],
    'Review - exact name only': ['Only the deal\'s UTM_Campaign text points to a campaign. Names are editable and some were reused over time, so a name alone is not accepted as proof of the campaign ID.', 'that the name matches exactly one campaign (current or historical), that the campaign existed and was running on the deal date, and that no copy or later campaign used the same name', 'an ID from GHL or Pipedrive confirming the same campaign, or a documented rule that this name was never reused (could justify Medium)'],
    'Review - ID conflict': ['The sources point to different campaigns (or one source holds several IDs), so no single campaign can be chosen.', 'the campaign each source points to; whether one is a copy or duplicate of the other; which source is more recent', 'proof that the conflicting IDs are the same campaign family, or that one source is stale'],
    'Review - rejected temporal evidence': ['A candidate was created after the deal, which is impossible for the ad that produced it; the remaining evidence is weaker.', 'created_time against the deal date, including the time zone', 'a time-zone or data-entry error that explains the impossible date'],
    'Medium - GHL name within 24 h': ['Revised recovery: the contact was created within 24 h before the deal and its utm_campaign (or the landing page\'s utm_campaign=) names exactly one campaign, created on or before the deal; the deal\'s own UTM_Campaign agrees (or is blank, unmapped or a reused name that includes it). A name, not an ID, so Medium and never High. Measured on deals that also carry an ID, these names agree 1,141 : 15.', 'that the e-mail matches exactly one contact created ≤ 24 h before the deal, that its utm_campaign is this campaign\'s name, and that the campaign existed on the deal date', 'an ID confirming it (→ High with the name), or another source naming another campaign (→ conflict)'],
    'Unresolved': ['No usable candidate: the campaign name maps to nothing and there is no ID.', 'that UTM_Campaign is a variant (typo, abbreviation) of a real campaign name and that the contact holds no ID', 'a reviewed name-alias table (the fuzzy review queue) or a recovered ID, which would make it a name or ID candidate'],
  };
  /* child levels: classification → [what it means, tier rule, verify, what could change it] */
  const WHYC = {
    'Direct Pipedrive ID': ['The deal\'s own fields or Referral URL carry the {x} ID (or the ID of its child).', 'It takes the campaign\'s tier (High or Medium).', 'that the ID is on {sheet} under the same {parent}, and created on or before the deal', 'an ID that belongs to a different {parent} (→ hierarchy hold)'],
    'GHL ID evidence': ['The matched contact carries the {x} ID: in a column, in the landing page (fbc_id= / adset_id= / h_ad_id=), or through its ad.', 'Medium only when the contact was created ≤ 24 h before the deal and the {parent} is High / Medium; otherwise Review — an old contact may describe an earlier visit.', 'the contact\'s timing, that the ID is on {sheet} under the same {parent}, and its created_time', 'a contact within 24 h (→ Medium), or an ID under another {parent} (→ hold)'],
    'Name-based recovery': ['No ID: only a name ({names}) matches exactly one {x} within the {parent}.', 'Notebook basis: always Review. Revised recovery: Medium when the {parent} is High / Medium, every capture agrees and a GHL contact created ≤ 24 h before the deal (or the contact origin) names it; Pipedrive-only names stay Review (they disagree with an ID about 1 time in 5); never High.', 'that the name leaves one row in {sheet} within the {parent}, and that it was live on the deal date', 'an ID on the contact or deal confirming the same {x} (→ Medium / High)'],
    'Conflicting evidence - review': ['The ID evidence and the name evidence point to different {x}s, so none can be chosen.', 'Review: conflicts are never proposed.', 'which {x} each source points to, and which is more recent', 'proof that one source is stale'],
    'Ambiguous - review': ['The name fits several {x}s of the {parent}.', 'Review: an ambiguous name cannot choose one.', 'how many rows the name leaves in {sheet} within the {parent}', 'an ID that picks one of them'],
    Unresolved: ['The {parent} is known, but there is no ID and no matching name for the {x}.', 'Unresolved: nothing to propose.', 'that {names} are blank or not a {x} name of the {parent}', 'a recovered ID or name'],
    'Campaign unresolved': ['Not searched: the deal has no single campaign, and an ad set is only searched under one.', 'Unresolved.', 'the campaign level first', 'a campaign candidate'],
    'Parent unresolved': ['Not searched: the deal has no single ad set, and an ad is only searched under one.', 'Unresolved.', 'the ad set level first', 'an ad set candidate'],
  };
  const fillC = (s, j) => s.replace(/\{x\}/g, j === 1 ? 'ad set' : 'ad').replace(/\{parent\}/g, j === 1 ? 'campaign' : 'ad set').replace(/\{sheet\}/g, j === 1 ? 'Ads / Ad_Sets' : 'Ads').replace(/\{names\}/g, BASIS === 'rv' ? 'Keyword / UTM_Content / utm_term / utm_content' : j === 1 ? 'Keyword / utm_term' : 'UTM_Content / utm_content');
  function reasoning(p, lvs) {
    const one = j => {
      const G = p.grp[j], c0 = p.grp[0][0];
      if (j === 0) {
        const w = WHY[p.cf] || WHY.Unresolved, g = G[0];
        const dec = g.bAct === 'propose' ? `It passes the proposal rules (High or Medium, valid dates, consistent hierarchy), so the campaign is proposed. Ad set and ad are judged separately (see their tabs).`
          : g.bAct === 'hold' ? `${g.tier} confidence is below the proposal threshold (High or Medium), or a guardrail failed, so the campaign is held for review.` : 'There is nothing to propose or hold: no candidate.';
        return `${lvTitle(j, lvs)}<dl class="vdl"><dt>Classification · ${esc(p.cf)}${p.cf === (V().co && V().co.label) ? ` ${coTag(1)}` : ''}</dt><dd>${esc(w[0])}${p.k.contact !== 'none' && !/contact|GHL/.test(w[0]) ? ` Contact: ${esc(CONTACT[p.k.contact])}.` : ''}</dd>
          <dt>Decision · ${esc(g.dec)}</dt><dd>${dec} <span class="small muted">${Object.entries(g.re).map(([r, c]) => `${esc(r)} (${n(c)})`).join(' · ')}</span></dd>
          <dt>Verify before agreeing</dt><dd>${esc(w[1])}.</dd><dt>What could change it</dt><dd>${esc(w[2])}.</dd></dl>`;
      }
      return `${lvTitle(j, lvs)}<dl class="vdl">${G.map(g => {
        const w = WHYC[g.st] || WHYC.Unresolved;
        const origin = g.org ? `<div class="small vwhy co"><b>Contact Origin${g.org < g.n ? ` (${n(g.org)} of ${n(g.n)} deals)` : ''}:</b> the ${j === 1 ? 'ad set' : 'ad'} ID comes from the same contact record as the accepted campaign (the contact existed before the deal, with no ID conflict), so it follows the campaign at Medium instead of being held for the contact\'s age. Its parent must still be proposed, dated and consistent, and an existing value is never overwritten.</div>` : '';
        const contrast = /^Proposed/.test(c0.dec) && !/^Proposed/.test(g.dec) && g.bAct !== 'unres'
          ? `<div class="small vwhy"><b>Why the campaign is proposed but this ${LVL[j].toLowerCase()} is not:</b> confidence is set per field. ${g.st === 'Name-based recovery' ? (BASIS === 'rv' ? 'This level rests on a name without GHL timing proof (Pipedrive only, or a contact older than 24 h that is not the contact origin), which stays Review.' : 'The campaign rests on an ID or agreeing sources; this level rests on a name only, which is Review.') : g.st === 'GHL ID evidence' && g.tier === 'Review' ? 'The contact was created more than 24 h before the deal: enough for the campaign (with the name agreeing), not for a child ID on its own.' : g.tier === 'Medium' || g.tier === 'High' ? `The tier is ${g.tier}, but a guardrail failed: ${Object.keys(g.re).map(esc).join(', ')}.` : 'The evidence at this level is weaker than the campaign\'s.'}</div>` : '';
        return `<dt>${esc(STS(g.st))} <span class="muted">· ${n(g.n)} deals</span></dt><dd>${esc(fillC(w[0], j))} <b>${esc(fillC(w[1], j))}</b>
          <div class="small">Decision <span class="pdec ${DEC_CLS(g.dec)}">${esc(g.dec)}</span> · ${Object.entries(g.re).map(([r, c]) => `${esc(r)} (${n(c)})`).join(' · ')}</div>${origin}${g.org ? '' : contrast}
          <div class="small"><b>Verify:</b> ${esc(fillC(w[2], j))}. <b>Could change it:</b> ${esc(fillC(w[3], j))}.</div></dd>`;
      }).join('')}</dl>`;
    };
    return `<div class="vsec"><h4>4 · Decision reasoning${lvs.length === 1 ? ` · ${LVL[lvs[0]]}` : ''}</h4>${lvs.map(one).join('')}</div>`;
  }

  /* ================================================================ 5 · your decision, per level and subgroup */
  function control(p, lvs) {
    const opts = (list, v) => list.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const pols = polsOfP(p), m = metrics(pols, p.deals), b = metrics({}, p.deals), o = ALT() ? nbOf(p.deals) : null, lim = [];
    const rows = lvs.map(j => p.grp[j].map(g => {
      g.p = p.id;
      const x = polOf(g), key = keyOf(p.id, j, g.k);
      const acts = g.bAct === 'unres' ? [['unres', ACTS.unres]] : [['propose', ACTS.propose], ['hold', ACTS.hold], ['reject', ACTS.reject]];
      const dis = g.bAct === 'unres' ? 'disabled' : '';
      if (changed(g) && x.act === 'propose' && !HM(x.conf)) lim.push(`${LVL[j]} · ${STS(g.st)}: only High or Medium can be proposed; at ${esc(x.conf)} nothing is proposed.`);
      if (changed(g) && x.act === 'propose' && HM(x.conf) && g.bAct !== 'propose') {
        const can = g.prom;
        if (can < g.n) lim.push(`${LVL[j]} · ${STS(g.st)}: ${n(g.n - can)} of ${n(g.n)} deals cannot be proposed (${/conflict|Ambiguous/i.test(g.st) ? 'no single candidate' : 'a date, hierarchy or existing-value guardrail'}); guardrails are never overridden.`);
        if (j > 0) lim.push(`${LVL[j]} · ${STS(g.st)}: proposed only where the ${j === 1 ? 'campaign' : 'ad set'} is proposed too${j === 1 ? '; an ad set that is not on Ad_Sets also needs its ad at High / Medium (the notebook dates it by that ad)' : ''}.`);
      }
      if (changed(g) && j < 2 && (x.act === 'hold' || x.act === 'reject') && g.prop) lim.push(`${LVL[j]} · ${STS(g.st)}: holding it withdraws the proposed ${j === 0 ? 'ad sets and ads' : 'ads'} under it (a child needs a proposed parent).`);
      return `<tr class="${changed(g) ? 'mine' : ''}" data-key="${esc(key)}"><td>${lvs.length > 1 ? `<b>${LVL[j]}</b> · ` : ''}${esc(STS(g.st))} <span class="muted small">${n(g.n)}</span></td>
        <td><span class="ptier t-${g.tier}">${g.tier}</span> <span class="pdec ${DEC_CLS(g.dec)}">${esc(decShort(g.dec))}</span>${g.org ? ` ${coTag(g.org, g.org < g.n ? g.org : 0)}` : ''}</td>
        <td><select data-k="conf" ${dis} aria-label="Your confidence">${opts(CONFS.map(c => [c, c]), x.conf)}</select></td>
        <td><select data-k="act" ${dis} aria-label="Your action">${opts(acts, x.act)}</select></td>
        <td><input type="text" data-k="note" maxlength="240" value="${esc(x.note)}" placeholder="Note" aria-label="Note"></td>
        <td><button class="btn sm" data-a="reset1" ${changed(g) || x.note ? '' : 'disabled'}>Reset</button></td></tr>`;
    }).join('')).join('');
    if (m.nd) lim.push(`${n(m.nd)} ad set proposals wait for their ad: those ad sets are not on Ad_Sets and are dated by an ad at High / Medium.`);
    if (Object.keys(pols).length) lim.push('Click ID and Referral URL keep the notebook outcome: their rules depend on the contact, not on these choices. Reject and Hold have the same effect on coverage; Reject is recorded as your recommendation.');
    return `<div class="vsec vctl" data-p="${p.id}"><h4>5 · Your decision${lvs.length === 1 ? ` · ${LVL[lvs[0]]}` : ' · all levels'} <span class="hyptag">hypothetical · nothing is written</span></h4>
      <p class="small muted">One choice per level and subgroup; each level is independent: a campaign choice never promotes its ad set or ad. Children still need a proposed parent, valid dates and a consistent hierarchy.</p>
      <div class="vscroll"><table class="vtbl sm vctlt"><thead><tr><th>Subgroup</th><th>${BAS[BASIS]}</th><th>Your confidence</th><th>Your action</th><th>Note</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      ${lim.length ? `<ul class="vul vlim">${[...new Set(lim)].map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      <table class="vtbl sm imp"><thead><tr><th>Effect of your choices for ${p.id} (${n(p.n)} deals)</th>${impHead()}</tr></thead><tbody>${impactRows(m, b, null, o)}</tbody></table></div>`;
  }
  const impHead = () => ALT() ? `<th class="r">Original notebook</th><th class="r">${BAS[BASIS]}</th>` + '<th class="r">Yours</th><th class="r" title="Yours against the original notebook">Δ vs original</th>' : '<th class="r">Notebook</th><th class="r">Yours</th><th class="r">Δ</th>';
  /* b: the active basis without your choices · m: with your choices · o: the original notebook (only when the basis is an alternative) */
  function impactRows(m, b, tot, o, noAff) {
    const R = [
      ['Deals affected', x => x.aff, 0], ['Proposed fields (all five)', x => x.fields, 0], ['· High', x => x.H, 0], ['· Medium', x => x.M, 0],
      ['Campaign coverage', x => x.cov[0], tot ? N : 0], ['Ad set coverage', x => x.cov[1], tot ? N : 0], ['Ad coverage', x => x.cov[2], tot ? N : 0],
      ['Full hierarchy (campaign + ad set + ad)', x => x.full, tot ? N : 0],
      ['Qualified with a campaign', x => x.q, tot ? tot.q : 0], ['Won with a campaign', x => x.w, tot ? tot.w : 0],
      ['Qualified with the full hierarchy', x => x.qf, tot ? tot.q : 0], ['Won with the full hierarchy', x => x.wf, tot ? tot.w : 0],
    ];
    const pc = (v, d) => d ? ` <small class="muted">${AX.pct(v, d)}</small>` : '';
    const rows = R.filter(([t, f]) => !(noAff && t === 'Deals affected') && (tot || f(b) || f(m) || (o && f(o)))).map(([t, f, d]) => {
      const bv = f(b), mv = f(m), ov = o ? f(o) : null;
      return o ? `<tr><td>${t}</td><td class="r">${t === 'Deals affected' ? '<span class="muted">–</span>' : n(ov) + pc(ov, d)}</td><td class="r">${n(bv)}${pc(bv, d)}</td><td class="r">${n(mv)}${pc(mv, d)}</td><td class="r">${t === 'Deals affected' ? delta(mv, bv, d) : delta(mv, ov, d)}</td></tr>`
        : `<tr><td>${t}</td><td class="r">${n(bv)}${pc(bv, d)}</td><td class="r">${n(mv)}${pc(mv, d)}</td><td class="r">${delta(mv, bv, d)}</td></tr>`;
    }).join('');
    const tri = (t, k) => o ? `<tr><td>${t} <small class="muted">campaign / ad set / ad</small></td><td class="r">${o[k].map(n).join(' / ')}</td><td class="r">${b[k].map(n).join(' / ')}</td><td class="r">${m[k].map(n).join(' / ')}</td><td class="r">${m[k].map((v, j) => delta(v, o[k][j])).join(' / ')}</td></tr>`
      : `<tr><td>${t} <small class="muted">campaign / ad set / ad</small></td><td class="r">${b[k].map(n).join(' / ')}</td><td class="r">${m[k].map(n).join(' / ')}</td><td class="r">${m[k].map((v, j) => delta(v, b[k][j])).join(' / ')}</td></tr>`;
    return rows + tri('Held', 'held') + tri('Unresolved', 'unres') + (m.rej.some(Boolean) || b.rej.some(Boolean) ? tri('Rejected by you', 'rej') : '');
  }

  /* ================================================================ cumulative summary + export */
  const chg = () => M.P.flatMap(p => groupsOf(p).filter(changed).map(g => ({ p, g, x: polOf(g) })));
  function summary() {
    const pols = allPols(), list = chg(), m = metrics(pols), b = M.base, tot = TOT(), o = ALT() ? NB0 : null;
    const chgd = ALT() ? M.deals.filter(d => d.base.join('') !== NBD[d.i].base.join('')).length : 0, orgN = BASIS === 'co' ? M.deals.filter(d => d.o & 1).length : 0;
    const coNote = BASIS === 'co' ? `${n(orgN)} deals rest on the contact the deal came from (an older contact whose ID and campaign name agree: campaign stays Medium, labelled Contact Origin); ${n(chgd)} deals gain an ad set and an ad because the contact's own IDs follow the accepted campaign.`
      : `${n(chgd)} deals change at campaign, ad set or ad level. Names in any name field, combined across levels and across Pipedrive and GHL; historical names only from records that carry the ID in the same capture; ad sets known only through Ads dated by their earliest ad; GHL campaign names within 24 h. Name-only evidence is Medium only with GHL timing proof.`;
    const coCard = ALT() ? `<div class="vco"><h4>${BAS[BASIS]} vs the original notebook · all ${n(N)} deals <span class="hyptag co">alternative basis · hypothetical until approved</span></h4>
        <table class="vtbl sm imp"><thead><tr><th>Coverage and fields</th><th class="r">Original notebook</th><th class="r">${BAS[BASIS]}</th><th class="r">Δ</th></tr></thead><tbody>${impactRows(b, NB0, tot, null, true)}</tbody></table>
        <p class="small muted">${coNote} Click ID and Referral URL keep the notebook outcome; conflicts, creation-date checks, hierarchy checks and existing-field protection are unchanged. Your choices below are compared with both.</p></div>` : '';
    const noted = M.P.flatMap(p => groupsOf(p).filter(g => polOf(g).note && !changed(g)));
    return `<div class="card vsum">${coCard}<div class="vsum-h"><div><h3>Your decisions across all ${M.P.length} combinations <span class="muted small">· ${BAS[BASIS]} basis</span></h3>
        <p class="sub">${list.length ? `${list.length} choice${list.length > 1 ? 's' : ''} changed: ${list.map(({ p, g, x }) => `<button class="chipbtn on" data-open="${p.id}" data-lv="${g.j}">${p.id} · ${LVL[g.j]}${p.grp[g.j].length > 1 ? ` (${esc(STS(g.st))})` : ''} → ${esc(ACTS[x.act])}${x.conf !== g.tier ? ' · ' + esc(x.conf) : ''}</button>`).join(' ')}` : `No changes yet: every combination follows ${BASL[BASIS]}. Open a combination, pick a level and use section 5.`}${noted.length ? ` · ${noted.length} note${noted.length > 1 ? 's' : ''} on unchanged choices` : ''}</p>
        <p class="small muted">Hypothetical re-tally of ${BASL[BASIS]}'s field-level outcomes. Nothing is re-matched, approved or written. Saved in this browser only (separately for each basis).</p></div>
        <div class="vsum-a"><button class="btn sm" data-a="copy">Copy summary</button><button class="btn sm" data-a="csv">Download CSV</button><button class="btn sm" data-a="json">Download JSON</button><button class="btn sm" data-a="resetall" ${list.length || noted.length ? '' : 'disabled'}>Reset all</button></div></div>
      ${list.length ? `<table class="vtbl sm imp"><thead><tr><th>Combined impact (all 4,428 deals)</th>${impHead()}</tr></thead><tbody>${impactRows(m, b, tot, o)}</tbody></table>
        ${m.blocked || m.guard ? `<p class="small vlim">${m.blocked ? `${n(m.blocked)} field choices marked Propose below Medium stay unproposed. ` : ''}${m.guard ? `${n(m.guard)} field choices marked Propose stay unproposed by a guardrail (no single candidate, parent not proposed, dates or hierarchy).` : ''}</p>` : ''}` : ''}</div>`;
  }
  function exportRows() {
    return M.P.flatMap(p => groupsOf(p).map(g => {
      const x = polOf(g), ch = changed(g), m = ch ? metrics({ [keyOf(p.id, g.j, g.k)]: x }) : M.base;
      const o = ALT() ? { contact_origin_deals: g.org, fields_delta_vs_original_notebook: m.fields - NB0.fields, campaign_coverage_delta_vs_original: m.cov[0] - NB0.cov[0], adset_coverage_delta_vs_original: m.cov[1] - NB0.cov[1], ad_coverage_delta_vs_original: m.cov[2] - NB0.cov[2], full_hierarchy_delta_vs_original: m.full - NB0.full } : {};
      return Object.assign({ basis: BAS[BASIS], id: p.id, level: LVL[g.j], subgroup: STS(g.st), deals: g.n, classification: p.cf, basis_confidence: g.tier, basis_decision: g.dec, your_confidence: x.conf, your_action: ACTS[x.act], changed: ch, note: x.note,
        fields_delta: m.fields - M.base.fields, campaign_coverage_delta: m.cov[0] - M.base.cov[0], adset_coverage_delta: m.cov[1] - M.base.cov[1], ad_coverage_delta: m.cov[2] - M.base.cov[2], full_hierarchy_delta: m.full - M.base.full }, o);
    }));
  }
  function textSummary() {
    const pols = allPols(), m = metrics(pols), b = M.base, rows = exportRows().filter(r => r.changed || r.note);
    const pt = (a, d) => (100 * a / d).toFixed(1) + '%';
    const sg = r => (M.byId[r.id].grp[LVL.indexOf(r.level)].length > 1 ? ` (${r.subgroup})` : '');
    return [`Ads attribution: proposed changes to the decisions of ${BASL[BASIS]}, by level (hypothetical; nothing approved or written)`, '',
      rows.length ? rows.map(r => `- ${r.id} · ${r.level}${sg(r)} (${r.deals} deals): ${BAS[BASIS]} ${r.basis_confidence} / ${r.basis_decision} → mine ${r.your_confidence} / ${r.your_action}${r.changed ? ` [fields ${r.fields_delta >= 0 ? '+' : ''}${r.fields_delta}; coverage campaign ${r.campaign_coverage_delta >= 0 ? '+' : ''}${r.campaign_coverage_delta}, ad set ${r.adset_coverage_delta >= 0 ? '+' : ''}${r.adset_coverage_delta}, ad ${r.ad_coverage_delta >= 0 ? '+' : ''}${r.ad_coverage_delta}]` : ' [unchanged]'}${r.note ? ` — ${r.note}` : ''}`).join('\n') : '- No changes: I agree with the notebook on all ${M.P.length} combinations at every level.', '',
      `Combined impact (${BAS[BASIS]} → mine):`,
      `- Proposed fields: ${b.fields} → ${m.fields} (High ${b.H} → ${m.H}, Medium ${b.M} → ${m.M})`,
      `- Coverage: campaign ${b.cov[0]} (${pt(b.cov[0], N)}) → ${m.cov[0]} (${pt(m.cov[0], N)}); ad set ${b.cov[1]} → ${m.cov[1]}; ad ${b.cov[2]} → ${m.cov[2]}; full hierarchy ${b.full} → ${m.full}`,
      `- Qualified with a campaign: ${b.q} → ${m.q}; won with a campaign: ${b.w} → ${m.w}; qualified / won with the full hierarchy: ${b.qf} / ${b.wf} → ${m.qf} / ${m.wf}`,
      `- Held (campaign / ad set / ad): ${b.held.join(' / ')} → ${m.held.join(' / ')}; unresolved: ${b.unres.join(' / ')} → ${m.unres.join(' / ')}; rejected: ${m.rej.join(' / ')}; deals affected: ${m.aff}`,
      ...(ALT() ? ['', 'Against the ORIGINAL notebook baseline:', `- Proposed fields: ${NB0.fields} → ${m.fields}; coverage campaign ${NB0.cov[0]} → ${m.cov[0]}, ad set ${NB0.cov[1]} → ${m.cov[1]}, ad ${NB0.cov[2]} → ${m.cov[2]}; full hierarchy ${NB0.full} → ${m.full}`] : []),
      '', 'Method: per-field outcomes from the review ledger, re-tallied by combination, level and subgroup. Each level is decided separately; a child is proposed only with its own consistent candidate under a proposed parent, and guardrails (dates, conflicts, hierarchy, no overwrite) are never overridden. Click ID and Referral URL keep the ledger outcome.'].join('\n');
  }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function csv(rows) { const ks = Object.keys(rows[0]); const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v); return [ks.join(',')].concat(rows.map(r => ks.map(k => q(r[k])).join(','))).join('\n'); }

  /* ================================================================ render */
  T.VAL = { render, _m: () => (model(), { M, state, metrics }), _r: () => loadRec().then(() => ({ REC, RP, evalView, separators, SEL })) };
  function render(el, opt) {
    model();
    let P = M.P;
    const st = { open: null, lv: 0, contact: 'all', outcome: 'all', src: new Set(), rej: false };
    const rowHtml = opt.rowHtml;
    el.innerHTML = `<div class="vsum-host"></div>
      <div class="card tcard"><div class="pfilters"><span class="pf"><span class="pfl">Level</span><span class="seg-l"></span></span><span class="pf"><span class="pfl">Contact</span><span class="seg-c"></span></span><span class="pf"><span class="pfl">Decision</span><span class="seg-o"></span></span>
          <span class="pf"><span class="pfl">Evidence</span>${['P', 'G', 'N'].map(x => `<button class="chipbtn" data-src="${x}">${({ P: 'Pipedrive ID', G: 'GHL ID', N: 'Unique name' })[x]}</button>`).join('')}<button class="chipbtn" data-rej="1">Date rejected</button></span>
          <span class="pf"><span class="pfl">Basis</span><span class="seg-b"></span></span><span class="pf vkey">${hasKey() ? '<span class="okc small">✓ private key loaded</span>' : '<label class="btn sm">Load private key…<input type="file" accept=".json" hidden></label>'}</span></div>
        <div class="pmatrix" role="table"></div></div>`;
    const lvs = () => st.lv === 3 ? [0, 1, 2] : [st.lv];
    const jj = () => st.lv === 3 ? 0 : st.lv;
    const head = () => `<div class="pr ph" role="row"><span>#</span><span>Contact</span><span title="Pipedrive ID">PD</span><span title="GHL ID">GHL</span><span title="Campaign name on the deal">Name</span><span title="Candidate created after the deal">Date</span><span>Campaign evidence</span><span title="Candidates found: campaign / ad set / ad">Depth</span><span title="Evidence under the ad set · under the ad">Child evidence</span><span>${st.lv === 3 ? 'Campaign' : LVL[st.lv]} tier</span><span>${st.lv === 3 ? 'Campaign' : LVL[st.lv]} decision</span><span title="Fields proposed">Proposed to</span><span>Deals</span><span title="Won deals">Won</span></div>`;
    const decOk = p => st.outcome === 'all' || p.grp[jj()].some(g => st.outcome === 'prop' ? /^Proposed/.test(g.dec) : g.dec === st.outcome);
    const pass = p => (st.contact === 'all' || p.k.contact === st.contact) && decOk(p) && [...st.src].every(x => p.k.src.includes(x)) && (!st.rej || p.k.rej);
    const detail = p => `<div class="vdetail" data-d="${p.id}">${analytics(p, lvs())}${filters(p, lvs())}${examples(p, lvs())}${reasoning(p, lvs())}${control(p, lvs())}</div>`;
    const mark = p => { const c = groupsOf(p).filter(changed); if (!c.length) return ''; return `<span class="vmine" title="Your decisions">→ ${c.map(g => `${LVL[g.j]}: ${ACTS[polOf(g).act]}`).map(esc).join('; ')}</span>`; };
    const draw = () => {
      const list = P.filter(pass);
      el.querySelector('.pmatrix').innerHTML = head() + (list.map(p => rowHtml(p, mark(p), lvCells(p, jj())).replace('class="pr ', `class="pr ${st.open === p.id ? 'on ' : ''}${pChanged(p) ? 'mine ' : ''}`).replace('aria-expanded="false"', `aria-expanded="${st.open === p.id}"`) + (st.open === p.id ? detail(p) : '')).join('') || '<p class="muted" style="padding:.6rem">No combination matches these filters.</p>') +
        `<div class="pfoot muted small">${list.length} of ${P.length} combinations · ${n(list.reduce((a, p) => a + p.n, 0))} of ${n(N)} deals · ${st.lv === 3 ? 'all levels' : LVL[st.lv].toLowerCase() + ' level'} · click a row to open it</div>`;
      el.querySelector('.vsum-host').innerHTML = (CLEARED ? `<p class="small vnote vcleared">${n(CLEARED)} saved decision${CLEARED === 1 ? '' : 's'} from the previous combination grouping ${CLEARED === 1 ? 'was' : 'were'} cleared: the combinations were renumbered, so an old choice could have attached to a different one.</p>` : '') + summary();
      if (st.open) restoreInv(el, st.open);
    };
    AX.seg(el.querySelector('.seg-l'), [['0', 'Campaign'], ['1', 'Ad set'], ['2', 'Ad'], ['3', 'All levels']], String(st.lv), v => { st.lv = +v; draw(); });
    const segL = () => el.querySelectorAll('.seg-l button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === String(st.lv) ? 'true' : 'false'));
    AX.seg(el.querySelector('.seg-b'), [['rv', 'Revised recovery'], ['co', 'Contact Origin (previous)'], ['nb', 'Original notebook']], BASIS, v => { if (v === BASIS) return; setBasis(v); P = M.P; draw(); });
    AX.seg(el.querySelector('.seg-c'), [['all', 'All'], ['d1', '≤ 24 h'], ['d7', '1–7 d'], ['d30', '7–30 d'], ['o30', '> 30 d'], ['after', 'After deal'], ['none', 'No contact']], 'all', v => { st.contact = v; draw(); });
    AX.seg(el.querySelector('.seg-o'), [['all', 'All'], ['prop', 'Proposed'], ['Hold', 'Hold'], ['Unresolved', 'Unresolved']], 'all', v => { st.outcome = v; draw(); });
    const gOf = key => { const [pid, j, k] = key.split('|'); return M.byId[pid].grp[+j].find(g => g.k === k); };
    const set = (key, k, v) => { const g = gOf(key), d = decs(), cur = polOf(g); d[key] = Object.assign(cur, { [k]: v }); if (d[key].conf === g.tier && d[key].act === g.bAct && !d[key].note) delete d[key]; save(); };
    const redrawOpen = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-ia="rec"]')) e.target.click(); });
    el.addEventListener('click', e => {
      if (invClick(el, e)) return;
      const ch = e.target.closest('.pfilters .chipbtn');
      if (ch) { if (ch.dataset.src) { st.src.has(ch.dataset.src) ? st.src.delete(ch.dataset.src) : st.src.add(ch.dataset.src); ch.classList.toggle('on'); } if (ch.dataset.rej) { st.rej = !st.rej; ch.classList.toggle('on'); } return draw(); }
      const o = e.target.closest('[data-open]');
      if (o) { st.open = o.dataset.open; if (o.dataset.lv != null) { st.lv = +o.dataset.lv; segL(); } draw(); const r = el.querySelector(`.pr[data-p="${st.open}"]`); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const a = e.target.closest('[data-a]');
      if (a) {
        const k = a.dataset.a;
        if (k === 'reset1') { delete decs()[a.closest('tr').dataset.key]; save(); return redrawOpen(); }
        if (k === 'resetall') { if (!confirm(`Reset all your decisions to ${BASL[BASIS]}?`)) return; DEC = {}; save(); return redrawOpen(); }
        if (k === 'copy') { navigator.clipboard.writeText(textSummary()).then(() => { a.textContent = 'Copied'; setTimeout(() => { a.textContent = 'Copy summary'; }, 1200); }); return; }
        if (k === 'csv') return download(`ads-attribution-my-decisions-${BASIS}.csv`, csv(exportRows()), 'text/csv');
        if (k === 'json') return download(`ads-attribution-my-decisions-${BASIS}.json`, JSON.stringify({ basis: BAS[BASIS], note: 'Hypothetical review of the decisions of ' + BASL[BASIS] + ', by level; nothing approved or written.', summary: textSummary(), choices: exportRows() }, null, 1), 'application/json');
        return;
      }
      if (e.target.closest('.vdetail')) return;
      const r = e.target.closest('.pr[data-p]');
      if (r) { st.open = st.open === r.dataset.p ? null : r.dataset.p; draw(); if (st.open) el.querySelector(`.pr[data-p="${st.open}"]`).scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    el.addEventListener('change', e => {
      const s = e.target.closest('.vctl [data-k]');
      if (s) { set(s.closest('tr').dataset.key, s.dataset.k, s.value); return redrawOpen(); }
      const f = e.target.closest('.vkey input[type=file]');
      if (f && f.files.length) TS().addFiles([...f.files], true).catch(err => alert(err.message));
    });
    TS().onChange(() => { if (!el.isConnected) return; const k = el.querySelector('.vkey'); if (k) k.innerHTML = hasKey() ? '<span class="okc small">✓ private key loaded</span>' : '<label class="btn sm">Load private key…<input type="file" accept=".json" hidden></label>'; redrawOpen(); });
    if (opt.open) st.open = opt.open;
    draw();
  }
})();
