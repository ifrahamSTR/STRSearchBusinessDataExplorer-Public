/* Path inspector: one deal's complete connection path with every piece of evidence, drawn as a graph,
   plus its membership in each scenario. Opens as a drawer from any record list, waffle cell or example. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, C = AX.C, M = AX.M;
  AX.state = AX.state || { sel: 2, cmp: 0, field: 'campaign' };

  let drawer, back, lastFocus;
  const trunc = (s, n) => !s ? '' : (s.length > n ? s.slice(0, n - 1) + '…' : s);

  function nodeBox(x, y, w, h, kick, title, sub, cls, color, dash) {
    return `<g class="pn ${cls || ''}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" style="stroke:${color};${dash ? 'stroke-dasharray:5 4;' : ''}${cls === 'on' ? 'stroke-width:2' : ''}"/>
      <text class="pk" x="${x + 10}" y="${y + 16}">${AX.esc(kick)}</text>
      <text class="pt" x="${x + 10}" y="${y + 33}">${AX.esc(trunc(title, Math.floor(w / 6.6)))}</text>
      ${sub.map((s, k) => `<text class="ps" x="${x + 10}" y="${y + 49 + k * 14}">${AX.esc(trunc(s, Math.floor(w / 5.6)))}</text>`).join('')}</g>`;
  }
  function edge(x1, y1, x2, y2, color, dash, label, lx, ly) {
    const mx = (x1 + x2) / 2;
    return `<path class="pe" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" style="stroke:${color};${dash ? 'stroke-dasharray:' + dash + ';' : ''}"/>` +
      (label ? `<text class="pel" x="${lx != null ? lx : mx}" y="${ly != null ? ly : (y1 + y2) / 2 - 4}" text-anchor="middle">${AX.esc(label)}</text>` : '');
  }

  function stateColor(T, st) {
    if (/^e\d/.test(st)) return T.e[+st.slice(1)];
    return { sugg: T.b.sugg, held: T.muted, amb: T.b.amb, miss: T.deemph }[st];
  }
  function stateText(i, f, s) {
    const st = M.state(i, f, s), e = M.e(i, f);
    if (/^e/.test(st)) return 'Connected in S' + s + ' · ' + AX.ENTRY[e].short;
    if (st === 'sugg') return s >= 5 ? 'Suggestion only (review)' : 'Not connected; a review-only suggestion appears in S5';
    if (st === 'held') return 'Held in S' + s + ' · enters at S' + e;
    if (st === 'amb') return 'Ambiguous · not assigned';
    return 'Missing · no candidate';
  }

  function graph(i) {
    const T = AX.theme.tokens(), s = AX.state.sel, r = D.deals[i];
    const W = 640, H = 430;
    const ev = D.ev[i];
    const ghl = r[C.ghl] === 1;
    let svg = '';
    // source nodes
    const deal = { x: 8, y: 40, w: 188, h: 80 }, contact = { x: 8, y: 210, w: 188, h: 80 };
    const obj = { campaign: { x: 400, y: 14, w: 232, h: 78 }, adset: { x: 400, y: 120, w: 232, h: 78 }, ad: { x: 400, y: 226, w: 232, h: 78 } };
    const side = { click: { x: 236, y: 344, w: 190, h: 74 }, referral: { x: 442, y: 344, w: 190, h: 74 } };
    // Meta hierarchy edges (verified parent links)
    svg += `<path class="pe" d="M516,92 L516,120" style="stroke:${T.borderStrong}"/><path class="pe" d="M516,198 L516,226" style="stroke:${T.borderStrong}"/>`;
    // deal -> contact edge
    if (ghl) svg += edge(102, 120, 102, 210, T.b.contact, '', '', 0, 0) + `<text class="pel" x="110" y="160">unique e-mail match</text><text class="ps" x="110" y="174">contact → deal ${AX.gapStr(r[C.gap])}</text>`;
    else svg += `<path class="pe" d="M102,120 L102,210" style="stroke:${T.deemph};stroke-dasharray:3 5"/><text class="pel" x="110" y="165">no GHL contact match</text>`;
    // evidence edges
    const kinds = ['campaign', 'adset', 'ad'];
    kinds.forEach((f, k) => {
      const list = ev[k], cand = M.val(i, f), o = obj[f];
      const ty = o.y + o.h / 2;
      list.forEach(([src, refs], j) => {
        const srcName = k === 0 ? D.codes.camp_src[src] : D.codes.child_src[src];
        const vals = Array.isArray(refs) ? refs : [refs];
        const fromContact = /GHL/.test(srcName);
        const isName = /name/i.test(srcName);
        const from = fromContact ? contact : deal;
        const fy = from.y + 18 + (k * 20) + j * 6;
        const agrees = cand >= 0 && vals.length === 1 && vals[0] === cand;
        const color = agrees ? (isName ? T.b.name : fromContact ? T.b.contact : T.b.obs) : T.b.amb;
        const dash = isName ? '2 4' : (agrees ? '' : '6 4');
        const lab = srcName + (agrees ? '' : ' → ' + vals.map(v => (f === 'campaign' ? (AX.camp(v) || [])[0] : f === 'adset' ? (AX.adset(v) || [])[0] : (AX.ad(v) || [])[0]) || '?').join(', '));
        svg += edge(from.x + from.w, fy, o.x, ty - 10 + j * 8, color, dash, '', 0, 0);
        svg += `<text class="pel" x="${300}" y="${(fy + ty) / 2 - 10 + j * 15}" text-anchor="middle" paint-order="stroke" stroke="${T.surface}" stroke-width="3" style="fill:${agrees ? T.ink2 : T.b.amb}">${AX.esc(trunc(lab, 34))}</text>`;
      });
    });
    // click / URL edges
    ['click', 'referral'].forEach(f => {
      const st = M.status(i, f), o = side[f], b = M.basis(i, f);
      if (b === 'miss') return;
      const fromContact = /GHL/.test(st) || st === 'Both agree';
      const fromDeal = /Pipedrive/.test(st) || st === 'Both agree' || b === 'pd';
      const col = b === 'amb' ? T.b.amb : null;
      if (fromDeal) svg += edge(deal.x + deal.w, deal.y + 70, o.x + 40, o.y, col || T.b.obs, b === 'amb' ? '6 4' : '', '', 0, 0);
      if (fromContact || b === 'amb') svg += edge(contact.x + contact.w, contact.y + 66, o.x + 30, o.y, col || T.b.contact, b === 'amb' ? '6 4' : '', '', 0, 0);
    });
    // nodes
    const pop = D.codes.pop[r[C.pop]];
    svg += nodeBox(deal.x, deal.y, deal.w, deal.h, 'PIPEDRIVE DEAL', r[C.alias] + (AX.isPrivate ? ' · #' + D.priv.deal_id[i] : ''),
      ['Created ' + AX.dayStr(r[C.day]), pop + (r[C.won] ? ' · Won' : '')], 'on', T.borderStrong);
    svg += nodeBox(contact.x, contact.y, contact.w, contact.h, 'GHL CONTACT', ghl ? 'Matched by e-mail' : 'Not found',
      ghl ? ['Landing URL, UTMs, fbclid, IDs', 'Identity inferred, not observed'] : ['No contact-level evidence', 'Only the deal\'s own fields'], ghl ? 'on' : '', ghl ? T.b.contact : T.deemph, !ghl);
    kinds.forEach(f => {
      const o = obj[f], st = M.state(i, f, s), v = M.val(i, f), ref = v >= 0 ? AX.refLabel(f, v) : null;
      const title = ref ? ref.name : (st === 'amb' ? 'Conflicting evidence' : 'No candidate');
      const sub = [ref ? ref.alias + (ref.id ? ' · ' + ref.id : '') + ' · ' + M.tier(i, f) + ' tier' : M.status(i, f), stateText(i, f, s)];
      svg += nodeBox(o.x, o.y, o.w, o.h, { campaign: 'META CAMPAIGN', adset: 'META AD SET', ad: 'META AD' }[f], title, sub, /^e/.test(st) ? 'on' : '', stateColor(T, st), !/^e/.test(st));
    });
    ['click', 'referral'].forEach(f => {
      const o = side[f], st = M.state(i, f, s);
      let title = M.status(i, f);
      if (M.e(i, f) === 0) title = 'Stored in Pipedrive';
      if (AX.isPrivate) { const pv = f === 'click' ? D.priv.click[i] : D.priv.url[i]; if (pv) title = pv; }
      svg += nodeBox(o.x, o.y, o.w, o.h, f === 'click' ? 'CLICK ID (FBCLID)' : 'REFERRAL / LANDING URL', title,
        [M.tier(i, f) + ' tier · ' + AX.BASIS[M.basis(i, f)].short, stateText(i, f, s)], /^e/.test(st) ? 'on' : '', stateColor(T, st), !/^e/.test(st));
    });
    return `<svg class="path-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Connection path of ${r[C.alias]}">${svg}</svg>`;
  }

  function membership(i) {
    const T = AX.theme.tokens(), s = AX.state.sel;
    let h = '<div class="h"></div>' + D.scenarios.map(x => `<div class="h">${x.key}</div>`).join('');
    AX.FIELDS.forEach(f => {
      h += `<div class="f">${AX.FL[f]}</div>`;
      for (let k = 0; k <= 5; k++) {
        const st = M.state(i, f, k), on = /^e/.test(st) || (st === 'sugg' && k >= 5);
        const bg = /^e/.test(st) ? T.e[+st.slice(1)] : (st === 'sugg' && k >= 5) ? T.b.sugg : '';
        h += `<div class="c ${on ? 'y' : ''} ${k === s ? 'cur' : ''}" style="${bg ? 'background:' + bg : ''}" title="${AX.esc(stateText(i, f, k))}">${on ? (st === 'sugg' ? '?' : '✓') : '·'}</div>`;
      }
    });
    return `<div class="memb">${h}</div>`;
  }

  function fieldTable(i) {
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Field</th><th>Candidate</th><th>Evidence status</th><th>Basis</th><th>Tier</th><th>Decision · reason</th></tr></thead><tbody>${
      AX.FIELDS.map(f => {
        let cand = '–';
        const v = M.val(i, f);
        if (v >= 0) { const r = AX.refLabel(f, v); cand = `<span class="mono">${r.alias}</span> ${AX.esc(trunc(r.name, 34))}`; }
        else if (f === 'click' || f === 'referral') cand = M.e(i, f) <= 4 ? (AX.isPrivate ? AX.esc((f === 'click' ? D.priv.click[i] : D.priv.url[i]) || 'value present') : 'value present (not published)') : '–';
        return `<tr><td><b>${AX.FL[f]}</b></td><td>${cand}</td><td>${AX.esc(M.status(i, f))}</td><td>${AX.basisChip(M.basis(i, f))}</td><td>${M.tier(i, f)}</td><td>${AX.esc(M.decision(i, f))}<br><span class="muted small">${AX.esc(M.reason(i, f))}</span></td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  function queues(i) {
    const fz = D.fuzzy.filter(x => x[0] === i), bu = D.bottomup.find(x => x[0] === i);
    let h = '';
    if (fz.length) {
      h += `<h4 style="margin-top:1rem">Fuzzy suggestions (review only)</h4><table class="tbl"><thead><tr><th>Object</th><th>Name on the record</th><th>Suggested</th><th class="r">Similarity</th></tr></thead><tbody>${
        fz.map(x => { const kind = ['campaign', 'adset', 'ad'][x[1]], r = AX.refLabel(kind, x[4]); return `<tr><td>${AX.FL[kind]} #${x[6]}</td><td>${AX.esc(x[2])}</td><td><span class="mono">${r.alias}</span> ${AX.esc(trunc(x[3], 40))}</td><td class="r">${x[5].toFixed(1)}%</td></tr>`; }).join('')}</tbody></table>`;
    }
    if (bu) {
      const lab = ['', 'Previous conflict - review', 'Conflicting evidence', 'Consistent proposal'][bu[1]];
      const fmt = (kind, arr) => arr.map(v => AX.refLabel(kind, v).alias).join(', ') || '–';
      h += `<h4 style="margin-top:1rem">Bottom-up proposal (review only)</h4><p class="small">Status: <b>${lab}</b> · sources: ${AX.esc(bu[3])}. Evidence points to campaign ${fmt('campaign', bu[4][0])}, ad set ${fmt('adset', bu[4][1])}, ad ${fmt('ad', bu[4][2])}.</p>`;
    }
    return h;
  }

  AX.inspect = function (i) {
    if (i == null || i < 0) return;
    lastFocus = document.activeElement;
    if (!drawer) {
      back = document.createElement('div'); back.className = 'drawer-back';
      drawer = document.createElement('aside'); drawer.className = 'drawer'; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true');
      document.body.append(back, drawer);
      back.addEventListener('click', AX.closeInspect);
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) AX.closeInspect(); });
    }
    const r = D.deals[i], s = AX.state.sel, sc = D.scenarios[s];
    const lv = AX.LEVELS.find(l => l.k === M.level(i, s));
    drawer.innerHTML = `<div class="drawer-head"><div><div class="kicker" style="margin:0 0 .2rem">Connection path · scenario ${sc.key} ${AX.esc(sc.label)}</div>
      <h3>${r[C.alias]} · ${lv.label}</h3><div class="small muted">${M.conf(i)} · ${D.codes.pipeline[r[C.pipeline]]} pipeline${r[C.won] ? ' · Won' : ''}${r[C.qual] ? ' · Qualified' : ''}</div></div>
      <button class="icon-btn" type="button" aria-label="Close" data-close>✕</button></div>
      <div class="drawer-body">
        <div class="legend"><span><i class="sw" style="background:var(--b-obs)"></i>Pipedrive ID</span><span><i class="sw" style="background:var(--b-contact)"></i>GHL contact ID</span><span><i class="sw" style="background:var(--b-name)"></i>Name match (dotted)</span><span><i class="sw" style="background:var(--b-amb)"></i>Disagrees with the candidate (dashed)</span></div>
        ${graph(i)}
        <h4 style="margin-top:.8rem">In which scenarios is each field connected?</h4>
        ${membership(i)}
        ${fieldTable(i)}
        ${queues(i)}
        <p class="small muted" style="margin-top:1rem">${AX.isPrivate ? 'Private build: Pipedrive deal number, Meta IDs and truncated click / URL values shown for authorised review.' : 'Public build: deal and Meta object IDs are replaced by stable aliases; e-mails, click IDs and URLs are never published.'}</p>
      </div>`;
    drawer.hidden = back.hidden = false;
    drawer.querySelector('[data-close]').addEventListener('click', AX.closeInspect);
    drawer.querySelector('[data-close]').focus();
  };
  AX.closeInspect = () => { if (drawer) { drawer.hidden = back.hidden = true; if (lastFocus) lastFocus.focus(); } };
  AX.on('theme', () => { if (drawer && !drawer.hidden) { /* redraw with new tokens */ const t = drawer.querySelector('h3'); if (t) { const alias = t.textContent.split(' · ')[0]; const i = D.deals.findIndex(r => r[C.alias] === alias); if (i >= 0) AX.inspect(i); } } });
})();
