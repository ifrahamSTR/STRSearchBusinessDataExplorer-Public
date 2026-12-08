/* Scenario simulator: switch between the notebook's reconstruction scenarios and watch connections change. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D, C = AX.C, M = AX.M, NB = D.NB;
  const rows = D.deals, N = AX.N, SC = D.scenarios, F = AX.FIELDS;
  const st = AX.state = Object.assign(AX.state || {}, { sel: 2, cmp: 0, field: 'campaign', view: 'single', order: 'status', rec: { level: 'all', change: 'all', won: false, q: '', page: 0, ids: null, idsLabel: '' } });
  const charts = {};

  /* ------------------------------------------------------------ side panel */
  function sideHtml() {
    return `<div class="scen-list" id="scenList" role="radiogroup" aria-label="Scenario">${SC.map((s, k) => `
      <button type="button" class="scen" data-s="${k}" role="radio"><span class="sk">${s.key}</span><span class="sl">${s.label}</span><span class="sr">${s.rule}</span>
        <span class="sbar"><i><b></b></i><span class="sbn"></span></span><span class="scen-cmp-tag"></span></button>`).join('')}</div>
      <div class="side-block"><h4>Compare with</h4><div style="display:flex;gap:.4rem"><select class="select" id="cmpSel" aria-label="Comparison scenario">${SC.map((s, k) => `<option value="${k}">${s.key} · ${s.label}</option>`).join('')}</select><button class="btn" id="swapBtn" type="button" title="Swap selected and comparison">⇄</button></div></div>
      <div class="side-block"><h4>Focus field</h4><div class="field-chips" id="fieldChips">${F.map(f => `<button type="button" data-f="${f}" aria-pressed="${f === st.field}">${AX.FL[f]}</button>`).join('')}</div>
        <p class="small muted" style="margin:.45rem 0 0">Drives the ladder, the waffle and the rule counts.</p></div>
      <div class="side-block"><h4>Path view</h4><div id="viewSeg"></div></div>
      <div class="side-block"><h4>True in every scenario</h4><ul class="small" style="margin:0;padding-left:1rem">${M.CONSTANT_RULES.map(r => `<li>${r}</li>`).join('')}</ul></div>`;
  }
  function paintSide() {
    AX.$$('#scenList .scen').forEach(b => {
      const k = +b.dataset.s, S = M.summary(k), f = st.field;
      const conn = S.fields[f].conn + (k === 5 ? S.fields[f].byEntry[5] : 0);
      b.classList.toggle('is-sel', k === st.sel); b.classList.toggle('is-cmp', k === st.cmp && k !== st.sel);
      b.setAttribute('aria-checked', k === st.sel ? 'true' : 'false');
      b.querySelector('.sbar b').style.width = (100 * conn / N) + '%';
      b.querySelector('.sbn').textContent = AX.n(conn) + ' · ' + AX.pct(conn, N, 1);
      b.querySelector('.scen-cmp-tag').textContent = k === st.cmp && k !== st.sel ? 'compare' : '';
    });
    AX.$('#cmpSel').value = st.cmp;
  }

  /* ------------------------------------------------------------ KPIs */
  function kpis() {
    const T = AX.theme.tokens(), A = M.summary(st.sel), B = M.summary(st.cmp);
    const c = A.fields.campaign, s = SC[st.sel], cs = SC[st.cmp];
    const dTr = A.traced - B.traced, dFull = A.levels.full - B.levels.full;
    const h = `<p class="headline">In <b>${s.key} · ${s.label}</b>, <b>${AX.n(A.traced)}</b> of ${AX.n(N)} deals (${AX.pct(A.traced, N)}) trace to a campaign and <b>${AX.n(A.levels.full)}</b> (${AX.pct(A.levels.full, N)}) to the exact ad${st.cmp !== st.sel ? `: <b>${AX.signed(dTr)}</b> and <b>${AX.signed(dFull)}</b> against ${cs.key} · ${cs.label}` : ''}.</p>
      <p class="small muted" style="margin:0 0 .8rem">${st.sel === 0 ? 'Pipedrive holds no campaign IDs today, so nothing traces.' : `Campaign links in ${s.key} by entry: ${[0, 1, 2, 3, 4].filter(e => e <= Math.min(st.sel, 4) && c.byEntry[e]).map(e => `${AX.ENTRY[e].short} ${AX.n(c.byEntry[e])}`).join(' · ')}${st.sel === 5 ? ` · plus ${AX.n(c.byEntry[5])} review-only suggestions (not counted as traced)` : ''}. By evidence: ${['obs', 'contact', 'name'].filter(b => c.byBasis[b]).map(b => `${AX.BASIS[b].label.toLowerCase()} ${AX.n(c.byBasis[b])}`).join(' · ')}.`}</p>`;
    const k = AX.LEVELS.map(l => {
      const a = A.levels[l.k], b = B.levels[l.k], d = a - b;
      const good = (l.k === 'none' || l.k === 'clk') ? d < 0 : d > 0;
      return `<button type="button" class="kpi" style="--k:${AX.levelColor(T, l.k)};text-align:left;font:inherit;cursor:pointer" data-level="${l.k}" title="Show these deals in the records table">
        <div class="kl">${l.label}</div><div class="kv">${AX.n(a)}</div><div class="kp">${AX.pct(a, N)} of deals</div>
        <div class="kd ${d === 0 ? 'flat' : good ? 'up' : 'down'}">${st.cmp === st.sel ? '&nbsp;' : (d === 0 ? 'no change' : AX.signed(d)) + ' vs ' + SC[st.cmp].key}</div></button>`;
    }).join('');
    return h + `<div class="kpis">${k}</div>`;
  }

  /* ------------------------------------------------------------ coverage vs reliability */
  function ladder(T) {
    const f = st.field;
    const cats = SC.map(s => s.key);
    const ser = [0, 1, 2, 3, 4, 5].map(e => ({
      name: AX.ENTRY[e].short, type: 'bar', stack: 'l', barWidth: 20,
      data: SC.map((s, k) => {
        const v = e <= k ? M.summary(k).fields[f].byEntry[e] : 0;
        const dim = k !== st.sel && k !== st.cmp;
        return { value: v, itemStyle: { color: e === 5 ? AX.hatch(T.e[5], T.surface) : T.e[e], opacity: dim ? .38 : 1, borderColor: T.surface, borderWidth: 1 } };
      }),
      label: { show: true, color: e === 4 || e === 3 || e === 5 ? T.inkStrong : '#fff', fontSize: 10.5, fontWeight: 650, formatter: p => p.value >= 240 ? AX.n(p.value) : '' },
      itemStyle: { color: e === 5 ? T.e[5] : T.e[e] },
    }));
    ser.push({ name: 'total', type: 'bar', stack: 'l', barWidth: 20, data: SC.map(() => 0), silent: true, tooltip: { show: false }, legendHoverLink: false,
      label: { show: true, position: 'right', color: T.inkStrong, fontSize: 11, fontWeight: 700, formatter: p => { const S = M.summary(p.dataIndex).fields[f]; const v = S.conn + (p.dataIndex === 5 ? S.byEntry[5] : 0); return AX.n(v) + ' · ' + AX.pct(v, N); } } });
    return AX.base(T, {
      grid: { left: 210, right: 96, top: 40, bottom: 6 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, itemGap: 12, textStyle: { color: T.ink2, fontSize: 11 }, data: AX.ENTRY.slice(0, 6).map(e => e.short) },
      tooltip: AX.tip(T, { formatter: p => `<b>${SC[p.dataIndex].key} · ${SC[p.dataIndex].label}</b><br>${p.marker}${AX.ENTRY.find(e => e.short === p.seriesName).label}: <b>${AX.n(p.value)}</b> ${AX.FL[f]} values (${AX.pct(p.value, N)})` }),
      xAxis: AX.axisVal(T, { max: N, show: false }),
      yAxis: AX.axisCat(T, cats, { inverse: true, axisLine: { show: false },
        axisLabel: { interval: 0, formatter: (v, k) => `{${k === st.sel ? 'sel' : k === st.cmp ? 'cmp' : 'n'}|${v}  ${SC[k].short}}${k === st.sel ? '{tag| SELECTED}' : k === st.cmp ? '{tag| COMPARE}' : ''}`,
          rich: { n: { color: T.muted, fontSize: 11.5 }, sel: { color: T.inkStrong, fontSize: 12, fontWeight: 700 }, cmp: { color: T.ink, fontSize: 11.5, fontWeight: 600 }, tag: { color: T.kicker, fontSize: 9, fontWeight: 700 } } } }),
      series: ser,
    });
  }
  function frontier(T) {
    const f = st.field;
    const pts = SC.map((s, k) => {
      const E = M.summary(k).fields[f].byEntry, tot = E.slice(0, k >= 5 ? 6 : Math.min(k, 4) + 1).reduce((a, b) => a + b, 0);
      return { k, x: 100 * tot / N, y: tot ? 100 * (E[0] + E[1]) / tot : null, tot };
    }).filter(p => p.y != null);
    pts.forEach((p, j) => { const same = pts.filter(q => Math.abs(q.x - p.x) < .05 && Math.abs(q.y - p.y) < .05); p.lab = same.map(q => SC[q.k].key).join(' = '); p.dup = same[0] !== p; });
    return AX.base(T, {
      grid: { left: 52, right: 26, top: 40, bottom: 44 },
      tooltip: AX.tip(T, { formatter: p => { const q = pts[p.dataIndex]; return `<b>${SC[q.k].key} · ${SC[q.k].label}</b><br>${AX.FL[f]} connected: <b>${AX.n(q.tot)}</b> (${q.x.toFixed(1)}%)<br>High-tier or existing: <b>${q.y.toFixed(1)}%</b> of those values`; } }),
      xAxis: AX.axisVal(T, { min: 0, max: 100, name: 'Deals connected (coverage) →', nameLocation: 'middle', nameGap: 28, nameTextStyle: { color: T.muted, fontSize: 11 }, axisLabel: { color: T.label, fontSize: 11, formatter: '{value}%' } }),
      yAxis: AX.axisVal(T, { min: 0, max: 100, name: '↑ High-tier share (reliability)', nameGap: 22, nameTextStyle: { color: T.muted, fontSize: 11, align: 'left', padding: [0, 0, 0, -40] }, axisLabel: { color: T.label, fontSize: 11, formatter: '{value}%' } }),
      series: [{ type: 'line', data: pts.map(p => [p.x, p.y]), lineStyle: { color: T.deemph, width: 2 }, symbol: 'none', silent: true, tooltip: { show: false } },
        { type: 'scatter', data: pts.map(p => ({ value: [p.x, p.y], symbolSize: p.k === st.sel ? 18 : p.k === st.cmp ? 14 : 10,
          itemStyle: { color: p.k === st.sel ? T.accent : p.k === st.cmp ? T.surface : T.deemph, borderColor: p.k === st.cmp ? T.inkStrong : T.surface, borderWidth: 2 },
          label: { show: !p.dup, position: p.y > 90 ? 'right' : p.k % 2 ? 'top' : 'right', formatter: p.lab, color: T.ink, fontWeight: 700, fontSize: 11 } })) }],
    });
  }

  /* ------------------------------------------------------------ path sankey */
  function pathSankey(T, s) {
    const lab = ['In Pipedrive', 'High', 'Medium', 'Tier, held by guardrails', 'Review tier'];
    const L = new Map(), add = (a, b) => L.set(a + '|' + b, (L.get(a + '|' + b) || 0) + 1);
    const col = {};
    const t = Math.min(s, 4);
    rows.forEach((r, i) => {
      const ec = r[C.e_campaign];
      let cn;
      if (ec <= t) { cn = 'Campaign · ' + lab[ec]; col[cn] = T.e[ec]; }
      else if (s >= 5 && ec === 5) { cn = 'Campaign suggestion only'; col[cn] = T.e[5]; }
      else { cn = 'No campaign link'; col[cn] = T.deemph2; }
      add('All ' + AX.n(N) + ' deals', cn);
      if (ec <= t) {
        const sn = r[C.e_adset] <= t ? 'Ad set linked' : 'Stops at campaign';
        add(cn, sn);
        if (r[C.e_adset] <= t) add(sn, r[C.e_ad] <= t ? 'Ad linked: full chain' : 'Stops at ad set');
      } else {
        add(cn, (r[C.e_click] <= t || r[C.e_referral] <= t) ? 'Click ID / URL only' : 'Not traced');
      }
    });
    col['All ' + AX.n(N) + ' deals'] = T.deemph; col['Ad set linked'] = T.seq[4]; col['Stops at campaign'] = T.seq[2]; col['Ad linked: full chain'] = T.seq[6];
    col['Stops at ad set'] = T.seq[4]; col['Click ID / URL only'] = T.b.contact; col['Not traced'] = T.deemph2;
    const names = new Set(); L.forEach((_, k) => k.split('|').forEach(n => names.add(n)));
    return AX.base(T, {
      title: st.view === 'side' ? { text: SC[s].key + ' · ' + SC[s].label, left: 0, top: 0, textStyle: { color: T.inkStrong, fontSize: 13, fontWeight: 650 } } : undefined,
      tooltip: AX.tip(T, { formatter: p => p.dataType === 'edge' ? `${AX.esc(p.data.source)} → ${AX.esc(p.data.target)}<br><b>${AX.n(p.data.value)}</b> deals (${AX.pct(p.data.value, N)})` : `<b>${AX.esc(p.name)}</b><br>${AX.n(p.value)} deals (${AX.pct(p.value, N)})` }),
      series: [{ type: 'sankey', left: 4, right: st.view === 'side' ? 158 : 170, top: st.view === 'side' ? 30 : 8, bottom: 8, nodeWidth: 12, nodeGap: 10, draggable: false, layoutIterations: 48,
        emphasis: { focus: 'adjacency' }, nodeAlign: 'left',
        data: [...names].map(n => ({ name: n, itemStyle: { color: col[n] || T.deemph, borderColor: T.surface } })),
        links: [...L].map(([k, v]) => { const [a, b] = k.split('|'); return { source: a, target: b, value: v }; }),
        lineStyle: { color: 'gradient', opacity: .3, curveness: .5 },
        label: { color: T.ink, fontSize: st.view === 'side' ? 10.5 : 11.5, fontWeight: 600, formatter: p => `${p.name}  ${AX.n(p.value)}` } }],
    });
  }

  /* ------------------------------------------------------------ changes */
  function transHeat(T) {
    const tr = M.transitions(st.cmp, st.sel), K = AX.LEVELS;
    const off = [], diag = [];
    tr.m.forEach((row, x) => row.forEach((v, y) => (x === y ? diag : off).push([y, x, v])));
    const mx = Math.max(1, ...off.map(d => d[2]));
    charts.trIds = tr.ids;
    const lab = (d, dark) => ({ value: d, label: { color: dark ? '#fff' : T.inkStrong } });
    return AX.base(T, {
      grid: { left: 118, right: 8, top: 76, bottom: 8 },
      tooltip: AX.tip(T, { formatter: p => `${SC[st.cmp].key}: <b>${K[p.value[1]].label}</b><br>→ ${SC[st.sel].key}: <b>${K[p.value[0]].label}</b><br>${AX.n(p.value[2])} deals${p.value[2] ? '<br><span style="opacity:.7">Click to list them</span>' : ''}` }),
      xAxis: { type: 'category', position: 'top', data: K.map(k => k.short.replace(' + ', ' +\n').replace(/ (only|chain|traced)$/, '\n$1')), name: 'In ' + SC[st.sel].key + ' (selected)', nameLocation: 'middle', nameGap: 50, nameTextStyle: { color: T.muted, fontSize: 11, fontWeight: 600 }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: T.ink2, fontSize: 10.5, interval: 0 } },
      yAxis: { type: 'category', inverse: true, data: K.map(k => k.short), name: 'In ' + SC[st.cmp].key, nameLocation: 'start', nameTextStyle: { color: T.muted, fontSize: 11, fontWeight: 600, align: 'right' }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: T.ink2, fontSize: 10.5 } },
      visualMap: { show: false, min: 0, max: mx, dimension: 2, inRange: { color: [T.seq[0], T.seq[3], T.seq[6]] }, seriesIndex: 0 },
      series: [
        { name: 'changed', type: 'heatmap', data: off.map(d => lab(d, d[2] > mx * .45)), itemStyle: { borderColor: T.surface, borderWidth: 2, borderRadius: 3 },
          label: { show: true, fontSize: 11, fontWeight: 650, formatter: p => p.value[2] ? AX.n(p.value[2]) : '' } },
        { name: 'unchanged', type: 'heatmap', data: diag.map(d => lab(d, false)), itemStyle: { color: T.sunken, borderColor: T.surface, borderWidth: 2, borderRadius: 3 },
          label: { show: true, fontSize: 11, fontWeight: 500, formatter: p => p.value[2] ? AX.n(p.value[2]) : '' } },
      ],
    });
  }
  function fieldDiff(T) {
    const d = M.fieldDiff(st.cmp, st.sel);
    return AX.base(T, {
      grid: { left: 86, right: 40, top: 28, bottom: 8 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { formatter: p => `<b>${AX.FL[F[p.dataIndex]]}</b><br>${p.seriesName}: <b>${AX.n(Math.abs(p.value))}</b> deals` }),
      xAxis: AX.axisVal(T, { axisLabel: { color: T.label, fontSize: 10.5, formatter: v => AX.n(Math.abs(v)) } }),
      yAxis: AX.axisCat(T, F.map(f => AX.FL[f]), { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontWeight: 600 } }),
      series: [
        { name: 'Newly connected', type: 'bar', stack: 'd', barWidth: 16, data: F.map(f => d[f].gain), itemStyle: { color: T.good, borderRadius: [0, 3, 3, 0] }, label: { show: true, position: 'right', color: T.ink, fontSize: 10.5, formatter: p => p.value ? '+' + AX.n(p.value) : '' } },
        { name: 'Connection lost', type: 'bar', stack: 'd', barWidth: 16, data: F.map(f => -d[f].loss), itemStyle: { color: T.bad, borderRadius: [3, 0, 0, 3] }, label: { show: true, position: 'left', color: T.ink, fontSize: 10.5, formatter: p => p.value ? '−' + AX.n(-p.value) : '' } },
      ],
    });
  }
  function assumptions() {
    const A = M.attribution(st.cmp, st.sel), a = SC[st.cmp].key, b = SC[st.sel].key;
    return A.map(r => {
      const pf = F.filter(f => r.perField[f]).map(f => `${AX.FL[f]} ${AX.signed(r.perField[f])}`).join(' · ');
      const det = [...r.by.entries()].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k, v]) => `<li>${AX.esc(k)}: <b>${AX.n(v)}</b></li>`).join('');
      return `<div class="ar ${r.changes ? 'diff' : ''}"><span class="ai">R${r.k}</span><div><b>${r.label}</b>
        <span class="state ${r.on.a ? 'on' : 'off'}">${a}: ${r.on.a ? 'on' : 'off'}</span><span class="state ${r.on.b ? 'on' : 'off'}">${b}: ${r.on.b ? 'on' : 'off'}</span>
        <small>${AX.esc(r.detail)}</small>${r.changes && pf ? `<small><b>Values ${r.total >= 0 ? 'added' : 'removed'}:</b> ${pf}</small>` : ''}
        ${r.changes && det ? `<details class="more" style="margin-top:.3rem;padding-top:.3rem"><summary>Which values (field: reason / status)</summary><div class="more-body"><ul style="margin:0;padding-left:1rem">${det}</ul></div></details>` : ''}</div>
        <span class="an">${r.changes ? AX.signed(r.total) : ''}</span></div>`;
    }).join('') + (st.sel === st.cmp ? '<p class="small muted" style="margin:.4rem 0 0">Pick a different comparison scenario to see which rules separate them.</p>' : '');
  }

  /* ------------------------------------------------------------ waffle */
  const WF = { cell: 9, gap: 1 };
  function waffle() {
    const cv = AX.$('#waffle'), wrap = cv.parentElement, T = AX.theme.tokens();
    const W = wrap.clientWidth, cols = Math.floor(W / (WF.cell + WF.gap)), nrows = Math.ceil(N / cols);
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = nrows * (WF.cell + WF.gap) * dpr; cv.style.height = nrows * (WF.cell + WF.gap) + 'px';
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, W, cv.height);
    const f = st.field, s = st.sel, cmp = st.cmp;
    const stateOrder = ['e0', 'e1', 'e2', 'e3', 'e4', 'sugg', 'held', 'amb', 'miss'];
    const color = { e0: T.e[0], e1: T.e[1], e2: T.e[2], e3: T.e[3], e4: T.e[4], sugg: T.e[5], held: T.deemph, amb: T.b.amb, miss: T.track };
    const idx = rows.map((r, i) => i);
    const stOf = idx.map(i => M.state(i, f, s));
    if (st.order === 'status') idx.sort((x, y) => stateOrder.indexOf(stOf[x]) - stateOrder.indexOf(stOf[y]) || (rows[x][C.day] - rows[y][C.day]));
    else idx.sort((x, y) => rows[x][C.day] - rows[y][C.day]);
    WF.idx = idx; WF.cols = cols;
    const counts = {};
    idx.forEach((i, k) => {
      const x = (k % cols) * (WF.cell + WF.gap), y = Math.floor(k / cols) * (WF.cell + WF.gap), state = stOf[i];
      counts[state] = (counts[state] || 0) + 1;
      ctx.fillStyle = color[state];
      ctx.fillRect(x, y, WF.cell, WF.cell);
      if (state === 'sugg') { ctx.strokeStyle = T.surface; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y + WF.cell); ctx.lineTo(x + WF.cell, y); ctx.stroke(); }
      if (cmp !== s && M.conn(i, f, s) !== M.conn(i, f, cmp)) { ctx.fillStyle = M.conn(i, f, s) ? T.surface : T.bad; ctx.beginPath(); ctx.arc(x + WF.cell / 2, y + WF.cell / 2, 1.7, 0, 7); ctx.fill(); }
    });
    const lbl = { e0: 'In Pipedrive', e1: 'High', e2: 'Medium', e3: 'Tier, held by guardrails', e4: 'Review tier', sugg: 'Review-only suggestion (never accepted)', held: 'Candidate not admitted in ' + SC[s].key, amb: 'Ambiguous', miss: 'Missing' };
    AX.$('#wfLegend').innerHTML = stateOrder.filter(k => counts[k]).map(k => `<span><i class="sw" style="background:${color[k]};${k === 'miss' ? 'outline:1px solid var(--border-strong)' : ''}"></i>${lbl[k]} <b class="num">${AX.n(counts[k])}</b></span>`).join('') +
      (cmp !== s ? `<span><i class="sw" style="background:radial-gradient(circle, var(--surface) 30%, var(--e2) 32%)"></i>dot = changed vs ${SC[cmp].key}</span>` : '');
  }
  function wfHit(e) {
    const cv = AX.$('#waffle'), r = cv.getBoundingClientRect();
    const cx = Math.floor((e.clientX - r.left) / (WF.cell + WF.gap)), cy = Math.floor((e.clientY - r.top) / (WF.cell + WF.gap));
    if (cx < 0 || cx >= WF.cols) return -1;
    const k = cy * WF.cols + cx;
    return k >= 0 && k < N ? WF.idx[k] : -1;
  }

  /* ------------------------------------------------------------ campaign visibility and outcomes */
  function campaigns(T) {
    const A = M.summary(st.sel), B = M.summary(st.cmp);
    const ids = new Set([...A.camp.keys(), ...B.camp.keys()]);
    const list = [...ids].map(c => ({ c, a: A.camp.get(c) || 0, b: B.camp.get(c) || 0, aw: A.campWon.get(c) || 0, bw: B.campWon.get(c) || 0 }))
      .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
    const top = list.slice(0, 14), rest = list.slice(14);
    const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
    const items = top.map(x => ({ name: (AX.camp(x.c) || [''])[0] + '  ' + AX.campName(x.c), ...x }));
    if (rest.length) items.push({ name: `${rest.length} other campaigns`, a: sum(rest, 'a'), b: sum(rest, 'b'), aw: sum(rest, 'aw'), bw: sum(rest, 'bw') });
    charts.campItems = items;
    return AX.base(T, {
      grid: { left: 300, right: 96, top: 30, bottom: 8 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ps => { const x = items[ps[0].dataIndex]; return `<b>${AX.esc(x.name)}</b><br>${SC[st.sel].key}: <b>${AX.n(x.a)}</b> deals · ${x.aw} won<br>${SC[st.cmp].key}: ${AX.n(x.b)} deals · ${x.bw} won`; } }),
      xAxis: AX.axisVal(T),
      yAxis: AX.axisCat(T, items.map(x => x.name), { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontSize: 11, width: 285, overflow: 'truncate' } }),
      series: [
        { name: SC[st.sel].key + ' · ' + SC[st.sel].short, type: 'bar', barWidth: 9, barGap: '20%', itemStyle: { color: T.seq[6] }, data: items.map(x => ({ value: x.a, itemStyle: { color: x.gap ? T.deemph : T.seq[6], borderRadius: [0, 3, 3, 0] } })),
          label: { show: true, position: 'right', color: T.ink, fontSize: 10.5, formatter: p => AX.n(p.value) + (items[p.dataIndex].aw ? ' · ' + items[p.dataIndex].aw + ' won' : '') } },
        { name: SC[st.cmp].key + ' · ' + SC[st.cmp].short, type: 'bar', barWidth: 9, itemStyle: { color: T.seq[3] }, data: items.map(x => ({ value: x.b, itemStyle: { color: x.gap ? T.deemph2 : T.seq[3], borderRadius: [0, 3, 3, 0] } })) },
      ],
    });
  }
  function outcomes(T) {
    const A = M.summary(st.sel), B = M.summary(st.cmp);
    const won = A.levelsWon, tot = { deals: N, qual: Object.values(A.levelsQual).reduce((a, b) => a + b, 0), won: Object.values(won).reduce((a, b) => a + b, 0) };
    const cats = [], data = AX.LEVELS.map(() => []);
    [['All deals', 'levels', tot.deals], ['Qualified', 'levelsQual', tot.qual], ['Won', 'levelsWon', tot.won]].forEach(([n, k, t]) => {
      [[st.sel, A], [st.cmp, B]].forEach(([s, S], j) => {
        if (j === 1 && st.cmp === st.sel) return;
        cats.push(`${n} · ${SC[s].key}`);
        AX.LEVELS.forEach((l, li) => data[li].push(+(100 * S[k][l.k] / t).toFixed(2)));
      });
    });
    charts.outTot = tot;
    return AX.base(T, {
      grid: { left: 116, right: 16, top: 30, bottom: 22 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { formatter: p => `<b>${p.name}</b><br>${p.marker}${p.seriesName}: <b>${p.value.toFixed(1)}%</b>` }),
      xAxis: AX.axisVal(T, { max: 100, axisLabel: { color: T.label, fontSize: 10.5, formatter: '{value}%' } }),
      yAxis: AX.axisCat(T, cats, { inverse: true, axisLine: { show: false }, axisLabel: { color: T.ink2, fontSize: 11, fontWeight: 600 } }),
      series: AX.LEVELS.map((l, li) => ({ name: l.short, type: 'bar', stack: 'o', barWidth: 15, data: data[li], itemStyle: { color: AX.levelColor(T, l.k), borderColor: T.surface, borderWidth: 1 },
        label: { show: true, color: li < 2 ? '#fff' : T.inkStrong, fontSize: 10, formatter: p => p.value >= 9 ? Math.round(p.value) + '%' : '' } })),
    });
  }
  function months(T) {
    const A = M.summary(st.sel), B = M.summary(st.cmp), ms = D.months;
    const mo = (S, k) => S.month[k] || { n: 0, camp: 0, full: 0, won: 0, wonCamp: 0 };
    return AX.base(T, {
      grid: { left: 46, right: 16, top: 30, bottom: 26 },
      legend: { top: 0, left: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: T.ink2, fontSize: 11 } },
      tooltip: AX.tip(T, { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ps => { const k = ps[0].dataIndex, a = mo(A, k), b = mo(B, k); return `<b>${AX.month(ms[k])}</b> · ${AX.n(a.n)} deals<br>Traced to a campaign: <b>${AX.n(a.camp)}</b> (${AX.pct(a.camp, a.n, 0)}) in ${SC[st.sel].key} vs ${AX.n(b.camp)} in ${SC[st.cmp].key}<br>Full chain: ${AX.n(a.full)} · Won: ${a.won} (${a.wonCamp} traced)`; } }),
      xAxis: AX.axisCat(T, ms.map(AX.month), { axisLabel: { color: T.label, fontSize: 10, interval: 1 } }),
      yAxis: AX.axisVal(T),
      series: [
        { name: 'Full chain', type: 'bar', stack: 'm', barWidth: '62%', data: ms.map((_, k) => mo(A, k).full), itemStyle: { color: T.seq[6] } },
        { name: 'Campaign (no full chain)', type: 'bar', stack: 'm', data: ms.map((_, k) => mo(A, k).camp - mo(A, k).full), itemStyle: { color: T.seq[3] } },
        { name: 'No campaign link', type: 'bar', stack: 'm', data: ms.map((_, k) => mo(A, k).n - mo(A, k).camp), itemStyle: { color: T.deemph2, borderRadius: [3, 3, 0, 0] } },
        { name: 'Traced in ' + SC[st.cmp].key, type: 'line', data: ms.map((_, k) => mo(B, k).camp), symbol: 'circle', symbolSize: 6, lineStyle: { color: T.inkStrong, width: 2, type: 'solid' }, itemStyle: { color: T.inkStrong, borderColor: T.surface, borderWidth: 2 } },
      ],
    });
  }

  /* ------------------------------------------------------------ records */
  function recList() {
    const R = st.rec, s = st.sel, c = st.cmp, q = R.q.trim().toUpperCase();
    const out = [];
    const pool = R.ids || rows.map((_, i) => i);
    for (const i of pool) {
      const r = rows[i];
      if (R.level !== 'all' && M.level(i, s) !== R.level) continue;
      if (R.change !== 'all') { const ch = M.change(i, c, s); if (R.change === 'gain' ? (ch !== 'gain' && ch !== 'mixed') : R.change === 'loss' ? (ch !== 'loss' && ch !== 'mixed') : ch !== 'same') continue; }
      if (R.won && !r[C.won]) continue;
      if (q && !(r[C.alias].includes(q) || (r[C.v_campaign] >= 0 && (AX.camp(r[C.v_campaign])[0] + ' ' + AX.campName(r[C.v_campaign])).toUpperCase().includes(q)) || (AX.isPrivate && D.priv.deal_id[i] === q))) continue;
      out.push(i);
    }
    return out;
  }
  function cell(i, f) {
    const s = st.sel, stt = M.state(i, f, s), T = AX.theme.tokens();
    const col = /^e/.test(stt) ? T.e[+stt.slice(1)] : stt === 'sugg' ? T.e[5] : stt === 'amb' ? T.b.amb : T.deemph2;
    let txt;
    if (f === 'campaign' || f === 'adset' || f === 'ad') {
      const v = M.val(i, f);
      txt = v >= 0 ? AX.refLabel(f, v).alias + ' ' + AX.esc(AX.refLabel(f, v).name.replace('(no name in the lookup)', '(unnamed)')) : (stt === 'amb' ? 'conflict' : stt === 'sugg' ? 'suggestion' : '–');
      if (v >= 0 && !/^e/.test(stt)) txt = '<span class="muted">' + txt + '</span>';
    } else txt = /^e/.test(stt) ? AX.BASIS[M.basis(i, f)].short : stt === 'held' ? '<span class="muted">held</span>' : stt === 'amb' ? 'conflict' : '–';
    return `<span class="cellv" title="${AX.esc(M.status(i, f) + ' · ' + M.tier(i, f) + ' · ' + M.decision(i, f))}"><i class="sw" style="width:9px;height:9px;background:${col}"></i>${txt}</span>`;
  }
  function records() {
    const list = recList(), R = st.rec, per = 14, pages = Math.max(1, Math.ceil(list.length / per));
    R.page = Math.min(R.page, pages - 1);
    const T = AX.theme.tokens();
    const body = list.slice(R.page * per, R.page * per + per).map(i => {
      const r = rows[i], lv = M.level(i, st.sel), ch = M.change(i, st.cmp, st.sel);
      return `<tr class="click" data-i="${i}" tabindex="0"><td class="mono">${r[C.alias]}${AX.isPrivate ? `<br><span class="muted">#${D.priv.deal_id[i]}</span>` : ''}</td><td class="num" style="white-space:nowrap">${AX.dayStr(r[C.day])}${r[C.won] ? ' · <b>won</b>' : ''}<br><span class="muted small">${!r[C.ghl] ? 'no GHL contact' : r[C.gap] == null ? 'contact, no date' : r[C.gap] >= 0 ? 'contact → deal ' + AX.gapStr(r[C.gap]) : 'deal ' + AX.gapStr(-r[C.gap]) + ' before contact'}</span></td>${F.map(f => `<td>${cell(i, f)}</td>`).join('')}
        <td><span class="lvl"><i style="background:${AX.levelColor(T, lv)}"></i>${AX.LEVELS.find(l => l.k === lv).short}</span></td>
        <td>${st.cmp === st.sel ? '' : ch === 'same' ? '<span class="muted">–</span>' : `<span class="pill ${ch === 'loss' ? 'loss' : 'gain'}">${ch === 'gain' ? 'gained' : ch === 'loss' ? 'lost' : 'mixed'}</span>`}</td></tr>`;
    }).join('');
    AX.$('#recCount').textContent = `${AX.n(list.length)} deals${R.ids ? ' · ' + R.idsLabel : ''}`;
    AX.$('#recBody').innerHTML = body || `<tr><td colspan="10" class="muted">No deals match these filters.</td></tr>`;
    AX.$('#recPager').innerHTML = `<button class="btn" data-p="-1" ${R.page ? '' : 'disabled'}>‹ Prev</button><span>Page ${R.page + 1} of ${pages}</span><button class="btn" data-p="1" ${R.page < pages - 1 ? '' : 'disabled'}>Next ›</button>`;
    AX.$('#recClear').hidden = !R.ids;
    charts.recList = list;
  }
  function csv() {
    const list = charts.recList || [], s = st.sel;
    const head = ['deal', AX.isPrivate ? 'pipedrive_deal_id' : null, 'created_month', 'won', 'ghl_contact', 'contact_to_deal_days', 'path_level_' + SC[s].key]
      .concat(...F.map(f => [f + '_state_' + SC[s].key, f + '_candidate', f + '_tier', f + '_decision', f + '_reason'])).filter(Boolean);
    const lines = [head.join(',')];
    list.forEach(i => {
      const r = rows[i];
      const v = [r[C.alias], AX.isPrivate ? D.priv.deal_id[i] : null, D.months[r[C.month]], r[C.won], r[C.ghl], r[C.gap] == null ? '' : r[C.gap], M.level(i, s)];
      F.forEach(f => { const val = M.val(i, f); v.push(M.state(i, f, s), val >= 0 ? AX.refLabel(f, val).alias + ' ' + AX.refLabel(f, val).name + (AX.refLabel(f, val).id ? ' [' + AX.refLabel(f, val).id + ']' : '') : '', M.tier(i, f), M.decision(i, f), M.reason(i, f)); });
      lines.push(v.filter((x, k) => !(k === 1 && !AX.isPrivate)).map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(','));
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `ads-explorer-${SC[s].key}-deals.csv`; a.click();
  }

  /* ------------------------------------------------------------ render + update */
  function update() {
    paintSide();
    AX.$('#kpiBox').innerHTML = kpis();
    charts.ladder.render(); charts.frontier.render();
    charts.sankeyA.render();
    AX.$('#sankeyB').parentElement.hidden = st.view !== 'side';
    AX.$('#sankeyA').parentElement.style.gridColumn = st.view === 'side' ? '' : '1 / -1';
    if (st.view === 'side') { if (!charts.sankeyB) charts.sankeyB = AX.chart('sankeyB', T => pathSankey(T, st.cmp)); else charts.sankeyB.render(); }
    requestAnimationFrame(() => setTimeout(() => { charts.sankeyA.inst.resize(); if (charts.sankeyB) charts.sankeyB.inst.resize(); }, 20));
    AX.$('#chgTitle').textContent = `What changes between ${SC[st.cmp].key} and ${SC[st.sel].key}`;
    charts.trans.render(); charts.diff.render();
    AX.$('#assume').innerHTML = assumptions();
    waffle();
    charts.camp.render(); charts.out.render(); charts.months.render();
    const A = M.summary(st.sel), B = M.summary(st.cmp);
    AX.$('#outNote').innerHTML = `Booked value of won deals traced to a campaign: <b>${AX.money(A.wonValueTraced)}</b> of ${AX.money(A.wonValue)} in ${SC[st.sel].key}${st.cmp !== st.sel ? ` (${AX.money(B.wonValueTraced)} in ${SC[st.cmp].key})` : ''}. Deal value from the Pipedrive extract; not cash.`;
    AX.$('#campNote').textContent = `Not shown: deals with no campaign link (${AX.n(N - A.traced)} in ${SC[st.sel].key}${st.cmp !== st.sel ? `, ${AX.n(N - B.traced)} in ${SC[st.cmp].key}` : ''})${st.sel === 5 ? ` and ${AX.n(A.campSugg)} campaign suggestions` : ''}.`;
    records();
  }

  AX.renderSimulator = function () {
    const el = AX.root('simulator');
    el.innerHTML = `<div class="sec-head" style="max-width:980px"><p class="kicker">04 · Scenario simulator</p><h2>Switch the reconstruction rules and watch the connections change</h2>
      <p class="lede">The six scenarios are the notebook's own: what Pipedrive holds today, the two approval groups of the 6.2 proposal, the 6.1 tiers before the guardrails, every consistent candidate, and the review queues. They are nested, so each step adds exactly one kind of weaker evidence. Pick one on the left and a scenario to compare it with.</p></div>
      <div class="lab">
        <aside class="lab-side" aria-label="Scenario controls">${sideHtml()}</aside>
        <div class="lab-main">
          <div id="kpiBox"></div>
          <div class="card"><div class="card-head"><div><p class="panel-num">Coverage vs reliability</p><h3>Every step adds coverage, and every step is weaker evidence</h3><p class="sub">Each bar is one scenario for the focus field; each segment is the evidence that scenario admits. Right: the same trade-off as a curve.</p></div></div>
            <div class="grid g-73" style="gap:.6rem"><div class="chart h280" id="ladder"></div><div class="chart h280" id="frontier"></div></div></div>
          <div class="card"><div class="card-head"><div><p class="panel-num">Connection paths</p><h3>How far each deal's trail reaches</h3><p class="sub">From all deals to campaign (by approval group or tier), ad set and ad. Deals without a campaign split into click / URL evidence only and not traced.</p></div></div>
            <div class="grid g2"><div><div class="chart h420" id="sankeyA"></div></div><div hidden><div class="chart h420" id="sankeyB"></div></div></div></div>
          <div class="card"><div class="card-head"><div><p class="panel-num">Newly established or lost</p><h3 id="chgTitle"></h3><p class="sub">Left: deals moving between path levels (click a cell to list them). Right: field connections gained and lost, then the rules responsible.</p></div></div>
            <div class="grid g2"><div class="chart h280" id="trans"></div><div><div class="chart h220" id="diff"></div></div></div>
            <h4 style="margin:1rem 0 .5rem">Assumptions responsible for the difference</h4><div class="assume" id="assume"></div></div>
          <div class="card"><div class="card-head"><div><p class="panel-num">Every deal, one square</p><h3>${AX.n(N)} deals for the focus field</h3><p class="sub">Colour = the field's state in the selected scenario. Hover for the deal, click to open its full path.</p></div><div class="card-tools"><div id="wfOrder"></div></div></div>
            <div class="waffle-wrap"><canvas id="waffle" role="img" aria-label="Waffle of deals by field state"></canvas></div><div class="legend" id="wfLegend" style="margin-top:.7rem"></div></div>
          <div class="grid g-73">
            <div class="card"><p class="panel-num">Campaign-level visibility</p><h3>Deals per campaign</h3><p class="sub">What a campaign report would show under each scenario. Labels: deals · won deals.</p><div class="chart h480" id="campChart"></div><p class="small muted" id="campNote" style="margin:.4rem 0 0"></p></div>
            <div class="card"><p class="panel-num">Downstream outcomes</p><h3>Are won deals more traceable?</h3><p class="sub">Share of all, qualified and won deals by path level.</p><div class="chart h360" id="outChart"></div><p class="small" id="outNote" style="margin-top:.6rem"></p></div>
          </div>
          <div class="card"><p class="panel-num">Over time</p><h3>Traced deals by month created</h3><p class="sub">Bars: the selected scenario. Line: deals traced to a campaign in the comparison scenario.</p><div class="chart h280" id="monthChart"></div></div>
          <div class="card" id="records"><div class="card-head"><div><p class="panel-num">Records</p><h3>The underlying deals</h3><p class="sub">${AX.isPrivate ? 'Private build: Pipedrive deal numbers and Meta IDs included.' : 'Public build: stable aliases instead of deal and Meta IDs; no e-mails, click IDs or URLs.'} Click a row for its full path.</p></div><div class="card-tools"><button class="btn" id="recCsv" type="button">Download CSV</button></div></div>
            <div class="rec-tools">
              <select class="select" id="recLevel" aria-label="Path level"><option value="all">All path levels</option>${AX.LEVELS.map(l => `<option value="${l.k}">${l.label}</option>`).join('')}</select>
              <select class="select" id="recChange" aria-label="Change vs comparison"><option value="all">Any change</option><option value="gain">Gained a connection</option><option value="loss">Lost a connection</option><option value="same">Unchanged</option></select>
              <label class="small"><input type="checkbox" id="recWon"> Won only</label>
              <input class="search" id="recQ" placeholder="Search alias or campaign" aria-label="Search records">
              <button class="btn" id="recClear" type="button" hidden>Clear cell filter</button>
              <span class="count" id="recCount"></span></div>
            <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Deal</th><th>Created · contact gap</th>${F.map(f => `<th>${AX.FL[f]}</th>`).join('')}<th>Path</th><th>Change</th></tr></thead><tbody id="recBody"></tbody></table></div>
            <div class="pager" id="recPager"></div></div>
        </div></div>`;

    charts.ladder = AX.chart('ladder', T => ladder(T));
    charts.frontier = AX.chart('frontier', T => frontier(T));
    charts.sankeyA = AX.chart('sankeyA', T => pathSankey(T, st.sel));
    charts.trans = AX.chart('trans', T => transHeat(T));
    charts.diff = AX.chart('diff', T => fieldDiff(T));
    charts.camp = AX.chart('campChart', T => campaigns(T));
    charts.out = AX.chart('outChart', T => outcomes(T));
    charts.months = AX.chart('monthChart', T => months(T));

    AX.$('#scenList').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; st.sel = +b.dataset.s; AX.state.sel = st.sel; update(); });
    AX.$('#cmpSel').addEventListener('change', e => { st.cmp = +e.target.value; update(); });
    AX.$('#swapBtn').addEventListener('click', () => { [st.sel, st.cmp] = [st.cmp, st.sel]; update(); });
    AX.$('#fieldChips').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; st.field = b.dataset.f; AX.$$('#fieldChips button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); update(); });
    AX.seg(AX.$('#viewSeg'), [['single', 'Single'], ['side', 'Side by side']], st.view, v => { st.view = v; update(); });
    AX.seg(AX.$('#wfOrder'), [['status', 'By state'], ['date', 'By date created']], st.order, v => { st.order = v; waffle(); });
    AX.$('#kpiBox').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (!b) return; st.rec.level = b.dataset.level; st.rec.ids = null; st.rec.page = 0; AX.$('#recLevel').value = st.rec.level; records(); AX.$('#records').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    charts.trans.inst.on('click', p => {
      const [y, x, v] = p.value; if (!v) return;
      st.rec.ids = charts.trIds[x][y]; st.rec.idsLabel = `${AX.LEVELS[x].short} in ${SC[st.cmp].key} → ${AX.LEVELS[y].short} in ${SC[st.sel].key}`;
      st.rec.level = 'all'; st.rec.change = 'all'; st.rec.page = 0; AX.$('#recLevel').value = 'all'; AX.$('#recChange').value = 'all';
      records(); AX.$('#records').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const cv = AX.$('#waffle');
    cv.addEventListener('mousemove', e => {
      const i = wfHit(e); if (i < 0) { AX.hideTip(); return; }
      const r = rows[i], f = st.field;
      const v = M.val(i, f), ref = v >= 0 ? AX.refLabel(f, v) : null;
      AX.showTip(`<b>${r[C.alias]}</b> · ${AX.dayStr(r[C.day])}${r[C.won] ? ' · won' : ''}<br>${AX.FL[f]}: ${ref ? AX.esc(ref.alias + ' ' + ref.name) : AX.esc(M.status(i, f))}<br>${M.tier(i, f)} tier · ${AX.esc(M.decision(i, f))}<br><span style="opacity:.75">Path in ${SC[st.sel].key}: ${AX.LEVELS.find(l => l.k === M.level(i, st.sel)).label}</span>`, e.clientX, e.clientY);
    });
    cv.addEventListener('mouseleave', AX.hideTip);
    cv.addEventListener('click', e => { const i = wfHit(e); if (i >= 0) { AX.hideTip(); AX.inspect(i); } });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(waffle, 150); });
    AX.on('theme', () => { waffle(); records(); AX.$('#kpiBox').innerHTML = kpis(); });
    AX.$('#recLevel').addEventListener('change', e => { st.rec.level = e.target.value; st.rec.page = 0; records(); });
    AX.$('#recChange').addEventListener('change', e => { st.rec.change = e.target.value; st.rec.page = 0; records(); });
    AX.$('#recWon').addEventListener('change', e => { st.rec.won = e.target.checked; st.rec.page = 0; records(); });
    AX.$('#recQ').addEventListener('input', e => { st.rec.q = e.target.value; st.rec.page = 0; records(); });
    AX.$('#recClear').addEventListener('click', () => { st.rec.ids = null; st.rec.page = 0; records(); });
    AX.$('#recPager').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; st.rec.page += +b.dataset.p; records(); });
    AX.$('#recBody').addEventListener('click', e => { const tr = e.target.closest('[data-i]'); if (tr) AX.inspect(+tr.dataset.i); });
    AX.$('#recBody').addEventListener('keydown', e => { if (e.key === 'Enter') { const tr = e.target.closest('[data-i]'); if (tr) AX.inspect(+tr.dataset.i); } });
    AX.$('#recCsv').addEventListener('click', csv);
    update();
  };
})();
