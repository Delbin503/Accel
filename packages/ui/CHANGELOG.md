# Changelog — @accel/ui

All notable changes to the design system. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: semver, as defined for this design system in the [README](./README.md#versioning).

Every pull request that changes `packages/ui/` adds a line under **Unreleased** — CI checks it (`scripts/check-changelog.mjs`). Write for the people using the components: what changed for them and what they must do.

## [Unreleased]

### Added
- DonutChart `size` (`"default"` | `"sm"`): `sm` is a 96px donut that fits inside a KPI-sized card. Default unchanged (224px).
- **Tokens now come from Figma.** The "Accel — Tokens" Figma file is the source of truth; its variables are exported to `packages/ui/tokens/*.tokens.json` (W3C design-token format) and `npm run build:tokens` (Style Dictionary) generates the token block in `styles.css` and `lib/print-tokens.generated.ts`. Every token value is unchanged (verified token-by-token). If you edited token values in `styles.css` or `lib/tokens.ts` before, change them in Figma instead — hand edits inside the generated block fail `npm run lint` / CI. How-to: `packages/ui/tokens/README.md`.
- **Icon library** in Storybook (Foundations / Icons → Library): every Lucide icon Accel uses, grouped by meaning, with usage counts, click-to-copy imports, one icon per Accel concept ("Accel meanings"), and the current name for icons Lucide renamed (e.g. use `TriangleAlert`, not `AlertTriangle`). Counts are generated from the code — run `npm run icons:inventory` after adding or removing icons; groups and meanings are in `foundations/iconGroups.ts`.
- **MobileTabBar** (layout): main navigation for the mobile / tablet app — `variant="bottom"` (phone, clear of the home indicator) or `variant="rail"` (tablet, a vertical rail beside a split view). `MobileTabBarItem` takes `icon`, `label`, `active` (sets `aria-current="page"`) and an optional count `badge`.
- DateRangeBar: the custom range stops at today (`maxDate`, default today). The pickers can't go past it, typed future dates snap back to it, and the popover says so.
- Charts (Line, Bar, Area, Donut) animate only when they first appear. Changing their `data` afterwards (a date range, a site filter) updates them in place instead of replaying the draw-in animation, which made the whole page look like it reloaded.
- **PhoneField** checks the digit count for the chosen country: it takes digits only (up to the country's maximum) and, while the number is short, says how many digits are needed ("Singapore numbers have 8 digits after +65 — 6 entered."), muted while typing and red once the field loses focus. `dialCodes` adds per-country `digits` ranges and `phoneDigitRange`, `sanitizePhoneNumber` and `phoneNumberError` — forms use `phoneNumberError` to block submit.
- Sheet: `SheetContent` takes an optional `container` to portal into an element other than `<body>` (a device-preview screen, an embedded panel). No change when it's left out.
- **Banner** (shared): inline page or form message — `tone` info · success · warning · critical, `size` default · sm, optional `title`, `action` and `onDismiss`. Critical banners use `role="alert"`, the rest `role="status"`. Use it instead of hand-built tinted alert strips.

### Fixed
- Chart tooltip (`ChartTooltipContent`, used by LineChart / BarChart / AreaChart) is wider (11–16rem), keeps a gap between a series name and its value, and truncates long names with the full name on hover.
- MobileTabBar: the count badge text is 10px (`text-2xs`), up from 9px, so nothing in the mobile app is smaller than 10px.
- DateRangeBar: the custom range's **To** date now starts on today (or `maxDate`) instead of empty, comes back to today on Reset or when cleared, and still can't go past today. Leave `customTo` empty to get this; nothing else to change.

## [1.1.0] — 2026-11-16

Backwards compatible: new spacing tokens and a SectionCard prop, plus accessibility fixes. Nothing to change in your code.

### Added
- Spacing role tokens `--spacing-card` (16px), `--spacing-section` (16px), `--spacing-inline` (8px), `--spacing-page` (24px) → `p-card`, `gap-section`, `gap-inline`, `p-page`. KpiCard, DescriptionList and Toolbar use them (same values, no visual change).
- SectionCard `headingLevel` (2 | 3 | 4, default 3) to keep the page outline in order under a page `h1`.

### Fixed
- DateRangeBar preset pills and FilterDropdown options expose their selected state to screen readers (`aria-pressed`).
- Clickable KpiCards (filter toggles) announce their state with `aria-pressed`.
- Dialog and Sheet (so Modal, ConfirmDialog, DetailDrawer) return keyboard focus to whatever opened them when they close. Before, focus fell to the page body unless they were opened from a `DialogTrigger`.

## [1.0.0] — 2026-11-17

First stable version. Removes everything 0.1.0 deprecated.

### Removed (breaking)
- **Tokens and their utilities:** `sev-critical|high|medium|low` (and `*-soft`) → `severity-*`; `purple` / `purple-soft` → `violet`; `success-soft`, `warning-soft`, `info-soft` → `bg-{tone}/15`; `primary-muted` → `bg-primary/10`; the internal `--soft-alpha`. 29 tokens in all (223 → 194).
- **KpiCard:** the `accent` prop (use `tone`) and the `KpiAccent` type (use `KpiTone`).
- **Tone values** `"purple"` and `"sev-critical" | "sev-medium" | "sev-low"` on KpiCard and StatusBadge → `"violet"`, `"severity-*"`.
- **App import paths** `@/components/ui|shared|charts|custom|layout` and `@/lib/utils|formatters|…` → `@accel/ui/…` (the compatibility aliases are gone).

### Changed (breaking)
- Dialog, Sheet and Popover content default to the 13px body size (`text-base`) instead of 16px (`text-lg/6`). Text you sized explicitly is unaffected.

### Added
- Brand artwork tokens `--brand-mark`, `--brand-coin`, `--brand-coin-ink` (utilities `fill-brand-mark`, `fill-brand-coin`, `stroke-brand-coin-ink`…) and primitives `--palette-orange-450`, `--palette-orange-550`.
- Chromatic modes: every story is snapshotted in light and dark.

### Migrating
Find and replace in class strings: `-sev-` → `-severity-`, `-purple` → `-violet`, `bg-X-soft` → `bg-X/15`, `bg-primary-muted` → `bg-primary/10`; in KpiCard props, `accent=` → `tone=`. ESLint still flags the old names, so `npm run lint` lists anything missed.

## [0.1.0] — 2026-11-16

First version as a package. Everything below existed in the app before and was extracted to `packages/ui` unchanged in behaviour.

### Added
- **Tokens** (`styles.css`): three tiers (palette primitives → semantic → component), light and dark themes, WCAG AA text contrast, type scale (`text-3xs`…`text-4xl`), elevation (`shadow-raised|floating|modal`), z-index, motion, radius, media surfaces, status and severity colours. Paper palette for email/PDF in `lib/tokens.ts`.
- **Primitives** (`components/ui`): shadcn-based Button, Badge, Card, Input, Textarea, Select, Checkbox, RadioGroup, Switch, Slider, Tabs, SegmentedControl, Item / ItemButton, Table, Pagination, Dialog, Sheet, Popover, DropdownMenu, Tooltip, Command, Collapsible, Progress, Skeleton, Avatar, Label, Separator, Sidebar, Chart.
- **Composites** (`components/shared`): StatusBadge, KpiCard / KpiGrid, SectionCard, EmptyState, PageStates, FilterDropdown, FilterPanel, Toolbar / ToolbarSearch, DateRangeBar, Modal / ModalForm / ConfirmDialog, DataTable (list variant, selection, sticky header and column, keyboard rows, inline empty), DetailDrawer, DescriptionList, Stepper, ChoiceDropdown, OtpField, PhoneField, TimeSelect, ProgressRow, TruncatedText, FloatingBar, PlaybackControls, PasswordStrengthBar.
- **Charts** (`components/charts`): AreaChart, BarChart, LineChart (axes, dots, reference lines, value formatter), DonutChart.
- **Layout**: PageHeader. **Custom**: CoachMark, GuideGifModal.
- **Utilities**: `cn()`, formatters, `use-mobile`.
- **Docs**: Storybook foundations (generated token reference), usage guidelines, page patterns; 0 axe violations across all stories in both themes.

### Deprecated
Kept for in-flight pages; removed in the next **major** version.
- Tokens: `sev-*` (→ `severity-*`), `purple` (→ `violet`), `*-soft` (→ `bg-{tone}/15`), `primary-muted` (→ `bg-primary/10`).
- `KpiCard` `accent` prop and `KpiAccent` type (→ `tone`, `KpiTone`); `"purple"` / `"sev-*"` tone values on KpiCard and StatusBadge (→ `"violet"`, `"severity-*"`).
- Import paths `@/components/ui|shared|charts|custom|layout`, `@/lib/utils|formatters|…` (→ `@accel/ui/…`), resolved by compatibility aliases in the app.
