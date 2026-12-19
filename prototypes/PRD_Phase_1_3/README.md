# PRD · Phase 1.3 — Proposals

Four proposed features for the next phase. The prototype opens on a **phase
index** that links to each one as its own page, in the module it would ship
inside — not as tabs, so each is reviewed at the size it would really be.

Run it with `npm run prototype` and open `/PRD_Phase_1_3/`.

Routes mirror the real app's, so the sidebar's own links land on the matching
proposal rather than bouncing back to the index.

| Page | Route | Ships inside | Requirements |
|---|---|---|---|
| System Configuration | `/config` | Camera Defaults › Recording Schedule | VMS-VR-001 … 004 |
| Synchronised Playback | `/live` | Live Monitoring | VMS-VPB-001, VMS-VPB-002 |
| Recordings | `/recordings` | Recordings | VMS-VR-001 … 004, VMS-VPB-003 |
| Video Enhancement | `/enhancement` | Recordings › playback | VMS-VPB-004 |
| AAR | `/aar` | Monitor › AAR (indoor range) | No ref yet |
| Swing Assessment | `/golf` | Training Assessment › golf | No ref yet |

**Merged into Phase 1.** Customizable Dashboard (`/dashboard`), System
Configuration, Synchronised Playback, Recordings and Video Enhancement now ship
in the Phase 1 modules (`PRD_Dashboard`, `PRD_System_Configuration`,
`PRD_Live_Monitoring`, `PRD_Recordings`), which import these pages from here.
Their routes still work in this prototype, but the phase index and the
prototypes index list only AAR (`MERGED_INTO_PHASE_ONE` in `pages.ts`).

### Separate module · Model (Re-ID)

Not a Phase 1.3 page — a module of its own, listed under **Separate module** on
the index. Opening it lands on `/reid/live`, and while you're inside it the
sidebar is the app's own, as on the main dashboard. Five entries open the
module's pages: Live Monitoring (`/reid/live`), Detection Feed
(`/reid/detections`), Model Management (`/reid/models`), Model Deployment
(`/reid/deployment`) and Run Analysis (`/reid/analysis`, the app's own page —
`/analysis` redirects there, so the notification's "View results" lands on it).
Every other entry opens a "not part of this module" page
under `/reid/other/…`, which links back to the Phase 1.3 index. The header
shows only the current page name — no Phase 1.3 trail.

`reid/ReidLiveMonitoring.tsx` is the module's own copy of the Phase 1.3 Live
Monitoring, so either can change without the other. Model Management and
Model Deployment are the app's pages; `/models` and `/deployment` redirect into
the module so links inside them stay there. Pages and nav: `reid/reidNav.ts`.

**Model Management and Model Deployment are the module's own copies**
(`reid/ReidModelManagement.tsx`, `reid/ReidModelDeployment.tsx`) of the app's
pages, so these changes stay out of the app. Both read one models store
(`reid/reidModels.ts`), so a model created in one can be deployed from the other.
They carry the Phase 1 pages' updates too: Add Step takes one detector file and
one or more perception files (all `.onnx`), and a deploy shows its progress on
the model card and in each camera row's Status until the camera is live.

- **Category** — Create Model asks for one (RE-ID, Weapon Detection, Human
  Detection, PPE Detection, Object Detection, Zone Monitoring). It shows on the
  model card, and a **category filter** sits under the tags filter.
- **No calibration file on steps** — Add Step is the same for every category.
  RE-ID models are calibrated per camera when they're deployed.
- **Calibration drawer** — choosing a RE-ID model, site, area and cameras,
  then **Ready to Deploy**, opens the calibration drawer
  (`reid/ReidCalibration.tsx`) instead of the zone modal. It is 860 px wide,
  like the Cameras and NVR drawers, and the camera view fits that width. At the
  top is a camera
  dropdown listing the selected cameras, each marked *not calibrated*,
  *placed · not saved*, *calibrated* or *offline*; below it is the camera view.
  The footer holds **Auto-Place Markers** and **Confirm Calibration** on the
  left and **Save & Deploy** on the right. Auto-Place fits the markers in view,
  drops outliers and joins the rest into the zone; each re-run is a new fit.
  Under the view, every marker is listed as on the boundary, inside the zone,
  or dropped. **Edit markers** turns each row's floor x / y and fit error into
  inputs. **Save changes** re-fits the zone: an error of 12 cm or more drops the
  marker, and edited rows are tagged. Confirm Calibration saves the camera with
  a toast and moves to the next uncalibrated one. **Calibrate All Cameras**
  (footer, right) does it in one go instead: it auto-places every camera that
  isn't calibrated yet, re-running poor fits up to 8 times, saves them all, and
  opens the merged zone map. Any camera that still can't get a usable fit is
  named in a warning and left selected to fix by hand. The "N of N cameras
  calibrated" count sits under the camera dropdown. **View Map**, on the right
  of that row, opens the site map of the cameras calibrated so far. It is a
  view-only pop-up with just Close, and is disabled until one camera is saved. Closing the drawer keeps the
  progress; changing the selection resets it.
- **Save & Deploy + site map** — **Save & Deploy** unlocks once every online
  camera is calibrated (offline ones calibrate on reconnect). It opens
  `reid/ReidSiteMap.tsx` over the drawer, as a standard 840 px (`xl`) modal: every zone on one floor plan in
  metres, using hand-corrected positions, with the site origin, each marker,
  and where each camera stands. Cameras sharing ≥ 2 markers form one linked
  group and share a colour; a split map is flagged.
  **Confirm & deploy** writes the deployment and shows the usual toast.
  Each linked group becomes a **Re-ID map** (`reid/reidMaps.ts`) that Live
  Monitoring tracks weapons on; a camera sits on one map at a time.
- **Zone map in deployment history** — a RE-ID model's History drawer has
  **Cameras** and **Zone map** tabs. Zone map shows each calibrated map its
  cameras run on: the floor plan, its linked groups, and an **Export** menu.
  - **Calibration (.json):** camera poses, markers, corrected positions and
    floor zones (`reid/mapExport.ts`).
  - **Map image (.png):** the floor plan at 2×.
  The seeded Re-ID maps come with matching history records
  (`reid/reidDeployments.ts`), and a redeploy replaces a camera's earlier
  record for the same model.
- **Live Monitoring layout** — one camera wall, following the wireframe:
  - **Header:** title and description, with a **Cameras & Tracking** toggle on
    the right (it shows the active track count).
  - **Filter bar:** the sites dropdown, **Grid view** (Auto · fit to width,
    1×1, 2×2, 3×3, 4×4) and camera search.
  - **Summary line:** "All sites · N cameras total · N online", with a pager
    when a fixed grid can't fit every camera.
  - **The grid.** Auto shows every camera, as many across as fit: 5 on a wide
    screen, and 4 once the panel is open. N×N pages through N² at a time.
- **Cameras & Tracking panel** — the toggle opens it on the right and the wall
  reflows to make room.
  - **Cameras tab:** the cameras grouped by area. This is the default view:
    the wall shows every camera. Clicking a camera, here or on the wall,
    highlights it in both places: an orange outline and an orange id chip.
    Both scroll to it, and a fixed grid also turns to its page.
  - **Tracking tab:** every active weapon track, a map picker and a mini map
    of the weapon in focus. Clicking the mini map opens the enlarged map with
    every weapon on it. While this tab is open, the wall is in **Map view**: it
    shows only the shown map's cameras (site filter aside; search still
    applies). The summary line names the map and has a **Show all cameras**
    link back to the Cameras tab.
  - **Full height:** the wall sits in a card that stretches to the bottom of
    the screen. The panel matches the wall's height and its list scrolls
    inside, so nothing leaves blank space at the bottom.
  - **Weapon tags:** clicking a `W-xx` tag on a tile, a track row or a weapon
    on the map highlights that weapon and opens the Tracking tab. While it is
    highlighted, the camera it's in stays outlined on the wall as it moves.
  - **Removed for now:** the visitor KPI cards, the "entered camera" toasts,
    and the Hero view with its auto-follow.
  Tracks are simulated in `reid/weaponTracks.ts` — each walks its route between
  camera zones in real time, so every view agrees on where a weapon is.
  The site marker map, camera poses and fits are simulated in
  `reid/calibrationGeometry.ts`, seeded by id, so each camera sees the markers
  in front of it and overlapping cameras share them.

### Separate module · Training Assessment

The approved lo-fi (`PRD_Training_Assessment`) as hi-fi, following the Phase
1.3 UI. A module of its own like Re-ID: everything lives under `/assessment`
(`assessment/`), opens on its Dashboard, and uses the app's sidebar plus two
entries: **Site › External Devices** and **Manage › Performance & Posture**
(after Incident Cases). On the prototype index it sits under the **Phase 2** tab,
next to AAR and the lo-fi.
Every other entry opens a "not part of this module" page under
`/assessment/other/…`. Each page is the module's own copy, so nothing here
changes Phase 1, Phase 1.3 or Re-ID.

| Page | Route | Copy of | What changed |
|---|---|---|---|
| Dashboard | `/assessment/dashboard` | `CustomDashboard.tsx` | **Golf / Gym / Physio Assessment** panels, one per use case (Live sessions, Total participants, Scheduled, Complete, Reports to send; score trend, top faults, live & upcoming). On by default; remove it or add it back in Customize. Layout saved under its own key. |
| Model Management | `/assessment/models` | `reid/ReidModelManagement.tsx` | **Performance & Posture** category. Create Model asks only for the basic info; the use case is picked in Edit Model, which seeds the sequence with that use case's CV models. Assessment models need no rules: the rules column shows criteria and faults. |
| System Configuration | `/assessment/config` | `SystemConfigRecording.tsx` | Camera Defaults › **Assessment Cameras & Pose** (`TaPoseDefaults.tsx`): pose mode (3D / 2D), frame rate, smoothing and keypoints per use case. The camera requirements change with the pose mode (views per bay/rack/room, required vs optional, fps, placement). Also: what to do when a unit has fewer cameras, a readiness check against the installed cameras, and face blur. |
| External Devices | `/assessment/site/external-devices` | new, laid out like NVR Devices | Launch monitors, bar speed sensors, depth cameras, force plates. Each is paired to one bay, rack or room. KPIs, filters, table, detail drawer (pairing, what it adds to results, latest reading, recent sessions), Add (simulated pairing), Edit, Test connection, Remove. |
| Model Deployment | `/assessment/deployment` | `src/pages/model-deployment` | The last column is **Camera & Device**, with an **All · Cameras · Devices** filter. Devices sit beside their unit's cameras. Cameras below the model's pose fps are flagged. Devices skip the zone step. Confirm lists devices separately. |
| Performance & Posture | `/assessment/sessions` | new | **Sessions · Results** tab buttons at the top right, a collapsible Filters bar (Results adds an **Analysis** filter: Swing / Lift / Rehab). Sessions are Live, Scheduled or Complete; completed ones move to Results. New Session: use case → site → deployed model → units, time, participants with Import CSV, live or recorded. Results opens on the report list, supports multi-select CSV/PDF export, and takes a group report to group results. Individual results open the matching full dashboard: Swing Analysis (`/assessment/sessions/swing-analysis`), Lift Analysis (`/assessment/sessions/lift-analysis`) or Rehab Analysis (`/assessment/sessions/rehab-analysis`). Reports can be previewed, signed off where clinical, sent and exported from the same list. |

Data: `taData.ts` (use cases, venues, cameras, devices, sessions, results,
reports), `taModels.ts` (models store), `taPose.ts` (pose settings, which Model
Deployment reads too), `taDeploy.ts` (deploy targets and seeded history). Nav:
`taNav.ts`; pages: `taPages.ts`.

---

## 1 · System Configuration › Recording Schedule

A copy of the real System Configuration page — same section nav, same Stream
Defaults, same field chrome — landing on **Camera Defaults**, where the
Recording Schedule section now lists **sites** rather than settings: each site
shows the modes it records in, opens to its week, and is edited on its own.

`src/pages/system-config/index.tsx` is **not** touched. `SystemConfigRecording.tsx`
is a prototype-local copy so the proposal can be reviewed against the live page
without changing it. The only edits against the original are the default
section, and the Recording Schedule card's body.

**The week sits above every recording mode.** A Weekly Schedule card opens
first, outside any mode: a Mon–Sun strip of single letters, each with a dot for
how that day records. Picking a day sets the mode it runs in — **Continuous**,
**Operation**, or **Closed** — so a site can be continuous on a Monday and keep
operation hours the rest of the week. Operation days take the site's own hours
from Site Management, or their own, set per day.

The mode cards below the week set only **how** each mode records — resolution
and frame rate — and only the modes the week actually uses appear. Continuous
and Operation have no enable switch and no window of their own, since the week
decides both; standby keeps its switch, because it is genuinely optional within
an operation day.

**Motion is not a schedule — it is a mode standby switches into.** It sits
nested inside standby, so it can only be turned on while standby is on, and it
records inside standby's hours. It carries only what is actually its own:
resolution, frame rate, and how long to wait without motion before dropping
back — 50 seconds by default. Switch standby off and motion greys out and
stops producing recordings.

Type descriptions say what each type *is*; the numbers live in the controls
beneath them rather than being restated in prose.

- **The coverage strip is the whole week** — a row per day, Mon to Sun, each
  bar carrying the modes that day runs: operation hours, the standby either
  side of them, and motion drawn as a band inside standby. A continuous day
  fills its bar; a closed day draws nothing. Today's row is marked.
- **Spec minimums warn, they do not block.** Dropping motion below its
  specified quality says so rather than refusing the change, because the
  minimums are still under discussion.
- **A window whose end is at or before its start runs overnight** and draws as
  two bands on the coverage strip — the default Standby 06:00 PM – 06:00 AM is
  the case to look at.
- **The Recordings list holds two types only.** A row is a camera's day:
  continuous, or operation. Standby is the other half of an operation day, so
  it opens inside that recording along with the motion clips caught while it
  ran, rather than sitting beside it as a row of its own.

## 2 · Synchronised Playback (Live Monitoring, rebuilt)

Hero and Wall views, both selectable and both scrubbable.

**Counts on top.** A stat strip carries the entry-line analytics — visitors
inside, entries/exits, the gender split and the age split.

The split ones do not use the shared `KpiCard`: a single value slot turns two
categories into "168 / 163", which reads as a fraction. Each side gets its own
name, its own colour and a share of a proportion bar instead, so the balance is
legible at a glance. Visitors inside, having one number, keeps the plain card.

They roll up from whichever cameras are in view, so filtering to one site or
searching for one camera re-answers them rather than reporting the whole
estate. Visitors inside assumes 100 present at start-up, per the counting spec.

The view switch (Hero / Wall) sits with the page title, leaving the filter bar
to the site picker and search.

**Selecting.** Hovering a tile reveals a checkbox; once checked it stays
visible. A selection bar collects the picks at the bottom of the page — the
same pattern as Detection Feed — offering **Clear selection** and **Playback
settings**.

**Playback settings** narrows the view to just the selected cameras and swaps
the selection bar for one set of transport controls driving all of them:
shared timeline, play/pause, ±30s, speed 0.25×–8×, zoom, mute and Go live.
Clearing the selection drops back out.

**Per-tile player.** Hovering any tile also reveals its own player bar — a
draggable timeline with a scrub preview and event markers, back/forward 30s,
play/pause, audio, a **LIVE** tag that turns into how far back the tile is
sitting (click it to jump back to live), and a settings dropdown holding
playback speed. Drag one tile back and only that tile leaves the live edge;
the rest keep running.

**Zoom picks an area, not a level.** The zoom button arms the tile; drag a box
over the frame and that region fills the tile. It is per tile, not shared —
two operators watching the same incident frame different corners of it — so
the synchronised bar carries speed and transport only.

Both bars sit inside the page rather than pinned to the viewport, so they line
up with the camera grid above them.

`BUFFER_SEC` is the how-far-back limit — 6 hours.

## 3 · Recordings

The Recordings page, reshaped around the fact that a camera no longer produces
one file a day. A card is a **camera-day**, and its chip counts what is inside
it — `3 Recordings` — instead of naming a single mode.

Opening a card **leads with Recording Info**, not a video: with several
recordings behind one card there is no single video to open on. Below it, a
**Recordings** section lists what that camera captured that day — type, window,
duration, clip count and size — and picking one **opens the player in a
pop-up**, over the drawer. The player carries the same overlay controls as the
live tiles — back/forward, play, audio, zoom-to-area, settings — over its own
timeline and detected periods.

**Starring protects (VMS-VPB-003).** The star on a card marks a camera-day as
protected: its delete button is disabled and explains why, and a bulk delete
holds the starred ones back rather than taking them with the rest. A filter
next to the sort control narrows the grid to starred recordings.

Deleting is per camera-day, so the confirmation counts the files it will take
with it rather than saying "1 recording".

## 4 · Video Enhancement

Crop, brightness, sharpness and contrast on the clip that was opened for
enhancement, non-destructive — the stored recording is never modified. There is
no clip picker: choosing footage is the Recordings list's job, not this
editor's.

Brightness and contrast are native CSS filters. **Sharpness has no CSS
equivalent**, so it drives an SVG `feConvolveMatrix` kernel scaling from
identity to full sharpen. Crop has presets plus per-side insets, and the
discarded region dims rather than disappearing so you can see what is being
cut. **Hold to compare** shows the untouched frame.

---

## Caveats

- Everything here is prototype-local. Nothing under `src/` is modified.
- Video is simulated — tiles are gradients, so speed and zoom change the
  controls and the readouts, not real footage.
- `recordingTypes.ts` is the single source for the four types, and
  `dayRecordings.ts` builds the footage from it once — so the config, the
  coverage strip and the Recordings page all describe the same recordings,
  down to the IDs.
- `playback.ts` holds the playback state shape and helpers; `playbackControls.tsx`
  holds the scrub track and chip rows shared by a tile and the synchronised bar.

## AAR · After Action Review — `/aar`

One firer's indoor-range session. The **overview** is pinned to the screen — compact
type and panels so it fits a laptop (1200×800 and up) without scrolling — and the
**full report** follows below it, so nothing is hidden behind tabs. Two modes:

- **Live** follows the session as it is shot (simulated clock, 1× / 2× / 4×): shots
  appear on the board as they land, the shot being aimed drives every panel, checks
  stay pending until they can be judged, and **Live Cues** reads the breathing and hold
  ("Exhale — wait for the pause") and lists what each fired shot said to fix.
- **Results** is the finished review: pick any shot.

Panels, after the Marksmanship AAR report (v1.1):

- **Summary strip** — firer, overall grade (A–F, score /100, vs last session) and the
  six results: points, hits, missed, mean radius, CEP (50%), group size.
- **Posture Tracking** — the side camera with the pose read off it: keypoints green
  or red, legs-open angle, elbows set, body angle off the line of fire, hold and
  flinch, and the sight picture at the break. A **Camera** tab shows the lane CCTV.
  The session timeline underneath carries every shot.
- **Target Board** — shots, CEP, group centre and the sight adjustment in clicks.
- **Shot Review / Current Shot** — stance, hold stability, breath control,
  trigger/flinch and follow-through for one shot.
- **Shot Signals** — muzzle movement (left–right, up–down), breathing, hold and flinch,
  3 s before to 2 s after the break, with a shared hover line.
- **Fundamentals** — stance, breath control, weapon wobble and weapon flinch graded
  A–F, with shots met and last session vs this one.
- **Coaching** — the two faults that cost the most points a shot, with a drill each,
  the five-session trend, platoon standing and badges.

Full report (Results only), after the report and the earlier dashboard: shot analysis
for the picked shot (recoil, event markers, breathing / stability / flinch with their
stat tiles, wobble bubble, shot summary table); best vs weakest shot side by side
(pose frame, muzzle and breathing traces, factors met, what went well / wrong, home
drills); the factor grades table with what each measures, previous vs current and the
trend; comparisons and achievements (platoon histogram, platoon / company / batch,
unit averages, badges); every recommendation; and how the session was analysed.
Coaching's "See …" links pick the shot and scroll to the panel.

`aar/aarSession.ts` holds the six shots (with posture and hold), the signal generators
and the grading; every count on the page is derived from them, and `statsFor` /
`factorsFor` work on any subset so Live can show the shots so far. `aar/aarParts.tsx`
draws the posture frame. Promoting it means swapping `aarSession.ts` for a session
query (or a live stream) and adding loading / empty / error states.

## Swing Assessment · golf — `/golf`

The AAR layout reused for golf: one golfer's 7-iron lesson at an indoor bay,
ten swings, with launch-monitor data. Background and the full list of display
items: `TRAINING-ASSESSMENT-USE-CASE-RESEARCH.md` and
`TRAINING-ASSESSMENT-DISPLAY-ITEMS.md` at the repo root.

Like the AAR, the **overview** is pinned to the screen and the **full report**
follows below. One swing is picked at a time and every panel follows it.

- **Summary strip** — golfer and handicap, swing score (A–F, /100, vs last
  lesson), swings, consistency, tempo, club speed, carry, and how many AI
  findings the coach still has to review.
- **Swing Video** — face-on and down-the-line views drawn with the pose on top:
  joints green or red, and the measures for that moment (turn and X-factor at
  the top, sway and head off their address lines, spine angle and hips toward
  the ball at impact, club path arrow). Five key moments (address, takeaway,
  top, impact, finish) with play / step, a Pose switch, and coach drawing tools
  (line, angle with its value, clear). The lesson timeline under it has every
  swing, coloured by grade.
- **Swing Review** — pick any of the ten swings; seven checks against the
  coach's targets, and the AI findings with confidence. The coach confirms or
  dismisses each finding (undo is one click).
- **Ball & Club** — where every ball landed (carry vs left/right of target,
  coloured by shape), and the picked swing's club / ball speed, smash, launch,
  spin, carry, path, face and shape.
- **Swing Signals** — chest and pelvis rotation, the kinematic sequence (peak
  speed of pelvis → chest → arms → club), spine angle against its hold band,
  and sway / hips toward ball. A line marks the moment shown in the video.
- **Fundamentals** — setup, turn, sway control, posture hold, sequence and
  tempo, graded A–F, swings that met each, and last lesson vs this one.
- **Coaching** — the two faults seen most, how many swings and how much carry
  they cost, a drill each, and a "See swing" link that opens the swing, view
  and moment that show the fault.

Full report: **Compare swings** (any two, side by side or overlaid, synced at
any moment, with a measure-by-measure table), **Every swing** (one row per
swing, out-of-target values in red, click to review), **Progress** (swing
score by lesson against the goal, plus spine angle lost, X-factor and club
speed over time) and **Coach notes**.

`golf/golfSession.ts` holds the swings, the coach's targets, scoring, faults
and signal generators; every number on the page comes from it. `golf/golfParts.tsx`
draws the pose frames, the drawing layer and the dispersion plot. Not built
yet: Live mode (between swings), and loading / empty / error states.
