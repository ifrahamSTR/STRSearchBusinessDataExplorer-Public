/* Tutorial record viewer: one reusable component that replays a deal through the notebook's steps.
   GHL contact (left) | Meta objects (centre: what we are trying to identify) | Pipedrive deal (right).
   Every highlight, line and sentence is generated from the rule replay (tut-engine.js) of that deal. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D;
  const T = AX.TUT = AX.TUT || {};
  const esc = AX.esc;

  /* ---------------------------------------------------------------- vocabulary */
  T.STATES = {
    obs: ['Observed', 'Read directly from a field or URL parameter on this record.'],
    inf: ['Inferred', 'Derived: through the contact (e-mail match) or from a parent / child ID.'],
    name: ['Name match', 'A name that matches a Meta object. Names can be reused.'],
    miss: ['Missing', 'The field is empty or the evidence does not exist.'],
    conf: ['Conflicting', 'Sources disagree, or a name fits several objects.'],
    rej: ['Rejected', 'Failed a rule (e.g. created after the deal), so it is discarded.'],
    prop: ['Proposed', 'Would be added to Pipedrive, pending approval. Nothing is written.'],
    held: ['Held', 'A candidate exists but does not pass the rules; kept for review.'],
  };
  T.stateChip = k => `<span class="tst ${k}"><i></i>${T.STATES[k][0]}</span>`;
  T.legend = () => `<div class="tlegend">${Object.keys(T.STATES).map(k => `<span title="${esc(T.STATES[k][1])}">${T.stateChip(k)}</span>`).join('')}</div>`;

  T.STEPS = [
    { k: 'record', t: 'What is recorded', s: '§3 · 5.1', short: 'Record' },
    { k: 'urls', t: 'Read the URLs', s: '§4 · 5.5', short: 'URLs' },
    { k: 'match', t: 'Match the person', s: '§3 · 5.7', short: 'Person' },
    { k: 'ids', t: 'Recognise IDs', s: '§4 recover_ids', short: 'IDs' },
    { k: 'parents', t: 'Climb the hierarchy', s: '§4 parents', short: 'Parents' },
    { k: 'names', t: 'Match names', s: '§5.8–5.10', short: 'Names' },
    { k: 'time', t: 'Check the dates', s: '§5.11', short: 'Dates' },
    { k: 'consolidate', t: 'Weigh the sources', s: '§5.12', short: 'Sources' },
    { k: 'children', t: 'Find ad set and ad', s: '§5.14–5.16', short: 'Children' },
    { k: 'confidence', t: 'Grade confidence', s: '§5.13 · 6.1 · 5.20', short: 'Grade' },
    { k: 'decision', t: 'Apply guardrails', s: '§6.2', short: 'Decide' },
  ];
  const FIELD = ['campaign', 'adset', 'ad', 'click', 'referral'];
  const FLAB = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', click: 'Click ID', referral: 'Referral URL' };
  const KIND = { campaign: 'camp', adset: 'adset', ad: 'ad' };

  /* source-field -> row key (notebook recover_ids source names) */
  const GSRC = { campaign_id: 'g:campaign_id', url_utm_id: 'g:url:utm_id', utm_campaign: 'g:utm_campaign', url_utm_campaign: 'g:url:utm_campaign',
    adset_id: 'g:adset_id', url_adset_id: 'g:url:adset_id', url_fbc_id: 'g:url:fbc_id', utm_term: 'g:utm_term', url_utm_term: 'g:url:utm_term',
    ad_id: 'g:ad_id', url_ad_id: 'g:url:ad_id', url_h_ad_id: 'g:url:h_ad_id', utm_content: 'g:utm_content', url_utm_content: 'g:url:utm_content' };
  const PSRC = { utm_campaign: 'p:UTM_Campaign', utm_content: 'p:UTM_Content', utm_term: 'p:Keyword', campaign_id: 'p:Campaign_ID', adset_id: 'p:AdSet_ID', ad_id: 'p:Ad_ID',
    url_utm_id: 'p:url:utm_id', url_utm_campaign: 'p:url:utm_campaign', url_adset_id: 'p:url:adset_id', url_fbc_id: 'p:url:fbc_id', url_utm_term: 'p:url:utm_term',
    url_ad_id: 'p:url:ad_id', url_h_ad_id: 'p:url:h_ad_id', url_utm_content: 'p:url:utm_content' };
  const srcLabel = s => s.replace(/^url_/, 'URL ').replace(/_/g, ' ');

  /* ---------------------------------------------------------------- formatting */
  const ref = (kind, i) => kind === 'campaign' ? AX.camp(i) : kind === 'adset' ? AX.adset(i) : AX.ad(i);
  T.refChip = (kind, i, extra) => {
    const r = ref(kind, i); if (!r) return '<span class="muted">–</span>';
    const nm = r[1] || '(no name in the lookup)';
    return `<span class="rchip ${kind}${extra ? ' ' + extra : ''}" title="${esc(nm)}"><b>${esc(r[0])}</b><span>${esc(nm)}</span></span>`;
  };
  const created = (kind, i) => { const t = T.data.ts[KIND[kind]][i]; return t ? t.slice(0, 10) : null; };
  T.dt = iso => iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC' : '–';
  T.dd = iso => iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–';
  T.gap = d => d == null ? 'no contact' : (Math.abs(d) < 1 ? (d < 0 ? '−' : '') + (Math.abs(d) * 24 < 1 ? Math.round(Math.abs(d) * 1440) + ' min' : (Math.abs(d) * 24).toFixed(1) + ' h') : (d < 0 ? '−' : '') + Math.abs(d).toFixed(1) + ' days');
  function val(v, R) {
    if (v == null) return '<span class="vmiss">empty</span>';
    if (typeof v === 'string') return `<span class="vtxt">${esc(v)}</span>`;
    if (v.r) return T.refChip(v.r[0], v.r[1]);
    if (v.k) return `<span class="kchip" title="A Meta click ID (masked). Same token = same click ID.">click ${esc(v.k)}</span>`;
    if (v.multi) return v.multi.map(x => val(x, R)).join(' ');
    if (v.m) return `<span class="vmask">${esc(v.m)}</span>`;
    if (v.u != null) { const U = R.urls[v.u]; return `<span class="vurl">${esc((U.s ? U.s + '://' : '') + U.h)}${U.p.length ? '/…?' + U.p.length + ' params' : ''}</span>`; }
    return '';
  }

  /* ---------------------------------------------------------------- record cards */
  function urlRows(R, U, prefix) {
    if (!U) return '';
    return `<div class="urlbox"><div class="urlhost">${esc((U.s ? U.s + '://' : '') + U.h)}${U.valid ? '' : ' <span class="vmask">not a valid URL</span>'}</div>
      ${U.p.length ? U.p.map(([k, v]) => `<div class="frow sub" data-key="${prefix}:url:${esc(k)}"><span class="fk">${esc(k)}</span><span class="fv">${val(v, R)}</span></div>`).join('') : '<div class="muted small">no query parameters</div>'}</div>`;
  }
  function row(key, label, v, R, extra) {
    return `<div class="frow" data-key="${key}"><span class="fk">${esc(label)}</span><span class="fv">${val(v, R)}</span>${extra || ''}</div>`;
  }
  function ghlCard(R) {
    const g = R.g;
    if (!g) return `<div class="rcard ghl none" data-key="g:Contact"><div class="rhead"><span class="sys">GHL contact</span></div>
      <div class="nomatch"><b>No contact found.</b><span>No GHL contact has this deal's e-mail, so contact-level evidence (IDs, landing URL, click ID) is unavailable. True for ${AX.n(D.NB.identity.no_email_match)} of ${AX.n(AX.N)} deals.</span></div></div>`;
    const f = g.f, U = f.landing_page && f.landing_page.u != null ? R.urls[f.landing_page.u] : null;
    return `<div class="rcard ghl"><div class="rhead" data-key="g:Contact"><span class="sys">GHL contact</span><span class="rid">matched by e-mail</span></div>
      ${row('g:E-mail', 'Email', f['E-mail'], R)}${row('g:Created', 'Created', null, R).replace('<span class="vmiss">empty</span>', `<span class="vtxt">${T.dt(g.t)}</span>`)}
      ${row('g:utm_source', 'utm_source', f.utm_source, R)}${row('g:utm_medium', 'utm_medium', f.utm_medium, R)}
      ${row('g:utm_campaign', 'utm_campaign', f.utm_campaign, R)}${row('g:utm_term', 'utm_term', f.utm_term, R)}${row('g:utm_content', 'utm_content', f.utm_content, R)}
      ${row('g:campaign_id', 'campaign_id', f.campaign_id, R)}${row('g:adset_id', 'adset_id', f.adset_id, R)}${row('g:ad_id', 'ad_id', f.ad_id, R)}
      ${row('g:fbclid', 'fbclid', f.fbclid, R)}
      <div class="frow url" data-key="g:landing_page"><span class="fk">landing_page</span><span class="fv">${f.landing_page ? '' : '<span class="vmiss">empty</span>'}</span></div>${urlRows(R, U, 'g')}</div>`;
  }
  function pdCard(R) {
    const f = R.pd.f, U = f['Referral URL'] && f['Referral URL'].u != null ? R.urls[f['Referral URL'].u] : null;
    return `<div class="rcard pd"><div class="rhead" data-key="p:Deal"><span class="sys">Pipedrive deal</span><span class="rid">${esc(R.a)} · ${T.dd(R.t)}</span></div>
      ${row('p:E-mail', 'E-mail', f['E-mail'], R)}
      ${row('p:UTM_Source', 'UTM_Source', f.UTM_Source, R)}${row('p:UTM_Medium', 'UTM_Medium', f.UTM_Medium, R)}${row('p:PD_Source', 'PD_Source', f.PD_Source, R)}
      ${row('p:UTM_Campaign', 'UTM_Campaign', f.UTM_Campaign, R)}${row('p:Keyword', 'Keyword', f.Keyword, R)}${row('p:UTM_Content', 'UTM_Content', f.UTM_Content, R)}
      <div class="frow url" data-key="p:Referral URL"><span class="fk">Referral URL</span><span class="fv">${f['Referral URL'] ? '' : '<span class="vmiss">empty</span>'}</span></div>${urlRows(R, U, 'p')}
      <div class="tgt-h">Backfill targets</div>
      ${row('p:Campaign_ID', 'Campaign_ID', f.Campaign_ID, R)}${row('p:AdSet_ID', 'AdSet_ID', f.AdSet_ID, R)}${row('p:Ad_ID', 'Ad_ID', f.Ad_ID, R)}
      ${row('p:Click_ID', 'Click_ID', f.Click_ID, R)}${row('p:GHL ID', 'GHL ID', f['GHL ID'], R)}</div>`;
  }

  /* Meta objects involved in this deal's evidence, grouped campaign > ad set > ad. */
  function involved(R, o) {
    const c = new Set(), s = new Set(), a = new Set();
    const addAll = (set, obj) => Object.values(obj || {}).forEach(v => v != null && set.add(v));
    [o.P, o.G].forEach(x => { if (!x) return; addAll(c, x.ev.campaign); addAll(s, x.ev.adset); addAll(a, x.ev.ad); });
    Object.values(o.raw).forEach(v => v != null && c.add(v));
    Object.values(o.rejected).forEach(v => c.add(v));
    if (o.nameIds.length <= 8) o.nameIds.forEach(v => c.add(v));
    if (o.cc != null) c.add(o.cc);
    const lim = (arr, n) => arr.slice(0, n);
    Object.values(o.S.ev || {}).forEach(v => lim(v, 6).forEach(x => s.add(x)));
    Object.values(o.A.ev || {}).forEach(v => lim(v, 6).forEach(x => a.add(x)));
    if (o.S.id != null) s.add(o.S.id);
    if (o.A.id != null) a.add(o.A.id);
    a.forEach(x => s.add(T.E.adParent(x)));
    s.forEach(x => c.add(T.E.adsetParent(x)));
    return { c: [...c].sort((x, y) => x - y), s: [...s], a: [...a] };
  }
  function metaLane(R, o) {
    const inv = involved(R, o);
    if (!inv.c.length) return `<div class="meta-empty"><b>No Meta object is reachable.</b><span>Nothing on either record points to a campaign, ad set or ad that exists in the Meta lookups.</span></div>`;
    return inv.c.map(ci => {
      const sets = inv.s.filter(x => T.E.adsetParent(x) === ci);
      return `<div class="mobj camp" data-key="m:campaign:${ci}"><div class="mline"><span class="lvl">Campaign</span>${T.refChip('campaign', ci)}<span class="mdate">created ${created('campaign', ci) || '–'}</span></div>
        ${sets.map(si => {
          const ads = inv.a.filter(x => T.E.adParent(x) === si);
          return `<div class="mobj adset" data-key="m:adset:${si}"><div class="mline"><span class="lvl">Ad set</span>${T.refChip('adset', si)}<span class="mdate">${created('adset', si) ? 'created ' + created('adset', si) : 'no creation date'}</span></div>
            ${ads.map(ai => `<div class="mobj ad" data-key="m:ad:${ai}"><div class="mline"><span class="lvl">Ad</span>${T.refChip('ad', ai)}<span class="mdate">created ${created('ad', ai) || '–'}</span></div></div>`).join('')}</div>`;
        }).join('')}</div>`;
    }).join('');
  }

  /* ---------------------------------------------------------------- step content (rule-driven templates) */
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const nOf = (n, d) => `<b>${AX.n(n)}</b> of ${AX.n(d)}`;
  function idsFrom(sys, ev) {
    const out = [];
    for (const kind of ['campaign', 'adset', 'ad']) for (const [src, id] of Object.entries((ev || {})[kind] || {})) {
      if (id == null || /parent:/.test(src) || src === 'injected') continue;
      out.push({ kind, src, id, key: (sys === 'g' ? GSRC : PSRC)[src] });
    }
    return out;
  }
  function parentsFrom(sys, X) {
    const out = [];
    if (!X) return out;
    for (const kind of ['campaign', 'adset']) for (const [src, id] of Object.entries(X.ev[kind])) {
      const m = /^(ad|adset)_parent:(\d+)$/.exec(src); if (!m) continue;
      out.push({ kind, id, from: [m[1], +m[2]] });
    }
    return out;
  }

  function stepContent(k, R, o) {
    const g = R.g, hl = {}, links = [];
    const set = (key, st) => { if (key) hl[key] = st; };
    const meta = (kind, i, st) => set(`m:${kind}:${i}`, st);
    const nb = D.NB;
    let lead = '', why = '', viz = '', detail = '';
    const pf = R.pd.f;
    if (k === 'record') {
      ['p:Campaign_ID', 'p:AdSet_ID', 'p:Ad_ID', 'p:Click_ID', 'p:GHL ID'].forEach(x => set(x, pf[x.slice(2)] ? 'obs' : 'miss'));
      ['UTM_Campaign', 'Keyword', 'UTM_Content'].forEach(x => set('p:' + x, pf[x] ? 'name' : 'miss'));
      set('p:Referral URL', pf['Referral URL'] ? 'obs' : 'miss');
      const have = ['UTM_Campaign', 'Keyword', 'UTM_Content'].filter(x => pf[x]).length;
      lead = `The deal stores <b>none</b> of the Meta IDs the backfill targets (Campaign, Ad set, Ad, Click ID${pf['Referral URL'] ? '' : ', Referral URL'}). It does carry ${have ? plural(have, 'name') + ' copied from the ad\'s UTM tags' : 'no campaign / ad names'}${pf['Referral URL'] ? ' and a referral URL' : ''}.`;
      why = `Names are labels that people edit and reuse; IDs are stable. Every Meta ID field is empty on all ${AX.n(AX.N)} paid-Meta deals, so everything that follows is <i>recovery</i>, not lookup.`;
      viz = `<div class="tmini"><div class="tm-h">Target fields on this deal</div>${['Campaign_ID', 'AdSet_ID', 'Ad_ID', 'Click_ID', 'Referral URL'].map(x => `<span class="tgt ${pf[x] ? 'have' : 'gap'}">${x.replace('_', ' ')}</span>`).join('')}</div>`;
      detail = `Working population: deals whose UTM source/medium or CRM source say paid Meta (${AX.n(nb.population.pd_meta_utm)} by UTM, ${AX.n(nb.population.pd_meta_crm)} by CRM source, ${AX.n(nb.population.pd_both)} both → ${AX.n(AX.N)}).`;
    } else if (k === 'urls') {
      const pu = pf['Referral URL'] && pf['Referral URL'].u != null ? R.urls[pf['Referral URL'].u] : null;
      const gu = g && g.f.landing_page ? R.urls[g.f.landing_page.u] : null;
      const mark = (U, pre) => U && U.p.forEach(([p, v]) => set(`${pre}:url:${p}`, v && (v.r || v.k) ? 'obs' : 'dim'));
      mark(pu, 'p'); mark(gu, 'g');
      if (gu) set('g:landing_page', 'obs');
      if (pu) set('p:Referral URL', 'obs');
      const idp = U => U ? U.p.filter(([, v]) => v && v.r).length : 0;
      const ckp = U => U ? U.p.filter(([, v]) => v && v.k).length : 0;
      lead = gu || pu ? `${gu ? `The contact's landing URL has <b>${gu.p.length}</b> parameters: ${idp(gu) ? `<b>${idp(gu)}</b> hold a recognised Meta ID` : 'none holds a recognised Meta ID'}${ckp(gu) ? ' and one is a click ID (fbclid)' : ''}. ` : ''}${pu ? `The deal's referral URL (${esc(pu.h)}) has ${pu.p.length ? pu.p.length + ' parameters' + (idp(pu) ? `, ${idp(pu)} with a Meta ID` : '') : 'no parameters: it only says where the visitor came from'}.` : ''}`
        : 'Neither record has a URL to parse.';
      why = `Ad links append tracking parameters (utm_id = campaign, fbc_id / adset_id = ad set, h_ad_id / ad_id = ad, fbclid = the click). IDs hidden in the URL are the strongest evidence the CRMs hold. ${AX.n(D.profile.ghl.landing_with_params)} GHL contacts have a landing URL with parameters.`;
      if (gu || pu) viz = `<div class="tmini"><div class="tm-h">URL → parameters</div>${[gu && ['GHL landing_page', gu], pu && ['Pipedrive Referral URL', pu]].filter(Boolean).map(([l, U]) => `<div class="parse"><span class="pl">${l}</span><code>${esc((U.s ? U.s + '://' : '') + U.h)}${U.p.length ? '?' + U.p.map(([p]) => esc(p) + '=…').join('&amp;') : ''}</code><span class="arrow">→</span><span class="pp">${U.p.map(([p, v]) => `<span class="pchip ${v && (v.r || v.k) ? 'hit' : ''}">${esc(p)}</span>`).join('') || '<span class="muted small">none</span>'}</span></div>`).join('')}</div>`;
      detail = 'extract_params(): a parameter counts only when it has one distinct value. Unknown or malformed parameters are not evidence.';
    } else if (k === 'match') {
      set('p:E-mail', g ? 'inf' : 'miss'); set('g:E-mail', g ? 'inf' : 'miss'); set('g:Contact', g ? 'inf' : 'miss');
      if (g) { links.push(['g:E-mail', 'p:E-mail', 'inf arc', 'unique e-mail']); set('g:Created', o.within ? 'obs' : 'held'); }
      lead = g ? `One GHL contact has this deal's e-mail, so the two records are joined. The contact was created <b>${T.gap(o.days)}</b> ${o.days != null && o.days < 0 ? 'after' : 'before'} the deal — ${o.within ? 'within the one-day window' : o.days < 0 ? 'the deal came first' : 'outside the one-day window'}.`
        : `No GHL contact has this e-mail (or it is not unique). The deal can only be traced through its own fields.`;
      why = 'The e-mail identifies a <b>person</b>, not an ad click. A person may click several ads over months; only a contact created close to the deal plausibly reflects the click that produced it.';
      if (g) viz = timeline([[g.t, 'GHL contact created', 'g'], [R.t, 'Deal created', 'p']], o.within ? 'ok' : 'warn');
      detail = `Matched ${AX.n(nb.identity.unique_email)} of ${AX.n(AX.N)} deals (unique e-mail after trimming + lower-casing); ${AX.n(nb.identity.no_email_match)} have no match. Timing: ${AX.n(nb.timing['Within 1 day'])} matched contacts were created within a day of the deal.`;
    } else if (k === 'ids') {
      const gi = g ? idsFrom('g', R.g.ev) : [], pi = idsFrom('p', R.pd.ev);
      gi.concat(pi).forEach(x => { set(x.key, 'obs'); meta(x.kind, x.id, 'obs'); links.push([x.key, `m:${x.kind}:${x.id}`, 'obs', srcLabel(x.src)]); });
      const cf = (o.G && o.G.conflict) || o.P.conflict;
      if (cf) [o.G, o.P].forEach(X => X && X.conflict && X.conflictFields.forEach(f => Object.values(X.ev[f]).forEach(id => meta(f, id, 'conf'))));
      lead = gi.length || pi.length ? `<b>${gi.length + pi.length}</b> value${gi.length + pi.length === 1 ? '' : 's'} on these records ${gi.length + pi.length === 1 ? 'is' : 'are'} a Meta ID that exists in the lookups: ${gi.concat(pi).map(x => `${srcLabel(x.src)} → ${ref(x.kind, x.id)[0]}`).join(', ')}.${cf ? ' <b>The IDs disagree</b>, so the conflicting field resolves to nothing.' : ''}`
        : 'No field or parameter holds a recognised Meta ID.';
      why = 'A 17-digit ID either exists in the Meta lookups or it does not: a match is exact and stable. This is observed evidence; it still describes the <i>contact</i> (or URL) it was read from.';
      detail = 'recover_ids(): campaign from campaign_id, utm_id, utm_campaign; ad set from adset_id, fbc_id, utm_term; ad from ad_id, h_ad_id, utm_content (field or URL). Several distinct IDs for one level = conflict.';
    } else if (k === 'parents') {
      const items = parentsFrom('g', o.G).concat(parentsFrom('p', o.P));
      const seen = new Set();
      items.forEach(x => { meta(x.kind, x.id, 'inf'); meta(x.from[0] === 'ad' ? 'ad' : 'adset', x.from[1], 'obs'); const key = `m:${x.from[0] === 'ad' ? 'ad' : 'adset'}:${x.from[1]}>${x.kind}:${x.id}`; if (!seen.has(key)) { seen.add(key); links.push([`m:${x.from[0] === 'ad' ? 'ad' : 'adset'}:${x.from[1]}`, `m:${x.kind}:${x.id}`, 'inf up', 'parent']); } });
      const res = X => X ? ['campaign', 'adset', 'ad'].map(f => X.res[f] != null ? ref(f, X.res[f])[0] : '–').join(' › ') : null;
      lead = items.length ? `Every ad belongs to one ad set and every ad set to one campaign, so a child ID also identifies its parents. ${o.G ? `Contact resolves to <b>${res(o.G)}</b>. ` : ''}${Object.keys(R.pd.ev.campaign).length + Object.keys(R.pd.ev.adset).length + Object.keys(R.pd.ev.ad).length ? `Deal resolves to <b>${res(o.P)}</b>.` : ''}`
        : 'There is no child ID to climb from.';
      why = 'Parent recovery is deterministic: the Meta lookups fix each ad set\'s campaign. It also cross-checks the evidence — a child whose parent differs from a directly read parent is a conflict.';
      detail = `Meta: ${nb.sources.meta_campaigns} campaigns, ${nb.hierarchy.adset_master} ad sets (${nb.hierarchy.adsets_missing_from_lookup} known only from the Ads tab), ${AX.n(nb.sources.meta_ads)} ads. No ad set belongs to two campaigns.`;
    } else if (k === 'names') {
      const key = R.nm.c[0], ids = o.nameIds;
      set('p:UTM_Campaign', !key ? 'miss' : ids.length === 1 ? 'name' : ids.length > 1 ? 'conf' : 'held');
      if (ids.length === 1) { meta('campaign', ids[0], 'name'); links.push(['p:UTM_Campaign', `m:campaign:${ids[0]}`, 'name', 'exact name']); }
      if (ids.length > 1) ids.slice(0, 8).forEach(i => { meta('campaign', i, 'conf'); links.push(['p:UTM_Campaign', `m:campaign:${i}`, 'conf', '']); });
      lead = !key ? 'The deal has no campaign name to match.'
        : ids.length === 1 ? `The name <i>“${esc(key)}”</i> maps to exactly one campaign (${ref('campaign', ids[0])[0]}). That is a usable — but weaker — candidate.`
        : ids.length > 1 ? `The name <i>“${esc(key)}”</i> was used by <b>${ids.length} different campaigns</b>. A reused name identifies nothing, so it is discarded.`
        : `The name <i>“${esc(key)}”</i> matches no current or historical campaign name.`;
      why = `Names are compared after trimming and lower-casing, against current Meta names <i>and</i> historical names seen next to an ID in landing URLs. ${D.NB.aliases.multi_id} of ${D.NB.aliases.names} names map to several IDs; only one-to-one names are kept.`;
      if (key) viz = `<div class="tmini"><div class="tm-h">Name lookup</div><div class="parse"><code>${esc(R.pd.f.UTM_Campaign || '')}</code><span class="arrow">→ normalise →</span><code>${esc(key)}</code><span class="arrow">→</span><span class="pp">${ids.length ? ids.slice(0, 8).map(i => `<span class="pchip ${ids.length === 1 ? 'hit' : 'bad'}">${ref('campaign', i)[0]}</span>`).join('') + (ids.length > 8 ? ` +${ids.length - 8}` : '') : '<span class="pchip">no match</span>'}</span></div></div>`;
      detail = `Deals with a unique name candidate: ${AX.n(nb.name_potential['Unique ID candidate'])}; several candidates: ${AX.n(nb.name_potential['Multiple ID candidates'])}; no mapping: ${AX.n(nb.name_potential['No name mapping'])}.`;
    } else if (k === 'time') {
      const pts = [];
      Object.entries(o.raw).forEach(([src, id]) => { if (id == null) return; const rj = src in o.rejected; meta('campaign', id, rj ? 'rej' : 'obs'); pts.push([T.data.ts.camp[id], `${ref('campaign', id)[0]} created (${src})`, rj ? 'rej' : 'm']); });
      pts.push([R.t, 'Deal created', 'p']);
      if (g) pts.push([g.t, 'Contact created', 'g']);
      const rj = Object.keys(o.rejected);
      lead = !Object.values(o.raw).some(v => v != null) ? 'There is no campaign candidate to date-check.'
        : rj.length ? `<b>${rj.join(' and ')}</b> evidence points to a campaign created <b>after</b> the deal. An ad cannot produce a deal before it exists, so that candidate is rejected.`
        : 'Every candidate campaign existed before the deal was created: chronologically possible.';
      why = 'Dates cannot prove a match, but they can disprove one. The test is strict: campaign created_time must be at or before the deal\'s creation time.';
      viz = timeline(pts, rj.length ? 'bad' : 'ok');
      detail = `Date rejection removes a candidate on ${AX.n(T.data.stats.rejected)} deals; ${AX.n(T.data.stats.cf['Review - rejected temporal evidence'] || 0)} still keep another candidate and are graded “Review - rejected temporal evidence”.`;
    } else if (k === 'consolidate') {
      const rows = ['Pipedrive', 'GHL', 'Exact name'].map(src => {
        const id = o.raw[src], rj = src in o.rejected, ok = src in o.evidence;
        return `<tr><td>${src === 'Pipedrive' ? 'Pipedrive ID (deal / URL)' : src === 'GHL' ? 'GHL ID (contact)' : 'Exact name (deal)'}</td><td>${id != null ? T.refChip('campaign', id, rj ? 'rej' : '') : '<span class="vmiss">none</span>'}</td><td>${id == null ? '' : rj ? T.stateChip('rej') : ok ? T.stateChip(src === 'Exact name' ? 'name' : src === 'GHL' ? 'inf' : 'obs') : ''}</td></tr>`;
      }).join('');
      Object.entries(o.evidence).forEach(([, id]) => meta('campaign', id, /conflict/i.test(o.cs) ? 'conf' : 'obs'));
      if (o.cc != null) meta('campaign', o.cc, 'inf');
      lead = `Result: <b>${esc(o.cs)}</b>. ${o.cc != null ? `All usable evidence agrees on ${ref('campaign', o.cc)[0]}.` : /conflict/i.test(o.cs) ? 'The sources point to different campaigns, so none is chosen.' : 'No source survives.'}`;
      why = 'Each source votes independently. One distinct candidate → keep it, labelled by its strongest source; two or more → conflict; an internal conflict on either system blocks everything.';
      viz = `<table class="tbl tsrc"><thead><tr><th>Source</th><th>Candidate</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
      detail = Object.entries(D.NB.campaign_status).map(([k_, v]) => `${esc(k_)} ${AX.n(v)}`).join(' · ');
    } else if (k === 'children') {
      const ev = (X, kind) => Object.entries(X.ev || {}).map(([s, v]) => `<tr><td>${esc(s)}</td><td>${v.slice(0, 6).map(i => T.refChip(kind, i)).join(' ')}${v.length > 6 ? ` +${v.length - 6}` : ''}</td></tr>`).join('');
      if (o.S.id != null) meta('adset', o.S.id, 'inf'); else o.S.cands.slice(0, 6).forEach(i => meta('adset', i, 'conf'));
      if (o.A.id != null) meta('ad', o.A.id, 'inf'); else o.A.cands.slice(0, 6).forEach(i => meta('ad', i, 'conf'));
      if ((o.S.ev || {})['Pipedrive name']) set('p:Keyword', 'name');
      if ((o.S.ev || {})['GHL name']) set('g:utm_term', 'name');
      if ((o.A.ev || {})['Pipedrive name']) set('p:UTM_Content', 'name');
      if ((o.A.ev || {})['GHL name']) set('g:utm_content', 'name');
      lead = o.cc == null ? 'Without a campaign there is nowhere to search for an ad set or ad.'
        : `Ad set: <b>${esc(o.S.status)}</b>${o.S.id != null ? ` → ${ref('adset', o.S.id)[0]}` : ''}. Ad: <b>${esc(o.A.status)}</b>${o.A.id != null ? ` → ${ref('ad', o.A.id)[0]}` : ''}.`;
      why = 'Ad set and ad names repeat everywhere ("Still Ad 7"). Searching only <b>inside</b> the recovered campaign (and then ad set) turns an ambiguous name into a unique one — and every piece of evidence must agree on the same child.';
      viz = o.cc == null ? '' : `<div class="g2t"><table class="tbl"><thead><tr><th colspan="2">Ad set evidence (inside ${ref('campaign', o.cc)[0]})</th></tr></thead><tbody>${ev(o.S, 'adset') || '<tr><td colspan="2" class="muted">none</td></tr>'}</tbody></table>
        <table class="tbl"><thead><tr><th colspan="2">Ad evidence${o.S.id != null ? ` (inside ${ref('adset', o.S.id)[0]})` : ''}</th></tr></thead><tbody>${ev(o.A, 'ad') || '<tr><td colspan="2" class="muted">none</td></tr>'}</tbody></table></div>`;
      detail = 'GHL name evidence only counts when the contact\'s own campaign (or ad set) equals the recovered parent and the contact is within the one-day window.';
    } else if (k === 'confidence') {
      lead = `Campaign confidence: <b>${esc(o.cf)}</b>. Field tiers: ${FIELD.map((f, i) => `${FLAB[f]} <b>${o.tier[i]}</b>`).join(' · ')}.`;
      why = 'Tiers are the notebook\'s rules, not probabilities. High needs a direct ID, or contact + name + one-day timing. A child can never be stronger than its parent; GHL-only click and URL evidence needs a High/Medium campaign and the one-day window.';
      viz = `<div class="tierrule">${[
        ['High', 'Direct Pipedrive ID, or GHL + name agree + contact within 1 day'],
        ['Medium', 'GHL + name agree (any timing), or GHL ID within 1 day'],
        ['Review', 'Name only, GHL only (late), conflicts, rejected dates'],
        ['Unresolved', 'No candidate']].map(([t, d]) => `<div class="tr ${o.tier[0] === t ? 'on' : ''}"><b>${t}</b><span>${d}</span></div>`).join('')}</div>`;
      detail = 'Click ID and referral URL are consolidated first (5.20): Pipedrive vs GHL; disagreement = conflict.' + (o.basis && o.basis.some(Boolean) ? ` Contact Origin: ${o.basis.map((b, i) => b ? FLAB[FIELD[i]] : null).filter(Boolean).join(', ')} rest on the contact the deal came from (older than the window): Medium, labelled Contact origin; conflicts, dates, hierarchy and existing fields are still enforced.` : '');
    } else if (k === 'decision') {
      o.led.forEach(([st], i) => {
        const f = FIELD[i], key = { campaign: 'p:Campaign_ID', adset: 'p:AdSet_ID', ad: 'p:Ad_ID', click: 'p:Click_ID', referral: 'p:Referral URL' }[f];
        set(key, /^Proposed/.test(st) ? 'prop' : st === 'Hold' ? 'held' : st === 'Preserve existing' ? 'obs' : 'miss');
        const c = o.cand[i];
        if (i < 3 && c != null) { meta(f, c, /^Proposed/.test(st) ? 'prop' : 'held'); links.push([`m:${f}:${c}`, key, /^Proposed/.test(st) ? 'prop' : 'held', /^Proposed/.test(st) ? 'proposed' : 'held']); }
      });
      const np = o.led.filter(l => /^Proposed/.test(l[0])).length;
      lead = np ? `<b>${np}</b> field${np === 1 ? '' : 's'} would be proposed (pending approval); ${5 - np} ${5 - np === 1 ? 'is' : 'are'} not. Nothing is written to Pipedrive.` : 'No field is proposed for this deal.';
      why = 'Only empty fields are filled; existing values are never overwritten. A child needs a compatible proposed parent and a creation date; GHL-only click / URL values need the contact to be a paid-Meta contact, within one day, on the same campaign.';
      viz = '';
      detail = `Notebook proposal: ${AX.n(D.NB.proposal.fields)} field additions across ${AX.n(D.NB.proposal.deals)} deals (${AX.n(D.NB.proposal.high)} High, ${AX.n(D.NB.proposal.medium)} Medium), all pending approval. 0 written.`;
    }
    return { lead, why, viz, detail, hl, links };
  }

  function timeline(pts, tone) {
    pts = pts.filter(p => p[0]).map(p => [Date.parse(p[0]), p[1], p[2]]);
    if (!pts.length) return '';
    const t0 = Math.min(...pts.map(p => p[0])), t1 = Math.max(...pts.map(p => p[0]));
    const span = Math.max(t1 - t0, 36e5);
    const W = 560, x = t => 24 + (W - 48) * (t - t0) / span;
    pts.sort((a, b) => a[0] - b[0]);
    // labels in lanes (2 above, 2 below the axis); each goes to the first lane where it does not collide
    const AX_Y = 56, laneY = [40, 20, 78, 98], ends = [-1e9, -1e9, -1e9, -1e9];
    const lab = pts.map(p => {
      const cx = x(p[0]), text = `${p[1]} · ${T.dd(new Date(p[0]).toISOString())}`, w = text.length * 5.7;
      const anchor = cx < w / 2 + 8 ? 'start' : cx > W - w / 2 - 8 ? 'end' : 'middle';
      const x0 = anchor === 'start' ? cx - 4 : anchor === 'end' ? cx - w : cx - w / 2;
      let L = ends.findIndex(e => e < x0 - 8); if (L < 0) L = 0;
      ends[L] = x0 + w;
      const ty = laneY[L];
      return `<g class="tl-${p[2]}"><line class="tick" x1="${cx}" x2="${cx}" y1="${AX_Y}" y2="${ty < AX_Y ? ty + 3 : ty - 10}"/><circle cx="${cx}" cy="${AX_Y}" r="6"/><text x="${anchor === 'start' ? cx - 4 : cx}" y="${ty}" text-anchor="${anchor}">${esc(text)}</text></g>`;
    }).join('');
    return `<div class="tmini"><div class="tm-h">Timeline</div><svg class="tl ${tone}" viewBox="0 0 ${W} 108" width="100%" height="108" role="img" aria-label="Timeline"><line x1="16" x2="${W - 16}" y1="${AX_Y}" y2="${AX_Y}"/>${lab}</svg></div>`;
  }

  /* ---------------------------------------------------------------- outcome strip */
  function outcome(R, o, cmp) {
    const cell = (i, oo) => {
      const [st, reason, grp] = oo.led[i], f = FIELD[i], c = oo.cand[i];
      const cls = /^Proposed/.test(st) ? 'prop' : st === 'Hold' ? 'held' : st === 'Preserve existing' ? 'obs' : 'miss';
      const v = c == null ? '<span class="vmiss">no candidate</span>' : i < 3 ? T.refChip(f, c) : i === 3 ? `<span class="kchip">click ${esc(c)}</span>` : `<span class="vurl">${esc(R.urls[c].h)}</span>`;
      return `<div class="oc ${cls}"><div class="of">${FLAB[f]}</div><div class="ov">${v}</div><div class="od"><span class="tst ${cls}"><i></i>${esc(st)}</span>${oo.tier[i] !== 'Unresolved' ? ` <span class="muted small">· tier ${esc(oo.tier[i])}</span>` : ''}</div><div class="or">${esc(reason || '')}</div></div>`;
    };
    if (!cmp) return `<div class="ostrip">${FIELD.map((_, i) => cell(i, o)).join('')}</div>`;
    return `<div class="ostrip cmp">${FIELD.map((_, i) => {
      const same = JSON.stringify(cmp.led[i]) === JSON.stringify(o.led[i]) && cmp.cand[i] === o.cand[i];
      return `<div class="ocol ${same ? '' : 'chg'}"><div class="ocap">Notebook</div>${cell(i, cmp)}<div class="ocap hyp">Hypothetical ${same ? '· unchanged' : '· changed'}</div>${cell(i, o)}</div>`;
    }).join('')}</div>`;
  }

  /* explain differences between the actual replay and an experiment */
  function explainDiff(a, b, opt) {
    const out = [];
    const why = [];
    if (opt.dropPd) why.push('Pipedrive ID evidence removed');
    if (opt.dropGhl) why.push('GHL contact removed');
    if (opt.dropName) why.push('name matching switched off');
    if (opt.noTemporal) why.push('temporal validation switched off');
    if (opt.window != null && opt.window !== 1) why.push(opt.window >= 3650 ? 'any contact-to-deal gap accepted' : opt.window < 1 ? 'timing window narrowed to 1 hour' : `timing window widened to ${opt.window} days`);
    if (opt.noHierarchy) why.push('hierarchy restriction removed');
    if (opt.inject != null) why.push('a conflicting campaign ID injected on the contact');
    if (opt.contactOrigin) why.push('Contact Origin basis: an older, name-consistent contact stays Medium and its own ad set / ad IDs follow the campaign');
    if (a.cs !== b.cs) out.push(`Campaign evidence: <b>${esc(a.cs)}</b> → <b>${esc(b.cs)}</b>.`);
    if (a.cf !== b.cf) out.push(`Confidence: ${esc(a.cf)} → <b>${esc(b.cf)}</b>.`);
    if (a.S.status !== b.S.status) out.push(`Ad set search: ${esc(a.S.status)} → <b>${esc(b.S.status)}</b>${b.S.cands.length > 1 ? ` (${b.S.cands.length} candidates)` : ''}.`);
    if (a.A.status !== b.A.status) out.push(`Ad search: ${esc(a.A.status)} → <b>${esc(b.A.status)}</b>${b.A.cands.length > 1 ? ` (${b.A.cands.length} candidates)` : ''}.`);
    FIELD.forEach((f, i) => {
      const x = a.led[i], y = b.led[i];
      if (JSON.stringify(x) === JSON.stringify(y)) return;
      if (x[0] === y[0] && x[1] !== y[1]) out.push(`${FLAB[f]} decision: still <b>${esc(y[0])}</b>, now because “${esc(y[1])}” (was “${esc(x[1])}”).`);
      else if (x[0] === y[0]) out.push(`${FLAB[f]} decision: still ${esc(y[0])}, approval group ${esc(x[2])} → <b>${esc(y[2])}</b>.`);
      else out.push(`${FLAB[f]} decision: ${esc(x[0])} → <b>${esc(y[0])}</b>${y[1] && !/passes proposal/.test(y[1]) ? ` (${esc(y[1])})` : ''}.`);
    });
    return { why, out };
  }

  /* ---------------------------------------------------------------- the component */
  T.viewer = function (el, cfg) {
    cfg = cfg || {};
    const st = { R: null, o: null, base: null, step: 0, opt: {}, predict: !!cfg.predict, answered: new Set(), meta: null };
    el.classList.add('tview');
    el.innerHTML = `<div class="tv-head"><div class="tv-title"></div><div class="tv-tools"></div></div>
      <div class="tv-rail" role="tablist" aria-label="Recovery steps"></div>
      <div class="tv-exp" hidden></div>
      <div class="tv-boardwrap"><div class="tv-board"><div class="lane l-ghl"><div class="lane-h">GHL · contact</div><div class="lane-b"></div></div>
        <div class="lane l-meta"><div class="lane-h">Meta · campaign › ad set › ad</div><div class="lane-b"></div></div>
        <div class="lane l-pd"><div class="lane-h">Pipedrive · deal</div><div class="lane-b"></div></div></div><svg class="tv-lines" aria-hidden="true"></svg></div>
      <div class="tv-step"></div>
      <div class="tv-out"></div>`;
    const $ = s => el.querySelector(s);
    const board = $('.tv-board'), svg = $('.tv-lines');

    function load(alias, meta) {
      const R = T.data.recs[alias];
      if (!R) return;
      st.R = R; st.meta = meta || {}; st.step = cfg.startStep != null ? cfg.startStep : 0; st.answered = new Set();
      st.base = T.E.run(R);
      st.parity = T.E.parity(R, st.base);
      compute();
      render();
    }
    function compute() { st.o = Object.keys(st.opt).length ? T.E.run(st.R, st.opt) : st.base; }
    const hyp = () => st.o !== st.base;

    function render() {
      const R = st.R, o = st.o, m = st.meta;
      $('.tv-title').innerHTML = `<div class="kicker" style="margin:0 0 .15rem">${esc(m.kicker || 'Record replay')}</div><h3>${esc(m.title || 'Deal ' + R.a)}</h3>
        <p class="sub">${m.lede ? esc(m.lede) + ' ' : ''}<span class="tv-meta">Deal <b>${esc(R.a)}</b>${m.n ? ` · <b>${AX.n(m.n)}</b> of ${AX.n(AX.N)} deals follow a comparable path (${AX.pct(m.n, AX.N)})` : ''} · ${st.parity.length ? `<span class="bad">replay differs from notebook</span>` : '<span class="okc">replay = notebook decision ✓</span>'}</span></p>`;
      $('.tv-tools').innerHTML = `${cfg.examples && cfg.examples.length > 1 ? `<span class="exnav"><button class="btn sm" data-a="exprev" aria-label="Previous example">‹</button><span>${cfg.examples.indexOf(R.a) + 1} / ${cfg.examples.length}</span><button class="btn sm" data-a="exnext" aria-label="Next example">›</button></span>` : ''}
        <button class="btn sm ${st.expOpen ? 'on' : ''}" data-a="exp" aria-expanded="${!!st.expOpen}">Experiment</button>
        <label class="tgl" title="Answer a question at each key step before the explanation is revealed"><input type="checkbox" data-a="predict" ${st.predict ? 'checked' : ''}> Think first</label>
        ${T.onReproduce ? `<button class="btn sm" data-a="repro" title="Find this deal's rows in the original worksheets and the review ledger">Reproduce in the sheets ↗</button>` : ''}
        <button class="btn sm" data-a="inspect" title="Open this deal in the explorer's path inspector">Path inspector ↗</button>`;
      $('.tv-rail').innerHTML = T.STEPS.map((s, i) => `<button type="button" role="tab" aria-selected="${i === st.step}" class="${i < st.step ? 'done' : ''} ${i === st.step ? 'cur' : ''}" data-i="${i}" title="${esc(s.t)} (${esc(s.s)})"><i>${i + 1}</i><span>${esc(s.short)}</span></button>`).join('') +
        `<span class="rail-nav"><button class="btn sm" data-a="prev" ${st.step === 0 ? 'disabled' : ''}>Back</button><button class="btn sm primary" data-a="next">${st.step === T.STEPS.length - 1 ? 'Restart' : 'Next step'}</button></span>`;
      renderExp();
      $('.l-ghl .lane-b').innerHTML = ghlCard(R) + (st.opt.dropGhl && R.g ? '<div class="removed-tag">Removed in this experiment</div>' : '');
      el.querySelector('.l-ghl').classList.toggle('removed', !!(st.opt.dropGhl && R.g));
      el.querySelector('.l-pd').classList.toggle('removed-ev', !!st.opt.dropPd);
      $('.l-meta .lane-b').innerHTML = metaLane(R, o);
      $('.l-pd .lane-b').innerHTML = pdCard(R);
      renderStep();
    }

    function renderStep() {
      const R = st.R, o = st.o, s = T.STEPS[st.step];
      const c = stepContent(s.k, R, o);
      board.querySelectorAll('[data-key]').forEach(n => { n.className = n.className.replace(/\bh-\w+/g, '').trim(); });
      board.classList.add('stepping');
      Object.entries(c.hl).forEach(([k, v]) => { const n = board.querySelector(`[data-key="${CSS.escape(k)}"]`); if (n) n.classList.add('h-' + v); });
      const Q = st.predict ? quiz(s.k, R, o) : null;
      const lock = !!Q && !st.answered.has(s.k);
      $('.tv-step').innerHTML = `<div class="ts-grid"><div><div class="ts-k">Step ${st.step + 1} of ${T.STEPS.length} · <span>Notebook ${esc(s.s)}</span>${hyp() ? ' · <span class="hypb">hypothetical</span>' : ''}</div><h4>${esc(s.t)}</h4>
        <p class="ts-lead">${lock ? `<b>Think first.</b> ${Q.q}` : c.lead}</p>${lock ? '' : `<p class="ts-why"><b>Why.</b> ${c.why}</p>`}
        ${lock ? '' : `<details class="more"><summary>Deeper detail</summary><div class="more-body"><p>${c.detail}</p></div></details>`}</div>
        <div class="ts-viz">${lock ? predictBox(Q) : c.viz}</div></div>`;
      const showOut = s.k === 'decision' && !lock;
      $('.tv-out').innerHTML = showOut ? `<div class="tv-out-h">${hyp() ? 'Notebook decision vs hypothetical' : 'Decision for each target field'} <span class="muted small">· pending approval in the notebook; nothing written</span></div>${outcome(R, o, hyp() ? st.base : null)}${hyp() ? diffBox() : ''}` : (hyp() && !lock ? `<div class="tv-out-h">Hypothetical result so far</div>${diffBox()}` : '');
      requestAnimationFrame(() => drawLines(c.links));
    }
    function predictBox(Q) {
      return `<div class="predict"><div class="tm-h">Your answer</div>${Q.opts.map((x, i) => `<button class="btn" data-pred="${i}">${esc(x)}</button>`).join('')}<p class="muted small">${esc(Q.hint)}</p></div>`;
    }
    /* "think first" checkpoints: a question whose answer the rules determine for this record */
    function quiz(k, R, o) {
      const pick = (q, opts, ans, hint) => ({ q, opts, ans: opts.indexOf(ans), hint });
      if (k === 'match') return pick('Can this deal be linked to a GHL contact?', ['Yes: exactly one contact has the deal\'s e-mail', 'No: no unique contact'],
        o.contact ? 'Yes: exactly one contact has the deal\'s e-mail' : 'No: no unique contact', 'Look at the GHL lane: is there a contact card?');
      if (k === 'time' && o.contact) {
        const a = o.days == null ? null : o.days < 0 ? 'The deal came first' : o.days <= 1 ? 'Within a day (0–1 day)' : 'More than a day earlier';
        if (a) return pick('How long before the deal was the contact created?', ['Within a day (0–1 day)', 'More than a day earlier', 'The deal came first'], a, 'Compare the contact\'s Created time with the deal\'s created time.');
      }
      if (k === 'names') {
        const nm = R.nm.c[0], n = (o.nameIds || []).length;
        const a = !nm ? 'The deal has no campaign name' : n === 1 ? 'Yes, exactly one campaign' : n > 1 ? 'No: several campaigns used it' : 'No: no campaign has this name';
        return pick('Does the deal\'s campaign name identify exactly one Meta campaign?', ['Yes, exactly one campaign', 'No: several campaigns used it', 'No: no campaign has this name', 'The deal has no campaign name'], a, 'Names are matched after trimming and lower-casing, against current and historical names.');
      }
      if (k === 'consolidate') {
        const base = ['GHL and name agreement', 'GHL evidence only', 'Exact name evidence only', 'Direct Pipedrive evidence', 'Cross-source conflict - review', 'Unresolved'];
        const opts = base.includes(o.cs) ? base : base.slice(0, 5).concat(o.cs);
        return pick('Weighing every source: what is the campaign status?', opts, o.cs, 'Which sources found a campaign, and do they agree?');
      }
      if (k === 'confidence') return pick('Which confidence tier does the campaign reach?', ['High', 'Medium', 'Review', 'Unresolved'], o.tier[0], 'High needs an ID on a contact created within a day and no disagreement.');
      if (k === 'decision') return pick('After the 6.2 guardrails: what happens to the campaign field?', ['Proposed High', 'Proposed Medium', 'Hold', 'Unresolved'], o.led[0][0], 'A candidate must pass every guardrail to be proposed.');
      return null;
    }
    function diffBox() {
      const d = explainDiff(st.base, st.o, st.opt);
      return `<div class="diffbox"><div class="hyptag">Hypothetical · not a notebook decision</div><p><b>Changed:</b> ${esc(d.why.join('; ')) || '—'}.</p>${d.out.length ? `<ul>${d.out.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="muted">With these assumptions nothing changes: the same rules still reach the same decisions.</p>'}</div>`;
    }

    function renderExp() {
      const box = $('.tv-exp');
      box.hidden = !st.expOpen;
      if (!st.expOpen) return;
      const R = st.R, o = st.opt;
      const camps = D.refs.camp.map((c, i) => [i, c]).filter(([i]) => i !== st.base.cc && T.data.ts.camp[i] && T.data.ts.camp[i] <= R.t);
      box.innerHTML = `<div class="exp-h"><b>Experiment.</b> Change an assumption and watch the same rules react. Results are hypothetical; the notebook's decision stays shown for comparison.</div>
        <div class="exp-grid">
          <label class="tgl"><input type="checkbox" data-o="contactOrigin" ${o.contactOrigin ? 'checked' : ''} ${R.g ? '' : 'disabled'}> Contact Origin basis (alternative)</label>
          <label class="tgl"><input type="checkbox" data-o="dropGhl" ${o.dropGhl ? 'checked' : ''} ${R.g ? '' : 'disabled'}> Remove the GHL contact</label>
          <label class="tgl"><input type="checkbox" data-o="dropPd" ${o.dropPd ? 'checked' : ''}> Remove Pipedrive IDs + URL</label>
          <label class="tgl"><input type="checkbox" data-o="dropName" ${o.dropName ? 'checked' : ''}> Switch off name matching</label>
          <label class="tgl"><input type="checkbox" data-o="noTemporal" ${o.noTemporal ? 'checked' : ''}> Switch off date validation</label>
          <label class="tgl"><input type="checkbox" data-o="noHierarchy" ${o.noHierarchy ? 'checked' : ''}> Search ad set / ad names in all campaigns</label>
          <label class="tgl"><input type="checkbox" data-o="inject" ${o.inject != null ? 'checked' : ''} ${R.g && camps.length ? '' : 'disabled'}> Inject a conflicting campaign ID on the contact</label>
          <span class="tgl">Timing window <span class="seg-host"></span></span>
          <button class="btn sm" data-a="reset">Reset</button>
        </div>`;
      AX.seg(box.querySelector('.seg-host'), [['0.042', '1 h'], ['1', '1 day (notebook)'], ['7', '7 days'], ['30', '30 days'], ['3650', 'any']], String(o.window == null ? 1 : o.window), v => {
        if (+v === 1) delete st.opt.window; else st.opt.window = +v; compute(); renderStep();
      });
      box._camps = camps;
    }

    function drawLines(links) {
      const bw = board.getBoundingClientRect();
      svg.setAttribute('width', bw.width); svg.setAttribute('height', bw.height);
      svg.setAttribute('viewBox', `0 0 ${bw.width} ${bw.height}`);
      const pos = key => { const n = board.querySelector(`[data-key="${CSS.escape(key)}"]`); if (!n || !n.offsetParent) return null; const r = n.getBoundingClientRect(); return { l: r.left - bw.left, r: r.right - bw.left, y: r.top - bw.top + Math.min(r.height, 26) / 2, t: r.top - bw.top }; };
      let html = '';
      (links || []).forEach(([a, b, cls, label], i) => {
        const A = pos(a), B = pos(b);
        if (!A || !B) return;
        let d, lx, ly;
        if (/arc/.test(cls)) {
          const top = -6;
          d = `M${A.r},${A.y} C${A.r + 40},${top} ${B.l - 40},${top} ${B.l},${B.y}`; lx = (A.r + B.l) / 2; ly = 10;
        } else if (/up/.test(cls)) {
          const x = Math.min(A.l, B.l) - 2;
          d = `M${A.l + 4},${A.y} C${x - 26},${A.y} ${x - 26},${B.y} ${B.l + 4},${B.y}`; lx = x - 24; ly = (A.y + B.y) / 2;
        } else {
          const ltr = A.r < B.l;
          const x1 = ltr ? A.r : A.l, x2 = ltr ? B.l : B.r, dx = Math.max(30, Math.abs(x2 - x1) / 2) * (ltr ? 1 : -1);
          d = `M${x1},${A.y} C${x1 + dx},${A.y} ${x2 - dx},${B.y} ${x2},${B.y}`; lx = (x1 + x2) / 2; ly = (A.y + B.y) / 2 - 4;
        }
        html += `<g class="ln ${cls}" style="--d:${i * 60}ms"><path class="halo" d="${d}"/><path class="stroke" d="${d}"/>${label && !/up|obs|prop|held/.test(cls) ? `<text x="${lx}" y="${ly}" text-anchor="middle">${esc(label)}</text>` : ''}</g>`;
      });
      svg.innerHTML = html;
    }

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-i],[data-a],[data-pred]'); if (!b || !el.contains(b)) return;
      if (b.dataset.i != null) { st.step = +b.dataset.i; render(); return; }
      if (b.dataset.pred) {
        const k = T.STEPS[st.step].k, Q = quiz(k, st.R, st.o), pick = Q.opts[+b.dataset.pred], actual = Q.opts[Q.ans], ok = +b.dataset.pred === Q.ans;
        st.answered.add(k);
        st.score = st.score || { ok: 0, n: 0 }; st.score.n++; if (ok) st.score.ok++;
        renderStep();
        $('.ts-lead').insertAdjacentHTML('beforebegin', `<div class="pred-res ${ok ? 'ok' : 'no'}">${ok ? 'Correct' : 'Not quite'}: you answered <b>${esc(pick)}</b>; the ${hyp() ? 'hypothetical' : 'notebook'} answer is <b>${esc(actual)}</b>. <span class="muted">(${st.score.ok} of ${st.score.n} right so far)</span></div>`);
        return;
      }
      const a = b.dataset.a;
      if (a === 'next') { st.step = st.step === T.STEPS.length - 1 ? 0 : st.step + 1; if (st.step === 0) st.answered = new Set(); render(); }
      else if (a === 'prev') { st.step = Math.max(0, st.step - 1); render(); }
      else if (a === 'inspect') AX.inspect(st.R.i);
      else if (a === 'repro') T.onReproduce(st.R.a, st.meta);
      else if (a === 'exp') { st.expOpen = !st.expOpen; render(); }
      else if (a === 'reset') { st.opt = {}; compute(); render(); }
      else if (a === 'exnext' || a === 'exprev') {
        const ex = cfg.examples, j = (ex.indexOf(st.R.a) + (a === 'exnext' ? 1 : ex.length - 1)) % ex.length;
        load(ex[j], st.meta);
      }
    });
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.a === 'predict') { st.predict = t.checked; st.answered = new Set(); renderStep(); return; }
      const k = t.dataset.o; if (!k) return;
      if (k === 'inject') {
        if (t.checked) { const camps = $('.tv-exp')._camps; const pick = camps.find(([i]) => !Object.values(st.base.raw).includes(i)) || camps[0]; st.opt.inject = pick[0]; } else delete st.opt.inject;
      } else if (t.checked) st.opt[k] = true; else delete st.opt[k];
      compute(); renderStep();
    });
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => st.R && renderStep(), 120); });

    return { load, setStep: i => { st.step = i; render(); }, openExperiment: () => { st.expOpen = true; render(); }, get state() { return st; },
      setOpt: (o) => { st.opt = Object.assign({}, o); compute(); render(); }, setExamples: ex => { cfg.examples = ex; } };
  };
})();
