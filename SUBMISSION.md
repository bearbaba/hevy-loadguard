# Hevy Labs submission pack — LoadGuard (Best AI & Agents)

## Verified rules (read directly 16/12/2026)
- Sources: https://www.hevyapp.com/labs/rules/ · https://developers.hevy.com/labs · https://developers.hevy.com/authentication
- Pool €11,000 cash, 10 prizes: Data Viz €1,000+€500, Utility €1,000+€500, Niche €1,000,
  Funniest €1,000, Insight €1,000, **Best AI & Agents €1,000**, Community Choice €1,500,
  Staff Favorite €2,500. Max 3 awards / €5,000 per project. One main category per project.
- Deadline **23:59 PST 16/01/2027 = 14:59 Vietnam 17/01/2027**. Winners 20/01/2027.
  Paid in EUR by international bank transfer within 30 days of verification (before tax).
- Eligibility: 18+, valid Hevy account, **open worldwide except where prohibited** —
  Vietnam is not excluded; must be able to receive international bank transfer.
- Build: OAuth app via Developer Portal (developers.hevy.com/apps), Hevy API.
  App works for first 10 connected accounts with no review; judges test with their
  own accounts. One app per developer account.
- Submit: official Typeform intake + live link/install + repo + 3 screenshots +
  testing instructions. AI-assisted development explicitly allowed.
- Judging (AI & Agents): "AI that goes beyond a chat with Hevy connected… show its
  reasoning and keep users in control of every change made to their accounts."
- Community Choice = most connected Hevy users (counted 23:59 PST 19/01/2027);
  no fake/duplicate connections. Staff Favorite = craft, ambition, fit.
- Privacy: no training models on user data, no selling data, never submit secrets.

## OAuth scopes to request (least privilege)
`read-workout`, `read-routine`, `modify-routine` (write only after user approval).

## Form answers (draft)
- Project: **LoadGuard — the approval gate for your AI coach**
- Category: Best AI & Agents Project
- One-liner: An AI coach that proposes your next loads from real Hevy data — and a
  deterministic ALLOW/REVIEW/BLOCK gate that keeps you in control of every change.
- Testing instructions: Open the live link → demo athlete loads instantly (labelled
  sample data, identical engine). Drag any proposal's stress-test slider to +25% to
  see the gate BLOCK it. Approve a proposal, then open "Audit receipts" to verify the
  hash chain. Or click Connect Hevy to run it on your own history; approved changes
  write to your routine, BLOCKed ones cannot be applied at all.
- Screenshots: assets/screenshot-1-queue.png, screenshot-2-block.png, screenshot-3-audit.png

## Remaining before submit (needs Pham — identity step)
1. Log in / create Hevy account → https://developers.hevy.com/apps → create OAuth app
   "LoadGuard", scopes above, redirect URI `https://<live-domain>/api/oauth/callback`.
2. Put client ID/secret into the deployment env (never in chat/repo).
3. Connect own account once, verify live mode end-to-end, then submit Typeform.
