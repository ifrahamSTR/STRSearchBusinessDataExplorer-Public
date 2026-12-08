/* Ads Data Explorer core: data access, formatting, theme tokens, chart registry, DOM helpers.
   Plain script; exposes window.AX. */
(function () {
  'use strict';
  const D = window.ADS_DATA;
  const AX = window.AX = { D };

  /* ------------------------------------------------------------ columns */
  const C = {};
  D.cols.forEach((c, i) => { C[c] = i; });
  AX.C = C;
  AX.FIELDS = D.fields; // campaign, adset, ad, click, referral
  AX.FL = { campaign: 'Campaign', adset: 'Ad set', ad: 'Ad', click: 'Click ID', referral: 'Referral URL' };
  AX.N = D.deals.length;

  /* ------------------------------------------------------------ format */
  const nf = new Intl.NumberFormat('en-US');
  AX.n = v => (v == null || isNaN(v)) ? '–' : nf.format(Math.round(v));
  AX.pct = (a, b, d = 1) => b ? (100 * a / b).toFixed(d) + '%' : '–';
  AX.p = (v, d = 1) => (v == null || isNaN(v)) ? '–' : v.toFixed(d) + '%';
  AX.signed = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + nf.format(Math.abs(Math.round(v)));
  AX.money = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? '$' + Math.round(v / 1e3) + 'K' : '$' + nf.format(v);
  AX.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  AX.month = m => { const [y, mm] = m.split('-'); return MON[+mm - 1] + ' ' + y.slice(2); };
  AX.dayStr = d => { if (d == null) return '–'; const t = new Date(Date.UTC(2025, 0, 1) + d * 864e5); return t.getUTCDate() + ' ' + MON[t.getUTCMonth()] + ' ' + t.getUTCFullYear(); };
  AX.gapStr = g => g == null ? 'no contact match' : (Math.abs(g) < 1 ? (g * 24).toFixed(1) + ' h' : g.toFixed(1) + ' days');

  /* ------------------------------------------------------------ DOM */
  AX.$ = (s, r = document) => r.querySelector(s);
  AX.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  AX.html = (el, s) => { el.innerHTML = s; return el; };
  AX.root = id => document.getElementById(id + '-root');

  /* ------------------------------------------------------------ bus */
  const subs = {};
  AX.on = (ev, fn) => { (subs[ev] = subs[ev] || []).push(fn); };
  AX.emit = (ev, x) => (subs[ev] || []).forEach(fn => fn(x));

  /* ------------------------------------------------------------ theme */
  const THEME_KEY = 'sx-theme';
  AX.theme = {
    mode() {
      const f = document.documentElement.getAttribute('data-theme');
      if (f) return f;
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    },
    toggle() {
      const m = AX.theme.mode() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', m);
      try { localStorage.setItem(THEME_KEY, m); } catch (e) { /* ignore */ }
      AX.emit('theme', m);
    },
    tokens() {
      const cs = getComputedStyle(document.documentElement);
      const g = n => cs.getPropertyValue(n).trim();
      return {
        mode: AX.theme.mode(), surface: g('--surface'), surface2: g('--surface-2'), sunken: g('--surface-sunken'), bg: g('--bg'),
        ink: g('--ink'), inkStrong: g('--ink-strong'), ink2: g('--ink-2'), muted: g('--ink-muted'), border: g('--border'), borderStrong: g('--border-strong'),
        grid: g('--chart-grid'), axis: g('--chart-axis'), label: g('--chart-label'), deemph: g('--chart-deemph'), deemph2: g('--chart-deemph-2'),
        accent: g('--accent'), kicker: g('--kicker'), link: g('--link'),
        series: [1, 2, 3, 4, 5].map(i => g('--series-' + i)), seq: [0, 1, 2, 3, 4, 5, 6, 7].map(i => g('--seq-' + i)),
        b: { obs: g('--b-obs'), contact: g('--b-contact'), name: g('--b-name'), amb: g('--b-amb'), sugg: g('--b-sugg'), miss: g('--b-miss'), pd: g('--e0') },
        e: [0, 1, 2, 3, 4, 5].map(i => g('--e' + i)).concat([g('--surface-sunken')]),
        good: g('--status-good-ink'), bad: g('--status-critical-ink'), track: g('--surface-sunken'),
      };
    },
  };

  /* ------------------------------------------------------------ charts */
  const charts = [];
  AX.chart = function (el, build) {
    if (typeof el === 'string') el = document.getElementById(el);
    if (!el) return null;
    const inst = echarts.init(el, null, { renderer: 'svg' });
    const rec = { el, inst, build };
    rec.render = (opts) => { const T = AX.theme.tokens(); inst.setOption(build(T, opts || {}), true); };
    rec.update = (opts) => { const T = AX.theme.tokens(); inst.setOption(build(T, opts || {}), { notMerge: false, lazyUpdate: false }); };
    rec.render();
    charts.push(rec);
    return rec;
  };
  AX.on('theme', () => charts.forEach(c => c.render()));
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => charts.forEach(c => c.inst.resize()), 120); });

  AX.base = (T, extra) => Object.assign({
    animationDuration: 600, animationDurationUpdate: 650, animationEasingUpdate: 'cubicInOut',
    textStyle: { fontFamily: 'Inter, system-ui, sans-serif', color: T.ink2 },
    tooltip: AX.tip(T),
  }, extra || {});
  AX.tip = (T, extra) => Object.assign({
    trigger: 'item', confine: true, backgroundColor: T.surface, borderColor: T.borderStrong, borderWidth: 1,
    padding: [7, 10], textStyle: { color: T.ink, fontSize: 12, fontFamily: 'Inter, system-ui, sans-serif' },
    extraCssText: 'box-shadow: 0 10px 30px rgba(0,0,0,.14); border-radius: 8px; max-width: 340px; white-space: normal;',
  }, extra || {});
  AX.axisCat = (T, data, extra) => Object.assign({
    type: 'category', data, axisLine: { lineStyle: { color: T.axis } }, axisTick: { show: false },
    axisLabel: { color: T.label, fontSize: 11 },
  }, extra || {});
  AX.axisVal = (T, extra) => Object.assign({
    type: 'value', splitLine: { lineStyle: { color: T.grid } }, axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: T.label, fontSize: 11, formatter: v => v >= 1e4 ? (v / 1e3) + 'K' : nf.format(v) },
  }, extra || {});
  AX.hatch = (color, bg) => ({
    image: (() => {
      const c = document.createElement('canvas'); c.width = 8; c.height = 8;
      const x = c.getContext('2d'); x.fillStyle = bg || 'transparent'; x.fillRect(0, 0, 8, 8);
      x.strokeStyle = color; x.lineWidth = 2; x.beginPath(); x.moveTo(-2, 10); x.lineTo(10, -2); x.moveTo(-2, 2); x.lineTo(2, -2); x.moveTo(6, 10); x.lineTo(10, 6); x.stroke();
      return c;
    })(), repeat: 'repeat', imageWidth: 8, imageHeight: 8,
  });

  /* ------------------------------------------------------------ evidence basis */
  AX.BASIS = {
    pd: { label: 'Already in Pipedrive', short: 'In Pipedrive', note: 'Stored on the deal before this work. Never overwritten.' },
    obs: { label: 'Observed', short: 'Observed', note: 'A stable Meta ID or click ID read from the deal\'s own fields or referral URL.' },
    contact: { label: 'Inferred via contact', short: 'Via contact', note: 'An ID read on the GHL contact, linked to the deal only through a unique e-mail match.' },
    name: { label: 'Inferred by name', short: 'By name', note: 'A campaign, ad set or ad name matched to a Meta object. Names can be reused or renamed.' },
    amb: { label: 'Ambiguous', short: 'Ambiguous', note: 'Sources disagree, or a name fits several objects. Held for review, never assigned.' },
    miss: { label: 'Missing', short: 'Missing', note: 'No usable evidence at all for this field.' },
    sugg: { label: 'Suggested (review only)', short: 'Suggested', note: 'A fuzzy or bottom-up suggestion. Not an accepted ID.' },
  };
  AX.basisChip = k => `<span class="basis"><i class="dot ${k}"></i>${AX.BASIS[k].short}</span>`;

  /* entry levels: the strictest scenario in which a deal x field value is connected */
  AX.ENTRY = [
    { k: 0, label: 'Already in Pipedrive', short: 'In Pipedrive' },
    { k: 1, label: 'High approval group', short: 'High' },
    { k: 2, label: 'Medium approval group', short: 'Medium' },
    { k: 3, label: 'High / Medium tier held by the 6.2 guardrails', short: 'Held by guardrails' },
    { k: 4, label: 'Review tier (weak or uncorroborated)', short: 'Review tier' },
    { k: 5, label: 'Review-only suggestion (fuzzy / bottom-up)', short: 'Suggestion' },
    { k: 6, label: 'No candidate', short: 'None' },
  ];

  /* path levels */
  AX.LEVELS = [
    { k: 'full', label: 'Full chain to the ad', short: 'Full chain' },
    { k: 'cas', label: 'Campaign + ad set', short: 'Camp. + ad set' },
    { k: 'camp', label: 'Campaign only', short: 'Campaign only' },
    { k: 'clk', label: 'Click ID / URL only', short: 'Click / URL only' },
    { k: 'none', label: 'Not traced', short: 'Not traced' },
  ];
  AX.levelColor = (T, k) => ({ full: T.seq[6], cas: T.seq[4], camp: T.seq[2], clk: T.b.contact, none: T.deemph2 })[k];

  /* ------------------------------------------------------------ refs */
  AX.camp = i => i >= 0 ? D.refs.camp[i] : null;
  AX.adset = i => i >= 0 ? D.refs.adset[i] : null;
  AX.ad = i => i >= 0 ? D.refs.ad[i] : null;
  AX.campName = i => { const c = AX.camp(i); return c ? c[1] : '–'; };
  AX.refLabel = (kind, i) => {
    const r = kind === 'campaign' ? AX.camp(i) : kind === 'adset' ? AX.adset(i) : AX.ad(i);
    if (!r) return '–';
    const name = r[1] || '(no name in the lookup)';
    const id = kind === 'campaign' ? r[7] : kind === 'adset' ? r[6] : r[5];
    return { alias: r[0], name, id };
  };
  AX.isPrivate = D.meta.privacy === 'private';

  /* ------------------------------------------------------------ small widgets */
  AX.seg = (el, items, value, onChange) => {
    el.classList.add('seg');
    el.innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === value}">${l}</button>`).join('');
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      AX.$$('button', el).forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      onChange(b.dataset.v);
    });
  };

  /* floating tip for custom (non-ECharts) visuals */
  let tipEl;
  AX.showTip = (html, x, y) => {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.append(tipEl); }
    tipEl.innerHTML = html; tipEl.hidden = false;
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    tipEl.style.left = Math.min(window.innerWidth - w - 10, x + 14) + 'px';
    tipEl.style.top = Math.max(8, Math.min(window.innerHeight - h - 10, y + 14)) + 'px';
  };
  AX.hideTip = () => { if (tipEl) tipEl.hidden = true; };

  /* ------------------------------------------------------------ nav */
  AX.initNav = () => {
    const links = AX.$$('.site-nav a');
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) { links.forEach(a => a.classList.remove('is-active')); const a = map.get(e.target.id); if (a) a.classList.add('is-active'); } });
    }, { rootMargin: '-45% 0px -50% 0px' });
    AX.$$('main > section').forEach(s => io.observe(s));
    AX.$('#themeBtn').addEventListener('click', AX.theme.toggle);
  };
})();
