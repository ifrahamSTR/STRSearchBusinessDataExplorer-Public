/* Tutorial rule replay. A line-by-line port of the notebook's decision rules (4 recover_ids, 5.12 campaign
   consolidation, 5.13 confidence, 5.15-5.16 restricted ad set / ad search, 5.18 audit, 5.20 click + referral
   consolidation, 6.1 tiers, 6.2 proposal guardrails). It reads each deal's ORIGINAL inputs from the tutorial
   data and must reproduce the notebook's actual outcome; tut_validate.mjs checks every deal at build time
   and the tutorial re-checks the published examples in the browser.
   Options turn rules off for hypothetical experiments; with no options the result is the notebook's.
   Option contactOrigin (an explicitly labelled ALTERNATIVE, never the baseline): when stronger deal-level evidence is not
   available, attribution may rest on the contact the deal came from. (a) ID + name agreement from a contact older than the
   window stays Medium and is labelled "Contact origin"; (b) the contact's own ad set / ad IDs (same landing record as the
   accepted campaign) are no longer held for the contact's age. Conflicts, creation-date checks, hierarchy checks, existing
   fields and the Click ID / Referral URL rules are untouched. */
(function (root) {
  'use strict';

  function make(refs, TS) {
    const adsetParent = i => refs.adset[i][2];          // ad set -> campaign index
    const adParent = i => refs.ad[i][2];                 // ad -> ad set index
    const adCampaign = i => adsetParent(adParent(i));
    const adsetsOf = c => { const o = []; for (let i = 0; i < refs.adset.length; i++) if (adsetParent(i) === c) o.push(i); return o; };
    const adsOf = s => { const o = []; for (let i = 0; i < refs.ad.length; i++) if (adParent(i) === s) o.push(i); return o; };
    const created = (kind, i) => i == null ? null : (TS[kind === 'campaign' ? 'camp' : kind][i] || null);
    const vals = o => Object.values(o || {}).filter(v => v != null);
    const uniq = a => [...new Set(a)];

    /* Section 4 recover_ids: recognised IDs by source field + parent IDs derived from children; a field with
       several distinct IDs is a conflict and resolves to nothing. */
    function recover(ev) {
      const e = { campaign: Object.assign({}, ev && ev.campaign), adset: Object.assign({}, ev && ev.adset), ad: Object.assign({}, ev && ev.ad) };
      for (const k in e) for (const s in e[k]) if (e[k][s] == null) delete e[k][s];
      uniq(vals(e.ad)).forEach(a => { e.adset['ad_parent:' + a] = adParent(a); e.campaign['ad_parent:' + a] = adCampaign(a); });
      uniq(vals(e.adset)).forEach(s => { e.campaign['adset_parent:' + s] = adsetParent(s); });
      const res = {}, conflicts = [];
      for (const f of ['campaign', 'adset', 'ad']) {
        const c = uniq(vals(e[f]));
        res[f] = c.length === 1 ? c[0] : null;
        if (c.length > 1) conflicts.push(f);
      }
      return { ev: e, res, conflict: conflicts.length > 0, conflictFields: conflicts };
    }

    function run(R, opt) {
      opt = opt || {};
      const W = opt.window == null ? 1 : opt.window;
      const out = { opt, steps: {} };
      const dealT = R.t;
      const g = opt.dropGhl ? null : R.g;

      /* -- identity + timing (3, 5.7) */
      const days = g && g.t && dealT ? (Date.parse(dealT) - Date.parse(g.t)) / 86400000 : null;
      const within = days != null && days >= 0 && days <= W;
      out.days = days; out.within = within; out.contact = !!g;

      /* -- recognised IDs on each system (4, 5.5) */
      const P = recover(opt.dropPd ? {} : R.pd.ev);
      const Gr = g ? recover(g.ev) : null;
      if (Gr && opt.inject != null) {        // experiment: the contact's URL also carries another campaign's ID
        Gr.ev.campaign['injected'] = opt.inject;
        const c = uniq(vals(Gr.ev.campaign));
        Gr.res.campaign = c.length === 1 ? c[0] : null;
        if (c.length > 1) { Gr.conflict = true; Gr.conflictFields = uniq(Gr.conflictFields.concat('campaign')); }
      }
      out.P = P; out.G = Gr;
      const gConflict = Gr ? Gr.conflict : null;

      /* -- exact / historical name (5.8-5.10): only names mapping to ONE campaign are kept */
      const nameIds = (R.nm.c && R.nm.c[1]) || [];
      const alias = opt.dropName ? null : (nameIds.length === 1 ? nameIds[0] : null);
      out.nameIds = nameIds; out.alias = alias;

      /* -- 5.11-5.12 temporal validation + consolidation */
      const raw = { Pipedrive: !P.conflict ? P.res.campaign : null, GHL: Gr && gConflict === false ? Gr.res.campaign : null, 'Exact name': alias };
      const evidence = {}, rejected = {};
      for (const src of ['Pipedrive', 'GHL', 'Exact name']) {
        const id = raw[src];
        if (id == null) continue;
        const c = created('campaign', id);
        if (!opt.noTemporal && c && c > dealT) { rejected[src] = id; continue; }
        if (opt.noTemporal || (c && c <= dealT)) evidence[src] = id;
      }
      const internal = P.conflict || gConflict === true;
      const cands = uniq(Object.values(evidence));
      let cs, cc = null;
      if (internal) cs = 'Internal ID conflict - review';
      else if (cands.length > 1) cs = 'Cross-source conflict - review';
      else if (cands.length === 0) cs = 'Unresolved';
      else {
        cc = cands[0];
        cs = 'Pipedrive' in evidence ? 'Direct Pipedrive evidence' : ('GHL' in evidence && 'Exact name' in evidence) ? 'GHL and name agreement'
          : 'GHL' in evidence ? 'GHL evidence only' : 'Exact name evidence only';
      }
      out.raw = raw; out.evidence = evidence; out.rejected = rejected; out.internal = internal;
      out.cs = cs; out.cc = cc;

      /* -- 5.13 confidence (later rules override earlier ones, exactly as the notebook assigns them) */
      const dateConflict = Object.keys(rejected).length > 0;
      let cf = 'Unresolved';
      if (cs === 'Exact name evidence only') cf = 'Review - exact name only';
      if (cs === 'GHL evidence only') cf = 'Review - GHL only';
      if (cs === 'GHL evidence only' && within) cf = 'Medium - GHL ID within 1 day';
      if (cs === 'GHL and name agreement') cf = 'Medium - GHL and name agreement';
      if (cs === 'GHL and name agreement' && within) cf = 'High - GHL, name and timing';
      /* contact origin: the contact existed before the deal, outside the window; ID and the deal's own campaign name agree */
      const origin = !!opt.contactOrigin && cs === 'GHL and name agreement' && days != null && days > W;
      if (origin) cf = 'Medium - Contact origin (GHL ID + name)';
      if (cs === 'Direct Pipedrive evidence') cf = 'High - direct Pipedrive ID';
      if (dateConflict && cc != null) cf = 'Review - rejected temporal evidence';
      if (/conflict/i.test(cs)) cf = 'Review - ID conflict';
      out.cf = cf;

      /* -- 5.15 ad set: search only inside the recovered campaign */
      const restrict = !opt.noHierarchy;
      const pick = (map, parent) => {
        if (!map) return null;
        if (!restrict) { const all = uniq([].concat(...Object.values(map[1]))); return all.length ? all : null; }
        const m = map[1][parent];
        return m && m.length ? m : null;
      };
      function child(kind, parentOk, parent, ev, validSet) {
        if (!parentOk) return { status: kind === 'adset' ? 'Campaign unresolved' : 'Parent unresolved', id: null, ev: {}, cands: [] };
        const keys = Object.keys(ev);
        if (!keys.length) return { status: 'Unresolved', id: null, ev, cands: [] };
        let c = validSet.slice();
        keys.forEach(k => { c = c.filter(x => ev[k].includes(x)); });
        const status = c.length === 0 ? 'Conflicting evidence - review' : c.length > 1 ? 'Ambiguous - review'
          : 'Pipedrive ID' in ev ? 'Direct Pipedrive ID' : 'GHL ID' in ev ? 'GHL ID evidence' : 'Name-based recovery';
        return { status, id: c.length === 1 ? c[0] : null, ev, cands: c };
      }
      const sev = {};
      if (cc != null) {
        if (P.res.adset != null) sev['Pipedrive ID'] = [P.res.adset];
        if (Gr && Gr.res.adset != null) sev['GHL ID'] = [Gr.res.adset];
        const kw = opt.dropName ? null : pick(R.nm.kw, cc);
        if (kw) sev['Pipedrive name'] = kw;
        if (!opt.dropName && Gr && Gr.res.campaign != null && Gr.res.campaign === cc && within) {
          const t = pick(R.nm.term, cc);
          if (t) sev['GHL name'] = t;
        }
      }
      const S = child('adset', cc != null, cc, sev, cc != null ? (restrict ? adsetsOf(cc) : refs.adset.map((_, i) => i)) : []);
      out.S = S;

      /* -- 5.16 ad: search only inside the recovered ad set */
      const aev = {};
      const sc = S.id;
      if (sc != null && cc != null) {
        if (P.res.ad != null && !P.conflict) aev['Pipedrive ID'] = [P.res.ad];
        if (Gr && Gr.res.ad != null && gConflict === false) aev['GHL ID'] = [Gr.res.ad];
        const cp = opt.dropName ? null : pick(R.nm.cp, sc);
        if (cp) aev['Pipedrive name'] = cp;
        if (!opt.dropName && Gr && Gr.res.adset != null && Gr.res.adset === sc && within && gConflict === false) {
          const t = pick(R.nm.cg, sc);
          if (t) aev['GHL name'] = t;
        }
      }
      const Ad = child('ad', sc != null && cc != null, sc, aev, sc != null ? (restrict ? adsOf(sc) : refs.ad.map((_, i) => i)) : []);
      out.A = Ad;

      /* -- 5.18 hierarchy + creation-date audit */
      const c_ = cc, s_ = S.id, a_ = Ad.id;
      out.hc = (s_ != null && c_ !== adsetParent(s_)) || (a_ != null && s_ !== adParent(a_)) || (a_ != null && c_ !== adCampaign(a_));
      out.dc = [['campaign', c_], ['adset', s_], ['ad', a_]].map(([k, i]) => { const t = created(k, i); return i != null && !!t && t > dealT; });

      /* -- 5.20 click ID + referral URL consolidation */
      const pdClickRaw = opt.dropPd ? null : (R.pd.ck && R.pd.ck.k), pdUrlClick = opt.dropPd ? null : (R.pd.uck && R.pd.uck.k);
      const pdClickConflict = !!(pdClickRaw && pdUrlClick && pdClickRaw !== pdUrlClick);
      const pdClick = pdClickConflict ? null : (pdClickRaw || pdUrlClick || null);
      const gClick = g && g.ck ? g.ck.k : null;
      const crossClick = !!(pdClick && gClick && pdClick !== gClick);
      const ckc = pdClickConflict || crossClick || !!(g && g.ckc);
      const ck = ckc ? null : (pdClick || gClick);
      let cks = 'Unresolved';
      if (gClick) cks = 'GHL';
      if (pdClick) cks = 'Pipedrive';
      if (pdClick && gClick && pdClick === gClick) cks = 'Both agree';
      if (ckc) cks = 'Conflict - review';
      const isHttp = u => u != null && /^https?$/.test(R.urls[u].s || '');
      const pdUrl = opt.dropPd ? null : (R.pd.ru ? R.pd.ru.u : null);
      const gUrl = g && g.ru && isHttp(g.ru.u) ? g.ru.u : null;
      const rfc = pdUrl != null && gUrl != null && pdUrl !== gUrl;
      const rf = rfc ? null : (pdUrl != null ? pdUrl : gUrl);
      let rfs = 'Unresolved';
      if (gUrl != null) rfs = 'GHL';
      if (pdUrl != null) rfs = 'Pipedrive';
      if (pdUrl != null && pdUrl === gUrl) rfs = 'Both agree';
      if (rfc) rfs = 'Conflict - review';
      Object.assign(out, { ck, cks, ckc, rf, rfs, rfc, pdClick, gClick, pdUrl, gUrl });

      /* -- 6.1 tiers */
      const ctier = cf.split(' - ')[0];
      /* contact origin, child IDs: the contact's own landing record names the accepted campaign, was created before the deal
         (days >= 0) and holds no ID conflict: its ad set / ad IDs describe the same interaction, so the contact's age
         no longer holds them (they are Medium, labelled Contact origin) */
      const sameContact = !!opt.contactOrigin && !!Gr && gConflict === false && cc != null && Gr.res.campaign === cc && days != null && days >= 0;
      const viaOrigin = [false, false, false, false, false];
      const childTier = (st, parentTier, available, slot) => {
        let t = 'Unresolved';
        if (available) t = 'Review';
        if (available && ['High', 'Medium'].includes(parentTier) && st === 'GHL ID evidence' && within) t = 'Medium';
        if (available && ['High', 'Medium'].includes(parentTier) && st === 'GHL ID evidence' && !within && sameContact) { t = 'Medium'; viaOrigin[slot] = true; }
        if (available && ['High', 'Medium'].includes(parentTier) && st === 'Direct Pipedrive ID') t = 'Medium';
        if (available && parentTier === 'High' && st === 'Direct Pipedrive ID') t = 'High';
        if (/conflict|ambiguous/i.test(st)) t = 'Review';
        return t;
      };
      const stier = childTier(S.status, ctier, S.id != null, 1);
      const atier = childTier(Ad.status, stier, Ad.id != null, 2);
      viaOrigin[0] = origin;
      out.basis = viaOrigin.map(b => b ? 'Contact origin' : null);   // which fields owe their tier to the contact-origin rule
      const linkTier = (available, src) => {
        let t = 'Unresolved';
        if (available) t = 'Review';
        if (available && src === 'GHL' && within && ['High', 'Medium'].includes(ctier)) t = 'Medium';
        if (available && ['Pipedrive', 'Both agree'].includes(src)) t = 'High';
        if (src === 'Conflict - review') t = 'Review';
        return t;
      };
      out.tier = [ctier, stier, atier, linkTier(ck != null, cks), linkTier(rf != null, rfs)];

      /* -- 6.2 missing-field-only proposal with guardrails */
      const ex = R.ex;
      const cand = [cc, S.id, Ad.id, ck, rf];
      const src = [cs, S.status, Ad.status, cks, rfs];
      const effective = { campaign: null, adset: null, ad: null, click: ex[3] ? '__existing' : null, referral: ex[4] ? (R.pd.f['Referral URL'] ? R.pd.f['Referral URL'].u : '__existing') : null };
      const dateOk = (kind, i) => { const t = created(kind, i); return !!t && t <= dealT; };
      const proposed = new Set();
      const led = [], tiers = out.tier;
      const F = ['campaign', 'adset', 'ad', 'click', 'referral'];
      for (let k = 0; k < 5; k++) {
        const obj = F[k], nw = cand[k], tier = tiers[k];
        let status = 'Hold', reason = 'Insufficient confidence';
        if (ex[k]) {
          status = 'Preserve existing'; reason = 'Existing value populated; no overwrite';
          if (nw != null && obj === 'referral' && effective.referral !== nw) reason = 'Existing value differs from candidate';
        } else if (nw == null) {
          status = tier === 'Unresolved' ? 'Unresolved' : 'Hold';
          reason = tier === 'Unresolved' ? 'No candidate' : 'Conflict or ambiguous evidence';
        } else if (tier === 'High' || tier === 'Medium') {
          reason = null;
          if (obj === 'campaign' || obj === 'adset' || obj === 'ad') {
            if (out.hc) reason = 'Existing or candidate hierarchy conflict / unknown existing ID';
            else if (obj === 'campaign' && !(opt.noTemporal || dateOk('campaign', nw))) reason = 'Campaign date unverified';
            else if (obj === 'adset') {
              if (effective.campaign !== adsetParent(nw)) reason = 'Compatible campaign not available';
              else if (!created('adset', nw)) {
                const ch = cand[2];
                if (!(ch != null && adParent(ch) === nw && (opt.noTemporal || dateOk('ad', ch)) && ['High', 'Medium'].includes(tiers[2])))
                  reason = 'Missing Ad Set creation date; no qualifying dated child';
              } else if (!(opt.noTemporal || dateOk('adset', nw))) reason = 'Ad Set created after deal or date unavailable';
            } else if (obj === 'ad') {
              if (!(effective.campaign === adCampaign(nw) && effective.adset === adParent(nw))) reason = 'Compatible campaign and ad set not available';
              else if (!(opt.noTemporal || dateOk('ad', nw))) reason = 'Ad date unverified';
            }
          } else {
            if (src[k] === 'GHL') {
              if (!(g && days != null && days >= 0 && days <= W && g.meta && effective.campaign != null && Gr && Gr.res.campaign === effective.campaign))
                reason = 'GHL paid interaction not sufficiently corroborated';
            }
            if (reason == null && ckc) reason = 'Click evidence conflict';
            const url = obj === 'click' ? (ex[4] ? (R.pd.f['Referral URL'] ? R.pd.f['Referral URL'].u : null) : rf) : nw;
            const clk = obj === 'click' ? nw : (effective.click || ck);
            if (reason == null && url != null) {
              const U = R.urls[url];
              if (!U.valid) reason = 'Invalid landing URL';
              else {
                const uc = uniq(U.ck);
                if (uc.length > 1 || (clk && uc.length && !uc.includes(clk))) reason = 'Click ID disagrees with landing URL';
                const ur = recover(U.ev);
                if (ur.conflict || ['campaign', 'adset', 'ad'].some(f => ur.res[f] != null && effective[f] != null && ur.res[f] !== effective[f]))
                  reason = 'Landing URL conflicts with advertising hierarchy';
              }
            }
          }
          if (reason == null) {
            status = 'Proposed ' + tier; reason = 'Missing field; passes proposal rules; pending approval';
            effective[obj] = nw; proposed.add(obj);
          }
        }
        let group = tier;
        if (obj !== 'campaign' && proposed.has(obj)) {
          const parents = obj === 'ad' ? ['campaign', 'adset'] : ['campaign'];
          if (parents.some(p => proposed.has(p) && tiers[F.indexOf(p)] === 'Medium')) { group = 'Medium'; status = 'Proposed Medium'; }
        }
        led.push([status, reason, group]);
      }
      out.led = led;
      out.cand = cand;
      return out;
    }

    /* Compare a replay with the notebook's recorded outcome. Returns a list of mismatching keys. */
    function parity(R, o) {
      const a = R.act, bad = [];
      const eq = (k, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) bad.push(k); };
      eq('campaign status', o.cs, a.cs); eq('confidence', o.cf, a.cf); eq('ad set status', o.S.status, a.ss); eq('ad status', o.A.status, a.as);
      eq('candidates', o.cand.slice(0, 3), a.cand); eq('hierarchy conflict', o.hc, a.hc); eq('date conflicts', o.dc, a.dc);
      eq('click source', o.cks, a.cks); eq('referral source', o.rfs, a.rfs); eq('click conflict', o.ckc, a.ckc); eq('referral conflict', o.rfc, a.rfc);
      eq('tiers', o.tier, a.tier); eq('decisions', o.led, a.led); eq('Pipedrive ID conflict', o.P.conflict, a.pdc);
      if (R.g) eq('GHL ID conflict', o.G.conflict, a.gc);
      return bad;
    }

    return { run, parity, recover, adsetParent, adParent, adCampaign, created };
  }

  /* Population-level policies: the same rules re-run on every deal with one assumption changed (build time,
     tut_validate.mjs). Results are hypothetical and always shown next to the notebook's. */
  make.POLICIES = [
    { k: 'nb', t: 'Notebook rules', o: {}, d: 'The rules as run in the notebook (§6.2). Must equal the review ledger.' },
    { k: 'co', t: 'Contact Origin', o: { contactOrigin: true }, d: 'Alternative basis when no stronger deal-level evidence exists: an older contact whose ID and name agree stays Medium (“Contact origin”), and that contact\'s own ad set and ad IDs follow the accepted campaign instead of being held for the contact\'s age. Conflicts, dates, hierarchy, existing fields and the Click ID / Referral URL rules are unchanged.' },
    { k: 'w7', t: '7-day contact window', o: { window: 7 }, d: 'Contact evidence counts as this deal\'s click if the contact is up to 7 days older than the deal (notebook: 1 day).' },
    { k: 'w30', t: '30-day contact window', o: { window: 30 }, d: 'As above with 30 days.' },
    { k: 'wany', t: 'Any contact age', o: { window: 3650 }, d: 'Timing ignored: any earlier contact counts as this deal\'s click.' },
    { k: 'notime', t: 'No date validation', o: { noTemporal: true }, d: 'Candidates created after the deal (or with no creation date) are no longer rejected or held for dates.' },
    { k: 'noname', t: 'No name matching', o: { dropName: true }, d: 'Only IDs count: exact campaign / ad set / ad names are ignored.' },
    { k: 'noghl', t: 'Without GHL', o: { dropGhl: true }, d: 'As if the deal could not be joined to a GHL contact: Pipedrive fields and names only.' },
    { k: 'nopd', t: 'Without Pipedrive IDs', o: { dropPd: true }, d: 'Ignores IDs found on the deal itself (Keyword IDs, referral URL parameters).' },
    { k: 'nohier', t: 'Global name search', o: { noHierarchy: true }, d: 'Ad set and ad names searched across all campaigns instead of inside the recovered parent.' },
  ];
  root.ADS_TUT_ENGINE = make;
})(typeof window !== 'undefined' ? window : globalThis);
