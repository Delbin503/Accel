import * as React from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Calendar,
  Plus,
  X,
  Check,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  GripVertical,
  Lock,
  UploadCloud,
  Video,
  Trash2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Maximize2,
  Download,
  MoreVertical,
  FileText,
  ArrowLeft,
  ArrowRight,
  Layers,
  Sparkles,
  SlidersHorizontal,
  Shield,
  Crosshair,
  Eye,
  Target,
  Cpu,
  Zap,
  Activity,
  Box,
  Camera,
  Clock,
  Timer,
  Fingerprint,
  Globe,
  Key,
  Radio,
  Settings,
  Star,
  Scan,
  Radar,
  CreditCard,
  Minus,
  MousePointerSquareDashed,
} from "lucide-react";
import { DrawZoneModal } from "@/components/app/DrawZoneModal";
import { FilterDropdown } from "@accel/ui/components/shared/FilterDropdown";
import { EVENT_TEMPLATES } from "@/mocks/ruleTemplates";
import type { BoundaryZone } from "@/types/cameras";
import { formatDuration } from "@accel/ui/lib/formatters";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { ItemButton } from "@accel/ui/components/ui/item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@accel/ui/components/ui/select";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { CoinIcon } from "@/components/app/CoinIcon";
import { cn } from "@accel/ui/lib/utils";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { isModelUsable, modelErrorSummary } from "@/lib/modelHealth";
import { MOCK_MODELS } from "@/mocks/modelManagement";
import { MOCK_RULES } from "@/mocks/rulesLibrary";
import { MOCK_VLMS, MOCK_PAST_ANALYSES, buildFindings } from "@/mocks/runAnalysis";
import { exportRunAnalysisPdf } from "./runAnalysisReport";
import {
  ANALYSIS_DURATION_MS,
  ANALYSIS_STAGES,
  analysisProgress,
  useAnalysisRunStore,
  type AnalysisOutcome,
} from "@/stores/useAnalysisRunStore";
import type { ModelData } from "@/types/modelManagement";
import type { RuleData, RuleSeverity } from "@/types/rules";
import type {
  FlowStep,
  PastAnalysis,
  VLMOption,
  AnalysisResult,
  RunStatus,
  ActivityLogEntry,
  FinalResultEntry,
  StepResult,
  TriggeredRuleSummary,
  LogEventLevel,
  AnalysisVerdict,
  RunFailure,
  ModelRun,
  RunRollupStatus,
  UnifiedFinding,
} from "@/types/runAnalysis";

/* ── Icon registry for model display ─────────────────────────────────────── */

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  shield: Shield, crosshair: Crosshair, eye: Eye, target: Target, cpu: Cpu, zap: Zap,
  activity: Activity, "alert-triangle": AlertTriangle, box: Box, camera: Camera, clock: Clock,
  fingerprint: Fingerprint, globe: Globe, key: Key, lock: Lock, radio: Radio,
  settings: Settings, star: Star, scan: Scan, radar: Radar,
};
function getIconComp(key: string) { return ICON_MAP[key] ?? Shield; }

/* ── Status badges ───────────────────────────────────────────────────────── */

function StatusPill({ status }: { status: RunStatus }) {
  const map: Record<RunStatus, { bg: string; text: string; dot: string; label: string }> = {
    passed:  { bg: "bg-success/15 border-success/30",           text: "text-success",       dot: "bg-success",       label: "Passed" },
    failed:  { bg: "bg-severity-critical/15 border-severity-critical/30", text: "text-severity-critical",  dot: "bg-severity-critical",  label: "Failed" },
    warning: { bg: "bg-warning/15 border-warning/30",   text: "text-warning",   dot: "bg-warning",   label: "Warning" },
  };
  const s = map[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider",
        s.bg,
        s.text
      )}
    >
      <span className={cn("size-1.5 flex-shrink-0 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

/* ── Rule severity badge (sourced from Rule Library, never from run status) ─ */

const RULE_SEV: Record<RuleSeverity, { bg: string; text: string; dot: string; label: string }> = {
  low:      { bg: "bg-info/15",         text: "text-info",         dot: "bg-info",         label: "Low" },
  medium:   { bg: "bg-warning/15",      text: "text-warning",      dot: "bg-warning",      label: "Medium" },
  critical: { bg: "bg-severity-critical/15", text: "text-severity-critical", dot: "bg-severity-critical", label: "Critical" },
};

function RuleSeverityBadge({ severity }: { severity: RuleSeverity }) {
  const s = RULE_SEV[severity];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wider",
        s.bg,
        s.text
      )}
    >
      <span className={cn("size-1.5 flex-shrink-0 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

function TagChip({ label, tone = "default" }: { label: string; tone?: "default" | "passed" | "failed" | "warning" | "tested" }) {
  const map = {
    default: "border-border bg-muted text-muted-foreground",
    passed:  "border-success/30 bg-success/10 text-success",
    failed:  "border-severity-critical/30 bg-severity-critical/10 text-severity-critical",
    warning: "border-warning/30 bg-warning/10 text-warning",
    tested:  "border-info/30 bg-info/10 text-info",
  };
  return (
    <span className={cn("rounded border px-1.5 py-px text-2xs font-medium", map[tone])}>
      {label}
    </span>
  );
}

/* ── "+N more" tag chip with hover popover showing all tags ──────────────── */

function MoreTagsPopover({
  allTags,
  label,
}: {
  allTags: string[];
  label: string;
}) {
  const [open, setOpen] = React.useState(false);
  const closeTimer = React.useRef<number | null>(null);

  function show() {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setOpen(true);
  }
  function scheduleHide() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 120);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* A hover preview inside a clickable card, so it can't be a real <button>
            (nested interactive). role="button" makes the popover's aria-expanded valid. */}
        <span
          role="button"
          onMouseEnter={show}
          onMouseLeave={scheduleHide}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className="cursor-pointer rounded border border-primary/30 bg-primary/10 px-1.5 py-px text-2xs font-semibold text-primary-ink transition-colors hover:bg-primary/20"
        >
          {label}
        </span>
      </PopoverTrigger>
      <PopoverContent
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onClick={(e) => e.stopPropagation()}
        sideOffset={6}
        align="start"
        className="z-[100] w-56 p-3"
      >
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          All Tags · {allTags.length}
        </p>
        <div className="flex flex-wrap gap-1">
          {allTags.map((t) => (
            <TagChip key={t} label={t} />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ── Section header (matches model-management style) ─────────────────────── */

function SectionHeader({
  label,
  count,
  description,
}: {
  label: string;
  count?: number;
  description?: string;
}) {
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </span>
        {count !== undefined && (
          <span className="font-mono text-2xs text-muted-foreground">{count}</span>
        )}
      </div>
      {description && (
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground/70">{description}</p>
      )}
    </div>
  );
}

/* ── Stepper ─────────────────────────────────────────────────────────────── */

const FLOW_STEPS: { id: FlowStep; label: string }[] = [
  { id: "select", label: "Select Video" },
  { id: "upload", label: "Upload Video" },
  { id: "result", label: "Run Analysis" },
];

function Stepper({ current }: { current: FlowStep }) {
  const currentIdx = FLOW_STEPS.findIndex((s) => s.id === current);
  return (
    <div className="flex items-center justify-center gap-0 py-2">
      {FLOW_STEPS.map((step, idx) => {
        const isDone = idx < currentIdx;
        const isActive = idx === currentIdx;
        return (
          <React.Fragment key={step.id}>
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border-2 transition-all",
                  isDone
                    ? "border-primary bg-primary text-primary-foreground"
                    : isActive
                    ? "border-primary bg-primary/15"
                    : "border-border bg-card"
                )}
              >
                {isDone ? (
                  <Check className="size-4" />
                ) : isActive ? (
                  <span className="size-2.5 rounded-full bg-primary" />
                ) : (
                  <span className="size-2.5 rounded-full bg-muted-foreground/30" />
                )}
              </div>
              <span
                className={cn(
                  "text-xs font-semibold",
                  isActive ? "text-foreground" : isDone ? "text-foreground/80" : "text-muted-foreground/60"
                )}
              >
                {step.label}
              </span>
            </div>
            {idx < FLOW_STEPS.length - 1 && (
              <div
                className={cn(
                  "mx-2 mb-5 h-px w-16 transition-colors",
                  idx < currentIdx ? "bg-primary" : "bg-border"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/* ── Model summary chip (model name + counts) ────────────────────────────── */

function ModelSummaryRow({ model }: { model: ModelData }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-2xs font-semibold text-success">
        {model.sequenceIds.length} Steps
      </span>
      <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-2xs font-semibold text-primary-ink">
        {model.attachedRuleIds.length} Rules
      </span>
    </div>
  );
}

/* ── Model card (for chooser grid) ───────────────────────────────────────── */

const CARD_STATUS_TYPE = "px-2 font-semibold normal-case tracking-normal";

function ModelChooserCard({
  model,
  selected,
  order,
  disabled,
  onClick,
}: {
  model: ModelData;
  selected: boolean;
  /** Position in the run (0-based) — surfaced so the order is legible. */
  order: number;
  /** True when the per-run cap is reached and this card is not already picked. */
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = ICON_MAP[model.iconKey] ?? Shield;
  // A model with a step that failed its model check can't be run.
  const unusable = !isModelUsable(model);
  return (
    <button
      onClick={onClick}
      disabled={disabled || unusable}
      aria-pressed={selected}
      className={cn(
        "relative w-full rounded-xl border p-4 text-left transition-all",
        unusable
          ? "cursor-not-allowed border-border bg-muted/20"
          : selected
          ? "border-primary/60 bg-primary/[0.04]"
          : disabled
            ? "cursor-not-allowed border-border bg-card opacity-40"
            : "border-border bg-card hover:border-primary/25 hover:bg-muted/30"
      )}
    >
      {/* Selection affordance — a checkbox, since a run now takes several models.
          A disabled (error) model shows it greyed out: it can't be picked. */}
      <span
        aria-hidden
        className={cn(
          "absolute right-3 top-3 flex size-5 items-center justify-center rounded-md border text-2xs font-bold transition-colors",
          unusable
            ? "border-border bg-muted text-transparent"
            : selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-muted-foreground/30 text-transparent"
        )}
      >
        {selected && !unusable ? order + 1 : ""}
      </span>
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div
            className={cn(
              "flex size-8 flex-shrink-0 items-center justify-center rounded-lg border",
              selected ? "border-primary/30 bg-primary/10" : "border-border bg-muted"
            )}
          >
            <Icon className={cn("size-4", selected ? "text-primary-ink" : "text-muted-foreground")} />
          </div>
          <div className="min-w-0">
            <TruncatedText
              text={model.name}
              className={cn(
                "text-base font-bold",
                selected ? "text-primary-ink" : "text-foreground"
              )}
            />
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="inline-block rounded border border-border bg-muted px-1.5 py-px font-mono text-2xs text-muted-foreground">
                {model.id}
              </span>
              {/* Model-check status sits next to the id, set in the same type as
                  the card's other chips (sentence case, semibold). */}
              {unusable ? (
                <StatusBadge tone="critical" title={modelErrorSummary(model)} className={CARD_STATUS_TYPE}>Disabled</StatusBadge>
              ) : (
                <StatusBadge tone="success" className={CARD_STATUS_TYPE}>Ready</StatusBadge>
              )}
            </div>
          </div>
        </div>
      </div>
      <TruncatedText text={model.description} className="mb-2 line-clamp-1 text-sm text-muted-foreground" />
      {model.tags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          {model.tags.slice(0, 4).map((t) => (
            <TagChip key={t} label={t} />
          ))}
          {model.tags.length > 4 && (
            <MoreTagsPopover
              allTags={model.tags}
              label={`+${model.tags.length - 4} more tags`}
            />
          )}
        </div>
      ) : (
        <span className="text-xs italic text-muted-foreground">No tag</span>
      )}
    </button>
  );
}

/* ── Selected-models panel (shown once a run carries more than one model) ── */

function SelectedModelsPanel({
  models,
  onRemove,
  onNext,
}: {
  models: ModelData[];
  onRemove: (id: string) => void;
  onNext: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex-shrink-0 border-b border-border px-5 py-4">
        <h2 className="text-md font-bold text-foreground">Models in this run</h2>
        <p className="text-sm text-muted-foreground">
          All {models.length} run against the same clip and report separately
        </p>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {models.map((m, i) => {
          const Icon = getIconComp(m.iconKey);
          return (
            <div
              key={m.id}
              className="flex items-start gap-2.5 rounded-lg border border-border bg-background p-3"
            >
              <span className="mt-0.5 flex size-5 flex-shrink-0 items-center justify-center rounded-md bg-primary text-2xs font-bold text-primary-foreground">
                {i + 1}
              </span>
              <div className="flex size-8 flex-shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
                <Icon className="size-4 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <TruncatedText text={m.name} className="text-base font-semibold text-foreground" />
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="inline-block rounded border border-border bg-muted px-1.5 py-px font-mono text-2xs text-muted-foreground">
                    {m.id}
                  </span>
                  <ModelSummaryRow model={m} />
                </div>
              </div>
              <button
                onClick={() => onRemove(m.id)}
                title="Remove from run"
                className="flex size-6 flex-shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-severity-critical/10 hover:text-severity-critical"
              >
                <X className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex-shrink-0 space-y-2 border-t border-border p-4">
        <p className="text-xs text-muted-foreground">
          Each model is billed its own inference pass, so this run costs
          {" "}<span className="font-semibold text-foreground">{models.length}×</span> the clip length.
        </p>
        <Button className="w-full gap-1.5" onClick={onNext}>
          Continue to upload
          <ArrowRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

/* ── Sequence + Detection Rules read-only view ───────────────────────────── */

function ModelConfigurePanel({
  model,
  allRules,
  onNext,
}: {
  model: ModelData;
  allRules: RuleData[];
  onNext: () => void;
}) {
  const Icon = ICON_MAP[model.iconKey] ?? Shield;
  const sequence = model.sequenceIds
    .map((id) => model.steps.find((s) => s.id === id))
    .filter(Boolean) as ModelData["steps"];
  const rules = allRules.filter((r) => model.attachedRuleIds.includes(r.id));

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 flex-shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
            <Icon className="size-5 text-primary-ink" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-md font-bold text-foreground">{model.name}</h2>
              <span className="rounded border border-border bg-muted px-1.5 py-px font-mono text-xs text-muted-foreground">
                {model.id}
              </span>
            </div>
            <TruncatedText text={model.description} className="mt-1 line-clamp-1 text-xs text-muted-foreground" />
            <div className="mt-1.5">
              <ModelSummaryRow model={model} />
            </div>
          </div>
        </div>
        <Button size="sm" onClick={onNext} className="flex-shrink-0 gap-1.5">
          <Video className="size-3.5" />
          Upload Video
        </Button>
      </div>

      {/* Content (scrollable) */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Sequence */}
        <div>
          <SectionHeader
            label="Sequence"
            count={sequence.length}
            description="each step runs a dedicated CV model sequentially"
          />
          {sequence.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No sequence defined for this model
            </div>
          ) : (
            <div className="space-y-2">
              {sequence.map((step, idx) => (
                <div
                  key={step.id}
                  className="flex items-center gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2.5"
                >
                  <GripVertical className="size-3.5 flex-shrink-0 text-muted-foreground/30" />
                  <span className="flex size-5 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-2xs font-bold text-primary-ink">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <TruncatedText text={step.actionLabel} className="text-sm font-semibold text-foreground" />
                    <p className="font-mono text-xs text-muted-foreground">{step.label}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detection Rules */}
        <div>
          <SectionHeader
            label="Detection Rules"
            count={rules.length}
            description="rules that trigger on this model"
          />
          {rules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No rules attached to this model
            </div>
          ) : (
            <div className="space-y-2">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl border border-border bg-background p-3.5"
                >
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <div className="flex flex-col items-start gap-1">
                      <span className="text-base font-bold text-foreground">{rule.name}</span>
                      <RuleSeverityBadge severity={rule.severity} />
                    </div>
                  </div>
                  <TruncatedText text={rule.description} className="mb-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground" />
                  <div className="flex flex-wrap gap-1">
                    {rule.tags.slice(0, 3).map((t) => (
                      <TagChip key={t} label={t} />
                    ))}
                    {rule.tags.length > 3 && (
                      <span className="rounded border border-primary/30 bg-primary/10 px-1.5 py-px text-2xs font-semibold text-primary-ink">
                        +{rule.tags.length - 3}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── VLM option row ──────────────────────────────────────────────────────── */

function VLMRow({
  vlm,
  selected,
  onClick,
}: {
  vlm: VLMOption;
  selected: boolean;
  onClick: () => void;
}) {
  const speedTone = {
    fast: "border-success/30 bg-success/15 text-success",
    balanced: "border-info/30 bg-info/15 text-info",
    slow: "border-warning/30 bg-warning/15 text-warning",
  }[vlm.speed];

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-left transition-all",
        selected
          ? "border-primary/50 bg-primary/[0.04]"
          : "border-border bg-card hover:border-primary/25 hover:bg-muted/30"
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{vlm.name}</p>
        <p className="font-mono text-2xs text-muted-foreground">{vlm.params}</p>
      </div>
      <span
        className={cn(
          "rounded-full border px-2 py-0.5 text-2xs font-bold uppercase tracking-wider",
          speedTone
        )}
      >
        {vlm.speed}
      </span>
      <div
        className={cn(
          "flex size-4 flex-shrink-0 items-center justify-center rounded-full border-2 transition-all",
          selected ? "border-primary bg-primary" : "border-border bg-card"
        )}
      >
        {selected && <span className="size-1.5 rounded-full bg-primary-foreground" />}
      </div>
    </button>
  );
}

/* ── Video upload zone (placeholder UX) ──────────────────────────────────── */

function VideoUploader({
  file,
  onUpload,
  onClear,
  invalid = false,
}: {
  file: { name: string; size: string; durationSec: number } | null;
  onUpload: (f: { name: string; size: string; durationSec: number }) => void;
  onClear: () => void;
  invalid?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  function pick() {
    inputRef.current?.click();
  }

  // Read the real clip length from the file's metadata; fall back if unreadable.
  function ingest(f: File) {
    const base = { name: f.name, size: `${(f.size / (1024 * 1024)).toFixed(1)} MB` };
    try {
      const url = URL.createObjectURL(f);
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => {
        const dur = isFinite(v.duration) && v.duration > 0 ? v.duration : FALLBACK_DURATION_SEC;
        URL.revokeObjectURL(url);
        onUpload({ ...base, durationSec: dur });
      };
      v.onerror = () => {
        URL.revokeObjectURL(url);
        onUpload({ ...base, durationSec: FALLBACK_DURATION_SEC });
      };
      v.src = url;
    } catch {
      onUpload({ ...base, durationSec: FALLBACK_DURATION_SEC });
    }
  }

  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) ingest(f);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) ingest(f);
  }

  if (file) {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {/* fake video frame */}
        <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 80% at 50% 60%, rgba(180,140,80,0.18) 0%, rgba(60,40,20,0.1) 40%, rgba(0,0,0,0.95) 100%)",
            }}
          />
          <div className="absolute left-3 top-3">
            <button
              onClick={onClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-severity-critical/40 bg-severity-critical/15 px-2.5 py-1 text-xs font-semibold text-severity-critical transition-colors hover:bg-severity-critical/25"
            >
              <Trash2 className="size-3" />
              Delete
            </button>
          </div>
          <div className="absolute right-3 top-3 rounded border border-border bg-card/80 px-2 py-0.5 text-2xs text-muted-foreground backdrop-blur-sm">
            {file.name} · {file.size}
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm">
              <Play className="size-5 text-white" />
            </div>
          </div>
        </div>
        {/* fake controls */}
        <div className="border-t border-border bg-card px-3 py-2.5">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="font-mono text-xs">00:00</span>
            <div className="relative flex-1">
              <div className="h-1 w-full rounded-full bg-muted">
                <div className="h-full w-[35%] rounded-full bg-primary" />
              </div>
              <span className="absolute left-[35%] top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
            </div>
            <span className="font-mono text-xs">{formatClock(file.durationSec)}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-3 text-muted-foreground">
            <button className="hover:text-foreground"><SkipBack className="size-4" /></button>
            <button className="flex size-7 items-center justify-center rounded-full bg-foreground/90 text-background hover:bg-foreground">
              <Pause className="size-3.5" />
            </button>
            <button className="hover:text-foreground"><SkipForward className="size-4" /></button>
            <span className="ml-2 text-xs"><Volume2 className="size-3.5" /></span>
            <span className="ml-auto text-xs"><Maximize2 className="size-3.5" /></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={pick}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card px-6 py-10 text-center transition-colors hover:border-primary/40",
        invalid && "border-severity-critical"
      )}
    >
      <UploadCloud className="size-9 text-muted-foreground/50" />
      <p className="text-base text-muted-foreground">
        <span className="font-semibold text-primary-ink">Upload a file</span> or drag and drop
      </p>
      <p className="text-xs text-muted-foreground/60">
        Supported: MP4, MOV, AVI · Max 100 MB
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={onChange}
      />
    </button>
  );
}

/* ── Selected model summary (sidebar in upload step) ─────────────────────── */

function SelectedModelCard({ model, allRules }: { model: ModelData; allRules: RuleData[] }) {
  const [open, setOpen] = React.useState(true);
  const Icon = ICON_MAP[model.iconKey] ?? Shield;

  const sequence = model.sequenceIds
    .map((id) => model.steps.find((s) => s.id === id))
    .filter(Boolean) as ModelData["steps"];
  const rules = allRules.filter((r) => model.attachedRuleIds.includes(r.id));

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-8 flex-shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
            <Icon className="size-4 text-primary-ink" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <TruncatedText text={model.name} className="text-base font-bold text-foreground" />
              <span className="rounded border border-border bg-muted px-1.5 py-px font-mono text-2xs text-muted-foreground">
                {model.id}
              </span>
            </div>
            <TruncatedText text={model.description} className="line-clamp-1 text-xs text-muted-foreground" />
          </div>
        </div>
        <ChevronDown
          className={cn(
            "size-4 flex-shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && (
        <div className="space-y-4 border-t border-border px-4 py-3">
          <ModelSummaryRow model={model} />

          {/* Sequence */}
          {sequence.length > 0 && (
            <div>
              <SectionHeader label="Sequence" count={sequence.length} />
              <div className="space-y-1.5">
                {sequence.map((step, idx) => (
                  <div
                    key={step.id}
                    className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-1.5"
                  >
                    <span className="flex size-4 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-3xs font-bold text-primary-ink">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <TruncatedText text={step.actionLabel} className="text-xs font-semibold text-foreground" />
                      <p className="font-mono text-3xs text-muted-foreground">{step.label}</p>
                    </div>
                    {(() => {
                      const ext = step.modelFile.trim().match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase() ?? "file";
                      return (
                        <span
                          className={cn(
                            "rounded border px-1.5 py-px font-mono text-3xs font-bold uppercase",
                            ext === "json"
                              ? "border-info/30 bg-info/10 text-info"
                              : "border-primary/30 bg-primary/10 text-primary-ink"
                          )}
                        >
                          {ext}
                        </span>
                      );
                    })()}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detection Rules */}
          {rules.length > 0 && (
            <div>
              <SectionHeader label="Detection Rules" count={rules.length} />
              <div className="space-y-2">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-xl border border-border bg-background p-3"
                  >
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-sm font-bold text-foreground">{rule.name}</span>
                        <RuleSeverityBadge severity={rule.severity} />
                      </div>
                    </div>
                    <TruncatedText text={rule.description} className="mb-1.5 line-clamp-2 text-2xs leading-relaxed text-muted-foreground" />
                    <div className="flex flex-wrap gap-1">
                      {rule.tags.slice(0, 3).map((t) => (
                        <TagChip key={t} label={t} />
                      ))}
                      {rule.tags.length > 3 && (
                        <span className="rounded border border-primary/30 bg-primary/10 px-1.5 py-px text-2xs font-semibold text-primary-ink">
                          +{rule.tags.length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Activity log timeline (matches Incident Cases > Case Activity) ──────── */

const LOG_DOT: Record<LogEventLevel, string> = {
  info:    "border-info",
  passed:  "border-success",
  failed:  "border-severity-critical",
  warning: "border-warning",
};

function LogRow({ entry, isLast }: { entry: ActivityLogEntry; isLast: boolean }) {
  const isFailed = entry.level === "failed";
  return (
    <div className="relative flex gap-4">
      {/* Dot + vertical connector */}
      <div className="flex flex-col items-center">
        <div
          className={cn(
            "z-10 mt-0.5 size-3.5 flex-shrink-0 rounded-full border-2 bg-card",
            LOG_DOT[entry.level]
          )}
        />
        {!isLast && <div className="mt-1 w-px flex-1 bg-border" />}
      </div>

      {/* Content */}
      <div className={cn("min-w-0 pb-5", isLast && "pb-0")}>
        <p className="mb-0.5 font-mono text-xs text-muted-foreground">{entry.timestamp}</p>
        <p
          className={cn(
            "text-base font-semibold leading-snug",
            isFailed ? "text-severity-critical" : "text-foreground"
          )}
        >
          {entry.title}
        </p>
        {entry.detail && (
          <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{entry.detail}</p>
        )}
      </div>
    </div>
  );
}

/* ── Step result row (left column of result view) ────────────────────────── */

function StepResultRow({ step, idx }: { step: StepResult; idx: number }) {
  const passed = step.status === "passed";
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-lg border px-3 py-2.5",
        passed
          ? "border-success/30 bg-success/[0.07]"
          : "border-severity-critical/40 bg-severity-critical/[0.08]"
      )}
    >
      <span className="flex size-5 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-2xs font-bold text-primary-ink">
        {idx + 1}
      </span>
      <div className="min-w-0 flex-1">
        <TruncatedText text={step.label} className="text-sm font-semibold text-foreground" />
        <p className="font-mono text-2xs text-muted-foreground">{step.modelLabel}</p>
      </div>
      <span
        className={cn(
          "rounded-full border px-2 py-0.5 text-2xs font-bold uppercase tracking-wider",
          passed
            ? "border-success/30 bg-success/15 text-success"
            : "border-severity-critical/30 bg-severity-critical/15 text-severity-critical"
        )}
      >
        {passed ? "Passed" : "Failed"}
      </span>
    </div>
  );
}

/* ── Final result row (right column) ─────────────────────────────────────── */

function FinalResultRow({ entry }: { entry: FinalResultEntry }) {
  const passed = entry.status === "passed";
  return (
    <div className="flex items-center gap-3 px-3 py-1.5">
      <span className="w-10 flex-shrink-0 font-mono text-2xs text-muted-foreground/60">
        {entry.timestamp}
      </span>
      <span
        className={cn(
          "rounded-full border px-2 py-0.5 text-3xs font-bold uppercase tracking-wider",
          passed
            ? "border-success/30 bg-success/15 text-success"
            : "border-severity-critical/30 bg-severity-critical/15 text-severity-critical"
        )}
      >
        {passed ? "Passed" : "Failed"}
      </span>
      <TruncatedText text={entry.title} className="text-xs text-foreground" />
    </div>
  );
}

/* ── Triggered rule row ──────────────────────────────────────────────────── */

function TriggeredRuleRow({ rule }: { rule: TriggeredRuleSummary }) {
  const tone = {
    high:   "border-success/30 bg-success/10 text-success",
    medium: "border-warning/30 bg-warning/10 text-warning",
    low:    "border-severity-critical/30 bg-severity-critical/10 text-severity-critical",
  }[rule.confidence];

  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2.5">
      <span
        className={cn(
          "rounded-full border px-2 py-0.5 text-2xs font-bold uppercase tracking-wider",
          tone
        )}
      >
        {rule.confidence}
      </span>
      <div className="min-w-0 flex-1">
        <TruncatedText text={rule.ruleName} className="text-sm font-semibold text-foreground" />
        <p className="text-2xs text-muted-foreground">{rule.detectionType}</p>
      </div>
      <div className="flex flex-shrink-0 items-baseline gap-1 rounded-md border border-border bg-muted/40 px-2 py-1">
        <span className="text-md font-bold leading-none text-foreground">{rule.count}</span>
        <span className="text-3xs font-mono uppercase tracking-wider text-muted-foreground/70">
          {rule.count === 1 ? "trigger" : "triggers"}
        </span>
      </div>
    </div>
  );
}

/* ── Score cards ─────────────────────────────────────────────────────────── */

import { KpiCard as SharedKpiCard, type KpiTone } from "@accel/ui/components/shared/KpiCard";
import { DateRangeBar } from "@accel/ui/components/shared/DateRangeBar";

function ScoreHeroCard({ result, compact = false }: { result: AnalysisResult; compact?: boolean }) {
  const tone = result.status;
  const kpiTone: KpiTone =
    tone === "passed" ? "success" :
    tone === "failed" ? "severity-critical" :
    "warning";
  // Status moves into the SUB row (sentence-cased label) so the LABEL row stays uncluttered.
  const statusLabel = tone === "passed" ? "Passed" : tone === "failed" ? "Failed" : "Warning";
  return (
    <SharedKpiCard
      compact={compact}
      tone={kpiTone}
      label="Score"
      value={`${result.score}%`}
      sub={
        <span className={cn("inline-flex items-center gap-1.5 font-semibold",
          tone === "passed" ? "text-success" :
          tone === "failed" ? "text-severity-critical" :
          "text-warning"
        )}>
          <span className={cn("size-1.5 rounded-full",
            tone === "passed" ? "bg-success" :
            tone === "failed" ? "bg-severity-critical" :
            "bg-warning"
          )} />
          {statusLabel}
        </span>
      }
    />
  );
}

function MiniScoreCard({ label, value, tone, sub, compact = false }: { label: string; value: string; tone: "success" | "warning"; sub?: React.ReactNode; compact?: boolean }) {
  const kpiTone: KpiTone = tone === "success" ? "success" : "warning";
  return <SharedKpiCard compact={compact} tone={kpiTone} label={label} value={value} sub={sub} />;
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmtDisplay(d: Date) {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Seeded from the highest existing record rather than a hardcoded number, so
 * adding fixtures can never make a new run collide with one of them — which is
 * exactly what happened when the multi-model fixtures took ANY_008..011 while
 * this counter still started at 7.
 */
let _anyCtr = MOCK_PAST_ANALYSES.reduce((max, a) => {
  const n = Number(a.id.replace(/\D/g, ""));
  return Number.isFinite(n) && n > max ? n : max;
}, 0);

function nextAnalysisId() {
  _anyCtr += 1;
  return `ANY_${String(_anyCtr).padStart(3, "0")}`;
}

/**
 * `passRate` lets a multi-model run produce genuinely different outcomes per
 * model. Without it every model scores identically and the mixed-result case —
 * the whole reason this view exists — can never be seen.
 */
function buildSyntheticResult(modelSteps: number, modelRules: number, passRate = 0.6): AnalysisResult {
  const steps = Math.max(modelSteps, 1);
  const stepsPassed = Math.max(0, Math.min(steps, Math.round(steps * passRate)));
  const rulesTriggered = Math.max(1, Math.floor(modelRules * 0.75));
  const score = Math.round((stepsPassed / steps) * 100);
  const status: RunStatus = score >= 80 ? "passed" : score >= 60 ? "warning" : "failed";

  const baseResult = MOCK_PAST_ANALYSES[0].result;
  return {
    ...baseResult,
    stepsPassed,
    stepsTotal: steps,
    rulesTriggered,
    rulesTotal: Math.max(modelRules, 1),
    score,
    status,
    // Spreading baseResult alone left every model in a run reporting the same
    // finalResults, so the unified findings panel repeated one list N times
    // instead of showing where the models actually diverged.
    finalResults: buildFindings(steps, Math.max(modelRules, 1), passRate),
  };
}

/* ── Multi-model run helpers ─────────────────────────────────────────────── */

/** Every model run in an analysis — falls back to the legacy single-model shape. */
function modelRunsOf(a: PastAnalysis | null | undefined): ModelRun[] {
  if (!a) return [];
  if (a.modelRuns?.length) return a.modelRuns;
  return [{
    modelId: a.modelId,
    modelName: a.modelName,
    vlmId: a.vlmId,
    vlmName: a.vlmName,
    score: a.score,
    status: a.status,
    runState: a.runState,
    failure: a.failure,
    result: a.result,
  }];
}

/** "12 Nov 2026, 07:45" — the export stamp printed in the report footer. */
function exportStamp() {
  const n = new Date();
  return `${n.getDate()} ${n.toLocaleString("en-GB", { month: "short" })} ${n.getFullYear()}, ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
}

/** Exports a run as the branded Run Analysis Report (see runAnalysisReport.ts). */
function exportRunReport(runs: ModelRun[], run: PastAnalysis | null, vlmName: string, fallbackName: string) {
  exportRunAnalysisPdf({
    runId: run?.id,
    name: run?.name ?? fallbackName,
    vlmName,
    startedBy: run?.startedBy,
    completedAt: run?.completedAtDisplay ?? run?.createdAtDisplay,
    runtime: run?.runtimeDisplay,
    verdict: run?.verdict ?? "pending",
    verdictAt: run?.verdictAtDisplay,
    models: runs.map((mr) => ({ modelName: mr.modelName, status: mr.status, runState: mr.runState, failure: mr.failure, result: mr.result })),
    exportedAt: exportStamp(),
  });
}

/**
 * Roll several model outcomes into one run-level verdict. "warning" counts as
 * not-passed so a partial result can never be reported as a clean pass.
 */
function rollupStatus(runs: ModelRun[]): RunRollupStatus {
  if (runs.length === 0) return "failed";
  const passed = runs.filter((r) => r.runState === "completed" && r.status === "passed").length;
  if (passed === runs.length) return "passed";
  if (passed === 0) return "failed";
  return "mixed";
}

/** Count of models that did not come back clean — the headline number. */
function failedCount(runs: ModelRun[]): number {
  return runs.filter((r) => !(r.runState === "completed" && r.status === "passed")).length;
}

/**
 * Flatten every model's finalResults into one list. Failures lead, because a
 * mixed run is a triage task: the reader needs what broke before what held.
 */
function unifiedFindings(runs: ModelRun[]): UnifiedFinding[] {
  const rows: UnifiedFinding[] = [];
  runs.forEach((mr) => {
    if (mr.runState !== "completed") return;
    mr.result.finalResults.forEach((f) => {
      rows.push({
        id: `${mr.modelId}-${f.id}`,
        modelId: mr.modelId,
        modelName: mr.modelName,
        status: f.status,
        title: f.title,
        timestamp: f.timestamp,
      });
    });
  });
  return rows.sort((a, b) => {
    if (a.status !== b.status) return a.status === "failed" ? -1 : 1;
    return a.timestamp.localeCompare(b.timestamp);
  });
}

/* ── Analyzing progress stages ───────────────────────────────────────────── */

/* The pipeline stages and their timing live in useAnalysisRunStore: a run keeps
   going while the user works in other modules. */

/* ── Run Analysis quota & token economics (prototype pricing) ────────────── */

/** A run may carry up to three models; past that the result view stops being scannable. */
const MAX_MODELS_PER_RUN = 3;

const FREE_TRIAL_MINUTES = 10;
const TOKENS_PER_MINUTE = 10;
/* Token credits bought with a card. */
const CREDIT_PACKS: { tokens: number; price: number; tag?: string }[] = [
  { tokens: 100, price: 10 },
  { tokens: 500, price: 45, tag: "Popular" },
  { tokens: 1000, price: 80, tag: "Best value" },
];
/* Flat per-token rate for custom amounts — bulk packs above get the discount instead. */
const CUSTOM_TOKEN_RATE = 0.1;

/* Video length used when a clip's metadata can't be read (e.g. a stubbed file). */
const FALLBACK_DURATION_SEC = 480; // 8:00

/* Free-trial allowance, tracked in seconds so partial clips deduct precisely. */
const FREE_TRIAL_SECONDS = FREE_TRIAL_MINUTES * 60;

/**
 * Split a clip's cost across the free-trial pool (second-precise) and paid
 * tokens. Free seconds are consumed first; any remainder is billed to tokens
 * per whole minute (rounded up), matching the per-minute token packs.
 */
function billVideo(durationSec: number, freeSecondsLeft: number) {
  const clipSec = Math.max(1, Math.round(durationSec || FALLBACK_DURATION_SEC));
  const freeCoverSec = Math.min(Math.max(0, freeSecondsLeft), clipSec);
  const paidSec = clipSec - freeCoverSec;
  const paidMinutes = Math.ceil(paidSec / 60);
  return { clipSec, freeCoverSec, paidSec, paidMinutes, tokenCost: paidMinutes * TOKENS_PER_MINUTE };
}

/** mm:ss clock for a duration in seconds. */
function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Human "8 Min 50 Sec" / "10 Min" / "45 Sec" for a duration in seconds. */
function formatMinSec(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m > 0 && s > 0) return `${m} Min ${s} Sec`;
  if (m > 0) return `${m} Min`;
  return `${s} Sec`;
}

/* Saved payment methods (mock). */
type CardBrand = "Mastercard" | "Visa" | "JCB";
interface PaymentMethodMock {
  id: string;
  brand: CardBrand;
  last4: string;
  expiry: string;
  isDefault: boolean;
}
const INITIAL_PAYMENT_METHODS: PaymentMethodMock[] = [
  { id: "pm_1", brand: "Mastercard", last4: "3432", expiry: "08/27", isDefault: true },
  { id: "pm_2", brand: "Visa", last4: "3432", expiry: "11/26", isDefault: false },
  { id: "pm_3", brand: "JCB", last4: "3432", expiry: "05/28", isDefault: false },
];

function detectCardBrand(num: string): CardBrand {
  if (num.startsWith("4")) return "Visa";
  if (num.startsWith("35")) return "JCB";
  return "Mastercard";
}

/* Card-brand marks — inline SVG on a white chip (same approach as CoinIcon). */
function CardBrandLogo({ brand, className }: { brand: CardBrand; className?: string }) {
  return (
    <span
      className={cn(
        "flex h-6 w-9 flex-shrink-0 items-center justify-center rounded bg-white",
        className
      )}
    >
      {brand === "Mastercard" && (
        <svg viewBox="0 0 32 20" className="h-3.5" aria-hidden="true">
          <circle cx="13" cy="10" r="7" fill="#EB001B" />
          <circle cx="19" cy="10" r="7" fill="#F79E1B" />
          <path d="M16 4.6a7 7 0 0 0 0 10.8 7 7 0 0 0 0-10.8Z" fill="#FF5F00" />
        </svg>
      )}
      {brand === "Visa" && (
        <span className="font-sans text-[11px] font-black italic tracking-tight text-[#1A1F71]">
          VISA
        </span>
      )}
      {brand === "JCB" && (
        <span className="flex overflow-hidden rounded-sm">
          <span className="bg-[#0B4EA2] px-1 text-[9px] font-bold leading-4 text-white">J</span>
          <span className="bg-[#BE0027] px-1 text-[9px] font-bold leading-4 text-white">C</span>
          <span className="bg-[#00913A] px-1 text-[9px] font-bold leading-4 text-white">B</span>
        </span>
      )}
    </span>
  );
}

function formatEta(sec: number): string {
  if (sec <= 5) return "almost done";
  if (sec < 60) return `~${sec}s remaining`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `~${m}m ${s.toString().padStart(2, "0")}s remaining`;
}

function AnalysisLoadingScreen({ progress, onCancel }: { progress: ReturnType<typeof analysisProgress>; onCancel: () => void }) {
  const idx = progress.stage;
  /**
   * How long the whole run is expected to take.
   *
   * Read off the first stage's ETA rather than stored separately: at stage one
   * nothing has happened yet, so "remaining" and "total" are the same number
   * there. One source, so the two readouts below can never disagree.
   */
  const totalSec = ANALYSIS_STAGES[0].etaSec;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Run Analysis</h1>
        </div>
      </div>

      <Stepper current="result" />

      <div className="rounded-xl border border-border bg-card px-8 py-14">
        <div className="mx-auto flex max-w-md flex-col items-center gap-5">
          <div className="size-12 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
          <div className="text-center">
            <p className="text-md font-bold text-foreground">Analysing your footage</p>
            <p className="mt-1 text-sm text-muted-foreground">{progress.label}</p>
          </div>

          <div className="w-full">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-700"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between font-mono text-2xs text-muted-foreground">
              <span>{progress.pct}%</span>
              <span>
                Stage {idx + 1} of {ANALYSIS_STAGES.length}
              </span>
            </div>
          </div>

          {/* What the whole run costs in time, and what is left of it.

              Two figures rather than one because they answer different
              questions: the duration is what you would have been told before
              starting — it does not move — while the remaining figure is the
              only thing on this screen that reports progress in seconds. Shown
              side by side so the second reads as a share of the first. */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5">
              <Timer className="size-3 text-muted-foreground" />
              <span className="font-mono text-xs text-muted-foreground">
                Est. duration{" "}
                <strong className="text-foreground">{formatDuration(totalSec, "long")}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5">
              <Clock className="size-3 text-muted-foreground" />
              <span className="font-mono text-xs text-muted-foreground">
                <strong className="text-foreground">{formatEta(progress.remainingSec)}</strong>
              </span>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={onCancel} className="gap-1.5">
            <X className="size-3.5" />
            Cancel Analysis
          </Button>

          <p className="text-center text-2xs text-muted-foreground">
            You can carry on in other modules — the run keeps going. Its progress shows under the
            notification bell, and you'll get a notification when it's done.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Analysis failed screen ──────────────────────────────────────────────── */

function AnalysisFailedScreen({
  failure,
  onRetry,
  onBackToUpload,
  onNewAnalysis,
  onShowHistory,
}: {
  failure: RunFailure;
  onRetry: () => void;
  onBackToUpload: () => void;
  onNewAnalysis: () => void;
  onShowHistory: () => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-foreground">Run Analysis</h1>
        <div className="flex flex-shrink-0 items-center gap-2">
          <RunAnalysisTabs value="setup" onChange={onShowHistory} />
          <Button variant="outline" size="sm" onClick={onBackToUpload} className="gap-1.5">
            <ArrowLeft className="size-3.5" />
            Edit Setup
          </Button>
          <Button variant="outline" size="sm" onClick={onNewAnalysis} className="gap-1.5">
            <Plus className="size-3.5" />
            New Analysis
          </Button>
          <Button size="sm" onClick={onRetry} className="gap-1.5">
            <Sparkles className="size-3.5" />
            Retry Run
          </Button>
        </div>
      </div>

      <Stepper current="result" />

      <div className="overflow-hidden rounded-xl border border-severity-critical/30 bg-card">
        <div className="flex items-start gap-3 border-b border-severity-critical/25 bg-severity-critical/[0.06] px-5 py-4">
          <div className="flex size-9 flex-shrink-0 items-center justify-center rounded-full bg-severity-critical/15">
            <XCircle className="size-5 text-severity-critical" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold text-foreground">Analysis run failed</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              The pipeline did not complete. No results have been generated.
            </p>
          </div>
          <span className="mt-1 flex-shrink-0 rounded border border-severity-critical/30 bg-severity-critical/10 px-1.5 py-px font-mono text-2xs font-bold uppercase tracking-wider text-severity-critical">
            {failure.code}
          </span>
        </div>

        <div className="px-5 py-4">
          <p className="text-base font-semibold text-foreground">{failure.reason}</p>
          {failure.detail && (
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {failure.detail}
            </p>
          )}
          <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-2xs text-muted-foreground/60">
            <FileText className="size-3 flex-shrink-0" />
            This failed run has still been logged in your history for traceability.
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────── */
/* ─── Page ──────────────────────────────────────────────────────────────── */
/* ───────────────────────────────────────────────────────────────────────── */

/** What a background run hands back to the page. */
type FinishedRun = { modelRuns: ModelRun[]; newRun: PastAnalysis };

/** A run that finished and the page hasn't taken in yet. */
function finishedRun(): FinishedRun | null {
  const r = useAnalysisRunStore.getState().run;
  return r && r.status === "done" && !r.collected ? (r.payload as FinishedRun) : null;
}

export default function RunAnalysisPage({
  forcedState = "normal",
  onRetry,
}: {
  /** Prototype hook — forces the page's data-state (loading / empty / error / no-results). */
  forcedState?: RunForcedState;
  onRetry?: () => void;
} = {}) {
  const [tab, setTab] = React.useState<"analysis" | "history">("analysis");
  /* A run that finished while the user was in another module. */
  const [initialFinished] = React.useState(finishedRun);
  const initialFailed = initialFinished?.newRun.runState === "failed";

  // Flow state
  // Back on the page while a run is going (or just finished): show it.
  const [flowStep, setFlowStep] = React.useState<FlowStep>(() => {
    const r = useAnalysisRunStore.getState().run;
    return r && (r.status === "running" || !r.collected) ? "result" : "select";
  });
  const [selectedModelIds, setSelectedModelIds] = React.useState<string[]>([]);
  const [analysisName, setAnalysisName] = React.useState("");
  const [uploadedFile, setUploadedFile] = React.useState<{ name: string; size: string; durationSec: number } | null>(null);
  const [selectedVlmId, setSelectedVlmId] = React.useState<string | null>(initialFinished?.newRun.vlmId ?? MOCK_VLMS[0]?.id ?? null);

  /* Run Analysis quota — 10 free trial minutes (tracked in seconds), then top up with token credits (10 tokens/min). */
  const [freeSecondsRemaining, setFreeSecondsRemaining] = React.useState(FREE_TRIAL_SECONDS);
  const [tokenBalance, setTokenBalance] = React.useState(0);
  const [totalTokensPurchased, setTotalTokensPurchased] = React.useState(0);
  const [purchaseOpen, setPurchaseOpen] = React.useState(false);
  const [currentModelRuns, setCurrentModelRuns] = React.useState<ModelRun[] | null>(
    initialFinished && !initialFailed ? initialFinished.modelRuns : null
  );
  const [completedToast, setCompletedToast] = React.useState(!!initialFinished && !initialFailed);

  // Analysis loading flow (Fix #5)
  /* The run itself lives in useAnalysisRunStore so it outlives this page. */
  const bgRun = useAnalysisRunStore((s) => s.run);
  const isAnalyzing = bgRun?.status === "running";
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!isAnalyzing) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [isAnalyzing]);
  const progress = analysisProgress(bgRun ?? { startedAt: now, durationMs: ANALYSIS_DURATION_MS }, now);
  const [currentRunId, setCurrentRunId] = React.useState<string | null>(initialFinished?.newRun.id ?? null);
  const [currentFailure, setCurrentFailure] = React.useState<RunFailure | null>(
    initialFailed ? initialFinished?.newRun.failure ?? null : null
  );
  const currentRunIdRef = React.useRef<string | null>(initialFinished?.newRun.id ?? null);

  // Past analyses (history)
  const [pastAnalyses, setPastAnalyses] = React.useState<PastAnalysis[]>(() => [
    ...(initialFinished ? [initialFinished.newRun] : []),
    ...(useAnalysisRunStore.getState().history as PastAnalysis[]),
    ...MOCK_PAST_ANALYSES,
  ]);
  const [viewingPastId, setViewingPastId] = React.useState<string | null>(null);

  // Selector filters (step 1)
  const [modelSearch, setModelSearch] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState<string[]>([]);

  const allModels = MOCK_MODELS;
  const selectedModels = React.useMemo(
    () => selectedModelIds
      .map((id) => allModels.find((m) => m.id === id))
      .filter((m): m is ModelData => !!m),
    [allModels, selectedModelIds]
  );
  /** The model whose configuration is shown in the right-hand panel. */
  const focusedModel = selectedModels[selectedModels.length - 1] ?? null;

  function toggleModel(id: string) {
    setSelectedModelIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_MODELS_PER_RUN) {
        toast.message(`Up to ${MAX_MODELS_PER_RUN} models per run`, {
          description: "Remove one before adding another.",
        });
        return prev;
      }
      return [...prev, id];
    });
  }

  const filteredModels = React.useMemo(() => {
    const q = modelSearch.toLowerCase().trim();
    return allModels.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q) && !m.id.toLowerCase().includes(q)) return false;
      if (tagFilter.length > 0 && !tagFilter.every((t) => m.tags.includes(t))) return false;
      return true;
    });
  }, [allModels, modelSearch, tagFilter]);

  const allTags = React.useMemo(() => {
    const set = new Set<string>();
    allModels.forEach((m) => m.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [allModels]);

  function resetFlow() {
    setFlowStep("select");
    setSelectedModelIds([]);
    setAnalysisName("");
    setUploadedFile(null);
    setSelectedVlmId(null);
    setCurrentModelRuns(null);
    setCompletedToast(false);
    setCurrentRunId(null);
    setCurrentFailure(null);
    currentRunIdRef.current = null;
  }

  function handleCancelAnalysis() {
    useAnalysisRunStore.getState().cancel();
    setCurrentFailure(null);
    // Coming back mid-run, the upload form is empty — start from the top.
    setFlowStep(uploadedFile ? "upload" : "select");
  }

  // Probability that a freshly triggered run technically fails mid-pipeline.
  const FAILURE_PROBABILITY = 0.15;

  const FAILURE_LIBRARY: RunFailure[] = [
    {
      code: "VLM_UNAVAILABLE",
      reason: "Selected VLM is currently unreachable",
      detail: "The VLM service did not respond within the connection timeout. Choose another model or retry shortly.",
    },
    {
      code: "VLM_TIMEOUT",
      reason: "VLM inference exceeded the 2× footage duration SLA",
      detail: "Inference took longer than the per-run budget. Try a faster VLM or a shorter clip.",
    },
    {
      code: "INFERENCE_ERROR",
      reason: "Pipeline crashed during frame extraction",
      detail: "An internal worker stopped responding while decoding frames. The partial run was discarded.",
    },
    {
      code: "FOOTAGE_CORRUPT",
      reason: "Uploaded footage failed integrity check",
      detail: "Bitstream metadata was inconsistent past frame 312. Re-export the clip and retry.",
    },
  ];

  function handleRun() {
    if (selectedModels.length === 0) return;
    if (!analysisName.trim() || !uploadedFile || !selectedVlmId) return;

    // Every model runs its own inference pass over the clip, so the run is
    // billed per model rather than per upload.
    const billableSec = uploadedFile.durationSec * selectedModels.length;
    const bill = billVideo(billableSec, freeSecondsRemaining);
    if (tokenBalance < bill.tokenCost) { setPurchaseOpen(true); return; }
    if (bill.freeCoverSec > 0) setFreeSecondsRemaining((n) => n - bill.freeCoverSec);
    if (bill.tokenCost > 0) setTokenBalance((n) => n - bill.tokenCost);

    const vlm = MOCK_VLMS.find((v) => v.id === selectedVlmId)!;
    const now = new Date();

    // Spread pass rates across the selected models so mixed runs actually occur.
    const PASS_RATES = [1, 0.4, 0.5, 0.75];

    const modelRuns: ModelRun[] = selectedModels.map((model, i) => {
      const modelFailed = Math.random() < FAILURE_PROBABILITY;
      const result = buildSyntheticResult(
        Math.max(model.sequenceIds.length, 1),
        Math.max(model.attachedRuleIds.length, 1),
        PASS_RATES[i % PASS_RATES.length]
      );
      return {
        modelId: model.id,
        modelName: model.name,
        vlmId: vlm.id,
        vlmName: vlm.name,
        score: result.score,
        status: result.status,
        runState: modelFailed ? "failed" : "completed",
        failure: modelFailed
          ? FAILURE_LIBRARY[Math.floor(Math.random() * FAILURE_LIBRARY.length)]
          : undefined,
        result,
      };
    });

    // A run only counts as technically failed when every model crashed; one
    // crashed model alongside completed siblings is still a readable run.
    const allCrashed = modelRuns.every((r) => r.runState === "failed");
    const rollup = rollupStatus(modelRuns);
    const lead = modelRuns[0];

    const newRun: PastAnalysis = {
      id: nextAnalysisId(),
      name: analysisName.trim(),
      // Flat fields stay populated from the lead model so every existing
      // history/table consumer keeps working untouched.
      modelId: lead.modelId,
      modelName: modelRuns.length > 1 ? `${modelRuns.length} models` : lead.modelName,
      vlmId: vlm.id,
      vlmName: vlm.name,
      score: lead.score,
      status: rollup === "passed" ? "passed" : rollup === "failed" ? "failed" : "warning",
      tags: allCrashed
        ? ["Failed", "Script Error"]
        : [rollup === "passed" ? "Passed" : rollup === "failed" ? "Failed" : "Mixed", "Tested"],
      createdAt: now.toISOString(),
      createdAtDisplay: fmtDisplay(now),
      result: lead.result,
      runState: allCrashed ? "failed" : "completed",
      failure: allCrashed ? lead.failure : undefined,
      verdict: "pending",
      runtimeDisplay: allCrashed ? "\u2014" : `${28 + modelRuns.length * 6}s`,
      completedAtDisplay: fmtDisplay(now),
      startedBy: "Delbin Arkar",
      modelRuns,
    };

    // What the completion toast / notification will say, wherever the user is.
    const failed = failedCount(modelRuns);
    const outcome: AnalysisOutcome = allCrashed
      ? { tone: "error", title: "Analysis failed", description: `${newRun.name} · ${newRun.failure?.reason ?? "Run aborted mid-flow."}` }
      : rollup === "passed"
        ? {
            tone: "success",
            title: "Analysis completed",
            description: modelRuns.length > 1 ? `${newRun.name} · all ${modelRuns.length} checks passed` : `${newRun.name} · score ${lead.score}`,
          }
        : {
            tone: "warning",
            title: rollup === "mixed" ? "Analysis completed — mixed result" : "Analysis completed — checks failed",
            description: `${newRun.name} · ${failed} of ${modelRuns.length} check${modelRuns.length === 1 ? "" : "s"} failed`,
          };

    useAnalysisRunStore.getState().start({
      id: newRun.id,
      name: newRun.name,
      models: modelRuns.length,
      durationMs: ANALYSIS_DURATION_MS,
      outcome,
      payload: { modelRuns, newRun },
    });
    setNow(Date.now());
    setFlowStep("result");
    setCompletedToast(false);
    setCurrentModelRuns(null);
    setCurrentFailure(null);
    toast.message("Analysis started", {
      description: `${newRun.name} \u00b7 ${modelRuns.length} model${modelRuns.length === 1 ? "" : "s"} · you can keep working elsewhere`,
    });
  }

  function handleRetryRun() {
    // Re-trigger the same configuration; reuse the existing handleRun pathway.
    handleRun();
  }

  function handleSetVerdict(verdict: AnalysisVerdict) {
    const target = currentRunIdRef.current;
    if (!target) return;
    const now = new Date();
    const name = pastAnalyses.find((a) => a.id === target)?.name;
    const when = fmtDisplay(now);
    if (verdict === "approved") {
      toast.success("Approved for deployment", { description: name ? `${name} · ${when}` : when });
    } else if (verdict === "rejected") {
      toast.error("Rejected — needs improvement", { description: name ? `${name} · ${when}` : when });
    }
    setPastAnalyses((prev) =>
      prev.map((a) =>
        a.id === target
          ? {
              ...a,
              verdict,
              verdictAt: now.toISOString(),
              verdictAtDisplay: fmtDisplay(now),
            }
          : a
      )
    );
  }

  /* A run that finishes while this page is open is taken into history and
     shown. (One that finished while the user was elsewhere was read in when
     the page first rendered.) The bell's watcher toasts either way. */
  React.useEffect(() => {
    if (initialFinished) useAnalysisRunStore.getState().collect(initialFinished.newRun);
    return useAnalysisRunStore.subscribe((st, prev) => {
      const r = st.run;
      if (!r || r.status !== "done" || r.collected || prev.run?.status === "done") return;
      const { modelRuns, newRun } = r.payload as FinishedRun;
      setPastAnalyses((p) => (p.some((a) => a.id === newRun.id) ? p : [newRun, ...p]));
      setCurrentRunId(newRun.id);
      currentRunIdRef.current = newRun.id;
      setTab("analysis");
      setFlowStep("result");
      const failed = newRun.runState === "failed";
      setCurrentFailure(failed ? newRun.failure ?? null : null);
      setCurrentModelRuns(failed ? null : modelRuns);
      setCompletedToast(!failed);
      useAnalysisRunStore.getState().collect(newRun);
    });
  }, [initialFinished]);

  /* ─── Render ─── */

  return (
    <div className="flex h-full flex-col gap-4">

      {/* ── Tab content ── */}
      {tab === "analysis" ? (
        flowStep === "select" ? (
          <SelectStep
            selectedModelIds={selectedModelIds}
            onToggleModel={toggleModel}
            selectedModels={selectedModels}
            focusedModel={focusedModel}
            maxModels={MAX_MODELS_PER_RUN}
            allRules={MOCK_RULES}
            modelSearch={modelSearch}
            setModelSearch={setModelSearch}
            tagFilter={tagFilter}
            setTagFilter={setTagFilter}
            allTags={allTags}
            filteredModels={filteredModels}
            totalModels={allModels.length}
            onNext={() => setFlowStep("upload")}
            onShowHistory={() => setTab("history")}
            forcedState={forcedState}
            freeSecondsRemaining={freeSecondsRemaining}
            freeTrialMinutes={FREE_TRIAL_MINUTES}
            tokenBalance={tokenBalance}
            totalTokensPurchased={totalTokensPurchased}
            onOpenPurchase={() => setPurchaseOpen(true)}
          />
        ) : flowStep === "upload" ? (
          <UploadStep
            selectedModels={selectedModels}
            analysisName={analysisName}
            setAnalysisName={setAnalysisName}
            uploadedFile={uploadedFile}
            setUploadedFile={setUploadedFile}
            selectedVlmId={selectedVlmId}
            setSelectedVlmId={setSelectedVlmId}
            onBack={() => setFlowStep("select")}
            onRun={handleRun}
            freeSecondsRemaining={freeSecondsRemaining}
            freeTrialMinutes={FREE_TRIAL_MINUTES}
            tokenBalance={tokenBalance}
            totalTokensPurchased={totalTokensPurchased}
            onOpenPurchase={() => setPurchaseOpen(true)}
          />
        ) : isAnalyzing ? (
          <AnalysisLoadingScreen progress={progress} onCancel={handleCancelAnalysis} />
        ) : currentFailure ? (
          <AnalysisFailedScreen
            failure={currentFailure}
            onRetry={handleRetryRun}
            onBackToUpload={() => { setCurrentFailure(null); setFlowStep("upload"); }}
            onNewAnalysis={resetFlow}
            onShowHistory={() => setTab("history")}
          />
        ) : !currentModelRuns ? (
          <AnalysisLoadingScreen progress={progress} onCancel={handleCancelAnalysis} />
        ) : (
          <ResultStep
            modelRuns={currentModelRuns}
            vlmName={MOCK_VLMS.find((v) => v.id === selectedVlmId)?.name ?? ""}
            currentRun={pastAnalyses.find((a) => a.id === currentRunId) ?? null}
            completedToast={completedToast}
            onDismissToast={() => setCompletedToast(false)}
            onGoBack={resetFlow}
            onSetVerdict={handleSetVerdict}
          />
        )
      ) : (
        <HistoryTab
          pastAnalyses={pastAnalyses}
          onView={(id) => setViewingPastId(id)}
          onDelete={(id) => {
            const target = pastAnalyses.find((a) => a.id === id);
            setPastAnalyses((p) => p.filter((a) => a.id !== id));
            toast.success(`Analysis "${target?.name ?? id}" deleted`);
          }}
          onBackToAnalysis={() => setTab("analysis")}
          forcedState={forcedState}
          onRetry={onRetry}
        />
      )}

      {/* ── History detail drawer ── */}
      {viewingPastId && (
        <HistoryDetailDrawer
          analysis={pastAnalyses.find((a) => a.id === viewingPastId)!}
          onClose={() => setViewingPastId(null)}
        />
      )}

      {/* ── Purchase runs / credits modal ── */}
      <PurchaseRunsModal
        open={purchaseOpen}
        onClose={() => setPurchaseOpen(false)}
        tokenBalance={tokenBalance}
        onBuyTokens={(tokens) => {
          setTokenBalance((b) => b + tokens);
          setTotalTokensPurchased((t) => t + tokens);
          toast.success(`${tokens} token credits added`, {
            description: `New balance: ${tokenBalance + tokens} tokens.`,
          });
        }}
      />
    </div>
  );
}

/* ─── Step 1 ─────────────────────────────────────────────────────────────── */

/* ─── Forced data-states (loading / empty / error / no-results) ──────────── */

export type RunForcedState = "normal" | "loading" | "empty" | "error" | "noresults";

function ModelChooserSkeleton() {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}

/* Empty model list — no validated models to run an analysis on. */
function ModelListEmptyCTA() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center text-muted-foreground">
      <Cpu className="size-8 opacity-30" />
      <p className="text-sm">Create a model in the Model Management to continue.</p>
      <Button size="sm" className="gap-1.5" onClick={() => navigate("/models")}>
        <Plus className="size-4" />
        Create Model
      </Button>
    </div>
  );
}

function ContentError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-severity-critical/30 bg-severity-critical/[0.05] py-20 text-muted-foreground">
      <AlertTriangle className="size-8 text-severity-critical" />
      <p className="text-sm text-foreground">Couldn't load analysis history.</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

function HistoryNoResults({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-24 text-muted-foreground">
      <Search className="size-10 opacity-30" />
      <p className="text-sm font-medium text-foreground">No analyses match your filters</p>
      <p className="text-[12px]">Try a different status, model, or date range — or clear the active filters.</p>
      <Button variant="outline" size="sm" className="mt-1" onClick={onClear}>Clear filters</Button>
    </div>
  );
}

function HistorySkeletonRA() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[96px] animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-11 w-full animate-pulse rounded-xl bg-muted" />
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="h-10 border-b border-border bg-muted/30" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-border/60 px-4 py-3 last:border-0">
            <div className="h-3 w-16 animate-pulse rounded bg-muted" />
            <div className="h-3 flex-1 animate-pulse rounded bg-muted" />
            <div className="h-5 w-16 animate-pulse rounded-full bg-muted" />
            <div className="h-3 w-24 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Set Up / History tabs (top right of the Run Analysis and History pages) ── */

/** Switches between setting up a run and the past runs — same look as Model
 *  Deployment's Deploy / Models switch. */
function RunAnalysisTabs({ value, onChange }: { value: "setup" | "history"; onChange: (next: "setup" | "history") => void }) {
  const item = "h-full gap-1.5 rounded px-2.5 font-semibold data-[state=off]:hover:bg-muted data-[state=on]:bg-primary-fill data-[state=on]:text-primary-foreground data-[state=on]:shadow-none data-[state=on]:hover:text-primary-foreground";
  return (
    <SegmentedControl
      data-slot="run-analysis-tabs"
      type="single"
      value={value}
      onValueChange={(v) => v && v !== value && onChange(v as "setup" | "history")}
      aria-label="Run Analysis view"
      className="h-7 gap-0 rounded-md border border-border bg-background p-0.5"
    >
      <SegmentedControlItem value="setup" className={item}>
        Set Up
      </SegmentedControlItem>
      <SegmentedControlItem value="history" className={item}>
        History
      </SegmentedControlItem>
    </SegmentedControl>
  );
}

/* ── Run quota / token balance button (History-bar and Upload footer) ───── */

function RunQuotaButton({
  freeSecondsRemaining,
  freeTrialMinutes,
  tokenBalance,
  totalTokensPurchased,
  onOpenPurchase,
  className,
}: {
  freeSecondsRemaining: number;
  freeTrialMinutes: number;
  tokenBalance: number;
  totalTokensPurchased: number;
  onOpenPurchase: () => void;
  className?: string;
}) {
  const depleted = freeSecondsRemaining <= 0 && tokenBalance <= 0;
  const hasPurchased = totalTokensPurchased > 0;
  // Show a plain minute count when the balance is whole minutes, else "M Min S Sec".
  const remainingLabel =
    freeSecondsRemaining % 60 === 0
      ? String(freeSecondsRemaining / 60)
      : formatMinSec(freeSecondsRemaining);
  return (
    <button
      type="button"
      onClick={onOpenPurchase}
      title="View minutes & top up"
      className={cn(
        "flex h-7 items-center gap-2 rounded-md border px-2.5 text-sm font-semibold transition-colors",
        depleted
          ? "border-severity-critical/40 bg-severity-critical/10 text-severity-critical hover:bg-severity-critical/15"
          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
        className
      )}
    >
      <CoinIcon className="size-3.5" />
      {depleted ? (
        <span>No minutes left · <span className="underline">Buy more</span></span>
      ) : (
        <span>
          <span className="text-foreground">{remainingLabel}</span> / {freeTrialMinutes} Free Mins
          {hasPurchased && (
            <> · <span className="text-foreground">{tokenBalance}</span> Tokens</>
          )}
        </span>
      )}
    </button>
  );
}

function SelectStep({
  selectedModelIds,
  onToggleModel,
  selectedModels,
  focusedModel,
  maxModels,
  allRules,
  modelSearch,
  setModelSearch,
  tagFilter,
  setTagFilter,
  allTags,
  filteredModels,
  totalModels,
  onNext,
  onShowHistory,
  forcedState,
  freeSecondsRemaining,
  freeTrialMinutes,
  tokenBalance,
  totalTokensPurchased,
  onOpenPurchase,
}: {
  selectedModelIds: string[];
  onToggleModel: (id: string) => void;
  selectedModels: ModelData[];
  focusedModel: ModelData | null;
  maxModels: number;
  allRules: RuleData[];
  modelSearch: string;
  setModelSearch: (v: string) => void;
  tagFilter: string[];
  setTagFilter: (v: string[]) => void;
  allTags: string[];
  filteredModels: ModelData[];
  totalModels: number;
  onNext: () => void;
  onShowHistory: () => void;
  forcedState?: RunForcedState;
  freeSecondsRemaining: number;
  freeTrialMinutes: number;
  tokenBalance: number;
  totalTokensPurchased: number;
  onOpenPurchase: () => void;
}) {
  const isLoading = forcedState === "loading";
  const isEmpty = forcedState === "empty";
  return (
    <div className="flex h-full flex-col gap-4">

      <div className="flex min-h-8 items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-foreground">Run Analysis</h1>
        {!isLoading && (
          <div className="flex flex-shrink-0 items-center gap-2">
            <RunQuotaButton
              freeSecondsRemaining={freeSecondsRemaining}
              freeTrialMinutes={freeTrialMinutes}
              tokenBalance={tokenBalance}
              totalTokensPurchased={totalTokensPurchased}
              onOpenPurchase={onOpenPurchase}
            />
            <RunAnalysisTabs value="setup" onChange={onShowHistory} />
          </div>
        )}
      </div>

      <div className="flex flex-1 min-h-[520px] gap-4">

      {/* ── Left panel — model chooser ── */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex-shrink-0 border-b border-border px-5 py-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-md font-bold text-foreground">Choose AI Models</h2>
              <p className="text-sm text-muted-foreground">
                Pick up to {maxModels} of {totalModels} models to run against the same footage
              </p>
            </div>
            <span className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-semibold",
              selectedModelIds.length > 0
                ? "border-primary/40 bg-primary/10 text-primary-ink"
                : "border-border bg-muted text-muted-foreground"
            )}>
              {selectedModelIds.length} / {maxModels} selected
            </span>
          </div>

          <div className="grid grid-cols-[1fr_180px] gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
                placeholder="Search model"
                className="h-9 pl-9 text-base"
              />
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <button className={cn(
                  "h-9 inline-flex items-center justify-between gap-2 rounded-lg border bg-background px-3 text-base transition-colors hover:border-primary",
                  tagFilter.length > 0 ? "border-primary text-foreground" : "border-border text-muted-foreground"
                )}>
                  <TruncatedText
                    text={tagFilter.length === 0 ? "All tags" : tagFilter.length === 1 ? tagFilter[0] : `${tagFilter.length} tags`}
                    className="truncate"
                  />
                  <ChevronDown className="size-3.5 flex-shrink-0 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="max-h-[280px] w-56 overflow-y-auto p-1.5">
                {allTags.map((tag) => {
                  const checked = tagFilter.includes(tag);
                  return (
                    <button key={tag} onClick={() => setTagFilter(checked ? tagFilter.filter((x) => x !== tag) : [...tagFilter, tag])}
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-base text-muted-foreground hover:bg-muted hover:text-foreground">
                      <div className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded border transition-colors",
                        checked ? "border-primary bg-primary" : "border-muted-foreground/40")}>
                        {checked && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
                      </div>
                      {tag}
                    </button>
                  );
                })}
                {tagFilter.length > 0 && (
                  <button onClick={() => setTagFilter([])}
                    className="mt-1 w-full rounded px-2 py-1.5 text-center text-xs text-muted-foreground underline hover:text-primary-ink">
                    Clear all
                  </button>
                )}
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <ModelChooserSkeleton />
          ) : isEmpty ? (
            <ModelListEmptyCTA />
          ) : filteredModels.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-20 text-muted-foreground">
              <Search className="size-8 opacity-20" />
              <p className="text-sm">No models match your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
              {filteredModels.map((m) => (
                <ModelChooserCard
                  key={m.id}
                  model={m}
                  selected={selectedModelIds.includes(m.id)}
                  order={selectedModelIds.indexOf(m.id)}
                  disabled={!selectedModelIds.includes(m.id) && selectedModelIds.length >= maxModels}
                  onClick={() => onToggleModel(m.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Right panel — configuration ── */}
      <div className="flex w-[440px] flex-shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
        {isLoading ? (
          <div className="flex h-full flex-col gap-3 p-5">
            <div className="h-5 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
            <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
            <div className="mt-auto h-10 w-full animate-pulse rounded-md bg-muted" />
          </div>
        ) : selectedModels.length > 1 ? (
          <SelectedModelsPanel
            models={selectedModels}
            onRemove={onToggleModel}
            onNext={onNext}
          />
        ) : focusedModel ? (
          <ModelConfigurePanel
            model={focusedModel}
            allRules={allRules}
            onNext={onNext}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
            <div className="flex size-14 items-center justify-center rounded-full border border-dashed border-border">
              <Plus className="size-6" />
            </div>
            <p className="text-base">Select a model to configure</p>
            <p className="text-xs text-muted-foreground">
              Add up to {maxModels} to run them against the same clip in one pass.
            </p>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}

/* ─── Step 2 ─────────────────────────────────────────────────────────────── */

/* ── Detection zones for the clip + which rule events each zone applies to ──
   Opens the same zone-drawing modal as Model Deployment, over the uploaded
   footage. Its Settings tab binds each rule event (Object Detected, Enters
   Zone…) to the zones it applies to; none picked means the whole frame. */

type ZoneBindings = Record<string, string[]>;

function ZoneBindingSettings({
  zones,
  bindings,
  setBindings,
}: {
  zones: BoundaryZone[];
  bindings: ZoneBindings;
  setBindings: React.Dispatch<React.SetStateAction<ZoneBindings>>;
}) {
  if (zones.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-sm italic text-muted-foreground">
        Draw a zone first, then choose which rules it applies to.
      </p>
    );
  }
  const options = zones.map((z) => ({ value: z.id, label: z.label }));
  return (
    <div data-slot="zone-bindings">
      <p className="border-b border-border px-4 py-2.5 text-xs text-muted-foreground">
        Pick the zones each rule watches. A rule with none watches the whole frame.
      </p>
      <ul className="divide-y divide-border/60">
        {EVENT_TEMPLATES.map((ev) => (
          <li key={ev.id} className="flex items-center gap-3 px-4 py-2">
            <span className="min-w-0 flex-1 text-sm text-foreground">{ev.name}</span>
            <FilterDropdown
              label="Whole frame"
              options={options}
              selected={bindings[ev.id] ?? []}
              onChange={(next) => setBindings((b) => ({ ...b, [ev.id]: next }))}
              className="w-32 flex-shrink-0 px-2.5 py-1.5 text-sm"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetectionZoneField({
  footageName,
  zones,
  setZones,
  bindings,
  setBindings,
}: {
  footageName: string;
  zones: BoundaryZone[];
  setZones: React.Dispatch<React.SetStateAction<BoundaryZone[]>>;
  bindings: ZoneBindings;
  setBindings: React.Dispatch<React.SetStateAction<ZoneBindings>>;
}) {
  const [drawOpen, setDrawOpen] = React.useState(false);
  // Edits in the modal stay a draft until Save Changes; closing it discards them.
  const [draftZones, setDraftZones] = React.useState<BoundaryZone[]>(zones);
  const [draftBindings, setDraftBindings] = React.useState<ZoneBindings>(bindings);

  function open() {
    setDraftZones(zones);
    setDraftBindings(bindings);
    setDrawOpen(true);
  }

  return (
    <div data-slot="detection-zone-field">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Set Detection Zone
      </p>
      <ItemButton
        variant="plain"
        onClick={open}
        className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-3 text-left hover:bg-muted/30"
      >
        <span className="flex size-8 flex-shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
          <MousePointerSquareDashed className="size-4 text-muted-foreground" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">Detection zones</span>
          <span className="block truncate text-xs text-muted-foreground">
            {zones.length === 0 ? "Whole frame · draw zones to focus" : zones.map((z) => z.label).join(", ")}
          </span>
        </span>
        <span className="flex-shrink-0 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-2xs font-semibold text-primary-ink">
          {zones.length} Zone{zones.length === 1 ? "" : "s"}
        </span>
        <ChevronRight className="size-4 flex-shrink-0 text-muted-foreground" />
      </ItemButton>

      <DrawZoneModal
        open={drawOpen}
        cameraName={footageName}
        title="Set Detection Zones"
        subtitle="Draw the areas the selected models should watch in this clip. Add as many zones as you need."
        existingZones={draftZones}
        live={false}
        settings={<ZoneBindingSettings zones={draftZones} bindings={draftBindings} setBindings={setDraftBindings} />}
        onClose={() => setDrawOpen(false)}
        onSave={(label, box) =>
          setDraftZones((z) => [...z, { id: `zone-${z.length + 1}-${Math.random().toString(36).slice(2, 5)}`, label, box }])
        }
        onUpdateZone={(zoneId, label) => setDraftZones((z) => z.map((x) => (x.id === zoneId ? { ...x, label } : x)))}
        onRemoveZone={(zoneId) => {
          setDraftZones((z) => z.filter((x) => x.id !== zoneId));
          // A removed zone drops out of every binding.
          setDraftBindings((b) => Object.fromEntries(Object.entries(b).map(([k, ids]) => [k, ids.filter((id) => id !== zoneId)])));
        }}
        onUpdateZoneBox={(zoneId, box) => setDraftZones((z) => z.map((x) => (x.id === zoneId ? { ...x, box } : x)))}
        showBack={false}
        primaryAction={{
          label: "Save Changes",
          chevron: false,
          onClick: () => {
            setZones(draftZones);
            setBindings(draftBindings);
            setDrawOpen(false);
          },
        }}
      />
    </div>
  );
}

function UploadStep({
  selectedModels,
  analysisName,
  setAnalysisName,
  uploadedFile,
  setUploadedFile,
  selectedVlmId,
  setSelectedVlmId,
  onBack,
  onRun,
  freeSecondsRemaining,
  freeTrialMinutes,
  tokenBalance,
  totalTokensPurchased,
  onOpenPurchase,
}: {
  selectedModels: ModelData[];
  analysisName: string;
  setAnalysisName: (v: string) => void;
  uploadedFile: { name: string; size: string; durationSec: number } | null;
  setUploadedFile: (f: { name: string; size: string; durationSec: number } | null) => void;
  selectedVlmId: string | null;
  setSelectedVlmId: (id: string) => void;
  onBack: () => void;
  onRun: () => void;
  freeSecondsRemaining: number;
  freeTrialMinutes: number;
  tokenBalance: number;
  totalTokensPurchased: number;
  onOpenPurchase: () => void;
}) {
  const [errors, setErrors] = React.useState<{ name?: string; file?: string; vlm?: string }>({});
  const [zones, setZones] = React.useState<BoundaryZone[]>([]);
  const [zoneBindings, setZoneBindings] = React.useState<ZoneBindings>({});
  const depleted = freeSecondsRemaining <= 0 && tokenBalance <= 0;

  // Billing for the uploaded clip: free-trial seconds first, then tokens.
  // One inference pass per model, so the clip is billed modelCount times.
  const modelCount = Math.max(1, selectedModels.length);
  const bill = uploadedFile
    ? billVideo(uploadedFile.durationSec * modelCount, freeSecondsRemaining)
    : null;

  const freeLeftLabel =
    freeSecondsRemaining % 60 === 0
      ? `${freeSecondsRemaining / 60} Free Min${freeSecondsRemaining === 60 ? "" : "s"}`
      : formatMinSec(freeSecondsRemaining);
  const runsLeftLabel = freeSecondsRemaining > 0
    ? ` (${freeLeftLabel} left)`
    : tokenBalance > 0
      ? ` (${tokenBalance} Tokens left)`
      : "";
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  // Run stays off until everything on this page is filled in, zones included.
  const missing = [
    !analysisName.trim() && "an analysis name",
    !uploadedFile && "a video",
    !selectedVlmId && "an AI model",
    zones.length === 0 && "at least one zone",
  ].filter((m): m is string => !!m);
  const missingText =
    missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}` : missing[0];

  function handleRunClick() {
    if (depleted) {
      onOpenPurchase();
      return;
    }
    const next: { name?: string; file?: string; vlm?: string } = {};
    if (!analysisName.trim()) next.name = "Analysis name is required.";
    if (!uploadedFile) next.file = "Upload a video file to analyze.";
    if (!selectedVlmId) next.vlm = "Select a VLM model.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    // Not enough tokens to cover the minutes beyond the free trial → top up.
    if (bill && tokenBalance < bill.tokenCost) { onOpenPurchase(); return; }
    setConfirmOpen(true);
  }

  function confirmRun() {
    setConfirmOpen(false);
    onRun();
  }

  return (
    <div className="flex h-[calc(100vh-6rem)] min-h-[520px] flex-col gap-5">

      {/* Top actions */}
      <div className="flex min-h-8 flex-shrink-0 items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-foreground">Run Analysis</h1>
        <div className="flex flex-shrink-0 items-center gap-2">
          <RunQuotaButton
            freeSecondsRemaining={freeSecondsRemaining}
            freeTrialMinutes={freeTrialMinutes}
            tokenBalance={tokenBalance}
            totalTokensPurchased={totalTokensPurchased}
            onOpenPurchase={onOpenPurchase}
          />
          <Button variant="outline" size="sm" onClick={onBack} className="gap-1.5">
            <ArrowLeft className="size-3.5" />
            Go Back
          </Button>
        </div>
      </div>

      <div className="flex-shrink-0"><Stepper current="upload" /></div>

      {/* Scrollable middle region — header/footer stay put, this scrolls if content overflows. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Shared heading sits above both columns so their first labels align. */}
        <p className="mb-3 text-md font-bold text-foreground">Analysis Information</p>

        <div className="grid grid-cols-3 gap-5 pb-1">

          {/* ── Column 1: analysis info + uploader ── */}
          <div className="space-y-4">
            <div>
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Analysis Name
                </label>
                <Input
                  value={analysisName}
                  onChange={(e) => {
                    setAnalysisName(e.target.value);
                    if (e.target.value.trim()) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="Enter analysis name (e.g. Model A Analysis)"
                  className="h-10 text-base"
                  aria-invalid={!!errors.name}
                />
                {errors.name && <p className="mt-1 text-xs text-severity-critical">{errors.name}</p>}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Video Footage
                </label>
                <VideoUploader
                  file={uploadedFile}
                  onUpload={(f) => {
                    setUploadedFile(f);
                    setErrors((prev) => ({ ...prev, file: undefined }));
                  }}
                  onClear={() => setUploadedFile(null)}
                  invalid={!!errors.file}
                />
                {errors.file && <p className="mt-1 text-xs text-severity-critical">{errors.file}</p>}
              </div>
            </div>

            <DetectionZoneField
              footageName={uploadedFile?.name ?? "Uploaded footage"}
              zones={zones}
              setZones={setZones}
              bindings={zoneBindings}
              setBindings={setZoneBindings}
            />
          </div>

          {/* ── Column 2: Select VLM Model — sits before the selected model column ── */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Select VLM Model
            </p>
            <div
              className={cn(
                "overflow-hidden rounded-xl border border-border bg-card",
                errors.vlm && "border-severity-critical"
              )}
            >
              <div className="border-b border-border bg-muted/20 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-3.5 text-primary-ink" />
                  <p className="text-base font-bold text-foreground">SOP VLM for Reasoning</p>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  AI will describe &amp; reason about the footage
                </p>
              </div>
              <div className="h-[316px] space-y-1.5 overflow-y-auto p-2">
                {MOCK_VLMS.map((vlm) => (
                  <VLMRow
                    key={vlm.id}
                    vlm={vlm}
                    selected={selectedVlmId === vlm.id}
                    onClick={() => {
                      setSelectedVlmId(vlm.id);
                      setErrors((prev) => ({ ...prev, vlm: undefined }));
                    }}
                  />
                ))}
              </div>
            </div>
            {errors.vlm && <p className="mt-1 text-xs text-severity-critical">{errors.vlm}</p>}
          </div>

          {/* ── Column 3: selected model(s) ── */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {selectedModels.length > 1 ? `Selected Models (${selectedModels.length})` : "Selected Model"}
            </p>
            <div className="space-y-2">
              {selectedModels.map((m) => (
                <SelectedModelCard key={m.id} model={m} allRules={MOCK_RULES} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom bar: clip cost + primary CTA — always visible, outside the scroll region ── */}
      <div className="flex flex-shrink-0 items-center justify-between gap-3 border-t border-border pt-4">
        {bill ? (
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <CoinIcon className="size-3.5" />
            {bill.tokenCost > 0 ? (
              <>
                <span className="font-semibold text-foreground">{bill.tokenCost} Tokens</span> for this {formatMinSec(bill.clipSec)} clip
                {bill.freeCoverSec > 0 && <> · {formatMinSec(bill.freeCoverSec)} free applied</>}
              </>
            ) : (
              <>This {formatMinSec(bill.clipSec)} clip is <span className="font-semibold text-foreground">covered by your free trial</span></>
            )}
          </p>
        ) : (
          <span className="text-xs text-muted-foreground/60">Upload a clip to see its cost</span>
        )}
        <div data-slot="run-cta" className="flex min-w-0 items-center gap-3">
          {!depleted && missingText && (
            <span className="truncate text-xs text-muted-foreground">Add {missingText} to run</span>
          )}
          <Button size="sm" onClick={handleRunClick} disabled={depleted || missing.length > 0} className="flex-shrink-0 gap-1.5">
            <Sparkles className="size-3.5" />
            Run Analysis{runsLeftLabel}
          </Button>
        </div>
      </div>

      <RunConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={confirmRun}
        clipSec={bill?.clipSec ?? 0}
        freeCoverSec={bill?.freeCoverSec ?? 0}
        paidMinutes={bill?.paidMinutes ?? 0}
        tokenCost={bill?.tokenCost ?? 0}
        tokenBalance={tokenBalance}
      />
    </div>
  );
}

/* ── Run confirmation modal — review usage & confirm ────────────────────── */

export function RunConfirmModal({
  open,
  onClose,
  onConfirm,
  clipSec,
  freeCoverSec,
  paidMinutes,
  tokenCost,
  tokenBalance,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  clipSec: number;
  freeCoverSec: number;
  paidMinutes: number;
  tokenCost: number;
  tokenBalance: number;
}) {
  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader
          title="Run this analysis?"
          description="Start the analysis against your uploaded footage. Free-trial minutes are used first, then tokens."
          icon={Sparkles}
        />

        <ModalBody className="space-y-3">
          <p className="text-sm text-muted-foreground">Free-trial minutes are used first, then tokens.</p>

          {/* What the clip uses, then what the run costs */}
          <div data-slot="confirm-run-cost" className="overflow-hidden rounded-lg border border-border">
            <div className="divide-y divide-border">
              <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                <span className="text-muted-foreground">Clip length</span>
                <span className="font-semibold text-foreground">{formatMinSec(clipSec)}</span>
              </div>
              {freeCoverSec > 0 && (
                <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <span className="text-muted-foreground">From free trial</span>
                  <span className="font-semibold text-foreground">{formatMinSec(freeCoverSec)}</span>
                </div>
              )}
              {paidMinutes > 0 && (
                <div className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <span className="text-muted-foreground">Billed to tokens</span>
                  <span className="font-semibold text-foreground">{paidMinutes} Min</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3.5 py-3">
              <span className="text-sm font-semibold text-foreground">Cost of this run</span>
              {tokenCost > 0 ? (
                <span className="text-right">
                  <span className="flex items-center justify-end gap-1.5 font-mono text-lg font-bold text-primary-ink">
                    <CoinIcon className="size-4" />
                    {tokenCost.toLocaleString()} Tokens
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Balance after: <span className="font-semibold text-foreground">{(tokenBalance - tokenCost).toLocaleString()}</span>
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-lg font-bold text-success">
                  <CheckCircle2 className="size-4" />
                  Free
                </span>
              )}
            </div>
          </div>
        </ModalBody>

        <ModalFooter>
          <Button size="sm" className="gap-1.5" onClick={onConfirm}>
            <Sparkles className="size-3.5" />
            Run Analysis
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Purchase runs / credits modal ───────────────────────────────────────── */

export function PurchaseRunsModal({
  open,
  onClose,
  tokenBalance,
  onBuyTokens,
}: {
  open: boolean;
  onClose: () => void;
  tokenBalance: number;
  onBuyTokens: (tokens: number) => void;
}) {
  /* Either a preset CREDIT_PACKS index, or "custom" for the number-of-runs stepper above it. */
  const [selection, setSelection] = React.useState<number | "custom">(1);
  const [customMinutes, setCustomMinutes] = React.useState(10);

  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethodMock[]>(INITIAL_PAYMENT_METHODS);
  const [selectedPaymentId, setSelectedPaymentId] = React.useState<string>(
    INITIAL_PAYMENT_METHODS.find((p) => p.isDefault)?.id ?? INITIAL_PAYMENT_METHODS[0].id
  );
  /* Inline card form — "add" appends a new card, "edit" updates the given id. */
  const [cardForm, setCardForm] = React.useState<{ mode: "add" | "edit"; id?: string } | null>(null);
  const [cardName, setCardName] = React.useState("");
  const [cardNumber, setCardNumber] = React.useState("");
  const [expiry, setExpiry] = React.useState("");
  const [cvc, setCvc] = React.useState("");
  const [cardErrors, setCardErrors] = React.useState<{ name?: string; number?: string; expiry?: string; cvc?: string }>({});

  // Reset the card form each time the modal opens (adjust state during render).
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setCardErrors({});
      setCardForm(null);
    }
  }

  const customTokens = customMinutes * TOKENS_PER_MINUTE;
  const customPrice = Math.round(customTokens * CUSTOM_TOKEN_RATE * 100) / 100;
  const chosen =
    selection === "custom"
      ? { tokens: customTokens, price: customPrice }
      : { tokens: CREDIT_PACKS[selection].tokens, price: CREDIT_PACKS[selection].price };

  function resetCardForm() {
    setCardForm(null);
    setCardErrors({});
    setCardName(""); setCardNumber(""); setExpiry(""); setCvc("");
  }

  function openAddCard() {
    setCardName(""); setCardNumber(""); setExpiry(""); setCvc("");
    setCardErrors({});
    setCardForm({ mode: "add" });
  }

  function openEditCard(pm: PaymentMethodMock) {
    setCardName(""); setCardNumber(""); setExpiry(pm.expiry); setCvc("");
    setCardErrors({});
    setCardForm({ mode: "edit", id: pm.id });
  }

  function removeCard(id: string) {
    setPaymentMethods((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      // Keep a default and a valid selection alive.
      if (remaining.length > 0 && !remaining.some((p) => p.isDefault)) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      if (id === selectedPaymentId && remaining.length > 0) {
        setSelectedPaymentId(remaining.find((p) => p.isDefault)?.id ?? remaining[0].id);
      }
      return remaining;
    });
  }

  function saveCard() {
    const cleaned = cardNumber.replace(/\s/g, "");
    const isEdit = cardForm?.mode === "edit";
    const next: typeof cardErrors = {};
    if (!cardName.trim()) next.name = "Name on card is required.";
    // On edit, the number may be left blank to keep the existing card.
    if (!(isEdit && cleaned.length === 0) && cleaned.length < 13) next.number = "Enter a valid card number.";
    if (!/^\d{2}\/\d{2}$/.test(expiry)) next.expiry = "Enter a valid expiry (MM/YY).";
    if (!(isEdit && cvc.length === 0) && cvc.length < 3) next.cvc = "Enter a valid CVC.";
    setCardErrors(next);
    if (Object.keys(next).length > 0) return;

    if (isEdit && cardForm?.id) {
      const editId = cardForm.id;
      setPaymentMethods((prev) =>
        prev.map((p) =>
          p.id === editId
            ? {
                ...p,
                expiry,
                ...(cleaned.length >= 13 ? { brand: detectCardBrand(cleaned), last4: cleaned.slice(-4) } : {}),
              }
            : p
        )
      );
    } else {
      const newCard: PaymentMethodMock = {
        id: `pm_${paymentMethods.length + 1}_${cleaned.slice(-4)}`,
        brand: detectCardBrand(cleaned),
        last4: cleaned.slice(-4),
        expiry,
        isDefault: paymentMethods.length === 0,
      };
      setPaymentMethods((prev) => [...prev, newCard]);
      setSelectedPaymentId(newCard.id);
    }
    resetCardForm();
  }

  function handlePay() {
    onBuyTokens(chosen.tokens);
    onClose();
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Top up Run Analysis"
          description="Buy token credits and pay with a saved payment method."
          icon={CoinIcon}
        />

        <ModalBody className="space-y-5">
          {/* ── Token balance — hero ── */}
          <div className="rounded-xl border border-primary/25 bg-primary/[0.06] px-5 py-6 text-center">
            <p className="text-2xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
              Token Balance
            </p>
            <p className="mt-2 flex items-center justify-center gap-2.5 font-mono text-4xl font-bold text-primary-ink">
              <CoinIcon className="size-7" />
              {tokenBalance.toLocaleString()}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">credits available to run your videos ({TOKENS_PER_MINUTE} Tokens / Min)</p>
          </div>

          {/* ── Custom amount — number of minutes ── */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Number of Minutes
            </label>
            <div
              className={cn(
                "rounded-lg border p-4 transition-colors",
                selection === "custom" ? "border-primary bg-primary/5" : "border-border bg-card"
              )}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => { setCustomMinutes((n) => Math.max(1, n - 1)); setSelection("custom"); }}
                  className="flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                >
                  <Minus className="size-3.5" />
                </button>
                <input
                  type="number"
                  value={customMinutes}
                  onFocus={() => setSelection("custom")}
                  onChange={(e) => {
                    setCustomMinutes(Math.max(1, Math.min(999, Number(e.target.value) || 1)));
                    setSelection("custom");
                  }}
                  className="h-9 w-20 rounded-md border border-input bg-background text-center font-mono text-base text-foreground focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => { setCustomMinutes((n) => Math.min(999, n + 1)); setSelection("custom"); }}
                  className="flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                >
                  <Plus className="size-3.5" />
                </button>
                <span className="ml-auto inline-flex items-center gap-1 font-mono text-sm text-muted-foreground">
                  = <CoinIcon className="size-3.5" /> {customTokens} Tokens
                </span>
              </div>
              <p className="mt-2 flex items-center justify-between text-2xs text-muted-foreground">
                <span>{TOKENS_PER_MINUTE} Tokens per Minute · no bulk discount</span>
                <span className="font-mono text-foreground">SGD ${customPrice.toFixed(2)}</span>
              </p>
            </div>
          </div>

          {/* ── Recommended credit packs ── */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Recommended
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CREDIT_PACKS.map((p, i) => (
                <button
                  key={p.tokens}
                  type="button"
                  onClick={() => setSelection(i)}
                  className={cn(
                    "relative flex flex-col items-center gap-0.5 rounded-lg border px-2 py-3 text-center transition-colors",
                    selection === i ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40"
                  )}
                >
                  {p.tag && (
                    <span className="absolute -top-2 rounded-full bg-secondary px-1.5 py-0.5 text-3xs font-bold uppercase tracking-wider text-white">{p.tag}</span>
                  )}
                  <span className="inline-flex items-center gap-1 font-mono text-md font-bold text-foreground">
                    <CoinIcon className="size-3.5" />{p.tokens}
                  </span>
                  <span className="text-2xs text-muted-foreground/70">≈ {Math.floor(p.tokens / TOKENS_PER_MINUTE)} Min</span>
                  <span className="text-xs text-muted-foreground">SGD ${p.price}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ── Payment method ── */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Payment Method
            </label>
            <div className="space-y-2">
              {paymentMethods.map((pm) => {
                const active = selectedPaymentId === pm.id;
                return (
                  <div
                    key={pm.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedPaymentId(pm.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedPaymentId(pm.id); }
                    }}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 transition-colors",
                      active ? "border-primary bg-primary/[0.04]" : "border-border bg-card hover:border-primary/40"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-4 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        active ? "border-primary" : "border-muted-foreground/40"
                      )}
                    >
                      {active && <span className="size-2 rounded-full bg-primary" />}
                    </span>
                    <CardBrandLogo brand={pm.brand} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold text-foreground">Saved {pm.brand}</span>
                        {pm.isDefault && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
                            Default Payment
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">•••• •••• •••• {pm.last4}</p>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); openEditCard(pm); }}
                        className="text-sm font-medium text-primary-ink hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); removeCard(pm.id); }}
                        className="text-sm font-medium text-severity-critical hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}

              {cardForm ? (
                <div className="space-y-3 rounded-lg border border-primary/40 bg-card p-3.5">
                  <p className="text-sm font-semibold text-foreground">
                    {cardForm.mode === "edit" ? "Edit card" : "Add new card"}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Name on Card</label>
                      <Input value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="Delbin Arkar" aria-invalid={!!cardErrors.name} />
                      {cardErrors.name && <p className="mt-1 text-xs text-severity-critical">{cardErrors.name}</p>}
                    </div>
                    <div className="col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Card Number</label>
                      <Input
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 "))}
                        placeholder={cardForm.mode === "edit" ? "Leave blank to keep current card" : "4242 4242 4242 4242"}
                        className="font-mono"
                        aria-invalid={!!cardErrors.number}
                      />
                      {cardErrors.number && <p className="mt-1 text-xs text-severity-critical">{cardErrors.number}</p>}
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Expiry</label>
                      <Input
                        value={expiry}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setExpiry(d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                        }}
                        placeholder="MM/YY"
                        className="font-mono"
                        aria-invalid={!!cardErrors.expiry}
                      />
                      {cardErrors.expiry && <p className="mt-1 text-xs text-severity-critical">{cardErrors.expiry}</p>}
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">CVC</label>
                      <Input
                        value={cvc}
                        onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder={cardForm.mode === "edit" ? "•••" : "123"}
                        className="font-mono"
                        aria-invalid={!!cardErrors.cvc}
                      />
                      {cardErrors.cvc && <p className="mt-1 text-xs text-severity-critical">{cardErrors.cvc}</p>}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={resetCardForm}>
                      <X className="size-3.5" />
                      Cancel
                    </Button>
                    <Button size="sm" className="gap-1.5" onClick={saveCard}>
                      <Check className="size-3.5" />
                      {cardForm.mode === "edit" ? "Save changes" : "Save card"}
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openAddCard}
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted/70"
                >
                  <Plus className="size-4" />
                  Add New Card
                </button>
              )}
            </div>
          </div>
        </ModalBody>

        <ModalFooter>
          <Button
            className="gap-1.5"
            onClick={handlePay}
            disabled={paymentMethods.length === 0 || !!cardForm}
          >
            <CreditCard className="size-3.5" />
            Pay ${chosen.price.toFixed(2)} · Get {chosen.tokens} Tokens
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Verdict badge (shown once user has approved/rejected a run) ─────────── */

function VerdictBadge({
  verdict,
  verdictAtDisplay,
}: {
  verdict: AnalysisVerdict;
  verdictAtDisplay?: string;
}) {
  if (verdict === "pending") return null;
  const isApproved = verdict === "approved";
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border px-3 py-1.5",
        isApproved
          ? "border-success/40 bg-success/10"
          : "border-severity-critical/40 bg-severity-critical/10"
      )}
    >
      {isApproved ? (
        <CheckCircle2 className="size-4 text-success" />
      ) : (
        <XCircle className="size-4 text-severity-critical" />
      )}
      <div className="leading-tight">
        <p
          className={cn(
            "text-sm font-bold",
            isApproved ? "text-success" : "text-severity-critical"
          )}
        >
          {isApproved ? "Approved for Deployment" : "Rejected — Needs Improvement"}
        </p>
        {verdictAtDisplay && (
          <p className="text-2xs text-muted-foreground">{verdictAtDisplay}</p>
        )}
      </div>
    </div>
  );
}

/* ── Run metadata bar (Model · VLM · Started by · etc.) ──────────────────── */

function RunMetadataBar({
  modelName,
  vlmName,
  completedAtDisplay,
  runtimeDisplay,
  startedBy,
  runId,
}: {
  modelName: string;
  vlmName: string;
  completedAtDisplay?: string;
  runtimeDisplay?: string;
  startedBy?: string;
  runId?: string;
}) {
  const items: { label: string; value: React.ReactNode }[] = [];
  if (runId) items.push({ label: "Run ID", value: <span className="font-mono">{runId}</span> });
  if (modelName) items.push({ label: "Model", value: modelName });
  if (vlmName) items.push({ label: "VLM", value: vlmName });
  if (startedBy) items.push({ label: "Started by", value: startedBy });
  if (completedAtDisplay) items.push({ label: "Completed", value: completedAtDisplay });
  if (runtimeDisplay) items.push({ label: "Runtime", value: runtimeDisplay });

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-card px-4 py-2.5">
      {items.map((it, i) => (
        <React.Fragment key={it.label}>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-3xs uppercase tracking-widest text-muted-foreground/60">
              {it.label}
            </span>
            <span className="text-sm font-semibold text-foreground">{it.value}</span>
          </div>
          {i < items.length - 1 && <span className="text-muted-foreground/30">·</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

/* ─── Step 3 (result) ────────────────────────────────────────────────────── */

/* ── Multi-model result presentation ─────────────────────────────────────── */

const ROLLUP_STYLES: Record<RunRollupStatus, { label: string; text: string; bg: string; border: string; bar: string }> = {
  passed: { label: "All checks passed", text: "text-success",      bg: "bg-success/[0.06]",      border: "border-success/30",      bar: "bg-success" },
  mixed:  { label: "Mixed result",      text: "text-warning",      bg: "bg-warning/[0.06]",      border: "border-warning/30",      bar: "bg-warning" },
  failed: { label: "Checks failed",     text: "text-severity-critical", bg: "bg-severity-critical/[0.06]", border: "border-severity-critical/30", bar: "bg-severity-critical" },
};

/** Per-model colour for the segmented bar and the model chips. */
function modelTone(mr: ModelRun) {
  if (mr.runState === "failed") return { bar: "bg-muted-foreground/40", text: "text-muted-foreground", dot: "bg-muted-foreground/60" };
  if (mr.status === "passed")   return { bar: "bg-success",             text: "text-success",          dot: "bg-success" };
  if (mr.status === "warning")  return { bar: "bg-warning",             text: "text-warning",          dot: "bg-warning" };
  return { bar: "bg-severity-critical", text: "text-severity-critical", dot: "bg-severity-critical" };
}

/**
 * Run-level headline for a multi-model run. Reports a count, never an averaged
 * score — averaging 92/40/45 into 59 would describe none of the three models.
 */
function RunRollupHeader({ modelRuns }: { modelRuns: ModelRun[] }) {
  const rollup = rollupStatus(modelRuns);
  const failed = failedCount(modelRuns);
  const style = ROLLUP_STYLES[rollup];

  return (
    <div className={cn("rounded-xl border p-4", style.border, style.bg)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {rollup === "passed" ? (
            <CheckCircle2 className={cn("size-5", style.text)} />
          ) : (
            <AlertTriangle className={cn("size-5", style.text)} />
          )}
          <div>
            <p className={cn("text-md font-bold", style.text)}>{style.label}</p>
            <p className="text-xs text-muted-foreground">
              {failed === 0
                ? `All ${modelRuns.length} model${modelRuns.length === 1 ? "" : "s"} passed`
                : `${failed} of ${modelRuns.length} check${modelRuns.length === 1 ? "" : "s"} failed`}
            </p>
          </div>
        </div>
        <span className="font-mono text-3xs uppercase tracking-[0.18em] text-muted-foreground/55">
          {modelRuns.length} model{modelRuns.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Segmented bar — one slice per model, so the split is visible at a glance. */}
      <div className="mt-3 flex gap-1 overflow-hidden rounded-full">
        {modelRuns.map((mr) => (
          <div key={mr.modelId} className={cn("h-1.5 flex-1 rounded-full", modelTone(mr).bar)} />
        ))}
      </div>

      {/* Per-model chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {modelRuns.map((mr) => {
          const tone = modelTone(mr);
          const crashed = mr.runState === "failed";
          return (
            <span
              key={mr.modelId}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs"
            >
              <span className={cn("size-1.5 rounded-full", tone.dot)} />
              <span className="font-semibold text-foreground">{mr.modelName}</span>
              <span className={cn("font-mono", tone.text)}>
                {crashed ? "error" : mr.score}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** One row of the unified findings table. */
function UnifiedFindingRow({ finding }: { finding: UnifiedFinding }) {
  const failed = finding.status === "failed";
  return (
    <div className="flex items-start gap-3 px-4 py-2.5">
      {failed ? (
        <XCircle className="mt-0.5 size-3.5 flex-shrink-0 text-severity-critical" />
      ) : (
        <CheckCircle2 className="mt-0.5 size-3.5 flex-shrink-0 text-success" />
      )}
      <div className="min-w-0 flex-1">
        <TruncatedText text={finding.title} className="text-sm text-foreground" />
        <p className="mt-0.5 text-2xs text-muted-foreground">{finding.timestamp}</p>
      </div>
      <span className="flex-shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground">
        {finding.modelName}
      </span>
    </div>
  );
}

/**
 * The complete, run-wide findings list: every model's results merged into one
 * table, failures first, each row tagged with the model it came from.
 */
function AllFindingsPanel({ modelRuns }: { modelRuns: ModelRun[] }) {
  const [filter, setFilter] = React.useState<"all" | "failed" | "passed">("all");
  const [modelFilter, setModelFilter] = React.useState<string | "all">("all");

  const all = React.useMemo(() => unifiedFindings(modelRuns), [modelRuns]);
  const rows = all.filter((f) => {
    if (filter !== "all" && f.status !== filter) return false;
    if (modelFilter !== "all" && f.modelId !== modelFilter) return false;
    return true;
  });
  const failedTotal = all.filter((f) => f.status === "failed").length;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <p className="text-base font-bold text-foreground">All findings</p>
          <p className="text-xs text-muted-foreground">
            {all.length} result{all.length === 1 ? "" : "s"} across {modelRuns.length} model{modelRuns.length === 1 ? "" : "s"}
            {failedTotal > 0 && <> · <span className="text-severity-critical">{failedTotal} failed</span></>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { key: "all" as const,    label: "All" },
            { key: "failed" as const, label: "Failed" },
            { key: "passed" as const, label: "Passed" },
          ]).map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-semibold transition-colors",
                filter === f.key
                  ? "border-primary/40 bg-primary/10 text-primary-ink"
                  : "border-border text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
          <Select value={modelFilter} onValueChange={(v) => setModelFilter(v)}>
            <SelectTrigger className="h-7 w-[150px] text-xs">
              <SelectValue placeholder="All models" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All models</SelectItem>
              {modelRuns.map((mr) => (
                <SelectItem key={mr.modelId} value={mr.modelId}>{mr.modelName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="max-h-[560px] divide-y divide-border/40 overflow-y-auto">
        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm italic text-muted-foreground">
            No findings match this filter.
          </p>
        ) : (
          rows.map((f) => <UnifiedFindingRow key={f.id} finding={f} />)
        )}
      </div>
    </div>
  );
}

/**
 * One model's section in the "By model" view. Failed models open by default and
 * passed ones stay collapsed to a summary line — a mixed run is a triage task,
 * but the pass is still listed rather than hidden.
 */
function ModelRunSection({ modelRun, defaultOpen }: { modelRun: ModelRun; defaultOpen: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen);
  const tone = modelTone(modelRun);
  const crashed = modelRun.runState === "failed";
  const r = modelRun.result;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <span className={cn("size-2 flex-shrink-0 rounded-full", tone.dot)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <TruncatedText text={modelRun.modelName} className="text-base font-bold text-foreground" />
            {crashed ? (
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-2xs font-semibold text-muted-foreground">
                Pipeline error
              </span>
            ) : (
              <StatusPill status={modelRun.status} />
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {crashed
              ? modelRun.failure?.reason ?? "Run aborted mid-pipeline"
              : `Score ${r.score} · ${r.stepsPassed}/${r.stepsTotal} steps · ${r.rulesTriggered}/${r.rulesTotal} rules triggered`}
          </p>
        </div>
        <ChevronDown className={cn("size-4 flex-shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-border p-4">
          {crashed ? (
            <div className="rounded-lg border border-border bg-background p-4">
              <p className="text-sm font-semibold text-foreground">{modelRun.failure?.reason}</p>
              {modelRun.failure?.detail && (
                <p className="mt-1 text-xs text-muted-foreground">{modelRun.failure.detail}</p>
              )}
              <p className="mt-2 font-mono text-2xs uppercase tracking-wider text-muted-foreground/60">
                {modelRun.failure?.code}
              </p>
            </div>
          ) : (
            <ModelResultBody result={r} />
          )}
        </div>
      )}
    </div>
  );
}

/** "Update Analysis" — the result's actions in one menu, like Update NVR / Update Camera.
 *  Approve and Reject go once a verdict is set (a banner confirms it); Export stays. */
function UpdateAnalysisMenu({
  verdictDecided, canApprove, onApprove, onReject, onExport,
}: {
  verdictDecided: boolean;
  canApprove: boolean;
  onApprove: () => void;
  onReject: () => void;
  onExport: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const item = (icon: React.ReactNode, label: string, handler: () => void, opts: { danger?: boolean; disabled?: boolean; title?: string } = {}) => (
    <ItemButton variant="plain" disabled={opts.disabled} title={opts.title} onClick={() => { setOpen(false); handler(); }}
      className={cn(
        "gap-2.5 rounded-md px-3 py-2 text-base transition-colors",
        opts.danger ? "text-severity-critical hover:bg-severity-critical/10" : "text-foreground hover:bg-muted"
      )}>
      {icon}
      {label}
    </ItemButton>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" className="gap-1.5 text-sm">
          Update Analysis
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent data-slot="analysis-result-update-menu" align="end" side="bottom" className="w-56 p-1.5">
        {!verdictDecided && (
          <>
            <div className="mb-1 px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Verdict</div>
            {item(<CheckCircle2 className="size-3.5" />, "Approve for Deployment", onApprove, {
              disabled: !canApprove,
              title: canApprove ? undefined : "Every check failed — nothing to approve",
            })}
            {item(<XCircle className="size-3.5" />, "Reject", onReject, { danger: true })}
            <div className="my-1.5 border-t border-border" />
          </>
        )}
        <div className="mb-1 px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Report</div>
        {item(<Download className="size-3.5" />, "Export PDF", onExport)}
      </PopoverContent>
    </Popover>
  );
}

function ResultStep({
  modelRuns,
  vlmName,
  currentRun,
  completedToast,
  onDismissToast,
  onGoBack,
  onSetVerdict,
}: {
  modelRuns: ModelRun[];
  vlmName: string;
  currentRun: PastAnalysis | null;
  completedToast: boolean;
  onDismissToast: () => void;
  onGoBack: () => void;
  onSetVerdict: (verdict: AnalysisVerdict) => void;
}) {
  const [resultView, setResultView] = React.useState<"findings" | "models">("findings");
  const verdict = currentRun?.verdict ?? "pending";
  const verdictDecided = verdict !== "pending";

  const isMulti = modelRuns.length > 1;
  const rollup = rollupStatus(modelRuns);
  const failed = failedCount(modelRuns);
  const lead = modelRuns[0];
  const modelName = isMulti ? `${modelRuns.length} models` : lead.modelName;

  // A clean run approves without ceremony; anything else forces an explicit
  // acknowledgement of what failed rather than silently disabling the button.
  const canApprove = rollup !== "failed";

  /* The branded Run Analysis Report — same look as Accel's emails — straight to the print dialog. */
  const exportPdf = () => exportRunReport(modelRuns, currentRun, vlmName, modelName);


  return (
    <div className="space-y-5">

      {/* Top bar */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Analysis Result</h1>
          <p className="text-base text-muted-foreground">{currentRun?.name ?? modelName}</p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onGoBack} className="gap-1.5">
            <ArrowLeft className="size-3.5" />
            Go Back
          </Button>
          <UpdateAnalysisMenu
            verdictDecided={verdictDecided}
            canApprove={canApprove}
            onExport={exportPdf}
            onReject={() => onSetVerdict("rejected")}
            onApprove={() => {
              if (rollup !== "passed") {
                const ok = window.confirm(
                  `${failed} of ${modelRuns.length} check${modelRuns.length === 1 ? "" : "s"} failed. Approve for deployment anyway?`
                );
                if (!ok) return;
              }
              onSetVerdict("approved");
            }}
          />
        </div>
      </div>

      {/* Completion toast */}
      {completedToast && (
        <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/[0.06] px-4 py-3">
          <CheckCircle2 className="size-5 flex-shrink-0 text-success" />
          <div className="flex-1">
            <p className="text-base font-semibold text-foreground">Analysis completed successfully</p>
            <p className="text-xs text-muted-foreground">
              Your footage has been fully processed and results are ready to review.
            </p>
          </div>
          <button
            onClick={onDismissToast}
            className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Metadata bar */}
      <RunMetadataBar
        modelName={modelName}
        vlmName={vlmName}
        completedAtDisplay={currentRun?.completedAtDisplay}
        runtimeDisplay={currentRun?.runtimeDisplay}
        startedBy={currentRun?.startedBy}
        runId={currentRun?.id}
      />
      {isMulti ? (
        <>
          <RunRollupHeader modelRuns={modelRuns} />

          {/* View toggle — same underline tab pattern as the detail drawers. */}
          <div className="flex items-center gap-1 border-b border-border">
            {[
              { key: "findings" as const, label: "All findings", icon: FileText },
              { key: "models"   as const, label: "By model",     icon: Layers },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setResultView(key)}
                className={cn(
                  "relative flex items-center gap-1.5 px-3 py-2 text-base font-semibold transition-colors",
                  resultView === key ? "text-primary-ink" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" />
                {label}
                {resultView === key && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-primary" />}
              </button>
            ))}
          </div>

          {resultView === "findings" ? (
            <AllFindingsPanel modelRuns={modelRuns} />
          ) : (
            <div className="space-y-3">
              {modelRuns.map((mr) => (
                <ModelRunSection key={mr.modelId} modelRun={mr} defaultOpen={mr.status !== "passed" || mr.runState === "failed"} />
              ))}
            </div>
          )}
        </>
      ) : (
        <ModelResultBody result={lead.result} />
      )}
    </div>
  );
}

/**
 * The per-model detail body: score row, video, step results, rules, activity
 * log, final results and VLM reasoning. Shared by the single-model result view
 * and by each expanded model section in a multi-model run.
 */
function ModelResultBody({ result }: { result: AnalysisResult }) {
  const [vlmOpen, setVlmOpen] = React.useState(true);
  return (
    <div className="space-y-5">
      {/* Score row */}
      <div className="grid grid-cols-3 gap-4">
        <ScoreHeroCard result={result} />
        <MiniScoreCard
          label="Steps Passed"
          value={`${result.stepsPassed}/${result.stepsTotal}`}
          tone="success"
          sub={`${Math.round((result.stepsPassed / Math.max(1, result.stepsTotal)) * 100)}% complete`}
        />
        <MiniScoreCard
          label="Rules Triggered"
          value={`${result.rulesTriggered}/${result.rulesTotal}`}
          tone="warning"
          sub={result.rulesTriggered === 0 ? "No violations" : `${result.rulesTriggered} violation${result.rulesTriggered === 1 ? "" : "s"}`}
        />
      </div>

      {/* Body grid */}
      <div className="grid grid-cols-2 gap-5">

        {/* Left col */}
        <div className="space-y-4">
          {/* Video */}
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(120% 80% at 50% 60%, rgba(180,140,80,0.18) 0%, rgba(60,40,20,0.1) 40%, rgba(0,0,0,0.95) 100%)",
                }}
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex size-12 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm">
                  <Play className="size-5 text-white" />
                </div>
              </div>
            </div>
            <div className="border-t border-border bg-card px-3 py-2.5">
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="font-mono text-xs">00:51</span>
                <div className="relative flex-1">
                  <div className="h-1 w-full rounded-full bg-muted">
                    <div className="h-full w-[15%] rounded-full bg-primary" />
                  </div>
                  <span className="absolute left-[15%] top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
                </div>
                <span className="font-mono text-xs">32:31</span>
              </div>
              <div className="mt-1.5 flex items-center justify-center gap-3 text-muted-foreground">
                <button className="hover:text-foreground"><SkipBack className="size-4" /></button>
                <button className="flex size-7 items-center justify-center rounded-full bg-foreground/90 text-background hover:bg-foreground">
                  <Play className="size-3.5" />
                </button>
                <button className="hover:text-foreground"><SkipForward className="size-4" /></button>
                <span className="ml-2 text-xs"><Volume2 className="size-3.5" /></span>
                <span className="ml-auto text-xs"><Maximize2 className="size-3.5" /></span>
              </div>
            </div>
          </div>

          {/* Step Results */}
          <div className="rounded-xl border border-border bg-card p-4">
            <SectionHeader
              label="Step Results"
              count={result.stepResults.length}
              description="outcome of each model step on the uploaded footage"
            />
            <div className="space-y-2">
              {result.stepResults.map((step, idx) => (
                <StepResultRow key={step.stepId} step={step} idx={idx} />
              ))}
            </div>
          </div>

          {/* Triggered Rules Summary */}
          <div className="rounded-xl border border-border bg-card p-4">
            <SectionHeader
              label="Triggered Rules Summary"
              count={result.triggeredRules.length}
              description="rules that fired with their detection confidence"
            />
            <div className="space-y-2">
              {result.triggeredRules.map((r) => (
                <TriggeredRuleRow key={r.id} rule={r} />
              ))}
            </div>
          </div>
        </div>

        {/* Right col */}
        <div className="space-y-4">
          {/* Activity Log */}
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="text-base font-bold text-foreground">Activity Log</p>
                <p className="text-xs text-muted-foreground">
                  {result.activityLog.length} events
                </p>
              </div>
              <span className="font-mono text-3xs uppercase tracking-[0.18em] text-muted-foreground/55">
                {result.stepsTotal} Steps
              </span>
            </div>
            <div className="max-h-[460px] overflow-y-auto px-4 py-4">
              {result.activityLog.map((e, i) => (
                <LogRow key={e.id} entry={e} isLast={i === result.activityLog.length - 1} />
              ))}
            </div>
          </div>

          {/* Final Results */}
          <div className="rounded-xl border border-border bg-card">
            <div className="border-b border-border px-4 py-3">
              <p className="text-base font-bold text-foreground">Final Results</p>
              <p className="text-xs text-muted-foreground">verdict per step / rule</p>
            </div>
            <div className="divide-y divide-border/40">
              {result.finalResults.map((e) => (
                <FinalResultRow key={e.id} entry={e} />
              ))}
            </div>
          </div>

          {/* VLM Reasoning */}
          <VLMReasoningPanel
            reasoning={result.vlmReasoning}
            clipSeconds={result.clipDurationSeconds}
            open={vlmOpen}
            onToggle={() => setVlmOpen((o) => !o)}
          />
        </div>
      </div>
    </div>
  );
}


/* ── VLM Reasoning panel (purple-themed AI section) ──────────────────────── */

function VLMReasoningPanel({
  reasoning,
  clipSeconds,
  open,
  onToggle,
}: {
  reasoning: string;
  clipSeconds: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-violet/30 bg-card">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-violet-soft"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="size-3.5 text-violet" />
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            VLM Reasoning
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded border border-violet/40 bg-violet-soft px-2 py-0.5 text-2xs font-bold uppercase tracking-wider text-violet">
            AI-Generated · {clipSeconds}s Clip
          </span>
          <ChevronUp
            className={cn(
              "size-4 text-muted-foreground transition-transform",
              !open && "rotate-180"
            )}
          />
        </div>
      </button>
      {open && (
        <div className="border-t border-violet/20 px-4 py-3">
          <div className="rounded-lg border border-violet/20 bg-violet-soft p-4">
            <p className="text-base leading-relaxed text-muted-foreground">
              {reasoning}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── History tab ────────────────────────────────────────────────────────── */

type DatePreset = "today" | "yesterday" | "week" | "month" | "all" | "custom";
const DATE_PRESETS: { key: DatePreset; label: string; display: string }[] = [
  { key: "all",       label: "All time",  display: "all time" },
  { key: "today",     label: "Today",     display: "today" },
  { key: "yesterday", label: "Yesterday", display: "yesterday" },
  { key: "week",      label: "This Week", display: "this week" },
  { key: "month",     label: "This Month", display: "this month" },
];

/* ── Analysis History KPI configs ────────────────────────────────────────── */

type HistoryKpiFilter = "all" | "passed" | "failed" | "approved" | "rejected" | "pipeline-error";

const HISTORY_KPI_CONFIGS: {
  key: HistoryKpiFilter;
  label: string;
  sub: string;
  tone: KpiTone;
  getValue: (items: PastAnalysis[]) => number;
}[] = [
  {
    key: "all",
    label: "Total Analyses",
    sub: "All recorded runs",
    tone: "primary",
    getValue: (items) => items.length,
  },
  {
    key: "passed",
    label: "Passed",
    sub: "Model met the bar",
    tone: "success",
    getValue: (items) => items.filter((a) => a.status === "passed").length,
  },
  {
    key: "failed",
    label: "Failed",
    sub: "Model below threshold",
    tone: "severity-critical",
    getValue: (items) => items.filter((a) => a.status === "failed").length,
  },
  {
    key: "approved",
    label: "Approved",
    sub: "Cleared for deployment",
    tone: "info",
    getValue: (items) => items.filter((a) => a.verdict === "approved").length,
  },
  {
    key: "rejected",
    label: "Rejected",
    sub: "Needs improvement",
    tone: "violet",
    getValue: (items) => items.filter((a) => a.verdict === "rejected").length,
  },
  {
    key: "pipeline-error",
    label: "Script Errors",
    sub: "Run failed mid-flow",
    tone: "warning",
    getValue: (items) => items.filter((a) => a.runState === "failed").length,
  },
];

function HistoryKpiCard({
  config,
  items,
  active,
  onClick,
}: {
  config: (typeof HISTORY_KPI_CONFIGS)[number];
  items: PastAnalysis[];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <SharedKpiCard
      label={config.label}
      value={config.getValue(items)}
      sub={config.sub}
      tone={config.tone}
      active={active}
      onClick={onClick}
    />
  );
}

function HistoryTab({
  pastAnalyses,
  onView,
  onDelete,
  onBackToAnalysis,
  forcedState = "normal",
  onRetry,
}: {
  pastAnalyses: PastAnalysis[];
  onView: (id: string) => void;
  onDelete: (id: string) => void;
  onBackToAnalysis: () => void;
  forcedState?: RunForcedState;
  onRetry?: () => void;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | RunStatus>("all");
  const [modelFilter, setModelFilter] = React.useState<string>("all");
  const [vlmFilter, setVlmFilter] = React.useState<string>("all");
  const [verdictFilter, setVerdictFilter] = React.useState<"all" | AnalysisVerdict>("all");
  const [datePreset, setDatePreset] = React.useState<DatePreset>("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [kpiFilter, setKpiFilter] = React.useState<HistoryKpiFilter>("all");
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [sortAsc, setSortAsc] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null);
  const pageSize = 10;

  const allModelNames = React.useMemo(() => {
    const set = new Set<string>();
    pastAnalyses.forEach((a) => set.add(a.modelName));
    return Array.from(set);
  }, [pastAnalyses]);

  const allVlmNames = React.useMemo(() => {
    const set = new Set<string>();
    pastAnalyses.forEach((a) => set.add(a.vlmName));
    return Array.from(set);
  }, [pastAnalyses]);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    let list = pastAnalyses.filter((a) => {
      if (
        q &&
        !a.id.toLowerCase().includes(q) &&
        !a.name.toLowerCase().includes(q) &&
        !a.modelName.toLowerCase().includes(q) &&
        !a.vlmName.toLowerCase().includes(q)
      )
        return false;
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (modelFilter !== "all" && a.modelName !== modelFilter) return false;
      if (vlmFilter !== "all" && a.vlmName !== vlmFilter) return false;
      if (verdictFilter !== "all" && a.verdict !== verdictFilter) return false;
      if (kpiFilter === "passed"          && a.status !== "passed") return false;
      if (kpiFilter === "failed"          && a.status !== "failed") return false;
      if (kpiFilter === "approved"        && a.verdict !== "approved") return false;
      if (kpiFilter === "rejected"        && a.verdict !== "rejected") return false;
      if (kpiFilter === "pipeline-error"  && a.runState !== "failed") return false;
      // Date preset filtering — uses the mock 25 May 2026 reference for "today"
      if (datePreset !== "all") {
        const d = a.createdAt.slice(0, 10);
        if (datePreset === "today"     && d !== "2026-05-25") return false;
        if (datePreset === "yesterday" && d !== "2026-05-24") return false;
        if (datePreset === "week"      && (d < "2026-05-19" || d > "2026-05-25")) return false;
        if (datePreset === "month"     && (d < "2026-05-01" || d > "2026-05-31")) return false;
        if (datePreset === "custom"    && dateFrom && dateTo && (d < dateFrom || d > dateTo)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) =>
      sortAsc
        ? a.createdAt.localeCompare(b.createdAt)
        : b.createdAt.localeCompare(a.createdAt)
    );
    return list;
  }, [pastAnalyses, search, statusFilter, modelFilter, vlmFilter, verdictFilter, datePreset, dateFrom, dateTo, kpiFilter, sortAsc]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (modelFilter !== "all" ? 1 : 0) +
    (vlmFilter !== "all" ? 1 : 0) +
    (verdictFilter !== "all" ? 1 : 0) +
    (search ? 1 : 0);
  const dateActive = datePreset !== "all" || dateFrom !== "" || dateTo !== "";
  const hasActiveFilters =
    activeFilterCount > 0 || kpiFilter !== "all" || dateActive;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const deleteTarget = pastAnalyses.find((a) => a.id === pendingDeleteId);

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setModelFilter("all");
    setVlmFilter("all");
    setVerdictFilter("all");
    setKpiFilter("all");
    setDatePreset("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  function getScoreTone(score: number) {
    if (score >= 80) return "text-success";
    if (score >= 60) return "text-warning";
    return "text-severity-critical";
  }

  const HistoryHeader = (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <h1 className="text-xl font-bold text-foreground">Analysis History</h1>
      <RunAnalysisTabs value="history" onChange={onBackToAnalysis} />
    </div>
  );

  if (forcedState === "loading") {
    return <div className="flex flex-col gap-4">{HistoryHeader}<HistorySkeletonRA /></div>;
  }
  if (forcedState === "error") {
    return <div className="flex flex-col gap-4">{HistoryHeader}<ContentError onRetry={onRetry} /></div>;
  }
  if (forcedState === "noresults") {
    return <div className="flex flex-col gap-4">{HistoryHeader}<HistoryNoResults onClear={clearFilters} /></div>;
  }

  return (
  <div className="flex flex-col gap-4">

    {/* Title row with right action */}
    {HistoryHeader}

    {/* KPI cards */}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {HISTORY_KPI_CONFIGS.map((cfg) => (
        <HistoryKpiCard
          key={cfg.key}
          config={cfg}
          items={pastAnalyses}
          active={cfg.key !== "all" && kpiFilter === cfg.key}
          onClick={() => {
            setKpiFilter((cur) => (cur === cfg.key ? "all" : cfg.key));
            setPage(1);
          }}
        />
      ))}
    </div>

    {/* Date preset row — shared canonical design */}
    <DateRangeBar
      presets={DATE_PRESETS}
      active={datePreset}
      onSelect={(k) => { setDatePreset(k as DatePreset); if (k !== "custom") { setDateFrom(""); setDateTo(""); } }}
      customFrom={dateFrom}
      customTo={dateTo}
      onCustomChange={(f, t) => { setDateFrom(f); setDateTo(t); }}
      onCustomApply={(f, t) => { setDateFrom(f); setDateTo(t); }}
      onCustomReset={() => { setDatePreset("all"); setDateFrom(""); setDateTo(""); }}
      showingLabel={
        datePreset === "custom" && dateFrom && dateTo ? (
          <>
            Showing <strong className="text-foreground">{dateFrom}</strong>
            {" – "}
            <strong className="text-foreground">{dateTo}</strong>
          </>
        ) : (
          <>
            Showing{" "}
            <strong className="text-foreground">
              {DATE_PRESETS.find((p) => p.key === datePreset)?.label ?? "Custom range"}
            </strong>
          </>
        )
      }
    />

    {/* Collapsible filter panel (Detection Feed pattern) */}
    <div className="rounded-xl border border-border bg-card">
      <button
        onClick={() => setFilterOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-muted/30"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <SlidersHorizontal className="size-4 flex-shrink-0 text-muted-foreground" />
          <span className="text-base font-semibold text-foreground">Filters</span>
          {activeFilterCount > 0 ? (
            <span className="rounded-full bg-primary px-2 py-px text-xs font-semibold text-primary-foreground">
              {activeFilterCount} active
            </span>
          ) : (
            <div className="hidden flex-wrap gap-1.5 sm:flex">
              {["All statuses", "All verdicts", "All models", "All VLMs"].map((l) => (
                <span
                  key={l}
                  className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
                >
                  {l}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          {filterOpen ? (
            <ChevronUp className="size-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {filterOpen && (
        <div className="space-y-3 rounded-b-xl border-t border-border bg-background px-4 py-4">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ID, analysis name, model, or VLM…"
              className="h-9 w-full pl-9 text-base"
            />
          </div>

          {/* 4 dropdowns */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Status
              </div>
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="passed">Passed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Verdict
              </div>
              <Select
                value={verdictFilter}
                onValueChange={(v) => setVerdictFilter(v as typeof verdictFilter)}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="All verdicts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All verdicts</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Model
              </div>
              <Select value={modelFilter} onValueChange={(v) => setModelFilter(v)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="All models" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All models</SelectItem>
                  {allModelNames.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                VLM
              </div>
              <Select value={vlmFilter} onValueChange={(v) => setVlmFilter(v)}>
                <SelectTrigger className="h-9 w-full">
                  <SelectValue placeholder="All VLMs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All VLMs</SelectItem>
                  {allVlmNames.map((v) => (
                    <SelectItem key={v} value={v}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Count + sort */}
    <div className="flex items-center justify-between gap-3">
      <p className="text-base text-muted-foreground">
        <strong className="text-foreground">{filtered.length}</strong>{" "}
        {filtered.length === 1 ? "analysis" : "analyses"} match current filters
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="ml-2 text-muted-foreground underline hover:text-primary-ink"
          >
            Clear all
          </button>
        )}
      </p>
      <div className="flex-shrink-0">
        <Select
          value={sortAsc ? "oldest" : "newest"}
          onValueChange={(v) => setSortAsc(v === "oldest")}
        >
          <SelectTrigger className="h-9 text-sm">
            <SelectValue placeholder="Newest first" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest first</SelectItem>
            <SelectItem value="oldest">Oldest first</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>

    {/* Table card */}
    <div className="overflow-hidden rounded-xl border border-border bg-card">

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-muted/30">
            <tr className="border-b border-border text-left">
              {["RULE ID", "ANALYSIS NAME", "STATUS", "SELECTED MODEL", "SCORE", "CREATED ON", "ACTION"].map((h) => (
                <th
                  key={h}
                  className="px-4 py-2.5 font-mono text-2xs uppercase tracking-[0.15em] text-muted-foreground/60"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                  No past analyses found.
                </td>
              </tr>
            ) : (
              pageItems.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => onView(a.id)}
                  className="group cursor-pointer text-base transition-colors hover:bg-muted/20"
                >
                  <td className="px-4 py-3">
                    <span className="font-mono text-sm font-semibold text-muted-foreground transition-colors group-hover:text-primary-ink">
                      {a.id}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1.5">
                      <span className="font-semibold text-foreground transition-colors group-hover:text-primary-ink">
                        {a.name}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {a.runState === "failed" && (
                          <span className="inline-flex items-center gap-1 rounded border border-severity-critical/30 bg-severity-critical/10 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-severity-critical">
                            <AlertTriangle className="size-2.5" />
                            Script Error
                          </span>
                        )}
                        {a.verdict === "approved" && (
                          <span className="inline-flex items-center gap-1 rounded border border-success/30 bg-success/10 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-success">
                            <CheckCircle2 className="size-2.5" />
                            Approved
                          </span>
                        )}
                        {a.verdict === "rejected" && (
                          <span className="inline-flex items-center gap-1 rounded border border-severity-critical/30 bg-severity-critical/10 px-1.5 py-px text-3xs font-bold uppercase tracking-wider text-severity-critical">
                            <XCircle className="size-2.5" />
                            Rejected
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="px-4 py-3 text-foreground">
                    <div className="flex flex-col gap-0.5">
                      <span>{a.modelName}</span>
                      <span className="font-mono text-2xs text-muted-foreground">
                        VLM · {a.vlmName}
                      </span>
                    </div>
                  </td>
                  <td className={cn("px-4 py-3 font-semibold", getScoreTone(a.score))}>{a.score}%</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="size-3" />
                      {a.createdAtDisplay}
                    </div>
                  </td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground">
                          <MoreVertical className="size-4" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-44 p-1" align="end">
                        <button
                          onClick={() => onView(a.id)}
                          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-foreground hover:bg-muted"
                        >
                          <FileText className="size-3.5 text-muted-foreground" />
                          View details
                        </button>
                        <button
                          onClick={() => exportRunReport(modelRunsOf(a), a, a.vlmName, a.modelName)}
                          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-foreground hover:bg-muted"
                        >
                          <Download className="size-3.5 text-muted-foreground" />
                          Export report
                        </button>
                        <div className="my-1 border-t border-border" />
                        <button
                          onClick={() => setPendingDeleteId(a.id)}
                          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-severity-critical hover:bg-severity-critical/10"
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </button>
                      </PopoverContent>
                    </Popover>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
        <p className="text-sm text-muted-foreground">
          Entries per page <span className="ml-2 font-semibold text-foreground">10</span>
          <span className="ml-4">
            {filtered.length === 0
              ? "0 of 0 entries"
              : `${(page - 1) * pageSize + 1} – ${Math.min(page * pageSize, filtered.length)} of ${filtered.length} entries`}
          </span>
        </p>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="flex size-7 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary/30 hover:text-foreground disabled:opacity-40"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <span className="px-2 text-sm text-foreground">
            {page} <span className="text-muted-foreground/60">of {pageCount}</span>
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            disabled={page === pageCount}
            className="flex size-7 items-center justify-center rounded border border-border text-muted-foreground hover:border-primary/30 hover:text-foreground disabled:opacity-40"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>
    </div>

    {/* Delete confirmation modal */}
    <DeleteAnalysisModal
      target={deleteTarget ?? null}
      onCancel={() => setPendingDeleteId(null)}
      onConfirm={() => {
        if (deleteTarget) onDelete(deleteTarget.id);
        setPendingDeleteId(null);
      }}
    />
  </div>
  );
}

/* ─── Delete-analysis confirm ────────────────────────────────────────────── */

/**
 * Confirms removing a past run from history. Extracted from the history tab so
 * it can be mounted standalone (the modal gallery does exactly that).
 */
export function DeleteAnalysisModal({
  target,
  onCancel,
  onConfirm,
}: {
  target: { id: string; name: string } | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={!!target} onOpenChange={(v) => !v && onCancel()}>
      <ModalContent size="sm">
        <ModalHeader title="Delete Analysis" />
        {target && (
          <ModalBody>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Are you sure you want to delete <strong className="text-foreground">{target.name}</strong>? Its validation history references
              go too.
            </p>
          </ModalBody>
        )}
        <ModalFooter>
          <Button variant="destructive" size="sm" onClick={onConfirm}>Delete Analysis</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ─── History detail drawer ──────────────────────────────────────────────── */

export function HistoryDetailDrawer({
  analysis,
  onClose,
}: {
  analysis: PastAnalysis;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<"result" | "logs">("result");
  const [vlmOpen, setVlmOpen] = React.useState(true);
  const { result } = analysis;
  // Legacy single-model records fall back to a one-entry list.
  const runs = modelRunsOf(analysis);
  const isMulti = runs.length > 1;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-[560px] max-w-[92vw] flex-col overflow-hidden border-l border-border bg-card shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <p className="text-md font-bold text-foreground">{analysis.name}</p>
            <p className="text-xs text-muted-foreground">
              {analysis.modelName} · {analysis.createdAtDisplay}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" className="gap-1.5" onClick={() => exportRunReport(runs, analysis, analysis.vlmName, analysis.modelName)}>
              <Download className="size-3.5" />
              Export Result
            </Button>
            <button
              onClick={onClose}
              className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-shrink-0 items-center border-b border-border px-5">
          {(["result", "logs"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "mr-6 border-b-2 py-3 text-base font-semibold transition-colors",
                tab === t
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t === "result" ? "Analysis Result" : "Logs"}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "result" ? (
            <div className="space-y-4">
              {/* Verdict badge / Pipeline error chip */}
              {analysis.runState === "failed" && analysis.failure && (
                <div className="flex items-start gap-3 rounded-xl border border-severity-critical/30 bg-severity-critical/[0.05] px-4 py-3">
                  <XCircle className="size-5 flex-shrink-0 text-severity-critical" />
                  <div className="flex-1">
                    <div className="mb-0.5 flex items-center justify-between">
                      <p className="text-base font-semibold text-severity-critical">Pipeline failure</p>
                      <span className="rounded border border-severity-critical/30 bg-severity-critical/10 px-1.5 py-px font-mono text-2xs font-bold uppercase tracking-wider text-severity-critical">
                        {analysis.failure.code}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground">{analysis.failure.reason}</p>
                    {analysis.failure.detail && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {analysis.failure.detail}
                      </p>
                    )}
                  </div>
                </div>
              )}
              {analysis.verdict !== "pending" && (
                <VerdictBadge verdict={analysis.verdict} verdictAtDisplay={analysis.verdictAtDisplay} />
              )}

              {isMulti ? (
                <>
                  <RunRollupHeader modelRuns={runs} />
                  <AllFindingsPanel modelRuns={runs} />
                  <div className="space-y-3">
                    {runs.map((mr) => (
                      <ModelRunSection
                        key={mr.modelId}
                        modelRun={mr}
                        defaultOpen={mr.status !== "passed" || mr.runState === "failed"}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <>
                {/* Metadata bar */}
                <RunMetadataBar
                  runId={analysis.id}
                  modelName={analysis.modelName}
                  vlmName={analysis.vlmName}
                  startedBy={analysis.startedBy}
                  completedAtDisplay={analysis.completedAtDisplay}
                  runtimeDisplay={analysis.runtimeDisplay}
                />

                {/* Score row */}
                <div className="grid grid-cols-3 gap-2">
                  <ScoreHeroCard result={result} compact />
                  <MiniScoreCard
                    label="Steps Passed"
                    value={`${result.stepsPassed}/${result.stepsTotal}`}
                    tone="success"
                    compact
                    sub={`${Math.round((result.stepsPassed / Math.max(1, result.stepsTotal)) * 100)}% complete`}
                  />
                  <MiniScoreCard
                    label="Rules Triggered"
                    value={`${result.rulesTriggered}/${result.rulesTotal}`}
                    tone="warning"
                    compact
                    sub={result.rulesTriggered === 0 ? "No violations" : `${result.rulesTriggered} violation${result.rulesTriggered === 1 ? "" : "s"}`}
                  />
                </div>

                {/* Video */}
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(120% 80% at 50% 60%, rgba(180,140,80,0.18) 0%, rgba(60,40,20,0.1) 40%, rgba(0,0,0,0.95) 100%)",
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="flex size-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm">
                        <Play className="size-4 text-white" />
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-border bg-card px-3 py-2.5">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span className="font-mono text-xs">00:51</span>
                      <div className="relative flex-1">
                        <div className="h-1 w-full rounded-full bg-muted">
                          <div className="h-full w-[15%] rounded-full bg-primary" />
                        </div>
                      </div>
                      <span className="font-mono text-xs">32:31</span>
                    </div>
                  </div>
                </div>

                {/* Step Results */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <SectionHeader
                    label="Step Results"
                    count={result.stepResults.length}
                    description="outcome of each model step on the uploaded footage"
                  />
                  <div className="space-y-2">
                    {result.stepResults.map((step, idx) => (
                      <StepResultRow key={step.stepId} step={step} idx={idx} />
                    ))}
                  </div>
                </div>

                {/* Triggered Rules Summary */}
                <div className="rounded-xl border border-border bg-card p-4">
                  <SectionHeader
                    label="Triggered Rules Summary"
                    count={result.triggeredRules.length}
                    description="rules that fired with their detection confidence"
                  />
                  <div className="space-y-2">
                    {result.triggeredRules.map((r) => (
                      <TriggeredRuleRow key={r.id} rule={r} />
                    ))}
                  </div>
                </div>

                {/* VLM Reasoning */}
                <VLMReasoningPanel
                  reasoning={result.vlmReasoning}
                  clipSeconds={result.clipDurationSeconds}
                  open={vlmOpen}
                  onToggle={() => setVlmOpen((o) => !o)}
                />
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3">
                  <p className="text-base font-bold text-foreground">Analysis Logs</p>
                  <p className="text-xs text-muted-foreground">{result.activityLog.length} events</p>
                </div>
                <div className="px-4 py-4">
                  {result.activityLog.map((e, i) => (
                    <LogRow key={e.id} entry={e} isLast={i === result.activityLog.length - 1} />
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card">
                <div className="border-b border-border px-4 py-3">
                  <p className="text-base font-bold text-foreground">Final Results</p>
                </div>
                <div className="divide-y divide-border/40">
                  {result.finalResults.map((e) => (
                    <FinalResultRow key={e.id} entry={e} />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
