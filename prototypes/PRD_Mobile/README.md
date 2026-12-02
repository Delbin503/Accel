# PRD · Accel Mobile (Phase 2)

Accel on a phone or tablet. The on-call operator gets DIP alerts as push notifications, acts on them, and raises or follows up incident cases from the field. It's the Dataminr-style model, built on Accel's own data.

Phase 2 only. It reuses the DIP situations from `PRD_Detection_Intelligence` and the Phase 1 incident-case mocks. Nothing here changes Phase 1 or Phase 1.3.

## Run

```bash
npm run prototype
# open http://localhost:5174/PRD_Mobile/
```

## Devices and aspect ratio

| Preview | Size (pt) | Layout |
|---|---|---|
| Phone | 393 × 852 (iPhone 16) | **Compact**: one screen at a time, bottom tab bar, detail screens push in from the right, bottom sheets |
| Tablet | 820 × 1180 (iPad Air portrait) | **Regular**: navigation rail + list/detail split view, side sheets |
| Landscape | 1180 × 820 | Regular |

- On a desktop browser the app renders inside a device frame at its real point size. The frame is scaled down to fit the window, so the aspect ratio never changes. Switch devices and the theme from the toolbar.
- On a **real phone or tablet** (coarse pointer, ≤1024px), or with `?frame=0`, the app fills the screen and respects the device's safe areas (`viewport-fit=cover`).
- The layout is chosen by the screen's width (compact below 700pt), like iOS size classes. It is not chosen by device type.

## Modules in this prototype

1. **Alerts feed** shows DIP situations, never raw detections, laid out like the web Detection Feed. At the top, the web feed's six **KPIs** (Total, Critical, Medium, Low, Pending, Escalated) sit in one compact 3 × 2 stat card; tap one to filter. Below it a **Filters** bar shows the active count and date range. The bar opens a sheet that starts with the **date range** (All time, Today, Yesterday, This week, This month, and Custom with inline From/To), then severity, use case and area. Each alert is a card version of a web feed row with no thumbnail: ID and severity, the detection and its subject, camera · area · site, then date, time and a status pill (Pending / Escalated / Acknowledged / Dismissed). Tabs: *Needs action* (urgent and nobody has acted), *All*, *Handled*. There's also a site switcher, a live indicator and **search** (ID, title, area, site, summary, camera).
2. **Push notifications**: a mock push arrives about 3.5 s after launch, or from **Dev · State → Send push**. Tapping it opens the alert. **Settings** has the preferences: on/off, severity threshold, sound, quiet hours with critical break-through, and per-site toggles.
3. **Alert detail + actions**: camera frame with a mock 30 s clip, then the DIP drawer's sections in its order, using its components: *Why this is flagged*, *Corroboration* (cameras · models + nearby camera check), *Prediction* with the suggested-steps checklist (ticks are shared with the desktop drawer), *Entities involved* and *Detections combined*. Acknowledge and Raise case sit in the thumb zone. "More" opens assign, escalate to supervisor, share, open on desktop and dismiss with a reason (DIP feedback).
4. **Raise case** works from an alert (prefilled and linked) or from scratch via **Cases → New** (something seen on site). Fields: title, severity, site, assignee, notes, and photos from the camera or library (mock frames).
5. **My cases**: Mine / All open / Closed. In case detail you can change the status, reassign, see linked alerts, notes and photos, and the activity timeline. There's a composer for field notes and photos.

## States

**Dev · State** (bottom left, toggle with the flask button) forces the Alerts and Cases lists into **Populated / Loading / Empty / Error**. *Try again* on the error state goes back to Populated.

## Feasibility notes (for engineering)

| Area | Note |
|---|---|
| Push | Needs APNs/FCM on the backend. **On-premise** sites need a cloud push relay, because the local server can't reach Apple or Google. "Critical breaks through quiet hours" needs Apple's Critical Alerts entitlement (approval required) and the Android DND-override channel. |
| Clip playback | Mock here. Needs mobile-friendly transcoding (HLS/MP4) of the NVR clip around the situation. |
| Photos | Real build uses the device camera / photo library and uploads to the case. |
| Later (not in this prototype) | Live view of a camera (WebRTC/HLS, bandwidth, remote access for on-premise sites) and quick actions on physical devices (needs confirmation + audit). |
| Desktop only | Rules, camera setup, zone drawing, model deployment, billing, user management. |

## Components

- `MobileTabBar` (`@accel/ui/components/layout`) is new in the design system: a `bottom` (phone) or `rail` (tablet) variant.
- `SheetContent` gained a `container` prop so sheets portal into the device screen.
- `DeviceFrame.tsx` is **prototype-only** presentation chrome (the device bezel, status bar, scaling). Never promote it.
- Everything else composes existing components: Button, ItemButton, SegmentedControl, Sheet, Switch, Input, Textarea, Progress, Skeleton, StatusBadge and EmptyState.
