/* Scenario engine. Every deal x field carries an "entry level": the strictest notebook scenario in which
   the value is connected (0 = already in Pipedrive ... 4 = all consistent candidates, 5 = review-only
   suggestion, 6 = never). The six notebook scenarios are nested, so a value is connected in scenario s when
   entry <= s; S5's extra values are suggestions, never accepted IDs. Nothing here re-runs matching: entry
   levels are read from the snapshot's decisions (build_ads.py). */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, C = AX.C, F = AX.FIELDS;
  const rows = D.deals;
  const basisOf = s => D.codes.basis[D.codes.status[s]] || 'miss';

  const M = AX.M = {};
  M.e = (i, f) => rows[i][C['e_' + f]];
  M.conn = (i, f, s) => rows[i][C['e_' + f]] <= Math.min(s, 4);
  M.sugg = (i, f, s) => s >= 5 && rows[i][C['e_' + f]] === 5;
  M.level = (i, s) => {
    const r = rows[i], t = Math.min(s, 4);
    const c = r[C.e_campaign] <= t, a = r[C.e_adset] <= t, d = r[C.e_ad] <= t;
    if (c && a && d) return 'full';
    if (c && a) return 'cas';
    if (c) return 'camp';
    if (r[C.e_click] <= t || r[C.e_referral] <= t) return 'clk';
    return 'none';
  };
  M.anySugg = (i, s) => s >= 5 && F.some(f => rows[i][C['e_' + f]] === 5);
  /** Evidence basis of the value (connected or not). */
  M.basis = (i, f) => {
    const r = rows[i], e = r[C['e_' + f]];
    if (e === 0) return 'pd';
    if (e === 5) return 'sugg';
    return basisOf(r[C['st_' + f]]);
  };
  /** State of a field in scenario s, for colouring: connected entry, held, suggestion, ambiguous, missing. */
  M.state = (i, f, s) => {
    const e = rows[i][C['e_' + f]];
    if (e <= Math.min(s, 4)) return 'e' + e;
    if (e === 5) return 'sugg';
    if (e <= 4) return 'held';
    return basisOf(rows[i][C['st_' + f]]) === 'amb' ? 'amb' : 'miss';
  };
  M.status = (i, f) => D.codes.status[rows[i][C['st_' + f]]];
  M.reason = (i, f) => D.codes.reason[rows[i][C['re_' + f]]];
  M.tier = (i, f) => D.codes.tier[rows[i][C['ti_' + f]]];
  M.decision = (i, f) => D.codes.decision[rows[i][C['de_' + f]]];
  M.conf = i => D.codes.conf[rows[i][C.conf]];
  M.val = (i, f) => f === 'campaign' ? rows[i][C.v_campaign] : f === 'adset' ? rows[i][C.v_adset] : f === 'ad' ? rows[i][C.v_ad] : -1;

  /* ------------------------------------------------------------ scenario summaries (memoised) */
  const cache = {};
  M.summary = s => {
    if (cache[s]) return cache[s];
    const S = { s, levels: {}, levelsWon: {}, levelsQual: {}, suggDeals: 0, fields: {}, camp: new Map(), campWon: new Map(), campSugg: 0, campSuggWon: 0,
      wonValue: 0, wonValueTraced: 0, month: {} };
    AX.LEVELS.forEach(l => { S.levels[l.k] = 0; S.levelsWon[l.k] = 0; S.levelsQual[l.k] = 0; });
    F.forEach(f => { S.fields[f] = { conn: 0, byEntry: [0, 0, 0, 0, 0, 0, 0], byBasis: {} }; });
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], lv = M.level(i, s);
      S.levels[lv]++;
      if (r[C.won]) { S.levelsWon[lv]++; S.wonValue += r[C.value]; if (lv !== 'none' && lv !== 'clk') S.wonValueTraced += r[C.value]; }
      if (r[C.qual]) S.levelsQual[lv]++;
      if (M.anySugg(i, s)) S.suggDeals++;
      F.forEach(f => {
        const e = r[C['e_' + f]], fs = S.fields[f];
        if (e <= Math.min(s, 4) || (s >= 5 && e === 5)) {
          fs.byEntry[e]++;
          if (e <= 4) fs.conn++;
          const b = M.basis(i, f); fs.byBasis[b] = (fs.byBasis[b] || 0) + 1;
        }
      });
      const mo = r[C.month];
      const mm = S.month[mo] = S.month[mo] || { n: 0, camp: 0, full: 0, won: 0, wonCamp: 0 };
      mm.n++; if (lv === 'full' || lv === 'cas' || lv === 'camp') mm.camp++; if (lv === 'full') mm.full++;
      if (r[C.won]) { mm.won++; if (lv === 'full' || lv === 'cas' || lv === 'camp') mm.wonCamp++; }
      if (r[C.e_campaign] <= Math.min(s, 4)) {
        const c = r[C.v_campaign];
        S.camp.set(c, (S.camp.get(c) || 0) + 1);
        if (r[C.won]) S.campWon.set(c, (S.campWon.get(c) || 0) + 1);
      } else if (s >= 5 && r[C.e_campaign] === 5) { S.campSugg++; if (r[C.won]) S.campSuggWon++; }
    }
    S.traced = S.levels.full + S.levels.cas + S.levels.camp;
    return (cache[s] = S);
  };

  /* ------------------------------------------------------------ comparisons */
  /** Transition matrix of path levels: rows = comparison scenario, cols = selected scenario. */
  M.transitions = (a, b) => {
    const K = AX.LEVELS.map(l => l.k), m = K.map(() => K.map(() => 0)), ids = K.map(() => K.map(() => []));
    for (let i = 0; i < rows.length; i++) {
      const x = K.indexOf(M.level(i, a)), y = K.indexOf(M.level(i, b));
      m[x][y]++; ids[x][y].push(i);
    }
    return { m, ids };
  };
  /** Field-level gains / losses going from scenario a (comparison) to b (selected). */
  M.fieldDiff = (a, b) => {
    const out = {};
    F.forEach(f => { out[f] = { gain: 0, loss: 0 }; });
    for (let i = 0; i < rows.length; i++) {
      F.forEach(f => {
        const x = M.conn(i, f, a), y = M.conn(i, f, b);
        if (y && !x) out[f].gain++; else if (x && !y) out[f].loss++;
      });
    }
    return out;
  };
  M.change = (i, a, b) => {
    let g = 0, l = 0;
    F.forEach(f => { const x = M.conn(i, f, a), y = M.conn(i, f, b); if (y && !x) g++; else if (x && !y) l++; });
    return g && l ? 'mixed' : g ? 'gain' : l ? 'loss' : 'same';
  };

  /* ------------------------------------------------------------ rules behind each scenario step */
  M.RULES = [
    { k: 1, label: 'Admit the High approval group', detail: 'Direct Pipedrive IDs, or GHL ID + name + contact within one day; children only with a High parent.' },
    { k: 2, label: 'Admit the Medium approval group', detail: 'GHL ID within one day of the deal, or GHL + name agreement; children of a Medium parent stay Medium.' },
    { k: 3, label: 'Switch off the 6.2 proposal guardrails', detail: 'Keep High / Medium-tier candidates that failed a guardrail: uncorroborated GHL click / URL, invalid landing URL, undated ad set.' },
    { k: 4, label: 'Admit Review-tier candidates', detail: 'Name-only campaign matches, GHL evidence outside the one-day window, rejected-date evidence and the children of Review parents.' },
    { k: 5, label: 'Show review-only suggestions', detail: 'Fuzzy name suggestions (≥ 80% similarity) and bottom-up proposals. Shown as possibilities, never as accepted IDs.' },
  ];
  M.CONSTANT_RULES = [
    'Existing Pipedrive values are never overwritten.',
    'A child (ad set, ad) needs a compatible parent; no forced assignment on conflicts.',
    'Conflicting or ambiguous evidence is never assigned in any scenario.',
    'Denominator: the 4,428 deals in the working paid-Meta population.',
  ];
  /** For the step between scenarios a and b: per rule, per field counts, plus the detail breakdown. */
  M.attribution = (a, b) => {
    const lo = Math.min(a, b), hi = Math.max(a, b), sign = b >= a ? 1 : -1;
    const out = M.RULES.map(r => ({ ...r, on: { a: a >= r.k, b: b >= r.k }, changes: r.k > lo && r.k <= hi, perField: {}, by: new Map(), total: 0 }));
    for (let i = 0; i < rows.length; i++) {
      F.forEach(f => {
        const e = rows[i][C['e_' + f]];
        if (e > lo && e <= hi && e >= 1 && e <= 5) {
          const R = out[e - 1];
          R.perField[f] = (R.perField[f] || 0) + sign;
          R.total += sign;
          let key;
          if (e === 3) key = AX.FL[f] + ': ' + M.reason(i, f);
          else if (e === 4) key = f === 'campaign' ? 'Campaign: ' + M.conf(i).replace(/^Review - /, '') : AX.FL[f] + ': ' + M.status(i, f);
          else if (e === 5) key = AX.FL[f] + ': ' + ((rows[i][C.fuzzy] & ({ campaign: 1, adset: 2, ad: 4 }[f])) ? 'fuzzy suggestion' : 'bottom-up proposal');
          if (key) R.by.set(key, (R.by.get(key) || 0) + 1);
        }
      });
    }
    return out;
  };

  /* ------------------------------------------------------------ parity with the notebook (QA hook) */
  AX.parity = () => {
    const NB = D.NB, res = [];
    const t = (name, got, want) => res.push({ name, got, want, ok: JSON.stringify(got) === JSON.stringify(want) });
    const pf = D.pd_field;
    F.forEach(f => {
      const cov = NB.coverage[pf[f]];
      const s1 = M.summary(1).fields[f].conn, s2 = M.summary(2).fields[f].conn, s0 = M.summary(0).fields[f].conn;
      t(f + ' before', s0, cov[0]);
      t(f + ' high only', s1, cov[0] + cov[2]);
      t(f + ' high+medium', s2, cov[0] + cov[2] + cov[3]);
    });
    t('campaign candidates', M.summary(4).fields.campaign.conn, NB.consolidated['Campaign ID']);
    t('ad set candidates', M.summary(4).fields.adset.conn, NB.consolidated['Ad Set ID']);
    t('ad candidates', M.summary(4).fields.ad.conn, NB.consolidated['Ad ID']);
    t('click candidates', M.summary(4).fields.click.conn, NB.consolidated['Click ID']);
    t('deals with a proposal', (() => { let n = 0; for (let i = 0; i < rows.length; i++) if (F.some(f => { const e = rows[i][C['e_' + f]]; return e === 1 || e === 2; })) n++; return n; })(), NB.proposal.deals);
    t('proposed fields', F.reduce((s, f) => s + M.summary(2).fields[f].byEntry[1] + M.summary(2).fields[f].byEntry[2], 0), NB.proposal.fields);
    for (let s = 0; s <= 5; s++) t('levels sum S' + s, Object.values(M.summary(s).levels).reduce((a, b) => a + b, 0), AX.N);
    t('matched to GHL', rows.filter(r => r[C.ghl]).length, NB.identity.unique_email);
    return { ok: res.every(r => r.ok), n: res.length, failed: res.filter(r => !r.ok) };
  };
})();
