/* Boot: render every section in order; one failing section must not blank the others. */
(function () {
  'use strict';
  const AX = window.AX, D = AX.D;
  const s = D.meta.snapshot;
  const asof = document.getElementById('asof');
  if (asof) asof.textContent = 'Snapshot ' + s.crm_extracts.slice(8, 10).replace(/^0/, '') + ' Dec 2026';
  const order = [['results', 'renderResults'], ['recovery', 'renderRecovery'], ['gaps', 'renderGaps'], ['audit', 'renderAudit'], ['technical', 'renderTechnical'],
    ['tutorial', 'renderTutorial'], ['overview', 'renderOverview'], ['systems', 'renderSystems'], ['journey', 'renderJourney'], ['connections', 'renderConnections'],
    ['simulator', 'renderSimulator'], ['findings', 'renderFindings'], ['roadmap', 'renderRoadmap'], ['method', 'renderMethod'], ['footer', 'renderFooter']];
  AX.errors = [];
  order.forEach(([id, fn]) => {
    try { AX[fn](); } catch (e) {
      AX.errors.push(id + ': ' + e.message); console.error('Ads Explorer: ' + id, e);
      const r = AX.root(id); if (r) r.innerHTML = `<div class="card"><p class="muted">This section could not be drawn (${AX.esc(e.message)}).</p></div>`;
    }
  });
  try { AX.initNav(); } catch (e) { console.error(e); }
  AX.ready = true;
})();
