import React from "react";
import { createRoot } from "react-dom/client";
import accelLogo from "@/assets/accel-logo-dark.svg";
import {
  ArrowUpRight,
  Box,
  BrainCircuit,
  CirclePlay,
  ClipboardList,
  Cloud,
  LayoutGrid,
  Mail,
  PenTool,
  ScanSearch,
  Server,
  Smartphone,
  Target,
  UserPlus,
  Zap,
  type LucideIcon,
} from "lucide-react";

/* Auto-discovered prototype slugs (folders with an index.tsx). */
const modules = import.meta.glob("./**/index.tsx");
const discovered = new Set(
  Object.keys(modules)
    .map((path) => path.replace(/^\.\//, "").replace(/\/index\.tsx$/, ""))
    .filter(Boolean)
);

type ModuleDef = { name: string; slug?: string; pending?: boolean };
/* All delivered platform modules, reviewed together as one app: the index shows a
   single "Phase 1.3 dashboard" card (Phase 1 and Phase 1.3 were merged), and each module links on to the others through
   the sidebar and in-page links (see _shared/protoRoutes.ts). Listed here so their
   folders are not reported as unmapped. */
const PHASE_ONE_MODULES: ModuleDef[] = [
  { name: "Dashboard", slug: "PRD_Dashboard" },
  { name: "User Management", slug: "PRD_User_Management" },
  { name: "Profile Settings", slug: "PRD_Profile_Settings" },
  { name: "Site · Overview", slug: "PRD_Site_Management" },
  { name: "Site · Cameras", slug: "PRD_Cameras" },
  { name: "Site · NVR Devices", slug: "PRD_NVR_Devices" },
  { name: "Live Monitoring", slug: "PRD_Live_Monitoring" },
  { name: "Detection Feed", slug: "PRD_Detection_Feed" },
  { name: "Incident Cases", slug: "PRD_Incident_Cases" },
  { name: "Rules Library", slug: "PRD_Rule_Library" },
  { name: "Recordings", slug: "PRD_Recordings" },
  { name: "Model Management", slug: "PRD_Model_Management" },
  { name: "Model Deployment", slug: "PRD_Model_Deployment" },
  { name: "Run Analysis", slug: "PRD_Run_Analysis" },
  { name: "Device Health", slug: "PRD_Device_Health" },
  { name: "System Configuration", slug: "PRD_System_Configuration" },
  { name: "Activity Logs", slug: "PRD_Activity_Logs" },
  { name: "Billing / Subscription", slug: "PRD_Billing" },
];

/* Phase 1.3 cards, in review order; the Phase 1.3.3 dashboard card comes last. */
const PHASE_13_CARDS: ModuleDef[] = [
  { name: "Onboarding (Cloud)", slug: "PRD_Onboarding_Cloud" },
  { name: "Onboarding (On Premise)", slug: "PRD_Onboarding_OnPremise" },
  { name: "Invite Signup", slug: "PRD_Invite_Signup" },
  { name: "Email Templates", slug: "PRD_Email_Templates" },
  { name: "RE-ID Update", slug: "PRD_Reid_Update" },
];
/* Reviewed on their own, outside the Phase 1.3 set. */
const STANDALONE_PROTOTYPES: ModuleDef[] = [
  { name: "Interactive Demo", slug: "PRD_Interactive_Demo", pending: true },
  { name: "Quick Actions", slug: "PRD_Quick_Actions", pending: true },
];

/* Phase 2: the training-assessment lo-fi plus the Phase 1.3 prototype's
   Training Assessment module and AAR page. */
const TA_LOFI: ModuleDef = { name: "Training Assessment (lo-fi)", slug: "PRD_Training_Assessment", pending: true };
/* Phase 2: DIP — risk-scored situations in the Detection Feed. */
const DIP: ModuleDef = { name: "Detection Intelligence (DIP)", slug: "PRD_Detection_Intelligence", pending: true };
/* Phase 2: Accel Mobile — DIP alerts and incident cases on phone and tablet. */
const MOBILE: ModuleDef = { name: "Accel Mobile", slug: "PRD_Mobile", pending: true };

function has(slug?: string) {
  return !!slug && discovered.has(slug);
}

/* Slugs referenced by the Phase 1 slide or its standalone prototypes. */
const mapped = new Set<string>();
[
  ...PHASE_ONE_MODULES,
  ...PHASE_13_CARDS,
  ...STANDALONE_PROTOTYPES,
  TA_LOFI,
  DIP,
  MOBILE,
].forEach((m) => {
    if (m.slug) mapped.add(m.slug);
  });
/* The Phase 1.3 prototype is linked from its module cards, so it's not "unmapped". */
const OWN_TAB = new Set(["PRD_Phase_1_3"]);
const unmapped = [...discovered].filter((s) => !mapped.has(s) && !OWN_TAB.has(s)).sort();

/* Phase 1.3 module cards — each opens the PRD_Phase_1_3 prototype straight on its page (?p=).
   Phase 1 and Phase 1.3 are one phase now: the index lists the Phase 1 dashboard
   and these modules together under Phase 1.3.
   Customizable Dashboard, System Configuration (Recording Schedule),
   Synchronised Playback, Recordings and Video Enhancement were merged into
   Phase 1 — they open from the Phase 1 dashboard's sidebar now. The Model
   (Re-ID) and Recordings modules are in the dashboard too (its Live Monitoring
   is the Re-ID one), so they no longer get cards of their own here; the
   PRD_Phase_1_3 prototype still serves them at /reid/* and /recordings. */
const PHASE_13 = "PRD_Phase_1_3";
const AAR_PAGE = { name: "AAR", desc: "After Action Review · indoor range", path: "/aar" };
const TA_MODULE_NAME = "Training Assessment Module";
const TA_MODULE = {
  name: TA_MODULE_NAME,
  desc: "Dashboard · Model Management · Camera Defaults · External Devices · Model Deployment · Performance & Posture",
  path: "/assessment/dashboard",
};

type TabKey = "phase-1-3" | "phase-2";
const TABS: { key: TabKey; label: string }[] = [
  { key: "phase-1-3", label: "Phase 1.3" },
  { key: "phase-2", label: "Phase 2" },
];
/* Old "#phase-1" links land on Phase 1.3, which now holds everything Phase 1 had. */
const tabFromHash = (): TabKey => {
  const h = window.location.hash.slice(1);
  return TABS.some((t) => t.key === h) ? (h as TabKey) : "phase-1-3";
};

/* One icon per card, by prototype slug (or card name for the Phase 1.3 module links). */
const ICONS: Record<string, LucideIcon> = {
  PRD_Onboarding_Cloud: Cloud,
  PRD_Onboarding_OnPremise: Server,
  PRD_Invite_Signup: UserPlus,
  PRD_Interactive_Demo: CirclePlay,
  PRD_Quick_Actions: Zap,
  PRD_Email_Templates: Mail,
  PRD_Reid_Update: ScanSearch,
  PRD_Training_Assessment: PenTool,
  PRD_Detection_Intelligence: BrainCircuit,
  PRD_Mobile: Smartphone,
  [TA_MODULE_NAME]: Target,
  AAR: ClipboardList,
};
const iconFor = (key?: string): LucideIcon => (key && ICONS[key]) || Box;

/* A prototype card. `href` null → greyed "No design yet", not clickable.
   `pending` → grey, still opens: the prototype exists but its UI isn't confirmed.
   `featured` → the orange wave backdrop (the Phase 1.3.3 dashboard). */
type CardProps = { name: string; desc?: string; href: string | null; index: number; icon: LucideIcon; pending?: boolean; featured?: boolean };
function Card({ name, desc, href, index, icon: Icon, pending, featured }: CardProps) {
  const body = (
    <>
      {featured && <WaveArt />}
      <div data-slot="prototype-card-top" className="card-top">
        <span data-slot="prototype-card-icon" className="card-icon">
          <Icon size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <span data-slot="prototype-card-index" className="card-index">{String(index).padStart(2, "0")}</span>
      </div>
      <div data-slot="prototype-card-body" className="card-body">
        <div className="name">{name}</div>
        {desc && <div className="desc">{desc}</div>}
      </div>
      <div data-slot="prototype-card-meta" className="meta">
        {href ? (
          <>
            <span className="open">
              Open <ArrowUpRight size={14} strokeWidth={2.4} aria-hidden="true" />
            </span>
            {pending && <span className="tag">Not confirmed</span>}
          </>
        ) : (
          <span className="tag">No design yet</span>
        )}
      </div>
    </>
  );
  return href ? (
    <a data-slot="prototype-card" className={`card ready${pending ? " pending" : ""}${featured ? " featured" : ""}`} href={href}>
      {body}
    </a>
  ) : (
    <div data-slot="prototype-card" className="card soon">
      {body}
    </div>
  );
}

function ModuleCard({ mod, index }: { mod: ModuleDef; index: number }) {
  return <Card name={mod.name} href={has(mod.slug) ? `/${mod.slug}/` : null} index={index} icon={iconFor(mod.slug)} pending={mod.pending} />;
}

// Flowing orange ridges drawn as stacked wave lines — the backdrop of the
// dashboard card. Built once at load; pure SVG, no image asset.
const WAVE_W = 900;
const WAVE_H = 260;
const WAVE_LAYERS = [
  { base: 96, amp: 46, phase: 0.4, freq: 1.25, lines: 30, gap: 3, fill: "wave-fill-back" },
  { base: 160, amp: 38, phase: 2.2, freq: 1.6, lines: 34, gap: 3.2, fill: "wave-fill-mid" },
  { base: 220, amp: 26, phase: 4.1, freq: 2, lines: 24, gap: 2.8, fill: "wave-fill-front" },
];
function wavePath(base: number, amp: number, phase: number, freq: number) {
  const pts: string[] = [];
  for (let x = -20; x <= WAVE_W + 20; x += 10) {
    const t = (x / WAVE_W) * Math.PI * 2;
    const y = base + amp * Math.sin(t * freq + phase) + amp * 0.4 * Math.sin(t * freq * 2.3 + phase * 1.6);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
}
const WAVES = WAVE_LAYERS.map((l) => ({
  fill: l.fill,
  body: `${wavePath(l.base, l.amp, l.phase, l.freq)} L${WAVE_W + 20},${WAVE_H + 20} L-20,${WAVE_H + 20} Z`,
  lines: Array.from({ length: l.lines }, (_, i) =>
    wavePath(l.base + i * l.gap, l.amp * (1 - i * 0.01), l.phase + i * 0.03, l.freq),
  ),
}));

function WaveArt() {
  return (
    <svg data-slot="prototype-card-waves" className="waves" viewBox={`0 0 ${WAVE_W} ${WAVE_H}`} preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="wave-fill-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff7a2e" />
          <stop offset="0.18" stopColor="#8a2e08" />
          <stop offset="1" stopColor="#1a0802" />
        </linearGradient>
        <linearGradient id="wave-fill-mid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8a3d" />
          <stop offset="0.16" stopColor="#a33a0c" />
          <stop offset="1" stopColor="#120501" />
        </linearGradient>
        <linearGradient id="wave-fill-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9631f" />
          <stop offset="0.2" stopColor="#5c1f05" />
          <stop offset="1" stopColor="#0a0301" />
        </linearGradient>
        <linearGradient id="wave-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffb27a" stopOpacity="0.15" />
          <stop offset="0.5" stopColor="#ffc59a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb27a" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {WAVES.map((w) => (
        <g key={w.fill}>
          <path d={w.body} fill={`url(#${w.fill})`} />
          {w.lines.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="url(#wave-line)" strokeWidth="0.7" opacity={1 - i / w.lines.length} />
          ))}
        </g>
      ))}
    </svg>
  );
}

function Section({ title, badge, count, children }: { title: string; badge?: "P0" | "P1"; count?: string; children: React.ReactNode }) {
  return (
    <section data-slot="prototype-section" className="phase">
      <div data-slot="prototype-section-header" className="phase-head">
        <h2 className="phase-title">{title}</h2>
        {badge && <span className={`badge ${badge.toLowerCase()}`}>{badge}</span>}
        {count && <span className="count">{count}</span>}
      </div>
      <div data-slot="prototype-section-grid" className="grid">{children}</div>
    </section>
  );
}

function PrototypeIndex() {
  const [tab, setTab] = React.useState<TabKey>(tabFromHash);
  React.useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const phase13Ready = has(PHASE_13);
  const counts: Record<TabKey, number> = {
    "phase-1-3": PHASE_13_CARDS.length + 1 + STANDALONE_PROTOTYPES.length + unmapped.length,
    "phase-2": 5,
  };

  return (
    <div data-slot="prototype-index" className="wrap">
      <header data-slot="prototype-index-header" className="page">
        <div data-slot="prototype-index-topbar" className="topbar">
          <div data-slot="prototype-index-brand" className="brand">
            <img className="brand-logo" src={accelLogo} alt="Accel" />
            <span className="brand-sep" aria-hidden="true">/</span>
            <span className="brand-sub">Design prototypes</span>
          </div>
          <div data-slot="prototype-index-legend" className="legend">
            <span className="item"><span className="dot ready" /> Prototype ready</span>
            <span className="item"><span className="dot soon" /> UI not confirmed</span>
          </div>
        </div>
        <h1>Prototypes</h1>
      </header>

      <div data-slot="prototype-index-bar" className="bar">
        <nav data-slot="prototype-index-tabs" className="tabs" role="tablist" aria-label="Prototype groups">
          {TABS.map((t) => (
            <a
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              className={`tab${tab === t.key ? " on" : ""}`}
              href={`#${t.key}`}
            >
              {t.label}
              <span className="tab-count">{counts[t.key]}</span>
            </a>
          ))}
        </nav>
      </div>

      {tab === "phase-1-3" && (
        <>
          <Section title="Phase 1.3" badge="P0" count={`${PHASE_13_CARDS.length + 1} prototypes`}>
            {PHASE_13_CARDS.map((mod, i) => (
              <ModuleCard key={mod.name} mod={mod} index={i + 1} />
            ))}
            <Card
              name="Phase 1.3.3 Dashboard"
              href={has("PRD_Dashboard") ? "/PRD_Dashboard/" : null}
              index={PHASE_13_CARDS.length + 1}
              icon={LayoutGrid}
              featured
            />
          </Section>
          <Section title="Standalone prototypes" count={`${STANDALONE_PROTOTYPES.length} prototypes`}>
            {STANDALONE_PROTOTYPES.map((mod, i) => (
              <ModuleCard key={mod.name} mod={mod} index={i + 1} />
            ))}
          </Section>
          {unmapped.length > 0 && (
            <Section title="Other prototypes" count={`${unmapped.length} not yet on the roadmap`}>
              {unmapped.map((slug, i) => (
                <Card key={slug} name={slug} href={`/${slug}/`} index={i + 1} icon={Box} />
              ))}
            </Section>
          )}
          <footer data-slot="prototype-index-footer" className="note">
            The dashboard opens with every delivered module in its sidebar. Grey cards open, but their UI isn't confirmed yet.
          </footer>
        </>
      )}

      {tab === "phase-2" && (
        <>
          <Section title="Phase 2" count="4 prototypes">
            <Card name={TA_MODULE.name} href={phase13Ready ? `/${PHASE_13}/?p=${TA_MODULE.path}` : null} index={1} icon={iconFor(TA_MODULE_NAME)} pending />
            <Card name={AAR_PAGE.name} href={phase13Ready ? `/${PHASE_13}/?p=${AAR_PAGE.path}` : null} index={2} icon={iconFor("AAR")} pending />
            <ModuleCard mod={TA_LOFI} index={3} />
            <ModuleCard mod={DIP} index={4} />
          </Section>
          <Section title="Mobile" count="Phone and tablet">
            <Card name={MOBILE.name} href={has(MOBILE.slug) ? `/${MOBILE.slug}/` : null} index={1} icon={iconFor(MOBILE.slug)} pending />
          </Section>
        </>
      )}
    </div>
  );
}

const el = document.getElementById("root");
if (el) createRoot(el).render(<PrototypeIndex />);
