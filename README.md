# LoadGuard — the approval gate for your AI coach

**Your AI coach proposes. You hold the gate.**

LoadGuard reads your Hevy training history, drafts next-session load changes
with the evidence attached, and runs every change through a deterministic
**ALLOW / REVIEW / BLOCK** gate before anything touches your account. Built for
[Hevy Labs](https://developers.hevy.com/labs) — Best AI & Agents.

![Approval queue](assets/screenshot-1-queue.png)

## Why a gate, not a chat

Hevy's own judging criteria for AI & Agents: *"AI that goes beyond a chat with
Hevy connected. A strong entry should be useful, show its reasoning and keep
users in control of every change made to their accounts."* LoadGuard is that
sentence, implemented literally:

1. **The coach proposes** — a transparent rules-based coach analyses each lift
   (top set, RPE trend, estimated 1RM via Epley, plateau and "grinding"
   detection) and drafts one change per lift: increase, deload, or variation.
   Every proposal carries its reasoning in numbers and the exact workout IDs
   behind it.
2. **The gate decides** — policy checks every proposal:
   - single-step ceiling **+10%** (above → BLOCK), auto-approve line **+5%**
     (above → REVIEW)
   - at least **3 distinct evidence sessions**
   - **no increase while grinding** at RPE ≥9.5 two sessions in a row (BLOCK)
   - stale-data and volume-spike checks (REVIEW)
   - a **cumulative weekly load budget** (12% of last week's tonnage) shared
     by all approved increases — ten small jumps cannot smuggle one spike.
     Cross it → REVIEW; exceed 150% → BLOCK.
3. **You approve, then it writes** — ALLOW still waits for your tap. REVIEW
   shows exactly why. BLOCK cannot be applied at all. Approved changes are
   written to your Hevy routine via `PUT /v1/routines/{id}` and sealed into a
   **SHA-256 hash-chained audit receipt** you can verify in the app.

Try to cheat it: every proposal card has a **stress-test slider**. Drag a load
to +25% and watch the gate BLOCK it in real time.

## Demo mode vs live mode

- **Demo athlete** (default, clearly labelled): a synthetic 8-week history with
  a grinding squat, a plateaued bench, a deadlift with headroom — the identical
  engine runs on it, so judges can evaluate everything without an account.
- **Connect Hevy**: real OAuth (`read-workout`, `read-routine`,
  `modify-routine` — the modify scope is only exercised after your explicit
  approval of a single change). Tokens live in an httpOnly cookie; the client
  secret never reaches the browser. No user data is used to train models.

## Architecture

```
engine.js      Pure, deterministic coach + gate + audit chain (browser & Node)
demo-data.js   Labelled sample athlete in Hevy API shape
index.html / styles.css / app.js   Zero-build web app
api/           Vercel serverless: OAuth callback, token refresh, workouts proxy,
               approved-change writer (PUT routine), logout
test/          node --test — 8 tests incl. split-progression budget attack
```

Run locally: `python3 -m http.server` (demo mode) · Tests: `node --test`
Deploy live: Vercel + env `HEVY_CLIENT_ID` / `HEVY_CLIENT_SECRET`, redirect URI
`https://<your-domain>/api/oauth/callback`.

## Honest limits

- The coach is deliberately rules-based, not an LLM: every number it cites is
  reproducible from your log. That is the point — reasoning you can audit.
- Approved writes update the top working set of the matching exercise in your
  most recent routine containing it; creating brand-new routines is out of scope.
- e1RM uses Epley; RPE is used only when you log it (missing RPE forces REVIEW
  on increases — the coach refuses to progress blind).
