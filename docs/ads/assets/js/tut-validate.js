/* Ads Explorer tutorial · Validate → Combinations P01–P24, level by level (Campaign · Ad set · Ad · All levels).
   One row per combination; opening it shows, for the selected level: 1 key analytics, 2 "Filter by values" passes for the
   ORIGINAL worksheets as they are, 3 representative deals, 4 decision reasoning, 5 your decision per level and subgroup
   (confidence + action + note) with its hypothetical impact.
   Data: tutorial-data.js (patterns, per-deal evidence), ads-data.js (per-deal field entry levels, status / tier / decision /
   reason per field, qualified / won) and tutorial-validate.js (filter passes, evidence, examples, promotable bits; built by
   build_validate.py from the raw snapshot).
   Hypothetical impact = the notebook's own per-field outcomes re-tallied under your level choices. A child field is never
   promoted by its parent's choice: it needs its own Propose, its own consistent candidate, a proposed parent, valid dates
   and hierarchy (the notebook's 6.2 guardrails). Nothing is re-matched and nothing is written anywhere. Real IDs and sheet
   links appear only with the private key loaded. */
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
  const LS = 'ads-tut-validate-decisions-v2', LS1 = 'ads-tut-validate-decisions-v1';
  const CONTACT = { d1: 'contact ≤ 1 day before the deal', late: 'contact > 1 day before the deal', first: 'deal before contact', none: 'no contact' };
  const n = AX.n, N = AX.N;
  const HM = t => t === 'High' || t === 'Medium';

  /* ================================================================ model */
  let M = null;
  function model() {
    if (M) return M;
    const C = Object.fromEntries(D.cols.map((c, i) => [c, i]));
    const ev = T.data.evidence, ci = Object.fromEntries(ev.cols.map((c, i) => [c, i]));
    const pat = {}, conf = {};
    ev.rows.forEach(r => { pat[r[0]] = ev.dict.Pattern[r[ci.Pattern]]; conf[r[0]] = ev.dict.Confidence[r[ci.Confidence]]; });
    const P = T.data.patterns.slice(0, 24);
    const byId = Object.fromEntries(P.map(p => [p.id, p]));
    const pb = V().pb, cd = D.codes;
    P.forEach(p => { p.deals = []; });
    const deals = D.deals.map((r, i) => {
      const d = { a: r[C.alias], p: pat[r[C.alias]], cf: conf[r[C.alias]], q: !!r[C.qual], w: !!r[C.won], e: F.map(f => r[C['e_' + f]]), re: F.map(f => r[C['re_' + f]]),
        st: LVK.map(f => r[C['st_' + f]]), ti: LVK.map(f => r[C['ti_' + f]]), de: LVK.map(f => r[C['de_' + f]]), b: parseInt(pb[i], 16) };
      d.base = d.e.map(l => l === 0 ? 'x' : l === 1 ? 'H' : l === 2 ? 'M' : '-');
      d.g = LVK.map((f, j) => `${d.st[j]}.${d.ti[j]}.${d.de[j]}`);
      d.cs0 = [0, 1, 2].map(j => d.base[j] !== '-' ? 'prop' : cd.decision[d.de[j]] === 'Unresolved' ? 'unres' : 'held');
      if (byId[d.p]) byId[d.p].deals.push(d);
      return d;
    });
    P.forEach(p => {
      const c = {}; p.deals.forEach(d => { c[d.cf] = (c[d.cf] || 0) + 1; }); p.cf = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
      // subgroups per level: same status · tier · decision (child decisions are independent of the campaign's)
      p.grp = [0, 1, 2].map(j => {
        const m = new Map();
        p.deals.forEach(d => { if (!m.has(d.g[j])) m.set(d.g[j], []); m.get(d.g[j]).push(d); });
        return [...m.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, ds]) => {
          const dec = cd.decision[ds[0].de[j]], tier = cd.tier[ds[0].ti[j]], st = cd.status[ds[0].st[j]];
          const re = {}; ds.forEach(d => { const t = cd.reason[d.re[j]]; re[t] = (re[t] || 0) + 1; });
          const prom = ds.filter(d => d.b & (1 << j)).length, prop = ds.filter(d => d.base[j] === 'H' || d.base[j] === 'M').length;
          return { k, j, p: p.id, ds, n: ds.length, dec, tier, st, re, prom, prop, q: ds.filter(d => d.q).length, w: ds.filter(d => d.w).length,
            bAct: /^Proposed/.test(dec) ? 'propose' : dec === 'Hold' ? 'hold' : dec === 'Unresolved' ? 'unres' : 'keep',
            decidable: prop + prom > 0 || dec === 'Hold' };
        });
      });
    });
    M = { P, byId, deals, base: null };
    M.base = metrics({});
    return M;
  }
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
  const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch (e) { return null; } };
  let DEC = null;
  function decs() {
    if (DEC) return DEC;
    DEC = load();
    if (!DEC) {   // migrate the earlier combination-level choices to the campaign level
      DEC = {};
      try { const o = JSON.parse(localStorage.getItem(LS1)) || {}; Object.entries(o).forEach(([pid, x]) => { const p = M.byId[pid]; if (p) DEC[keyOf(pid, 0, p.grp[0][0].k)] = x; }); } catch (e) { /* none */ }
    }
    return DEC;
  }
  const save = () => { try { localStorage.setItem(LS, JSON.stringify(DEC)); } catch (e) { /* private mode */ } };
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
  /* dominant tier / decision of a combination at one level, for the matrix row */
  function lvCells(p, j) {
    const g = p.grp[j], top = g[0];
    const mixed = g.length > 1 ? ` <small class="vmix" title="${g.map(x => `${n(x.n)} · ${STS(x.st)} · ${x.tier} · ${x.dec}`).join('\n')}">+${g.length - 1}</small>` : '';
    return { tier: `<span class="ptier t-${top.tier}">${top.tier}</span>`, dec: `<span class="pdec ${DEC_CLS(top.dec)}">${esc(top.dec)}${mixed}</span>` };
  }

  /* ================================================================ 1 · key analytics */
  const WHYNOT = {
    'Direct Pipedrive ID': 'the deal itself carries the ID',
    'GHL ID evidence': 'the contact carries the ID (or the ID of its ad)',
    'Name-based recovery': 'only a name matches, and names are reused, so the tier is Review',
    'Conflicting evidence - review': 'ID and name point to different candidates',
    'Ambiguous - review': 'the name fits several candidates',
    Unresolved: 'no ID and no matching name', 'Campaign unresolved': 'not searched: no single campaign', 'Parent unresolved': 'not searched: no single ad set',
  };
  function analytics(p, lvs) {
    const ds = p.deals, q = ds.filter(d => d.q).length, w = ds.filter(d => d.w).length, tot = TOT();
    const tiles = `<div class="vtiles">
        <div class="vt"><b>${n(ds.length)}</b><span>deals · ${AX.pct(ds.length, N)} of ${n(N)}</span>${bar([['b-H', ds.length, p.id]], N)}</div>
        <div class="vt"><b>${n(q)}</b><span>qualified · ${AX.pct(q, ds.length, 0)}</span></div>
        <div class="vt"><b>${n(w)}</b><span>won · ${(100 * w / ds.length).toFixed(1)}% <small class="muted">(all deals ${(100 * tot.w / N).toFixed(1)}%)</small></span></div>
        <div class="vt"><span class="small">Campaign evidence</span><b class="small">${esc(p.cf)}</b><span class="small muted">${esc(CONTACT[p.k.contact])}</span></div>
        <div class="vt"><span class="small">Notebook reach</span><b class="small">${({ full: 'campaign → ad set → ad', cas: 'campaign → ad set', camp: 'campaign only', none: 'nothing proposed' })[p.k.reach]}</b></div></div>`;
    const lvRow = j => {
      const L = V().p[p.id].lv[LVK[j]], c = { H: 0, M: 0, held: 0, none: 0 }, t = { High: 0, Medium: 0, Review: 0, Unresolved: 0 };
      ds.forEach(d => { const b = d.base[j]; if (b === 'H') c.H++; else if (b === 'M') c.M++; else if (d.cs0[j] === 'held') c.held++; else c.none++; t[D.codes.tier[d.ti[j]]]++; });
      return `<tr><td><b>${LVL[j]}</b></td><td class="r">${n(L.rel)}</td><td class="r">${n(L.cand)}</td><td class="vbcell">${bar([['b-H', c.H, 'Proposed High'], ['b-M', c.M, 'Proposed Medium'], ['b-held', c.held, 'Held'], ['b-none', c.none, 'Unresolved']], ds.length)}</td>
        <td class="r">${c.H + c.M ? `<b>${n(c.H + c.M)}</b>` : '0'}</td><td class="r">${n(c.held)}</td><td class="r">${n(c.none)}</td><td class="small">${CONFS.filter(x => t[x]).map(x => `<span class="ptier t-${x}">${x}</span> ${n(t[x])}`).join(' ')}</td></tr>`;
    };
    const head = `<thead><tr><th>Level</th><th class="r" title="Deals searched at this level (a child is searched only under one parent candidate)">Searched</th><th class="r" title="Deals with one consistent candidate">Candidate</th><th>Notebook outcome</th><th class="r">Proposed</th><th class="r">Held</th><th class="r">Unresolved</th><th>Tier</th></tr></thead>`;
    const one = j => {
      const L = V().p[p.id].lv[LVK[j]], G = p.grp[j];
      const sub = `<table class="vtbl sm"><thead><tr><th>Subgroup · status</th><th>Tier</th><th>Decision</th><th class="r">Deals</th><th class="r">Qual.</th><th class="r">Won</th><th>Main reason</th></tr></thead><tbody>${G.map(g => {
        const r = Object.entries(g.re).sort((a, b) => b[1] - a[1])[0];
        return `<tr><td>${esc(STS(g.st))}<div class="small muted">${esc(WHYNOT[g.st] || '')}</div></td><td><span class="ptier t-${g.tier}">${g.tier}</span></td><td><span class="pdec ${DEC_CLS(g.dec)}">${esc(g.dec)}</span></td><td class="r"><b>${n(g.n)}</b></td><td class="r">${n(g.q)}</td><td class="r">${n(g.w)}</td><td class="small">${esc(r[0])}</td></tr>`;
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
      return !L.cand && !ids && !e['Unique campaign name'] ? 'No ID and no mapped campaign name: nothing to recover.'
        : `${ids ? `Bottom-up from an ID on the deal or contact (a campaign, ad set or ad ID traced to its campaign through Ads / Ad_Sets)` : 'No ID'}${e['Unique campaign name'] ? `${ids ? ', confirmed' : ';'} top-down by the deal's campaign name (UTM_Campaign → Campaigns name, or a historical name seen next to a utm_id in GHL)` : ''}. ${n(L.dist)} distinct campaign${L.dist === 1 ? '' : 's'}.`;
    }
    if (!L.rel) return 'Not searched: no deal has a single campaign candidate.';
    const idN = j === 1 ? (e['Pipedrive ad set / ad ID'] || 0) + (e['GHL ad set / ad ID'] || 0) : (e['Pipedrive ad ID'] || 0) + (e['GHL ad ID'] || 0);
    const nm = j === 1 ? (e['Pipedrive Keyword = ad set name'] || 0) + (e['GHL utm_term = ad set name (≤ 24 h)'] || 0) : (e['Pipedrive UTM_Content = ad name'] || 0) + (e['GHL utm_content = ad name (≤ 24 h)'] || 0);
    const parts = [];
    if (idN) parts.push(j === 1 ? 'bottom-up: an ad ID (or the ad set ID itself) on the contact or deal → Ads gives its ad set (G) and campaign (F)' : 'bottom-up: the ad ID on the contact or deal → Ads row (A)');
    if (nm) parts.push(j === 1 ? 'top-down: the Keyword / utm_term name within the campaign (Ad_Sets name, or the name GHL contacts used with that ad set)' : 'top-down: the UTM_Content / utm_content name within the ad set (Ads name)');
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
  const valHtml = (v, perdeal) => `${v[0] === '' ? '<i>(Blanks)</i>' : tok(v[0])} <span class="muted">${perdeal ? pl(v[2], 'deal') : `${pl(v[1], 'row')}${v[2] != null ? ` · ${pl(v[2], 'deal')}` : ''}`}</span>`;
  function valsCell(f, perdeal) {
    if (f.op) return `<span class="vkt man">condition</span> ${esc(f.op)} <code>${esc(f.x)}</code>`;
    const head = f.v.slice(0, 5), rest = f.v.slice(5);
    return `<ul class="vvl">${head.map(v => `<li>${valHtml(v, perdeal)}</li>`).join('')}</ul>${rest.length ? `<details class="vvals"><summary>${rest.length} more value${rest.length > 1 ? 's' : ''}</summary><ul class="vvl">${rest.map(v => `<li>${valHtml(v, perdeal)}</li>`).join('')}</ul></details>` : ''}`;
  }
  function passRows(p, x, i) {
    const book = TABBOOK[x.t], kt = KT[x.k];
    const cnt = x.rows == null ? `<b>per deal</b><div class="small muted">look up each deal's e-mail</div>` : `<b>${n(x.rows)}</b> row${x.rows === 1 ? '' : 's'}<div class="small muted">keeps ${n(x.mem)} of ${n(x.of)} deals</div>`;
    const rows = x.f.map((f, k) => `<tr class="${k ? 'vcont' : ''}">${k ? '' : `<td rowspan="${x.f.length}">${esc(bookT(book))}</td><td rowspan="${x.f.length}">${link(book, x.t, x.t)}</td>`}
      <td><b>${esc(f.c)}</b> <span class="gs-L">${f.L}</span></td><td>${valsCell(f, x.rows == null)}</td>${k ? '' : `<td rowspan="${x.f.length}" class="r">${cnt}</td>`}</tr>`).join('');
    return `<tr class="vstep"><td colspan="5"><span class="vkt ${kt[1]}">${kt[0]}</span> <b>View ${i + 1} · ${esc(x.ti)}</b></td></tr>${rows}` +
      (x.ins || x.note ? `<tr class="vcarry"><td colspan="5">${x.ins ? `↳ ${tok(x.ins)}` : ''}${x.note ? `<div class="vnote">${tok(x.note)}</div>` : ''}</td></tr>` : '');
  }
  function filters(p, lvs) {
    const R = V().p[p.id]; if (!R) return '';
    const one = j => {
      const L = R.lv[LVK[j]];
      if (!L.passes.length && !L.man.length) return `${lvTitle(j, lvs)}<p class="small muted">Nothing to filter: no deal of ${p.id} has a single ${j === 1 ? 'campaign' : 'ad set'} to search under, so the ${LVL[j].toLowerCase()} is not searched.</p>`;
      const req = L.passes.filter(x => x.k === 'req'), alt = L.passes.filter(x => x.k === 'alt');
      const body = L.passes.map((x, i) => passRows(p, x, i)).join('');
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
    const nb = (x, j) => { const d = A.get(x.a); return d ? `<span class="muted">${esc(STS(cd.status[d.st[j]]))} · </span><span class="ptier t-${cd.tier[d.ti[j]]}">${cd.tier[d.ti[j]]}</span> <span class="pdec ${DEC_CLS(x.dec[j])}">${esc(decShort(x.dec[j]))}</span>${x.dec[j] === 'Hold' || x.dec[j] === 'Unresolved' ? `<div class="small muted">${esc(cd.reason[d.re[j]])}</div>` : ''}` : ''; };
    const lp = (x, ks) => ks.filter(k => x.lp[k]).map(k => `${k}=${tok(x.lp[k])}`).join(' · ');
    const flags = (f, labs) => f && f.length ? labs.filter((l, i) => f[i]).join(' + ') || 'none' : '—';
    const cols = {
      0: x => [`${tok(x.cn || '–')}${x.gcn ? `<div class="muted">GHL utm_campaign: ${tok(x.gcn)}</div>` : ''}${x.gid[0] ? `<div class="muted">GHL campaign_id: ${tok(x.gid[0])}</div>` : ''}${lp(x, ['utm_id']) ? `<div class="muted">landing ${lp(x, ['utm_id'])}</div>` : ''}`,
        `${[['PD', x.pc_c], ['GHL', x.gc_c], ['Name', x.n_c]].filter(c => c[1] >= 0).map(c => `${c[0]} → ${refHtml('camp', c[1])}`).join('<br>') || '<span class="muted">none</span>'}${x.nn > 1 ? `<div class="muted">name fits ${x.nn} campaigns</div>` : ''}`,
        `${refHtml('camp', x.c)}${x.t[0] ? `<div class="muted">created ${esc(x.t[0])}</div>` : ''}`],
      1: x => [`${x.kw ? `Keyword: ${tok(x.kw)}` : '<span class="muted">Keyword blank</span>'}${x.gtm ? `<div class="muted">GHL utm_term: ${tok(x.gtm)}</div>` : ''}${x.gid[1] ? `<div class="muted">GHL adset_id: ${tok(x.gid[1])}</div>` : ''}${lp(x, ['adset_id', 'fbc_id']) ? `<div class="muted">landing ${lp(x, ['adset_id', 'fbc_id'])}</div>` : ''}`,
        flags(x.sev, ['PD ID', 'GHL ID', 'Keyword name', 'utm_term name']),
        `${refHtml('adset', x.s)}${x.s >= 0 ? `<div class="muted">${x.inS ? `on Ad_Sets · created ${esc(x.t[1])}` : 'only in Ads (dated by its ads)'}</div><div class="muted">under ${refHtml('camp', x.c)}</div>` : ''}`],
      2: x => [`${x.ct ? `UTM_Content: ${tok(x.ct)}` : '<span class="muted">UTM_Content blank</span>'}${x.gct ? `<div class="muted">GHL utm_content: ${tok(x.gct)}</div>` : ''}${x.gid[2] ? `<div class="muted">GHL ad_id: ${tok(x.gid[2])}</div>` : ''}${lp(x, ['h_ad_id', 'ad_id']) ? `<div class="muted">landing ${lp(x, ['h_ad_id', 'ad_id'])}</div>` : ''}`,
        flags(x.aev, ['PD ID', 'GHL ID', 'UTM_Content name', 'utm_content name']),
        `${refHtml('ad', x.ad)}${x.ad >= 0 ? `<div class="muted">created ${esc(x.t[2])}</div><div class="muted">in ${refHtml('adset', x.s)}</div>` : ''}`],
    };
    const HEAD = { 0: ['Campaign name · GHL', 'Campaign per source', 'Campaign found'], 1: ['Ad set evidence (raw)', 'Evidence used', 'Ad set found · parent'], 2: ['Ad evidence (raw)', 'Evidence used', 'Ad found · parent'] };
    const one = j => {
      const ex = R.ex.filter(x => j === 0 ? !x.add : true);
      const rows = ex.map(x => { const c = cols[j](x); return `<tr><td><b>${esc(x.a)}</b>${x.won ? ' <span class="vwon">won</span>' : ''}${x.add ? ` <span class="vadd" title="Added to show a different ${x.add} decision">+${esc(x.add)}</span>` : ''}<div class="small">${find(x)}</div></td>
        <td class="small">${esc(x.pc)}<div class="muted">${esc(x.us || '–')} / ${esc(x.um || '–')}</div>${x.gc ? `<div class="muted">contact ${x.days != null ? `${x.days} days before` : 'after the deal'}</div>` : `<div class="muted">${x.gn > 1 ? x.gn + ' contacts share the e-mail' : 'no contact'}</div>`}</td>
        <td class="small">${c[0]}</td><td class="small">${c[1]}</td><td class="small">${c[2]}</td><td class="small">${nb(x, j)}</td></tr>`; }).join('');
      return `${lvTitle(j, lvs)}<div class="vscroll"><table class="vtbl ex"><thead><tr><th>Deal · locate it</th><th>Created · source / medium · contact</th><th>${HEAD[j][0]}</th><th>${HEAD[j][1]}</th><th>${HEAD[j][2]}</th><th>Notebook: status · tier · decision</th></tr></thead><tbody>${rows}</tbody></table></div>`;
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
    'Medium - GHL and name agreement': ['ID and name agree, but the contact was created more than a day before the deal: the person may have returned through another channel.', 'the time gap, and whether Pipedrive shows another source for the deal', 'evidence closer to the deal (→ High), or a later touch from another campaign (→ hold)'],
    'Medium - GHL ID within 1 day': ['Only the contact\'s landing-page ID identifies the campaign; the deal\'s campaign name is missing or unmapped. A recent contact makes the ID credible.', 'the utm_id on the landing page, that it is a real campaign, and the ≤ 24 h timing', 'a matching campaign name (→ High), or a contact older than a day (→ Review)'],
    'Review - GHL only': ['The contact\'s ID is the only evidence and the contact is older than a day (or came after the deal), so it may describe an earlier, different visit.', 'the gap between the contact and the deal, and whether the deal\'s own fields hint at the same campaign', 'a matching name or a fresh contact (→ Medium / High)'],
    'Review - exact name only': ['Only the deal\'s UTM_Campaign text points to a campaign. Names are editable and some were reused over time, so a name alone is not accepted as proof of the campaign ID.', 'that the name matches exactly one campaign (current or historical), that the campaign existed and was running on the deal date, and that no copy or later campaign used the same name', 'an ID from GHL or Pipedrive confirming the same campaign, or a documented rule that this name was never reused (could justify Medium)'],
    'Review - ID conflict': ['The sources point to different campaigns (or one source holds several IDs), so no single campaign can be chosen.', 'the campaign each source points to; whether one is a copy or duplicate of the other; which source is more recent', 'proof that the conflicting IDs are the same campaign family, or that one source is stale'],
    'Review - rejected temporal evidence': ['A candidate was created after the deal, which is impossible for the ad that produced it; the remaining evidence is weaker.', 'created_time against the deal date, including the time zone', 'a time-zone or data-entry error that explains the impossible date'],
    'Unresolved': ['No usable candidate: the campaign name maps to nothing and there is no ID.', 'that UTM_Campaign is a variant (typo, abbreviation) of a real campaign name and that the contact holds no ID', 'a reviewed name-alias table (the fuzzy review queue) or a recovered ID, which would make it a name or ID candidate'],
  };
  /* child levels: classification → [what it means, tier rule, verify, what could change it] */
  const WHYC = {
    'Direct Pipedrive ID': ['The deal\'s own fields or Referral URL carry the {x} ID (or the ID of its child).', 'It takes the campaign\'s tier (High or Medium).', 'that the ID is on {sheet} under the same {parent}, and created on or before the deal', 'an ID that belongs to a different {parent} (→ hierarchy hold)'],
    'GHL ID evidence': ['The matched contact carries the {x} ID: in a column, in the landing page (fbc_id= / adset_id= / h_ad_id=), or through its ad.', 'Medium only when the contact was created ≤ 24 h before the deal and the {parent} is High / Medium; otherwise Review — an old contact may describe an earlier visit.', 'the contact\'s timing, that the ID is on {sheet} under the same {parent}, and its created_time', 'a contact within 24 h (→ Medium), or an ID under another {parent} (→ hold)'],
    'Name-based recovery': ['No ID: only a name ({names}) matches exactly one {x} within the {parent}.', 'Always Review: ad set and ad names are reused across campaigns and over time, so a name alone is not proof of the ID.', 'that the name leaves one row in {sheet} within the {parent}, and that it was live on the deal date', 'an ID on the contact or deal confirming the same {x} (→ Medium / High)'],
    'Conflicting evidence - review': ['The ID evidence and the name evidence point to different {x}s, so none can be chosen.', 'Review: conflicts are never proposed.', 'which {x} each source points to, and which is more recent', 'proof that one source is stale'],
    'Ambiguous - review': ['The name fits several {x}s of the {parent}.', 'Review: an ambiguous name cannot choose one.', 'how many rows the name leaves in {sheet} within the {parent}', 'an ID that picks one of them'],
    Unresolved: ['The {parent} is known, but there is no ID and no matching name for the {x}.', 'Unresolved: nothing to propose.', 'that {names} are blank or not a {x} name of the {parent}', 'a recovered ID or name'],
    'Campaign unresolved': ['Not searched: the deal has no single campaign, and an ad set is only searched under one.', 'Unresolved.', 'the campaign level first', 'a campaign candidate'],
    'Parent unresolved': ['Not searched: the deal has no single ad set, and an ad is only searched under one.', 'Unresolved.', 'the ad set level first', 'an ad set candidate'],
  };
  const fillC = (s, j) => s.replace(/\{x\}/g, j === 1 ? 'ad set' : 'ad').replace(/\{parent\}/g, j === 1 ? 'campaign' : 'ad set').replace(/\{sheet\}/g, j === 1 ? 'Ads / Ad_Sets' : 'Ads').replace(/\{names\}/g, j === 1 ? 'Keyword / utm_term' : 'UTM_Content / utm_content');
  function reasoning(p, lvs) {
    const one = j => {
      const G = p.grp[j], c0 = p.grp[0][0];
      if (j === 0) {
        const w = WHY[p.cf] || WHY.Unresolved, g = G[0];
        const dec = g.bAct === 'propose' ? `It passes the proposal rules (High or Medium, valid dates, consistent hierarchy), so the campaign is proposed. Ad set and ad are judged separately (see their tabs).`
          : g.bAct === 'hold' ? `${g.tier} confidence is below the proposal threshold (High or Medium), or a guardrail failed, so the campaign is held for review.` : 'There is nothing to propose or hold: no candidate.';
        return `${lvTitle(j, lvs)}<dl class="vdl"><dt>Classification · ${esc(p.cf)}</dt><dd>${esc(w[0])}${p.k.contact !== 'none' && !/contact|GHL/.test(w[0]) ? ` Contact: ${esc(CONTACT[p.k.contact])}.` : ''}</dd>
          <dt>Decision · ${esc(g.dec)}</dt><dd>${dec} <span class="small muted">${Object.entries(g.re).map(([r, c]) => `${esc(r)} (${n(c)})`).join(' · ')}</span></dd>
          <dt>Verify before agreeing</dt><dd>${esc(w[1])}.</dd><dt>What could change it</dt><dd>${esc(w[2])}.</dd></dl>`;
      }
      return `${lvTitle(j, lvs)}<dl class="vdl">${G.map(g => {
        const w = WHYC[g.st] || WHYC.Unresolved;
        const contrast = /^Proposed/.test(c0.dec) && !/^Proposed/.test(g.dec) && g.bAct !== 'unres'
          ? `<div class="small vwhy"><b>Why the campaign is proposed but this ${LVL[j].toLowerCase()} is not:</b> confidence is set per field. ${g.st === 'Name-based recovery' ? 'The campaign rests on an ID or agreeing sources; this level rests on a name only, which is Review.' : g.st === 'GHL ID evidence' && g.tier === 'Review' ? 'The contact was created more than 24 h before the deal: enough for the campaign (with the name agreeing), not for a child ID on its own.' : g.tier === 'Medium' || g.tier === 'High' ? `The tier is ${g.tier}, but a guardrail failed: ${Object.keys(g.re).map(esc).join(', ')}.` : 'The evidence at this level is weaker than the campaign\'s.'}</div>` : '';
        return `<dt>${esc(STS(g.st))} <span class="muted">· ${n(g.n)} deals</span></dt><dd>${esc(fillC(w[0], j))} <b>${esc(fillC(w[1], j))}</b>
          <div class="small">Decision <span class="pdec ${DEC_CLS(g.dec)}">${esc(g.dec)}</span> · ${Object.entries(g.re).map(([r, c]) => `${esc(r)} (${n(c)})`).join(' · ')}</div>${contrast}
          <div class="small"><b>Verify:</b> ${esc(fillC(w[2], j))}. <b>Could change it:</b> ${esc(fillC(w[3], j))}.</div></dd>`;
      }).join('')}</dl>`;
    };
    return `<div class="vsec"><h4>4 · Decision reasoning${lvs.length === 1 ? ` · ${LVL[lvs[0]]}` : ''}</h4>${lvs.map(one).join('')}</div>`;
  }

  /* ================================================================ 5 · your decision, per level and subgroup */
  function control(p, lvs) {
    const opts = (list, v) => list.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const pols = polsOfP(p), m = metrics(pols, p.deals), b = metrics({}, p.deals), lim = [];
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
        <td><span class="ptier t-${g.tier}">${g.tier}</span> <span class="pdec ${DEC_CLS(g.dec)}">${esc(decShort(g.dec))}</span></td>
        <td><select data-k="conf" ${dis} aria-label="Your confidence">${opts(CONFS.map(c => [c, c]), x.conf)}</select></td>
        <td><select data-k="act" ${dis} aria-label="Your action">${opts(acts, x.act)}</select></td>
        <td><input type="text" data-k="note" maxlength="240" value="${esc(x.note)}" placeholder="Note" aria-label="Note"></td>
        <td><button class="btn sm" data-a="reset1" ${changed(g) || x.note ? '' : 'disabled'}>Reset</button></td></tr>`;
    }).join('')).join('');
    if (m.nd) lim.push(`${n(m.nd)} ad set proposals wait for their ad: those ad sets are not on Ad_Sets and are dated by an ad at High / Medium.`);
    if (Object.keys(pols).length) lim.push('Click ID and Referral URL keep the notebook outcome: their rules depend on the contact, not on these choices. Reject and Hold have the same effect on coverage; Reject is recorded as your recommendation.');
    return `<div class="vsec vctl" data-p="${p.id}"><h4>5 · Your decision${lvs.length === 1 ? ` · ${LVL[lvs[0]]}` : ' · all levels'} <span class="hyptag">hypothetical · nothing is written</span></h4>
      <p class="small muted">One choice per level and subgroup; each level is independent: a campaign choice never promotes its ad set or ad. Children still need a proposed parent, valid dates and a consistent hierarchy.</p>
      <div class="vscroll"><table class="vtbl sm vctlt"><thead><tr><th>Subgroup</th><th>Notebook</th><th>Your confidence</th><th>Your action</th><th>Note</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      ${lim.length ? `<ul class="vul vlim">${[...new Set(lim)].map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      <table class="vtbl sm imp"><thead><tr><th>Effect of your choices for ${p.id} (${n(p.n)} deals)</th><th class="r">Notebook</th><th class="r">Yours</th><th class="r">Δ</th></tr></thead><tbody>${impactRows(m, b, null)}</tbody></table></div>`;
  }
  function impactRows(m, b, tot) {
    const R = [
      ['Deals affected', b.aff, m.aff, 0], ['Proposed fields (all five)', b.fields, m.fields, 0], ['· High', b.H, m.H, 0], ['· Medium', b.M, m.M, 0],
      ['Campaign coverage', b.cov[0], m.cov[0], tot ? N : 0], ['Ad set coverage', b.cov[1], m.cov[1], tot ? N : 0], ['Ad coverage', b.cov[2], m.cov[2], tot ? N : 0],
      ['Full hierarchy (campaign + ad set + ad)', b.full, m.full, tot ? N : 0],
      ['Qualified with a campaign', b.q, m.q, tot ? tot.q : 0], ['Won with a campaign', b.w, m.w, tot ? tot.w : 0],
      ['Qualified with the full hierarchy', b.qf, m.qf, tot ? tot.q : 0], ['Won with the full hierarchy', b.wf, m.wf, tot ? tot.w : 0],
    ];
    const tri = (t, k) => `<tr><td>${t} <small class="muted">campaign / ad set / ad</small></td><td class="r">${b[k].map(n).join(' / ')}</td><td class="r">${m[k].map(n).join(' / ')}</td><td class="r">${m[k].map((v, j) => delta(v, b[k][j])).join(' / ')}</td></tr>`;
    return R.filter(([, x, y]) => tot || x || y).map(([t, x, y, d]) => `<tr><td>${t}</td><td class="r">${n(x)}${d ? ` <small class="muted">${AX.pct(x, d)}</small>` : ''}</td><td class="r">${n(y)}${d ? ` <small class="muted">${AX.pct(y, d)}</small>` : ''}</td><td class="r">${delta(y, x, d)}</td></tr>`).join('')
      + tri('Held', 'held') + tri('Unresolved', 'unres') + (m.rej.some(Boolean) || b.rej.some(Boolean) ? tri('Rejected by you', 'rej') : '');
  }

  /* ================================================================ cumulative summary + export */
  const chg = () => M.P.flatMap(p => groupsOf(p).filter(changed).map(g => ({ p, g, x: polOf(g) })));
  function summary() {
    const pols = allPols(), list = chg(), m = metrics(pols), b = M.base, tot = TOT();
    const noted = M.P.flatMap(p => groupsOf(p).filter(g => polOf(g).note && !changed(g)));
    return `<div class="card vsum"><div class="vsum-h"><div><h3>Your decisions across P01–P24</h3>
        <p class="sub">${list.length ? `${list.length} choice${list.length > 1 ? 's' : ''} changed: ${list.map(({ p, g, x }) => `<button class="chipbtn on" data-open="${p.id}" data-lv="${g.j}">${p.id} · ${LVL[g.j]}${p.grp[g.j].length > 1 ? ` (${esc(STS(g.st))})` : ''} → ${esc(ACTS[x.act])}${x.conf !== g.tier ? ' · ' + esc(x.conf) : ''}</button>`).join(' ')}` : 'No changes yet: every combination follows the notebook. Open a combination, pick a level and use section 5.'}${noted.length ? ` · ${noted.length} note${noted.length > 1 ? 's' : ''} on unchanged choices` : ''}</p>
        <p class="small muted">Hypothetical re-tally of the notebook's own field-level outcomes. Nothing is re-matched, approved or written. Saved in this browser only.</p></div>
        <div class="vsum-a"><button class="btn sm" data-a="copy">Copy summary</button><button class="btn sm" data-a="csv">Download CSV</button><button class="btn sm" data-a="json">Download JSON</button><button class="btn sm" data-a="resetall" ${list.length || noted.length ? '' : 'disabled'}>Reset all</button></div></div>
      ${list.length ? `<table class="vtbl sm imp"><thead><tr><th>Combined impact (all 4,428 deals)</th><th class="r">Notebook</th><th class="r">Yours</th><th class="r">Δ</th></tr></thead><tbody>${impactRows(m, b, tot)}</tbody></table>
        ${m.blocked || m.guard ? `<p class="small vlim">${m.blocked ? `${n(m.blocked)} field choices marked Propose below Medium stay unproposed. ` : ''}${m.guard ? `${n(m.guard)} field choices marked Propose stay unproposed by a guardrail (no single candidate, parent not proposed, dates or hierarchy).` : ''}</p>` : ''}` : ''}</div>`;
  }
  function exportRows() {
    return M.P.flatMap(p => groupsOf(p).map(g => {
      const x = polOf(g), ch = changed(g), m = ch ? metrics({ [keyOf(p.id, g.j, g.k)]: x }) : M.base;
      return { id: p.id, level: LVL[g.j], subgroup: STS(g.st), deals: g.n, classification: p.cf, notebook_confidence: g.tier, notebook_decision: g.dec, your_confidence: x.conf, your_action: ACTS[x.act], changed: ch, note: x.note,
        fields_delta: m.fields - M.base.fields, campaign_coverage_delta: m.cov[0] - M.base.cov[0], adset_coverage_delta: m.cov[1] - M.base.cov[1], ad_coverage_delta: m.cov[2] - M.base.cov[2], full_hierarchy_delta: m.full - M.base.full };
    }));
  }
  function textSummary() {
    const pols = allPols(), m = metrics(pols), b = M.base, rows = exportRows().filter(r => r.changed || r.note);
    const pt = (a, d) => (100 * a / d).toFixed(1) + '%';
    const sg = r => (M.byId[r.id].grp[LVL.indexOf(r.level)].length > 1 ? ` (${r.subgroup})` : '');
    return ['Ads attribution: proposed changes to the notebook decisions, by level (hypothetical; nothing approved or written)', '',
      rows.length ? rows.map(r => `- ${r.id} · ${r.level}${sg(r)} (${r.deals} deals): notebook ${r.notebook_confidence} / ${r.notebook_decision} → mine ${r.your_confidence} / ${r.your_action}${r.changed ? ` [fields ${r.fields_delta >= 0 ? '+' : ''}${r.fields_delta}; coverage campaign ${r.campaign_coverage_delta >= 0 ? '+' : ''}${r.campaign_coverage_delta}, ad set ${r.adset_coverage_delta >= 0 ? '+' : ''}${r.adset_coverage_delta}, ad ${r.ad_coverage_delta >= 0 ? '+' : ''}${r.ad_coverage_delta}]` : ' [unchanged]'}${r.note ? ` — ${r.note}` : ''}`).join('\n') : '- No changes: I agree with the notebook on P01–P24 at every level.', '',
      'Combined impact (notebook → mine):',
      `- Proposed fields: ${b.fields} → ${m.fields} (High ${b.H} → ${m.H}, Medium ${b.M} → ${m.M})`,
      `- Coverage: campaign ${b.cov[0]} (${pt(b.cov[0], N)}) → ${m.cov[0]} (${pt(m.cov[0], N)}); ad set ${b.cov[1]} → ${m.cov[1]}; ad ${b.cov[2]} → ${m.cov[2]}; full hierarchy ${b.full} → ${m.full}`,
      `- Qualified with a campaign: ${b.q} → ${m.q}; won with a campaign: ${b.w} → ${m.w}; qualified / won with the full hierarchy: ${b.qf} / ${b.wf} → ${m.qf} / ${m.wf}`,
      `- Held (campaign / ad set / ad): ${b.held.join(' / ')} → ${m.held.join(' / ')}; unresolved: ${b.unres.join(' / ')} → ${m.unres.join(' / ')}; rejected: ${m.rej.join(' / ')}; deals affected: ${m.aff}`,
      '', 'Method: per-field outcomes from the review ledger, re-tallied by combination, level and subgroup. Each level is decided separately; a child is proposed only with its own consistent candidate under a proposed parent, and guardrails (dates, conflicts, hierarchy, no overwrite) are never overridden. Click ID and Referral URL keep the ledger outcome.'].join('\n');
  }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function csv(rows) { const ks = Object.keys(rows[0]); const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v); return [ks.join(',')].concat(rows.map(r => ks.map(k => q(r[k])).join(','))).join('\n'); }

  /* ================================================================ render */
  T.VAL = { render, _m: () => (model(), { M, state, metrics }) };
  function render(el, opt) {
    model();
    const P = M.P, X = T.data.exceptions, fams = T.data.families;
    const st = { open: null, lv: 0, contact: 'all', outcome: 'all', src: new Set(), rej: false };
    const rowHtml = opt.rowHtml;
    el.innerHTML = `<div class="vsum-host"></div>
      <div class="card tcard"><div class="pfilters"><span class="pf"><span class="pfl">Level</span><span class="seg-l"></span></span><span class="pf"><span class="pfl">Contact</span><span class="seg-c"></span></span><span class="pf"><span class="pfl">Decision</span><span class="seg-o"></span></span>
          <span class="pf"><span class="pfl">Evidence</span>${['P', 'G', 'N'].map(x => `<button class="chipbtn" data-src="${x}">${({ P: 'Pipedrive ID', G: 'GHL ID', N: 'Unique name' })[x]}</button>`).join('')}<button class="chipbtn" data-rej="1">Date rejected</button></span>
          <span class="pf vkey">${hasKey() ? '<span class="okc small">✓ private key loaded</span>' : '<label class="btn sm">Load private key…<input type="file" accept=".json" hidden></label>'}</span></div>
        <div class="pmatrix" role="table"></div>
        <details class="more"><summary>Rare exceptions: ${X.length} variants in ${fams.length} families (${n(X.reduce((a, p) => a + p.n, 0))} deals), secondary to P01–P24</summary><div class="more-body"><div class="fams"></div></div></details></div>`;
    const lvs = () => st.lv === 3 ? [0, 1, 2] : [st.lv];
    const jj = () => st.lv === 3 ? 0 : st.lv;
    const head = () => `<div class="pr ph" role="row"><span>#</span><span>Contact</span><span title="Pipedrive ID">PD</span><span title="GHL ID">GHL</span><span title="Campaign name on the deal">Name</span><span title="Candidate created after the deal">Date</span><span>Campaign evidence</span><span title="Candidates found: campaign / ad set / ad">Depth</span><span>${st.lv === 3 ? 'Campaign' : LVL[st.lv]} tier</span><span>${st.lv === 3 ? 'Campaign' : LVL[st.lv]} decision</span><span title="Fields proposed">Proposed to</span><span>Deals</span><span title="Won deals">Won</span></div>`;
    const decOk = p => st.outcome === 'all' || p.grp[jj()].some(g => st.outcome === 'prop' ? /^Proposed/.test(g.dec) : g.dec === st.outcome);
    const pass = p => (st.contact === 'all' || p.k.contact === st.contact) && decOk(p) && [...st.src].every(x => p.k.src.includes(x)) && (!st.rej || p.k.rej);
    const detail = p => `<div class="vdetail" data-d="${p.id}">${analytics(p, lvs())}${filters(p, lvs())}${examples(p, lvs())}${reasoning(p, lvs())}${control(p, lvs())}</div>`;
    const mark = p => { const c = groupsOf(p).filter(changed); if (!c.length) return ''; return `<span class="vmine" title="Your decisions">→ ${c.map(g => `${LVL[g.j]}: ${ACTS[polOf(g).act]}`).map(esc).join('; ')}</span>`; };
    const draw = () => {
      const list = P.filter(pass);
      el.querySelector('.pmatrix').innerHTML = head() + (list.map(p => rowHtml(p, mark(p), lvCells(p, jj())).replace('class="pr ', `class="pr ${st.open === p.id ? 'on ' : ''}${pChanged(p) ? 'mine ' : ''}`).replace('aria-expanded="false"', `aria-expanded="${st.open === p.id}"`) + (st.open === p.id ? detail(p) : '')).join('') || '<p class="muted" style="padding:.6rem">No combination matches these filters.</p>') +
        `<div class="pfoot muted small">${list.length} of ${P.length} combinations · ${n(list.reduce((a, p) => a + p.n, 0))} of ${n(N)} deals · ${st.lv === 3 ? 'all levels' : LVL[st.lv].toLowerCase() + ' level'} · click a row to open it</div>`;
      el.querySelector('.vsum-host').innerHTML = summary();
    };
    const famHtml = () => `<div class="fam fh"><span>Family</span><span>Campaign status</span><span>Decision</span><span>Variants</span><span>Deals</span></div>` + fams.map(f => `<details class="vfam"><summary class="fam"><span class="pid">${f.id}</span><span>${esc(f.status)}</span><span class="pdec ${DEC_CLS(f.outcome)}">${esc(f.outcome)}</span><span class="muted">${f.variants.length} variants</span><span><b>${n(f.n)}</b> <small class="muted">${AX.pct(f.n, N)}</small></span></summary>
      <ul class="vul small">${f.variants.map(id => X.find(x => x.id === id)).filter(Boolean).map(x => `<li><b>${x.id}</b> · ${n(x.n)} deals · ${esc(T.patSentence(x.k))}</li>`).join('')}</ul></details>`).join('');
    el.querySelector('.fams').innerHTML = famHtml();
    AX.seg(el.querySelector('.seg-l'), [['0', 'Campaign'], ['1', 'Ad set'], ['2', 'Ad'], ['3', 'All levels']], String(st.lv), v => { st.lv = +v; draw(); });
    const segL = () => el.querySelectorAll('.seg-l button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === String(st.lv) ? 'true' : 'false'));
    AX.seg(el.querySelector('.seg-c'), [['all', 'All'], ['d1', '≤ 1 day'], ['late', '> 1 day'], ['first', 'Deal first'], ['none', 'None']], 'all', v => { st.contact = v; draw(); });
    AX.seg(el.querySelector('.seg-o'), [['all', 'All'], ['prop', 'Proposed'], ['Hold', 'Hold'], ['Unresolved', 'Unresolved']], 'all', v => { st.outcome = v; draw(); });
    const gOf = key => { const [pid, j, k] = key.split('|'); return M.byId[pid].grp[+j].find(g => g.k === k); };
    const set = (key, k, v) => { const g = gOf(key), d = decs(), cur = polOf(g); d[key] = Object.assign(cur, { [k]: v }); if (d[key].conf === g.tier && d[key].act === g.bAct && !d[key].note) delete d[key]; save(); };
    const redrawOpen = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
    el.addEventListener('click', e => {
      const ch = e.target.closest('.pfilters .chipbtn');
      if (ch) { if (ch.dataset.src) { st.src.has(ch.dataset.src) ? st.src.delete(ch.dataset.src) : st.src.add(ch.dataset.src); ch.classList.toggle('on'); } if (ch.dataset.rej) { st.rej = !st.rej; ch.classList.toggle('on'); } return draw(); }
      const o = e.target.closest('[data-open]');
      if (o) { st.open = o.dataset.open; if (o.dataset.lv != null) { st.lv = +o.dataset.lv; segL(); } draw(); const r = el.querySelector(`.pr[data-p="${st.open}"]`); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const a = e.target.closest('[data-a]');
      if (a) {
        const k = a.dataset.a;
        if (k === 'reset1') { delete decs()[a.closest('tr').dataset.key]; save(); return redrawOpen(); }
        if (k === 'resetall') { if (!confirm('Reset all your decisions to the notebook baseline?')) return; DEC = {}; save(); return redrawOpen(); }
        if (k === 'copy') { navigator.clipboard.writeText(textSummary()).then(() => { a.textContent = 'Copied'; setTimeout(() => { a.textContent = 'Copy summary'; }, 1200); }); return; }
        if (k === 'csv') return download('ads-attribution-my-decisions.csv', csv(exportRows()), 'text/csv');
        if (k === 'json') return download('ads-attribution-my-decisions.json', JSON.stringify({ note: 'Hypothetical review of the notebook decisions, by level; nothing approved or written.', summary: textSummary(), choices: exportRows() }, null, 1), 'application/json');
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
