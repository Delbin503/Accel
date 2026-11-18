# PRD — Detection Intelligence (DIP) · Phase 2

Prototype of the DIP "brain" — its own page, **DIP**, in the sidebar above Detection Feed
(route `/dip`). Instead of one alert per detection,
DIP combines detections with **where and when** they happen and raises one **scored
situation** (0–100), highest risk first, with the reason and what drove the score.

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
| Sidebar entry **DIP** | `src/components/app/nav-groups.ts` (+ route maps in `AppSidebar.tsx`, `_shared/protoRoutes.ts`, `_shared/ProtoBreadcrumb.tsx`) | Above Detection Feed; Detection Feed is unchanged |
| DIP page | `Situations.tsx` | KPI cards by risk band (All · High risk 80+ · Elevated 50–79 · Low risk < 50, click to filter), search, site + use-case filters, cards sorted by score |
| **Dismissed (n)** button → Dismissed Situations | `Situations.tsx` (`/dip/dismissed`) | Reason, who, when, notes; **Restore** (card or drawer) |
| Situation drawer (`lg`, like other drawers) | `SituationDrawer.tsx`, `RiskPanels.tsx` | Risk score panel · Why this is flagged · Recommendation checklist · What drove the score · Signals combined · Entities · Detections combined (feed-style cards → detection drawer stacked on top) |
| Dismiss with feedback | `DismissSituationModal.tsx` | DIP-specific reasons |
| Escalate / link → **Incident Cases** | `Situations.tsx` + `src/stores/useIncidentCasesStore.ts` | Case notes say which situation it came from; linked incidents = the situation id + its real detections. Cases persist in `sessionStorage`, so they show in the Incident Cases prototype (same tab) |
| DIP page state | `store.ts` | Escalated / dismissed / restored, persisted for the tab |
| Mock data + scoring | `data.ts` | 9 situations (one pre-dismissed) covering the doc's 3 use cases + the 3 am loading-bay example |

## Scoring model (as prototyped)

```
score = round( sum(behaviour points) × product(context multipliers) ), clamped 0–100
```

- **Behaviour** (the "what"): time in place, pacing, hands concealed, weapon, no badge… — each adds points.
- **Context** (the "where and when"): after hours ×1.25, restricted zone ×1.25–1.3, busy public lobby ×0.8…
- The number is **computed** from the factors, so the drawer's breakdown always adds up to the card.

## Risk bands and alerting (80 / 50)

| Band (card badge + KPI) | Score | Alerting |
|---|---|---|
| High risk | 80+ | Alerts. The drawer notes whether it's still rising |
| Elevated | 50–79 | No new alert. One that alerted earlier keeps alerting ("cooling") until it drops below 50 |
| Low risk | below 50 | Cleared |

## Open questions (for KC / Josh / Dan)

1. ~~Default view or own sidebar item?~~ Own sidebar item, **DIP**, above Detection Feed.
2. Does escalating a situation **create** an Incident Case (as prototyped) or attach to one?
3. Lower plans: show the **locked upsell** (as prototyped) or hide DIP entirely?
4. Where are context rules set — zone type and after-hours windows? (Site Management already has operating hours.) Not in this round.

## Promoting to `src/`

Do **not** carry over `StateTester.tsx`, the `forced` props, the `MemoryRouter` shell, `store.ts`, or
`data.ts` (replace with the DIP API via TanStack Query). The local `Situation` type should
move to `src/types/` once the backend shape is agreed with the CV team.
