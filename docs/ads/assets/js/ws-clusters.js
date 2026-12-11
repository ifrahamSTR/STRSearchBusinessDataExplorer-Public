/* Attribution Workspace · cluster boards (GHL, Pipedrive), step-by-step validation tutorials with Google Sheets filters and
   formulas, local decision recording, and the analytical journey visuals.
   Data: window.ADS_WSV (build_ws_validation.py). Meta IDs arrive as refs [level, index] and are shown through the page's
   idCell / idText (aliases in the public build, real IDs in the private build or after loading the private key). */
(function () {
  'use strict';
  const AX = window.AX, V = window.ADS_WSV, F = window.ADS_WSF;
  const esc = AX.esc, n = AX.n, $$ = AX.$$;
  let C = null;                        // page context from workspace.js: { idCell, idText, nameOf, hasIds, copyBtn, W, D }

  const LANES_ALL = [
    ['decide', 'Needs your decision', '!', 'One decision covers every contact listed. Open a cluster, validate it with the steps, record your choice.'],
    ['valid', 'Validated · not yet written', '◐', 'Exactly one Meta object fits every contact, and the evidence is shown step by step. Your OK writes them to Copy of GHL_Contacts.'],
    ['unres', 'Unresolved / conflicting', '✕', 'The contact\'s own fields contradict each other or name a later visit. Blank is the safe default.'],
    ['done', 'Completed', '✓', F ? 'Filled in green in the “(filled up)” tabs of the Google Sheets (original tabs unchanged), or written earlier and read back. Kept with their evidence so they can be re-checked or challenged.' : 'Written and read back. Kept with their evidence so they can be re-checked or challenged.'],
    ['none', 'Nothing to recover', '–', 'No Meta evidence in the row. A blank ID here is not missing attribution.']];
  const LANES = F ? LANES_ALL.filter(l => l[0] !== 'valid') : LANES_ALL;   // with the filled-up tabs, validated = completed
  const LANE = Object.fromEntries(LANES_ALL.map(l => [l[0], l]));

  /* ------------------------------------------------------------ the '(filled up)' tabs (workspace-fill.js): completed recoveries vs pending decisions */
  if (F && V) {
    const G = V.ghl, add = (k, v) => { V.lanes[k] = { contacts: (V.lanes[k] ? V.lanes[k].contacts : 0) + v }; };
    G.validated.forEach(c => { c.lane = 'done'; c.filled = true; });
    add('done', V.lanes.valid ? V.lanes.valid.contacts : 0); delete V.lanes.valid;
    Object.entries(F.lane_move.from).forEach(([k, v]) => add(k, -v));
    Object.entries(F.lane_move.to).forEach(([k, v]) => add(k, v));
    G.decisions.forEach(c => { const d = F.dec_delta[c.id]; if (d) { c.contacts += d.rows.length; c.rows_c = (c.rows_c || []).concat(d.rows_c); c.added = d; } });
    F.dec_new.forEach(d => G.decisions.push(Object.assign({}, d, { name: 'P001 values contradicted by the contact’s own names', text: { action: 'Accept the P001 value contact by contact, or keep blank' }, cands: d.cands.map(r => ({ ref: r })), fillHtml: () => n23Html(d) })));
    const h6 = G.done.find(c => c.id === 'H06'); if (h6) h6.p001re = F.p001;
    G.done.push({ id: 'H07', lane: 'done', kind: 'done', date: 'filled up', label: 'Ad IDs from ad names inside the newly verified ad sets', contacts: F.either.filled,
      cells: { Ad: F.either.filled, 'Ad set': F.either.adsets }, rows_c: F.either.rows_c, fillHtml: () => h07Html() });
  }
  const LVL = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', '*': 'Per contact' };
  const IDCOL = { campaign: 'T', adset: 'U', ad: 'V' };
  const BOOK = { ghl: 'GHL book', meta: 'Meta Object Lookups', pd: 'Pipedrive book' };
  const SPAN = { 'Copy of GHL_Contacts': 'M2:W', GHL_Contacts: 'M2:W', Campaigns: 'A2:K', Ad_Sets: 'A2:I', Ads: 'A2:K' };
  const IDISH = new Set(['T', 'U', 'V']);
  const META_ID = { Campaigns: ['A'], Ad_Sets: ['A', 'E'], Ads: ['A', 'F', 'G'] };
  const ACT = { approve: 'Approve or reject', pick: 'Pick one candidate or leave blank', later: 'One switch: accept later visits or keep blank',
    contra: 'Contact by contact, or keep blank', validated: 'Approve to write', done: 'Done', none: '—' };

  /* ------------------------------------------------------------ choices: recorded in this browser only */
  const CH_LS = 'ads-ws-ghl-choices-v1';
  let choices = {};
  try { choices = JSON.parse(localStorage.getItem(CH_LS) || '{}') || {}; } catch (e) { choices = {}; }
  const saveChoices = () => { try { localStorage.setItem(CH_LS, JSON.stringify(choices)); } catch (e) { /* private mode */ } };
  const OPTS = {
    approve: [['approve', 'Approve'], ['reject', 'Reject · leave blank']],
    validated: [['approve', 'Approve · write'], ['reject', 'Reject · leave blank']],
    later: [['accept', 'Accept later-visit IDs'], ['blank', 'Keep blank']],
    contra: [['blank', 'Keep blank'], ['review', 'I will review contact by contact']]
  };
  function choiceText(c) {
    const v = choices[c.id]; if (!v) return '';
    if (c.kind === 'pick') return v.v === 'blank' ? 'Leave blank' : 'Picked ' + (C.idText(c.lv, +v.v));
    const o = (OPTS[c.kind] || []).find(x => x[0] === v.v);
    return o ? o[1] : v.v;
  }

  /* ------------------------------------------------------------ helpers */
  const refHtml = r => Array.isArray(r) ? `${C.idCell(r[0], r[1])} <span class="small muted">${esc(C.nameOf(r[0], r[1]))}</span>` : esc(r == null ? '' : r);
  const refShort = r => Array.isArray(r) ? `<span class="ws-id${C.hasIds() ? '' : ' is-alias'}" title="${esc(C.nameOf(r[0], r[1]))}">${esc(C.idText(r[0], r[1]))}</span>` : esc(r == null ? '' : r);
  const rowsOf = rc => (rc || []).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, k) => a + k));
  const rangesTxt = rc => (rc || []).map(([a, b]) => a === b ? a : a + '–' + b).join(', ');
  const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '–';
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const rx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  const tv = v => Array.isArray(v) ? C.idText(v[0], v[1]) : String(v);
  const usesAlias = f => !C.hasIds() && (f.v || []).some(x => Array.isArray(x[0]));
  function bar(parts, total, cls) {
    return `<span class="wv-bar${cls ? ' ' + cls : ''}" aria-hidden="true">${parts.filter(p => p[0] > 0).map(([v, c, tip]) =>
      `<i class="${c}" style="width:${(100 * v / total).toFixed(3)}%" data-tip="${esc(tip || '')}"></i>`).join('')}</span>`;
  }

  /* ------------------------------------------------------------ Google Sheets: native filter steps + formulas */
  function cond(f, tab, cell) {
    const L = f.L, t = tab.includes(' ') ? `'${tab}'!` : `${tab}!`;
    const rg = cell ? `${L}2` : `${t}${L}2:${L}`;
    const isId = IDISH.has(L) && !META_ID[tab] || (META_ID[tab] || []).includes(L);
    const vals = (f.v || []).map(x => x[0]);
    switch (f.op) {
      case 'in': {
        if (isId) return `REGEXMATCH(${rg}&"",${q('^(?:' + vals.map(v => rx(tv(v))).join('|') + ')$')})`;
        const u = [...new Set(vals.map(v => norm(v).toLowerCase()))];
        return `REGEXMATCH(TRIM(${rg}),${q('(?i)^(?:' + u.map(rx).join('|') + ')$')})`;
      }
      case 'blank': return `LEN(TRIM(${rg}&""))=0`;
      case 'notblank': return `LEN(TRIM(${rg}&""))>0`;
      case 'noid': return `NOT(REGEXMATCH(TRIM(${rg}&""),"^\\d{15,}$"))`;
      case 'has': return `REGEXMATCH(${rg}&"",${q('(?i)[?&](?:' + vals.join('|') + ')[=][^&#]')})`;
      case 'contains': case 'containsid': return `REGEXMATCH(${rg}&"",${q(vals.map(v => rx(tv(v))).join('|'))})`;
      case 'prefix': return `REGEXMATCH(${rg}&"",${q('(?i)^' + vals.map(rx).join('|'))})`;
      case 'lpname': return `REGEXMATCH(${rg}&"",${q('(?i)(?:' + f.rx.map(r => r.replace(/^\(\?i\)/, '')).join('|') + ')')})`;
      case 'before': return `LEFT(${rg},10)<${q(vals[0])}`;
      case 'rows': return cell ? `ISNUMBER(MATCH(ROW(),{${(f._rows || []).join(';')}},0))` : `ISNUMBER(MATCH(ROW(${t}A2:A),{${(f._rows || []).join(';')}},0))`;
    }
    return 'TRUE';
  }
  function native(f, tab) {
    const vals = (f.v || []);
    const custom = () => { const fx = '=' + cond(f, tab, true); return fx.length > 140 ? `Filter by condition → <i>Custom formula is</i> ${C.copyBtn(fx, 'Copy custom formula')} <span class="small muted">(${fx.length} characters — paste it)</span>` : `Filter by condition → <i>Custom formula is</i> <code class="wv-code">${esc(fx)}</code>`; };
    switch (f.op) {
      case 'in': return vals.length > 1 || !Array.isArray(vals[0] && vals[0][0]) ? `Filter by values → tick ${vals.length === 1 ? 'the value' : 'these ' + vals.length + ' values'}` : 'Filter by values → tick the ID';
      case 'blank': return 'Filter by condition → <i>Is empty</i>';
      case 'notblank': return 'Filter by condition → <i>Is not empty</i>';
      case 'noid': return 'No Meta ID: empty or a GHL workflow ID · ' + custom();
      case 'has': return vals.length === 1 ? `Filter by condition → <i>Text contains</i> <code class="wv-code">${esc(vals[0][0])}=</code>` : custom();
      case 'contains': case 'containsid': return `Filter by condition → <i>Text contains</i> the ID`;
      case 'prefix': return `Filter by condition → <i>Text starts with</i> <code class="wv-code">${esc(vals[0][0])}</code>`;
      case 'lpname': return `The name as a URL parameter <code class="wv-code">${esc(f.key)}=</code> (any encoding) · ` + custom();
      case 'before': return `Created before ${esc(vals[0][0])} · ` + custom();
      case 'rows': return `Only the listed sheet rows (${n(f.n || 0)}) · ` + `<i>Custom formula is</i> <code class="wv-code">=ISNUMBER(MATCH(ROW(),{…},0))</code>`;
    }
    return '';
  }
  function valsHtml(f) {
    if (f.op === 'rows') return `<span class="small muted">${n(f.n)} rows</span>`;
    if (f.op === 'noid' || f.op === 'blank' || f.op === 'notblank') return '';
    const v = f.v || [];
    const shown = v.slice(0, 6).map(([x, k]) => `<span class="wv-val">${Array.isArray(x) ? refShort(x) + C.copyBtn(tv(x), 'Copy ID') : `“${esc(x)}”` + C.copyBtn(x, 'Copy value')}${k != null ? ` <span class="muted">${n(k)}</span>` : ''}</span>`).join('');
    return shown + (v.length > 6 ? `<span class="small muted"> +${v.length - 6} more</span>` : '');
  }
  function passHtml(p, cls) {
    const tab = p.tab;
    const fs = p.f.map((f, i) => ({ ...f, _rows: f.op === 'rows' ? (cls && cls.rows || []) : null }));
    const conds = fs.map(f => cond(f, tab, false));
    const t = tab.includes(' ') ? `'${tab}'!` : `${tab}!`;
    const isGhl = p.book === 'ghl';
    const guard = `LEN(${t}A2:A)>0`;
    const list = isGhl ? `=FILTER({ROW(${t}A2:A),${t}G2:G,${t}M2:W},${[guard].concat(conds).join(',')})` : `=FILTER(${t}${SPAN[tab]},${[guard].concat(conds).join(',')})`;
    const count = `=ARRAYFORMULA(SUM((${guard})*${conds.map(c => '(' + c + ')').join('*')}))`;
    const distF = p.dist ? `=QUERY({FILTER(${t}${p.dist.L}2:${p.dist.L},${[guard].concat(conds).join(',')})},"select Col1, count(Col1) group by Col1 order by count(Col1) desc label count(Col1) 'contacts'")` : '';
    const alias = p.f.some(usesAlias);
    const rec = p.rec ? recHtml(p.rec) : '';
    return `<div class="wv-pass">
      <div class="wv-ph"><span class="wv-book">${esc(BOOK[p.book] || p.book)} › <b>${esc(tab)}</b></span> <span>${esc(p.title)}</span> <span class="wv-res">→ <b>${n(p.rows)}</b> rows</span></div>
      <div class="tbl-wrap"><table class="tbl wv-ft"><thead><tr><th>#</th><th>Column</th><th>How to filter</th><th>Values (rows)</th><th class="r">Rows left</th></tr></thead><tbody>
        ${p.f.map((f, i) => `<tr><td class="muted">${i + 1}</td><td class="nowrap"><b>${esc(f.L === '#' ? 'row' : f.L)}</b> <span class="small muted">${esc(f.h)}</span></td><td class="small">${native(f, tab)}</td><td class="wv-vals">${valsHtml(f)}</td><td class="r"><b>${n(f.left)}</b></td></tr>`).join('')}
      </tbody></table></div>
      ${p.names ? `<p class="small">Names on those rows: ${p.names.map(([k, v]) => `“${esc(k)}” <span class="muted">${n(v)}</span>`).join(' · ')}</p>` : ''}
      ${p.ids ? `<p class="small">Matching objects: ${p.ids.map(refShort).join(' · ') || '<span class="muted">none</span>'}</p>` : ''}
      ${p.dist ? `<div class="wv-dist"><span class="small muted">Column ${esc(p.dist.L)} (${esc(p.dist.h)}) on these rows:</span> ${p.dist.v.map(([k, v]) => `<span class="wv-val">${Array.isArray(k) ? refShort(k) : esc(k)} <span class="muted">${n(v)}</span></span>`).join('')}${p.dist.more ? ` <span class="small muted">+${p.dist.more} more values</span>` : ''}</div>` : ''}
      <details class="wv-fxd"><summary class="small">Formulas to paste in an empty tab of the ${esc(BOOK[p.book] || '')}${alias ? ' <span class="wv-warn">IDs are aliases: load the private key for real IDs</span>' : ''}</summary>
        <div class="wv-fx"><span class="small muted">List the rows${isGhl ? ' (sheet row, Created, M–W)' : ''}</span><code class="wv-code wv-long">${esc(list)}</code>${C.copyBtn(list, 'Copy formula')}</div>
        <div class="wv-fx"><span class="small muted">Count — expect ${n(p.rows)}</span><code class="wv-code wv-long">${esc(count)}</code>${C.copyBtn(count, 'Copy formula')}</div>
        ${distF ? `<div class="wv-fx"><span class="small muted">Values of column ${esc(p.dist.L)} with counts</span><code class="wv-code wv-long">${esc(distF)}</code>${C.copyBtn(distF, 'Copy formula')}</div>` : ''}
      </details>
      ${rec}${p.note ? `<p class="small muted">${esc(p.note)}</p>` : ''}</div>`;
  }
  function recHtml(r) {
    const same = r.both === r.of && !r.extra.length;
    return `<div class="wv-rec ${same ? 'is-ok' : ''}"><b>${same ? '✓ Exactly the cluster' : `${n(r.both)} of the ${n(r.of)} cluster rows`}</b>${r.extra.length ? ` · the filter also returns ${n(r.extra.reduce((s, x) => s + x[1], 0))} rows that sit elsewhere: ${r.extra.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}` : ''}${r.missing.length ? ` · not returned: ${r.missing.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}` : ''}</div>`;
  }

  /* ------------------------------------------------------------ tutorial blocks */
  function fieldsHtml(F) {
    if (!F) return '';
    return `<div class="tbl-wrap"><table class="tbl wv-fl"><thead><tr><th>Col</th><th>Header</th><th class="r">Filled</th><th class="r">Blank</th><th>Most frequent values / states</th></tr></thead><tbody>
      ${F.map(f => `<tr class="${f.blank && f.filled === 0 ? 'muted' : ''}"><td><b>${f.L}</b></td><td class="small">${esc(f.h)}</td><td class="r">${n(f.filled)}</td><td class="r ${f.blank ? 'wv-miss' : ''}">${n(f.blank)}</td>
        <td class="small">${f.states ? f.states.map(([k, v]) => `${esc(k)} ${n(v)}`).join(' · ') + (f.top && f.top.length ? ' — ' + f.top.map(([k, v]) => refShort(k) + ' ' + n(v)).join(' · ') : '')
          : (f.top || []).map(([k, v]) => `${['R', 'W'].includes(f.L) ? esc(k) + '=' : '“' + esc(k) + '”'} <span class="muted">${n(v)}</span>`).join(' · ')}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function paramsHtml(ps) {
    return (ps || []).map(([k, v]) => `<span class="wv-par"><b>${esc(k)}</b>${v == null ? '' : '=' + (Array.isArray(v) ? refShort(v) : esc(v))}</span>`).join(' ');
  }
  const cellH = v => v === '' || v == null ? '<span class="muted">–</span>' : Array.isArray(v) ? refShort(v) : `<span class="wv-inv">${esc(v)}</span>`;
  function samplesHtml(S) {
    if (!S || !S.length) return '<p class="small muted">No records.</p>';
    return `<div class="tbl-wrap"><table class="tbl wv-smp"><thead><tr><th>Row</th><th>Created</th><th>M · N</th><th>O utm_campaign</th><th>Q utm_term</th><th>P utm_content</th><th>S</th><th>T</th><th>U</th><th>V</th><th>Landing page (W) parameters</th><th>Note</th></tr></thead><tbody>
      ${S.map(s => `<tr><td><b>${s.row}</b></td><td class="nowrap small">${esc(s.c)}</td><td class="small">${esc(s.M)}${s.N ? ' · ' + esc(s.N) : ''}</td><td class="small">${esc(s.O)}</td><td class="small">${esc(s.Q)}</td><td class="small">${esc(s.P)}</td>
        <td class="small">${cellH(s.S)}</td>${['T', 'U', 'V'].map(L => `<td class="small">${cellH(s[L])}${s.raw && s.raw[L] !== undefined ? `<div class="muted">orig: ${cellH(s.raw[L])}</div>` : ''}${s.to && s.to[L] ? `<div class="wv-to">→ ${refShort(s.to[L])}</div>` : ''}</td>`).join('')}
        <td class="small wv-pars">${paramsHtml(s.W)}${s.Rp ? `<div class="muted">referrer: ${paramsHtml(s.Rp)}</div>` : ''}</td><td class="small">${esc(s.note || '')}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">To jump to a row, type its cell (e.g. <code>A${S[0].row}</code>) in the Name box left of the formula bar and press Enter. “orig” = the value in the original GHL_Contacts tab when it differs.</p>`;
  }
  function checksHtml(K) {
    if (!K || !K.length) return '';
    return `<ul class="wv-checks">${K.map(([t, ok, d]) => `<li class="${ok ? 'ok' : 'no'}"><span aria-hidden="true">${ok ? '✓' : '!'}</span> ${esc(t)}${d ? ` <span class="small muted">— ${esc(d)}</span>` : ''}</li>`).join('')}</ul>`;
  }
  function candsHtml(c) {
    if (!c.cands || !c.cands.length) return '';
    return `<div class="tbl-wrap"><table class="tbl wv-cd"><thead><tr><th>Candidate</th><th>Meta name</th><th>Created</th>${c.lv !== 'campaign' ? '<th>Parent</th>' : ''}<th class="r">Fits</th><th class="r">Arrived earlier</th><th>Independent sightings of the name next to this ID</th></tr></thead><tbody>
      ${c.cands.map(x => `<tr><td class="nowrap">${C.idCell(x.ref[0], x.ref[1])}</td><td class="small">${x.meta_name ? esc(x.meta_name) : '<span class="muted">(no Meta name)</span>'}${x.aliases && x.aliases.length ? `<div class="muted">seen as ${x.aliases.map(a => '“' + esc(a) + '”').join(' · ')}</div>` : ''}</td>
        <td class="small nowrap">${esc(x.created)}</td>${c.lv !== 'campaign' ? `<td class="small">${x.parent ? refShort(x.parent) : ''}</td>` : ''}<td class="r"><b>${n(x.fits || 0)}</b></td><td class="r ${x.later ? 'wv-miss' : ''}">${n(x.later)}</td>
        <td class="small">${x.sight ? `<b>${n(x.sight)}</b> contacts · rows ${x.sight_rows.slice(0, 10).join(', ')}${x.sight > 10 ? ' …' : ''}${C.copyBtn(x.sight_rows.join(', '), 'Copy rows')}` : '<span class="muted">none</span>'}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">Fits = contacts of this cluster for which the candidate survives every check (name, parent in the row, creation date). Sightings = other contacts whose ${LVL[c.lv].toLowerCase()} ID came from the original tab or their own URL and who carried this name — the independent evidence; IDs written on 10–11 Dec, P001 and proposals never count.</p>`;
  }
  function excHtml(c) {
    const parts = [];
    const u = c.union;
    if (u && (u.extra.length || u.missing.length)) {
      parts.push(`<p class="small"><b>Paths 1 + 2 together return ${n(u.rows)} rows</b>; ${n(u.both)} of the ${n(u.of)} cluster rows.${u.extra.length ? ` The other ${n(u.rows - u.both)} carry the same name but sit elsewhere: ${u.extra.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')} — they are not part of this decision.` : ''}
        ${u.extra_rows && u.extra_rows.length ? `<span class="muted">rows ${u.extra_rows.slice(0, 12).join(', ')}${u.extra_rows.length > 12 ? ' …' : ''}</span>${C.copyBtn(u.extra_rows.join(', '), 'Copy rows')}` : ''}
        ${u.missing.length ? ` Not returned: ${u.missing.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}.` : ''}</p>`);
    } else if (u) parts.push(`<p class="small">✓ Paths 1 + 2 together return exactly the ${n(u.of)} contacts of the cluster.</p>`);
    (c.exc || []).forEach(x => parts.push(`<div class="wv-exc"><b>${esc(x.t)}</b> ${x.ref ? refHtml(x.ref) : ''}
      ${x.why ? `<div class="small">${x.why.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}</div>` : ''}
      ${x.rows && x.rows.length ? `<div class="small muted">rows ${x.rows.slice(0, 15).join(', ')}${x.rows.length > 15 ? ' …' : ''}${C.copyBtn(x.rows.join(', '), 'Copy rows')}</div>` : ''}
      ${x.samples ? samplesHtml(x.samples) : ''}</div>`));
    if (c.siblings && c.siblings.length) {
      parts.push(`<p class="small"><b>The other ${c.siblings.length} ${LVL[c.lv].toLowerCase()}s of the same parent</b> (the alternatives) — none carries the contacts' name:</p>
        <div class="tbl-wrap"><table class="tbl wv-sib"><thead><tr><th>${LVL[c.lv]}</th><th>Meta name / seen as</th><th class="r">Name fits</th><th class="r">Created after the contact</th></tr></thead><tbody>
        ${c.siblings.slice(0, 14).map(s => `<tr><td class="nowrap">${refShort(s.ref)}</td><td class="small">${s.meta_name ? esc(s.meta_name) : '<span class="muted">(no Meta name)</span>'}${s.aliases.length ? ` <span class="muted">· seen as ${s.aliases.map(a => '“' + esc(a) + '”').join(' · ')}</span>` : ''}</td><td class="r ${s.name_fits ? 'wv-miss' : ''}">${n(s.name_fits)}</td><td class="r">${n(s.later)}</td></tr>`).join('')}
        </tbody></table></div>${c.siblings.length > 14 ? `<p class="small muted">+${c.siblings.length - 14} more, none fits.</p>` : ''}`);
    }
    return parts.join('') || '<p class="small muted">None.</p>';
  }
  function decisionBox(c) {
    if (!['decide', 'valid', 'unres'].includes(c.lane)) return '';
    const cur = choices[c.id];
    let opts;
    if (c.kind === 'pick') opts = c.cands.map(x => [String(x.ref[1]), `${tv(x.ref)} · ${n(x.fits || 0)} fit`]).concat([['blank', 'Leave blank']]);
    else opts = OPTS[c.kind] || [];
    return `<div class="wv-decide" data-id="${c.id}"><div><span class="wv-lane l-${c.lane}">${LANE[c.lane][2]} ${esc(LANE[c.lane][1])}</span> <b>Your action:</b> ${esc(c.text && c.text.action || ACT[c.kind])}</div>
      <div class="wv-opts" role="group" aria-label="Your choice for ${c.id}">${opts.map(([v, l]) => `<button type="button" class="btn sm${cur && cur.v === v ? ' is-on' : ''}" data-choice="${esc(v)}" aria-pressed="${!!(cur && cur.v === v)}">${esc(l)}</button>`).join('')}
        ${cur ? `<button type="button" class="btn sm ghost" data-choice="">Undo</button>` : ''}</div>
      <p class="small muted">Recorded in this browser only — nothing is written. When you are done, use “Copy my choices” above and send them; ${F ? 'approved values go into the notebook’s decision table, and its rerun writes them to GHL_Contacts (filled up), checking that the original sheets stay unchanged.' : 'the notebook writes approved values to Copy of GHL_Contacts and reads them back.'}</p></div>`;
  }
  function step(t, body) { return body ? `<li><h4>${t}</h4>${body}</li>` : ''; }
  function tutorial(c) {
    if (c.fillHtml) return decisionBox(c) + c.fillHtml();
    const T = c.filled ? Object.assign({}, c.text || {}, { action: 'Filled in green in GHL_Contacts (filled up), with the rule in its provenance columns; the original GHL_Contacts tab is unchanged.' }) : (c.text || {});
    const note = c.filled ? `<p class="wv-fillnote">✓ <b>Filled up.</b> These values are in <code>GHL_Contacts (filled up)</code> (green), with the rule in the provenance columns X–AB. The evidence below is the evidence they were validated on.</p>`
      : c.added ? `<p class="wv-fillnote">+${n(c.added.rows.length)} contacts since the P001 reassessment (${Object.entries(c.added.from).map(([k, v]) => `${esc(k.toLowerCase())}: ${v}`).join(', ')}): their P001 values are no longer filled. Sheet rows ${esc(rangesTxt(c.added.rows_c))}. The filters below were evaluated before they joined.</p>` : '';
    const P = c.passes || [];
    const isIndep = p => p.book === 'ghl' && p.dist && !p.rec;
    const ghlPasses = P.filter(p => p.book === 'ghl' && !isIndep(p));
    const indep = P.filter(isIndep);
    const metaP = P.filter(p => p.book === 'meta');
    const rowsC = c.rows_c ? rowsOf(c.rows_c) : [];
    const pat = (T.pattern ? `<p>${esc(T.pattern)}</p>` : '') +
      (c.var && c.var.length ? `<p class="small">Spellings in column ${IDCOL[c.lv] ? { campaign: 'O', adset: 'Q', ad: 'P' }[c.lv] : ''}: ${c.var.map(([k, v]) => `“${esc(k)}” <span class="muted">${n(v)}</span>`).join(' · ')}${c.url_only ? ` · <b>${n(c.url_only)}</b> only in the landing page` : ''}</p>` : '') +
      (c.keys ? `<p class="small">Where the IDs were found: ${c.keys.map(([k, v]) => `${esc(k)} <span class="muted">${n(v)}</span>`).join(' · ')}</p>` : '') +
      (c.reasons && c.reasons.length ? `<p class="small">Hold reasons: ${c.reasons.map(([k, v]) => `${esc(k)} <span class="muted">${n(v)}</span>`).join(' · ')}</p>` : '');
    const repro = ghlPasses.map(p => passHtml(p, { rows: rowsC })).join('') + (rowsC.length ? `<p class="small muted">All ${n(rowsC.length)} sheet rows of the cluster: ${esc(rangesTxt(c.rows_c).slice(0, 220))}${rangesTxt(c.rows_c).length > 220 ? ' …' : ''} ${C.copyBtn(rowsC.join(', '), 'Copy row numbers')}</p>` : '');
    const meta = candsHtml(c) + metaP.map(p => passHtml(p, null)).join('') + (c.later_objs ? laterHtml(c) : '') + (c.obj && !c.cands ? `<p>${refHtml(c.obj)}</p>` : '');
    let extra = '';
    if (c.agree) extra = `<div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>Level</th><th class="r">URL ID = ID already in the original tab</th><th class="r">Differs</th></tr></thead><tbody>${c.agree.map(a => `<tr><td>${LVL[a.lv]}</td><td class="r"><b>${n(a.agree)}</b></td><td class="r">${n(a.differ)}</td></tr>`).join('')}</tbody></table></div><p class="small muted">Contacts whose original tab already held a valid ID AND whose own URL names one: the method's track record. “Differs” includes URLs naming two IDs at one level (held).</p>`;
    if (c.p001) extra = p001Html(c);
    if (c.groups) extra = c.groups.map(g => `<details class="wv-sub"><summary><b>${esc(g.reason)}</b> <span class="muted">· ${n(g.contacts)} contacts</span></summary>${samplesHtml(g.samples)}<p class="small muted">Rows: ${esc(rangesTxt(g.rows_c).slice(0, 200))} ${C.copyBtn(rowsOf(g.rows_c).join(', '), 'Copy rows')}</p></details>`).join('');
    if (c.evidence) extra += `<p class="small">${extra ? 'Meta evidence of these contacts: ' : ''}${c.evidence.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}</p>`;
    return `${decisionBox(c)}${note}<ol class="wv-steps">
      ${step('How the pattern was identified', pat)}
      ${step('Reproduce it in Google Sheets', repro)}
      ${step('What these rows hold now (columns M–W)', fieldsHtml(c.fields))}
      ${step(c.later_objs ? 'The later objects' : 'Meta objects and IDs', meta)}
      ${step('Independent check in the original tab', indep.map(p => passHtml(p, null)).join(''))}
      ${step(c.p001 ? 'Re-check of P001 on GHL + Meta alone' : c.agree ? 'How the method was validated' : c.groups ? 'The contradictions, by kind' : 'Meta evidence of these contacts', extra)}
      ${step('Representative records', c.samples ? samplesHtml(c.samples) : '')}
      ${step('Exceptions and alternative candidates', (c.union || c.exc || c.siblings) ? excHtml(c) : '')}
      ${step('Checks the code ran', checksHtml(c.checks))}
      ${step('Why the recovery is justified · what was or would be written', (T.why ? `<p>${esc(T.why)}</p>` : '') + (T.action ? `<p><b>${esc(T.action)}</b></p>` : ''))}
    </ol>`;
  }
  function laterHtml(c) {
    return `<div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>Object named in the contacts' own fields</th><th>Created</th><th class="r">Contacts</th><th>Contacts created</th></tr></thead><tbody>
      ${c.later_objs.map(o => `<tr><td>${refHtml(o.ref)}</td><td class="nowrap">${esc(o.created)}</td><td class="r">${n(o.contacts)}</td><td class="small nowrap">${esc(o.first)} → ${esc(o.last)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function progressHtml(R, col) {
    const P = R.progress, outs = [...new Set(P.ghl.map(x => x[1]))].sort((a, b) => (a.startsWith('complete') ? 0 : 1) - (b.startsWith('complete') ? 0 : 1) || a.localeCompare(b));
    const g = (c, o) => (P.ghl.find(x => x[0] === c && x[1] === o) || [0, 0, 0])[2];
    const pdc = (cat, c) => (P.pd.by_class.find(x => x[0] === cat && x[1] === c) || [0, 0, 0])[2];
    const tot = o => R.classes.reduce((s, x) => s + g(x[0], o), 0);
    return `<details class="wv-sub" open><summary><b>P001 in the history: where its contacts stand, and what Pipedrive receives from them</b> <span class="muted">· GHL cluster → Pipedrive</span></summary>
      <p class="small">P001 is no longer a separate mechanism. After the reassessment its contacts are judged like every other contact: confirmed ones are <i>complete</i>, the others sit in the same decision clusters as everyone else. The Pipedrive deals then receive whatever GHL holds today.</p>
      <div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>P001 class</th>${outs.map(o => `<th class="r">${esc(o)}</th>`).join('')}<th class="r">Contacts</th><th class="r">Filled Pipedrive deals (C)</th><th class="r">Deals still waiting (P)</th></tr></thead><tbody>
      ${R.classes.map(([k, v]) => `<tr><td><span class="wv-lg ${col[k]}"></span> ${esc(k)}</td>${outs.map(o => `<td class="r">${g(k, o) ? n(g(k, o)) : '<span class="muted">–</span>'}</td>`).join('')}<td class="r"><b>${n(v)}</b></td><td class="r">${pdc('C', k) ? n(pdc('C', k)) : '<span class="muted">–</span>'}</td><td class="r">${pdc('P', k) ? n(pdc('P', k)) : '<span class="muted">–</span>'}</td></tr>`).join('')}
      <tr><td><b>All P001 contacts</b></td>${outs.map(o => `<td class="r"><b>${n(tot(o))}</b></td>`).join('')}<td class="r"><b>${n(R.classes.reduce((s, x) => s + x[1], 0))}</b></td><td class="r"><b>${n(P.pd.via.C || 0)}</b></td><td class="r"><b>${n(P.pd.via.P || 0)}</b></td></tr></tbody></table></div>
      <p class="small muted"><b>${n(P.pd.via.C || 0)}</b> of the ${n(P.pd.filled)} filled Pipedrive deals rest on a P001 value; the other ${n(P.pd.filled - (P.pd.via.C || 0))} come from rules that never used P001. Deals whose contact was “Manually validated (Pipedrive)” are not independent evidence for Pipedrive: the validation itself used those deals. They are filled because GHL and Meta contradict nothing, and they stay identifiable in the <code>ghl_value_sources</code> column (“8 P001 (reassessed)”).</p></details>`;
  }
  function p001ReHtml(R) {
    const tot = R.classes.reduce((s, x) => s + x[1], 0);
    const col = { 'Independently confirmed': 's-done', 'Partially confirmed': 's-validh', 'Manually validated (Pipedrive)': 's-valid', 'Partially confirmed, no Pipedrive support': 's-decide', Contradictory: 's-unres', Unresolved: 's-none' };
    return `<div class="wv-p001"><p><b>Reassessment against the new GHL and Meta evidence.</b> Each P001 value was resolved again by the Meta-chain resolver. P001 values themselves were never used as evidence: the anchors are original or own-URL IDs only, and names are read in either role. Each level is <i>confirmed</i> (GHL + Meta single out the P001 object), <i>consistent</i> (it fits, but so do others) or <i>contradicted</i>. Pipedrive (deal ≤ 24 h after the contact) is used only where GHL and Meta cannot decide.</p>
      ${bar(R.classes.map(([k, v]) => [v, col[k], `${k}: ${v}`]), tot, 'wide')}
      <div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>Class</th><th class="r">Contacts</th><th class="r">Cells filled</th><th class="r">Pipedrive support</th><th>Filled</th></tr></thead><tbody>
      ${R.classes.map(([k, v, cl, ps]) => `<tr><td><span class="wv-lg ${col[k]}"></span> ${esc(k)}</td><td class="r"><b>${n(v)}</b></td><td class="r">${n(cl)}</td><td class="r">${n(ps)}</td><td class="small">${esc({ 'Independently confirmed': 'all levels', 'Partially confirmed': 'all levels', 'Manually validated (Pipedrive)': 'all levels (your manual check + the deal)', 'Partially confirmed, no Pipedrive support': 'confirmed levels only', Contradictory: 'only confirmed levels above the contradiction', Unresolved: 'nothing' }[k] || '')}</td></tr>`).join('')}</tbody></table></div>
      ${R.progress ? progressHtml(R, col) : ''}
      <details class="wv-sub"><summary><b>Campaign · ad set · ad, per contact</b> <span class="muted">· ${R.patterns.length} patterns</span></summary><div class="tbl-wrap"><table class="tbl wv-sm"><tbody>${R.patterns.map(([l, k, v]) => `<tr><td class="small">${esc(l)}</td><td class="small">${esc(k)}</td><td class="r">${n(v)}</td></tr>`).join('')}</tbody></table></div></details>
      <details class="wv-sub" open><summary><b>The ${R.rows.length} contacts not filled in full</b> <span class="muted">· contradictory, unresolved, partial without Pipedrive</span></summary><div class="tbl-wrap"><table class="tbl wv-smp"><thead><tr><th>Row</th><th>Class</th><th>Created</th><th>utm_campaign (O)</th><th>utm_term (Q)</th><th>utm_content (P)</th><th>Levels</th><th>Filled</th><th>Why</th><th>Now</th></tr></thead><tbody>
      ${R.rows.map(x => `<tr><td><b>${x.row}</b></td><td class="small">${esc(x.cls)}</td><td class="small nowrap">${esc(x.created)}</td><td class="small">${esc(x.camp)}</td><td class="small">${esc(x.term)}</td><td class="small">${esc(x.content)}</td><td class="small">${esc(x.levels)}</td><td class="small">${esc(x.filled)}</td><td class="small">${esc(x.why)}</td><td class="ws-cid">${esc(x.now)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">Sheet rows of <code>GHL_Contacts</code>. “Now” = the decision that holds the contact, or <i>complete</i> when another back-tested rule completed it.</p></details></div>`;
  }
  function h07Html() {
    const E = F.either;
    return `<ol class="wv-steps">
      ${step('How the pattern was identified', `<p>The validated recoveries filled the <b>ad set</b> of 1,047 contacts that still had no Ad ID. Inside a verified ad set (or, without one, a verified campaign), the ad name the contact carries can single out its ad. For every such contact the resolver reads <code>utm_term</code> (Q) and <code>utm_content</code> (P) in either role, plus the names in the landing-page URL, and keeps the ads whose Meta name, or ID-backed alias, matches. Contacts held as contradictory or later visits are skipped.</p>
        <div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>Where the contact carried the ad name</th><th>Where the verified ad set came from</th><th class="r">Ad IDs filled</th></tr></thead><tbody>${E.where.map(w => `<tr><td class="small">${esc(w[0])}</td><td class="small">${esc(w[1])}</td><td class="r"><b>${n(w[2])}</b></td></tr>`).join('')}</tbody></table></div>
        <p class="small muted">None of the filled Ad IDs needed the reversed reading: the name sat in <code>utm_content</code>, its standard place, or in the URL. What made them recoverable is the ad set verified just before. On contacts whose Ad ID is known, the ad name sits in <code>utm_term</code> only rarely, so reading both fields is a safeguard, not the source of the gain.</p>`)}
      ${step('Back-test on contacts whose Ad ID is known', `<div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>Situation</th><th>Ad evidence</th><th class="r">Predictions</th><th class="r">Wrong</th><th>Trusted</th></tr></thead><tbody>${E.backtest.map(b => `<tr><td class="small">${esc(b[0])}</td><td class="small">${esc(b[1])}</td><td class="r">${n(b[2])}</td><td class="r">${b[3]}</td><td>${b[4] === 'yes' ? '<span class="ws-ok">yes</span>' : '<span class="muted">no</span>'}</td></tr>`).join('')}</tbody></table></div><p class="small muted">Leave-one-out: each known Ad ID is hidden and predicted from the names; a signature is trusted with ≥ 100 predictions and 0 wrong.</p>`)}
      ${step('Outcome', `<div class="tbl-wrap"><table class="tbl wv-sm"><tbody>${E.outcomes.map(o => `<tr><td class="small">${esc(o[0])}</td><td class="small">${esc(o[1])}</td><td class="r"><b>${n(o[2])}</b></td></tr>`).join('')}</tbody></table></div>
        <p><b>${n(E.filled)}</b> Ad IDs filled (+${n(E.adsets)} ad sets as their Meta parents). <b>${n(E.ambiguous)}</b> stay blank because several ads of the campaign / ad set share the name; their <code>open_decision</code> cell says “ambiguous Ad ID”. The earlier rough count of ≈ 1,143 potentially recoverable Ad IDs is now exact: ${n(E.filled + E.ambiguous)} candidates, ${n(E.filled)} validated.</p>`)}
      ${step('Representative records', `<div class="tbl-wrap"><table class="tbl wv-smp"><thead><tr><th>Row</th><th>utm_campaign (O)</th><th>utm_term (Q)</th><th>utm_content (P)</th><th>Name found in</th><th>Ad filled</th><th>Its ad set</th><th>Evidence</th></tr></thead><tbody>${E.samples.map(x => `<tr><td><b>${x.row}</b></td><td class="small">${esc(x.camp)}</td><td class="small">${esc(x.term)}</td><td class="small">${esc(x.content)}</td><td class="small">${esc(x.where || '')}</td><td class="small">${refHtml(x.ad)}</td><td class="small">${refShort(x.adset)}</td><td class="small">${esc(x.sit)}: ${esc(x.ev)}</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted">All ${n(rowsOf(E.rows_c).length)} sheet rows ${C.copyBtn(rowsOf(E.rows_c).join(', '), 'Copy row numbers')}</p>`)}
      ${step('What was written', `<p>Column V (and U where it was blank) of <code>GHL_Contacts (filled up)</code>, in green; provenance “9 ad name in either role · situation: evidence”. By evidence: ${E.by_ev.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}.</p>`)}
    </ol>`;
  }
  function n23Html(d) {
    return `<ol class="wv-steps">
      ${step('Why these contacts are here', `<p>The P001 reassessment confirms these contacts’ campaign, but their own names contradict the P001 ad set and ad: <code>utm_term</code> and <code>utm_content</code> both carry the ad name, and the P001 ad set’s Meta name does not match. The campaign is filled; the ad set and ad stay blank unless you accept the P001 value.</p>`)}
      ${step('The contacts', `<div class="tbl-wrap"><table class="tbl wv-smp"><thead><tr><th>Row</th><th>Created</th><th>utm_campaign (O)</th><th>utm_term (Q)</th><th>utm_content (P)</th><th>Levels</th><th>Why</th></tr></thead><tbody>${d.samples.map(x => `<tr><td><b>${x.row}</b></td><td class="small nowrap">${esc(x.created)}</td><td class="small">${esc(x.camp)}</td><td class="small">${esc(x.term)}</td><td class="small">${esc(x.content)}</td><td class="small">${esc(x.levels)}</td><td class="small">${esc(x.why)}</td></tr>`).join('')}</tbody></table></div>`)}
      ${step('The P001 candidate', `<p>${d.cands.map(refHtml).join('<br>')}</p>`)}
      ${step('Your choice', '<p>Keep blank (the safe default), or accept the P001 ad contact by contact after checking the deal.</p>')}
    </ol>`;
  }
  function p001Html(c) {
    const p = c.p001, tot = p.unique + p.several + p.excluded + p.other;
    return (c.p001re ? p001ReHtml(c.p001re) + '<p class="small muted">Earlier re-check (12 Dec, standard reading):</p>' : '') + `<div class="wv-p001">${bar([[p.unique, 's-done', 'Only chain that fits: ' + p.unique], [p.several, 's-valid', 'Fits, other chains fit too: ' + p.several], [p.excluded + p.other, 's-unres', 'Contradicted: ' + (p.excluded + p.other)]], tot, 'wide')}
      <p class="small"><span class="wv-lg s-done"></span> only chain that fits <b>${n(p.unique)}</b> · <span class="wv-lg s-valid"></span> consistent, other chains fit too <b>${n(p.several)}</b> · <span class="wv-lg s-unres"></span> contradicted <b>${n(p.excluded + p.other)}</b></p>
      <div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>P001 campaign name (column O)</th><th class="r">P001 contacts</th><th class="r">Campaign IDs seen with this name by independent contacts</th></tr></thead><tbody>
      ${p.names.map(([k, v, s]) => `<tr><td>${esc(k)}</td><td class="r">${n(v)}</td><td class="r ${s > 1 ? 'wv-miss' : ''}">${s == null ? '–' : n(s)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">The P001 ads: ${p.top_ads.map(([r, k]) => refShort(r) + ' ' + n(k)).join(' · ')}${p.ads > p.top_ads.length ? ` … (${p.ads} ads)` : ''}.</p></div>`;
  }

  /* ------------------------------------------------------------ the GHL board */
  const st = { lane: 'open', q: '', open: new Set() };
  function allGhl() {
    const G = V.ghl;
    return [].concat(G.decisions, G.validated, G.done, G.none);
  }
  function title(c) {
    if (c.fillHtml && c.name) return c.name;
    if (c.lane === 'done' || c.lane === 'none') return c.label || c.name;
    if (c.kind === 'later') return 'Later visits: Meta objects created after the contact';
    if (c.kind === 'contra') return 'Stale names and contradictory attribution';
    return c.name;
  }
  function candSum(c) {
    if (c.kind === 'validated' && c.obj) return refShort(c.obj) + (C.nameOf(c.obj[0], c.obj[1]) && C.nameOf(c.obj[0], c.obj[1]) !== '(no name in Meta)' ? '' : ' <span class="small muted">no Meta name</span>');
    if (!c.cands || !c.cands.length) return '';
    if (c.cands.length === 1) return refShort(c.cands[0].ref);
    return `<span class="small"><b>${c.cands.length}</b> candidates</span>`;
  }
  function cardHtml(c) {
    const ch = choiceText(c), open = st.open.has(c.id);
    const cells = c.cells ? Object.entries(c.cells).map(([k, v]) => `${k} ${n(v)}`).join(' · ') : '';
    return `<details class="wv-card l-${c.lane}" data-id="${c.id}"${open ? ' open' : ''}><summary>
      <span class="wv-lane l-${c.lane}" title="${esc(LANE[c.lane][1])}">${LANE[c.lane][2]}</span><span class="wv-cid">${c.id}</span>
      <span class="wv-ttl">${esc(title(c))}${c.lv && c.lv !== '*' ? ` <span class="wv-lvl">${LVL[c.lv]}</span>` : ''}${c.date ? ` <span class="wv-lvl">${esc(c.date)}</span>` : ''}</span>
      <span class="wv-n"><b>${n(c.contacts)}</b> <span class="small muted">contacts</span></span>
      <span class="wv-cs">${c.lane === 'done' && !c.filled ? `<span class="small muted">${esc(cells)}</span>` : candSum(c)}</span>
      <span class="wv-act">${c.filled ? '<span class="small">filled up</span>' : c.lane === 'done' || c.lane === 'none' ? '' : esc(ACT[c.kind])}</span>
      <span class="wv-mine">${ch ? `<span class="wv-chosen">${esc(ch)}</span>` : ['decide', 'valid', 'unres'].includes(c.lane) ? '<span class="small muted">open</span>' : ''}</span>
    </summary><div class="wv-body"${open ? ' data-done="1"' : ''}>${open ? tutorial(c) : ''}</div></details>`;
  }
  function matchQ(c, qq) {
    if (!qq) return true;
    const hay = [c.id, c.name, c.label, (c.text || {}).pattern, (c.old || []).join(' '), (c.var || []).map(x => x[0]).join(' ')].join(' ').toLowerCase();
    if (hay.includes(qq)) return true;
    if ((c.cands || []).some(x => (tv(x.ref) + ' ' + C.nameOf(x.ref[0], x.ref[1])).toLowerCase().includes(qq))) return true;
    if (c.obj && (tv(c.obj) + ' ' + C.nameOf(c.obj[0], c.obj[1])).toLowerCase().includes(qq)) return true;
    return /^\d+$/.test(qq) && (c.rows_c || []).some(([a, b]) => +qq >= a && +qq <= b);
  }
  function renderGhlBoard(el) {
    const all = allGhl(), lanesN = V.lanes, tot = Object.values(lanesN).reduce((s, x) => s + x.contacts, 0);
    const openIds = all.filter(c => ['decide', 'valid', 'unres'].includes(c.lane)).map(c => c.id);
    el.innerHTML = `<section class="wv-board">
      <div class="ws-sech"><h2>GHL clusters · what needs you</h2><span class="ws-hist">working view before the 12 Dec regrouping · open decisions still apply</span><span class="small muted">every one of the ${n(tot)} contacts sits in exactly one cluster · sheet read ${esc(V.read.slice(0, 10))}</span></div>
      <div class="wv-lanes" role="group" aria-label="Filter by status">${LANES.map(([k, l, ic]) => {
        const cs = all.filter(c => c.lane === k);
        return `<button type="button" class="wv-lanebtn l-${k}" data-lane="${k}" aria-pressed="${st.lane === k}"><span class="wv-lane l-${k}">${ic}</span><span><b>${esc(l)}</b><span class="small muted">${n(lanesN[k] ? lanesN[k].contacts : 0)} contacts · ${cs.length} cluster${cs.length === 1 ? '' : 's'}</span></span></button>`;
      }).join('')}</div>
      ${bar(LANES.map(([k, l]) => [lanesN[k] ? lanesN[k].contacts : 0, 's-' + k, `${l}: ${n(lanesN[k] ? lanesN[k].contacts : 0)} contacts (${pct(lanesN[k] ? lanesN[k].contacts : 0, tot)})`]), tot, 'wide')}
      <div class="wv-mybar" id="wvMy"></div>
      <div class="ws-tools wv-tools"><div id="wvSeg"></div><input type="search" id="wvQ" placeholder="Search: UTM or Meta name, ID or alias, cluster, sheet row…" aria-label="Search clusters" value="${esc(st.q)}"><span class="small muted" id="wvCount"></span></div>
      <div id="wvList"></div></section>`;
    AX.seg(el.querySelector('#wvSeg'), [['open', 'Open work · ' + openIds.length], ['all', 'All · ' + all.length]].concat(LANES.map(([k, l]) => [k, l.split(' · ')[0]])), st.lane, v => { st.lane = v; drawList(); syncLaneBtns(); });
    el.querySelector('#wvQ').addEventListener('input', e => { st.q = e.target.value.trim().toLowerCase(); drawList(); });
    el.querySelector('.wv-lanes').addEventListener('click', e => {
      const b = e.target.closest('[data-lane]'); if (!b) return;
      st.lane = st.lane === b.dataset.lane ? 'open' : b.dataset.lane; drawList(); syncLaneBtns();
      $$('#wvSeg button', el).forEach(x => x.setAttribute('aria-pressed', x.dataset.v === st.lane));
    });
    function syncLaneBtns() { $$('.wv-lanebtn', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.lane === st.lane)); }
    wireCards(el.querySelector('#wvList'), id => all.find(c => c.id === id), () => { drawMy(); drawList(); });
    drawMy(); drawList();
    function drawMy() {
      const rec = openIds.filter(id => choices[id]);
      el.querySelector('#wvMy').innerHTML = `<span><b>Your choices:</b> ${rec.length} of ${openIds.length} open clusters recorded${rec.length ? ' — ' + Object.entries(rec.reduce((a, id) => { const t = choiceText(all.find(c => c.id === id)).split(' ')[0]; a[t] = (a[t] || 0) + 1; return a; }, {})).map(([k, v]) => `${esc(k)} ${v}`).join(' · ') : ''}</span>
        <button type="button" class="btn sm" id="wvCopy"${rec.length ? '' : ' disabled'}>Copy my choices (table)</button>
        ${F ? '' : `<button type="button" class="btn sm" id="wvAllR" title="Record Approve for every validated group">Approve all ${V.ghl.validated.length} validated groups</button>`}
        ${rec.length ? '<button type="button" class="btn sm ghost" id="wvClr">Clear</button>' : ''}<span class="small muted">stored in this browser only · nothing is written from this page</span>`;
      const cp = el.querySelector('#wvCopy');
      if (cp) cp.addEventListener('click', () => {
        const rows = [['Cluster', 'Kind', 'Level', 'UTM name', 'Contacts', 'Choice', 'Meta ID / alias', 'Sheet rows']];
        rec.forEach(id => {
          const c = all.find(x => x.id === id), v = choices[id].v;
          const lv = c.lv;
          const val = c.kind === 'pick' && v !== 'blank' ? C.idText(lv, +v) : c.kind === 'approve' && v === 'approve' ? tv(c.cands[0].ref) : c.kind === 'validated' && v === 'approve' ? tv(c.obj) : '';
          rows.push([id, c.kind, LVL[lv] || '', c.name || '', c.contacts, choiceText(c), val, rangesTxt(c.rows_c)]);
        });
        navigator.clipboard.writeText(rows.map(r => r.join('\t')).join('\n')).then(() => { cp.textContent = 'Copied ✓'; setTimeout(() => { cp.textContent = 'Copy my choices (table)'; }, 1200); });
      });
      const ar = el.querySelector('#wvAllR');
      if (ar) ar.addEventListener('click', () => { V.ghl.validated.forEach(c => { choices[c.id] = { v: 'approve', t: Date.now() }; }); saveChoices(); drawMy(); drawList(); });
      const cl = el.querySelector('#wvClr');
      if (cl) cl.addEventListener('click', () => { if (!confirm('Clear all recorded choices in this browser?')) return; choices = {}; saveChoices(); drawMy(); drawList(); });
    }
    function drawList() {
      const qq = st.q;
      const L = all.filter(c => (st.lane === 'all' || qq ? true : st.lane === 'open' ? ['decide', 'valid', 'unres'].includes(c.lane) : c.lane === st.lane) && matchQ(c, qq));
      el.querySelector('#wvCount').textContent = `${L.length} clusters · ${n(L.reduce((s, c) => s + c.contacts, 0))} contacts`;
      el.querySelector('#wvList').innerHTML = LANES.map(([k, l, ic, help]) => {
        const cs = L.filter(c => c.lane === k);
        if (!cs.length) return '';
        return `<div class="wv-group l-${k}"><div class="wv-gh"><h3><span class="wv-lane l-${k}">${ic}</span> ${esc(l)} <span class="muted">· ${cs.length}</span></h3><span class="small muted">${esc(help)}</span></div>
          ${cs.map(cardHtml).join('')}${k === 'done' && !qq ? historyHtml() : ''}</div>`;
      }).join('') || '<p class="muted">No cluster matches.</p>';
    }
  }
  function wireCards(listEl, find, onChoice) {
    listEl.addEventListener('toggle', e => {
      const d = e.target; if (!d.classList || !d.classList.contains('wv-card')) return;
      const id = d.dataset.id, c = find(id); if (!c) return;
      if (d.open) { st.open.add(id); const b = d.querySelector('.wv-body'); if (!b.dataset.done) { b.innerHTML = c.deals != null ? (c.fill ? pdFillTutorial(c) : pdTutorial(c)) : tutorial(c); b.dataset.done = '1'; } }
      else st.open.delete(id);
    }, true);
    listEl.addEventListener('click', e => {
      const b = e.target.closest('[data-choice]'); if (!b) return;
      const box = b.closest('.wv-decide'), id = box.dataset.id;
      if (b.dataset.choice === '') delete choices[id]; else choices[id] = { v: b.dataset.choice, t: Date.now() };
      saveChoices(); onChoice();
    });
  }
  function historyHtml() {
    const H = V.ghl.hist10;
    const LK = F ? ['done', 'decide', 'unres', 'none'] : ['done', 'valid', 'decide', 'unres', 'none'];
    const lanesOf = h => F ? Object.assign({}, h.lanes, { done: (h.lanes.done || 0) + (h.lanes.valid || 0), valid: 0 }) : h.lanes;
    return `<details class="wv-card wv-hist"><summary><span class="wv-lane l-done">↺</span><span class="wv-cid">10 Dec</span><span class="wv-ttl">The ${H.length} clusters of the 10 Dec plan → where their contacts are now</span><span class="wv-n"><b>${n(H.reduce((s, h) => s + h.contacts, 0))}</b> <span class="small muted">contacts</span></span><span></span><span></span><span></span></summary>
      <div class="wv-body"><div class="tbl-wrap"><table class="tbl wv-sm"><thead><tr><th>10 Dec</th><th>Plan</th><th>Conf.</th><th class="r">Contacts</th><th>Now: ${LK.map(k => `<span class="wv-lg s-${k}"></span> ${esc(LANE[k][1].split(' · ')[0].toLowerCase())}`).join(' ')}</th></tr></thead><tbody>
      ${H.map(h => { const hl = lanesOf(h), t = Object.values(hl).reduce((s, x) => s + x, 0); return `<tr><td class="ws-cid">${h.id}</td><td class="small">${esc(h.label)}</td><td class="small">${esc(h.conf || '')}</td><td class="r">${n(h.contacts)}</td><td class="wv-hbar">${bar(LK.map(k => [hl[k] || 0, 's-' + k, `${LANE[k][1]}: ${n(hl[k] || 0)}`]), t || 1)}</td></tr>`; }).join('')}
      </tbody></table></div><p class="small muted">The 10 Dec plan grouped contacts into ${H.length} clusters and 418 native-filter fill groups to be completed by hand. On 11 Dec most of them were written by code instead (H01–H04); the 76 decisions of 11 Dec and their 12 Dec outcome are in the journey below (“Consolidating the queue”).</p></div></details>`;
  }

  /* ------------------------------------------------------------ the Pipedrive board */
  const PL = [['C', 'Complete from GHL', '✓', 'Campaign, ad set and ad come from GHL\'s cleaned values through the e-mail join.'],
    ['P', 'Waits on GHL decisions', '◐', 'Completes when the GHL cluster of its contact is approved or decided.'],
    ['G', 'GHL as far as it goes', '◑', 'GHL has the campaign (or ad set) but nothing deeper.'],
    ['I', 'Investigate', '!', F ? 'GHL contacts disagree, a contact is held as contradictory, or only a contact created after the deal carries IDs.' : 'GHL contacts disagree, or only the previous Explorer basis had a value.'],
    ['U', 'No paid Meta evidence', '–', 'No GHL contact with a Meta ID, or no contact at all.']];
  const PLM = { C: 'done', P: F ? 'decide' : 'valid', G: 'done', I: 'unres', U: 'none' };
  const pst = { q: '' };
  function renderPdBoard(el) {
    const P = F ? F.pd.clusters : V.pd, tot = P.reduce((s, c) => s + c.deals, 0);
    el.innerHTML = `<section class="wv-board">
      <div class="ws-sech"><h2>Pipedrive clusters · after the GHL e-mail join</h2><span class="ws-hist">previous grouping (C/G/P/I/U), mapped to the regrouping above in its last column</span><span class="small muted">${n(tot)} deals of interest · each in one cluster · ${F ? `C and G filled in <code>Pipedrive_Deals (filled up)</code> (${n(F.tabs.pd.deals)} deals); nothing written to Pipedrive itself` : 'analysis only, nothing written to Pipedrive'}</span></div>
      <div class="wv-lanes wv-lanes-pd">${PL.map(([k, l, ic]) => { const cs = P.filter(c => c.cat === k); return `<div class="wv-lanebtn l-${PLM[k]}"><span class="wv-lane l-${PLM[k]}">${ic}</span><span><b>${esc(l)}</b><span class="small muted">${n(cs.reduce((s, c) => s + c.deals, 0))} deals · ${cs.length} cluster${cs.length === 1 ? '' : 's'}</span></span></div>`; }).join('')}</div>
      ${bar(PL.map(([k, l]) => { const v = P.filter(c => c.cat === k).reduce((s, c) => s + c.deals, 0); return [v, 's-' + PLM[k], `${l}: ${n(v)} deals`]; }), tot, 'wide')}
      <details class="ws-plan"><summary><b>How to reproduce the join in Google Sheets</b> <span class="small muted">— one helper tab, then every cluster below is a filter</span></summary>${joinRecipe()}</details>
      <div id="wvPdList">${PL.map(([k, l, ic, help]) => { const cs = P.filter(c => c.cat === k); return cs.length ? `<div class="wv-group l-${PLM[k]}"><div class="wv-gh"><h3><span class="wv-lane l-${PLM[k]}">${ic}</span> ${esc(l)} <span class="muted">· ${cs.length}</span></h3><span class="small muted">${esc(help)}</span></div>${cs.map(pdCard).join('')}</div>` : ''; }).join('')}</div></section>`;
    wireCards(el.querySelector('#wvPdList'), id => P.find(c => c.id === id), () => {});
  }
  function pdCard(c) {
    const lane = PLM[c.cat];
    return `<details class="wv-card l-${lane}" data-id="${c.id}"><summary><span class="wv-lane l-${lane}">${PL.find(p => p[0] === c.cat)[2]}</span><span class="wv-cid">${c.id}</span>
      <span class="wv-ttl">${esc(c.label)}</span><span class="wv-n"><b>${n(c.deals)}</b> <span class="small muted">deals</span></span><span class="wv-cs small muted">${n(c.won)} won</span><span class="wv-act small">${esc(PDACT[c.cat])}</span><span></span></summary><div class="wv-body"></div></details>`;
  }
  const PDACT = F ? { C: 'Filled up', P: 'Decide the GHL decision named', G: 'Filled up as far as GHL goes', I: 'Look at the deals', U: '—' }
    : { C: 'Ready for the handover', P: 'Decide the GHL clusters listed', G: 'Nothing deeper in GHL', I: 'Look at the deals', U: '—' };
  const PDCOND_F = {
    C: 'Exactly one valid Campaign, Ad Set and Ad among the GHL contacts with the deal’s e-mail that were created no later than one day after the deal (all of them agree).',
    G: 'GHL gives the campaign (or ad set) and nothing deeper is pending: at most several ads fit the ad name.',
    P: 'A level is missing and a GHL contact of the deal waits on the decision named in the cluster.',
    I: 'GHL contacts disagree, a contact is held as contradictory, or only a contact created more than a day after the deal carries Meta IDs.',
    U: 'No GHL contact with the e-mail, or no Meta ID and no open decision on its contacts.' };
  function pdFillTutorial(c) {
    const lv = ['fbclid', 'campaign', 'adset', 'ad'], L = { fbclid: 'fbclid', campaign: 'Campaign', adset: 'Ad set', ad: 'Ad' };
    return `<ol class="wv-steps">
      ${step('What defines the cluster', `<p>${esc(c.label)}. <b>${n(c.deals)}</b> deals, ${n(c.won)} won.</p><p class="small">${esc(PDCOND_F[c.cat])}</p>`)}
      ${step('What the deals hold', `<div class="tbl-wrap"><table class="tbl wv-sm"><tbody>
        <tr><th>GHL contacts with the deal's e-mail</th><td>${Object.entries(c.contacts).map(([k, v]) => `${k === '3' ? '3+' : k} <b>${n(v)}</b>`).join(' · ')}</td></tr>
        <tr><th>Settled by GHL (attributing contacts agree)</th><td>${lv.map(l => `${L[l]} <b>${n(c.have[l])}</b> <span class="muted">${pct(c.have[l], c.deals)}</span>`).join(' · ')}</td></tr>
        <tr><th>In Pipedrive_Deals (filled up)</th><td>${c.filled ? 'filled: BD Click_ID, BF Ad_ID, BG AdSet_ID, BH Campaign_ID, as settled' : '<span class="muted">not filled</span>'}</td></tr></tbody></table></div>`)}
      ${step('Representative deals', `<div class="tbl-wrap"><table class="tbl wv-smp"><thead><tr><th>Pipedrive row</th><th>Won</th><th>GHL rows</th><th>Settled by GHL</th></tr></thead><tbody>${c.samples.map(s => `<tr><td><b>${s.row}</b></td><td>${s.won ? '✓' : ''}</td><td class="small">${s.ghl.join(', ') || '–'}</td><td class="small">${esc(s.levels) || '–'}</td></tr>`).join('')}</tbody></table></div><p class="small muted">Sheet rows of <code>Pipedrive_Deals</code> and <code>GHL_Contacts</code>; the provenance columns of the filled-up tab carry the cluster and the GHL rows for every deal of interest.</p>`)}
      ${step('What happens next', `<p>${esc({ C: 'Nothing to decide: the values are in the filled-up tab.', P: 'Decide the GHL decision named above; rerun both notebooks and the deals follow.', G: 'GHL has no deeper evidence; the deal keeps the campaign (or ad set).', I: 'Look at the deals: this is where the Pipedrive investigation starts.', U: 'No paid Meta evidence in GHL: a blank is not missing attribution.' }[c.cat])}</p>`)}
    </ol>`;
  }
  const PDCOND = {
    C: 'GHL_campaign, GHL_adset and GHL_ad all filled (Is not empty) — and, for deals with several contacts, all their contacts agree.',
    P: 'At least one level blank, and the deal\'s GHL row is in a GHL cluster that waits on you (see “GHL clusters of their contacts”).',
    G: 'GHL_campaign filled, GHL_ad blank, and nothing pending in GHL for the deal\'s contact.',
    I: 'GHL contacts with this e-mail hold different IDs, or GHL is blank where the previous Explorer basis had a value.',
    U: 'GHL_contacts = 0 (no contact with the e-mail), or the contact has no Meta ID and no open GHL cluster.'
  };
  function joinRecipe() {
    const imp = F ? `=IMPORTRANGE("<GHL book link>","'GHL_Contacts (filled up)'!E2:V")` : `=IMPORTRANGE("<GHL book link>","'Copy of GHL_Contacts'!E2:V")`;
    const cnt = `=ARRAYFORMULA(IF(O2:O="",,COUNTIF(GHL_join!A:A,O2:O)))`;
    const lk = c => `=ARRAYFORMULA(IF(O2:O="",,IFERROR(XLOOKUP(LOWER(TRIM(O2:O)),LOWER(TRIM(GHL_join!A2:A)),GHL_join!${c}2:${c}),"")))`;
    return `<ol class="small wv-recipe">
      <li>In the Pipedrive book, add a tab <code>GHL_join</code> and put in A1: <code class="wv-code">${esc(imp)}</code>${C.copyBtn(imp, 'Copy formula')} (allow access once). Column A = GHL e-mail (E), P/Q/R = campaign_id / adset_id / ad_id (T/U/V), O = fbclid (S).</li>
      <li>In <code>Pipedrive_Deals</code>, add helper columns after the last one: <b>GHL_contacts</b> <code class="wv-code">${esc(cnt)}</code>${C.copyBtn(cnt, 'Copy formula')}; <b>GHL_campaign</b> <code class="wv-code">${esc(lk('P'))}</code>${C.copyBtn(lk('P'), 'Copy formula')}; <b>GHL_adset</b> (same with Q), <b>GHL_ad</b> (same with R).</li>
      <li>The join key is <code>pd_primary_email</code> (Pipedrive O) = GHL Email (E), trimmed, case-insensitive. XLOOKUP returns the first contact; for deals with several contacts the analysis requires all of them to agree (the “disagree” cluster).</li>
      <li>Each cluster below states its filter on these helper columns.</li></ol>`;
  }
  function pdTutorial(c) {
    const lane = PLM[c.cat], tot = c.deals;
    const lv = ['campaign', 'adset', 'ad'];
    return `<ol class="wv-steps">
      ${step('What defines the cluster', `<p>${esc(c.label)}. <b>${n(c.deals)}</b> deals, ${n(c.won)} won.</p><p class="small">Filter after the join recipe: ${esc(PDCOND[c.cat])}</p>`)}
      ${step('What the deals hold', `<div class="tbl-wrap"><table class="tbl wv-sm"><tbody>
        <tr><th>GHL contacts with the deal's e-mail</th><td>${Object.entries(c.contacts).map(([k, v]) => `${k === '3' ? '3+' : k} <b>${n(v)}</b>`).join(' · ')}</td></tr>
        <tr><th>Levels from GHL (actual, in the copy)</th><td>${lv.map(l => `${LVL[l]} <b>${n(c.have[l])}</b> <span class="muted">${pct(c.have[l], tot)}</span>`).join(' · ')}</td></tr>
        <tr><th>Pending in GHL</th><td>${Object.entries(c.pend).map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ') || '<span class="muted">none</span>'}</td></tr>
        <tr><th>Previous combinations (P001–P130)</th><td>${c.combos.map(([k, v]) => `${esc(k)} <b>${n(v)}</b>`).join(' · ')}</td></tr>
        <tr><th>GHL clusters of their contacts</th><td>${c.ghl.map(([k, v]) => `<span class="ws-cid">${esc(k)}</span> <b>${n(v)}</b>`).join(' · ')}</td></tr></tbody></table></div>`)}
      ${step('Representative deals', `<div class="tbl-wrap"><table class="tbl wv-smp"><thead><tr><th>Deal</th><th>Month</th><th>Won</th><th>Prev. comb.</th><th class="r">Contacts</th><th>GHL rows</th><th>GHL cluster</th><th>Campaign</th><th>Ad set</th><th>Ad</th><th>Pending</th><th>Previous basis</th><th>Flags</th></tr></thead><tbody>
        ${c.samples.map(s => `<tr><td><b>${esc(s.a)}</b></td><td class="small">${esc(s.m)}</td><td>${s.won ? '✓' : ''}</td><td class="small">${esc(s.combo)}</td><td class="r">${n(s.contacts)}</td><td class="small">${s.rows.join(', ')}</td><td class="small">${s.ghl_where.join(', ')}</td>
          ${lv.map(l => `<td class="small">${s.act[l] ? refShort(s.act[l]) : '<span class="muted">–</span>'}</td>`).join('')}<td class="small">${Object.entries(s.pend).map(([k, v]) => `${LVL[k]} ${esc(v)}`).join(', ')}</td>
          <td class="small">${lv.filter(l => s.prev[l]).map(l => refShort(s.prev[l])).join(' · ')}</td><td class="small">${[s.conf.length ? 'conflict: ' + s.conf.join(', ') : '', s.later ? 'contact after deal' : '', s.open ? 'open GHL cluster' : ''].filter(Boolean).join(' · ')}</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted">Deal aliases as in the Ads Explorer; find the deal by alias there, or by the GHL row in Copy of GHL_Contacts.</p>`)}
      ${step('What happens next', `<p>${esc({ C: 'Nothing to decide: these deals receive GHL\'s values at the handover.', P: 'Decide the GHL clusters listed above; the deals follow automatically.', G: 'GHL has no deeper evidence; the deal keeps the campaign (or ad set) only.', I: 'Look at the representative deals; tomorrow\'s Pipedrive session starts here.', U: 'No paid Meta evidence: a blank is not missing attribution.' }[c.cat])}</p>`)}
    </ol>`;
  }

  /* ------------------------------------------------------------ the analytical journey (GHL) */
  function journeyHtml(slots) {
    const J = V.journey, N = J.n;
    const det = (id, t, sub, body, open) => `<details class="wv-j" id="${id}"${open ? ' open' : ''}><summary><b>${t}</b> <span class="small muted">— ${sub}</span></summary><div class="wv-jb">${body}</div></details>`;
    const colRows = J.cols.map(c => {
      const v = c.valid || 0, iv = c.invalid || 0, b = c.blank || 0;
      return `<tr><td><b>${c.L}</b> <span class="small muted">${esc(c.h)}</span></td><td class="wv-jbar">${bar([[v, 's-done', `${c.h}: ${n(v)} ${['S', 'T', 'U', 'V'].includes(c.L) ? 'valid' : 'filled'}`], [iv, 's-unres', `${n(iv)} invalid`], [b, 's-blank', `${n(b)} blank`]], N)}</td><td class="r">${n(v)}</td><td class="r small">${pct(v, N)}</td><td class="r small">${iv ? n(iv) + ' invalid' : ''}${c.ids != null ? n(c.ids) + ' with Meta IDs' : ''}</td></tr>`;
    }).join('');
    const j1 = `<p>The raw <code>GHL_Contacts</code> tab: ${n(N)} contacts. Only <b>${n(J.cols.find(c => c.L === 'T').valid)}</b> held a valid campaign ID, <b>${n(J.cols.find(c => c.L === 'U').valid)}</b> an ad set ID and <b>${n(J.cols.find(c => c.L === 'V').valid)}</b> an ad ID; yet <b>${n(J.cols.find(c => c.L === 'W').valid)}</b> had a landing page, and the UTM names were often filled. That gap is where the recovery started.</p>
      <div class="tbl-wrap"><table class="tbl wv-jt"><thead><tr><th>Column</th><th>Original tab · <span class="wv-lg s-done"></span> valid / filled <span class="wv-lg s-unres"></span> invalid <span class="wv-lg s-blank"></span> blank</th><th class="r">Filled</th><th class="r">%</th><th></th></tr></thead><tbody>${colRows}</tbody></table></div>
      ${slots.stand}`;
    const mx = Math.max(...J.lp.map(k => k.rows));
    const ex = J.lp_example;
    const j2 = `<p>Reading the landing page (W) as URL parameters showed that the contact's own visit often names the ad directly: <code>utm_id</code> / <code>campaign_id</code>, <code>adset_id</code>, <code>ad_id</code> / <code>h_ad_id</code>, plus the names in <code>utm_campaign</code> / <code>utm_term</code> / <code>utm_content</code> and the click ID.</p>
      ${ex ? `<div class="wv-anat"><span class="small muted">One contact's landing page (row ${ex.row}), parameters only:</span><div>${paramsHtml(ex.W)}</div></div>` : ''}
      <div class="tbl-wrap"><table class="tbl wv-jt"><thead><tr><th>Parameter in W</th><th><span class="wv-lg s-done"></span> value is a Meta ID <span class="wv-lg s-valid"></span> other value</th><th class="r">Contacts</th><th class="r">Meta ID</th></tr></thead><tbody>
      ${J.lp.map(k => `<tr><td><code>${esc(k.k)}</code></td><td class="wv-jbar">${bar(k.valid != null ? [[k.valid, 's-done', `${k.k}: ${n(k.valid)} Meta IDs`], [k.rows - k.valid, 's-valid', `${n(k.rows - k.valid)} other values`]] : [[k.rows, 's-valid', `${k.k}: ${n(k.rows)}`]], mx)}</td><td class="r">${n(k.rows)}</td><td class="r">${k.valid != null ? n(k.valid) : ''}</td></tr>`).join('')}</tbody></table></div>
      <p><b>Validation before writing:</b> where the original tab already held an ID and the URL also named one, they agreed ${J.agree.map(a => `${LVL[a.lv].toLowerCase()} ${n(a.agree)} : ${n(a.differ)}`).join(', ')} (agree : differ). Disagreements and URLs naming objects created after the contact were held (clusters N03 / N01), never written.</p>`;
    const NK = [['one Meta object', 's-done'], ['only seen next to an ID (alias)', 's-valid'], ['several Meta objects', 's-decide'], ['a Meta name of the other level (role swap)', 's-swap'], ['unknown to Meta', 's-blank']];
    const j3 = `<p>Names are weaker evidence than IDs. Each contact's UTM name was compared with Meta Object Lookups at its level:</p>
      <div class="tbl-wrap"><table class="tbl wv-jt"><thead><tr><th>Level · column</th><th>${NK.map(([k, c]) => `<span class="wv-lg ${c}"></span> ${esc(k)}`).join(' ')}</th><th class="r">Contacts with a name</th></tr></thead><tbody>
      ${J.names.map(x => { const t = NK.reduce((s, [k]) => s + (x[k] || 0), 0); return `<tr><td>${LVL[x.lv]} · <b>${x.col}</b> <span class="small muted">${esc(x.h)}</span></td><td class="wv-jbar">${bar(NK.map(([k, c]) => [x[k] || 0, c, `${k}: ${n(x[k] || 0)}`]), t)}</td><td class="r">${n(t)}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="small">Three discoveries shaped every later rule: (1) many ad sets have <b>no name in Meta</b> (known only from the Ads tab), so their names could only be learned from contacts that carried the name next to the ID (“alias”); (2) on many contacts <b>utm_term holds the ad name and utm_content the ad set name</b> (role swap, the P001 pattern); (3) the same campaign name was reused on <b>several campaigns</b> (copies, refreshes), so a name alone often fits several objects.</p>`;
    const j4 = `<p>On 10 Dec the contacts were grouped by what they held and what was missing (${V.ghl.hist10.length} clusters, 418 native-filter fill groups, meant to be filled by hand with filters like “W contains ad_id=… AND T empty”). Validating those groups showed that most cells need no judgement: the value is in the contact's own URL, or is the Meta parent of an ID already in the row. They were written by code on 11 Dec, in order, each step reading the previous step's result:</p>
      ${slots.meth}
      <p class="small">Each completed cluster (H01–H06 above) shows the filters that reproduce it and the checks behind it. Contacts whose fields contradicted each other were held as a whole before any step (no held value fed a later step).</p>`;
    const W = window.ADS_WS, comp = W.completeness, M = W.methods;
    const MC = [['p001', 's-m1'], ['lp', 's-m2'], ['parents', 's-m3'], ['fix', 's-m4'], ['names', 's-m5'], ['fbclid', 's-m2']];
    const approveBy = lv => V.ghl.decisions.filter(d => d.kind === 'approve' && d.lv === lv).reduce((s, d) => s + d.contacts, 0);
    const wf = ['campaign', 'adset', 'ad', 'fbclid'].map(k => {
      const c = comp[k], tot = c.n, parts = [[c.orig, 's-blank2', `original ${n(c.orig)}`]].concat(M.filter(m => m.cells[k]).map(m => [m.cells[k], (MC.find(x => x[0] === m.key) || [0, 's-m2'])[1], `${m.label}: +${n(m.cells[k])}`]));
      const pv = c.prop_det || 0, ap = k === 'fbclid' ? 0 : approveBy(k);
      parts.push([pv, 's-validh', `validated, not written: +${n(pv)}`], [ap, 's-decideh', `if every “approve” decision is approved: +${n(ap)}`]);
      return `<tr><td><b>${k === 'fbclid' ? 'fbclid' : LVL[k]}</b></td><td class="wv-jbar">${bar(parts, c.meta_n)}</td><td class="r">${n(c.orig_meta)} → <b>${n(c.meta_now)}</b></td><td class="r small">${pct(c.meta_now, c.meta_n)}${pv + ap ? ` → ${pct(c.meta_now + pv + ap, c.meta_n)}` : ''}</td></tr>`;
    }).join('');
    const j6 = `<p>Coverage on the ${n(comp.campaign.meta_n)} contacts with Meta-advertising evidence (the fair denominator), by the method that added each cell:</p>
      <div class="tbl-wrap"><table class="tbl wv-jt"><thead><tr><th>Level</th><th><span class="wv-lg s-blank2"></span> original <span class="wv-lg s-m1"></span> P001 <span class="wv-lg s-m2"></span> landing page <span class="wv-lg s-m3"></span> parents <span class="wv-lg s-m4"></span> corrections <span class="wv-lg s-m5"></span> ad names · <span class="wv-lg s-validh"></span> validated, not written <span class="wv-lg s-decideh"></span> approve decisions</th><th class="r">Original → now</th><th class="r">Coverage</th></tr></thead><tbody>${wf}</tbody></table></div>
      ${slots.prog}`;
    const F = J.flow, groups = [...new Set(F.map(f => f[0]))], classes = ['R', 'M-single', 'M-multi', 'X-later', 'X-contra'];
    const CL = { R: ['Validated (deterministic)', 's-valid'], 'M-single': ['One object fits → approve', 's-decide'], 'M-multi': ['Several fit → pick', 's-decide2'], 'X-later': ['Later visit', 's-unres'], 'X-contra': ['Contradictory', 's-unres2'] };
    const j7 = `<p>The 11 Dec queue had ${W.reassess.summary.decisions_before} decisions over ${n(W.reassess.summary.contacts_before)} contacts, grouped by the reason they needed a person. On 12 Dec every open contact was matched against <b>all</b> Meta chains (campaign → ad set → ad) using its own names, the IDs already in its row and its creation date. Where exactly one chain survived and that evidence pattern held up when replayed on contacts whose IDs we know, the value became a validated proposal; the rest was consolidated by name and candidate set into ${V.ghl.decisions.length} clusters.</p>
      ${alluvial(F, groups, classes, CL)}
      ${slots.load}`;
    const D = V.ghl.decisions.slice().sort((a, b) => b.contacts - a.contacts), dm = Math.max(...D.map(d => d.contacts));
    const j8 = `<div class="tbl-wrap"><table class="tbl wv-jt"><tbody>${D.map(d => `<tr><td class="ws-cid">${d.id}</td><td class="small">${esc(d.kind === 'later' ? 'Later visits' : d.kind === 'contra' ? 'Contradictory attribution' : d.name)} <span class="muted">${LVL[d.lv]}</span></td><td class="wv-jbar">${bar([[d.contacts, 's-' + d.lane, `${d.id}: ${n(d.contacts)} contacts`]], dm)}</td><td class="r">${n(d.contacts)}</td><td class="small">${esc(ACT[d.kind])}</td></tr>`).join('')}</tbody></table></div>
      ${slots.rules}`;
    return `<section class="ws-sec wv-journey"><div class="ws-sech"><h2>How we reached the current completeness</h2><span class="ws-hist">history: the steps behind the regrouped values</span><span class="small muted">the analytical journey · open any step</span></div>
      ${det('wvJ1', '1 · What the original data contained', 'fill rates of the raw tab, and which contacts have Meta evidence at all', j1)}
      ${det('wvJ2', '2 · Discovering the IDs in the landing page', 'the parameters, and how they were checked against IDs already present', j2)}
      ${det('wvJ3', '3 · UTM names against Meta', 'why names needed aliases, role swaps and the date check', j3)}
      ${det('wvJ4', '4 · From the 10 Dec clusters to rules', 'what the code wrote on 11 Dec, step by step', j4)}
      ${det('wvJ5', '5 · Coverage by method', 'original → each method → validated → decisions', j6)}
      ${det('wvJ6', '6 · Consolidating the queue', '76 decisions of 11 Dec → validated proposals and ' + V.ghl.decisions.length + ' clusters', j7)}
      ${det('wvJ7', '7 · The current queue', 'decisions by size, and how the reassessment decides', j8)}
      ${slots.after || ''}</section>`;
  }
  function alluvial(F, L, R, CL) {
    const W = 960, H = 300, nodeW = 12, gap = 8, lx = 420, rx = W - 230;
    const lt = Object.fromEntries(L.map(g => [g, F.filter(f => f[0] === g).reduce((s, f) => s + f[2], 0)]));
    const rt = Object.fromEntries(R.map(c => [c, F.filter(f => f[1] === c).reduce((s, f) => s + f[2], 0)]));
    const tot = Object.values(lt).reduce((s, x) => s + x, 0), sc = (H - gap * (Math.max(L.length, R.length) - 1)) / tot;
    let y = 0; const ly = {}; L.forEach(g => { ly[g] = y; y += lt[g] * sc + gap; });
    y = 0; const ry = {}; R.forEach(c => { ry[c] = y; y += (rt[c] || 0) * sc + gap; });
    const lo = { ...ly }, ro = { ...ry };
    const ribbons = [];
    L.forEach(g => R.forEach(c => {
      const f = F.find(x => x[0] === g && x[1] === c); if (!f) return;
      const h = f[2] * sc, y0 = lo[g], y1 = ro[c]; lo[g] += h; ro[c] += h;
      const x0 = lx + nodeW, x1 = rx, m = (x0 + x1) / 2;
      ribbons.push(`<path class="wv-rib ${CL[c][1]}" d="M${x0},${y0}C${m},${y0} ${m},${y1} ${x1},${y1}L${x1},${y1 + h}C${m},${y1 + h} ${m},${y0 + h} ${x0},${y0 + h}Z" data-tip="${esc(g)} → ${esc(CL[c][0])}: ${n(f[2])} contacts"/>`);
    }));
    return `<svg class="wv-alluvial" viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="Flow of the 11 Dec decision groups into the 12 Dec outcome classes">
      ${ribbons.join('')}
      ${L.map(g => `<rect x="${lx}" y="${ly[g]}" width="${nodeW}" height="${Math.max(2, lt[g] * sc)}" class="wv-node"/><text x="${lx - 8}" y="${ly[g] + lt[g] * sc / 2 + 4}" text-anchor="end" class="wv-tx">${esc(g.length > 54 ? g.slice(0, 53) + '…' : g)} · ${n(lt[g])}</text>`).join('')}
      ${R.map(c => rt[c] ? `<rect x="${rx}" y="${ry[c]}" width="${nodeW}" height="${Math.max(2, rt[c] * sc)}" class="wv-node ${CL[c][1]}"/><text x="${rx + nodeW + 8}" y="${ry[c] + rt[c] * sc / 2 + 4}" class="wv-tx">${esc(CL[c][0])} · ${n(rt[c])}</text>` : '').join('')}
    </svg><p class="small muted">Left: the 11 Dec decision groups. Right: what the 12 Dec reassessment found for their contacts. Hover a band for its size.</p>`;
  }

  /* hover tips for every bar segment / ribbon */
  document.addEventListener('mouseover', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t.dataset.tip) AX.showTip(esc(t.dataset.tip), e.clientX, e.clientY); });
  document.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t.dataset.tip) AX.showTip(esc(t.dataset.tip), e.clientX, e.clientY); else AX.hideTip(); });

  AX.WSV = {
    init(ctx) { C = ctx; },
    ghlBoard: el => renderGhlBoard(el),
    pdBoard: el => renderPdBoard(el),
    journey: slots => journeyHtml(slots),
    ok: !!V
  };
})();
