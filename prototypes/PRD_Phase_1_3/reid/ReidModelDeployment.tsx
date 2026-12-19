/* Model (Re-ID) Module — Model Deployment.

   Copy of src/pages/model-deployment/index.tsx for the Re-ID module, so its
   changes stay out of the app's page. Against the original:
   · models come from the Re-ID store (created in the module's Model Management)
   · a RE-ID model's "Ready to Deploy" opens the calibration drawer
     (ReidCalibration.tsx) instead of the zone modal; its Save & Deploy deploys
   · a RE-ID model needs steps to deploy, not rules
   · a RE-ID model's History drawer has a Zone map tab — the calibrated map
     each deployment runs on, with JSON / PNG export */

import * as React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useDeployRunStore } from "@/stores/useDeployRunStore";
import { toast } from "sonner";
import {
  Search,
  ChevronDown,
  ChevronRight,
  Check,
  X,
  Plus,
  Rocket,
  Cpu,
  MapPin,
  Video,
  AlertTriangle,
  Calendar,
  Trash2,
  Pause,
  Square,
  Shield,
  Crosshair,
  Eye,
  Fingerprint,
  Box,
  Radar,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@accel/ui/components/ui/tabs";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Input } from "@accel/ui/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { ToolbarSearch } from "@accel/ui/components/shared/Toolbar";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { ConfirmDialog } from "@accel/ui/components/shared/ConfirmDialog";
import { cn } from "@accel/ui/lib/utils";
import { REID_CATEGORY, isDeployable, useReidModelsStore } from "./reidModels";
import { ReidCalibrationDrawer } from "./ReidCalibration";
import { ReidZoneMapCard } from "./ReidSiteMap";
import { useReidMapsStore } from "./reidMaps";
import { seedReidDeployments } from "./reidDeployments";
import { MOCK_CAMERAS } from "@/mocks/cameras";
import {
  MOCK_DEPLOYMENTS,
  getSiteSummaries,
  getAreaSummaries,
  nextDeploymentId,
} from "@/mocks/deployments";
import type { ModelData } from "./reidModels";
import type { CameraData, BoundaryZone } from "@/types/cameras";
import { DrawZoneModal } from "@/components/app/DrawZoneModal";
import { KpiCard, KpiGrid } from "@accel/ui/components/shared/KpiCard";
import { countModelStatus, usePublishModelStatus } from "@/stores/useModelStatusStore";
import type {
  DeploymentData,
  DeploymentStatus,
  SiteSummary,
  AreaSummary,
} from "@/types/deployments";
import { ItemButton } from "@accel/ui/components/ui/item";
import { isModelUsable } from "@/lib/modelHealth";
import { DataTable, type DataTableColumn } from "@accel/ui/components/shared/DataTable";

/* ── Model icon map (subset, shared with Model Management) ───────────────── */

const MODEL_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  shield: Shield,
  crosshair: Crosshair,
  eye: Eye,
  fingerprint: Fingerprint,
  box: Box,
  radar: Radar,
};

/* ── Status pill (deployment + site + area share Online/Offline tone) ────── */

const DEP_STATUS: Record<DeploymentStatus, { bg: string; text: string; dot: string; label: string }> = {
  active:           { bg: "bg-success/15 border-success/30",         text: "text-success",       dot: "bg-success",       label: "Active" },
  paused:           { bg: "bg-warning/15 border-warning/30", text: "text-warning",   dot: "bg-warning",   label: "Paused" },
  "pending-camera": { bg: "bg-info/15 border-info/30",               text: "text-info",          dot: "bg-info",          label: "Pending" },
  stopped:          { bg: "bg-muted border-border",                  text: "text-muted-foreground", dot: "bg-muted-foreground", label: "Stopped" },
  failed:           { bg: "bg-severity-critical/15 border-severity-critical/30", text: "text-severity-critical", dot: "bg-severity-critical", label: "Failed" },
};

/* ── Model health (derived from underlying deployments) ─────────────────── */

/** A model is Online while at least one of its cameras is running, otherwise Offline. */
export type ModelHealth = "online" | "offline";

const MODEL_HEALTH_STYLES: Record<ModelHealth, { bg: string; text: string; dot: string; label: string; border: string }> = {
  online:  { bg: "bg-success/15", text: "text-success",          dot: "bg-success",          border: "border-success/40", label: "Online" },
  offline: { bg: "bg-muted",      text: "text-muted-foreground", dot: "bg-muted-foreground", border: "border-border",     label: "Offline" },
};

/** Shown in place of a status while a fresh deploy is rolling out to its cameras. */
function DeployingPill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/15 px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider text-primary-ink">
      <LoaderCircle className="size-3 animate-spin" aria-hidden />
      Deploying
    </span>
  );
}

function ModelHealthPill({ health, deploying = false }: { health: ModelHealth; deploying?: boolean }) {
  if (deploying) return <DeployingPill />;
  const s = MODEL_HEALTH_STYLES[health];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider",
        s.bg, s.border, s.text
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

function computeModelHealth(deps: DeploymentData[]): ModelHealth {
  return deps.some((d) => d.status === "active") ? "online" : "offline";
}

function StatusPill({ status, deploying = false }: { status: DeploymentStatus; deploying?: boolean }) {
  if (deploying) return <DeployingPill />;
  const s = DEP_STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider",
        s.bg, s.text
      )}
    >
      <span className={cn("size-1.5 flex-shrink-0 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

function OnlineDot({ online }: { online: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-3xs font-bold uppercase tracking-wider",
        online ? "border-success/30 bg-success/10 text-success" : "border-border bg-muted text-muted-foreground"
      )}
    >
      <span className={cn("size-1.5 flex-shrink-0 rounded-full", online ? "bg-success" : "bg-muted-foreground")} />
      {online ? "Online" : "Offline"}
    </span>
  );
}

/* ─── Column shell ───────────────────────────────────────────────────────── */

function WizardColumn({
  title,
  description,
  count,
  countTotal,
  search,
  onSearchChange,
  searchPlaceholder,
  children,
}: {
  title: string;
  description: string;
  count: number;
  countTotal?: number;
  search: string;
  onSearchChange: (v: string) => void;
  searchPlaceholder: string;
  children: React.ReactNode;
}) {
  const isSelected = count > 0;
  return (
    <div data-slot="wizard-column" className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div data-slot="wizard-column-header" className="flex-shrink-0 space-y-2 border-b border-border px-4 py-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-md font-bold text-foreground">{title}</h3>
          <span
            className={cn(
              "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold tabular-nums",
              isSelected ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"
            )}
          >
            {count}
            {countTotal !== undefined && (
              <span className="ml-0.5 text-3xs font-semibold opacity-70">/{countTotal}</span>
            )}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">{description}</p>
        <ToolbarSearch value={search} onChange={onSearchChange} placeholder={searchPlaceholder} className="sm:w-full" />
      </div>
      <div data-slot="wizard-column-list" className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {children}
      </div>
    </div>
  );
}

/* ─── Card components ────────────────────────────────────────────────────── */

function ModelCard({
  model,
  selected,
  onClick,
}: {
  model: ModelData;
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = MODEL_ICON_MAP[model.iconKey] ?? Shield;
  return (
    <ItemButton variant="plain" data-slot="model-card"
      onClick={onClick}
      className={cn(
        "block items-stretch gap-0 text-inherit", "w-full rounded-xl border px-3.5 py-3 text-left transition-all",
        selected ? "border-primary/60 bg-primary/[0.06]" : "border-border bg-background hover:border-primary/30 hover:bg-muted/30"
      )}
    >
      <div className="mb-2 flex items-start gap-2.5">
        <div className={cn(
          "flex size-8 flex-shrink-0 items-center justify-center rounded-lg border",
          selected ? "border-primary/40 bg-primary/10" : "border-border bg-muted"
        )}>
          <Icon className={cn("size-4", selected ? "text-primary-ink" : "text-muted-foreground")} />
        </div>
        <div className="min-w-0 flex-1">
          <TruncatedText text={model.name} className={cn("text-base font-bold", selected ? "text-primary-ink" : "text-foreground")} />
          <TruncatedText text={model.description} className="line-clamp-2 text-xs text-muted-foreground" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-2xs font-semibold text-success">
          {model.sequenceIds.length} Steps
        </span>
        {model.category === REID_CATEGORY ? (
          <span className="rounded-full border border-violet/40 bg-violet/10 px-2 py-0.5 text-2xs font-semibold text-violet">
            RE-ID · calibrates on deploy
          </span>
        ) : (
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-2xs font-semibold text-primary-ink">
            {model.attachedRuleIds.length} Rules
          </span>
        )}
      </div>
    </ItemButton>
  );
}

function SiteCard({
  site,
  selected,
  onClick,
}: {
  site: SiteSummary;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <ItemButton variant="plain" data-slot="site-card"
      onClick={onClick}
      className={cn(
        "block items-stretch gap-0 text-inherit", "w-full rounded-xl border px-3.5 py-3 text-left transition-all",
        selected ? "border-primary/60 bg-primary/[0.06]" : "border-border bg-background hover:border-primary/30 hover:bg-muted/30"
      )}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <TruncatedText text={site.siteName} className={cn("text-base font-bold", selected ? "text-primary-ink" : "text-foreground")} />
          <p className="font-mono text-2xs text-muted-foreground">{site.siteId}</p>
        </div>
        <OnlineDot online={site.status === "online"} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CountMini label="Areas" value={site.areaCount} tone="default" />
        <CountMini label="Cameras" value={site.cameraCount} tone="success" />
        <CountMini label="Deployed" value={site.deployedCount} tone="info" />
      </div>
    </ItemButton>
  );
}

function AreaCard({
  area,
  selected,
  onToggle,
}: {
  area: AreaSummary;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <ItemButton variant="plain" data-slot="area-card"
      onClick={onToggle}
      className={cn(
        "block items-stretch gap-0 text-inherit", "w-full rounded-xl border px-3.5 py-3 text-left transition-all",
        selected ? "border-primary/60 bg-primary/[0.06]" : "border-border bg-background hover:border-primary/30 hover:bg-muted/30"
      )}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <CheckboxBox checked={selected} />
          <TruncatedText text={area.areaName} className={cn("text-base font-bold", selected ? "text-primary-ink" : "text-foreground")} />
        </div>
        <OnlineDot online={area.status === "online"} />
      </div>
      <div className="grid grid-cols-2 gap-2 pl-7">
        <CountMini label="Cameras" value={area.cameraCount} tone="success" />
        <CountMini label="Deployed" value={area.deployedCount} tone="info" />
      </div>
    </ItemButton>
  );
}

function CameraCard({
  camera,
  selected,
  onToggle,
}: {
  camera: CameraData;
  selected: boolean;
  onToggle: () => void;
}) {
  const online = camera.status === "online";
  return (
    <ItemButton variant="plain" data-slot="camera-card"
      onClick={onToggle}
      className={cn(
        "block items-stretch gap-0 text-inherit", "w-full rounded-xl border px-3.5 py-3 text-left transition-all",
        selected ? "border-primary/60 bg-primary/[0.06]" : "border-border bg-background hover:border-primary/30 hover:bg-muted/30"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <CheckboxBox checked={selected} />
          <div className="min-w-0">
            <TruncatedText text={camera.name} className={cn("text-sm font-semibold", selected ? "text-primary-ink" : "text-foreground")} />
            <p className="font-mono text-2xs text-muted-foreground">{camera.id} · {camera.areaName}</p>
          </div>
        </div>
        <OnlineDot online={online} />
      </div>
      {!camera.nvrId && (
        <div className="mt-2 flex items-center gap-1.5 rounded-md border border-warning/30 bg-warning/[0.06] px-2 py-1 text-2xs text-warning">
          <AlertTriangle className="size-3" />
          No NVR — events will have no footage
        </div>
      )}
    </ItemButton>
  );
}

/* ── Tiny atoms ──────────────────────────────────────────────────────────── */

function CountMini({ label, value, tone }: { label: string; value: number; tone: "default" | "success" | "info" }) {
  const tones = {
    default: "text-foreground",
    success: "text-success",
    info: "text-info",
  };
  return (
    <div className="flex flex-col">
      <span className={cn("text-md font-bold leading-none", tones[tone])}>{value}</span>
      <span className="mt-0.5 text-2xs text-muted-foreground">{label}</span>
    </div>
  );
}

function CheckboxBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        "flex size-4 flex-shrink-0 items-center justify-center rounded border-2 transition-all",
        checked ? "border-primary bg-primary" : "border-border bg-background"
      )}
    >
      {checked && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
    </span>
  );
}

/* ─── Summary bar (sticky bottom of wizard) ──────────────────────────────── */

function SummaryBar({
  model,
  site,
  selectedAreas,
  selectedCameras,
  canDeploy,
  onDeploy,
}: {
  model: ModelData | null;
  site: SiteSummary | null;
  selectedAreas: AreaSummary[];
  selectedCameras: CameraData[];
  canDeploy: boolean;
  onDeploy: () => void;
}) {
  // Wraps rather than a rigid grid — at narrow widths the deploy button drops
  // to a second row instead of crushing the summary fields.
  return (
    <div data-slot="summary-bar" className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-card px-5 py-3.5">
      <SummaryField label="Model" value={model?.name ?? null} placeholder="-" className="min-w-[104px] flex-[1.4]" />
      <SummaryField label="Site" value={site?.siteName ?? null} placeholder="-" className="min-w-[104px] flex-[1.4]" />
      <SummaryField
        label="Areas"
        value={selectedAreas.length > 0 ? selectedAreas.map((a) => a.areaName).join(", ") : null}
        count={selectedAreas.length}
        placeholder="-"
        className="min-w-[76px] flex-1"
      />
      <SummaryField
        label="Cameras"
        value={selectedCameras.length > 0 ? `${selectedCameras.length} selected` : null}
        count={selectedCameras.length}
        placeholder="-"
        className="min-w-[86px] flex-1"
      />
      <Button size="lg" onClick={onDeploy} disabled={!canDeploy} className="ml-auto gap-2">
        <Rocket className="size-4" />
        Ready to Deploy
      </Button>
    </div>
  );
}

function SummaryField({
  label,
  value,
  count,
  placeholder,
  className,
}: {
  label: string;
  value: string | null;
  count?: number;
  placeholder: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-0.5 flex min-w-0 items-center gap-1.5">
        <span className="truncate font-mono text-3xs uppercase tracking-widest text-muted-foreground">{label}</span>
        {count !== undefined && (
          <span className={cn(
            "inline-flex h-4 min-w-4 flex-shrink-0 items-center justify-center rounded-full px-1 text-3xs font-bold tabular-nums",
            count > 0 ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground"
          )}>
            {count}
          </span>
        )}
      </div>
      <TruncatedText text={value ?? placeholder} className={cn("text-base font-semibold", value ? "text-foreground" : "text-muted-foreground")} />
    </div>
  );
}

/* ─── Deploy wizard ──────────────────────────────────────────────────────── */

/* ─── Forced data-states (loading / empty / error) ───────────────────────── */

export type DeployForcedState = "normal" | "loading" | "empty" | "error";

function SkeletonCol() {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex-shrink-0 space-y-2 border-b border-border px-4 py-4">
        <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
      </div>
      <div className="min-h-0 flex-1 space-y-2 p-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}

function DeployWizardSkeleton() {
  return (
    <div data-slot="deploy-wizard-skeleton" className="flex h-[calc(100vh-12rem)] min-h-[640px] flex-col gap-4">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <SkeletonCol key={i} />)}
      </div>
    </div>
  );
}

function HistorySkeleton() {
  return (
    <div data-slot="history-skeleton" className="flex flex-col gap-4">
      <KpiGrid cols={5}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-[120px] animate-pulse rounded-xl bg-muted" />
        ))}
      </KpiGrid>
      <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

function ContentError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div data-slot="content-error" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-severity-critical/30 bg-severity-critical/[0.05] py-20 text-muted-foreground">
      <AlertTriangle className="size-8 text-severity-critical" />
      <p className="text-sm text-foreground">Couldn't load deployments.</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

function HistoryEmpty() {
  return (
    <div data-slot="history-empty" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-24 text-muted-foreground">
      <Cpu className="size-10 opacity-30" />
      <p className="text-sm font-medium text-foreground">No models deployed yet</p>
      <p className="text-sm">Deploy a validated model to cameras from the Deploy tab to see it here.</p>
    </div>
  );
}

/* Empty model column — no validated models exist to deploy. */
function ModelColumnEmpty() {
  const navigate = useNavigate();
  return (
    <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-3 px-3 text-center text-muted-foreground">
      <Cpu className="size-7 opacity-30" />
      <p className="text-sm">Create a model in the Model Management to continue.</p>
      <Button size="sm" className="gap-1.5" onClick={() => navigate("/models")}>
        <Plus className="size-4" />
        Create Model
      </Button>
    </div>
  );
}

export function DeployWizard({
  onCommit,
  forcedState = "normal",
  onRetry,
}: {
  onCommit: (records: DeploymentData[]) => void;
  onShowHistory?: () => void;
  forcedState?: DeployForcedState;
  onRetry?: () => void;
}) {
  const [modelSearch, setModelSearch] = React.useState("");
  const [siteSearch, setSiteSearch] = React.useState("");
  const [areaSearch, setAreaSearch] = React.useState("");
  const [cameraSearch, setCameraSearch] = React.useState("");

  const [modelId, setModelId] = React.useState<string | null>(null);
  // ── Pre-fill from Camera Drawer "Deploy Model" navigation ────────────
  // location.state.prefill = { siteId, areaId, cameraId, ... }
  const location = useLocation();
  const prefill = (location.state as { prefill?: { siteId?: string; areaId?: string; cameraId?: string } } | null)?.prefill;
  const [siteId, setSiteId] = React.useState<string | null>(() => prefill?.siteId || null);
  const [areaIds, setAreaIds] = React.useState<string[]>(() => (prefill?.areaId ? [prefill.areaId] : []));
  const [cameraIds, setCameraIds] = React.useState<string[]>(() => (prefill?.cameraId ? [prefill.cameraId] : []));

  const [confirmOpen, setConfirmOpen] = React.useState(false);
  /* A Re-ID deployment waiting on the confirm modal: its calibrated zones, and
     the step that saves its Re-ID maps once Deploy is pressed. */
  const [pendingReid, setPendingReid] = React.useState<{ zones: Record<string, BoundaryZone[]>; commit: () => void } | null>(null);
  /* "Ready to Deploy" opens the zone step first; Next advances to the confirm modal. */
  const [zoneStepOpen, setZoneStepOpen] = React.useState(false);
  /* Zones are per-camera; the picker in the zone step switches which one is edited. */
  const [zonesByCamera, setZonesByCamera] = React.useState<Record<string, BoundaryZone[]>>({});
  const [activeZoneCameraId, setActiveZoneCameraId] = React.useState<string | null>(null);
  /* Re-ID models calibrate each camera in a drawer instead of drawing zones. */
  const [calibrating, setCalibrating] = React.useState(false);
  const models = useReidModelsStore((s) => s.models);

  React.useEffect(() => {
    if (!prefill) return;
    // Clear the state so a refresh doesn't re-apply
    window.history.replaceState({}, document.title);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* — Derived data — */

  // A model with a step that failed its model check (Error) isn't offered at all.
  const availableModels = models.filter((m) => isDeployable(m) && isModelUsable(m));

  const allSites = React.useMemo(() => getSiteSummaries(), []);
  const allAreas = React.useMemo(() => (siteId ? getAreaSummaries(siteId) : []), [siteId]);
  const allCamerasForAreas = React.useMemo(() => {
    if (areaIds.length === 0) return [];
    return MOCK_CAMERAS.filter((c) => areaIds.includes(c.areaId));
  }, [areaIds]);

  /* — Search-filtered views — */

  const filteredModels = availableModels.filter((m) => {
    const q = modelSearch.toLowerCase();
    return !q || m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
  });
  const filteredSites = allSites.filter((s) => {
    const q = siteSearch.toLowerCase();
    return !q || s.siteName.toLowerCase().includes(q) || s.siteId.toLowerCase().includes(q);
  });
  const filteredAreas = allAreas.filter((a) => {
    const q = areaSearch.toLowerCase();
    return !q || a.areaName.toLowerCase().includes(q);
  });
  const filteredCameras = allCamerasForAreas.filter((c) => {
    const q = cameraSearch.toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
  });

  /* — Selection state — */

  const selectedModel = models.find((m) => m.id === modelId) ?? null;
  const selectedSite = allSites.find((s) => s.siteId === siteId) ?? null;
  const selectedAreas = allAreas.filter((a) => areaIds.includes(a.areaId));
  const selectedCameras = MOCK_CAMERAS.filter((c) => cameraIds.includes(c.id));

  const canDeploy = !!selectedModel && isModelUsable(selectedModel) && !!selectedSite && areaIds.length > 0 && cameraIds.length > 0;

  /* — Handlers (resetting downstream selection on upstream change) — */

  function pickModel(id: string) {
    const next = id === modelId ? null : id;
    setModelId(next);
  }
  function pickSite(id: string) {
    if (id === siteId) {
      setSiteId(null);
      setAreaIds([]);
      setCameraIds([]);
    } else {
      setSiteId(id);
      setAreaIds([]);
      setCameraIds([]);
    }
  }
  function toggleArea(id: string) {
    setAreaIds((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      // Drop cameras whose area is no longer selected
      setCameraIds((c) => c.filter((cid) => {
        const cam = MOCK_CAMERAS.find((mc) => mc.id === cid);
        return cam && next.includes(cam.areaId);
      }));
      return next;
    });
  }
  function toggleCamera(id: string) {
    setCameraIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  /* — Detection-zone step — */

  const activeZoneCamera = selectedCameras.find((c) => c.id === activeZoneCameraId) ?? null;
  const activeZones = activeZoneCameraId ? zonesByCamera[activeZoneCameraId] ?? [] : [];
  const camerasWithZones = selectedCameras.filter((c) => (zonesByCamera[c.id] ?? []).length > 0).length;
  const zoneCount = selectedCameras.reduce((n, c) => n + (zonesByCamera[c.id] ?? []).length, 0);

  function openZoneStep() {
    if (selectedModel?.category === REID_CATEGORY) {
      setCalibrating(true);
      return;
    }
    // Default to the first selected camera, or keep the previous one if still selected.
    setActiveZoneCameraId((cur) =>
      cur && selectedCameras.some((c) => c.id === cur) ? cur : selectedCameras[0]?.id ?? null
    );
    setZoneStepOpen(true);
  }

  function patchActiveZones(fn: (zones: BoundaryZone[]) => BoundaryZone[]) {
    if (!activeZoneCameraId) return;
    setZonesByCamera((m) => ({ ...m, [activeZoneCameraId]: fn(m[activeZoneCameraId] ?? []) }));
  }

  function applyZonesToAllCameras() {
    if (!activeZoneCameraId) return;
    const source = zonesByCamera[activeZoneCameraId] ?? [];
    setZonesByCamera(() =>
      Object.fromEntries(
        selectedCameras.map((c) => [
          c.id,
          // Fresh ids per camera so later edits on one don't collide with another.
          source.map((z, i) => ({ ...z, id: `${c.id}-z${i + 1}` })),
        ])
      )
    );
    toast.success(`Zones applied to ${selectedCameras.length} cameras`, {
      description: `${source.length} zone${source.length === 1 ? "" : "s"} copied from ${activeZoneCamera?.name}.`,
    });
  }

  function commitDeploy(zones: Record<string, BoundaryZone[]> = zonesByCamera) {
    if (!canDeploy || !selectedModel || !selectedSite) return;
    // Simulated edge failure — surfaced as a toast, not a page state.
    if (selectedModel.id === "Mdl_002") {
      toast.error("Deployment failed", {
        description:
          "Edge agent rejected the model bundle — checksum mismatch on some cameras. Rolled back to the previously active model.",
      });
      setConfirmOpen(false);
      return;
    }
    const now = new Date();
    const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const dStr = `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}, ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const records: DeploymentData[] = selectedCameras.map((cam) => ({
      id: nextDeploymentId(),
      modelId: selectedModel.id,
      modelName: selectedModel.name,
      cameraId: cam.id,
      cameraName: cam.name,
      siteId: selectedSite.siteId,
      siteName: selectedSite.siteName,
      areaId: cam.areaId,
      areaName: cam.areaName,
      status: cam.status === "online" ? "active" : "pending-camera",
      deployedBy: "Delbin Arkar",
      deployedAt: now.toISOString(),
      deployedAtDisplay: dStr,
      lastValidationRunId: "ANY_001",
      stoppedAt: null,
      stoppedAtDisplay: null,
      eventCount: 0,
      confidence: selectedModel.defaultConfidence,
      zones: zones[cam.id] ?? [],
    }));
    onCommit(records);
    // Reset for next deploy
    setModelId(null);
    setSiteId(null);
    setAreaIds([]);
    setCameraIds([]);
    setZonesByCamera({});
    setActiveZoneCameraId(null);
    setCalibrating(false);
    setConfirmOpen(false);
  }

  if (forcedState === "loading") return <DeployWizardSkeleton />;
  if (forcedState === "error") return <ContentError onRetry={onRetry} />;

  const isEmpty = forcedState === "empty";

  return (
    <div data-slot="deploy-wizard" className="flex h-[calc(100vh-12rem)] min-h-[640px] flex-col gap-4">

      {/* 4 columns */}
      <div data-slot="deploy-wizard-columns" className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-4">

        <WizardColumn
          title="Model"
          description="Choose your AI model"
          count={modelId ? 1 : 0}
          search={modelSearch}
          onSearchChange={setModelSearch}
          searchPlaceholder="Search model"
        >
          {isEmpty ? (
            <ModelColumnEmpty />
          ) : filteredModels.length === 0 ? (
            <EmptyState icon={<Cpu className="size-7 opacity-30" />} text="No deployable models" />
          ) : (
            filteredModels.map((m) => (
              <ModelCard key={m.id} model={m} selected={modelId === m.id} onClick={() => pickModel(m.id)} />
            ))
          )}
        </WizardColumn>

        <WizardColumn
          title="Site"
          description="Choose your deployment site"
          count={siteId ? 1 : 0}
          search={siteSearch}
          onSearchChange={setSiteSearch}
          searchPlaceholder="Search site"
        >
          {filteredSites.length === 0 ? (
            <EmptyState icon={<MapPin className="size-7 opacity-30" />} text="No matching sites" />
          ) : (
            filteredSites.map((s) => (
              <SiteCard key={s.siteId} site={s} selected={siteId === s.siteId} onClick={() => pickSite(s.siteId)} />
            ))
          )}
        </WizardColumn>

        <WizardColumn
          title="Area"
          description="Pick one or more areas"
          count={areaIds.length}
          countTotal={siteId ? allAreas.length : undefined}
          search={areaSearch}
          onSearchChange={setAreaSearch}
          searchPlaceholder="Search area"
        >
          {!siteId ? (
            <EmptyState icon={<MapPin className="size-7 opacity-30" />} text="Pick a site first" />
          ) : filteredAreas.length === 0 ? (
            <EmptyState icon={<MapPin className="size-7 opacity-30" />} text="No areas at this site" />
          ) : (
            filteredAreas.map((a) => (
              <AreaCard key={a.areaId} area={a} selected={areaIds.includes(a.areaId)} onToggle={() => toggleArea(a.areaId)} />
            ))
          )}
        </WizardColumn>

        <WizardColumn
          title="Camera"
          description="Pick one or more cameras"
          count={cameraIds.length}
          countTotal={areaIds.length > 0 ? allCamerasForAreas.length : undefined}
          search={cameraSearch}
          onSearchChange={setCameraSearch}
          searchPlaceholder="Search camera"
        >
          {areaIds.length === 0 ? (
            <EmptyState icon={<Video className="size-7 opacity-30" />} text="Pick at least one area first" />
          ) : filteredCameras.length === 0 ? (
            <EmptyState icon={<Video className="size-7 opacity-30" />} text="No cameras in selected areas" />
          ) : (
            filteredCameras.map((c) => (
              <CameraCard key={c.id} camera={c} selected={cameraIds.includes(c.id)} onToggle={() => toggleCamera(c.id)} />
            ))
          )}
        </WizardColumn>
      </div>

      {/* Summary bar */}
      <SummaryBar
        model={selectedModel}
        site={selectedSite}
        selectedAreas={selectedAreas}
        selectedCameras={selectedCameras}
        canDeploy={canDeploy}
        onDeploy={openZoneStep}
      />

      {/* Step 1 — draw the detection zones this deployment should watch */}
      <DrawZoneModal
        open={zoneStepOpen}
        cameraName={activeZoneCamera?.name ?? ""}
        title="Set Detection Zones"
        subtitle={
          <>
            Draw the areas <strong className="text-foreground">{selectedModel?.name}</strong> should
            watch on <strong className="text-foreground">{activeZoneCamera?.name}</strong>. Each
            camera keeps its own zones.
          </>
        }
        existingZones={activeZones}
        onClose={() => setZoneStepOpen(false)}
        onSave={(label, box) =>
          patchActiveZones((z) => [
            ...z,
            { id: `zone-${z.length + 1}-${Math.random().toString(36).slice(2, 5)}`, label, box },
          ])
        }
        onUpdateZone={(zoneId, label) =>
          patchActiveZones((z) => z.map((x) => (x.id === zoneId ? { ...x, label } : x)))
        }
        onRemoveZone={(zoneId) => patchActiveZones((z) => z.filter((x) => x.id !== zoneId))}
        onUpdateZoneBox={(zoneId, box) =>
          patchActiveZones((z) => z.map((x) => (x.id === zoneId ? { ...x, box } : x)))
        }
        cameraPicker={{
          cameras: selectedCameras.map((c) => ({
            id: c.id,
            name: c.name,
            zoneCount: (zonesByCamera[c.id] ?? []).length,
          })),
          activeId: activeZoneCameraId ?? "",
          onChange: setActiveZoneCameraId,
        }}
        applyToAll={{ onClick: applyZonesToAllCameras, disabled: activeZones.length === 0 }}
        primaryAction={{
          label: "Next",
          onClick: () => { setZoneStepOpen(false); setConfirmOpen(true); },
          // At least one camera must have zones; the rest can stay whole-frame.
          disabled: camerasWithZones === 0,
        }}
        skipAction={{
          // Skipping deploys against the whole frame rather than a drawn zone.
          label: "Skip",
          onClick: () => { setZonesByCamera({}); setZoneStepOpen(false); setConfirmOpen(true); },
        }}
      />

      {/* Confirm modal — also the last step of a Re-ID deployment, after the site map */}
      <DeployConfirmModal
        open={confirmOpen}
        model={selectedModel}
        site={selectedSite}
        areas={selectedAreas}
        cameras={selectedCameras}
        camerasWithZones={pendingReid ? Object.values(pendingReid.zones).filter((z) => z.length > 0).length : camerasWithZones}
        zoneCount={pendingReid ? Object.values(pendingReid.zones).reduce((n, z) => n + z.length, 0) : zoneCount}
        onClose={() => { setConfirmOpen(false); setPendingReid(null); }}
        onConfirm={() => {
          if (pendingReid) {
            pendingReid.commit();
            commitDeploy(pendingReid.zones);
            setPendingReid(null);
          } else commitDeploy();
        }}
      />

      {/* Re-ID — per-camera calibration; keyed so a new selection starts fresh. */}
      <ReidCalibrationDrawer
        key={`${modelId}:${cameraIds.join(",")}`}
        open={calibrating && !!selectedModel && !!selectedSite}
        model={selectedModel ?? null}
        siteName={selectedSite?.siteName ?? ""}
        cameras={selectedCameras}
        onClose={() => setCalibrating(false)}
        onConfirm={(zones, commit) => { setPendingReid({ zones, commit }); setConfirmOpen(true); }}
      />
    </div>
  );
}

/* ─── Deployment confirm modal ───────────────────────────────────────────── */

/**
 * Final review before deployment records are written. Extracted from the
 * wizard so it can be mounted on its own (the modal gallery does exactly that).
 */
export function DeployConfirmModal({
  open,
  model,
  site,
  areas,
  cameras,
  camerasWithZones,
  zoneCount = camerasWithZones,
  onClose,
  onConfirm,
}: {
  open: boolean;
  model: ModelData | null;
  site: SiteSummary | null;
  areas: AreaSummary[];
  cameras: CameraData[];
  camerasWithZones: number;
  /** Zones drawn across all selected cameras — a camera can carry several. */
  zoneCount?: number;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const selectedModel = model;
  const selectedSite = site;
  const selectedAreas = areas;
  const selectedCameras = cameras;

  return (
      <Modal open={open} onOpenChange={(v) => !v && onClose()}>
        <ModalContent size="lg">
          <ModalHeader
            title="Confirm Deployment"
            description={<>Creating {selectedCameras.length} deployment record{selectedCameras.length === 1 ? "" : "s"}.</>}
            icon={Rocket}
          />
          {selectedModel && selectedSite && (
            <ModalBody className="space-y-3">
              <KvRow label="Model" value={selectedModel.name} />
              <KvRow label="Site" value={selectedSite.siteName} />
              <KvRow label="Areas" value={`${selectedAreas.length} (${selectedAreas.map((a) => a.areaName).join(", ")})`} />
              <KvRow label="Cameras" value={`${selectedCameras.length} selected`} />
              <KvRow
                label="Detection zones"
                value={
                  camerasWithZones === 0
                    ? "Whole frame (no zones drawn)"
                    : `${zoneCount} zone${zoneCount === 1 ? "" : "s"} across ${camerasWithZones} camera${camerasWithZones === 1 ? "" : "s"}`
                }
              />
              {selectedCameras.some((c) => c.status !== "online") && (
                <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/[0.06] px-3 py-2 text-xs text-muted-foreground">
                  <AlertTriangle className="size-3.5 flex-shrink-0 text-warning" />
                  Some cameras are offline. Those deployments will queue as "Pending" and auto-resume on reconnect.
                </div>
              )}
            </ModalBody>
          )}
          <ModalFooter>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={onConfirm} className="gap-1.5">
              <Rocket className="size-3.5" />
              Deploy {selectedCameras.length} Camera{selectedCameras.length === 1 ? "" : "s"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
  );
}

function KvRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/40 pb-2 last:border-0 last:pb-0">
      <span className="font-mono text-3xs uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center text-muted-foreground">
      {icon}
      <p className="text-sm">{text}</p>
    </div>
  );
}

/* ─── History view ───────────────────────────────────────────────────────── */


export interface ModelAggregate {
  modelId: string;
  modelName: string;
  totalCameras: number;
  active: number;
  paused: number;
  failed: number;
  totalEvents: number;
  health: ModelHealth;
  deployments: DeploymentData[];
  /** Deployment ids still rolling out — their rows (and the model) show "Deploying". */
  deployingIds?: ReadonlySet<string>;
  /** True while any of the model's deployments is still rolling out. */
  deploying?: boolean;
}

function HistoryView({
  deployments,
  deployingIds,
  forcedState = "normal",
  onRetry,
}: {
  deployments: DeploymentData[];
  deployingIds?: ReadonlySet<string>;
  forcedState?: DeployForcedState;
  onRetry?: () => void;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = React.useState("");
  const [healthFilter, setHealthFilter] = React.useState<ModelHealth | "all">("all");
  const [drawerModelId, setDrawerModelId] = React.useState<string | null>(null);

  /* Aggregate deployments by modelId */
  const models = React.useMemo<ModelAggregate[]>(() => {
    const map = new Map<string, ModelAggregate>();
    for (const d of deployments) {
      let bucket = map.get(d.modelId);
      if (!bucket) {
        bucket = {
          modelId: d.modelId,
          modelName: d.modelName,
          totalCameras: 0,
          active: 0,
          paused: 0,
          failed: 0,
          totalEvents: 0,
          health: "offline",
          deployments: [],
        };
        map.set(d.modelId, bucket);
      }
      bucket.totalCameras++;
      bucket.totalEvents += d.eventCount;
      if (d.status === "active") bucket.active++;
      else if (d.status === "paused") bucket.paused++;
      else if (d.status === "failed") bucket.failed++;
      bucket.deployments.push(d);
    }
    for (const b of map.values()) {
      b.health = computeModelHealth(b.deployments);
      b.deployingIds = deployingIds;
      b.deploying = !!deployingIds && b.deployments.some((d) => deployingIds.has(d.id));
    }
    return Array.from(map.values());
  }, [deployments, deployingIds]);

  const filteredModels = React.useMemo(() => {
    return models.filter((m) => {
      if (healthFilter !== "all" && m.health !== healthFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!m.modelName.toLowerCase().includes(q) && !m.modelId.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [models, healthFilter, search]);

  const healthCounts = React.useMemo(() => {
    const init: Record<ModelHealth, number> = { online: 0, offline: 0 };
    for (const m of models) init[m.health]++;
    return init;
  }, [models]);

  const drawerModel = drawerModelId ? models.find((m) => m.modelId === drawerModelId) ?? null : null;

  if (forcedState === "loading") return <HistorySkeleton />;
  if (forcedState === "error") return <ContentError onRetry={onRetry} />;
  if (forcedState === "empty") return <HistoryEmpty />;

  return (
    <div data-slot="history-view" className="flex flex-col gap-4">

      {/* Health filter strip */}
      <KpiGrid cols={3}>
        <KpiCard
          label="All Models"
          value={models.length}
          sub="Across all sites"
          tone="primary"
          active={healthFilter === "all"}
          onClick={() => setHealthFilter("all")}
        />
        {(["online", "offline"] as ModelHealth[]).map((h) => (
          <KpiCard
            key={h}
            label={MODEL_HEALTH_STYLES[h].label}
            value={healthCounts[h]}
            sub={h === "online" ? "At least one camera running" : "No active cameras"}
            tone={h === "online" ? "success" : "muted"}
            active={healthFilter === h}
            onClick={() => setHealthFilter((cur) => (cur === h ? "all" : h))}
          />
        ))}
      </KpiGrid>

      {/* Search */}
      <div data-slot="history-view-search" className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2">
        <Search className="size-3.5 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search models by name or ID…"
          className="h-auto min-w-0 rounded-none border-0 p-0 shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        <p className="flex-shrink-0 text-xs text-muted-foreground">
          <strong className="text-foreground">{filteredModels.length}</strong> of {models.length} models
        </p>
      </div>

      {/* Model grid */}
      {filteredModels.length === 0 ? (
        <div data-slot="history-view-empty" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-20 text-muted-foreground">
          <Rocket className="size-10 opacity-20" />
          <p className="text-sm">No models match the current filters.</p>
        </div>
      ) : (
        <div data-slot="history-view-grid" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredModels.map((m) => {
            return (
              <ItemButton variant="plain"
                key={m.modelId}
                onClick={() => setDrawerModelId(m.modelId)}
                className={cn(
                  "items-stretch text-inherit", "group flex flex-col gap-3 rounded-xl border bg-card px-4 py-3.5 text-left transition-colors hover:border-primary/40",
                  m.deploying ? "border-primary/30" : m.health === "online" ? "border-success/30" : "border-border"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <TruncatedText text={m.modelName} className="text-md font-bold text-foreground group-hover:text-primary-ink" />
                    <p className="font-mono text-2xs text-muted-foreground">{m.modelId}</p>
                  </div>
                  <ModelHealthPill health={m.health} deploying={m.deploying} />
                </div>

                <p className="text-sm text-muted-foreground">
                  {m.totalCameras > 0 ? (
                    <>
                      Deployed on{" "}
                      <span className="font-semibold text-foreground">
                        {m.totalCameras} camera{m.totalCameras === 1 ? "" : "s"}
                      </span>
                    </>
                  ) : (
                    "Not deployed on any camera"
                  )}
                </p>

                <div className="grid grid-cols-3 gap-1.5 text-2xs">
                  <Stat label="Active"  value={m.active}  tone="success" />
                  <Stat label="Paused"  value={m.paused}  tone="warning" />
                  <Stat label="Failed"  value={m.failed}  tone="severity-critical" />
                </div>

                <div className="flex items-center justify-between border-t border-border/60 pt-2 text-2xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="size-3" />
                    {m.totalEvents.toLocaleString()} events
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary-ink opacity-0 transition-opacity group-hover:opacity-100">
                    Open details
                    <ChevronRight className="size-3" />
                  </span>
                </div>
              </ItemButton>
            );
          })}
        </div>
      )}

      {drawerModel && (
        <ModelDeploymentsDrawer
          model={drawerModel}
          onClose={() => setDrawerModelId(null)}
          onOpenCamera={(id) => navigate("/site/cameras", { state: { openCameraId: id } })}
        />
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: "success" | "warning" | "severity-critical" }) {
  const txt =
    tone === "success"      ? "text-success" :
    tone === "warning"      ? "text-warning" :
                              "text-severity-critical";
  return (
    <div className="rounded-md border border-border/60 bg-background px-2 py-1.5">
      <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 font-mono text-base font-bold leading-none", txt)}>{value}</p>
    </div>
  );
}

/* ── Model deployments drawer — cameras using a given model ─────────────── */

export function ModelDeploymentsDrawer({
  model,
  onClose,
  onOpenCamera,
}: {
  model: ModelAggregate;
  onClose: () => void;
  onOpenCamera: (cameraId: string) => void;
}) {
  const [siteFilter, setSiteFilter] = React.useState<string[]>([]);
  const [areaFilter, setAreaFilter] = React.useState<string[]>([]);
  const [cameraSearch, setCameraSearch] = React.useState("");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [removeOpen, setRemoveOpen] = React.useState(false);

  /* Re-ID models also show the calibrated zone maps their cameras run on. */
  const isReid = useReidModelsStore((s) => s.models.find((m) => m.id === model.modelId)?.category === REID_CATEGORY);
  const allMaps = useReidMapsStore((s) => s.maps);
  const zoneMaps = React.useMemo(
    () =>
      allMaps.filter(
        (m) => m.modelName === model.modelName && m.cameraIds.some((c) => model.deployments.some((d) => d.cameraId === c))
      ),
    [allMaps, model.modelName, model.deployments]
  );
  const [tab, setTab] = React.useState<"cameras" | "map">("cameras");
  const showMap = isReid && tab === "map";

  /* Reset selection when filters change */
  const rows = React.useMemo(() => {
    const q = cameraSearch.toLowerCase().trim();
    return model.deployments.filter((d) => {
      if (siteFilter.length > 0 && !siteFilter.includes(d.siteId)) return false;
      if (areaFilter.length > 0 && !areaFilter.includes(d.areaId)) return false;
      if (q && !d.cameraName.toLowerCase().includes(q) && !d.cameraId.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [model.deployments, siteFilter, areaFilter, cameraSearch]);

  const siteOptions = React.useMemo(() => {
    const seen = new Set<string>();
    return model.deployments
      .filter((d) => (seen.has(d.siteId) ? false : seen.add(d.siteId)))
      .map((d) => ({ value: d.siteId, label: d.siteName }));
  }, [model.deployments]);

  const areaOptions = React.useMemo(() => {
    const seen = new Set<string>();
    return model.deployments
      .filter((d) => (seen.has(d.areaId) ? false : seen.add(d.areaId)))
      .map((d) => ({ value: d.areaId, label: `${d.areaName} · ${d.siteName}` }));
  }, [model.deployments]);

  function toggleRow(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((s) => {
      if (s.size === rows.length) return new Set();
      return new Set(rows.map((r) => r.id));
    });
  }

  function runAction(label: string) {
    toast.success(`${label} · ${selected.size} camera${selected.size === 1 ? "" : "s"}`, {
      description: `${label} immediately for ${selected.size} deployment${selected.size === 1 ? "" : "s"} of ${model.modelName}.`,
    });
    setSelected(new Set());
  }

  /* Rows behind the current selection — drives the confirm dialog summary. */
  const selectedRows = React.useMemo(
    () => model.deployments.filter((d) => selected.has(d.id)),
    [model.deployments, selected]
  );
  const activeSelectedCount = selectedRows.filter((d) => d.status === "active").length;

  function confirmRemove() {
    setRemoveOpen(false);
    runAction("Removed model from");
  }

  const selectedCount = selected.size;

  const cameraColumns: DataTableColumn<DeploymentData>[] = [
    {
      key: "camera", header: "CAMERA",
      cell: (d) => (
        <div className="flex flex-col gap-0.5">
          <Button variant="link"
            onClick={(e) => { e.stopPropagation(); onOpenCamera(d.cameraId); }}
            className="h-auto justify-start whitespace-normal rounded-none border-0 p-0 text-left font-semibold text-foreground hover:text-primary-ink hover:no-underline"
          >
            {d.cameraName}
          </Button>
          <span className="font-mono text-2xs text-muted-foreground">{d.cameraId}</span>
        </div>
      ),
    },
    {
      key: "location", header: "LOCATION", className: "text-muted-foreground", headClassName: "",
      cell: (d) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-foreground">{d.areaName}</span>
          <span className="text-2xs">{d.siteName}</span>
        </div>
      ),
    },
    { key: "status", header: "STATUS", cell: (d) => <StatusPill status={d.status} deploying={!!model.deployingIds?.has(d.id)} /> },
    { key: "events", header: "EVENTS", className: "font-mono text-foreground", headClassName: "", cell: (d) => d.eventCount.toLocaleString() },
    {
      key: "deployed", header: "DEPLOYED", className: "text-xs text-muted-foreground", headClassName: "",
      cell: (d) => (
        <span className="flex items-center gap-1.5">
          <Calendar className="size-3" />
          {d.deployedAtDisplay}
        </span>
      ),
    },
  ];


  return (
    <div data-slot="model-deployments-drawer" className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-scrim/50 backdrop-blur-sm" onClick={onClose} />

      {/* Drawer */}
      <aside data-slot="model-deployments-drawer-panel" className="absolute inset-y-0 right-0 flex w-[min(960px,68vw)] max-w-[95vw] flex-col bg-background shadow-modal">
        {/* Header */}
        <div data-slot="model-deployments-drawer-header" className="border-b border-border bg-card px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="mb-1.5">
                <ModelHealthPill health={model.health} deploying={model.deploying} />
              </div>
              <h2 className="text-lg font-bold leading-snug text-foreground">{model.modelName}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                <span className="font-mono">{model.modelId}</span>
                {" · "}
                <strong className="text-foreground">{model.totalCameras}</strong> camera{model.totalCameras === 1 ? "" : "s"}
                {" · "}
                <strong className="text-foreground">{model.totalEvents.toLocaleString()}</strong> events
              </p>
            </div>
            <Button variant="ghost" size="icon-sm"
              onClick={onClose}
              className="border-0 mt-0.5 flex size-7 flex-shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {isReid && (
          <Tabs data-slot="model-deployments-drawer-tabs" value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="flex-shrink-0 gap-0">
            <TabsList variant="line" aria-label="Deployment details" className="w-full items-stretch rounded-none border-b border-border p-0 group-data-[orientation=horizontal]/tabs:h-auto justify-start gap-1 bg-card px-5">
            {([
              { key: "cameras", label: "Cameras", count: model.totalCameras },
              { key: "map", label: "Zone map", count: zoneMaps.length },
            ] as const).map((t) => (
              <TabsTrigger
                key={t.key}
                value={t.key}
                className="h-auto rounded-none border-0 border-b-2 border-transparent -mb-px gap-1.5 py-2.5 font-semibold text-muted-foreground hover:text-foreground after:hidden data-[state=active]:border-primary data-[state=active]:text-foreground dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-primary flex-none px-3 text-sm"
              >
                {t.key === "map" && <MapPin className="size-3.5" />}
                {t.label}
                <span className="rounded-full bg-muted px-1.5 text-2xs text-muted-foreground">{t.count}</span>
              </TabsTrigger>
            ))}
            </TabsList>
          </Tabs>
        )}

        {showMap ? (
          <div data-slot="model-deployments-drawer-map" className="flex-1 space-y-4 overflow-auto px-5 py-4">
            <p className="text-xs text-muted-foreground">
              The calibrated floor zones these cameras run on — one map per linked camera group. Export the calibration as
              JSON, or the map as an image.
            </p>
            {zoneMaps.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-16 text-muted-foreground">
                <MapPin className="size-6 opacity-40" />
                <p className="text-sm">No calibrated map for these cameras yet — redeploy to calibrate them.</p>
              </div>
            ) : (
              zoneMaps.map((m) => <ReidZoneMapCard key={m.id} map={m} cameras={MOCK_CAMERAS} />)
            )}
          </div>
        ) : (
        <>
        {/* Camera search */}
        <div data-slot="model-deployments-drawer-search" className="flex-shrink-0 border-b border-border bg-card/40 px-5 py-3">
          <ToolbarSearch value={cameraSearch} onChange={setCameraSearch} placeholder="Search cameras by name or ID…" className="sm:w-full" />
        </div>

        {/* Filter row */}
        <div data-slot="model-deployments-drawer-filters" className="flex flex-wrap items-center gap-2 border-b border-border bg-card/40 px-5 py-3">
          <DrawerFilter label="Site"  options={siteOptions} selected={siteFilter} onChange={setSiteFilter} icon={MapPin} />
          <DrawerFilter label="Area"  options={areaOptions} selected={areaFilter} onChange={setAreaFilter} icon={Crosshair} />
          {(siteFilter.length > 0 || areaFilter.length > 0) && (
            <Button variant="link"
              onClick={() => { setSiteFilter([]); setAreaFilter([]); }}
              className="h-auto p-0 border-0 text-xs text-muted-foreground underline hover:text-foreground"
            >
              Clear
            </Button>
          )}
          <p className="ml-auto text-xs text-muted-foreground">
            Showing <strong className="text-foreground">{rows.length}</strong> of {model.totalCameras}
          </p>
        </div>

        {/* Camera table */}
        <div data-slot="model-deployments-drawer-table" className="flex min-h-0 flex-1 flex-col overflow-auto">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-20 text-muted-foreground">
              <Video className="size-8 opacity-30" />
              <p className="text-base">No cameras match the current filters.</p>
            </div>
          ) : (
            <DataTable
              variant="list"
              stickyHeader
              containerClassName="flex-1"
              columns={cameraColumns}
              data={rows}
              getRowId={(d) => d.id}
              onRowClick={(d) => toggleRow(d.id)}
              getRowClassName={(d) =>
                selected.has(d.id) ? "bg-primary/[0.05] hover:bg-primary/[0.05] data-[state=selected]:bg-primary/[0.05]" : undefined
              }
              selection={{
                selectedIds: selected,
                onToggle: (id) => toggleRow(id),
                onToggleAll: () => toggleAll(),
                getRowLabel: (d) => `Select ${d.cameraName}`,
              }}
            />
          )}
        </div>

        </>
        )}

        {/* Bottom action bar — only when selection is non-empty */}
        {!showMap && selectedCount > 0 && (
          <div data-slot="model-deployments-drawer-footer" className="flex flex-shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-5 py-3 shadow-floating">
            <p className="text-sm text-foreground">
              <strong>{selectedCount}</strong> camera{selectedCount === 1 ? "" : "s"} selected
              <Button variant="link" onClick={() => setSelected(new Set())} className="h-auto p-0 border-0 ml-2 text-muted-foreground underline hover:text-foreground">
                Clear
              </Button>
            </p>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" onClick={() => runAction("Restarted")} className="gap-1.5">
                <Rocket className="size-3" />
                Restart
              </Button>
              <Button size="sm" variant="outline" onClick={() => runAction("Paused")} className="gap-1.5">
                <Pause className="size-3" />
                Pause
              </Button>
              <Button size="sm" variant="outline" onClick={() => runAction("Stopped")} className="gap-1.5">
                <Square className="size-3" />
                Stop
              </Button>
              <Button size="sm" variant="destructive" onClick={() => setRemoveOpen(true)} className="gap-1.5">
                <Trash2 className="size-3" />
                Remove
              </Button>
            </div>
          </div>
        )}
      </aside>

      {/* Destructive confirm — removing the model from the selected cameras */}
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        destructive
        title={`Remove ${model.modelName} from ${selectedCount} camera${selectedCount === 1 ? "" : "s"}?`}
        description="This stops inference on the selected cameras and deletes their deployment records. It cannot be undone."
        confirmLabel={`Remove ${selectedCount} Camera${selectedCount === 1 ? "" : "s"}`}
        cancelLabel="Cancel"
        onConfirm={confirmRemove}
        size="lg"
      >
        <div className="space-y-3">
          <div className="rounded-[var(--radius)] border border-border bg-muted/30">
            <p className="border-b border-border px-3 py-2 font-mono text-2xs uppercase tracking-widest text-muted-foreground">
              Affected cameras ({selectedCount})
            </p>
            {/* Capped so a 50-camera selection can't push the footer off-screen. */}
            <ul className="max-h-44 space-y-1.5 overflow-auto p-3">
              {selectedRows.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-foreground">{d.cameraName}</span>
                  <span className="flex-shrink-0 font-mono text-2xs text-muted-foreground">{d.cameraId}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-[var(--radius)] border border-destructive/30 bg-destructive/10 p-3">
            <AlertTriangle className="mt-0.5 size-4 flex-shrink-0 text-destructive" />
            <div className="space-y-1 text-sm text-foreground">
              {activeSelectedCount > 0 && (
                <p>
                  <strong>{activeSelectedCount}</strong> of these deployment
                  {activeSelectedCount === 1 ? " is" : "s are"} still <strong>active</strong> — detection stops immediately.
                </p>
              )}
              <p className="text-muted-foreground">
                Cameras stay online. Redeploy from the Deploy tab to restore coverage.
              </p>
            </div>
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}

function DrawerFilter({
  label,
  icon: Icon,
  options,
  selected,
  onChange,
}: {
  label: string;
  icon: React.ElementType;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const display =
    selected.length === 0           ? `All ${label.toLowerCase()}s` :
    selected.length === 1           ? options.find((o) => o.value === selected[0])?.label ?? "1 selected" :
                                      `${selected.length} ${label.toLowerCase()}s`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost"
          className={cn(
            "inline-flex h-8 items-center justify-between gap-2 rounded-md border bg-background pl-2.5 pr-2 text-sm font-semibold transition-colors",
            open ? "border-primary" : "border-input",
            selected.length === 0 ? "text-muted-foreground" : "text-foreground"
          )}
          style={{ minWidth: "160px" }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Icon className="size-3" />
            {display}
          </span>
          <ChevronDown className={cn("size-3 text-muted-foreground transition-transform", open && "rotate-180")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[260px] w-60 overflow-y-auto p-1.5">
        <ItemButton variant="plain"
          onClick={() => onChange([])}
          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded border",
            selected.length === 0 ? "border-primary bg-primary" : "border-muted-foreground/40")}>
            {selected.length === 0 && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
          </div>
          All {label.toLowerCase()}s
        </ItemButton>
        <div className="my-1 border-t border-border" />
        {options.map((o) => {
          const checked = selected.includes(o.value);
          return (
            <ItemButton variant="plain"
              key={o.value}
              onClick={() => onChange(checked ? selected.filter((x) => x !== o.value) : [...selected, o.value])}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded border",
                checked ? "border-primary bg-primary" : "border-muted-foreground/40")}>
                {checked && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
              </div>
              <TruncatedText text={o.label} className="truncate" />
            </ItemButton>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────────── */

export function ReidModelDeployment({
  forcedState = "normal",
  onRetry,
}: {
  /** Prototype hook — forces the page's data-state (loading / empty / error). */
  forcedState?: DeployForcedState;
  onRetry?: () => void;
} = {}) {
  /* `?tab=models` (the dashboard's Models card) opens on the Models tab. */
  const { search } = useLocation();
  const [tab, setTab] = React.useState<"deploy" | "history">(() =>
    new URLSearchParams(search).get("tab") === "models" ? "history" : "deploy"
  );
  const [deployments, setDeployments] = React.useState<DeploymentData[]>(() => {
    const reid = useReidModelsStore.getState().models.find((m) => m.category === REID_CATEGORY);
    const seeded = reid ? seedReidDeployments(useReidMapsStore.getState().maps, reid.id, reid.defaultConfidence) : [];
    // Deploys made earlier this session (kept across modules), each replacing the camera's older record.
    const session = useDeployRunStore.getState().records;
    const replaced = new Set(session.map((d) => `${d.modelId}:${d.cameraId}`));
    return [...session, ...[...seeded, ...MOCK_DEPLOYMENTS].filter((d) => !replaced.has(`${d.modelId}:${d.cameraId}`))];
  });
  /* Cameras a fresh deploy is still rolling out to (useDeployRunStore — the
     same run as the bottom-right Deploying card): the Models tab and the
     model's drawer show them as "Deploying" until it finishes. */
  const deployRun = useDeployRunStore((s) => s.run);
  const startDeploy = useDeployRunStore((s) => s.start);
  const deployingIds = React.useMemo<ReadonlySet<string>>(
    () => new Set(deployRun?.status === "running" ? deployRun.deploymentIds : []),
    [deployRun]
  );

  function handleCommit(fresh: DeploymentData[]) {
    // The id counter restarts on each page load, so skip ids this session's kept deploys already use.
    const used = new Set(deployments.map((d) => d.id));
    const newRecords = fresh.map((r) => {
      let id = r.id;
      while (used.has(id)) id = nextDeploymentId();
      used.add(id);
      return id === r.id ? r : { ...r, id };
    });
    // A redeploy replaces a camera's earlier record for the same model.
    const replaced = new Set(newRecords.map((r) => `${r.modelId}:${r.cameraId}`));
    setDeployments((prev) => [...newRecords, ...prev.filter((d) => !replaced.has(`${d.modelId}:${d.cameraId}`))]);
    setTab("history");
    // Online cameras roll out now; offline ones stay Pending until they reconnect.
    // The bottom-right card follows it, and says when it's done.
    startDeploy(
      {
        id: newRecords[0]?.id ?? String(Date.now()),
        modelName: newRecords[0]?.modelName ?? "Model",
        cameras: newRecords.length,
        deploymentIds: newRecords.filter((r) => r.status === "active").map((r) => r.id),
        doneDescription: newRecords.some((r) => r.zones.length > 0)
          ? "Map live in Live Monitoring"
          : "",
      },
      newRecords
    );
  }

  // Model status for the System Status menu: a model is Active while any of its cameras runs it.
  const modelCounts = React.useMemo(() => countModelStatus(deployments), [deployments]);
  usePublishModelStatus(forcedState === "normal" ? modelCounts : null);

  return (
    <div data-slot="reid-model-deployment-page" className="flex flex-col gap-4">
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>Model Deployment</PageHeader.Title>
        </PageHeader.Content>
        {forcedState !== "loading" && (
          <PageHeader.Actions>
            <SegmentedControl type="single" value={tab} onValueChange={(v) => v && setTab(v as typeof tab)} aria-label="Model Deployment view"
              className="h-7 gap-0 rounded-md border border-border bg-background p-0.5">
              <SegmentedControlItem value="deploy" className="h-full gap-1.5 rounded px-2.5 font-semibold data-[state=off]:hover:bg-muted data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none data-[state=on]:hover:text-primary-foreground">
                Deploy
              </SegmentedControlItem>
              <SegmentedControlItem value="history" className="h-full gap-1.5 rounded px-2.5 font-semibold data-[state=off]:hover:bg-muted data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none data-[state=on]:hover:text-primary-foreground">
                Models
              </SegmentedControlItem>
            </SegmentedControl>
          </PageHeader.Actions>
        )}
      </PageHeader>

      {tab === "deploy" ? (
        <DeployWizard
          onCommit={handleCommit}
          forcedState={forcedState}
          onRetry={onRetry}
        />
      ) : (
        <HistoryView deployments={deployments} deployingIds={deployingIds} forcedState={forcedState} onRetry={onRetry} />
      )}
    </div>
  );
}
