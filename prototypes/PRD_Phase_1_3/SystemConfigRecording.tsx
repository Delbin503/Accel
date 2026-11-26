import * as React from "react";
import { toast } from "sonner";
import {
  Settings,
  Users,
  Clock,
  Brain,
  Bell,
  HardDrive,
  ShieldCheck,
  Webhook,
  Building2,
  Save,
  X,
  AlertTriangle,
  TriangleAlert,
  Activity,
  Mail,
  KeyRound,
  RefreshCw,
  Video,
  Database,
  ChevronDown,
  Plus,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@accel/ui/components/ui/table";
import { Switch } from "@accel/ui/components/ui/switch";
import { Slider } from "@accel/ui/components/ui/slider";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Input } from "@accel/ui/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { EmptyState } from "@accel/ui/components/shared";
import { cn } from "@accel/ui/lib/utils";
import { useNvrDefaultsStore } from "@/stores/useNvrDefaultsStore";
import { POPUP_SEVERITIES, useAlertPopupsStore } from "@/stores/useAlertPopupsStore";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { Severity } from "@/types/detection";
import { TIMEZONES, DEFAULT_TIMEZONE } from "@/lib/timezones";
import type { UserRole } from "@/types/users";
import { RecordingSchedule } from "./RecordingSchedule";

type Section =
  | "general"
  | "user-access"
  | "sla"
  | "detection"
  | "camera-defaults"
  | "nvr-defaults"
  | "notifications"
  | "integrations"
  | "security";

const SECTIONS: { key: Section; label: string; icon: React.ElementType; description: string }[] = [
  { key: "general",          label: "General",          icon: Building2,       description: "Organization, date & time" },
  { key: "user-access",      label: "User Access",      icon: Users,           description: "Role permissions matrix" },
  { key: "sla",              label: "SLA & Escalation", icon: Clock,           description: "Response targets per severity" },
  { key: "detection",        label: "Detection Engine", icon: Brain,           description: "Confidence thresholds, models" },
  { key: "camera-defaults",  label: "Camera Defaults",  icon: Video,           description: "RTSP, codec, frame rate, recording" },
  { key: "nvr-defaults",     label: "NVR Defaults",     icon: Database,        description: "Channel cleanup, storage warnings" },
  { key: "notifications",    label: "Notifications",    icon: Bell,            description: "Default delivery channels" },
  { key: "integrations",     label: "Integrations",     icon: Webhook,         description: "Coming in a later update" },
  { key: "security",         label: "Security",         icon: ShieldCheck,     description: "Auth policy & audit" },
];

function Toggle({ checked, onChange, disabled, ...aria }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; "aria-labelledby"?: string }) {
  return (
    <Switch
      {...aria}
      disabled={disabled}
      checked={checked}
      onCheckedChange={(c) => onChange(c === true)}
    />
  );
}

function SectionCard({ title, description, action, children }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-slot="config-section-card" className="overflow-hidden rounded-xl border border-border bg-card">
      <div data-slot="config-section-card-header" className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-md font-bold text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div data-slot="config-section-card-body" className="px-5 py-4">{children}</div>
    </div>
  );
}

function PrefRow({ icon: Icon, title, description, control }: { icon?: React.ElementType; title: string; description?: string; control: React.ReactNode }) {
  // A Toggle control is named by the row title (it has no visible label of its own).
  const titleId = React.useId();
  const labelledControl =
    React.isValidElement<{ "aria-labelledby"?: string }>(control) && control.type === Toggle
      ? React.cloneElement(control, { "aria-labelledby": titleId })
      : control;
  return (
    <div data-slot="pref-row" className="flex items-start gap-3 rounded-lg border border-border bg-background px-3.5 py-3">
      {Icon && <Icon className="mt-0.5 size-4 flex-shrink-0 text-muted-foreground" />}
      <div className="min-w-0 flex-1">
        <p id={titleId} className="text-base font-semibold text-foreground">{title}</p>
        {description && <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{description}</p>}
      </div>
      <div className="flex-shrink-0">{labelledControl}</div>
    </div>
  );
}

/* ── General ─────────────────────────────────────────────────────────── */

/* Country/region timezones paired with their GMT offset for the selector. */

function GeneralSection() {
  const [orgName, setOrgName] = React.useState("Accel TRMS");
  const [orgId] = React.useState("ORG-2026-001");
  const [defaultSite, setDefaultSite] = React.useState("astra");
  const [defaultTz, setDefaultTz] = React.useState(DEFAULT_TIMEZONE);
  // Only English ships today — the picker is shown but locked.
  const language = "en";
  const [maintenanceMode, setMaintenanceMode] = React.useState(false);

  /* Date & Time (moved here from Localization). */
  const [dateFormat, setDateFormat] = React.useState("DD MMM YYYY");
  const [timeFormat, setTimeFormat] = React.useState<"12h" | "24h">("24h");
  const [weekStart, setWeekStart] = React.useState<"sun" | "mon">("mon");

  return (
    <div data-slot="general-section" className="flex flex-col gap-4">
      <SectionCard title="Organization" description="Your workspace identity.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-organization-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Organization Name</label>
            <Input id="cfg-organization-name" value={orgName} onChange={(e) => setOrgName(e.target.value)} aria-invalid={!orgName.trim()} className="h-9 text-base" />
            {!orgName.trim() && <p className="mt-1 text-xs text-severity-critical">Organization name is required.</p>}
          </div>
          <div>
            <label htmlFor="cfg-organization-id" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Organization ID</label>
            <Input id="cfg-organization-id" value={orgId} disabled className="h-9 font-mono text-base" />
          </div>
          <div>
            <label htmlFor="cfg-default-site" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Default Site</label>
            <Select value={defaultSite} onValueChange={(v) => setDefaultSite(v)}>
              <SelectTrigger id="cfg-default-site" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="astra">Astra HQ</SelectItem>
                <SelectItem value="fedex">FedEx Changi</SelectItem>
                <SelectItem value="sembawang">Sembawang Naval</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="cfg-default-timezone" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Default Timezone</label>
            <Select value={defaultTz} onValueChange={(v) => setDefaultTz(v)}>
              <SelectTrigger id="cfg-default-timezone" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="cfg-default-language" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Default Language</label>
            <Select value={language} disabled>
              <SelectTrigger id="cfg-default-language" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="zh">中文</SelectItem>
                <SelectItem value="ja">日本語</SelectItem>
                <SelectItem value="ko">한국어</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Date & Time" description="Format used across timestamps and exports.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-date-format" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Date format</label>
            <Select value={dateFormat} onValueChange={(v) => setDateFormat(v)}>
              <SelectTrigger id="cfg-date-format" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DD MMM YYYY">DD MMM YYYY</SelectItem>
                <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Time format</label>
            <SegmentedControl type="single" variant="outline" value={timeFormat} onValueChange={(next) => next && setTimeFormat(next as typeof timeFormat)}
              className="flex w-full flex-nowrap gap-1.5">
              {(["24h", "12h"] as const).map((opt) => (
                <SegmentedControlItem key={opt} value={opt}
                  className={cn(
                    "h-auto flex-1 rounded-md bg-transparent data-[state=on]:border-primary border px-3 py-2 text-sm font-semibold transition-colors",
                    timeFormat === opt ? "border-primary bg-primary/10 text-primary-ink" : "border-border text-muted-foreground hover:text-foreground"
                  )}>
                  {opt === "24h" ? "24-hour (15:30)" : "12-hour (3:30 PM)"}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Week starts on</label>
            <SegmentedControl type="single" variant="outline" value={weekStart} onValueChange={(next) => next && setWeekStart(next as typeof weekStart)}
              className="flex w-full flex-nowrap gap-1.5">
              {(["mon", "sun"] as const).map((opt) => (
                <SegmentedControlItem key={opt} value={opt}
                  className={cn(
                    "relative h-auto flex-1 rounded-md bg-transparent data-[state=on]:border-primary border px-3 py-2 text-sm font-semibold transition-colors",
                    weekStart === opt ? "border-primary bg-primary/10 text-primary-ink" : "border-border text-muted-foreground hover:text-foreground"
                  )}>
                  {opt === "mon" ? "Monday" : "Sunday"}
                  {opt === "mon" && (
                    <span className="ml-1.5 inline-flex items-center rounded-full border border-success/40 bg-success/10 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-success">
                      Default
                    </span>
                  )}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Operational Mode" description="Control how the dashboard behaves system-wide.">
        <PrefRow icon={AlertTriangle} title="Maintenance mode"
          description="Block all non-admin users from signing in. Active sessions remain until refresh."
          control={<Toggle checked={maintenanceMode} onChange={setMaintenanceMode} />} />
      </SectionCard>
    </div>
  );
}

/* ── User Access (role permissions matrix) ───────────────────────────── */

const PERMISSIONS: { key: string; label: string; description: string }[] = [
  { key: "view-live",        label: "View live monitoring",       description: "Watch live camera feeds and pin favorites." },
  { key: "view-recordings",  label: "View recordings",            description: "Browse and replay recordings across sites." },
  { key: "manage-cameras",   label: "Manage cameras & NVRs",      description: "Add, edit, delete cameras and NVR devices." },
  { key: "manage-sites",     label: "Manage sites",               description: "Create / edit / delete sites and floor plans." },
  { key: "manage-rules",     label: "Manage detection rules",     description: "Author, edit, delete rules in Rules Library." },
  { key: "manage-models",    label: "Manage models",              description: "Add, train, and deploy detection models." },
  { key: "create-cases",     label: "Create incident cases",      description: "Escalate detections into cases." },
  { key: "manage-cases",     label: "Manage all cases",           description: "Edit, reassign, and close all cases." },
  { key: "manage-users",     label: "Manage users",               description: "Invite, suspend, change roles." },
  { key: "manage-billing",   label: "Manage billing & licenses",  description: "Purchase seats, update payment method." },
  { key: "manage-config",    label: "Modify system configuration",description: "Access this page and change settings." },
  { key: "view-audit-logs",  label: "View audit logs",            description: "See all activity in Activity Logs." },
];

const DEFAULT_PERMISSIONS: Record<UserRole, Record<string, boolean>> = {
  owner: Object.fromEntries(PERMISSIONS.map((p) => [p.key, true])),
  admin: {
    "view-live": true, "view-recordings": true, "manage-cameras": true, "manage-sites": true,
    "manage-rules": true, "manage-models": true, "create-cases": true, "manage-cases": true,
    "manage-users": true, "manage-billing": false, "manage-config": false, "view-audit-logs": true,
  },
  user: {
    "view-live": true, "view-recordings": true, "manage-cameras": false, "manage-sites": false,
    "manage-rules": false, "manage-models": false, "create-cases": true, "manage-cases": false,
    "manage-users": false, "manage-billing": false, "manage-config": false, "view-audit-logs": false,
  },
};

/**
 * Permissions that are NEVER available to a given role — the toggle is
 * locked off and rendered as an em-dash so admins can't grant features
 * that role tier doesn't ship with.
 */
const LOCKED_PERMISSIONS: Record<UserRole, Set<string>> = {
  owner: new Set(),
  admin: new Set(["manage-billing", "manage-config"]),
  user: new Set([
    "manage-cameras",
    "manage-sites",
    "manage-rules",
    "manage-models",
    "manage-cases",
    "manage-users",
    "manage-billing",
    "manage-config",
    "view-audit-logs",
  ]),
};

function UserAccessSection() {
  const [matrix, setMatrix] = React.useState(DEFAULT_PERMISSIONS);

  function toggle(role: UserRole, key: string) {
    if (role === "owner") return;
    if (LOCKED_PERMISSIONS[role].has(key)) return;
    setMatrix((m) => ({ ...m, [role]: { ...m[role], [key]: !m[role][key] } }));
  }

  const ROLE_STYLES: Record<UserRole, { bg: string; text: string; label: string }> = {
    owner: { bg: "bg-success/15",   text: "text-success",      label: "Owner" },
    admin: { bg: "bg-info/15",      text: "text-info",         label: "Admin" },
    user:  { bg: "bg-secondary/15", text: "text-secondary",    label: "User" },
  };

  return (
    <div data-slot="user-access-section" className="flex flex-col gap-4">
      <SectionCard title="Role Permissions Matrix" description="Define what each role can do across all modules. Owner always has full access."
        action={<Button variant="outline" onClick={() => setMatrix(DEFAULT_PERMISSIONS)} className="gap-1.5"><RefreshCw className="size-3" />Reset</Button>}>
        <div className="overflow-x-auto">
          <Table className="w-full text-left text-base">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent border-b border-border text-2xs font-mono uppercase tracking-[0.15em] text-muted-foreground">
                <TableHead className="h-auto px-0 whitespace-normal text-current px-3 py-2.5 font-semibold">Permission</TableHead>
                {(["owner", "admin", "user"] as UserRole[]).map((r) => {
                  const rs = ROLE_STYLES[r];
                  return (
                    <TableHead key={r} className="h-auto px-0 whitespace-normal text-current w-[120px] px-3 py-2.5 text-center font-semibold">
                      <span className={cn("inline-flex items-center gap-1 rounded-full border border-current px-2 py-0.5 text-2xs font-bold uppercase tracking-wider", rs.bg, rs.text)}>
                        {rs.label}
                      </span>
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/60">
              {PERMISSIONS.map((p) => (
                <TableRow key={p.key} className="border-b-0 hover:bg-transparent">
                  <TableCell className="p-0 whitespace-normal px-3 py-3">
                    <p className="text-base font-semibold text-foreground">{p.label}</p>
                    <p className="text-xs text-muted-foreground">{p.description}</p>
                  </TableCell>
                  {(["owner", "admin", "user"] as UserRole[]).map((r) => {
                    const locked = LOCKED_PERMISSIONS[r].has(p.key);
                    const checked = !locked && (matrix[r][p.key] ?? false);
                    if (locked) {
                      return (
                        <TableCell key={r} className="p-0 whitespace-normal px-3 py-3 text-center">
                          <span
                            title={`Not available for ${r}`}
                            className="inline-flex size-5 items-center justify-center rounded border border-dashed border-border/60 text-2xs text-muted-foreground"
                          >
                            —
                          </span>
                        </TableCell>
                      );
                    }
                    return (
                      <TableCell key={r} className="p-0 whitespace-normal px-3 py-3 text-center">
                        <Checkbox checked={checked} onCheckedChange={() => toggle(r, p.key)} disabled={r === "owner"}
                          aria-label={`${p.label} for ${r}`}
                          className={cn("inline-flex size-5 items-center justify-center rounded border transition-colors",
                            checked ? "border-primary bg-primary-fill text-primary-foreground" : "border-border bg-background",
                            r === "owner" && "cursor-not-allowed opacity-60 disabled:opacity-60")} />
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Permission changes apply on the user's next sign-in. Active sessions retain existing permissions until refresh.
        </p>
      </SectionCard>
    </div>
  );
}

/* ── SLA ─────────────────────────────────────────────────────────────── */

const SEVERITY_OPTS: { key: "critical" | "medium" | "low"; label: string; bg: string; text: string; description: string }[] = [
  { key: "critical", label: "Critical", bg: "bg-severity-critical/15", text: "text-severity-critical", description: "Highest priority — immediate escalation required" },
  { key: "medium",   label: "Medium",   bg: "bg-warning/15",      text: "text-warning",      description: "Standard review — investigate within window" },
  { key: "low",      label: "Low",      bg: "bg-info/15",         text: "text-info",         description: "Lowest priority — routine triage" },
];

/* Auto-split a response target into stage durations (minutes). Resolution
 * equals the full target; acknowledge / initial action are fractions of it. */
function computeStages(total: number): StageTimes {
  return {
    acknowledge: Math.max(1, Math.round(total * 0.2)),
    initial:     Math.max(1, Math.round(total * 0.5)),
    resolution:  Math.max(1, total),
  };
}

type SevKey = "critical" | "medium" | "low";
interface StageTimes { acknowledge: number; initial: number; resolution: number }

const STAGE_DEFS: { key: keyof StageTimes; label: string; description: string }[] = [
  { key: "acknowledge", label: "Acknowledge",    description: "Time to first acknowledgement by an operator." },
  { key: "initial",     label: "Initial Action", description: "Time to take the first substantive action (assign, dispatch, investigate)." },
  { key: "resolution",  label: "Resolution",     description: "Time until the incident is fully resolved or escalated to closure." },
];

const DEFAULT_DURATIONS: Record<SevKey, number> = { critical: 5, medium: 30, low: 240 };

function fmtDuration(min: number) {
  return min < 60 ? `${min} min` : `${Math.round((min / 60) * 10) / 10} hr`;
}

/* Min ⇆ Hour conversion — values are stored canonically in minutes. */
type Unit = "min" | "hr";
const toMinutes = (value: number, unit: Unit) => (unit === "hr" ? value * 60 : value);
const fromMinutes = (min: number, unit: Unit) =>
  unit === "hr" ? Math.round((min / 60) * 100) / 100 : min;

function UnitToggle({ value, onChange, disabled }: { value: Unit; onChange: (u: Unit) => void; disabled?: boolean }) {
  return (
    <SegmentedControl type="single" size="sm" value={value} onValueChange={(next) => next && onChange(next as Unit)} disabled={disabled}
      className="flex items-center rounded-md border border-border bg-card p-0.5">
      {(["min", "hr"] as Unit[]).map((u) => (
        <SegmentedControlItem
          key={u}
          value={u}
          className={cn(
            "h-auto rounded px-2 py-1 data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none text-xs font-semibold transition-colors disabled:opacity-50",
            value === u ? "bg-primary-fill text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {u === "min" ? "Mins" : "Hours"}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

function SlaSection() {
  const [slaEnabled, setSlaEnabled] = React.useState(true);
  const [durations, setDurations] = React.useState<Record<SevKey, number>>(DEFAULT_DURATIONS);
  const [stages, setStages] = React.useState<Record<SevKey, StageTimes>>({
    critical: computeStages(DEFAULT_DURATIONS.critical),
    medium:   computeStages(DEFAULT_DURATIONS.medium),
    low:      computeStages(DEFAULT_DURATIONS.low),
  });
  const [expanded, setExpanded] = React.useState<SevKey | null>("critical");
  const [units, setUnits] = React.useState<Record<SevKey, Unit>>({ critical: "min", medium: "min", low: "min" });
  const [escalateOnMiss, setEscalateOnMiss] = React.useState(true);
  const [businessHoursOnly, setBusinessHoursOnly] = React.useState(false);
  const escalationChain: ("admin" | "owner")[] = ["admin", "owner"];

  function setDuration(key: SevKey, raw: number) {
    const total = Math.max(1, Math.min(1440, raw || 1));
    setDurations((d) => ({ ...d, [key]: total }));
    /* Filling the severity target auto-recalculates its stage breakdown. */
    setStages((s) => ({ ...s, [key]: computeStages(total) }));
  }

  function setStage(key: SevKey, stage: keyof StageTimes, raw: number) {
    setStages((s) => ({ ...s, [key]: { ...s[key], [stage]: Math.max(1, raw || 1) } }));
  }

  function resetAll() {
    setDurations(DEFAULT_DURATIONS);
    setStages({
      critical: computeStages(DEFAULT_DURATIONS.critical),
      medium:   computeStages(DEFAULT_DURATIONS.medium),
      low:      computeStages(DEFAULT_DURATIONS.low),
    });
  }

  return (
    <div data-slot="sla-section" className="flex flex-col gap-4">
      <SectionCard title="SLA Master Switch" description="Control whether SLA tracking is enforced across all incidents.">
        <PrefRow icon={Clock} title="Enable SLA tracking"
          description="Track response times for every incident. When off, incidents are not timed."
          control={<Toggle checked={slaEnabled} onChange={setSlaEnabled} />} />
      </SectionCard>

      <SectionCard
        title="Response & SLA Targets"
        description="Set the response target per severity. Expand a severity to fine-tune its Acknowledge, Initial Action and Resolution stages."
        action={<Button variant="outline" onClick={resetAll} className="gap-1.5">
          <RefreshCw className="size-3" />Reset
        </Button>}>
        <div className="space-y-2">
          {SEVERITY_OPTS.map((opt) => {
            const isOpen = expanded === opt.key;
            return (
              <div key={opt.key} className={cn("rounded-lg border border-border bg-background", !slaEnabled && "opacity-50")}>
                <div className="flex items-center gap-3 px-3.5 py-3">
                  <ItemButton
                    variant="plain"
                    disabled={!slaEnabled}
                    onClick={() => setExpanded(isOpen ? null : opt.key)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-not-allowed"
                  >
                    <ChevronDown className={cn("size-4 flex-shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                    <span className={cn("inline-flex items-center gap-1 rounded-full border border-current px-2 py-0.5 text-2xs font-bold uppercase tracking-wider", opt.bg, opt.text)}>
                      <TriangleAlert className="size-2.5" />
                      {opt.label}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-foreground">{opt.label} severity</span>
                      <span className="block text-xs text-muted-foreground">{opt.description}</span>
                    </span>
                  </ItemButton>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number" min={0} step={units[opt.key] === "hr" ? 0.5 : 1}
                      value={fromMinutes(durations[opt.key], units[opt.key])}
                      disabled={!slaEnabled}
                      onChange={(e) => setDuration(opt.key, toMinutes(Number(e.target.value), units[opt.key]))}
                      className="h-8 w-20 text-center font-mono text-base"
                    />
                    <UnitToggle
                      value={units[opt.key]}
                      disabled={!slaEnabled}
                      onChange={(u) => setUnits((prev) => ({ ...prev, [opt.key]: u }))}
                    />
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-border px-3.5 py-3">
                    <p className="mb-2 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Stage targets · auto-calculated from {fmtDuration(durations[opt.key])}, editable
                    </p>
                    <div className="space-y-2">
                      {STAGE_DEFS.map((s) => (
                        <div key={s.key} className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-foreground">{s.label}</p>
                            <p className="text-2xs leading-snug text-muted-foreground">{s.description}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number" min={0} step={units[opt.key] === "hr" ? 0.5 : 1}
                              value={fromMinutes(stages[opt.key][s.key], units[opt.key])}
                              disabled={!slaEnabled}
                              onChange={(e) => setStage(opt.key, s.key, toMinutes(Number(e.target.value), units[opt.key]))}
                              className="h-8 w-20 text-center font-mono text-base"
                            />
                            <span className="w-9 text-sm font-semibold text-muted-foreground">
                              {units[opt.key] === "hr" ? "hr" : "min"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {SEVERITY_OPTS.map((opt) => (
            <div key={opt.key} className="rounded-md border border-border bg-background px-2.5 py-2 text-center">
              <p className="text-2xs font-semibold uppercase tracking-widest text-muted-foreground">{opt.label}</p>
              <p className={cn("mt-0.5 text-md font-bold", opt.text)}>{fmtDuration(durations[opt.key])}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Escalation" description="What happens when an SLA is missed.">
        <div className="space-y-2">
          <PrefRow icon={TriangleAlert} title="Auto-escalate on SLA miss"
            description="Notify the next role in the escalation chain when a target is breached."
            control={<Toggle checked={escalateOnMiss} onChange={setEscalateOnMiss} disabled={!slaEnabled} />} />
          <PrefRow icon={Building2} title="Business-hours only"
            description="Pause SLA timers outside of configured business hours."
            control={<Toggle checked={businessHoursOnly} onChange={setBusinessHoursOnly} disabled={!slaEnabled} />} />
        </div>
        <div className="mt-4">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Escalation Chain</p>
          <div className="flex flex-wrap items-center gap-2">
            {escalationChain.map((r, i) => (
              <React.Fragment key={i}>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-sm font-semibold capitalize text-foreground">
                  {i + 1}. {r}
                </span>
                {i < escalationChain.length - 1 && <span className="text-muted-foreground">→</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Detection ───────────────────────────────────────────────────────── */

function DetectionSection() {
  const [globalConfidence, setGlobalConfidence] = React.useState(80);
  const [duplicateWindow, setDuplicateWindow] = React.useState(30);
  const [enableLowConfidence, setEnableLowConfidence] = React.useState(false);
  const [autoLogAll, setAutoLogAll] = React.useState(true);

  return (
    <div data-slot="detection-section" className="flex flex-col gap-4">
      <SectionCard title="Detection Defaults" description="Default values applied to new rules and deployments.">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Default Confidence Threshold</span>
              <span className="font-mono text-foreground">{globalConfidence}%</span>
            </label>
            <Slider min={50} max={99} step={1} value={[globalConfidence]}
              onValueChange={([n]) => setGlobalConfidence(n)}
              aria-label="Global confidence threshold"
              className="w-full" />
            <p className="mt-1 text-xs text-muted-foreground">
              Detections below this threshold are discarded unless a rule explicitly lowers it.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Duplicate suppression window
            </label>
            <div className="flex items-center gap-2">
              <Input type="number" min={0} max={3600} step={5} value={duplicateWindow}
                onChange={(e) => setDuplicateWindow(Math.max(0, Math.min(3600, Number(e.target.value))))}
                className="h-9 w-32 text-center font-mono text-base" />
              <span className="text-sm font-semibold text-muted-foreground">seconds</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Suppress repeat detections of the same event within this time window.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Detection Behavior" description="System-wide detection options.">
        <div className="space-y-2">
          <PrefRow icon={Activity} title="Capture low-confidence detections"
            description="Log detections below threshold to Activity Logs for tuning."
            control={<Toggle checked={enableLowConfidence} onChange={setEnableLowConfidence} />} />
          <PrefRow icon={HardDrive} title="Auto-log every detection"
            description="Persist every detection event to the audit log regardless of severity."
            control={<Toggle checked={autoLogAll} onChange={setAutoLogAll} />} />
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Notifications ───────────────────────────────────────────────────── */

const POPUP_ROWS: Record<Severity, { title: string; description: string }> = {
  critical: { title: "Critical alerts", description: "Highest priority — needs action now." },
  medium: { title: "Medium alerts", description: "Needs attention soon." },
  low: { title: "Low alerts", description: "Routine detections — usually fine to read later in the Detection Feed." },
};

/* Which severities pop up as a card on Live Monitoring. Applies straight
   away, like the NVR defaults: the setting lives in a store other pages read. */
function AlertPopupsCard() {
  const severities = useAlertPopupsStore((s) => s.severities);
  const setSeverity = useAlertPopupsStore((s) => s.setSeverity);
  const summary =
    severities.length === POPUP_SEVERITIES.length ? "All severities"
    : severities.length === 0 ? "No pop-ups"
    : `${severities.map((s) => POPUP_ROWS[s].title.split(" ")[0]).join(" & ")} only`;

  return (
    <SectionCard
      title="Alert Pop-ups"
      description="Which detection severities pop up on screen. Switched-off severities still reach the Detection Feed."
      action={<StatusBadge data-slot="alert-popups-summary" tone={severities.length ? "info" : "neutral"}>{summary}</StatusBadge>}
    >
      <div data-slot="alert-popups-rows" className="space-y-2">
        {POPUP_SEVERITIES.map((sev) => (
          <PrefRow
            key={sev}
            title={POPUP_ROWS[sev].title}
            description={POPUP_ROWS[sev].description}
            control={<Toggle checked={severities.includes(sev)} onChange={(on) => setSeverity(sev, on)} />}
          />
        ))}
      </div>
      {severities.length === 0 && (
        <p data-slot="alert-popups-none" className="mt-3 text-xs text-muted-foreground">
          Nothing will pop up. New detections still appear in the Detection Feed and the Live Monitoring Detections tab.
        </p>
      )}
    </SectionCard>
  );
}

/* Who hears about an incident case, by its severity. */
const CASE_RULES: { key: Severity; title: string }[] = [
  { key: "critical", title: "Critical cases" },
  { key: "medium", title: "Medium cases" },
  { key: "low", title: "Low cases" },
];

function NotificationsSection() {
  const [emailEnabled, setEmailEnabled] = React.useState(true);
  const [inAppEnabled, setInAppEnabled] = React.useState(true);
  const [caseRules, setCaseRules] = React.useState<Record<Severity, boolean>>({ critical: true, medium: true, low: true });

  return (
    <div data-slot="notifications-section" className="flex flex-col gap-4">
      <SectionCard title="Delivery Channels" description="Which channels can the system use to reach users.">
        <div data-slot="notifications-channels" className="space-y-2">
          <PrefRow icon={Mail} title="Email"
            description="Alert and transactional emails for operational notifications."
            control={<Toggle checked={emailEnabled} onChange={setEmailEnabled} />} />
          <PrefRow icon={Bell} title="In-App"
            description="Bell notifications for operational notifications."
            control={<Toggle checked={inAppEnabled} onChange={setInAppEnabled} />} />
        </div>
      </SectionCard>

      <SectionCard title="Notification Rules" description="Who gets notified when an incident case is created or updated.">
        <div data-slot="notifications-rules" className="space-y-2">
          {CASE_RULES.map((rule) => (
            <PrefRow
              key={rule.key}
              title={rule.title}
              description="Notifies the assignee, owners and admins."
              control={<Toggle checked={caseRules[rule.key]} onChange={(on) => setCaseRules((r) => ({ ...r, [rule.key]: on }))} />}
            />
          ))}
        </div>
      </SectionCard>

      <AlertPopupsCard />
    </div>
  );
}

/* ── Camera defaults ─────────────────────────────────────────────────── */

function CameraDefaultsSection() {
  const [codec, setCodec] = React.useState<"h264" | "h265">("h264");
  const [resolution, setResolution] = React.useState("1920x1080");
  const [frameRate, setFrameRate] = React.useState(15);
  /* The rates a camera actually runs at, rather than any number between 5 and
     60 — the slider implied a precision the hardware does not have. */
  const STREAM_FPS = [10, 15, 24, 25, 30, 50, 60];
  const [rtspPort, setRtspPort] = React.useState(554);

  return (
    <div data-slot="camera-defaults-section" className="flex flex-col gap-4">
      <SectionCard title="Stream Defaults" description="Applied to every newly added camera.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-codec" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Codec</label>
            <Select value={codec} onValueChange={(v) => setCodec(v as "h264" | "h265")}>
              <SelectTrigger id="cfg-codec" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="h264">H.264</SelectItem>
                <SelectItem value="h265">H.265 / HEVC</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="cfg-resolution" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resolution</label>
            <Select value={resolution} onValueChange={(v) => setResolution(v)}>
              <SelectTrigger id="cfg-resolution" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1280x720">1280x720</SelectItem>
                <SelectItem value="1920x1080">1920x1080</SelectItem>
                <SelectItem value="2560x1440">2560x1440</SelectItem>
                <SelectItem value="3840x2160">3840x2160</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="cfg-frame-rate" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Frame Rate</label>
            <Select value={String(frameRate)} onValueChange={(v) => setFrameRate(Number(v))}>
              <SelectTrigger id="cfg-frame-rate" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STREAM_FPS.map((f) => (
                  <SelectItem key={f} value={String(f)}>{f} fps</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="cfg-rtsp-port" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">RTSP Port</label>
            <Input id="cfg-rtsp-port" type="number" value={rtspPort} onChange={(e) => setRtspPort(Number(e.target.value) || 554)} className="h-9 text-base" />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Recording Schedule"
        description="How each site records — continuously, or by operation hours with standby and motion-based recording."
      >
        <RecordingSchedule />
      </SectionCard>
    </div>
  );
}

/* ── NVR defaults ────────────────────────────────────────────────────── */

const RETENTION_PRESETS = [7, 14, 30, 60, 90];

/** Where an NVR cuts a recording into a new file. "off" keeps one file per recording. */
const MAX_VIDEO_LENGTHS = [
  { value: "off", label: "Disable" },
  { value: "5", label: "5 min" },
  { value: "10", label: "10 min" },
  { value: "15", label: "15 min" },
  { value: "30", label: "30 min" },
  { value: "60", label: "1 h" },
  { value: "120", label: "2 h" },
  { value: "180", label: "3 h" },
];

function NvrDefaultsSection() {
  const [storageWarn, setStorageWarn] = React.useState(85);
  const [defaultChannelCount, setDefaultChannelCount] = React.useState(16);
  const [healthCheckInterval, setHealthCheckInterval] = React.useState(60);
  const [autoCleanupEnabled, setAutoCleanupEnabled] = React.useState(true);
  const [retentionDays, setRetentionDays] = React.useState(30);
  // Shared, because Recordings splits recordings into files by it.
  const maxVideoMinutes = useNvrDefaultsStore((st) => st.maxVideoMinutes);
  const setMaxVideoMinutes = useNvrDefaultsStore((st) => st.setMaxVideoMinutes);
  const maxVideoLength = maxVideoMinutes === null ? "off" : String(maxVideoMinutes);
  const setMaxVideoLength = (v: string) => setMaxVideoMinutes(v === "off" ? null : Number(v));
  const maxVideoLabel = MAX_VIDEO_LENGTHS.find((o) => o.value === maxVideoLength)?.label;

  return (
    <div data-slot="nvr-defaults-section" className="flex flex-col gap-4">
      <SectionCard title="Storage Alerts" description="When to flag a NVR for attention.">
        <div>
          <label className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Warning threshold</span>
            <span className="font-mono text-warning">{storageWarn}%</span>
          </label>
          <Slider min={50} max={99} step={1} value={[storageWarn]}
            onValueChange={([n]) => setStorageWarn(n)}
            aria-label="Storage warning threshold"
            className="w-full" />
        </div>
      </SectionCard>

      <SectionCard title="Cleanup Strategy" description="How a NVR reclaims space.">
        <div className="space-y-2">
          <PrefRow icon={RefreshCw} title="Automatic cleanup"
            description="Schedule age-based cleanup when storage crosses the warning threshold."
            control={<Toggle checked={autoCleanupEnabled} onChange={setAutoCleanupEnabled} />} />

          <div className={cn("rounded-lg border border-border bg-background p-3", !autoCleanupEnabled && "pointer-events-none opacity-50")}>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Remove recordings older than
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <SegmentedControl type="single" variant="outline" value={String(retentionDays)} onValueChange={(next) => next && setRetentionDays(Number(next))}
                disabled={!autoCleanupEnabled} className="contents">
              {RETENTION_PRESETS.map((d) => (
                <SegmentedControlItem
                  key={d}
                  value={String(d)}
                  className={cn(
                    "h-auto rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors data-[state=on]:border-primary data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground",
                    retentionDays === d
                      ? "border-primary bg-primary-fill text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                >
                  {d} days
                </SegmentedControlItem>
              ))}
              </SegmentedControl>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number" min={1} max={3650} step={1}
                  value={retentionDays}
                  disabled={!autoCleanupEnabled}
                  onChange={(e) => setRetentionDays(Math.max(1, Math.min(3650, Number(e.target.value) || 1)))}
                  className="h-8 w-20 text-center font-mono text-base"
                />
                <span className="text-sm font-semibold text-muted-foreground">days</span>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Age-based cleanup deletes any footage older than{" "}
              <strong className="text-foreground">{retentionDays} days</strong> on a daily schedule. This
              applies to <strong className="text-foreground">all NVR devices</strong> across every site.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Recording Files" description="How a NVR splits footage into video files.">
        <div className="max-w-sm">
          <label htmlFor="cfg-max-length-per-video" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Max. length per video</label>
          <Select value={maxVideoLength} onValueChange={setMaxVideoLength}>
            <SelectTrigger id="cfg-max-length-per-video" className="h-9 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MAX_VIDEO_LENGTHS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {maxVideoLength === "off" ? (
            <>Each recording is kept as <strong className="text-foreground">one file</strong>, however long it runs.</>
          ) : (
            <>A new file starts every <strong className="text-foreground">{maxVideoLabel}</strong>, so long recordings download and play in smaller parts.</>
          )}
        </p>
      </SectionCard>

      <SectionCard title="Hardware Defaults">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="cfg-default-channel-count" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Default channel count</label>
            <Select value={String(defaultChannelCount)} onValueChange={(v) => setDefaultChannelCount(Number(v))}>
              <SelectTrigger id="cfg-default-channel-count" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[8, 16, 32, 64].map((n) => <SelectItem key={n} value={String(n)}>{n} channels</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="cfg-health-check-every" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Health check every</label>
            <Select value={String(healthCheckInterval)} onValueChange={(v) => setHealthCheckInterval(Number(v))}>
              <SelectTrigger id="cfg-health-check-every" className="h-9 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[15, 30, 60, 120, 300].map((s) => <SelectItem key={s} value={String(s)}>{s} s</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Integrations ────────────────────────────────────────────────────── */

function IntegrationsSection() {
  return (
    <SectionCard title="Integrations">
      <EmptyState
        icon={Webhook}
        title="Integrations are on the way"
        description="Third-party connections will be available in a later update. Stay tuned."
      />
    </SectionCard>
  );
}

/* ── Security ────────────────────────────────────────────────────────── */

function SecuritySection() {
  const [require2FA, setRequire2FA] = React.useState(false);
  const [sessionTimeout, setSessionTimeout] = React.useState(480);
  const [passwordMinLength, setPasswordMinLength] = React.useState(12);
  const [passwordExpiry, setPasswordExpiry] = React.useState(90);
  const [ipAllowlist, setIpAllowlist] = React.useState(false);
  const [ipRanges, setIpRanges] = React.useState<string[]>(["10.0.0.0/8"]);
  const [ipDraft, setIpDraft] = React.useState("");

  /* Accepts a single IPv4 address or a CIDR range (e.g. 10.0.0.0/8). */
  const IP_PATTERN = /^(\d{1,3}\.){3}\d{1,3}(\/(3[0-2]|[12]?\d))?$/;
  const draft = ipDraft.trim();
  const draftValid =
    IP_PATTERN.test(draft) &&
    draft.split("/")[0].split(".").every((o) => Number(o) <= 255);
  const draftDuplicate = ipRanges.includes(draft);

  function addRange() {
    if (!draftValid || draftDuplicate) return;
    setIpRanges((prev) => [...prev, draft]);
    setIpDraft("");
  }

  return (
    <div data-slot="security-section" className="flex flex-col gap-4">
      <SectionCard title="Authentication Policy" description="Rules applied to all users.">
        <div className="space-y-2">
          <PrefRow icon={KeyRound} title="Require Two-Factor Authentication"
            description="All users must enrol in 2FA on their next sign-in."
            control={<Toggle checked={require2FA} onChange={setRequire2FA} />} />
          <div>
            <PrefRow icon={ShieldCheck} title="IP Allowlist"
              description="Restrict sign-in to listed IP ranges only."
              control={<Toggle checked={ipAllowlist} onChange={setIpAllowlist} />} />

            {ipAllowlist && (
              <div className="mt-2 rounded-lg border border-border bg-background px-3.5 py-3">
                <label htmlFor="ip-allowlist-entry" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Allowed IP addresses / ranges
                </label>
                <div className="flex gap-2">
                  <Input
                    id="ip-allowlist-entry"
                    value={ipDraft}
                    onChange={(e) => setIpDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addRange();
                      }
                    }}
                    placeholder="203.0.113.24 or 10.0.0.0/8"
                    aria-invalid={draft.length > 0 && (!draftValid || draftDuplicate)}
                    className="h-9 font-mono text-base"
                  />
                  <Button variant="outline" onClick={addRange} disabled={!draftValid || draftDuplicate}>
                    <Plus className="size-4" />
                    Add
                  </Button>
                </div>

                {draft.length > 0 && !draftValid && (
                  <p className="mt-1 text-xs text-severity-critical">Enter a valid IPv4 address or CIDR range.</p>
                )}
                {draftValid && draftDuplicate && (
                  <p className="mt-1 text-xs text-severity-critical">That range is already on the allowlist.</p>
                )}

                {ipRanges.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    No ranges added yet — nobody can sign in until you add at least one.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {ipRanges.map((range) => (
                      <li key={range}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 font-mono text-xs text-foreground">
                        {range}
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setIpRanges((prev) => prev.filter((r) => r !== range))}
                          aria-label={`Remove ${range}`}
                          className="size-auto rounded-full text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground">
                          <X className="size-3" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Session & Password" description="Account lifecycle settings.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="cfg-session-timeout-minutes" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Session Timeout (minutes)</label>
            <Input id="cfg-session-timeout-minutes" type="number" min={5} max={1440} step={5}
              value={sessionTimeout}
              onChange={(e) => setSessionTimeout(Math.max(5, Math.min(1440, Number(e.target.value))))}
              className="h-9 text-center font-mono text-base" />
          </div>
          <div>
            <label htmlFor="cfg-minimum-password-length" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Minimum Password Length</label>
            <Input id="cfg-minimum-password-length" type="number" min={8} max={64}
              value={passwordMinLength}
              onChange={(e) => setPasswordMinLength(Math.max(8, Math.min(64, Number(e.target.value))))}
              className="h-9 text-center font-mono text-base" />
          </div>
          <div>
            <label htmlFor="cfg-password-expiry-days" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Password Expiry (days)</label>
            <Input id="cfg-password-expiry-days" type="number" min={0} max={365}
              value={passwordExpiry}
              onChange={(e) => setPasswordExpiry(Math.max(0, Math.min(365, Number(e.target.value))))}
              className="h-9 text-center font-mono text-base" />
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Set password expiry to 0 to disable expiry enforcement.</p>
      </SectionCard>
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────────── */

/** Section the page opens on: the Phase 1.3 card lands on the Recording Schedule
 *  (Camera Defaults); the Phase 1 module opens on General like the real page. */
export function SystemConfigRecording({ initialSection = "camera-defaults" }: { initialSection?: Section } = {}) {
  const [section, setSection] = React.useState<Section>(initialSection);
  // Dirty from the start, and again whenever the section changes.
  const [dirty, setDirty] = React.useState(true);
  const [prevSection, setPrevSection] = React.useState(section);
  if (section !== prevSection) {
    setPrevSection(section);
    setDirty(true);
  }

  function save() {
    toast.success("System configuration saved", { description: "Changes applied across the workspace." });
    setDirty(false);
  }

  return (
    <div data-slot="system-config-recording-page" className="flex flex-col gap-4">
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>System Configuration</PageHeader.Title>
        </PageHeader.Content>
        <PageHeader.Actions>
          <Button variant="outline" onClick={() => { toast.message("Discarded local changes"); setDirty(false); }} className="gap-1.5">
            <X className="size-3.5" />
            Discard
          </Button>
          <Button onClick={save} className="gap-1.5">
            <Save className="size-3.5" />
            Save Changes
          </Button>
        </PageHeader.Actions>
      </PageHeader>

      <div data-slot="system-config-recording-page-content" className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
        <nav data-slot="system-config-recording-page-nav" className="flex flex-col gap-1 self-start rounded-xl border border-border bg-card p-1.5">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.key;
            return (
              <ItemButton key={s.key} variant="plain" selected={active} onClick={() => setSection(s.key)}
                className={cn("flex items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                  active ? "bg-primary/10 text-primary-ink" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                <Icon className={cn("mt-0.5 size-4 flex-shrink-0", active ? "text-primary-ink" : "")} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-tight">{s.label}</p>
                  <p className={cn("mt-0.5 text-2xs leading-snug", active ? "text-primary-ink" : "text-muted-foreground")}>{s.description}</p>
                </div>
              </ItemButton>
            );
          })}
          {dirty && (
            <div className="mt-1 border-t border-border pt-2">
              <p className="px-2.5 py-1 text-2xs text-warning">● Unsaved changes</p>
            </div>
          )}
        </nav>

        <div data-slot="system-config-recording-page-panel" className="min-w-0">
          {section === "general"          && <GeneralSection />}
          {section === "user-access"      && <UserAccessSection />}
          {section === "sla"              && <SlaSection />}
          {section === "detection"        && <DetectionSection />}
          {section === "camera-defaults"  && <CameraDefaultsSection />}
          {section === "nvr-defaults"     && <NvrDefaultsSection />}
          {section === "notifications"    && <NotificationsSection />}
          {section === "integrations"     && <IntegrationsSection />}
          {section === "security"         && <SecuritySection />}
        </div>
      </div>

      <span className="hidden"><Settings /></span>
    </div>
  );
}
