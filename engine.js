/* LoadGuard engine — deterministic AI-coach proposal gate for Hevy training data.
   Pure functions, no I/O. Runs identically in browser and Node (tests).
   Core idea inherited from SpendProof: an agent may *propose*, but every change
   passes a pre-flight gate (ALLOW / REVIEW / BLOCK) backed by distinct evidence,
   a cumulative load budget, and a hash-chained audit receipt. The user approves
   each change; nothing is written to the account automatically. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LoadGuard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? kg * (1 + reps / 30) : 0); // Epley

  /* ---------- normalise Hevy API shapes ---------- */
  // Workout: {id,title,start_time,exercises:[{exercise_template_id,title,sets:[{type,weight_kg,reps,rpe}]}]}
  function workingSets(ex) {
    return (ex.sets || []).filter(s => s.type !== 'warmup' && (s.weight_kg || 0) > 0 && (s.reps || 0) > 0);
  }
  function exerciseSessions(workouts) {
    const byEx = new Map();
    for (const w of [...workouts].sort((a, b) => new Date(a.start_time) - new Date(b.start_time))) {
      for (const ex of w.exercises || []) {
        const sets = workingSets(ex);
        if (!sets.length) continue;
        const top = sets.reduce((m, s) => (e1rm(s.weight_kg, s.reps) > e1rm(m.weight_kg, m.reps) ? s : m), sets[0]);
        const rpes = sets.map(s => s.rpe).filter(v => typeof v === 'number');
        const key = ex.exercise_template_id || ex.title;
        if (!byEx.has(key)) byEx.set(key, { id: key, title: ex.title || key, sessions: [] });
        byEx.get(key).sessions.push({
          workoutId: w.id, date: w.start_time, title: w.title,
          topKg: top.weight_kg, topReps: top.reps, e1rm: round(e1rm(top.weight_kg, top.reps)),
          volume: round(sets.reduce((a, s) => a + s.weight_kg * s.reps, 0), 0),
          sets: sets.length, totalReps: sets.reduce((a, s) => a + s.reps, 0),
          rpe: typeof top.rpe === 'number' ? top.rpe : (rpes.length ? round(rpes.reduce((a, b) => a + b, 0) / rpes.length) : null),
        });
      }
    }
    return [...byEx.values()].filter(e => e.sessions.length >= 2);
  }

  function analyseExercise(ex, now) {
    const s = ex.sessions, last = s[s.length - 1], prev = s[s.length - 2];
    const recent = s.slice(-4);
    const rpeTrend = recent.filter(x => x.rpe != null);
    const avgRpe = rpeTrend.length ? round(rpeTrend.reduce((a, x) => a + x.rpe, 0) / rpeTrend.length) : null;
    const lastTwoRpe = s.slice(-2).map(x => x.rpe).filter(v => v != null);
    // plateau: best e1RM in last 3 sessions not above best of the 3 before
    let plateau = false;
    if (s.length >= 6) {
      const a = Math.max(...s.slice(-3).map(x => x.e1rm));
      const b = Math.max(...s.slice(-6, -3).map(x => x.e1rm));
      plateau = a <= b + 0.5;
    }
    const vol4 = recent.reduce((a, x) => a + x.volume, 0);
    const volPrev4 = s.slice(-8, -4).reduce((a, x) => a + x.volume, 0);
    return {
      ...ex, last, prev, avgRpe, plateau,
      daysSince: Math.max(0, Math.floor((now - new Date(last.date)) / DAY)),
      e1rmDelta: round(last.e1rm - prev.e1rm),
      volumeTrendPct: volPrev4 ? round(((vol4 - volPrev4) / volPrev4) * 100) : null,
      grinding: lastTwoRpe.length === 2 && lastTwoRpe.every(v => v >= 9.5),
      evidenceIds: [...new Set(recent.map(x => x.workoutId))],
    };
  }

  /* ---------- the coach: propose, never apply ---------- */
  function propose(a) {
    const { last } = a;
    const step = last.topKg >= 60 ? 2.5 : last.topKg >= 20 ? 1.25 : 0.5;
    let kind, toKg, rationale;
    if (a.grinding) {
      kind = 'deload'; toKg = Math.round(last.topKg * 0.9 * 2) / 2;
      rationale = `Top set RPE ≥9.5 in the last two sessions (${a.sessions.slice(-2).map(x => x.rpe).join(' → ')}). A 10% deload protects the next block instead of forcing a miss.`;
    } else if (a.plateau && a.avgRpe != null && a.avgRpe >= 8.5) {
      kind = 'deload'; toKg = Math.round(last.topKg * 0.92 * 2) / 2;
      rationale = `Estimated 1RM has not moved in 6 sessions (${a.sessions.slice(-6).map(x => x.e1rm).join(', ')} kg) while average RPE is ${a.avgRpe}. Back off 8%, rebuild with clean reps.`;
    } else if (a.avgRpe != null && a.avgRpe <= 7.5 && a.e1rmDelta >= 0) {
      kind = 'increase'; toKg = round((last.topKg + step * 2) * 2) / 2;
      rationale = `Average RPE ${a.avgRpe} over ${a.evidenceIds.length} sessions with e1RM still rising (${a.prev.e1rm} → ${last.e1rm} kg). There is headroom for a double step.`;
    } else if (a.plateau) {
      kind = 'variation'; toKg = last.topKg;
      rationale = `Estimated 1RM flat for 6 sessions at manageable RPE (${a.avgRpe ?? 'n/a'}). Hold load, add one back-off set at 85% to break the plateau with volume, not ego.`;
    } else {
      kind = 'increase'; toKg = round((last.topKg + step) * 2) / 2;
      rationale = `Last top set ${last.topKg} kg × ${last.topReps}${last.rpe ? ` @ RPE ${last.rpe}` : ''}, e1RM ${a.prev.e1rm} → ${last.e1rm} kg. Standard smallest-step progression.`;
    }
    const deltaPct = last.topKg ? round(((toKg - last.topKg) / last.topKg) * 100) : 0;
    const addedTonnage = kind === 'variation'
      ? Math.round(last.topKg * 0.85 * last.topReps)
      : Math.round((toKg - last.topKg) * last.topReps * Math.max(1, last.sets - 1));
    return {
      id: 'prop_' + a.id + '_' + kind, exerciseId: a.id, exercise: a.title, kind,
      fromKg: last.topKg, toKg, deltaPct, addedTonnage,
      targetReps: last.topReps, rationale,
      evidence: a.evidenceIds.map(id => {
        const s = a.sessions.find(x => x.workoutId === id);
        return { workoutId: id, date: s.date, detail: `${s.topKg} kg × ${s.topReps}${s.rpe ? ` @${s.rpe}` : ''} · e1RM ${s.e1rm}` };
      }),
      signals: { avgRpe: a.avgRpe, plateau: a.plateau, grinding: a.grinding, daysSince: a.daysSince, volumeTrendPct: a.volumeTrendPct, e1rm: last.e1rm },
    };
  }

  /* ---------- the gate: ALLOW / REVIEW / BLOCK ---------- */
  const POLICY = {
    maxStepPct: 10,          // single-change load jump ceiling
    reviewStepPct: 5,        // above this a human must look
    minEvidence: 3,          // distinct sessions backing a change
    weeklyBudgetPct: 12,     // cumulative added tonnage vs last-7-day tonnage
    staleDays: 14,
  };
  function gate(prop, ctx) {
    const reasons = [];
    let verdict = 'ALLOW';
    const bump = (v, why) => { reasons.push(why); if (v === 'BLOCK' || verdict === 'ALLOW') verdict = v; };
    const distinct = new Set(prop.evidence.map(e => e.workoutId)).size;
    if (prop.deltaPct > POLICY.maxStepPct)
      bump('BLOCK', `Load jump +${prop.deltaPct}% exceeds the ${POLICY.maxStepPct}% single-step ceiling.`);
    else if (prop.deltaPct > POLICY.reviewStepPct)
      bump('REVIEW', `Load jump +${prop.deltaPct}% is above the ${POLICY.reviewStepPct}% auto-approve line.`);
    if (prop.kind === 'increase' && prop.signals.grinding)
      bump('BLOCK', 'Increase requested while the last two sessions ground at RPE ≥9.5.');
    if (distinct < POLICY.minEvidence)
      bump('REVIEW', `Only ${distinct} distinct evidence session(s); policy wants ≥${POLICY.minEvidence}.`);
    if (prop.signals.avgRpe == null && prop.kind === 'increase')
      bump('REVIEW', 'No RPE recorded — the coach is progressing blind.');
    if (prop.signals.daysSince > POLICY.staleDays)
      bump('REVIEW', `Last session was ${prop.signals.daysSince} days ago; data is stale.`);
    if (prop.signals.volumeTrendPct != null && prop.signals.volumeTrendPct > 25 && prop.kind === 'increase')
      bump('REVIEW', `Exercise volume already up ${prop.signals.volumeTrendPct}% block-over-block.`);
    // cumulative budget: many small approved increases cannot smuggle a spike
    const projected = ctx.budgetUsedKg + Math.max(0, prop.addedTonnage);
    const budgetKg = ctx.weeklyTonnage * POLICY.weeklyBudgetPct / 100;
    if (prop.addedTonnage > 0 && projected > budgetKg * 1.5)
      bump('BLOCK', `Cumulative added tonnage ${Math.round(projected)} kg would exceed 150% of the weekly load budget (${Math.round(budgetKg)} kg). Split-progression cannot bypass the gate.`);
    else if (prop.addedTonnage > 0 && projected > budgetKg)
      bump('REVIEW', `Cumulative added tonnage ${Math.round(projected)} kg crosses the weekly load budget (${Math.round(budgetKg)} kg = ${POLICY.weeklyBudgetPct}% of last 7 days).`);
    if (!reasons.length) reasons.push(`Within policy: step ${prop.deltaPct >= 0 ? '+' : ''}${prop.deltaPct}%, ${distinct} evidence sessions, budget headroom ${Math.round(budgetKg - projected)} kg.`);
    return { verdict, reasons, budgetKg: Math.round(budgetKg), projectedKg: Math.round(projected) };
  }

  /* ---------- hash-chained audit receipts ---------- */
  async function sha256(text) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return require('node:crypto').createHash('sha256').update(text).digest('hex');
  }
  async function receipt(prevHash, entry) {
    const canonical = JSON.stringify(entry, Object.keys(entry).sort());
    return sha256(prevHash + '|' + canonical);
  }
  async function verifyChain(entries) {
    let prev = 'GENESIS';
    for (const e of entries) {
      const { hash, ...rest } = e;
      if (await receipt(prev, rest) !== hash) return { ok: false, at: e.seq };
      prev = hash;
    }
    return { ok: true, head: prev };
  }

  /* ---------- top-level analysis ---------- */
  function analyse(workouts, now = Date.now()) {
    const weekAgo = now - 7 * DAY;
    const weeklyTonnage = workouts
      .filter(w => new Date(w.start_time).getTime() >= weekAgo)
      .reduce((a, w) => a + (w.exercises || []).reduce((b, ex) =>
        b + workingSets(ex).reduce((c, s) => c + s.weight_kg * s.reps, 0), 0), 0);
    const exercises = exerciseSessions(workouts).map(ex => analyseExercise(ex, now))
      .sort((a, b) => b.last.volume - a.last.volume);
    let budgetUsedKg = 0;
    const proposals = exercises.map(a => {
      const p = propose(a);
      const g = gate(p, { weeklyTonnage, budgetUsedKg });
      if (g.verdict !== 'BLOCK') budgetUsedKg += Math.max(0, p.addedTonnage);
      return { ...p, gate: g };
    });
    const sessions7d = workouts.filter(w => new Date(w.start_time).getTime() >= weekAgo).length;
    return {
      exercises, proposals,
      summary: {
        workouts: workouts.length, sessions7d,
        weeklyTonnage: Math.round(weeklyTonnage),
        budgetKg: Math.round(weeklyTonnage * POLICY.weeklyBudgetPct / 100),
        budgetUsedKg: Math.round(budgetUsedKg),
        counts: proposals.reduce((a, p) => (a[p.gate.verdict]++, a), { ALLOW: 0, REVIEW: 0, BLOCK: 0 }),
      },
    };
  }

  // Connection state from /api/workouts payload. A connected account with
  // zero workouts is still connected — it must never fall back to looking
  // like the demo athlete; the UI shows sample proposals, labelled.
  function classifyConnection(data) {
    if (!data || typeof data !== 'object') return 'demo';
    const workouts = Array.isArray(data.workouts) ? data.workouts : null;
    if (workouts && workouts.length) return 'live';
    if (data.username) return 'connected-empty';
    return 'demo';
  }

  return { analyse, gate, propose, exerciseSessions, analyseExercise, receipt, verifyChain, e1rm, classifyConnection, POLICY };
});
