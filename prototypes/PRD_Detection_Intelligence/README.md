# PRD — Detection Intelligence (DIP) · Phase 2

Phase 2 prototype of DIP. **DIP appears only in this prototype** — Phase 1 and Phase 1.3
prototypes link to the Phase 1 Detection Feed and Incident Cases and show no DIP.

Inside this prototype the sidebar's Detection Feed and Incident Cases stay in-app
(`PROTOTYPE_OWN_ROUTES` in `src/components/app/AppSidebar.tsx`):

- **Detection Feed** has two tabs in the header: **DIP** (`/detection-feed/dip`, the default)
  and **Events** (`/detection-feed/events`, the Phase 1 feed).
- **Incident Cases** (`/incidents`) is the real page; cases escalated or linked from DIP show
  a **Raised from DIP** card in the case drawer (`caseLinks.ts` → `LinkedRecordSourcesContext`).

Instead of one alert per detection, DIP combines detections with **where and when** they
happen into one **situation** with a severity (Critical / Medium / Low, as in the feed), the
reason, and the recommended next steps.

Source: the DIP proposal doc (Detect → Correlate → Understand → Decide → Act).

## Run

```bash
npm run prototype
# http://localhost:5174/PRD_Detection_Intelligence/   (or click DIP in any prototype's sidebar)
```

The **Dev · State** control (bottom right) forces Populated / Loading / Empty / Error /
**Locked plan** (customer below Professional).

## What's in it

| Piece | Where | Notes |
|---|---|---|
| Detection Feed page, two tabs | `index.tsx`, `ViewTabs.tsx` | DIP tab = `Situations.tsx`; Detection Feed tab = the Phase 1 feed (`../PRD_Detection_Feed/RealDetectionFeed.tsx`, via its `headerActions` slot). Same header on both |
| DIP list | `Situations.tsx` | KPI cards Total · Critical · Medium · Low · Escalated (click to filter), search, site + use-case filters, live "N new situations — click to show" pill, cards most severe first |
| Situation card | `Situations.tsx`, `Recommendation.tsx` | Severity + use case badges, title, summary, place / time / detections, and the **next step strip** — clicking it opens the drawer at Recommendation |
| **Dismissed (n)** → Dismissed Situations | `/detection-feed/dip/dismissed` | Reason, who, when, notes; **Restore** (card or drawer) |
| Situation drawer (`lg`) | `SituationDrawer.tsx` | Why this is flagged · Corroboration · Prediction (with the suggested-steps checklist) · Entities · Detections combined (feed-style cards → detection drawer stacked on top). No risk score shown |
| Corroboration | `Corroboration.tsx`, `corroborationOf` in `helpers.ts` | "Confirmed by N cameras · M models" (own cameras + nearby cameras that confirm; model families, versions ignored) → Well / Partly corroborated / Single source. **Nearby camera check**: the agent's result per neighbouring camera (Confirms / Nothing seen / Can't see), with **Check again** (simulated) |
| Prediction | `Prediction.tsx`, `prediction` in `data.ts` | Where the tracked subject is likely to go next, from re-ID tracks: headline, Likely / Possible, route, why, the alternative. The step it informs is tagged **From prediction** in the checklist below it. Situations with nobody tracked say so. **Needs the CV team's re-ID trajectory model** — mock values |
| Dismiss with feedback | `DismissSituationModal.tsx` | DIP-specific reasons |
| Escalate / link → **Incident Cases** (in this prototype) | `Situations.tsx`, `index.tsx` | Case notes name the situation; the case drawer shows a "Raised from DIP" card (`CaseSituationCard.tsx`, `caseLinks.ts`). Cases live in memory — a reload starts clean |
| DIP page state | `store.ts` | Escalated / dismissed / restored / ticked steps, in memory, shared by the DIP tab and Incident Cases |
| Mock data + scoring | `data.ts` | 9 situations (one pre-dismissed), each with recommended steps and a short next step |

## Severity (internal score, not shown)

DIP still scores each situation 0–100 internally (`behaviour points × context`, in `data.ts`), but
the UI shows only the severity, on the Detection Feed's scale:

| Severity | Internal score | Alerting |
|---|---|---|
| Critical | 80+ | Alerts. The drawer's banner says whether it's getting worse |
| Medium | 50–79 | No new alert. One that alerted earlier keeps alerting until it drops below 50 |
| Low | below 50 | Cleared |

## Open questions (for KC / Josh / Dan)

1. ~~Default view or own sidebar item?~~ A **DIP tab** on the Detection Feed page (first tab, opened by default).
2. Does escalating a situation **create** an Incident Case (as prototyped) or attach to one?
3. Lower plans: show the **locked upsell** (as prototyped) or hide DIP entirely?
4. Where are context rules set — zone type and after-hours windows? (Site Management already has operating hours.) Not in this round.

## Promoting to `src/`

Do **not** carry over `StateTester.tsx`, the `forced` props, the `MemoryRouter` shell, `store.ts`, or
`data.ts` (replace with the DIP API via TanStack Query). The local `Situation` type should
move to `src/types/` once the backend shape is agreed with the CV team.
