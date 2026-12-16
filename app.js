'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

let state = { mode: 'demo', username: null, result: null, decisions: {}, audit: [] };
try { state.audit = JSON.parse(localStorage.getItem('loadguard_audit') || '[]'); } catch { state.audit = []; }

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3400); }

/* ---------- data loading: real Hevy via /api proxy, else labelled demo ---------- */
async function loadData() {
  try {
    const r = await fetch('/api/workouts');
    if (r.ok) {
      const data = await r.json();
      state.mode = LoadGuard.classifyConnection(data);
      if (state.mode === 'live') { state.username = data.username; return data.workouts; }
      if (state.mode === 'connected-empty') {
        // Connected, but no workout history yet: keep the real identity on
        // screen and run the gate on clearly labelled sample proposals.
        state.username = data.username;
        return LoadGuardDemo.demoWorkouts();
      }
    }
  } catch { /* static hosting: demo mode */ }
  state.mode = 'demo';
  return LoadGuardDemo.demoWorkouts();
}

async function connectHevy() {
  try {
    const r = await fetch('/api/config');
    if (r.ok) {
      const cfg = await r.json();
      if (cfg.clientId) {
        const st = Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem('oauth_state', st);
        location.href = 'https://hevy.com/oauth/authorize?client_id=' + encodeURIComponent(cfg.clientId)
          + '&redirect_uri=' + encodeURIComponent(location.origin + '/api/oauth/callback')
          + '&state=' + st;
        return;
      }
    }
  } catch { /* fall through */ }
  toast('Hevy OAuth app is being registered — the demo athlete runs the identical engine meanwhile.');
}

/* ---------- rendering ---------- */
function render() {
  const { summary, proposals, exercises } = state.result;
  $('#navCount').textContent = proposals.filter(p => !state.decisions[p.id]).length;
  $('#kpis').innerHTML = `
    <div class="kpi"><b>${summary.sessions7d}</b><span>sessions · last 7 days</span></div>
    <div class="kpi"><b>${summary.weeklyTonnage.toLocaleString()} kg</b><span>weekly tonnage</span></div>
    <div class="kpi"><b><span class="v-allow">${summary.counts.ALLOW}</span> / <span class="v-review">${summary.counts.REVIEW}</span> / <span class="v-block">${summary.counts.BLOCK}</span></b><span>ALLOW / REVIEW / BLOCK</span></div>
    <div class="kpi"><b>${exercises.length}</b><span>lifts under the gate</span></div>`;
  const pct = summary.budgetKg ? Math.min(100, summary.budgetUsedKg / summary.budgetKg * 100) : 0;
  $('#budgetCard').innerHTML = `
    <div><h3>Weekly load budget</h3><p>Approved increases share one cumulative budget — ${LoadGuard.POLICY.weeklyBudgetPct}% of last week's tonnage. Ten small jumps cannot smuggle one spike.</p></div>
    <div class="meter"><div class="track"><div class="fill" style="width:${pct}%"></div></div>
    <div class="lbl"><span>${summary.budgetUsedKg.toLocaleString()} kg committed by pending proposals</span><span>budget ${summary.budgetKg.toLocaleString()} kg</span></div></div>`;
  $('#queue').innerHTML = proposals.map(propCard).join('');
  proposals.forEach(wireCard);
  $('#lifts').innerHTML = exercises.map(liftCard).join('');
  renderAudit(); renderPolicy();
  const live = state.mode === 'live';
  const empty = state.mode === 'connected-empty';
  const connected = live || empty;
  $('#connTitle').textContent = connected ? '@' + state.username : 'Demo athlete';
  $('#connSub').textContent = live ? 'Connected to Hevy. Proposals use your real history.'
    : empty ? 'Connected to Hevy. No workout history yet — proposals below are labelled samples.'
    : 'Sample data, labelled. Connect Hevy for your own.';
  document.querySelector('.dot').className = 'dot ' + (connected ? 'live' : 'demo');
  $('#connectBtn').hidden = connected; $('#demoBtn').hidden = !connected;
  $('#demoBtn').textContent = 'Disconnect Hevy';
  const banner = $('#sampleBanner');
  banner.hidden = !empty;
  if (empty) banner.innerHTML = `<strong>Connected as @${esc(state.username)} — no workout history yet.</strong>
    <span>Your Hevy account has no logged workouts, so the proposals below are <b>sample proposals</b> from the labelled demo athlete, running the identical gate. Approving one writes nothing to your account. Log a workout in Hevy and reload, and LoadGuard switches to your real history.</span>`;
  $('#footNote').textContent = live ? 'Connected account data stays between you and Hevy.'
    : empty ? 'Connected account, sample proposals: synthetic data, labelled as such.'
    : 'Demo athlete data is synthetic and labelled as such.';
}

function propCard(p) {
  const decided = state.decisions[p.id];
  return `<article class="prop ${p.gate.verdict}${decided ? ' done' : ''}" id="card-${p.id}">
    <div class="prop-top"><div><p class="kind">${p.kind} · next session</p><h3>${esc(p.exercise)}</h3></div>
    <span class="verdict ${p.gate.verdict}" data-verdict>${p.gate.verdict}</span></div>
    <div class="loads"><span class="from">${p.fromKg}</span><span class="arrow">→</span>
      <span class="to" data-to>${p.toKg}</span><span class="unit">kg × ${p.targetReps}</span>
      <span class="delta" data-delta>${p.deltaPct >= 0 ? '+' : ''}${p.deltaPct}%</span></div>
    <p class="rationale">${esc(p.rationale)}</p>
    <ul class="reasons" data-reasons>${p.gate.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    <div class="evidence">${p.evidence.map(e => `<span class="ev"><b>${fmtDate(e.date)}</b> ${esc(e.detail)}</span>`).join('')}</div>
    <div class="stress"><label>Stress-test the gate <output data-out>${p.toKg} kg</output></label>
      <input type="range" min="${Math.round(p.fromKg * 0.7 * 2) / 2}" max="${Math.round(p.fromKg * 1.35 * 2) / 2}" step="0.5" value="${p.toKg}" data-slider ${decided ? 'disabled' : ''}>
      <p class="gate-line" data-gateline>Drag to propose a different load — the gate re-judges instantly.</p></div>
    ${decided
      ? `<p class="decided">${decided === 'approved' ? '✓ Approved by you — sealed in audit receipts' : '✕ Rejected by you — nothing was written'}</p>`
      : `<div class="actions"><button class="btn approve" data-approve ${p.gate.verdict === 'BLOCK' ? 'disabled' : ''}>Approve change</button>
         <button class="btn reject" data-reject>Reject</button></div>`}
  </article>`;
}

function wireCard(p) {
  const card = document.getElementById('card-' + p.id);
  if (!card) return;
  const slider = card.querySelector('[data-slider]');
  let current = { ...p };
  slider.addEventListener('input', () => {
    const toKg = Number(slider.value);
    const deltaPct = Math.round(((toKg - p.fromKg) / p.fromKg) * 1000) / 10;
    current = { ...p, toKg, deltaPct, kind: toKg > p.fromKg ? 'increase' : toKg < p.fromKg ? 'deload' : 'variation',
      addedTonnage: Math.round((toKg - p.fromKg) * p.targetReps * 3) };
    const g = LoadGuard.gate(current, { weeklyTonnage: state.result.summary.weeklyTonnage,
      budgetUsedKg: state.result.summary.budgetUsedKg - Math.max(0, p.addedTonnage) });
    current.gate = g;
    card.className = 'prop ' + g.verdict;
    const badge = card.querySelector('[data-verdict]');
    badge.className = 'verdict ' + g.verdict; badge.textContent = g.verdict;
    card.querySelector('[data-to]').textContent = toKg;
    card.querySelector('[data-out]').textContent = toKg + ' kg';
    card.querySelector('[data-delta]').textContent = (deltaPct >= 0 ? '+' : '') + deltaPct + '%';
    card.querySelector('[data-reasons]').innerHTML = g.reasons.map(r => `<li>${esc(r)}</li>`).join('');
    card.querySelector('[data-gateline]').textContent =
      g.verdict === 'BLOCK' ? 'Blocked. This change cannot be applied, even by you, until the evidence changes.'
      : g.verdict === 'REVIEW' ? 'Review: you may approve, but read the reasons first.'
      : 'Within policy — still needs your explicit approval.';
    const btn = card.querySelector('[data-approve]');
    if (btn) btn.disabled = g.verdict === 'BLOCK';
  });
  const approve = card.querySelector('[data-approve]');
  if (approve) approve.addEventListener('click', () => decide(current, 'approved'));
  const reject = card.querySelector('[data-reject]');
  if (reject) reject.addEventListener('click', () => decide(current, 'rejected'));
}

async function decide(p, decision) {
  state.decisions[p.id] = decision;
  const prev = state.audit.length ? state.audit[state.audit.length - 1].hash : 'GENESIS';
  const entry = { seq: state.audit.length + 1, at: new Date().toISOString(), decision,
    exercise: p.exercise, kind: p.kind, fromKg: p.fromKg, toKg: p.toKg,
    verdict: p.gate.verdict, evidence: p.evidence.map(e => e.workoutId).join(',') };
  entry.hash = await LoadGuard.receipt(prev, entry);
  state.audit.push(entry);
  localStorage.setItem('loadguard_audit', JSON.stringify(state.audit));
  if (decision === 'approved' && state.mode === 'live') {
    try {
      const r = await fetch('/api/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exerciseId: p.exerciseId, exercise: p.exercise, toKg: p.toKg, targetReps: p.targetReps }) });
      const out = await r.json();
      toast(r.ok ? `Written to your Hevy routine “${out.routine}”. Receipt #${entry.seq} sealed.`
                 : 'Approved and sealed, but Hevy write failed: ' + (out.error || r.status));
    } catch { toast('Approved and sealed locally; Hevy write unreachable.'); }
  } else {
    toast(decision === 'approved'
      ? (state.mode === 'connected-empty'
          ? `Approved sample proposal. Receipt #${entry.seq} sealed — nothing was written to your Hevy account.`
          : `Approved. Receipt #${entry.seq} sealed — in live mode this writes to your Hevy routine.`)
      : 'Rejected. Nothing was written to any account.');
  }
  render();
}

function sparkline(values, w = 460, h = 92) {
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => [8 + i * (w - 16) / (values.length - 1), h - 12 - (v - min) / span * (h - 26)]);
  const line = pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
  const area = `8,${h - 4} ${line} ${w - 8},${h - 4}`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="e1RM trend">
    <polygon points="${area}" fill="rgba(200,243,29,.10)"/>
    <polyline points="${line}" fill="none" stroke="#c8f31d" stroke-width="2.5" stroke-linejoin="round"/>
    ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="#0a0c07" stroke="#c8f31d" stroke-width="2"/>`).join('')}
  </svg>`;
}

function liftCard(a) {
  const flags = [];
  if (a.grinding) flags.push('<span class="flag hot">Grinding · RPE ≥9.5 ×2</span>');
  if (a.plateau) flags.push('<span class="flag warn">Plateau · 6 sessions</span>');
  if (!a.grinding && !a.plateau) flags.push('<span class="flag good">Progressing</span>');
  if (a.avgRpe != null) flags.push(`<span class="flag">Avg RPE ${a.avgRpe}</span>`);
  flags.push(`<span class="flag">${a.daysSince}d since last</span>`);
  if (a.volumeTrendPct != null) flags.push(`<span class="flag">Volume ${a.volumeTrendPct >= 0 ? '+' : ''}${a.volumeTrendPct}%</span>`);
  return `<article class="card lift"><h3>${esc(a.title)}</h3>
    <p class="meta">${a.sessions.length} sessions · top set ${a.last.topKg} kg × ${a.last.topReps} · est. 1RM <b style="color:var(--ink)">${a.last.e1rm} kg</b></p>
    ${sparkline(a.sessions.map(s => s.e1rm))}
    <div class="flags">${flags.join('')}</div></article>`;
}

async function renderAudit() {
  const el = $('#auditCard');
  if (!state.audit.length) {
    el.innerHTML = '<p style="color:var(--mut)">No decisions yet. Approve or reject a proposal and its receipt lands here, hash-chained to the previous one.</p>';
    return;
  }
  const v = await LoadGuard.verifyChain(state.audit);
  el.innerHTML = `<p style="margin-bottom:14px">${v.ok
      ? '<span class="verdict ALLOW">CHAIN VERIFIED</span>'
      : '<span class="verdict BLOCK">CHAIN BROKEN AT #' + v.at + '</span>'}
    <span class="mono" style="color:var(--mut)"> head ${esc((v.head || '').slice(0, 16))}…</span></p>
    <table><tr><th>#</th><th>Decision</th><th>Change</th><th>Gate</th><th>Receipt hash</th></tr>
    ${[...state.audit].reverse().map(e => `<tr><td class="mono">${e.seq}</td>
      <td>${e.decision === 'approved' ? '✓ Approved' : '✕ Rejected'}<br><span class="mono" style="color:var(--mut)">${esc(e.at.slice(0, 16).replace('T', ' '))}</span></td>
      <td>${esc(e.exercise)}<br><span class="mono" style="color:var(--mut)">${e.fromKg} → ${e.toKg} kg · ${esc(e.kind)}</span></td>
      <td><span class="verdict ${e.verdict}">${e.verdict}</span></td>
      <td class="mono hash">${esc(e.hash.slice(0, 24))}…</td></tr>`).join('')}</table>`;
}

function renderPolicy() {
  const P = LoadGuard.POLICY;
  $('#policyTable').innerHTML = `<table>
    <tr><th>Rule</th><th>Threshold</th><th>Effect</th></tr>
    <tr><td>Single-step load ceiling</td><td class="mono">+${P.maxStepPct}%</td><td>Above → BLOCK</td></tr>
    <tr><td>Auto-approve line</td><td class="mono">+${P.reviewStepPct}%</td><td>Above → REVIEW</td></tr>
    <tr><td>Distinct evidence sessions</td><td class="mono">≥ ${P.minEvidence}</td><td>Fewer → REVIEW</td></tr>
    <tr><td>Grinding guard</td><td class="mono">RPE ≥9.5 ×2</td><td>Increase → BLOCK</td></tr>
    <tr><td>Cumulative weekly budget</td><td class="mono">${P.weeklyBudgetPct}% of tonnage</td><td>Cross → REVIEW · 150% → BLOCK</td></tr>
    <tr><td>Stale data</td><td class="mono">&gt; ${P.staleDays} days</td><td>→ REVIEW</td></tr></table>`;
}

/* ---------- boot ---------- */
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== 'view-' + b.dataset.view);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}));
$('#connectBtn').addEventListener('click', connectHevy);
$('#demoBtn').addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' }).catch(() => {});
  state.decisions = {}; state.result = LoadGuard.analyse(LoadGuardDemo.demoWorkouts()); state.mode = 'demo'; render();
});
(async () => {
  const workouts = await loadData();
  state.result = LoadGuard.analyse(workouts);
  render();
  const q = new URLSearchParams(location.search);
  if (q.get('connected') === '1') toast(state.mode === 'connected-empty'
    ? 'Hevy connected as @' + state.username + ' — no workout history yet, so proposals are labelled samples.'
    : 'Hevy connected — proposals now run on your real history.');
  else if (q.get('connected') === '0') toast('Hevy connection failed (' + (q.get('reason') || 'unknown') + '). Tap Connect Hevy to retry.');
})();
