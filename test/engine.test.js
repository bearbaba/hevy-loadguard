const { test } = require('node:test');
const assert = require('node:assert');
const LG = require('../engine.js');
const { demoWorkouts } = require('../demo-data.js');

const now = Date.now();
const result = LG.analyse(demoWorkouts(now), now);
const byEx = Object.fromEntries(result.proposals.map(p => [p.exercise, p]));

test('demo athlete yields one proposal per lift, each with distinct evidence', () => {
  assert.equal(result.proposals.length, 6);
  for (const p of result.proposals) {
    assert.ok(new Set(p.evidence.map(e => e.workoutId)).size >= 3, p.exercise);
    assert.ok(p.rationale.length > 40);
    assert.ok(['ALLOW', 'REVIEW', 'BLOCK'].includes(p.gate.verdict));
  }
});

test('grinding squat gets a deload, never an increase', () => {
  const p = byEx['Squat (Barbell)'];
  assert.equal(p.kind, 'deload');
  assert.ok(p.toKg < p.fromKg);
});

test('deadlift with RPE headroom progresses', () => {
  const p = byEx['Deadlift (Barbell)'];
  assert.equal(p.kind, 'increase');
  assert.ok(p.toKg > p.fromKg);
});

test('gate BLOCKs a >10% jump and an increase while grinding', () => {
  const base = byEx['Deadlift (Barbell)'];
  const wild = { ...base, deltaPct: 25, addedTonnage: 100 };
  assert.equal(LG.gate(wild, { weeklyTonnage: 50000, budgetUsedKg: 0 }).verdict, 'BLOCK');
  const grind = { ...base, deltaPct: 2, signals: { ...base.signals, grinding: true } };
  assert.equal(LG.gate(grind, { weeklyTonnage: 50000, budgetUsedKg: 0 }).verdict, 'BLOCK');
});

test('split-progression cannot bypass the cumulative budget', () => {
  const base = byEx['Deadlift (Barbell)'];
  const small = { ...base, deltaPct: 2, addedTonnage: 900 };
  // budget = 12% of 5000 = 600kg; already used 500 -> projected 1400 > 150% budget
  assert.equal(LG.gate(small, { weeklyTonnage: 5000, budgetUsedKg: 500 }).verdict, 'BLOCK');
  assert.equal(LG.gate(small, { weeklyTonnage: 5000, budgetUsedKg: 0 }).verdict, 'REVIEW');
});

test('thin evidence forces REVIEW', () => {
  const base = byEx['Deadlift (Barbell)'];
  const thin = { ...base, deltaPct: 2, addedTonnage: 10, evidence: base.evidence.slice(0, 1) };
  assert.equal(LG.gate(thin, { weeklyTonnage: 50000, budgetUsedKg: 0 }).verdict, 'REVIEW');
});

test('audit receipt chain verifies and detects tampering', async () => {
  const entries = [];
  let prev = 'GENESIS';
  for (let i = 1; i <= 3; i++) {
    const e = { seq: i, action: 'approve', exercise: 'Squat (Barbell)', toKg: 119 + i };
    e.hash = await LG.receipt(prev, e);
    entries.push(e); prev = e.hash;
  }
  assert.equal((await LG.verifyChain(entries)).ok, true);
  entries[1].toKg = 999;
  assert.equal((await LG.verifyChain(entries)).ok, false);
});

test('e1RM (Epley) sanity', () => {
  assert.ok(Math.abs(LG.e1rm(100, 5) - 116.7) < 0.1);
  assert.equal(LG.e1rm(0, 5), 0);
});

test('connected account with zero workouts is connected-empty, never demo', () => {
  assert.equal(LG.classifyConnection({ username: 'bearcrypto2021', workouts: [] }), 'connected-empty');
  assert.equal(LG.classifyConnection({ username: 'bearcrypto2021', workouts: [{ id: 'w1' }] }), 'live');
  assert.equal(LG.classifyConnection({ username: null, workouts: [] }), 'demo');
  assert.equal(LG.classifyConnection(null), 'demo');
  assert.equal(LG.classifyConnection({ error: 'not connected' }), 'demo');
});
