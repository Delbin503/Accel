/* Model (Re-ID) Module — Model Management.

   Copy of src/pages/model-management/index.tsx for the Re-ID module, so its
   changes stay out of the app's page. Against the original it adds:
   · a Category on every model (picked in Create Model, shown on the card)
   · a Category filter under the tags filter
   · RE-ID models are calibrated per camera on deploy (Model Deployment)
   Models come from the Re-ID store, which Model Deployment reads too. */

import * as React from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  Plus,
  Search,
  ChevronDown,
  X,
  Trash2,
  Edit2,
  Pencil,
  GripVertical,
  Upload,
  FileBox,
  FileJson,
  ScanSearch,
  BookOpen,
  Calendar,
  Layers,
  AlignLeft,
  Hash,
  Check,
  // Icon-picker pool
  Shield,
  Target,
  Eye,
  Cpu,
  Zap,
  Activity,
  AlertTriangle,
  Box,
  Camera,
  Clock,
  Fingerprint,
  Globe,
  Key,
  Lock,
  Radio,
  Settings,
  Star,
  Crosshair,
  Scan,
  Radar,
  LoaderCircle,
  FileCheck2,
  CircleAlert,
} from "lucide-react";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { Progress } from "@accel/ui/components/ui/progress";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { Textarea } from "@accel/ui/components/ui/textarea";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from "@accel/ui/components/shared/Modal";
import { formatBytes } from "@accel/ui/lib/formatters";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { cn } from "@accel/ui/lib/utils";
import { MODEL_TAGS } from "@/mocks/modelManagement";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@accel/ui/components/ui/select";
import {
  CATEGORY_ICON, MODEL_CATEGORIES, REID_CATEGORY, useReidModelsStore,
  type ModelCategory, type ModelData, type ModelStep,
} from "./reidModels";
import { MOCK_RULES } from "@/mocks/rulesLibrary";
import type { ExtractedRule, ModelFileStatus } from "@/types/modelManagement";
import {
  MODEL_CHECK_MS, failedSteps, modelHealth, stepFileStatus, verifyModelFile, type ModelHealth,
} from "@/lib/modelHealth";
import type { RuleData, RuleSeverity, ConditionRow } from "@/types/rules";
import type { RuleConfig } from "@/types/ruleTemplates";
import { newClassParams, newConfig } from "@/lib/ruleTemplates";
import { ItemButton } from "@accel/ui/components/ui/item";

/* ── Counter ─────────────────────────────────────────────────────────────── */

let _ctr = 0;
function genId() {
  return `id-${++_ctr}-${Math.random().toString(36).slice(2, 5)}`;
}

/* ── Icon registry ───────────────────────────────────────────────────────── */

const MODEL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  shield: Shield,
  crosshair: Crosshair,
  eye: Eye,
  target: Target,
  cpu: Cpu,
  zap: Zap,
  activity: Activity,
  "alert-triangle": AlertTriangle,
  box: Box,
  camera: Camera,
  clock: Clock,
  fingerprint: Fingerprint,
  globe: Globe,
  key: Key,
  lock: Lock,
  radio: Radio,
  settings: Settings,
  star: Star,
  scan: Scan,
  radar: Radar,
};

function getIconComp(key: string): React.ComponentType<{ className?: string }> {
  return MODEL_ICONS[key] ?? Shield;
}

/* ── Icon picker ─────────────────────────────────────────────────────────── */

function IconPicker({ current, onChange }: { current: string; onChange: (key: string) => void }) {
  const IconComp = MODEL_ICONS[current] ?? Shield;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="link"
          className="h-auto p-0 group relative flex size-10 flex-shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-primary/40 bg-primary/10 transition-all hover:border-primary hover:bg-primary/15"
          title="Change icon"
        >
          <IconComp className="size-5 text-primary-ink" />
          <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-scrim/50 opacity-0 transition-opacity group-hover:opacity-100">
            <Edit2 className="size-3 text-media-foreground" />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-3" sideOffset={6} align="start">
        <p className="mb-2.5 font-mono text-3xs uppercase tracking-[0.18em] text-muted-foreground">
          Choose Icon
        </p>
        <div className="grid grid-cols-5 gap-1.5">
          {Object.entries(MODEL_ICONS).map(([key, Comp]) => (
            <ItemButton variant="plain"
              key={key}
              onClick={() => onChange(key)}
              className={cn(
                "gap-0", "flex items-center justify-center rounded-lg border p-2 transition-all hover:border-primary/40 hover:bg-primary/10",
                current === key
                  ? "border-primary/50 bg-primary/15 text-primary-ink"
                  : "border-transparent bg-muted text-muted-foreground"
              )}
              title={key}
            >
              <Comp className="size-4" />
            </ItemButton>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ── Severity badge ──────────────────────────────────────────────────────── */

/* Rule badges use the same pill as the model's Ready status (StatusBadge, sentence case). */
const RULE_BADGE_TYPE = "px-2 font-semibold normal-case tracking-normal";

const SEV_BADGE: Record<RuleSeverity, { tone: "info" | "warning" | "critical"; label: string }> = {
  low: { tone: "info", label: "Low" },
  medium: { tone: "warning", label: "Medium" },
  critical: { tone: "critical", label: "Critical" },
};

function SeverityBadge({ severity }: { severity: RuleSeverity }) {
  const s = SEV_BADGE[severity];
  return <StatusBadge tone={s.tone} className={RULE_BADGE_TYPE}>{s.label}</StatusBadge>;
}

/* ── File type badge ─────────────────────────────────────────────────────── */

function fileExt(fileName: string): string {
  const m = fileName.trim().match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : "file";
}

function FileTypeBadge({ fileName }: { fileName: string }) {
  const ext = fileExt(fileName);
  return (
    <span
      className={cn(
        "rounded border px-1.5 py-px font-mono text-2xs font-bold uppercase",
        ext === "json"
          ? "border-info/30 bg-info/10 text-info"
          : "border-primary/30 bg-primary/10 text-primary-ink"
      )}
    >
      {ext}
    </span>
  );
}

/* ── Tag chip ────────────────────────────────────────────────────────────── */

function TagChip({ label }: { label: string }) {
  return (
    <span className="rounded border border-border bg-muted px-1.5 py-px text-2xs font-medium text-muted-foreground">
      {label}
    </span>
  );
}

/* ── "+N more" tag chip with hover popover showing all tags ──────────────── */

function MoreTagsPopover({
  hiddenTags,
  allTags,
  label,
}: {
  hiddenTags: string[];
  allTags: string[];
  label?: string;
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
        <span
          onMouseEnter={show}
          onMouseLeave={scheduleHide}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          className="cursor-pointer rounded border border-primary/30 bg-primary/10 px-1.5 py-px text-2xs font-semibold text-primary-ink transition-colors hover:bg-primary/20"
        >
          {label ?? `+${hiddenTags.length} more`}
        </span>
      </PopoverTrigger>
      <PopoverContent
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onClick={(e) => e.stopPropagation()}
        sideOffset={6}
        align="start"
        className="z-[var(--z-popover)] w-56 p-3"
      >
        <p className="mb-2 font-mono text-3xs uppercase tracking-[0.18em] text-muted-foreground">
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

/* ── Tag input ───────────────────────────────────────────────────────────── */

function TagInput({
  tags,
  onAdd,
  onRemove,
  suggestions = [],
}: {
  tags: string[];
  onAdd: (t: string) => void;
  onRemove: (t: string) => void;
  suggestions?: readonly string[];
}) {
  const [val, setVal] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLInputElement>(null);

  function commit(raw?: string) {
    const t = (raw ?? val).trim().replace(/,/g, "");
    if (t && !tags.includes(t)) onAdd(t);
    setVal("");
  }

  const q = val.trim().toLowerCase();
  const filteredSuggestions = suggestions
    .filter((s) => !tags.includes(s))
    .filter((s) => (q ? s.toLowerCase().includes(q) : true));
  const showCreate = q && !suggestions.some((s) => s.toLowerCase() === q) && !tags.includes(val.trim());

  return (
    <div className="relative">
      <div
        className="flex min-h-[38px] cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 transition-colors focus-within:border-primary"
        onClick={() => { ref.current?.focus(); setOpen(true); }}
      >
        {tags.map((t) => (
          <span
            key={t}
            className="inline-flex items-center gap-1 rounded border border-border bg-muted px-2 py-0.5 text-sm font-medium text-foreground"
          >
            {t}
            <Button variant="ghost" size="icon-xs"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(t);
              }}
              className="border-0 flex size-3.5 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="size-2.5" />
            </Button>
          </span>
        ))}
        <Input
          ref={ref}
          value={val}
          onChange={(e) => { setVal(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit();
            }
            if (e.key === "Escape") setOpen(false);
            if (e.key === "Backspace" && !val && tags.length > 0) onRemove(tags[tags.length - 1]);
          }}
          placeholder={tags.length === 0 ? "+ Add tag" : ""}
          className="h-auto min-w-0 rounded-none border-0 p-0 shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent min-w-[80px] w-auto flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>
      {open && (filteredSuggestions.length > 0 || showCreate) && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[200px] overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-floating">
          {filteredSuggestions.length > 0 && (
            <div className="mb-1 px-2 py-1 text-2xs font-semibold uppercase tracking-widest text-muted-foreground">
              Existing tags
            </div>
          )}
          {filteredSuggestions.slice(0, 8).map((s) => (
            <ItemButton variant="plain"
              key={s}
              onMouseDown={(e) => { e.preventDefault(); commit(s); }}
              className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-base text-foreground hover:bg-muted"
            >
              <span className="inline-block size-1.5 rounded-full bg-primary/60" />
              {s}
            </ItemButton>
          ))}
          {showCreate && (
            <>
              {filteredSuggestions.length > 0 && <div className="my-1 border-t border-border" />}
              <ItemButton variant="plain"
                onMouseDown={(e) => { e.preventDefault(); commit(); }}
                className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-base text-primary-ink hover:bg-primary/10"
              >
                <Plus className="size-3" />
                Create "{val.trim()}"
              </ItemButton>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Section header — monospace label bar style ──────────────────────────── */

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
    <div className="mb-3 border-t border-border pt-3">
      <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </span>
        {count !== undefined && (
          <span className="font-mono text-2xs text-muted-foreground">{count}</span>
        )}
      </div>
      {description && (
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

/* ── Model card (left panel) ─────────────────────────────────────────────── */

function ModelCard({
  model,
  selected,
  onClick,
}: {
  model: ModelData;
  selected: boolean;
  onClick: () => void;
}) {
  const visibleTags = model.tags.slice(0, 3);
  const extraTags = model.tags.length - 3;
  const IconComp = MODEL_ICONS[model.iconKey] ?? Shield;

  return (
    <ItemButton variant="plain" data-slot="model-card"
      onClick={onClick}
      className={cn(
        "block items-stretch gap-0 text-inherit", "group w-full rounded-xl border px-4 py-3.5 text-left transition-all",
        selected
          ? "border-primary/40 bg-primary/5"
          : "border-border bg-card hover:border-primary/20 hover:bg-muted/30"
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "flex size-8 flex-shrink-0 items-center justify-center rounded-lg border",
              selected ? "border-primary/30 bg-primary/10" : "border-border bg-muted"
            )}
          >
            <IconComp className={cn("size-4", selected ? "text-primary-ink" : "text-muted-foreground")} />
          </div>
          <div className="min-w-0">
            <TruncatedText
              text={model.name}
              className={cn(
                "text-base font-bold",
                selected ? "text-primary-ink" : "text-foreground"
              )}
            />
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="inline-block rounded border border-border bg-muted px-1.5 py-px font-mono text-2xs text-muted-foreground">
                {model.id}
              </span>
              <ModelHealthBadge health={modelHealth(model)} />
            </div>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-1">
          <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-2xs font-semibold text-success">
            {model.sequenceIds.length} Steps
          </span>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-2xs font-semibold text-primary-ink">
            {model.attachedRuleIds.length + model.extractedRules.length} Rules
          </span>
        </div>
      </div>

      <TruncatedText text={model.description} className="mb-2 line-clamp-1 text-sm text-muted-foreground" />

      {/* Category leads the tag row — the header row has no room for it. */}
      <div className="flex flex-wrap items-center gap-1">
        <CategoryChip category={model.category} />
        {model.tags.length === 0 && <span className="text-xs italic text-muted-foreground">No tags</span>}
        {visibleTags.map((t) => (
            <TagChip key={t} label={t} />
          ))}
        {extraTags > 0 && (
          <MoreTagsPopover
            hiddenTags={model.tags.slice(3)}
            allTags={model.tags}
            label={`+${extraTags} more`}
          />
        )}
      </div>
    </ItemButton>
  );
}

/* ── Category chip ───────────────────────────────────────────────────────── */

function CategoryChip({ category }: { category: ModelCategory }) {
  const reid = category === REID_CATEGORY;
  return (
    <span
      className={cn(
        "whitespace-nowrap rounded-full border px-2 py-0.5 text-2xs font-semibold",
        reid ? "border-violet/40 bg-violet/10 text-violet" : "border-border bg-muted text-muted-foreground"
      )}
    >
      {category}
    </span>
  );
}

/* ── Create model modal ──────────────────────────────────────────────────── */

/* One row of the Add Step file checklist: what the file is, its limit, and an
   Upload button — or, once added, the file name and size with a remove control.
   Files can also be dropped on the row. `multiple` takes any number of files
   (e.g. Re-ID perception models) and lists them under the row. */
type UploadFileRowProps = {
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Example file name — its extension sets what the picker accepts. */
  placeholder: string;
  /** Small tag after the label, e.g. "RE-ID". */
  tag?: string;
  error?: string;
} & (
  | { multiple?: false; value: string; onChange: (v: string) => void }
  | { multiple: true; value: string[]; onChange: (v: string[]) => void }
);

function UploadFileRow(props: UploadFileRowProps) {
  const { label, hint, icon: Icon, placeholder, tag, error } = props;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  // Sizes of files picked in this session (names alone come back when editing).
  const [sizes, setSizes] = React.useState<Record<string, number>>({});
  const accept = `.${placeholder.split(".").pop()}`;
  const files = props.multiple ? props.value : props.value ? [props.value] : [];
  const setFiles = (next: string[]) => (props.multiple ? props.onChange(next) : props.onChange(next[0] ?? ""));
  const filled = files.length > 0;
  const single = !props.multiple && filled ? files[0] : null;
  const rowId = React.useId();

  function handleFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    if (picked.length === 0) return;
    setSizes((prev) => ({ ...prev, ...Object.fromEntries(picked.map((f) => [f.name, f.size])) }));
    const names = picked.map((f) => f.name);
    // Multiple: add new names, skipping ones already listed. Single: replace.
    setFiles(props.multiple ? [...files, ...names.filter((n) => !files.includes(n))] : [names[0]]);
  }
  const sizeOf = (name: string) => (sizes[name] ? ` · ${formatBytes(sizes[name])}` : "");

  return (
    <div data-slot="upload-file-row">
      <div
        data-slot="upload-file-row-box"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-lg border bg-background px-3 py-2.5 transition-colors duration-[var(--duration-fast)]",
          dragging ? "border-primary/50 bg-primary/5" : error ? "border-severity-critical" : "border-border"
        )}
      >
        <div data-slot="upload-file-row-main" className="flex items-center gap-3">
          <span
            data-slot="upload-file-row-icon"
            className={cn(
              "flex size-8 flex-shrink-0 items-center justify-center rounded-md",
              filled ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"
            )}
          >
            {filled ? <Check className="size-4" /> : <Icon className="size-4" />}
          </span>
          <div data-slot="upload-file-row-text" className="min-w-0 flex-1">
            <p id={rowId} className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              {label}
              {tag && (
                <span className="rounded-full border border-violet/40 bg-violet/10 px-1.5 text-3xs font-bold uppercase tracking-wider text-violet">
                  {tag}
                </span>
              )}
              {props.multiple && filled && (
                <span className="rounded-full bg-muted px-1.5 text-2xs font-medium tabular-nums text-muted-foreground">
                  {files.length} file{files.length === 1 ? "" : "s"}
                </span>
              )}
            </p>
            {single ? (
              <p className="truncate text-xs text-muted-foreground">
                <span className="font-mono text-foreground">{single}</span>
                {sizeOf(single)}
              </p>
            ) : filled ? null : (
              <p className="text-xs text-muted-foreground">{hint}</p>
            )}
          </div>
          {single ? (
            <Button variant="ghost" size="icon-xs" type="button" onClick={() => setFiles([])}
              aria-label={`Remove ${single}`} className="text-muted-foreground hover:text-severity-critical">
              <X className="size-3.5" />
            </Button>
          ) : (
            <Button variant="outline" size="xs" type="button" onClick={() => inputRef.current?.click()}
              aria-describedby={rowId} className="gap-1">
              {props.multiple && filled ? <Plus className="size-3" /> : <Upload className="size-3" />}
              {props.multiple && filled ? "Add more" : "Upload"}
            </Button>
          )}
        </div>
        {props.multiple && filled && (
          <ul data-slot="upload-file-row-files" className="mt-2 space-y-1 pl-11">
            {files.map((f) => (
              <li key={f} className="flex items-center gap-2 rounded-md bg-muted/40 py-1 pl-2.5 pr-1 text-xs">
                <span className="min-w-0 flex-1 truncate font-mono text-foreground">{f}</span>
                <span className="flex-shrink-0 text-muted-foreground">{sizeOf(f).replace(" · ", "")}</span>
                <Button variant="ghost" size="icon-xs" type="button" onClick={() => setFiles(files.filter((x) => x !== f))}
                  aria-label={`Remove ${f}`} className="size-5 text-muted-foreground hover:text-severity-critical">
                  <X className="size-3" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {/* eslint-disable-next-line no-restricted-syntax -- hidden file input, no visible UI */}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={props.multiple}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mt-1 text-xs text-severity-critical">{error}</p>}
    </div>
  );
}

const MODEL_FILE_EXTS = ".onnx";

export function CreateModelModal({
  onConfirm,
  onCancel,
}: {
  onConfirm: (name: string, description: string, category: ModelCategory) => void;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [category, setCategory] = React.useState<ModelCategory | "">("");
  const [errors, setErrors] = React.useState<{ name?: string; desc?: string; category?: string }>({});

  function submit() {
    const next: { name?: string; desc?: string; category?: string } = {};
    if (!name.trim()) next.name = "Model name is required.";
    if (!category) next.category = "Choose a category.";
    if (!desc.trim()) next.desc = "Model description is required.";
    setErrors(next);
    if (Object.keys(next).length === 0 && category) onConfirm(name.trim(), desc.trim(), category);
  }

  return (
    <Modal open onOpenChange={(v) => !v && onCancel()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Create Model"
          description="Set basic information — add verification steps and upload model files next."
        />

        <ModalBody className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Model Information
          </p>
          <div>
            <label className="mb-1.5 block text-base font-semibold text-foreground">
              Model Name
            </label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
              }}
              placeholder="Enter model name"
              className="h-10 text-base"
              aria-invalid={!!errors.name}
            />
            {errors.name && <p className="mt-1 text-xs text-severity-critical">{errors.name}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-base font-semibold text-foreground">
              Category
            </label>
            <Select
              value={category}
              onValueChange={(v) => {
                setCategory(v as ModelCategory);
                if (errors.category) setErrors((p) => ({ ...p, category: undefined }));
              }}
            >
              <SelectTrigger className="h-10 w-full text-base" aria-invalid={!!errors.category}>
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {MODEL_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category ? (
              <p className="mt-1 text-xs text-severity-critical">{errors.category}</p>
            ) : category === REID_CATEGORY ? (
              <p className="mt-1 text-2xs text-muted-foreground">
                Re-ID models are calibrated per camera when you deploy them.
              </p>
            ) : null}
          </div>
          <div>
            <label className="mb-1.5 block text-base font-semibold text-foreground">
              Model Description
            </label>
            <Textarea
              value={desc}
              onChange={(e) => {
                setDesc(e.target.value);
                if (errors.desc) setErrors((p) => ({ ...p, desc: undefined }));
              }}
              placeholder="Describe what the model is capable of…"
              rows={3}
              className="w-full resize-none"
              aria-invalid={!!errors.desc}
            />
            {errors.desc && <p className="mt-1 text-xs text-severity-critical">{errors.desc}</p>}
          </div>
        </ModalBody>

        <ModalFooter>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit}>
            Confirm
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Add step modal ──────────────────────────────────────────────────────── */

/** How long the simulated model/manifest upload runs before the step commits. */
const UPLOAD_MS = 5000;

/** Frames per inference batch when the user doesn't set one. */
const DEFAULT_BATCH_SIZE = 8;
const BATCH_SIZE_MIN = 1;
const BATCH_SIZE_MAX = 64;

/* The step's model-check result at the top of Edit Step — the error, when it failed. */
function StepCheckNotice({ step }: { step: Pick<ModelStep, "fileStatus" | "fileError"> }) {
  const status = stepFileStatus(step);
  if (status === "failed") {
    return (
      <div data-slot="step-check-notice" role="alert"
        className="flex items-start gap-2.5 rounded-lg border border-severity-critical/30 bg-severity-critical/10 px-3 py-2.5">
        <CircleAlert className="mt-px size-4 flex-shrink-0 text-severity-critical" />
        <div className="min-w-0 space-y-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            Model check failed <StepStatusBadge status="failed" />
          </p>
          <p className="text-sm text-foreground">{step.fileError ?? "The model files couldn't be loaded."}</p>
          <p className="text-xs text-muted-foreground">Upload a fixed model file, then Confirm to check it again.</p>
        </div>
      </div>
    );
  }
  return (
    <div data-slot="step-check-notice"
      className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
      <StepStatusBadge status={status} />
      {status === "checking" ? "Checking the model files…" : "The model files load and are ready to use."}
    </div>
  );
}

export function AddStepModal({
  initial,
  reid = false,
  onConfirm,
  onCancel,
}: {
  initial?: Omit<ModelStep, "id" | "order">;
  /** RE-ID models also take a detector file and one or more perception files. */
  reid?: boolean;
  onConfirm: (step: Omit<ModelStep, "id" | "order">) => void;
  onCancel: () => void;
}) {
  const isEdit = !!initial;
  const [actionLabel, setActionLabel] = React.useState(initial?.actionLabel ?? "");
  const [label, setLabel] = React.useState(initial?.label ?? "Model_12");
  const [modelFile, setModelFile] = React.useState(initial?.modelFile ?? "");
  const [manifestFile, setManifestFile] = React.useState(initial?.manifestFile ?? "");
  const [detectorFile, setDetectorFile] = React.useState(initial?.detectorFile ?? "");
  const [perceptionFiles, setPerceptionFiles] = React.useState<string[]>(initial?.perceptionFiles ?? []);
  const [batchSize, setBatchSize] = React.useState(String(initial?.batchSize ?? DEFAULT_BATCH_SIZE));
  const [errors, setErrors] = React.useState<{
    actionLabel?: string;
    label?: string;
    modelFile?: string;
    manifestFile?: string;
    detectorFile?: string;
    perceptionFiles?: string;
    batchSize?: string;
  }>({});

  /* Simulated upload — the prototype has no backend, so Confirm holds the modal
     in an uploading state for UPLOAD_MS before the step is committed. */
  const [uploading, setUploading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  // The parent passes `onConfirm` as an inline arrow, and the progress tick
  // re-renders every 80ms — depending on it directly would restart the timer on
  // every tick and the upload would never finish. Read it from a ref instead.
  const commitRef = React.useRef<() => void>(() => {});
  React.useEffect(() => {
    commitRef.current = () =>
      onConfirm({
        label,
        actionLabel,
        modelFile: modelFile.trim(),
        manifestFile: manifestFile.trim(),
        detectorFile: reid ? detectorFile.trim() : undefined,
        perceptionFiles: reid ? perceptionFiles : undefined,
        batchSize: Number(batchSize),
      });
  });

  React.useEffect(() => {
    if (!uploading) return;
    const started = Date.now();
    const tick = window.setInterval(() => {
      setProgress(Math.min(100, ((Date.now() - started) / UPLOAD_MS) * 100));
    }, 80);
    const done = window.setTimeout(() => commitRef.current(), UPLOAD_MS);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [uploading]);

  function submit() {
    const next: {
      actionLabel?: string;
      label?: string;
      modelFile?: string;
      manifestFile?: string;
      detectorFile?: string;
      perceptionFiles?: string;
      batchSize?: string;
    } = {};
    if (!actionLabel.trim()) next.actionLabel = "Action label is required.";
    if (!label.trim()) next.label = "Model title is required.";
    if (!modelFile.trim()) next.modelFile = "Upload a model file.";
    if (!manifestFile.trim()) next.manifestFile = "Upload a manifest file.";
    if (reid && !detectorFile.trim()) next.detectorFile = "Upload the detector file.";
    if (reid && perceptionFiles.length === 0) next.perceptionFiles = "Upload at least one perception file.";
    const batch = Number(batchSize);
    if (!batchSize.trim() || !Number.isInteger(batch) || batch < BATCH_SIZE_MIN || batch > BATCH_SIZE_MAX) {
      next.batchSize = `Enter a whole number between ${BATCH_SIZE_MIN} and ${BATCH_SIZE_MAX}.`;
    }
    setErrors(next);
    if (Object.keys(next).length === 0) setUploading(true);
  }

  const pct = Math.round(progress);

  return (
    <Modal open onOpenChange={(v) => !v && !uploading && onCancel()}>
      <ModalContent
        size="lg"
        // Don't let Esc / outside-click abandon an upload mid-flight.
        onEscapeKeyDown={(e) => uploading && e.preventDefault()}
        onInteractOutside={(e) => uploading && e.preventDefault()}
      >
        <ModalHeader
          title={uploading ? "Uploading model" : isEdit ? "Edit Step" : "Add New Step"}
          description={
            uploading
              ? reid
                ? "Validating the model bundle, manifest, detector and perception files. This can take a moment."
                : "Validating the model bundle and manifest. This can take a moment."
              : reid
                ? "Define what the AI should verify at this step, then upload its model, manifest, detector and perception files."
                : "Define what the AI should verify at this step, then upload its model and manifest."
          }
        />

        {uploading ? (
          <ModalBody className="space-y-4" data-upload-progress={pct}>
            <div className="flex items-center gap-2.5">
              <LoaderCircle className="size-4 flex-shrink-0 animate-spin text-primary-ink" />
              <span className="text-base font-semibold text-foreground">{label}</span>
              <span className="ml-auto font-mono text-sm tabular-nums text-muted-foreground">
                {pct}%
              </span>
            </div>

            <Progress value={progress} />

            <ul className="space-y-1.5">
              {[modelFile.trim(), manifestFile.trim(), ...(reid ? [detectorFile.trim(), ...perceptionFiles] : [])].map((f, i) => {
                // Manifest is small, so mark it done first; the model bundle trails.
                // Compared against the *displayed* percent so a row never reads
                // "Uploading…" while the header already shows 100%.
                const doneAt = i === 0 ? 100 : i === 1 ? 35 : Math.min(95, 40 + (i - 2) * 15);
                const done = pct >= doneAt;
                return (
                  <li key={f} className="flex items-center gap-2 text-sm">
                    {done ? (
                      <FileCheck2 className="size-3.5 flex-shrink-0 text-success" />
                    ) : (
                      <LoaderCircle className="size-3.5 flex-shrink-0 animate-spin text-muted-foreground" />
                    )}
                    <span className="min-w-0 truncate font-mono text-muted-foreground">{f}</span>
                    <span className={cn("ml-auto flex-shrink-0 text-2xs", done ? "text-success" : "text-muted-foreground")}>
                      {done ? "Verified" : "Uploading…"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </ModalBody>
        ) : (
        <ModalBody className="space-y-3">
          {initial && <StepCheckNotice step={initial} />}
          <div>
            <label className="mb-1.5 block text-base font-semibold text-foreground">
              Action Label
            </label>
            <Input
              value={actionLabel}
              onChange={(e) => {
                setActionLabel(e.target.value);
                if (errors.actionLabel) setErrors((p) => ({ ...p, actionLabel: undefined }));
              }}
              placeholder="e.g. Verify worker is wearing approved helmet"
              className="h-10 text-base"
              aria-invalid={!!errors.actionLabel}
            />
            {errors.actionLabel && (
              <p className="mt-1 text-xs text-severity-critical">{errors.actionLabel}</p>
            )}
          </div>
          {/* Batch size only ever holds two digits, so it gets a narrow column. */}
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <div>
            <label className="mb-1.5 block text-base font-semibold text-foreground">
              Model Title
            </label>
            <Input
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                if (errors.label) setErrors((p) => ({ ...p, label: undefined }));
              }}
              placeholder="e.g. Helmet Detection v2.1"
              className="h-10 text-base"
              aria-invalid={!!errors.label}
            />
            {errors.label && <p className="mt-1 text-xs text-severity-critical">{errors.label}</p>}
          </div>
          <div>
            <label className="mb-1.5 block text-base font-semibold text-foreground">
              Batch Size
            </label>
            <Input
              type="number"
              inputMode="numeric"
              min={BATCH_SIZE_MIN}
              max={BATCH_SIZE_MAX}
              value={batchSize}
              onChange={(e) => {
                setBatchSize(e.target.value);
                if (errors.batchSize) setErrors((p) => ({ ...p, batchSize: undefined }));
              }}
              placeholder={String(DEFAULT_BATCH_SIZE)}
              className="h-10 text-base"
              aria-invalid={!!errors.batchSize}
            />
          </div>
          </div>
          {errors.batchSize && (
            <p className="-mt-2 text-right text-xs text-severity-critical">{errors.batchSize}</p>
          )}

          {/* Files — one row each; RE-ID models add a detector and perception files. */}
          {(() => {
            const needed = reid ? 4 : 2;
            const added = [modelFile, manifestFile, ...(reid ? [detectorFile, perceptionFiles.length ? "y" : ""] : [])].filter(Boolean).length;
            return (
              <div data-slot="add-step-files" className="space-y-2 pt-1">
                <div className="flex items-baseline justify-between">
                  <p className="text-base font-semibold text-foreground">Files</p>
                  <p className={cn("text-xs tabular-nums", added === needed ? "text-success" : "text-muted-foreground")}>
                    {added} of {needed} added
                  </p>
                </div>
                <UploadFileRow
                  label="Model File"
                  icon={FileBox}
                  value={modelFile}
                  onChange={(v) => {
                    setModelFile(v);
                    if (errors.modelFile) setErrors((p) => ({ ...p, modelFile: undefined }));
                  }}
                  placeholder="model.onnx"
                  hint={`${MODEL_FILE_EXTS} · max 1 GB`}
                  error={errors.modelFile}
                />
                <UploadFileRow
                  label="Manifest File"
                  icon={FileJson}
                  value={manifestFile}
                  onChange={(v) => {
                    setManifestFile(v);
                    if (errors.manifestFile) setErrors((p) => ({ ...p, manifestFile: undefined }));
                  }}
                  placeholder="model.manifest.json"
                  hint=".json · max 10 MB"
                  error={errors.manifestFile}
                />
                {reid && (
                  <>
                    <UploadFileRow
                      label="Detector File"
                      tag="RE-ID"
                      icon={ScanSearch}
                      value={detectorFile}
                      onChange={(v) => {
                        setDetectorFile(v);
                        if (errors.detectorFile) setErrors((p) => ({ ...p, detectorFile: undefined }));
                      }}
                      placeholder="detector.onnx"
                      hint={`${MODEL_FILE_EXTS} · max 1 GB`}
                      error={errors.detectorFile}
                    />
                    <UploadFileRow
                      label="Perception Files"
                      tag="RE-ID"
                      icon={Layers}
                      multiple
                      value={perceptionFiles}
                      onChange={(v) => {
                        setPerceptionFiles(v);
                        if (errors.perceptionFiles) setErrors((p) => ({ ...p, perceptionFiles: undefined }));
                      }}
                      placeholder="perception.onnx"
                      hint={`${MODEL_FILE_EXTS} · max 1 GB each`}
                      error={errors.perceptionFiles}
                    />
                  </>
                )}
                <p className="text-xs text-muted-foreground">You can also drop files onto a row.</p>
              </div>
            );
          })()}
        </ModalBody>
        )}

        <ModalFooter>
          <Button size="sm" onClick={submit} disabled={uploading} className="gap-1.5">
            {uploading && <LoaderCircle className="size-3.5 animate-spin" />}
            {uploading ? "Uploading…" : "Confirm"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Delete model modal ──────────────────────────────────────────────────── */

export function DeleteModelModal({
  name,
  onConfirm,
  onCancel,
}: {
  name: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open onOpenChange={(v) => !v && onCancel()}>
      <ModalContent size="sm">
        <ModalHeader
          title="Delete Model"
          description="This action cannot be undone."
          icon={Trash2}
          tone="destructive"
        />
        <ModalBody className="text-base text-muted-foreground">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-foreground">{name}</span>? Any deployments that
          reference this model will need to be updated.
        </ModalBody>
        <ModalFooter>
          <Button variant="destructive" size="sm" onClick={onConfirm} className="gap-1.5">
            <Trash2 className="size-3.5" />
            Delete Model
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Removed step card (Customize drawer — drag back into the sequence) ─── */

function RemovedStepCard({
  step,
  isDragging,
  onAdd,
  onEdit,
  onDelete,
  onDragStart,
  onDragEnd,
}: {
  step: ModelStep;
  isDragging: boolean;
  onAdd: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  return (
    <div data-slot="removed-step-card"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        // Firefox will not start a drag without data.
        e.dataTransfer.setData("text/plain", step.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "flex cursor-grab items-start gap-2.5 rounded-lg border border-border bg-background p-3 transition-colors hover:border-primary/40 active:cursor-grabbing",
        isDragging && "opacity-40"
      )}
    >
      <GripVertical className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <TruncatedText text={step.actionLabel} className="text-sm font-semibold text-foreground" />
        <p className="mt-0.5 truncate font-mono text-2xs text-muted-foreground">
          {step.modelFile} · batch {step.batchSize}
        </p>
        <div className="mt-2 flex items-center gap-1">
          <FileTypeBadge fileName={step.modelFile} />
          <span className="flex-1" />
          <IconAction icon={Edit2} title="Edit step" onClick={onEdit} tone="primary" />
          <IconAction icon={Trash2} title="Delete step" onClick={onDelete} tone="danger" />
          <Button
            variant="outline"
            size="sm"
            className="ml-1 h-7 gap-1 px-2"
            onClick={onAdd}
            aria-label={`Add ${step.actionLabel} to the sequence`}
          >
            <Plus className="size-3" />
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Customize drawer — steps taken out of the sequence wait here. Docked
   on the right edge like the dashboard's Hidden panels drawer. ──────────── */

function CustomizeStepsDrawer({
  steps,
  accepting,
  dragStepId,
  onClose,
  onDropRemove,
  onDragStart,
  onDragEnd,
  onAdd,
  onEdit,
  onDelete,
}: {
  steps: ModelStep[];
  /** A sequence step is being dragged — the drawer accepts it as a removal. */
  accepting: boolean;
  dragStepId: string | null;
  onClose: () => void;
  onDropRemove: () => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onAdd: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [over, setOver] = React.useState(false);

  return (
    <aside data-slot="customize-steps-drawer"
      aria-label="Customize steps"
      onDragOver={(e) => {
        if (!accepting) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (accepting) onDropRemove();
      }}
      className={cn(
        "fixed bottom-0 right-0 top-12 z-[var(--z-drawer)] flex w-80 max-w-[85vw] flex-col border-l bg-card shadow-modal transition-colors duration-[var(--duration-fast)] ease-standard",
        over ? "border-severity-critical bg-severity-critical/5" : "border-border"
      )}
    >
      <div data-slot="customize-steps-drawer-header" className="border-b border-border px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-base font-bold text-foreground">
            Removed steps
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 font-mono text-2xs text-muted-foreground">
              {steps.length}
            </span>
          </p>
          <Button variant="ghost" size="icon-sm"
            onClick={onClose}
            aria-label="Close customize"
            className="border-0 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Drag a step into the sequence, or press Add. Drag one here to remove it.
        </p>
      </div>

      <div data-slot="customize-steps-drawer-list" className="flex-1 space-y-2 overflow-y-auto p-3">
        {accepting && (
          <div className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-3 py-5 text-xs font-semibold transition-colors",
            over ? "border-severity-critical text-severity-critical" : "border-border text-muted-foreground"
          )}>
            <X className="size-3.5" />
            Drop here to remove
          </div>
        )}

        {steps.length === 0 && !accepting ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-muted-foreground">
            <Layers className="size-5" />
            <p className="text-sm">Every step is in the sequence.</p>
            <p className="text-xs">Remove one and it will wait here.</p>
          </div>
        ) : (
          steps.map((step) => (
            <RemovedStepCard
              key={step.id}
              step={step}
              isDragging={dragStepId === step.id}
              onAdd={() => onAdd(step.id)}
              onEdit={() => onEdit(step.id)}
              onDelete={() => onDelete(step.id)}
              onDragStart={() => onDragStart(step.id)}
              onDragEnd={onDragEnd}
            />
          ))
        )}
      </div>
    </aside>
  );
}

/* ── Hover-only card actions — absolutely positioned so they never reserve
   layout space (text width stays constant whether hovered or not). ──────── */

function IconAction({
  icon: Icon,
  title,
  onClick,
  tone = "primary",
}: {
  icon: React.ElementType;
  title: string;
  onClick: () => void;
  tone?: "primary" | "danger";
}) {
  return (
    <Button variant="ghost" size="icon-xs"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={title}
      className={cn(
        "border-0", "flex size-6 items-center justify-center rounded text-muted-foreground transition-colors",
        tone === "danger" ? "hover:bg-severity-critical/10 hover:text-severity-critical" : "hover:bg-primary/10 hover:text-primary-ink"
      )}
    >
      <Icon className="size-3" />
    </Button>
  );
}

/* ── Model-file check status ─────────────────────────────────────────────────
   A step's files are checked after upload: Checking → Ready or Failed. A model
   shows Error when any step in its sequence failed (src/lib/modelHealth). */

/* Model status reads in sentence case beside the model id chip (same as Run Analysis). */
const MODEL_STATUS_TYPE = "px-2 font-semibold normal-case tracking-normal";

function CheckingBadge({ className }: { className?: string }) {
  return (
    <StatusBadge tone="info" dot={false} className={className}>
      <LoaderCircle className="size-3 animate-spin" />
      Checking
    </StatusBadge>
  );
}

function StepStatusBadge({ status }: { status: ModelFileStatus }) {
  if (status === "checking") return <CheckingBadge />;
  return status === "ready" ? (
    <StatusBadge tone="success">Ready</StatusBadge>
  ) : (
    <StatusBadge tone="critical">Failed</StatusBadge>
  );
}

function ModelHealthBadge({ health }: { health: ModelHealth }) {
  if (health === "checking") return <CheckingBadge className={MODEL_STATUS_TYPE} />;
  return health === "ready" ? (
    <StatusBadge tone="success" className={MODEL_STATUS_TYPE}>Ready</StatusBadge>
  ) : (
    <StatusBadge tone="critical" className={MODEL_STATUS_TYPE}>Error</StatusBadge>
  );
}

/* Shown on a model with failed steps: names them and says what it blocks. */
function ModelErrorBanner({ steps, onOpen }: { steps: ModelStep[]; onOpen: (stepId: string) => void }) {
  return (
    <div data-slot="model-error-banner" role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-severity-critical/30 bg-severity-critical/10 px-3 py-2.5">
      <CircleAlert className="mt-px size-4 flex-shrink-0 text-severity-critical" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">
          {steps.length} step{steps.length === 1 ? "" : "s"} failed the model check
        </p>
        <p className="text-xs text-muted-foreground">
          This model is disabled in Model Deployment and Run Analysis until the
          {steps.length === 1 ? " step is" : " steps are"} fixed.
        </p>
      </div>
      <Button variant="outline" size="xs" onClick={() => onOpen(steps[0].id)} className="flex-shrink-0">
        View error
      </Button>
    </div>
  );
}

/* ── Sequence item (numbered, drag-to-reorder) ───────────────────────────── */

function stepFilesLine(step: ModelStep): string {
  return [
    step.modelFile,
    `batch ${step.batchSize}`,
    step.detectorFile && `detector ${step.detectorFile}`,
    step.perceptionFiles?.length && `${step.perceptionFiles.length} perception`,
  ].filter(Boolean).join(" · ");
}

function SequenceItem({
  step,
  index,
  editable,
  isDragging,
  isOver,
  onRemoveFromSequence,
  onEdit,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  step: ModelStep;
  index: number;
  editable: boolean;
  isDragging: boolean;
  isOver: boolean;
  onRemoveFromSequence: () => void;
  /** Opens the step in the Edit Step modal (shows the check error when it failed). */
  onEdit: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  return (
    <div data-slot="sequence-item"
      draggable={editable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        "group flex items-center gap-2.5 rounded-lg border bg-muted/30 px-3 py-2.5 transition-all",
        isDragging
          ? "opacity-40"
          : isOver
            ? "border-primary/60 bg-primary/5"
            : stepFileStatus(step) === "failed"
              ? "border-severity-critical/40"
              : "border-border",
        editable && "cursor-grab active:cursor-grabbing"
      )}
    >
      {editable && (
        <GripVertical className="hidden size-3.5 flex-shrink-0 text-muted-foreground/30 group-hover:block" />
      )}
      <span className="flex size-5 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-2xs font-bold text-primary-ink">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <TruncatedText text={step.actionLabel} className="text-sm font-semibold text-foreground" />
        {/* All of the step's files on one line; the full list is in the tooltip. */}
        <TruncatedText
          text={stepFilesLine(step)}
          className="font-mono text-xs text-muted-foreground"
        />
      </div>
      {/* The model-check status sits at the right edge. The edit / remove
          controls take no room until the card is hovered (or focused by
          keyboard), then slide the status left to make space. */}
      <div data-slot="sequence-item-end" className="flex flex-shrink-0 items-center">
        <StepStatusBadge status={stepFileStatus(step)} />
        <div
          data-slot="sequence-item-actions"
          className="flex w-0 items-center gap-0.5 overflow-hidden group-focus-within:ml-1.5 group-focus-within:w-auto group-focus-within:overflow-visible group-hover:ml-1.5 group-hover:w-auto"
        >
          <Button variant="ghost" size="icon-xs"
            onClick={onEdit}
            aria-label={`Edit step ${index + 1}`}
            title={stepFileStatus(step) === "failed" ? "Edit step · see why the check failed" : "Edit step"}
            className="size-6 flex-shrink-0 text-muted-foreground hover:bg-primary/10 hover:text-primary-ink"
          >
            <Pencil className="size-3" />
          </Button>
          {editable && (
            <Button variant="ghost" size="icon-xs"
              onClick={onRemoveFromSequence}
              aria-label={`Remove step ${index + 1} from sequence`}
              className="size-6 flex-shrink-0 text-muted-foreground hover:bg-severity-critical/10 hover:text-severity-critical"
              title="Remove from sequence (moves to Customize)"
            >
              <X className="size-3" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Rule source badge (Model vs Library) ────────────────────────────────── */

/** Strips the file extension so "chin_strap_verify.onnx" badges as "chin_strap_verify". */
function modelDisplayName(modelFile: string) {
  return modelFile.replace(/\.(onnx|pt|pth|engine|trt|tflite)$/i, "");
}

/**
 * Model-sourced rules badge with the model they were parsed from; library rules
 * badge as "Library". `sourceLabel` falls back to "Model" for rules extracted
 * before the source was recorded.
 */
function SourceBadge({
  source,
  sourceLabel,
  title,
}: {
  source: "model" | "library";
  sourceLabel?: string;
  title?: string;
}) {
  const isModel = source === "model";
  return (
    <StatusBadge tone={isModel ? "violet" : "info"} dot={false} title={title} className={cn(RULE_BADGE_TYPE, "max-w-[180px] gap-1")}>
      {isModel ? <Cpu className="size-3 shrink-0" /> : <BookOpen className="size-3 shrink-0" />}
      <span className="truncate">{isModel ? sourceLabel ?? "Model" : "Library"}</span>
    </StatusBadge>
  );
}

/**
 * How many object classes a detection rule watches. Hidden at zero — rules
 * authored before the form became class-based record none.
 */
function ClassCountChip({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <StatusBadge tone="neutral" dot={false} className={cn(RULE_BADGE_TYPE, "gap-1")}>
      <Layers className="size-3 shrink-0" />
      {count} class{count === 1 ? "" : "es"}
    </StatusBadge>
  );
}

/* ── Rule card Edit / Remove — same as a sequence step's: plain icons after
   the badges that take no room until the card is hovered or focused. ── */

function RuleCardActions({
  name,
  onEdit,
  onRemove,
  removeLabel,
}: {
  name: string;
  onEdit: () => void;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <div
      data-slot="rule-card-actions"
      /* -ml-1.5 cancels the row gap while hidden, so the badges sit flush right. */
      className="-my-0.5 -ml-1.5 flex w-0 items-center gap-0.5 overflow-hidden group-focus-within:ml-0 group-focus-within:w-auto group-focus-within:overflow-visible group-hover:ml-0 group-hover:w-auto"
    >
      <Button variant="ghost" size="icon-xs"
        onClick={onEdit}
        aria-label={`Edit rule ${name}`}
        title="Edit rule"
        className="size-6 flex-shrink-0 text-muted-foreground hover:bg-primary/10 hover:text-primary-ink"
      >
        <Pencil className="size-3" />
      </Button>
      <Button variant="ghost" size="icon-xs"
        onClick={onRemove}
        aria-label={`${removeLabel} ${name}`}
        title={removeLabel}
        className="size-6 flex-shrink-0 text-muted-foreground hover:bg-severity-critical/10 hover:text-severity-critical"
      >
        <X className="size-3" />
      </Button>
    </div>
  );
}

/* ── Attached rule card (from Rule Library) ──────────────────────────────── */

function AttachedRuleCard({
  rule,
  editable,
  onEdit,
  onDetach,
}: {
  rule: RuleData;
  editable: boolean;
  onEdit: () => void;
  onDetach: () => void;
}) {
  return (
    <div data-slot="attached-rule-card" className="group relative rounded-lg border border-border bg-background px-3 py-2.5">
      {/* Name on the left, its badges in the right corner on the same line. */}
      <div data-slot="attached-rule-card-head" className="mb-1.5 flex items-start gap-2">
        <span className="min-w-0 flex-1 break-words pt-px text-sm font-semibold text-foreground">{rule.name}</span>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <SourceBadge source="library" />
          <ClassCountChip count={rule.config?.objectClasses.length ?? 0} />
          <SeverityBadge severity={rule.severity} />
          {editable && <RuleCardActions name={rule.name} onEdit={onEdit} onRemove={onDetach} removeLabel="Detach rule" />}
        </div>
      </div>
      <TruncatedText text={rule.description} className="mb-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground" />
      <div className="flex flex-wrap gap-1">
        {rule.tags.slice(0, 3).map((t) => (
          <TagChip key={t} label={t} />
        ))}
        {rule.tags.length > 3 && (
          <MoreTagsPopover
            hiddenTags={rule.tags.slice(3)}
            allTags={rule.tags}
            label={`+${rule.tags.length - 3}`}
          />
        )}
      </div>
    </div>
  );
}

/* ── Extracted rule card (auto-parsed from the model file) ───────────────── */

function ExtractedRuleCard({
  rule,
  editable,
  onEdit,
  onRemove,
}: {
  rule: ExtractedRule;
  editable: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <div data-slot="extracted-rule-card" className="group relative rounded-lg border border-violet/20 bg-violet/[0.04] px-3 py-2.5">
      {/* Name on the left, its badges in the right corner on the same line. */}
      <div data-slot="extracted-rule-card-head" className="mb-1.5 flex items-start gap-2">
        <span className="min-w-0 flex-1 break-words pt-px text-sm font-semibold text-foreground">{rule.name}</span>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <SourceBadge
            source="model"
            sourceLabel={rule.sourceModel ? modelDisplayName(rule.sourceModel) : undefined}
            title={rule.sourceModel ? `Extracted from ${rule.sourceModel}` : undefined}
          />
          <ClassCountChip count={rule.objectClasses.length} />
          {rule.severity && <SeverityBadge severity={rule.severity} />}
          {editable && <RuleCardActions name={rule.name} onEdit={onEdit} onRemove={onRemove} removeLabel="Remove extracted rule" />}
        </div>
      </div>
      {rule.description && (
        <TruncatedText text={rule.description} className="mb-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground" />
      )}
      {rule.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {rule.tags.slice(0, 3).map((t) => (
            <TagChip key={t} label={t} />
          ))}
          {rule.tags.length > 3 && (
            <MoreTagsPopover hiddenTags={rule.tags.slice(3)} allTags={rule.tags} label={`+${rule.tags.length - 3}`} />
          )}
        </div>
      )}
    </div>
  );
}

/* ── Multi-select filter (model list: tags, categories) ───────────────────── */

function MultiSelectFilter({
  slot,
  allLabel,
  noun,
  options,
  selected,
  onChange,
}: {
  slot: string;
  allLabel: string;
  noun: string;
  options: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const allSelected = selected.length === options.length;
  const toggle = (v: string) =>
    onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  const label =
    selected.length === 0 ? allLabel : selected.length === 1 ? selected[0] : `${selected.length} ${noun}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <ItemButton
          data-slot={slot}
          variant="plain"
          aria-label={`Filter by ${noun}`}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-lg border bg-background px-3 text-base transition-colors hover:border-primary",
            open ? "border-primary" : "border-border",
            selected.length > 0 ? "text-foreground" : "text-muted-foreground"
          )}
        >
          <TruncatedText text={label} className="truncate" />
          {selected.length > 0 ? (
            <span
              data-slot={`${slot}-clear`}
              role="button"
              tabIndex={0}
              aria-label={`Clear all ${noun}`}
              title="Clear all"
              onClick={(e) => { e.stopPropagation(); onChange([]); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onChange([]); }
              }}
              className="flex size-4 flex-shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </span>
          ) : (
            <ChevronDown className={cn("size-3.5 flex-shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
          )}
        </ItemButton>
      </PopoverTrigger>
      <PopoverContent data-slot={`${slot}-menu`} align="start" className="max-h-[260px] w-56 overflow-y-auto p-1.5">
        <ItemButton variant="plain"
          onClick={() => onChange(allSelected ? [] : [...options])}
          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-base font-semibold text-foreground hover:bg-muted">
          <FilterCheck checked={allSelected} />
          Select all
        </ItemButton>
        <div data-slot={`${slot}-divider`} className="my-1 border-t border-border" />
        {options.map((opt) => (
          <ItemButton variant="plain" key={opt}
            onClick={() => toggle(opt)}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-base text-muted-foreground hover:bg-muted hover:text-foreground">
            <FilterCheck checked={selected.includes(opt)} />
            {opt}
          </ItemButton>
        ))}
        {selected.length > 0 && (
          <div data-slot={`${slot}-footer`} className="mt-1 border-t border-border pt-1.5">
            <ItemButton variant="plain"
              onClick={() => onChange([])}
              className="block items-stretch gap-0 w-full rounded px-2 py-1 text-center text-xs text-muted-foreground underline hover:text-primary-ink"
            >
              Remove all
            </ItemButton>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function FilterCheck({ checked }: { checked: boolean }) {
  return (
    <div data-slot="filter-check" className={cn("flex size-3.5 flex-shrink-0 items-center justify-center rounded border transition-colors",
      checked ? "border-primary bg-primary" : "border-muted-foreground/40")}>
      {checked && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
    </div>
  );
}

/* ── Empty right panel state ─────────────────────────────────────────────── */

function EmptyDetailState() {
  return (
    <div data-slot="empty-detail-state" className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
      <div className="flex size-14 items-center justify-center rounded-full border border-dashed border-border">
        <Plus className="size-6" />
      </div>
      <p className="text-base">Select a model to configure</p>
    </div>
  );
}

/* ── Edit progress — Sequence / Rules completion (edit mode only) ────────── */

function EditProgress({ sequenceCount, rulesCount }: { sequenceCount: number; rulesCount: number }) {
  const items = [
    { key: "sequence", label: "Sequence", icon: Layers, done: sequenceCount > 0, count: sequenceCount },
    { key: "rules", label: "Rules", icon: BookOpen, done: rulesCount > 0, count: rulesCount },
  ];
  return (
    <div data-slot="edit-progress" className="sticky top-0 z-10 flex flex-shrink-0 items-center justify-center gap-2 border-b border-border bg-card px-5 py-3">
      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <div key={it.key} className="flex items-center gap-2">
            <div
              className={cn(
                "flex size-7 items-center justify-center rounded-full border-2 border-dashed transition-colors",
                it.done ? "border-primary/40 bg-primary/10 text-primary-ink" : "border-border bg-muted text-muted-foreground"
              )}
            >
              <Icon className="size-3.5" />
            </div>
            <p
              className={cn(
                "text-xs font-semibold uppercase tracking-wider transition-colors",
                it.done ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {it.count} {it.label} selected
            </p>
            {i < items.length - 1 && (
              <div className={cn("h-0.5 w-6 rounded-full transition-colors sm:w-10", it.done ? "bg-primary/40" : "bg-border")} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Edit draft type ─────────────────────────────────────────────────────── */

interface EditDraft {
  name: string;
  description: string;
  tags: string[];
  iconKey: string;
  steps: ModelStep[];
  sequenceIds: string[];
  attachedRuleIds: string[];
  extractedRules: ExtractedRule[];
}

function modelToDraft(m: ModelData): EditDraft {
  return {
    name: m.name,
    description: m.description,
    tags: [...m.tags],
    iconKey: m.iconKey,
    steps: m.steps.map((s) => ({ ...s })),
    sequenceIds: [...m.sequenceIds],
    attachedRuleIds: [...m.attachedRuleIds],
    extractedRules: m.extractedRules.map((r) => ({ ...r, conditions: [...r.conditions] })),
  };
}

/* ── Extract-rules prompt (after a step's model file is uploaded) ────────── */

export function ExtractRulesPrompt({
  modelFile,
  onConfirm,
  onSkip,
}: {
  modelFile: string;
  onConfirm: () => void;
  onSkip: () => void;
}) {
  // Closing (x / Esc / overlay) doesn't dismiss outright — it asks to confirm exit.
  const [confirmingExit, setConfirmingExit] = React.useState(false);
  return (
    <Modal open onOpenChange={(v) => { if (!v) setConfirmingExit(true); }}>
      <ModalContent size="sm">
        {confirmingExit ? (
          <>
            <ModalHeader
              title="End model creation?"
              description="Exiting now will end model creation without extracting rules. Do you want to continue or exit?"
              icon={AlertTriangle}
              tone="warning"
            />
            <ModalFooter>
              <Button variant="ghost" size="sm" onClick={() => setConfirmingExit(false)}>
                Continue
              </Button>
              <Button variant="destructive" size="sm" onClick={onSkip}>
                Exit
              </Button>
            </ModalFooter>
          </>
        ) : (
          <>
            <ModalHeader
              title="Extract Rules from Model"
              description={<>Pull the detection rules embedded in{" "}<span className="font-mono text-foreground">{modelFile}</span>?</>}
              icon={Cpu}
              tone="model"
            />
            <ModalBody className="text-sm text-muted-foreground">
              Extracted rules are added to this model's <strong className="text-foreground">Detection Rules</strong>,
              tagged <span className="font-semibold text-violet">Model</span>. You can edit or remove them afterwards.
            </ModalBody>
            <ModalFooter>
              <Button size="sm" onClick={onConfirm} className="gap-1.5">
                <Cpu className="size-3.5" />
                Extract Rules
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}

/* Simulated parse — derive rules from a step's model file (two shapes). */
function extractRulesFromModel(seedId: string, modelFile: string): ExtractedRule[] {
  const singleBlock = modelFile.trim().length % 2 === 1;
  if (singleBlock) {
    return [
      {
        id: `${seedId}-x1`,
        name: "Extracted policy",
        sourceModel: modelFile,
        objectClasses: ["person", "MXX-1200", "weapon", "helmet", "chin_strap", "bolt_group", "vehicle"],
        description: `Auto-extracted from ${modelFile}.`,
        tags: ["Object Detection"],
        conditions: ["class = target", "confidence > 85%", "bbox_area > 0.02", "dwell > 1s", "zone = monitored", "not occluded"],
      },
    ];
  }
  return [
    { id: `${seedId}-x1`, name: "Primary detection", sourceModel: modelFile, objectClasses: ["person", "vehicle"], description: `Auto-extracted from ${modelFile}.`, tags: ["Object Detection"], conditions: ["class = target", "confidence > 85%"] },
    { id: `${seedId}-x2`, name: "Secondary check", sourceModel: modelFile, objectClasses: ["bag"], description: "Context confirmation.", tags: ["Behaviour"], conditions: ["class = context", "state = present"] },
  ];
}

/** Seeds a per-class config so the builder opens with the rule's classes. */
function configForClasses(classes: string[]): RuleConfig {
  const cfg = newConfig();
  cfg.objectClasses = [...classes];
  classes.forEach((c) => { cfg.perClass[c] = newClassParams(); });
  return cfg;
}

/* ── Add rule from library modal ─────────────────────────────────────────── */

function AddRuleModal({
  rules,
  onCancel,
  onAdd,
}: {
  rules: RuleData[];
  onCancel: () => void;
  onAdd: (ruleIds: string[]) => void;
}) {
  const [search, setSearch] = React.useState("");
  const [picked, setPicked] = React.useState<string[]>([]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter((r) =>
      [r.name, r.description, ...r.tags].join(" ").toLowerCase().includes(q)
    );
  }, [rules, search]);

  function toggle(id: string) {
    setPicked((curr) => (curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]));
  }

  return (
    <Modal open onOpenChange={(v) => !v && onCancel()}>
      <ModalContent size="lg">
        <ModalHeader
          title="Add Rules"
          description="Pick rules from the library to attach to this model."
          icon={BookOpen}
        />
        <ModalBody className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/50" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rules by name, description or tag…"
              className="h-9 pl-8 text-base"
            />
          </div>

          {rules.length === 0 ? (
            <div className="flex h-[280px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground">
              <BookOpen className="size-7 opacity-20" />
              <p className="text-sm">Every library rule is already attached.</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex h-[280px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground">
              <Search className="size-7 opacity-20" />
              <p className="text-sm">No rules match your search.</p>
            </div>
          ) : (
            <div className="h-[280px] space-y-2 overflow-y-auto pr-1">
              {filtered.map((rule) => {
                const checked = picked.includes(rule.id);
                return (
                  <ItemButton variant="plain"
                    key={rule.id}
                    type="button"
                    onClick={() => toggle(rule.id)}
                    className={cn(
                      "text-inherit", "flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors duration-[var(--duration-fast)] ease-standard",
                      checked ? "border-primary bg-primary/[0.06]" : "border-border bg-background hover:border-primary/30"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                        checked ? "border-primary bg-primary" : "border-muted-foreground/40"
                      )}
                    >
                      {checked && <Check className="size-2.5 text-primary-foreground" strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-foreground">{rule.name}</span>
                        <SeverityBadge severity={rule.severity} />
                        <ClassCountChip count={rule.config?.objectClasses.length ?? 0} />
                      </div>
                      <TruncatedText
                        text={rule.description}
                        className="line-clamp-2 text-xs leading-relaxed text-muted-foreground"
                      />
                    </div>
                  </ItemButton>
                );
              })}
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          <Button size="sm" disabled={picked.length === 0} onClick={() => onAdd(picked)} className="gap-1.5">
            <Plus className="size-3.5" />
            Add {picked.length > 0 ? picked.length : ""} Rule{picked.length === 1 ? "" : "s"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Drag payload ────────────────────────────────────────────────────────── */

type DragPayload =
  | { type: "pool"; stepId: string }
  | { type: "seq"; seqIdx: number }
  | { type: "rule"; ruleId: string };

/* ── Model detail panel ──────────────────────────────────────────────────── */

/* A list box that grows with its items up to `max` of them, then scrolls —
   so three steps take three rows of height, not a fixed block of white space.
   The items are the children of the inner [data-capped-list] element, or of
   the box itself when there is none. */
function CappedScroll({
  max = 10,
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { max?: number }) {
  const ref = React.useRef<HTMLDivElement>(null);
  // Runs after every render: the list element and its items change as steps
  // and rules are added, removed or reordered.
  React.useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const list = box.querySelector<HTMLElement>("[data-capped-list]") ?? box;
    const measure = () => {
      const items = list.children;
      if (items.length <= max) {
        box.style.maxHeight = "";
        return;
      }
      const last = items[max - 1].getBoundingClientRect();
      const cs = getComputedStyle(box);
      const height =
        last.bottom - box.getBoundingClientRect().top + box.scrollTop +
        parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
      box.style.maxHeight = `${Math.ceil(height)}px`;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  });
  return (
    <div data-slot="capped-scroll" ref={ref} className={cn("overflow-y-auto", className)} {...props}>
      {children}
    </div>
  );
}

/** Ends a step's simulated model check; other steps pass through unchanged. */
function resolveCheck(st: ModelStep): ModelStep {
  if (st.fileStatus !== "checking") return st;
  const r = verifyModelFile(st);
  return { ...st, fileStatus: r.fileStatus, fileError: r.fileError };
}

function filesChanged(a: Omit<ModelStep, "id" | "order">, b: Omit<ModelStep, "id" | "order">): boolean {
  return (
    a.modelFile !== b.modelFile ||
    a.manifestFile !== b.manifestFile ||
    (a.detectorFile ?? "") !== (b.detectorFile ?? "") ||
    (a.perceptionFiles ?? []).join("|") !== (b.perceptionFiles ?? []).join("|")
  );
}

function ModelDetailPanel({
  model,
  allRules,
  allModels,
  onSave,
  onDelete,
  onEditingChange,
  headerHost,
  startInEdit = false,
}: {
  model: ModelData;
  allRules: RuleData[];
  allModels: ModelData[];
  onSave: (id: string, draft: EditDraft) => void;
  onDelete: (id: string) => void;
  onEditingChange?: (editing: boolean) => void;
  /** Page-header slot: in edit mode the icon, name field and Cancel/Save render there. */
  headerHost?: HTMLElement | null;
  startInEdit?: boolean;
}) {
  const allTagsForModels = React.useMemo(() => {
    const set = new Set<string>(MODEL_TAGS);
    allModels.forEach((m) => m.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [allModels]);
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = React.useState(startInEdit);
  const [draft, setDraft] = React.useState<EditDraft>(() => modelToDraft(model));
  const [showAddStep, setShowAddStep] = React.useState(false);
  const [editStepId, setEditStepId] = React.useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = React.useState(false);
  // Prompt to extract rules after a step's model file is added/edited.
  const [extractStep, setExtractStep] = React.useState<{ id: string; modelFile: string } | null>(null);

  // Step drag state
  const [activeDrag, setActiveDrag] = React.useState(false);
  const [poolDragId, setPoolDragId] = React.useState<string | null>(null);
  // Customize drawer: holds steps taken out of the sequence.
  const [customizeOpen, setCustomizeOpen] = React.useState(false);
  const [seqDragIdx, setSeqDragIdx] = React.useState<number | null>(null);
  const [seqOverIdx, setSeqOverIdx] = React.useState<number | null>(null);

  const [addRuleOpen, setAddRuleOpen] = React.useState(false);

  const dragPayload = React.useRef<DragPayload | null>(null);

  // Reset edit state only when switching to a *different* model — not on the
  // initial mount, so a panel opened via startInEdit (returning from +Add Rule)
  // stays in edit mode.
  const [prevModelId, setPrevModelId] = React.useState(model.id);
  if (prevModelId !== model.id) {
    setPrevModelId(model.id);
    setDraft(modelToDraft(model));
    setIsEditing(false);
  }

  // Let the page hide the model list while this panel is in edit mode.
  React.useEffect(() => {
    onEditingChange?.(isEditing);
  }, [isEditing, onEditingChange]);

  // Simulated model check: steps uploaded in this panel read "Checking" for
  // MODEL_CHECK_MS, then Ready or Failed. (The page resolves saved ones too.)
  const checkingKey = draft.steps.filter((s) => s.fileStatus === "checking").map((s) => s.id).join(",");
  React.useEffect(() => {
    if (!checkingKey) return;
    const t = window.setTimeout(() => {
      setDraft((d) => ({ ...d, steps: d.steps.map(resolveCheck) }));
    }, MODEL_CHECK_MS);
    return () => window.clearTimeout(t);
  }, [checkingKey]);

  // View mode opens a step in edit mode, so a fix is saved with Save Changes.
  function openStep(stepId: string) {
    setIsEditing(true);
    setEditStepId(stepId);
  }

  function patchDraft(p: Partial<EditDraft>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  function resetDrag() {
    setActiveDrag(false);
    setPoolDragId(null);
    setSeqDragIdx(null);
    setSeqOverIdx(null);
    dragPayload.current = null;
  }

  // Derived: pool = all steps not placed in sequence
  const poolSteps = draft.steps.filter((s) => !draft.sequenceIds.includes(s.id));
  // Derived: sequence = steps in ordered placement
  const sequenceSteps = draft.sequenceIds
    .map((id) => draft.steps.find((s) => s.id === id))
    .filter((s): s is ModelStep => Boolean(s));

  const attachedRules = allRules.filter((r) => draft.attachedRuleIds.includes(r.id));

  // Rules the Add Rule picker can still offer.
  const unattachedRules = allRules.filter((r) => !draft.attachedRuleIds.includes(r.id));

  /* ── Step drag handlers ── */

  function handlePoolDragStart(stepId: string) {
    dragPayload.current = { type: "pool", stepId };
    setActiveDrag(true);
    setPoolDragId(stepId);
  }

  function handlePoolDragEnd() {
    resetDrag();
  }

  function handleSeqDragStart(idx: number) {
    dragPayload.current = { type: "seq", seqIdx: idx };
    setActiveDrag(true);
    setSeqDragIdx(idx);
  }

  function handleSeqItemDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    e.stopPropagation();
    setSeqOverIdx(idx);
  }

  function handleSeqItemDrop(e: React.DragEvent, targetIdx: number) {
    e.preventDefault();
    e.stopPropagation();
    const payload = dragPayload.current;
    if (!payload) { resetDrag(); return; }

    if (payload.type === "pool") {
      const next = [...draft.sequenceIds];
      next.splice(targetIdx, 0, payload.stepId);
      patchDraft({ sequenceIds: next });
    } else if (payload.type === "seq") {
      const fromIdx = payload.seqIdx;
      if (fromIdx === targetIdx) { resetDrag(); return; }
      const next = [...draft.sequenceIds];
      const [moved] = next.splice(fromIdx, 1);
      const insertAt = fromIdx < targetIdx ? targetIdx - 1 : targetIdx;
      next.splice(insertAt, 0, moved);
      patchDraft({ sequenceIds: next });
    }
    resetDrag();
  }

  function handleSeqDragEnd() {
    resetDrag();
  }

  function handleSeqContainerDragOver(e: React.DragEvent) {
    e.preventDefault();
    setSeqOverIdx(null);
  }

  function handleSeqContainerDrop(e: React.DragEvent) {
    e.preventDefault();
    const payload = dragPayload.current;
    if (!payload) { resetDrag(); return; }

    if (payload.type === "pool") {
      if (!draft.sequenceIds.includes(payload.stepId)) {
        patchDraft({ sequenceIds: [...draft.sequenceIds, payload.stepId] });
      }
    } else if (payload.type === "seq") {
      const fromIdx = payload.seqIdx;
      const next = [...draft.sequenceIds];
      const [moved] = next.splice(fromIdx, 1);
      next.push(moved);
      patchDraft({ sequenceIds: next });
    }
    resetDrag();
  }

  return (
    <div data-slot="model-detail-panel" className={cn(
      "flex h-full flex-col overflow-hidden transition-[padding] duration-[var(--duration-normal)] ease-standard",
      // The docked Customize drawer covers the right edge — keep content clear of it.
      isEditing && customizeOpen && "sm:pr-80"
    )}>

      {/* ── Header ── */}
      {isEditing ? (
        (() => {
          // Edit mode replaces the page title: icon + name field on the left,
          // Cancel / Save Changes on the right.
          const editHeader = (
            <div data-slot="model-detail-panel-edit-header" className={cn(
              "flex items-center gap-3",
              !headerHost && "flex-shrink-0 border-b border-border px-5 py-3.5"
            )}>
              <IconPicker current={draft.iconKey} onChange={(k) => patchDraft({ iconKey: k })} />
              <div className="min-w-0 flex-1">
                <Input
                  value={draft.name}
                  onChange={(e) => patchDraft({ name: e.target.value })}
                  className="h-9 text-md font-bold"
                  placeholder="Model name"
                  aria-label="Model name"
                />
              </div>
              <div className="flex flex-shrink-0 items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setDraft(modelToDraft(model)); setIsEditing(false); }}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={() => { onSave(model.id, draft); setIsEditing(false); }}>
                  Save Changes
                </Button>
              </div>
            </div>
          );
          return headerHost ? createPortal(editHeader, headerHost) : editHeader;
        })()
      ) : (
        <div data-slot="model-detail-panel-header" className="flex flex-shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 flex-shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
              {React.createElement(getIconComp(model.iconKey), { className: "size-5 text-primary-ink" })}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-md font-bold text-foreground">{model.name}</h2>
                <span className="rounded border border-border bg-muted px-1.5 py-px font-mono text-xs text-muted-foreground">
                  {model.id}
                </span>
                <ModelHealthBadge health={modelHealth(draft)} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="size-3" />
                  {model.createdAtDisplay}
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Layers className="size-3" />
                  {model.sequenceIds.length} Steps
                </span>
                <span className="text-muted-foreground">·</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <BookOpen className="size-3" />
                  {model.attachedRuleIds.length} Rules
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDeleteModal(true)}
              className="gap-1.5 text-severity-critical hover:border-severity-critical/40 hover:bg-severity-critical/10 hover:text-severity-critical"
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
            <Button size="sm" onClick={() => setIsEditing(true)} className="gap-1.5">
              <Edit2 className="size-3.5" />
              Edit Model
            </Button>
          </div>
        </div>
      )}

      {/* ── Combined scrollable content (Description/Tags scrolls with rest) ── */}
      <div data-slot="model-detail-panel-content" className="flex-1 overflow-y-auto">
        {isEditing ? (
          <>
          <div data-slot="model-detail-panel-edit-form" className="space-y-3 border-b border-border bg-muted/10 px-5 py-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </label>
              <Textarea
                value={draft.description}
                onChange={(e) => patchDraft({ description: e.target.value })}
                rows={2}
                className="w-full resize-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tags
              </label>
              <TagInput
                tags={draft.tags}
                onAdd={(t) => patchDraft({ tags: [...draft.tags, t] })}
                onRemove={(t) => patchDraft({ tags: draft.tags.filter((x) => x !== t) })}
                suggestions={allTagsForModels}
              />
            </div>
          </div>
          </>
        ) : (
          <div data-slot="model-detail-panel-summary" className="border-b border-border px-5 py-3">
            <p className="mb-2 text-sm leading-relaxed text-muted-foreground">
              {model.description}
            </p>
            {model.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {model.tags.map((t) => (
                  <TagChip key={t} label={t} />
                ))}
              </div>
            )}
          </div>
        )}

        {isEditing ? (
          <>
            <EditProgress
              sequenceCount={sequenceSteps.length}
              rulesCount={draft.extractedRules.length + attachedRules.length}
            />
            {/* ── SEQUENCE section (edit mode) ── */}
            <div className="px-5 pb-5 pt-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold uppercase tracking-widest text-foreground">
                  Sequence
                </h3>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCustomizeOpen((v) => !v)}
                    aria-pressed={customizeOpen}
                    className={cn("gap-1.5", customizeOpen && "border-primary/50 text-primary-ink")}
                  >
                    <Pencil className="size-3" />
                    Customize
                    {poolSteps.length > 0 && (
                      <span className="rounded-full bg-muted px-1.5 font-mono text-2xs text-muted-foreground">
                        {poolSteps.length}
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddStep(true)}
                    // Primary-tinted so the panel's main "add" action is findable
                    // without competing with Save Changes.
                    className="gap-1.5 border-primary/50 bg-primary/10 text-primary-ink hover:border-primary hover:bg-primary/20 hover:text-primary-ink"
                  >
                    <Plus className="size-3" />
                    Add Step
                  </Button>
                </div>
              </div>

              <p className="mb-3 text-xs text-muted-foreground">
                Each step triggers an AI model in order ·{" "}
                <span className="font-mono text-foreground">{sequenceSteps.length}</span> in sequence
              </p>
              {failedSteps(draft).length > 0 && (
                <div className="mb-3">
                  <ModelErrorBanner steps={failedSteps(draft)} onOpen={(id) => setEditStepId(id)} />
                </div>
              )}
              <CappedScroll
                onDragOver={handleSeqContainerDragOver}
                onDrop={handleSeqContainerDrop}
                className={cn(
                  "rounded-xl border-2 border-dashed pr-1 transition-all",
                  activeDrag
                    ? "border-primary/40 bg-primary/[0.03]"
                    : sequenceSteps.length === 0
                    ? "border-border"
                    : "border-transparent"
                )}
              >
                {sequenceSteps.length === 0 ? (
                  <div className="flex h-40 flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Hash className="size-7 opacity-20" />
                    <p className="text-center text-sm">
                      {draft.steps.length === 0
                        ? "Click \"+ Add Step\" to upload a model step"
                        : "Open Customize and drag steps back into the sequence"}
                    </p>
                  </div>
                ) : (
                  <div data-capped-list className="space-y-2">
                    {sequenceSteps.map((step, idx) => (
                      <SequenceItem
                        key={step.id}
                        step={step}
                        index={idx}
                        editable
                        isDragging={seqDragIdx === idx}
                        isOver={seqOverIdx === idx && seqDragIdx !== idx}
                        onRemoveFromSequence={() =>
                          patchDraft({
                            sequenceIds: draft.sequenceIds.filter((id) => id !== step.id),
                          })
                        }
                        onEdit={() => setEditStepId(step.id)}
                        onDragStart={() => handleSeqDragStart(idx)}
                        onDragOver={(e) => handleSeqItemDragOver(e, idx)}
                        onDrop={(e) => handleSeqItemDrop(e, idx)}
                        onDragEnd={handleSeqDragEnd}
                      />
                    ))}
                  </div>
                )}
              </CappedScroll>
            </div>

            <div className="mx-5 border-t border-border" />

            {/* ── RULES section (edit mode) ── */}
            <div className="px-5 pb-6 pt-4">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold uppercase tracking-widest text-foreground">
                  Rules
                </h3>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setExtractStep({ id: genId(), modelFile: draft.steps[0]?.modelFile ?? `${draft.name || "model"}.onnx` })
                    }
                    className="gap-1.5"
                  >
                    <Cpu className="size-3" />
                    Extract from Model
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAddRuleOpen(true)}
                    className="gap-1.5 border-primary/50 bg-primary/10 text-primary-ink hover:border-primary hover:bg-primary/20 hover:text-primary-ink"
                  >
                    <Plus className="size-3" />
                    Add Rule
                  </Button>
                </div>
              </div>

              <div>

                {/* Detection Rules */}
                <div>
                  <SectionHeader
                    label="Detection Rules"
                    count={draft.extractedRules.length + attachedRules.length}
                    description="Model-extracted + library rules"
                  />
                  <CappedScroll className="pr-1">
                    {draft.extractedRules.length + attachedRules.length === 0 ? (
                      <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground">
                        <BookOpen className="size-7 opacity-20" />
                        <p className="text-center text-sm">
                          Extract from the model, or add rules from the library.
                        </p>
                      </div>
                    ) : (
                      <div data-capped-list className="space-y-2">
                        {draft.extractedRules.map((rule) => (
                          <ExtractedRuleCard
                            key={rule.id}
                            rule={rule}
                            editable
                            onEdit={() => {
                              const stub: RuleData = {
                                id: `ext:${model.id}:${rule.id}`,
                                name: rule.name,
                                description: rule.description,
                                severity: rule.severity ?? "medium",
                                tags: [...rule.tags],
                                conditions: [
                                  { id: "c1", type: "WHEN", field: rule.name, operator: "", value: "", unit: "" } as ConditionRow,
                                ],
                                config: configForClasses(rule.objectClasses),
                                createdAt: "",
                                createdAtDisplay: "",
                                createdTimeDisplay: "",
                              };
                              navigate("/rules", {
                                state: {
                                  extractedEdit: {
                                    rule: stub,
                                    modelId: model.id,
                                    ruleId: rule.id,
                                    returnTo: `/models?model=${model.id}`,
                                    sourceModel: rule.sourceModel,
                                  },
                                },
                              });
                            }}
                            onRemove={() =>
                              patchDraft({
                                extractedRules: draft.extractedRules.filter((r) => r.id !== rule.id),
                              })
                            }
                          />
                        ))}
                        {attachedRules.map((rule) => (
                          <AttachedRuleCard
                            key={rule.id}
                            rule={rule}
                            editable
                            onEdit={() => navigate(`/rules?edit=${rule.id}`)}
                            onDetach={() =>
                              patchDraft({
                                attachedRuleIds: draft.attachedRuleIds.filter((id) => id !== rule.id),
                              })
                            }
                          />
                        ))}
                      </div>
                    )}
                  </CappedScroll>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* ── VIEW MODE — single combined section ── */
          <div data-slot="model-detail-panel-configuration" className="px-5 pb-6 pt-4">
            {failedSteps(draft).length > 0 && (
              <div className="mb-4">
                <ModelErrorBanner steps={failedSteps(draft)} onOpen={openStep} />
              </div>
            )}
            <div className="mb-4">
              <p className="text-base font-bold text-foreground">Model Configuration</p>
              <p className="text-xs text-muted-foreground">
                {sequenceSteps.length} sequence step{sequenceSteps.length !== 1 ? "s" : ""} ·{" "}
                {draft.extractedRules.length + attachedRules.length} detection rule{draft.extractedRules.length + attachedRules.length !== 1 ? "s" : ""} linked to this model
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">

              {/* Sequence (view) */}
              <div>
                <SectionHeader
                  label="Sequence"
                  count={sequenceSteps.length}
                  description="Each step triggers an AI model in order"
                />
                {sequenceSteps.length === 0 ? (
                  <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground">
                    <Hash className="size-7 opacity-20" />
                    <p className="text-center text-sm">No sequence defined</p>
                  </div>
                ) : (
                  <CappedScroll className="space-y-2 pr-1">
                    {sequenceSteps.map((step, idx) => (
                      <SequenceItem
                        key={step.id}
                        step={step}
                        index={idx}
                        editable={false}
                        isDragging={false}
                        isOver={false}
                        onRemoveFromSequence={() => {}}
                        onEdit={() => openStep(step.id)}
                        onDragStart={() => {}}
                        onDragOver={() => {}}
                        onDrop={() => {}}
                        onDragEnd={() => {}}
                      />
                    ))}
                  </CappedScroll>
                )}
              </div>

              {/* Detection Rules (view) */}
              <div>
                <SectionHeader
                  label="Detection Rules"
                  count={draft.extractedRules.length + attachedRules.length}
                  description="Model-extracted + library rules"
                />
                {draft.extractedRules.length + attachedRules.length === 0 ? (
                  <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-muted-foreground">
                    <BookOpen className="size-7 opacity-20" />
                    <p className="text-center text-sm">No rules attached</p>
                  </div>
                ) : (
                  <CappedScroll className="space-y-2 pr-1">
                    {draft.extractedRules.map((rule) => (
                      <ExtractedRuleCard key={rule.id} rule={rule} editable={false} onEdit={() => {}} onRemove={() => {}} />
                    ))}
                    {attachedRules.map((rule) => (
                      <AttachedRuleCard
                        key={rule.id}
                        rule={rule}
                        editable={false}
                        onEdit={() => {}}
                        onDetach={() => {}}
                      />
                    ))}
                  </CappedScroll>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {isEditing && customizeOpen && (
        <CustomizeStepsDrawer
          steps={poolSteps}
          accepting={seqDragIdx !== null}
          dragStepId={poolDragId}
          onClose={() => setCustomizeOpen(false)}
          onDropRemove={() => {
            const payload = dragPayload.current;
            if (payload?.type === "seq") {
              patchDraft({ sequenceIds: draft.sequenceIds.filter((_, i) => i !== payload.seqIdx) });
            }
            resetDrag();
          }}
          onDragStart={handlePoolDragStart}
          onDragEnd={handlePoolDragEnd}
          onAdd={(id) => patchDraft({ sequenceIds: [...draft.sequenceIds, id] })}
          onEdit={(id) => setEditStepId(id)}
          onDelete={(id) =>
            patchDraft({
              steps: draft.steps.filter((st) => st.id !== id),
              sequenceIds: draft.sequenceIds.filter((sid) => sid !== id),
            })
          }
        />
      )}

      {/* Modals */}
      {(showAddStep || editStepId) && (
        <AddStepModal
          initial={editStepId ? draft.steps.find((s) => s.id === editStepId) : undefined}
          reid={model.category === REID_CATEGORY}
          onCancel={() => { setShowAddStep(false); setEditStepId(null); }}
          onConfirm={(s) => {
            if (editStepId) {
              patchDraft({
                steps: draft.steps.map((st) => {
                  if (st.id !== editStepId) return st;
                  // New files — or a step that failed — are checked again.
                  const recheck = stepFileStatus(st) === "failed" || filesChanged(st, s);
                  return recheck ? { ...st, ...s, fileStatus: "checking", fileError: undefined } : { ...st, ...s };
                }),
              });
              setEditStepId(null);
            } else {
              const newStep: ModelStep = { ...s, id: genId(), order: draft.steps.length + 1, fileStatus: "checking" };
              // No pool any more — a new step joins the end of the sequence.
              patchDraft({ steps: [...draft.steps, newStep], sequenceIds: [...draft.sequenceIds, newStep.id] });
              setShowAddStep(false);
            }
            // Offer to pull rules from the just-uploaded model file.
            setExtractStep({ id: editStepId ?? genId(), modelFile: s.modelFile });
          }}
        />
      )}

      {extractStep && (
        <ExtractRulesPrompt
          modelFile={extractStep.modelFile}
          onSkip={() => setExtractStep(null)}
          onConfirm={() => {
            const pulled = extractRulesFromModel(extractStep.id, extractStep.modelFile);
            patchDraft({ extractedRules: [...pulled, ...draft.extractedRules] });
            setExtractStep(null);
            toast.success(`Extracted ${pulled.length} rule${pulled.length === 1 ? "" : "s"} from ${extractStep.modelFile}`);
          }}
        />
      )}

      {addRuleOpen && (
        <AddRuleModal
          rules={unattachedRules}
          onCancel={() => setAddRuleOpen(false)}
          onAdd={(ids) => {
            patchDraft({ attachedRuleIds: [...draft.attachedRuleIds, ...ids] });
            setAddRuleOpen(false);
            toast.success(`Added ${ids.length} rule${ids.length === 1 ? "" : "s"} to this model`);
          }}
        />
      )}

      {showDeleteModal && (
        <DeleteModelModal
          name={model.name}
          onCancel={() => setShowDeleteModal(false)}
          onConfirm={() => {
            onDelete(model.id);
            setShowDeleteModal(false);
          }}
        />
      )}
    </div>
  );
}

/* ── Main page ───────────────────────────────────────────────────────────── */

export function ReidModelManagement({
  forcedState = "normal",
}: {
  /** Prototype hook — "empty" starts from no models, without touching the shared store. */
  forcedState?: "normal" | "empty";
} = {}) {
  const storedModels = useReidModelsStore((s) => s.models);
  const setStoredModels = useReidModelsStore((s) => s.setModels);
  const [emptyModels, setEmptyModels] = React.useState<ModelData[]>([]);
  const isEmptyState = forcedState === "empty";
  const models = isEmptyState ? emptyModels : storedModels;
  const setModels: (next: React.SetStateAction<ModelData[]>) => void = isEmptyState ? setEmptyModels : setStoredModels;

  // A model saved while a step was still checking finishes the check here.
  const checkingKey = models
    .flatMap((m) => m.steps.filter((st) => st.fileStatus === "checking").map((st) => `${m.id}:${st.id}`))
    .join(",");
  React.useEffect(() => {
    if (!checkingKey) return;
    const t = window.setTimeout(() => {
      setModels((prev) => prev.map((m) => ({ ...m, steps: m.steps.map(resolveCheck) })));
    }, MODEL_CHECK_MS);
    return () => window.clearTimeout(t);
  }, [checkingKey, setModels]);
  const [categoryFilter, setCategoryFilter] = React.useState<ModelCategory[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  // Re-open the model editor when returning from "+Add Rule" (/models?model=<id>).
  const [selectedId, setSelectedId] = React.useState<string | null>(() => searchParams.get("model"));
  const [search, setSearch] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState<string[]>([]);
  const [showCreate, setShowCreate] = React.useState(false);
  // Hide the model list while a model is being edited (restored on Save/Cancel).
  const [editing, setEditing] = React.useState(false);
  // Where the detail panel puts its edit header (in place of the page title).
  const [headerHost, setHeaderHost] = React.useState<HTMLDivElement | null>(null);
  // Model id that should open directly in edit mode (set when returning from
  // the Rule Library's "+Add Rule" flow via /models?model=<id>&edit=1).
  const [openEditForId] = React.useState<string | null>(() =>
    searchParams.get("model") && searchParams.get("edit") ? searchParams.get("model") : null
  );

  // Re-open the model editor when returning from "+Add Rule" (/models?model=<id>),
  // and apply any edits made to an extracted rule on the Rule Library builder page.
  React.useEffect(() => {
    const m = searchParams.get("model");

    const result = (location.state as {
      extractedResult?: { modelId: string; ruleId: string; patch: Partial<ExtractedRule> };
    } | null)?.extractedResult;
    if (result) {
      setModels((prev) =>
        prev.map((mdl) =>
          mdl.id === result.modelId
            ? {
                ...mdl,
                extractedRules: mdl.extractedRules.map((r) =>
                  r.id === result.ruleId ? { ...r, ...result.patch } : r
                ),
              }
            : mdl
        )
      );
      toast.success("Extracted rule updated");
      window.history.replaceState({}, "");
    }

    if (m) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    return models.filter((m) => {
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.id.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q)
      )
        return false;
      if (tagFilter.length > 0 && !tagFilter.every((t) => m.tags.includes(t))) return false;
      if (categoryFilter.length > 0 && !categoryFilter.includes(m.category)) return false;
      return true;
    });
  }, [models, search, tagFilter, categoryFilter]);

  const selectedModel = models.find((m) => m.id === selectedId) ?? null;

  function handleCreate(name: string, description: string, category: ModelCategory) {
    const n = new Date();
    const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const display = `${n.getDate()} ${MONTHS[n.getMonth()]} ${n.getFullYear()}, ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
    const id = `Mdl_${String(models.length + 1).padStart(3, "0")}`;
    const newModel: ModelData = {
      id,
      name,
      description,
      category,
      tags: [],
      iconKey: CATEGORY_ICON[category],
      steps: [],
      sequenceIds: [],
      attachedRuleIds: [],
      defaultConfidence: 85,
      extractedRules: [],
      createdAt: n.toISOString(),
      createdAtDisplay: display,
    };
    setModels((prev) => [newModel, ...prev]);
    setSelectedId(newModel.id);
    setShowCreate(false);
    toast.success(`Model "${newModel.name}" created`, {
      description: "Add verification steps to upload model files and extract rules.",
    });
  }

  function handleSave(id: string, d: EditDraft) {
    setModels((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              name: d.name,
              description: d.description,
              tags: d.tags,
              iconKey: d.iconKey,
              steps: d.steps,
              sequenceIds: d.sequenceIds,
              attachedRuleIds: d.attachedRuleIds,
              extractedRules: d.extractedRules,
            }
          : m
      )
    );
    toast.success(`Model "${d.name}" saved`);
  }

  function handleDelete(id: string) {
    const target = models.find((m) => m.id === id);
    setModels((prev) => prev.filter((m) => m.id !== id));
    setSelectedId(null);
    setEditing(false);
    toast.success(`Model "${target?.name ?? id}" deleted`);
  }

  return (
    <div data-slot="reid-model-management-page" className="flex flex-col gap-4">
      {!editing && (
        <PageHeader>
          <PageHeader.Content>
            <PageHeader.Title>Model Management</PageHeader.Title>
          </PageHeader.Content>
          <PageHeader.Actions>
            <Button onClick={() => setShowCreate(true)} className="gap-1.5">
              <Plus className="size-4" />
              Add New Model
            </Button>
          </PageHeader.Actions>
        </PageHeader>
      )}
      {/* Filled by the detail panel while editing; collapses when empty. */}
      <div data-slot="reid-model-management-page-edit-header" ref={setHeaderHost} className="empty:hidden" />

    <div data-slot="reid-model-management-page-content" className="flex h-[calc(100vh-12rem)] min-h-[600px] gap-4">

      {/* ── Left panel — hidden while editing a model ── */}
      {!editing && (
      <div data-slot="reid-model-management-page-sidebar" className="flex w-[380px] flex-shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-card">
        <div data-slot="reid-model-management-page-sidebar-header" className="flex-shrink-0 border-b border-border px-4 py-4">
          {/* Title on the left, the count on the right. */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Models
            </p>
            <p className="text-sm text-muted-foreground">
              {models.length} model{models.length !== 1 ? "s" : ""} configured
            </p>
          </div>

          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search model"
              className="h-9 pl-9 text-base"
            />
          </div>

          {/* Tags and categories side by side, both multi-select. */}
          <div data-slot="reid-model-management-page-filters" className="grid grid-cols-2 gap-2">
            <MultiSelectFilter
              slot="model-tag-filter"
              allLabel="All tags"
              noun="tags"
              options={MODEL_TAGS}
              selected={tagFilter}
              onChange={setTagFilter}
            />
            <MultiSelectFilter
              slot="model-category-filter"
              allLabel="All categories"
              noun="categories"
              options={MODEL_CATEGORIES}
              selected={categoryFilter}
              onChange={(next) => setCategoryFilter(next as ModelCategory[])}
            />
          </div>
        </div>

        <div data-slot="reid-model-management-page-list" className="flex-1 space-y-2.5 overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-16 text-center text-muted-foreground">
              <AlignLeft className="size-8 opacity-20" />
              {models.length === 0 ? (
                <>
                  <p className="text-sm font-medium text-foreground">No models yet</p>
                  <p className="text-sm">
                    Create your first detection model to add verification steps and rules.
                  </p>
                  <Button size="sm" className="gap-1.5" onClick={() => setShowCreate(true)}>
                    <Plus className="size-4" />
                    Add New Model
                  </Button>
                </>
              ) : (
                <p className="text-sm">No models match your search or filters.</p>
              )}
            </div>
          ) : (
            filtered.map((m) => (
              <ModelCard
                key={m.id}
                model={m}
                selected={selectedId === m.id}
                onClick={() => setSelectedId(m.id)}
              />
            ))
          )}
        </div>
      </div>
      )}

      {/* ── Right panel ── */}
      <div data-slot="reid-model-management-page-detail" className="flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card">
        {selectedModel ? (
          <ModelDetailPanel
            model={selectedModel}
            allRules={MOCK_RULES}
            allModels={models}
            onSave={handleSave}
            onDelete={handleDelete}
            onEditingChange={setEditing}
            headerHost={headerHost}
            startInEdit={openEditForId === selectedModel.id}
          />
        ) : (
          <EmptyDetailState />
        )}
      </div>

      {showCreate && (
        <CreateModelModal
          onCancel={() => setShowCreate(false)}
          onConfirm={handleCreate}
        />
      )}
    </div>
    </div>
  );
}
