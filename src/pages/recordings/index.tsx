import * as React from "react";
import { ItemButton } from "@accel/ui/components/ui/item";
import { DataTable, type DataTableColumn } from "@accel/ui/components/shared/DataTable";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  HardDrive,
  MapPin,
  Lock,
  MoreHorizontal,
  Play,
  Package,
  Sparkles,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@accel/ui/components/ui/pagination";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Popover, PopoverContent, PopoverTrigger } from "@accel/ui/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@accel/ui/components/ui/tooltip";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { DateRangeBar } from "@accel/ui/components/shared/DateRangeBar";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import {
  DetailDrawer,
  DetailDrawerBody,
  DetailDrawerDescription,
  DetailDrawerFooter,
  DetailDrawerFooterStart,
  DetailDrawerHeader,
  DetailDrawerSection,
  DetailDrawerTitle,
} from "@accel/ui/components/shared/DetailDrawer";
import { DescriptionItem, DescriptionList } from "@accel/ui/components/shared/DescriptionList";
import { KpiCard, KpiGrid } from "@accel/ui/components/shared/KpiCard";
import { Modal, ModalContent, ModalHeader, ModalBody, ModalFooter } from "@accel/ui/components/shared/Modal";
import { cn } from "@accel/ui/lib/utils";
import { formatDate, formatTimeOfDay } from "@accel/ui/lib/formatters";
import { findSiteById } from "@/mocks/sites";
import { TONE_CLASSES, typeById, type RecordingTypeId } from "@/lib/recordingTypes";
import { ALL_RECORDINGS, DAYS, cameraDayFiles, fmtSize, motionClipsFor, videoPartsFor, type DayRecording } from "@/mocks/dayRecordings";
import { EMPTY_FILTERS, type RecordingFilters } from "./recordingFilters";
import { FilterPanel } from "./RecordingsFilterPanel";
import { RecordingPlayerModal } from "./RecordingPlayerModal";
import { FloatingBar } from "@accel/ui/components/shared/FloatingBar";
import { MOCK_NVRS } from "@/mocks/nvr";
import { MOCK_RECORDINGS } from "@/mocks/recordings";
import { useDownloadsStore } from "@/stores/useDownloadsStore";
import { useNvrDefaultsStore } from "@/stores/useNvrDefaultsStore";

/* Recordings — the camera-day list introduced in Phase 1.3, now the app's page
   (the Phase 1.3 prototype renders this same component).

   A row is a camera's day, and there are only two kinds: continuous where the
   site runs round the clock, operation where it keeps hours. Standby is not a
   row — it is the other half of an operation day, so it opens inside that
   recording along with the motion clips caught while it ran. No thumbnails
   anywhere: the build has none, so a slot would only ever be a placeholder.
   Every video plays in a pop-up. */

/* ── Chips ───────────────────────────────────────────────────────────────── */

/** The recording's type, as a pill like User Management's status pill. */
function TypeChip({ type }: { type: RecordingTypeId }) {
  const def = typeById(type);
  const tone = TONE_CLASSES[def.tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-2xs font-bold uppercase tracking-wider", tone.chip)}>
      <span className={cn("size-1.5 shrink-0 rounded-full", tone.dot)} />
      {def.label}
    </span>
  );
}

/* ── Storage card ────────────────────────────────────────────────────────────
   Total capacity of the NVRs that record the sites in view (every NVR when no
   site is filtered), over one bar split into used and left. Hovering either
   part of the bar gives its size. */

const fmtGb = (gb: number) => (gb >= 1000 ? `${(gb / 1000).toFixed(2)} TB` : `${gb.toFixed(0)} GB`);

function StorageCard({ siteIds, shownMb }: { siteIds: string[]; shownMb: number }) {
  const nvrs = MOCK_NVRS.filter((n) => siteIds.length === 0 || siteIds.includes(n.siteId));
  const total = nvrs.reduce((t, n) => t + n.totalStorageGb, 0);
  const used = nvrs.reduce((t, n) => t + n.usedStorageGb, 0);
  const left = Math.max(0, total - used);
  const pct = total ? Math.round((used / total) * 100) : 0;
  const full = pct >= 90;
  const parts = [
    { key: "used", label: "Used", gb: used, share: pct, fill: full ? "bg-severity-critical" : "bg-info", round: "rounded-l-full" },
    { key: "left", label: "Left", gb: left, share: 100 - pct, fill: "bg-success", round: "rounded-r-full" },
  ];

  return (
    // Mirrors the shared KpiCard look (accent dot + neutral value); custom only for the usage bar.
    <div data-slot="storage-card" className="relative flex h-[120px] min-w-0 flex-col rounded-xl border border-border bg-card p-4">
      <div className="flex min-w-0 items-center gap-2">
        <span className="size-1.5 shrink-0 rounded-full bg-violet" />
        <span className="truncate text-base font-medium text-muted-foreground">Storage Total</span>
      </div>
      <div className="mt-2 truncate text-2xl font-semibold leading-tight tracking-tight tabular-nums text-foreground">{fmtGb(total)}</div>
      {/* Each part is a taller hover target than the 4px bar it draws. */}
      <div data-slot="storage-card-bar" className="mt-auto flex gap-px">
        {parts.map((part) => (
          <Tooltip key={part.key}>
            <TooltipTrigger asChild>
              <ItemButton variant="plain"
                type="button"
                aria-label={`${part.label}: ${fmtGb(part.gb)}, ${part.share}%`}
                className="group/part h-3 gap-0"
                style={{ width: `${part.share}%` }}
              >
                <span className={cn("h-1 w-full transition-all group-hover/part:h-1.5", part.round, part.fill)} />
              </ItemButton>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span className="flex items-center gap-1.5">
                <span className={cn("size-1.5 rounded-full", part.fill)} />
                <span className="font-semibold">{fmtGb(part.gb)} {part.label.toLowerCase()}</span>
                <span className="text-muted-foreground">· {part.share}% of {fmtGb(total)}</span>
              </span>
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <TruncatedText text={`${fmtGb(used)} used · ${fmtGb(left)} left`} title={`${fmtGb(used)} used · ${fmtGb(left)} left · recordings shown take ${fmtSize(shownMb)}`} className="pt-0.5 text-xs leading-tight text-muted-foreground" />
    </div>
  );
}

/* ── Recordings list ─────────────────────────────────────────────────────── */

/** A recording's calendar date and its window, e.g. "25 May 2026" and "18:00 – 06:00". */
function recDate(rec: DayRecording): { date: string; time: string } {
  // DAYS runs newest first and ends on a dated label, so the others count back from it.
  const last = DAYS.length - 1;
  const date = new Date(DAYS[last]);
  date.setDate(date.getDate() + (last - rec.dayIndex));
  return {
    date: formatDate(date, { day: "numeric", month: "short", year: "numeric" }),
    time: `${rec.startsAt} – ${rec.endsAt}`,
  };
}

/* Built like the User Management table — same header, dividers, ID column,
   pills and "⋯" action menu — so the two lists read alike. */
const HEAD = "whitespace-nowrap px-4 py-2.5 font-mono text-2xs font-normal uppercase tracking-[0.15em] text-muted-foreground";
const MENU_ITEM = "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted";

function RecordingTable({ items, selectedIds, bookmarkedIds, onToggle, onToggleAll, onToggleBookmark, onOpen, onDelete }: {
  items: DayRecording[];
  selectedIds: Set<string>;
  bookmarkedIds: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (select: boolean) => void;
  onToggleBookmark: (id: string) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const columns: DataTableColumn<DayRecording>[] = [
    {
      key: "id",
      header: "REC ID",
      headClassName: HEAD,
      cell: (rec) => (
        <span className="whitespace-nowrap font-mono text-sm font-semibold text-muted-foreground transition-colors group-hover:text-primary-ink">
          {rec.id}
        </span>
      ),
    },
    /* About a third of the row: wide enough to read, never the whole gap,
       and it truncates rather than push the table past the page. */
    {
      key: "recording",
      header: "Recording",
      className: "w-[34%] max-w-0",
      headClassName: HEAD,
      cell: (rec) => (
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <Video className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <TruncatedText text={rec.cameraName} className="font-semibold text-foreground transition-colors group-hover:text-primary-ink" />
              {/* A bookmark keeps a recording out of any delete. */}
              {bookmarkedIds.has(rec.id) && <Star className="size-3 shrink-0 fill-warning text-warning" aria-label="Bookmarked" />}
            </div>
            <TruncatedText text={`${rec.cameraId} · ${rec.areaName} · ${rec.siteName}`} className="text-xs text-muted-foreground" />
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      headClassName: HEAD,
      cell: (rec) => (
        <div className="flex flex-col items-start gap-1">
          <TypeChip type={rec.type} />
          {/* Plain text, so the type pill stays the one thing that reads as a type. */}
          {rec.standby && (
            <span className="whitespace-nowrap pl-1 text-xs text-muted-foreground">
              + standby
              {rec.standby.clipCount > 0 && `, ${rec.standby.clipCount} motion clip${rec.standby.clipCount === 1 ? "" : "s"}`}
            </span>
          )}
        </div>
      ),
    },
    /* Date over time, each with its icon as the other modules' tables show them. */
    {
      key: "date",
      header: "Date",
      className: "whitespace-nowrap",
      headClassName: HEAD,
      cell: (rec) => {
        const { date, time } = recDate(rec);
        return (
          <>
            <p className="flex items-center gap-1.5 text-sm text-foreground">
              <Calendar className="size-3 shrink-0 text-muted-foreground" />
              {date}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3 shrink-0" />
              {time}
            </p>
          </>
        );
      },
    },
    {
      key: "duration",
      header: "Duration / Size",
      className: "whitespace-nowrap",
      headClassName: HEAD,
      cell: (rec) => (
        <>
          <p className="text-foreground">{rec.durationDisplay}</p>
          <p className="text-xs text-muted-foreground">{rec.fileSizeDisplay}</p>
        </>
      ),
    },
    {
      key: "action",
      header: "Action",
      headClassName: HEAD,
      stopRowClick: true,
      cell: (rec) => {
        const bookmarked = bookmarkedIds.has(rec.id);
        return (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${rec.id} · ${rec.cameraName}`} className="size-7 rounded border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground dark:hover:bg-muted">
                <MoreHorizontal className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-44 p-1" align="end">
              <ItemButton variant="plain" onClick={() => onOpen(rec.id)} className={cn(MENU_ITEM, "text-foreground")}>
                <Play className="size-3.5 text-muted-foreground" />
                View recording
              </ItemButton>
              <ItemButton variant="plain" onClick={() => onToggleBookmark(rec.id)} className={cn(MENU_ITEM, "text-foreground")}>
                <Star className={cn("size-3.5", bookmarked ? "fill-warning text-warning" : "text-muted-foreground")} />
                {bookmarked ? "Remove bookmark" : "Bookmark"}
              </ItemButton>
              <div className="my-1 border-t border-border" />
              <ItemButton variant="plain" onClick={() => onDelete(rec.id)} className={cn(MENU_ITEM, "text-severity-critical hover:bg-severity-critical/10")}>
                <Trash2 className="size-3.5" />
                Delete
              </ItemButton>
            </PopoverContent>
          </Popover>
        );
      },
    },
  ];

  return (
    <div data-slot="recording-table" className="overflow-hidden rounded-xl border border-border bg-card">
      <DataTable
        variant="list"
        columns={columns}
        data={items}
        getRowId={(rec) => rec.id}
        onRowClick={(rec) => onOpen(rec.id)}
        getRowClassName={(rec) => cn("transition-colors", selectedIds.has(rec.id) && "bg-primary/5 data-[state=selected]:bg-primary/5")}
        selection={{
          selectedIds,
          onToggle: (id) => onToggle(id),
          onToggleAll: (checked) => onToggleAll(checked),
          selectAllLabel: "Select every recording on this page",
          getRowLabel: (rec) => `Select ${rec.id} · ${rec.cameraName}`,
        }}
      />
    </div>
  );
}

/* ── Drawer ──────────────────────────────────────────────────────────────── */

/** Where an operation recording's hours came from — the site's own, by default. */
function hoursSource(rec: DayRecording): string | null {
  if (rec.type !== "operation") return null;
  const h = findSiteById(rec.siteId)?.operatingHours;
  return h ? `${rec.siteName} operation hours · ${formatTimeOfDay(h.from)} – ${formatTimeOfDay(h.to)}` : "Site operation hours";
}

function InfoGrid({ rec }: { rec: DayRecording }) {
  const { date } = recDate(rec);
  const source = hoursSource(rec);
  return (
    <DescriptionList data-slot="recording-info-grid" columns={2} variant="card">
      <DescriptionItem label="Recording ID" mono>{rec.id}</DescriptionItem>
      <DescriptionItem label="Type"><TypeChip type={rec.type} /></DescriptionItem>
      <DescriptionItem label="Camera" mono>{rec.cameraId}</DescriptionItem>
      <DescriptionItem label="Camera Name">{rec.cameraName}</DescriptionItem>
      <DescriptionItem label="Site">{rec.siteName}</DescriptionItem>
      <DescriptionItem label="Area">{rec.areaName}</DescriptionItem>
      <DescriptionItem label="NVR">
        <span className="inline-flex items-center gap-1.5"><HardDrive className="size-3 text-info" /><span className="font-mono">{rec.nvrId ?? "—"}</span></span>
      </DescriptionItem>
      <DescriptionItem label="Resolution" mono>{rec.resolution} · {rec.fps} fps</DescriptionItem>
      <DescriptionItem label="Date">{date}</DescriptionItem>
      <DescriptionItem label="Window" mono>{rec.startsAtDisplay} – {rec.endsAtDisplay}</DescriptionItem>
      <DescriptionItem label="Duration" mono>{rec.durationDisplay}</DescriptionItem>
      <DescriptionItem label="Size" mono>{rec.fileSizeDisplay}</DescriptionItem>
      {rec.standby && (
        <>
          <DescriptionItem label="Standby Window" mono>
            {rec.standby.startsAtDisplay} – {rec.standby.endsAtDisplay} · {rec.standby.durationDisplay}
          </DescriptionItem>
          <DescriptionItem label="Motion-Based Clips" mono>
            {rec.standby.clipCount} · {rec.standby.motion?.durationDisplay} in total
          </DescriptionItem>
        </>
      )}
      {source && <DescriptionItem label="Hours From">{source}</DescriptionItem>}
    </DescriptionList>
  );
}

/** One playable video — no thumbnail, the play button leads. `onSelect` adds the
    export checkbox, which only appears once a recording holds more than one. */
/** A recording row's title — its type and its id (each video file has its own, e.g. REC-0002-P03). */
function PartTitle({ type, rec }: { type: RecordingTypeId; rec: DayRecording }) {
  return (
    <>
      <TypeChip type={type} />
      <span className="font-mono text-2xs text-muted-foreground">{rec.id}</span>
    </>
  );
}

function PlayRow({ rec, title, onPlay, selected, onSelect }: {
  rec: DayRecording;
  title: React.ReactNode;
  onPlay: () => void;
  selected?: boolean;
  onSelect?: () => void;
}) {
  return (
    <div data-slot="play-row" className="group/row flex w-full items-center gap-3 px-3.5 py-3 transition-colors hover:bg-muted/40">
      {onSelect && (
        <Checkbox checked={selected} onCheckedChange={onSelect} aria-label={`Include ${rec.id} in the export`} />
      )}
      <ItemButton variant="plain" onClick={onPlay} className="w-auto flex-1 gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-muted text-foreground transition-colors group-hover/row:border-primary group-hover/row:bg-primary-fill group-hover/row:text-primary-foreground">
          <Play className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-0.5 flex flex-wrap items-center gap-1.5">{title}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-2.5" />
            <span className="font-mono">{rec.startsAtDisplay} – {rec.endsAtDisplay}</span>
            <span className="text-muted-foreground">·</span>
            <span className="font-mono">{rec.durationDisplay}</span>
          </span>
        </span>
        <span className="shrink-0 font-mono text-xs text-foreground">{rec.fileSizeDisplay}</span>
      </ItemButton>
    </div>
  );
}

/* ── Drawer list: every video of the day in one list ─────────────────────── */

/** Videos per page in the drawer's list. */
const DRAWER_PAGE_SIZE = 13;

type ClipFilter = "all" | RecordingTypeId;

/** One row of the drawer's list: the video, its kind and an optional label ("Clip 3 of 14"). */
interface DrawerRow {
  item: DayRecording;
  kind: RecordingTypeId;
  label?: string;
}

const KIND_ORDER: Record<RecordingTypeId, number> = { continuous: 0, operation: 0, standby: 1, motion: 2 };

const toMinutes = (clock: string) => {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + (m || 0);
};

/** The day's videos in time order from opening — operation, then standby with
    its motion clips slotted in where they happened. */
function drawerRows(rec: DayRecording, parts: DayRecording[], standbyParts: DayRecording[], clips: DayRecording[]): DrawerRow[] {
  const open = toMinutes(rec.startsAt);
  const since = (r: DrawerRow) => (toMinutes(r.item.startsAt) - open + 1440) % 1440;
  return [
    ...parts.map((item): DrawerRow => ({ item, kind: rec.type })),
    ...standbyParts.map((item): DrawerRow => ({ item, kind: "standby" })),
    ...clips.map((item, i): DrawerRow => ({ item, kind: "motion", label: `Clip ${i + 1} of ${clips.length}` })),
  ].sort((a, b) => since(a) - since(b) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
}

/** Previous · page numbers · Next, for a list paged in the drawer (no URLs — buttons in page state). */
function DrawerPager({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (page: number) => void }) {
  const go = (p: number) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (p >= 0 && p < pageCount) onPage(p);
  };
  const off = "pointer-events-none opacity-50";
  return (
    <Pagination data-slot="recording-drawer-pager" aria-label="Recording pages" className="mx-0 w-auto">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious href="#" onClick={go(page - 1)} aria-disabled={page === 0} className={cn(page === 0 && off)} />
        </PaginationItem>
        {Array.from({ length: pageCount }, (_, i) => (
          <PaginationItem key={i}>
            <PaginationLink href="#" isActive={i === page} onClick={go(i)} aria-label={`Page ${i + 1}`}>
              {i + 1}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext href="#" onClick={go(page + 1)} aria-disabled={page >= pageCount - 1} className={cn(page >= pageCount - 1 && off)} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

/* ── Drawer actions menu ─────────────────────────────────────────────────────
   Same build as the case drawer's "Update Case" menu: a popover opening upward,
   uppercase group labels, and plain item rows. */

function RecordingActionsMenu({ count, multi, recId, bookmarked, onExport, onEnhance, onToggleBookmark }: {
  count: number;
  multi: boolean;
  recId: string;
  bookmarked: boolean;
  onExport: () => void;
  onEnhance: () => void;
  onToggleBookmark: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const suffix = multi ? ` (${count})` : "";
  const none = count === 0;

  function item(icon: React.ReactNode, label: string, handler: () => void, opts: { disabled?: boolean; ariaLabel?: string; title?: string } = {}) {
    return (
      <ItemButton
        variant="plain"
        disabled={opts.disabled}
        aria-label={opts.ariaLabel}
        title={opts.title}
        onClick={() => {
          if (opts.disabled) return;
          setOpen(false);
          handler();
        }}
        className={cn("gap-2.5 rounded-md px-3 py-2 text-base text-foreground transition-colors hover:bg-muted", opts.disabled && "pointer-events-none opacity-40")}
      >
        {icon}
        {label}
      </ItemButton>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" className="gap-1.5 text-sm">
          Actions{suffix}
          <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent data-slot="recording-drawer-actions-menu" align="start" side="top" className="w-52 p-1.5">
        <div className="mb-1 px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Recording</div>
        {item(<Package className="size-3.5" />, `Export${suffix}`, onExport, {
          disabled: none,
          ariaLabel: none ? "Select a recording to export" : `Export ${count} recording${count === 1 ? "" : "s"} from ${recId} as a zip`,
        })}
        {item(<Sparkles className="size-3.5" />, `Enhance${suffix}`, onEnhance, {
          disabled: none,
          ariaLabel: none ? "Select a recording to enhance" : `Enhance ${count} recording${count === 1 ? "" : "s"} from ${recId}`,
        })}
        <div className="my-1.5 border-t border-border" />
        <div className="mb-1 px-2 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground">Keep</div>
        {item(
          <Star className={cn("size-3.5", bookmarked && "fill-warning text-warning")} />,
          bookmarked ? "Remove bookmark" : "Bookmark",
          onToggleBookmark,
          { title: bookmarked ? "Bookmarked — cannot be deleted" : "Bookmark to keep this out of any delete" },
        )}
      </PopoverContent>
    </Popover>
  );
}

export function RecordingDrawer({ rec, open, bookmarked, onClose, onDelete, onExport, onEnhance, onToggleBookmark, onPlay }: {
  rec: DayRecording | null;
  open: boolean;
  bookmarked: boolean;
  onClose: () => void;
  onDelete: () => void;
  onExport: (items: DayRecording[]) => void;
  /** Opens Video Enhancement on the videos ticked in the drawer. */
  onEnhance: (items: DayRecording[]) => void;
  onToggleBookmark: () => void;
  onPlay: (rec: DayRecording) => void;
}) {
  const standby = rec?.standby;
  /* The NVR stores long recordings as several video files when NVR Defaults
     sets a max. length per video, so the drawer lists the files. Motion clips
     are short bursts and stay as they are. */
  const maxMinutes = useNvrDefaultsStore((s) => s.maxVideoMinutes);
  const parts = React.useMemo(() => (rec ? videoPartsFor(rec, maxMinutes) : []), [rec, maxMinutes]);
  const standbyParts = React.useMemo(() => (standby ? videoPartsFor(standby, maxMinutes) : []), [standby, maxMinutes]);
  const clips = React.useMemo(() => (standby?.motion ? motionClipsFor(standby.motion) : []), [standby]);
  /* Everything the drawer lists, in the order it lists them — the recording's
     files, then the standby's and each motion clip. */
  const items = React.useMemo(() => [...parts, ...standbyParts, ...clips], [parts, standbyParts, clips]);
  /* One list for the whole day, in time order, filtered by kind and paged. */
  const rows = React.useMemo(() => (rec ? drawerRows(rec, parts, standbyParts, clips) : []), [rec, parts, standbyParts, clips]);
  const kinds = React.useMemo(
    () => (["continuous", "operation", "standby", "motion"] as RecordingTypeId[])
      .map((k) => ({ kind: k, count: rows.filter((r) => r.kind === k).length }))
      .filter((k) => k.count > 0),
    [rows],
  );
  /* Filter and page reset with the recording, the same way the selection does. */
  const [view, setView] = React.useState<{ id: string | null; filter: ClipFilter; page: number }>({ id: null, filter: "all", page: 0 });
  const filter = view.id === rec?.id ? view.filter : "all";
  const shownRows = filter === "all" ? rows : rows.filter((r) => r.kind === filter);
  const pageCount = Math.max(1, Math.ceil(shownRows.length / DRAWER_PAGE_SIZE));
  const page = Math.min(view.id === rec?.id ? view.page : 0, pageCount - 1);
  const pageRows = shownRows.slice(page * DRAWER_PAGE_SIZE, (page + 1) * DRAWER_PAGE_SIZE);
  const setFilter = (f: ClipFilter) => setView({ id: rec?.id ?? null, filter: f, page: 0 });
  const setPage = (p: number) => setView({ id: rec?.id ?? null, filter, page: p });

  /* Selection is only worth having once there is more than one recording.
     Rather than resetting through an effect, it is keyed to the recording: a
     different one reads as everything selected. */
  const [picked, setPicked] = React.useState<{ id: string | null; ids: Set<string> }>({ id: null, ids: new Set() });
  const allIds = React.useMemo(() => new Set(items.map((i) => i.id)), [items]);
  const selected = picked.id === rec?.id ? picked.ids : allIds;
  const setSelected = (ids: Set<string>) => setPicked({ id: rec?.id ?? null, ids });
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  if (!rec) return null;
  const multi = items.length > 1;
  const chosen = items.filter((i) => selected.has(i.id));
  const { date } = recDate(rec);

  return (
    <DetailDrawer open={open} onOpenChange={(v) => !v && onClose()} size="lg">
      <DetailDrawerHeader data-slot="recording-drawer-header">
        <div className="flex flex-wrap items-center gap-1.5">
          <TypeChip type={rec.type} />
          <span className="rounded border border-border bg-muted px-1.5 py-px font-mono text-2xs text-muted-foreground">{rec.id}</span>
        </div>
        <DetailDrawerTitle>
          <TruncatedText text={`${rec.cameraName} · ${date}`} />
        </DetailDrawerTitle>
        <DetailDrawerDescription>
          <Video />
          {rec.cameraId}
          <span className="text-muted-foreground">·</span>
          <MapPin />
          {rec.areaName} · {rec.siteName}
          <span className="text-muted-foreground">·</span>
          <Clock />
          <span className="font-mono">{rec.durationDisplay}</span>
          <span className="text-muted-foreground">·</span>
          <span className="font-mono">{rec.fileSizeDisplay}</span>
        </DetailDrawerDescription>
      </DetailDrawerHeader>

      <DetailDrawerBody data-slot="recording-drawer-body">
        <DetailDrawerSection data-slot="recording-drawer-info" title="Recording Info">
          <InfoGrid rec={rec} />
        </DetailDrawerSection>

        {/* Every video of the day in one list — operation (or continuous), standby
            and the motion clips caught during standby — in time order. */}
        <DetailDrawerSection
          data-slot="recording-drawer-hours"
          title="Recordings"
          action={
            /* Nothing to choose between when a day is one recording. The box selects what the filter shows. */
            multi && (
              <label className="flex cursor-pointer items-center gap-2 text-2xs text-muted-foreground">
                <Checkbox
                  checked={shownRows.length > 0 && shownRows.every((r) => selected.has(r.item.id))}
                  onCheckedChange={() => {
                    const next = new Set(selected);
                    const all = shownRows.every((r) => next.has(r.item.id));
                    shownRows.forEach((r) => (all ? next.delete(r.item.id) : next.add(r.item.id)));
                    setSelected(next);
                  }}
                  aria-label={filter === "all" ? "Select every recording for export" : `Select every ${typeById(filter).label.toLowerCase()} recording for export`}
                />
                {selected.size} of {items.length} selected for export
              </label>
            )
          }
        >
          {kinds.length > 1 && (
            <SegmentedControl
              type="single"
              variant="outline"
              value={filter}
              onValueChange={(v) => v && setFilter(v as ClipFilter)}
              aria-label="Show recordings"
              className="flex flex-wrap gap-1.5"
            >
              <SegmentedControlItem value="all">All · {rows.length}</SegmentedControlItem>
              {kinds.map((k) => (
                <SegmentedControlItem key={k.kind} value={k.kind}>
                  {k.kind === "motion" ? "Motion" : typeById(k.kind).label} · {k.count}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          )}

          <div data-slot="recording-drawer-parts" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {pageRows.map((r) => (
              <PlayRow key={r.item.id} rec={r.item} onPlay={() => onPlay(r.item)}
                selected={multi ? selected.has(r.item.id) : undefined}
                onSelect={multi ? () => toggle(r.item.id) : undefined}
                title={r.label
                  ? <><TypeChip type={r.kind} /><span className="text-xs text-foreground">{r.label}</span></>
                  : <PartTitle type={r.kind} rec={r.item} />} />
            ))}
          </div>

          {shownRows.length > DRAWER_PAGE_SIZE && (
            <div data-slot="recording-drawer-paging" className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-2xs text-muted-foreground">
                Showing {page * DRAWER_PAGE_SIZE + 1}–{page * DRAWER_PAGE_SIZE + pageRows.length} of {shownRows.length}
              </p>
              <DrawerPager page={page} pageCount={pageCount} onPage={setPage} />
            </div>
          )}
        </DetailDrawerSection>
      </DetailDrawerBody>

      <DetailDrawerFooter data-slot="recording-drawer-footer">
        {/* Actions on the recording (one menu, on the left); Delete on the right.
            Export and Enhance are never blocked by a bookmark — neither changes the original. */}
        <DetailDrawerFooterStart>
          <RecordingActionsMenu
            count={chosen.length}
            multi={multi}
            recId={rec.id}
            bookmarked={bookmarked}
            onExport={() => onExport(chosen)}
            onEnhance={() => onEnhance(chosen)}
            onToggleBookmark={onToggleBookmark}
          />
        </DetailDrawerFooterStart>
        {bookmarked && (
          <p className="inline-flex min-w-0 items-center gap-1.5 text-xs text-warning">
            <Lock className="size-3 shrink-0" />
            Bookmarked — remove the bookmark before it can be deleted.
          </p>
        )}
        <Button
          variant="outline"
          disabled={bookmarked}
          aria-label={bookmarked ? `${rec.id} is bookmarked and cannot be deleted` : "Delete recording"}
          className="shrink-0 gap-1.5 border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10"
          onClick={onDelete}
        >
          <Trash2 className="size-3.5" />
          Delete Recording
        </Button>
      </DetailDrawerFooter>
    </DetailDrawer>
  );
}

/* ── Export ──────────────────────────────────────────────────────────────── */

/** One file a zip holds. The drawer decides which recordings are in it. */
function exportFiles(items: DayRecording[]): { name: string; kind: RecordingTypeId; size: string; mb: number }[] {
  return items.map((r) => ({ name: `${r.id}.mp4`, kind: r.type, size: r.fileSizeDisplay, mb: r.fileSizeMb }));
}

/**
 * What an export archives. From the drawer it is one camera-day (`rec` names
 * the zip, `items` is what was ticked); from the selection bar it is several
 * whole camera-days (`recs`).
 */
export type ExportTarget = { items: DayRecording[] } & ({ rec: DayRecording } | { recs: DayRecording[] });

/** The zip's name, without the extension. */
function exportName(target: ExportTarget): string {
  return "rec" in target ? target.rec.id : `Accel-recordings-${target.recs.length}`;
}

export function ExportRecordingModal({ open, target, onClose, onConfirm }: {
  open: boolean;
  target: ExportTarget | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!target) return null;
  const { items } = target;
  const rec = "rec" in target ? target.rec : null;
  const files = exportFiles(items);
  const totalMb = files.reduce((t, f) => t + f.mb, 0);
  const partial = !!rec?.standby && files.length < 2 + (rec.standby.clipCount ?? 0);
  const name = exportName(target);
  const description = rec
    ? `${rec.id} · ${rec.cameraName} · ${recDate(rec).date}`
    : `${"recs" in target ? target.recs.length : 0} recordings, each with its standby and motion clips`;

  // Group the zip's files by recording type, in the order they first appear —
  // one row per type says more than a long list of near-identical file names.
  const groups: { kind: RecordingTypeId; first: string; count: number; mb: number }[] = [];
  for (const f of files) {
    const g = groups.find((x) => x.kind === f.kind);
    if (g) {
      g.count += 1;
      g.mb += f.mb;
    } else {
      groups.push({ kind: f.kind, first: f.name, count: 1, mb: f.mb });
    }
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader title={rec ? "Export Recording" : "Export Recordings"} description={description} />
        <ModalBody className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {rec ? (
              <>
                Export{" "}
                <strong className="text-foreground">
                  {rec.id} · {rec.cameraName}
                </strong>{" "}
                as one zip
                {!rec.standby
                  ? "."
                  : partial
                    ? ", with only the clips picked in the drawer."
                    : ", with its standby and motion clips."}
              </>
            ) : (
              <>
                Export <strong className="text-foreground">{"recs" in target ? target.recs.length : 0} recordings</strong> as
                one zip, each with its standby and motion clips.
              </>
            )}
          </p>
          <ul data-slot="export-recording-modal-list" className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border">
            {groups.map((g) => {
              const t = typeById(g.kind);
              return (
                <li key={g.kind} className="flex items-center gap-2.5 px-3 py-2.5">
                  <span className={cn("size-1.5 shrink-0 rounded-full", TONE_CLASSES[t.tone].dot)} />
                  <span className="w-28 shrink-0 text-sm text-foreground">{t.label}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                    {g.count === 1 ? g.first : `${g.count} files`}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{fmtSize(g.mb)}</span>
                </li>
              );
            })}
            <li className="flex items-center gap-2.5 bg-muted/30 px-3 py-2.5">
              <span className="size-1.5 shrink-0" />
              <span className="min-w-0 max-w-56 shrink-0 truncate font-mono text-sm font-semibold text-foreground">
                {name}.zip
              </span>
              <span className="min-w-0 flex-1 text-xs text-muted-foreground">
                {files.length} file{files.length === 1 ? "" : "s"}
              </span>
              <span className="shrink-0 font-mono text-xs font-semibold text-foreground">{fmtSize(totalMb)}</span>
            </li>
          </ul>
        </ModalBody>
        <ModalFooter>
          <Button size="sm" onClick={onConfirm}>
            Download zip · {fmtSize(totalMb)}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Delete confirmation ─────────────────────────────────────────────────── */

export function DeleteRecordingsModal({ open, recs, onClose, onConfirm }: {
  open: boolean;
  recs: DayRecording[];
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (recs.length === 0) return null;
  const isBulk = recs.length > 1;

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader title={isBulk ? `Delete Recordings (${recs.length})` : "Delete Recording"} />
        <ModalBody>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Are you sure you want to delete{" "}
            <strong className="text-foreground">{isBulk ? `${recs.length} recordings` : recs[0].cameraName}</strong>? This can&apos;t be
            undone.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button size="sm" variant="destructive" onClick={onConfirm}>
            Delete {recs.length} Recording{recs.length === 1 ? "" : "s"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */

type SortKey = "newest" | "oldest" | "longest" | "largest";
const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "Newest First" },
  { key: "oldest", label: "Oldest First" },
  { key: "longest", label: "Longest First" },
  { key: "largest", label: "Largest Size" },
];

/* Date filter mirrors the Phase 1 Recordings page — same pills, same keys, same
   Custom Date popover. The data only reaches three days back, so This Week and
   This Month resolve to the whole set here. */
type DatePreset = "all" | "today" | "yesterday" | "week" | "month" | "custom";
const DATE_PRESETS: { key: DatePreset; label: string }[] = [
  { key: "all",       label: "All time" },
  { key: "today",     label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week",      label: "This Week" },
  { key: "month",     label: "This Month" },
];

/* Same reference clock as the Phase 1 page, so "Today" means the same date. */
const NOW_REF = new Date("2026-05-25T10:15:00");

/** A recording's calendar date, derived from how many days back it sits. */
function dayTimestamp(dayIndex: number): number {
  const d = new Date(NOW_REF);
  d.setDate(d.getDate() - dayIndex);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
}

/** Only continuous and operation are listed, so a row matches its own type. */
function matchesType(rec: DayRecording, types: string[]): boolean {
  return types.includes(rec.type);
}

/**
 * A hand-off can name a recording by its id, or — from screens still on the
 * older per-file recordings (the Cameras drawer) — by an id from MOCK_RECORDINGS.
 * That one resolves to the camera-day it falls in.
 */
function resolveRecordingId(id: string, list: DayRecording[]): string | null {
  if (list.some((r) => r.id === id)) return id;
  const legacy = MOCK_RECORDINGS.find((r) => r.id === id);
  if (!legacy) return null;
  const sameCamera = list.filter((r) => r.cameraId === legacy.cameraId);
  return (sameCamera.find((r) => r.dateLabel === legacy.dateLabel) ?? sameCamera[0])?.id ?? null;
}

export default function RecordingsPage({
  forcedState = "normal",
  enhancePath = "/recordings/enhance",
}: {
  forcedState?: "normal" | "empty";
  /** Where Enhance in the selection bar goes — the Video Enhancement page's route. */
  enhancePath?: string;
} = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  // Seeded from ?q= so the ⌘K palette can hand off a filtered view.
  const [seedParams] = useSearchParams();
  const [source, setSource] = React.useState<DayRecording[]>(() => (forcedState === "empty" ? [] : ALL_RECORDINGS));
  const [search, setSearch] = React.useState(() => seedParams.get("q") ?? "");
  const [filters, setFilters] = React.useState<RecordingFilters>(EMPTY_FILTERS);
  const [datePreset, setDatePreset] = React.useState<DatePreset>("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [sort, setSort] = React.useState<SortKey>("newest");
  const [sortOpen, setSortOpen] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  /* Seeded so the bookmarked state is visible without bookmarking one first. */
  const [bookmarkedIds, setBookmarkedIds] = React.useState<Set<string>>(() => {
    const seed = ALL_RECORDINGS.find((r) => r.cameraId === "Cam-04" && r.dayIndex === 0 && r.type === "standby");
    return new Set(seed ? [seed.id] : []);
  });
  /* Other screens open a recording by passing its id in router state. */
  const [drawerId, setDrawerId] = React.useState<string | null>(() => {
    const incoming = (location.state as { openRecordingId?: string } | null)?.openRecordingId;
    return incoming ? resolveRecordingId(incoming, source) : null;
  });
  React.useEffect(() => {
    if ((location.state as { openRecordingId?: string } | null)?.openRecordingId) {
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location.state, location.pathname, location.search, navigate]);
  const [playing, setPlaying] = React.useState<DayRecording | null>(null);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<DayRecording[]>([]);
  const [exportTarget, setExportTarget] = React.useState<ExportTarget | null>(null);
  const startDownload = useDownloadsStore((s) => s.start);
  // Exports take the video files the NVR stores, cut at NVR Defaults' max. length.
  const maxVideoMinutes = useNvrDefaultsStore((s) => s.maxVideoMinutes);
  const [page, setPage] = React.useState(1);
  const pageSize = 12;

  const filtered = React.useMemo(() => {
    const list = source.filter((r) => {
      if (datePreset !== "all") {
        if (datePreset === "today"     && r.dayIndex !== 0) return false;
        if (datePreset === "yesterday" && r.dayIndex !== 1) return false;
        if (datePreset === "week"      && r.dayIndex > 6)  return false;
        if (datePreset === "month"     && r.dayIndex > 29) return false;
        if (datePreset === "custom") {
          const ts = dayTimestamp(r.dayIndex);
          if (dateFrom && ts < new Date(dateFrom + "T00:00:00").getTime()) return false;
          if (dateTo   && ts > new Date(dateTo   + "T23:59:59").getTime()) return false;
        }
      }
      // Selecting both options constrains nothing, same as selecting neither.
      if (filters.bookmark.length === 1) {
        const wantBookmarked = filters.bookmark[0] === "bookmarked";
        if (bookmarkedIds.has(r.id) !== wantBookmarked) return false;
      }
      if (filters.site.length > 0 && !filters.site.includes(r.siteId)) return false;
      if (filters.area.length > 0 && !filters.area.includes(r.areaId)) return false;
      if (filters.camera.length > 0 && !filters.camera.includes(r.cameraId)) return false;
      if (filters.type.length > 0 && !matchesType(r, filters.type)) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = [r.id, r.cameraId, r.cameraName, r.areaName, r.siteName, r.dateLabel, typeById(r.type).label].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Newest first, then by camera, with each camera's main recording before its standby.
    const byTime = (a: DayRecording, b: DayRecording) =>
      a.dayIndex - b.dayIndex || a.cameraId.localeCompare(b.cameraId) || a.id.localeCompare(b.id);
    return [...list].sort((a, b) => {
      if (sort === "oldest") return -byTime(a, b);
      if (sort === "longest") return b.durationMinutes - a.durationMinutes;
      if (sort === "largest") return b.fileSizeMb - a.fileSizeMb;
      return byTime(a, b);
    });
  }, [source, datePreset, dateFrom, dateTo, filters, search, sort, bookmarkedIds]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const drawerRec = drawerId ? source.find((r) => r.id === drawerId) ?? null : null;
  const hasFilters = !!(search || Object.values(filters).some((a) => a.length > 0) || datePreset !== "all");

  const totalMb = filtered.reduce((s, r) => s + r.fileSizeMb, 0);
  const todayCount = source.filter((r) => r.dayIndex === 0).length;

  function toggleBookmark(id: string) {
    setBookmarkedIds((curr) => {
      const next = new Set(curr);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function requestDelete(requested: string[]) {
    if (requested.length === 0) return;
    /* Bookmarked recordings are held back rather than silently deleted — the
       operator bookmarked them precisely so this could not happen. */
    const protectedIds = requested.filter((id) => bookmarkedIds.has(id));
    const ids = requested.filter((id) => !bookmarkedIds.has(id));
    if (ids.length === 0) {
      toast.error(
        protectedIds.length === 1
          ? "That recording is bookmarked — remove the bookmark before deleting."
          : `All ${protectedIds.length} selected recordings are bookmarked — remove their bookmarks before deleting.`
      );
      return;
    }
    if (protectedIds.length > 0) {
      toast.message(`${protectedIds.length} bookmarked recording${protectedIds.length === 1 ? "" : "s"} kept`, {
        description: "Bookmarked recordings cannot be deleted.",
      });
    }
    setDeleteTarget(source.filter((r) => ids.includes(r.id)));
    setDeleteOpen(true);
  }

  function confirmDelete() {
    const ids = new Set(deleteTarget.map((r) => r.id));
    if (ids.size === 0) return;
    setSource((curr) => curr.filter((r) => !ids.has(r.id)));
    setSelectedIds((curr) => new Set([...curr].filter((id) => !ids.has(id))));
    if (drawerId && ids.has(drawerId)) setDrawerId(null);
    setDeleteOpen(false);
    toast.success(`${ids.size} recording${ids.size === 1 ? "" : "s"} deleted`);
  }

  function toggleSelected(id: string) {
    setSelectedIds((curr) => {
      const next = new Set(curr);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div data-slot="recordings-page" className={cn("flex flex-col gap-4", selectedIds.size > 0 && "pb-24")}>
      <PageHeader>
        <PageHeader.Content>
          <PageHeader.Title>Recordings</PageHeader.Title>
        </PageHeader.Content>
      </PageHeader>

      <KpiGrid cols={3}>
        <KpiCard label="Total Recordings" value={String(filtered.length)} sub="Matching the current filters" tone="primary" icon={Film} />
        <KpiCard
          label="Today"
          value={String(todayCount)}
          sub="Recorded today"
          tone="success"
          icon={Video}
          active={datePreset === "today"}
          onClick={() => { setDatePreset((c) => (c === "today" ? "all" : "today")); setDateFrom(""); setDateTo(""); setPage(1); }}
        />
        <StorageCard siteIds={filters.site} shownMb={totalMb} />
      </KpiGrid>

      <DateRangeBar
        presets={DATE_PRESETS}
        active={datePreset}
        onSelect={(k) => { setDatePreset(k as DatePreset); if (k !== "custom") { setDateFrom(""); setDateTo(""); } setPage(1); }}
        customFrom={dateFrom}
        customTo={dateTo}
        onCustomChange={(f, t) => { setDateFrom(f); setDateTo(t); }}
        onCustomApply={(f, t) => { setDateFrom(f); setDateTo(t); setPage(1); }}
        onCustomReset={() => { setDatePreset("all"); setDateFrom(""); setDateTo(""); setPage(1); }}
      />

      <FilterPanel
        filters={filters}
        onChange={(f) => { setFilters(f); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        additionalActiveCount={datePreset !== "all" ? 1 : 0}
      />

      <div data-slot="recordings-page-toolbar" className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base text-muted-foreground">
          <strong className="text-foreground">{filtered.length}</strong> recording{filtered.length === 1 ? "" : "s"} match current filters
          {hasFilters && (
            <Button variant="link"
              onClick={() => { setSearch(""); setFilters(EMPTY_FILTERS); setDatePreset("all"); setDateFrom(""); setDateTo(""); setPage(1); }}
              className="ml-2 h-auto border-0 p-0 text-base font-normal text-muted-foreground underline hover:text-primary-ink"
            >
              Clear all
            </Button>
          )}
        </p>
        <div className="flex items-center gap-2">
          <Popover open={sortOpen} onOpenChange={setSortOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="gap-1.5">
                {SORT_OPTIONS.find((o) => o.key === sort)?.label}
                <ChevronDown className="size-3.5" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-48 p-1">
              {SORT_OPTIONS.map((o) => (
                <ItemButton variant="plain" key={o.key} onClick={() => { setSort(o.key); setSortOpen(false); }}
                  className={cn("justify-between gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted",
                    sort === o.key ? "text-primary-ink" : "text-foreground")}>
                  {o.label}
                  {sort === o.key && <Check className="size-3.5" />}
                </ItemButton>
              ))}
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div data-slot="recordings-page-empty" className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-20 text-muted-foreground">
          <Film className="size-10 opacity-20" />
          {source.length === 0 ? (
            <>
              <p className="text-sm font-medium text-foreground">No recordings found</p>
              <p className="text-sm">Recordings appear here once cameras with attached NVRs capture footage.</p>
            </>
          ) : (
            <p className="text-sm">No recordings match the current filters.</p>
          )}
        </div>
      ) : (
        <RecordingTable
          items={pageItems}
          selectedIds={selectedIds}
          bookmarkedIds={bookmarkedIds}
          onToggle={toggleSelected}
          onToggleAll={(select) =>
            setSelectedIds((curr) => {
              const next = new Set(curr);
              pageItems.forEach((r) => (select ? next.add(r.id) : next.delete(r.id)));
              return next;
            })
          }
          onToggleBookmark={toggleBookmark}
          onOpen={setDrawerId}
          onDelete={(id) => requestDelete([id])}
        />
      )}

      {filtered.length > 0 && (
        <div data-slot="recordings-page-pagination" className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-sm text-muted-foreground">
            {`${(safePage - 1) * pageSize + 1} – ${Math.min(safePage * pageSize, filtered.length)} of ${filtered.length}`}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage === 1} aria-label="Previous page"
              className="size-7 rounded border border-border bg-transparent text-muted-foreground hover:border-primary/30 hover:bg-transparent hover:text-foreground disabled:opacity-40 dark:border-border dark:bg-transparent dark:hover:bg-transparent">
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="px-2 text-sm text-foreground">
              {safePage} <span className="text-muted-foreground">of {pageCount}</span>
            </span>
            <Button variant="outline" size="icon-sm" onClick={() => setPage(Math.min(pageCount, safePage + 1))} disabled={safePage === pageCount} aria-label="Next page"
              className="size-7 rounded border border-border bg-transparent text-muted-foreground hover:border-primary/30 hover:bg-transparent hover:text-foreground disabled:opacity-40 dark:border-border dark:bg-transparent dark:hover:bg-transparent">
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      <RecordingDrawer
        rec={drawerRec}
        open={drawerId !== null}
        bookmarked={!!drawerRec && bookmarkedIds.has(drawerRec.id)}
        onClose={() => setDrawerId(null)}
        onDelete={() => drawerRec && requestDelete([drawerRec.id])}
        onExport={(items) => drawerRec && setExportTarget({ rec: drawerRec, items })}
        onEnhance={(items) =>
          drawerRec && navigate(enhancePath, { state: { recordingId: drawerRec.id, fileIds: items.map((i) => i.id) } })
        }
        onToggleBookmark={() => drawerRec && toggleBookmark(drawerRec.id)}
        onPlay={(r) => setPlaying(r)}
      />

      <ExportRecordingModal
        open={exportTarget !== null}
        target={exportTarget}
        onClose={() => setExportTarget(null)}
        onConfirm={() => {
          const target = exportTarget;
          setExportTarget(null);
          if (!target) return;
          const files = exportFiles(target.items);
          const totalMb = files.reduce((t, f) => t + f.mb, 0);
          const fileName = `${exportName(target)}.zip`;
          // Progress shows in the top bar's download indicator.
          startDownload({ fileName, files: files.map((f) => ({ name: f.name, size: f.size })), totalMb });
          toast.success(`Preparing ${fileName}`, {
            description: "Download it from the download icon at the top once it is ready.",
            duration: 3000,
          });
        }}
      />

      <RecordingPlayerModal recording={playing} open={playing !== null} onClose={() => setPlaying(null)} />

      {selectedIds.size > 0 && (
        <FloatingBar className="flex flex-wrap items-center gap-3 rounded-xl border border-primary bg-card px-4 py-3 shadow-[0_16px_48px_hsl(var(--primary)/0.25)]">
          <div data-slot="recordings-page-bulk-selection" className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary-fill text-primary-foreground">
              <Check className="size-3.5" strokeWidth={3} />
            </div>
            <span className="text-base font-semibold text-foreground">
              {selectedIds.size} recording{selectedIds.size > 1 ? "s" : ""} selected
            </span>
          </div>
          <div data-slot="recordings-page-bulk-actions" className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button variant="ghost" className="gap-1.5 text-sm text-muted-foreground" onClick={() => setSelectedIds(new Set())}>
              <X className="size-3.5" />
              Clear selection
            </Button>
            <div className="mx-1 h-4 w-px bg-border" />
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                const recs = source.filter((r) => selectedIds.has(r.id));
                // One camera-day exports exactly as it does from its drawer.
                setExportTarget(recs.length === 1
                  ? { rec: recs[0], items: cameraDayFiles(recs[0], maxVideoMinutes) }
                  : { recs, items: recs.flatMap((r) => cameraDayFiles(r, maxVideoMinutes)) });
              }}
            >
              <Package className="size-3.5" />
              Export
            </Button>
            <EnhanceButton
              recording={selectedIds.size === 1 ? source.find((r) => selectedIds.has(r.id)) ?? null : null}
              onEnhance={(r) => navigate(enhancePath, { state: { recordingId: r.id } })}
            />
            <Button variant="outline" className="gap-1.5 border-severity-critical/40 text-severity-critical hover:bg-severity-critical/10"
              onClick={() => requestDelete([...selectedIds])}>
              <Trash2 className="size-3.5" />
              Delete {selectedIds.size}
            </Button>
          </div>
        </FloatingBar>
      )}

      <DeleteRecordingsModal
        open={deleteOpen}
        recs={deleteTarget}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/** Enhancement works on one clip at a time, so the button waits for a single selection. */
function EnhanceButton({ recording, onEnhance }: {
  recording: DayRecording | null;
  onEnhance: (rec: DayRecording) => void;
}) {
  const button = (
    <Button variant="outline" className="gap-1.5" disabled={!recording} onClick={() => recording && onEnhance(recording)}>
      <Sparkles className="size-3.5" />
      Enhance
    </Button>
  );
  if (recording) return button;
  return (
    <Tooltip>
      {/* A disabled button fires no pointer events, so the tooltip hangs off a wrapper. */}
      <TooltipTrigger asChild>
        <span tabIndex={0}>{button}</span>
      </TooltipTrigger>
      <TooltipContent>Select one recording to enhance</TooltipContent>
    </Tooltip>
  );
}

/** The Phase 1.3 prototype's version of this page, with Enhance wired to its Video Enhancement page. */
export function RecordingsByDay() {
  return <RecordingsPage enhancePath="/enhancement" />;
}
