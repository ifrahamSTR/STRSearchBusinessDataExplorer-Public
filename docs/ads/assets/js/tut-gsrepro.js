/* Ads Explorer tutorial · Validate → Evidence combinations → "Reproduce in Google Sheets".
   Renders, from data/tutorial-gsrepro.js (window.ADS_GSR), a one-time working-copy setup guide (helper tabs with copy-pasteable
   formulas) and, for every observed combination, the exact filters, values, order, expected count and a raw-row trace.
   Sheet links and real Deal_IDs appear only when the private key file is loaded locally (AX.TUT.TS.key). */
(function () {
  'use strict';
  const AX = window.AX, T = AX.TUT = AX.TUT || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const D = () => window.ADS_GSR;
  const TS = () => T.TS;
  const WORK = 'Working copy (your new spreadsheet)';
  const BOOKT = { meta: 'Meta Object Lookups', ghl: 'GHL Contacts', pd: 'Pipedrive' };

  const L = k => D().letters[k];
  const H = k => { const c = D().tabs.find(t => t.name === 'W_Deals').cols.find(c => c.k === k); return c ? c.h : k; };
  const wcol = k => `<b>${esc(H(k))}</b> <span class="gs-L">col ${L(k)}</span>`;
  const scol = (tab, c) => `<b>${esc(c)}</b> <span class="gs-L">col ${D().src[tab][c]}</span>`;
  const copyB = (txt, label) => `<button class="btn sm gs-copy" data-copy="${esc(txt)}">${esc(label || 'Copy')}</button>`;
  const srcLink = (tab, label) => {
    const u = TS() && TS().url ? TS().url(D().books[tab], tab) : null;
    return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label || 'Open ' + tab)} ↗</a>` : '';
  };
  const keyNote = () => (TS() && TS().key) ? '' : '<span class="muted small">Load <b>Ads_Tutorial_Private_Key.json</b> (Reproduce → Your files) to show the links to your Google Sheets and the real Deal_IDs.</span>';
  function testBadge(kind) {
    const t = D().test;
    if (!t) return '<span class="gs-badge loc">Validated locally (emulated on the full snapshot); not yet run in Google Sheets</span>';
    if (kind === 'combo' && t.combos_ok != null) return `<span class="gs-badge ok">Tested in Google Sheets: ${esc(t.summary)}</span>`;
    return `<span class="gs-badge ok">Tested in Google Sheets: ${esc(t.summary)}</span>`;
  }

  /* ---------------------------------------------------------------- one-time setup guide */
  function setupHtml() {
    const d = D(), R = d.rows;
    const tabs = d.tabs.map((t, ti) => {
      const heads = t.cols.map(c => c.h).join('\t');
      const forms = t.cols.map(c => c.f.startsWith('=') ? c.f : '').join('\t');
      const rows = t.cols.map((c, i) => `<tr><td class="gs-L">${AX.TUT.colLetter ? '' : ''}${letter(i)}</td><td><b>${esc(c.h)}</b><div class="muted small">${esc(c.w)}</div>${c.s.length ? `<div class="small gs-srcs">From ${c.s.map(s => `${esc(s[0])}!<b>${esc(s[1])}</b> (col ${s[2]})`).join(', ')}</div>` : ''}</td>
        <td>${c.f.startsWith('=') ? `<code class="gs-f">${esc(c.f)}</code> ${copyB(c.f)}` : `<span class="muted small">${esc(c.f)}</span>`}</td></tr>`).join('');
      return `<details class="gs-tab"><summary><b>${ti + 1}. ${esc(t.name)}</b> · ${t.cols.length} columns <span class="muted small">— ${esc(t.purpose)}</span></summary>
        <div class="gs-tabbody"><ol class="gs-steps">
          <li>Click <b>+</b> (Add sheet) at the bottom left and rename the new tab exactly <code>${esc(t.name)}</code>.</li>
          <li>Click cell <b>A1</b> and paste the header row: ${copyB(heads, 'Copy headers (row 1)')}</li>
          <li>Click cell <b>A2</b> and paste the formula row: ${copyB(forms, 'Copy formulas (row 2)')} <span class="muted small">Columns marked "filled by…" stay empty: the formula to their left spills into them. Every other formula fills its whole column by itself; never drag them down.</span></li>
          <li>Wait until the progress bar at the top right disappears (W_GHL and W_Deals can take one to three minutes on the full data; cells show "Loading…" meanwhile).</li></ol>
          <details class="gs-cols"><summary>Every column, its formula and the original columns it uses</summary><table class="gs-t"><thead><tr><th>Col</th><th>Column and meaning</th><th>Formula (row 2)</th></tr></thead><tbody>${rows}</tbody></table></details></div></details>`;
    }).join('');
    const books = ['Campaigns', 'Ad_Sets', 'Ads', 'GHL_Contacts', 'Pipedrive_Deals'].map(t => `<tr><td>${esc(BOOKT[d.books[t]])}</td><td><code>${esc(t)}</code></td><td class="r">${AX.n(R[t])}</td><td>${srcLink(t, 'Open') || '<span class="muted small">link with private key</span>'}</td></tr>`).join('');
    return `<details class="gs-setup card"><summary><b>Set up the Google Sheets working copy</b> <span class="muted small">— one time, about 15 minutes; every combination below is then a few filters</span></summary>
      <div class="gs-body">
        <p class="small">The combination columns (Contact, evidence, name status, campaign status, dates, depth, tier, decision, reach) do not exist in the original sheets. Here they are rebuilt with formulas from the original cells, in a <b>separate</b> spreadsheet, so your original worksheets are never edited. ${testBadge('setup')}</p>
        <h4>Step 1 · Create the working copy</h4>
        <ol class="gs-steps"><li>In Google Drive: <b>New → Google Sheets → Blank spreadsheet</b>. Name it <code>Ads attribution – reproduction</code>.</li>
          <li>For each worksheet below: open the source workbook, right-click the worksheet tab → <b>Copy to → Existing spreadsheet</b> → choose <code>Ads attribution – reproduction</code>. In the working copy, rename the tab from <code>Copy of …</code> to the exact name shown (double-click the tab).</li>
          <li>Check the row counts (rows with data, excluding the header). Our snapshot: <table class="gs-t sm"><thead><tr><th>Workbook</th><th>Worksheet (exact tab name)</th><th class="r">Rows</th><th>Source</th></tr></thead><tbody>${books}</tbody></table> ${keyNote()}
            <div class="muted small">If your sheets have changed since the snapshot (7–8 Dec), counts below will differ; the logic does not. The copies are static: to refresh, delete the five tabs and copy them again — the helper formulas pick them up.</div></li></ol>
        <h4>Step 2 · Add the seven helper tabs, in this order</h4>${tabs}
        <h4>Step 3 · Check the build</h4>
        <ol class="gs-steps"><li><code>W_PD</code> lists <b>${AX.n(d.n)}</b> deals (the paid-Meta population) and <code>W_Deals</code> has the same rows. In an empty cell of a new tab: <code>=COUNTA(W_PD!A2:A)</code> ${copyB('=COUNTA(W_PD!A2:A)')}</li>
          <li>No error cells: <code>=SUMPRODUCT(--ISERROR(W_Deals!A2:DZ))</code> must be 0. ${copyB('=SUMPRODUCT(--ISERROR(W_Deals!A2:DZ))')}</li>
          <li>The last column, <b>Signature</b> (col ${d.sigL}), joins the 11 combination columns. Each combination below gives its exact signature.</li></ol>
        <h4>How to filter (applies to every combination)</h4>
        <ol class="gs-steps"><li><b>Clear first:</b> in <code>W_Deals</code>, if the column headers show filter icons choose <b>Data → Remove filter</b>; if a filter view is open, close it (× top right). Then select row 1 and choose <b>Data → Create a filter</b>.</li>
          <li>For each row of the combination's table, in that order: click the filter icon in the column header → <b>Filter by values</b> → <b>Clear</b> → tick only the exact value → <b>OK</b>. All filters combine with <b>AND</b>.</li>
          <li>Count the rows the filters leave with the combination's <b>COUNTIFS</b> formula (step 4 of each combination): it applies exactly the same conditions and must equal the expected count. Google Sheets does not display a filtered row count by itself.</li></ol>
      </div></details>`;
  }
  function letter(i) { let s = ''; i += 1; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* ---------------------------------------------------------------- what each value means in the raw rows */
  function meaning(k, v) {
    const S = (t, c) => scol(t, c), d = D();
    const pd = c => `Pipedrive_Deals ${S('Pipedrive_Deals', c)}`, gh = c => `GHL_Contacts ${S('GHL_Contacts', c)}`;
    switch (k) {
      case 'X_contact': return v === 'none' ? `${wcol('gn')} ≠ 1: the deal's ${pd('pd_primary_email')} has no single valid contact in ${gh('Email')} (none, several, or the e-mail is blank/invalid).`
        : `${wcol('gn')} = 1 (one valid contact with the same e-mail) and ${wcol('secs')} = ${pd('Deal_Created_At_EST')} − ${gh('Created')} in seconds is ${v === 'within 1 day' ? '<b>0 to 86,400</b>' : v === 'over 1 day' ? '<b>more than 86,400</b>' : '<b>negative</b> (the deal was created before the contact)'}.`;
      case 'X_P': return v === 'yes' ? `${wcol('P')} holds a campaign ID: a known Meta ID in ${pd('Campaign_ID')}, ${pd('UTM_Campaign')}, the ad set / ad fields (${pd('AdSet_ID')}, ${pd('Keyword')}, ${pd('Ad_ID')}, ${pd('UTM_Content')}) via their parent, or the utm_id / adset_id / ad_id … parameters of ${pd('Referral URL')}, with no contradiction (W_PD <b>ID conflict</b> = FALSE).`
        : `${wcol('P')} is blank: no deal-side field or ${pd('Referral URL')} parameter holds a known Meta ID, or the deal's own IDs contradict each other.`;
      case 'X_G': return v === 'yes' ? `${wcol('Gc')} holds a campaign ID recovered from the contact's ${gh('campaign_id')}, ${gh('utm_campaign')}, ${gh('adset_id')}, ${gh('utm_term')}, ${gh('ad_id')}, ${gh('utm_content')} or ${gh('landing_page')} parameters, with no contradiction.`
        : `${wcol('Gc')} is blank: no unique contact, no known Meta ID on the contact, or its IDs contradict each other.`;
      case 'X_N': return v === 'yes' ? `${wcol('N')} holds a campaign ID: ${pd('UTM_Campaign')} (trimmed, lower-case) equals exactly one campaign's current name (Campaigns ${S('Campaigns', 'name')}) or a historical name seen in GHL landing-page URLs next to a verified utm_id (tab W_CampNames).`
        : `${wcol('N')} is blank: the name is blank, unknown, or used by several campaigns.`;
      case 'X_name': return ({ unique: 'maps to exactly one campaign', reused: 'maps to several campaigns (ambiguous, not used)', unmapped: 'is filled in but matches no known campaign name', blank: 'is empty' })[v] ? `${pd('UTM_Campaign')} ${({ unique: 'maps to exactly one campaign', reused: 'maps to several campaigns (ambiguous, not used)', unmapped: 'is filled in but matches no known campaign name', blank: 'is empty' })[v]} — see ${wcol('nn')}.` : '';
      case 'X_cs': return `${wcol('cs')}: ${({
        'Direct Pipedrive evidence': 'the deal itself carries an accepted campaign ID',
        'GHL and name agreement': 'the contact\'s campaign ID and the unique name give the same campaign, and the deal has none',
        'GHL evidence only': 'only the contact gives a campaign',
        'Exact name evidence only': 'only the campaign name gives a campaign',
        'Cross-source conflict - review': 'the accepted sources point to different campaigns',
        'Internal ID conflict - review': 'the deal\'s or the contact\'s own IDs contradict each other',
        'Unresolved': 'no source gives a campaign that existed at the deal date' })[v] || ''}. "Accepted" = the campaign was created on or before the deal (Campaigns ${S('Campaigns', 'created_time')} ≤ ${pd('Deal_Created_At_EST')}).`;
      case 'X_rej': return v === 'yes' ? `A candidate campaign, ad set or ad was created <b>after</b> the deal (Campaigns ${S('Campaigns', 'created_time')}, Ad_Sets ${S('Ad_Sets', 'created_time')}, Ads ${S('Ads', 'created_time')} later than ${pd('Deal_Created_At_EST')}) — see ${wcol('datecf')} and the three "created after deal" columns.`
        : 'No candidate was created after the deal.';
      case 'X_depth': return `${({ ad: 'An ad, its ad set and campaign were', 'ad set': 'An ad set and its campaign were', campaign: 'Only a campaign was', none: 'No campaign was' })[v]} found: ${wcol('cc')}, ${wcol('sc')}, ${wcol('ac')}. Ad sets are searched only inside the campaign (W_Ref), ads only inside the ad set (Ads ${S('Ads', 'adset_id')}).`;
      case 'X_tier': return `First word of ${wcol('cf')}.`;
      case 'X_dec': return v === 'Preserve existing' ? `${pd('Campaign_ID')} is already filled in: never overwritten.` : v.startsWith('Proposed') ? `${pd('Campaign_ID')} is empty, the tier is High/Medium, the existing IDs are consistent and the campaign existed at the deal date → proposed (pending approval).`
        : v === 'Hold' ? `${pd('Campaign_ID')} is empty but the evidence is too weak, conflicting or undated → held.` : `${pd('Campaign_ID')} is empty and there is no candidate.`;
      case 'X_reach': return `Proposed fields: ${wcol('dec_c')}, ${wcol('dec_s')}, ${wcol('dec_a')} (deepest field starting with "Proposed").`;
    }
    return '';
  }

  /* ---------------------------------------------------------------- one combination */
  function comboHtml(id, opts) {
    const d = D(), c = d.combos[id]; if (!c) return '';
    opts = opts || {};
    const rows = d.dims.map((dm, i) => `<tr><td>${WORK}</td><td><code>W_Deals</code></td><td>${wcol(dm.k)}</td><td>Filter by values → only</td><td><code>${esc(c.v[i])}</code></td></tr>`).join('');
    const scope = `=OR(AND(REGEXMATCH(LOWER(TRIM(${d.src.Pipedrive_Deals.UTM_Source}2)),"^(${d.meta_src.join('|')})$"),REGEXMATCH(LOWER(TRIM(${d.src.Pipedrive_Deals.UTM_Medium}2)),"^(${d.paid.join('|')})$")),AND(REGEXMATCH(LOWER(TRIM(${d.src.Pipedrive_Deals.PD_Source}2)),"^(${d.meta_src.join('|')})$"),REGEXMATCH(LOWER(TRIM(${d.src.Pipedrive_Deals.PD_Sub_Source}2)),"^(${d.paid.join('|')})$")))`;
    const obs = d.dims.map((dm, i) => `<li><b>${esc(dm.h)} = ${esc(c.v[i])}</b>: ${meaning(dm.k, c.v[i])}</li>`).join('');
    const ex = (opts.ex || []).slice(0, 2);
    const key = TS() && TS().key;
    const exIds = ex.map(a => key && key.deals_sheet && key.deals_sheet[a] ? `<code>${esc(String(key.deals_sheet[a]).replace(/\.0$/, ''))}</code> (${esc(a)})` : `<code>${esc(a)}</code>`).join(', ');
    const depth = c.v[7];
    const trace = [
      ['Pipedrive', 'Pipedrive_Deals', scol('Pipedrive_Deals', 'Deal_ID'), 'Filter by condition → Is equal to', ex.length ? (key ? exIds : `the Deal_ID of ${exIds} (needs the private key)`) : 'the Deal_ID of any row left after Step 2'],
      ['Pipedrive', 'Pipedrive_Deals', `${scol('Pipedrive_Deals', 'Deal_Created_At_EST')}, ${scol('Pipedrive_Deals', 'pd_primary_email')}, ${scol('Pipedrive_Deals', 'UTM_Campaign')}, ${scol('Pipedrive_Deals', 'Campaign_ID')}, ${scol('Pipedrive_Deals', 'Referral URL')}`, 'Read (no filter)', 'note the e-mail and the created date'],
      ['GHL Contacts', 'GHL_Contacts', scol('GHL_Contacts', 'Email'), 'Text is exactly', 'the deal\'s pd_primary_email (case and surrounding spaces ignored)'],
      ['GHL Contacts', 'GHL_Contacts', `${scol('GHL_Contacts', 'Created')}, ${scol('GHL_Contacts', 'utm_campaign')}, ${scol('GHL_Contacts', 'campaign_id')}, ${scol('GHL_Contacts', 'landing_page')}`, 'Read (no filter)', c.v[0] === 'none' ? 'expect no row, or several rows' : 'expect exactly one valid row; compare Created with the deal date'],
      ['Meta Object Lookups', 'Campaigns', scol('Campaigns', 'campaign_id'), 'Text is exactly', `the value in W_Deals ${wcol('cc')} of that deal${c.v[5] === 'Unresolved' || /conflict/.test(c.v[5]) ? ' (blank here: also check P / GHL / name campaign columns)' : ''}`],
      ['Meta Object Lookups', 'Campaigns', `${scol('Campaigns', 'name')}, ${scol('Campaigns', 'created_time')}`, 'Read (no filter)', 'created_time must be on or before the deal; name vs UTM_Campaign'],
    ];
    if (depth === 'ad set' || depth === 'ad') trace.push(['Meta Object Lookups', 'Ad_Sets', scol('Ad_Sets', 'adset_id'), 'Text is exactly', `W_Deals ${wcol('sc')}; its ${scol('Ad_Sets', 'campaign_id')} equals the campaign`]);
    if (depth === 'ad') trace.push(['Meta Object Lookups', 'Ads', scol('Ads', 'id'), 'Text is exactly', `W_Deals ${wcol('ac')}; its ${scol('Ads', 'adset_id')} equals the ad set`]);
    const trRows = trace.map(r => `<tr><td>${esc(r[0])}</td><td><code>${esc(r[1])}</code> ${srcLink(r[1], '') || ''}</td><td>${r[2]}</td><td>${esc(r[3])}</td><td>${r[4]}</td></tr>`).join('');
    const sigF = `=COUNTIF(W_Deals!$${d.sigL}$2:$${d.sigL},"${c.sig}")`;
    return `<details class="gs-combo" ${opts.open ? 'open' : ''}><summary><b>Reproduce ${esc(id)} in Google Sheets</b> <span class="muted small">— ${AX.n(c.n)} deal${c.n === 1 ? '' : 's'} expected</span></summary><div class="gs-body">
      <p class="small">Prerequisite: the working copy from <b>Set up the Google Sheets working copy</b> above. ${testBadge('combo')}</p>
      <h5>1 · Clear before starting</h5>
      <p class="small">In <code>W_Deals</code>: <b>Data → Remove filter</b> (or close any open filter view), then select row 1 → <b>Data → Create a filter</b>. In the source tabs, remove any filters too.</p>
      <h5>2 · The population (Pipedrive, optional cross-check)</h5>
      <table class="gs-t"><thead><tr><th>Workbook</th><th>Worksheet</th><th>Column name and letter</th><th>Filter condition</th><th>Exact value</th></tr></thead><tbody>
        <tr><td>Pipedrive (or its copy)</td><td><code>Pipedrive_Deals</code></td><td>${scol('Pipedrive_Deals', 'UTM_Source')}, ${scol('Pipedrive_Deals', 'UTM_Medium')}, ${scol('Pipedrive_Deals', 'PD_Source')}, ${scol('Pipedrive_Deals', 'PD_Sub_Source')}</td><td>Filter by condition → Custom formula is</td><td><code class="gs-f">${esc(scope)}</code> ${copyB(scope)}</td></tr></tbody></table>
      <p class="muted small">(source ∈ {${esc(d.meta_src.join(', '))}} AND medium ∈ {${esc(d.paid.join(', '))}}) <b>OR</b> (PD_Source ∈ the same sources AND PD_Sub_Source ∈ the same mediums) → ${AX.n(d.n)} deals. This is exactly the row list of <code>W_PD</code> / <code>W_Deals</code>.</p>
      <h5>3 · Filters on W_Deals — apply in this order, all combined with AND</h5>
      <table class="gs-t"><thead><tr><th>Workbook</th><th>Worksheet</th><th>Column name and letter</th><th>Filter condition</th><th>Exact value</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="small">One-filter alternative: column ${wcol('X_sig')} → Filter by condition → <b>Text is exactly</b> → <code class="gs-f">${esc(c.sig)}</code> ${copyB(c.sig)}</p>
      <h5>4 · Expected result for our snapshot: <b>${AX.n(c.n)}</b> row${c.n === 1 ? '' : 's'}</h5>
      <p class="small">Paste in any empty cell outside W_Deals (for example a new tab): <code class="gs-f">${esc(c.cf)}</code> ${copyB(c.cf)} <span class="muted">or</span> <code class="gs-f">${esc(sigF)}</code> ${copyB(sigF)}</p>
      <h5>5 · What you should observe, and why it validates the combination</h5><ul class="gs-obs small">${obs}</ul>
      <h5>6 · Trace one example back to the original workbooks</h5>
      <p class="small">Take a Deal_ID from the filtered W_Deals rows${ex.length ? ` (our examples: ${exIds})` : ''} and follow it through the sources in this order. The workbooks connect through the <b>e-mail</b> (Pipedrive → GHL) and the <b>Meta IDs</b> (deal or contact → Campaigns → Ad_Sets → Ads). ${keyNote()}</p>
      <table class="gs-t"><thead><tr><th>Workbook</th><th>Worksheet</th><th>Column name and letter</th><th>Filter condition</th><th>Exact value</th></tr></thead><tbody>${trRows}</tbody></table>
    </div></details>`;
  }

  function familyHtml(f, X) {
    const vs = f.variants.map(v => X.find(x => x.id === v)).filter(Boolean);
    return `<div class="gs-fam"><p class="small"><b>${vs.length} variants of family ${esc(f.id)}</b>, each reproducible on its own:</p>${vs.map(x => comboHtml(x.id, { ex: x.ex })).join('')}</div>`;
  }

  function bind(host) {
    if (host._gsrBound) return; host._gsrBound = true;
    host.addEventListener('click', e => {
      const b = e.target.closest('.gs-copy'); if (!b) return;
      e.preventDefault();
      const old = b.textContent;
      navigator.clipboard.writeText(b.dataset.copy).then(() => { b.textContent = 'Copied ✓'; setTimeout(() => { b.textContent = old; }, 1200); });
    });
  }
  T.GSR = { setupHtml, comboHtml, familyHtml, bind, ready: () => !!window.ADS_GSR };
})();
