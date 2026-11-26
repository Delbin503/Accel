import { Calendar, Clock, Download, Eye, FolderPlus, Link2, MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@accel/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@accel/ui/components/ui/dropdown-menu";
import { DataTable, type DataTableColumn } from "@accel/ui/components/shared/DataTable";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { TruncatedText } from "@accel/ui/components/shared/TruncatedText";
import { cn } from "@accel/ui/lib/utils";
import type { DetectionEvent, EventStatus } from "@/types/detection";
import { SeverityBadge } from "./shared";

/* The Detection Feed as a list — the same header, dividers, ID column, pills
   and "⋯" action menu as the Recordings and User Management tables. A row
   opens the event drawer; the menu holds the case actions. Phase 1 and 1.3
   both render it. */

const HEAD = "whitespace-nowrap px-4 py-2.5 font-mono text-2xs font-normal uppercase tracking-[0.15em] text-muted-foreground";

const STATUS: Record<EventStatus, { label: string; tone: "warning" | "success" | "neutral" }> = {
  pending: { label: "Pending", tone: "warning" },
  escalated: { label: "Escalated", tone: "success" },
  dismissed: { label: "Dismissed", tone: "neutral" },
};

export interface EventsTableProps {
  events: DetectionEvent[];
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onToggleAll: (checked: boolean) => void;
  onOpen: (id: string) => void;
  onEscalate: (id: string) => void;
  onLink: (id: string) => void;
  onDismiss: (id: string) => void;
  onExportClip: (event: DetectionEvent) => void;
  onViewCase: (event: DetectionEvent) => void;
  isLoading?: boolean;
}

export function EventsTable({
  events,
  selectedIds,
  onToggle,
  onToggleAll,
  onOpen,
  onEscalate,
  onLink,
  onDismiss,
  onExportClip,
  onViewCase,
  isLoading,
}: EventsTableProps) {
  const columns: DataTableColumn<DetectionEvent>[] = [
    {
      key: "id",
      header: "Event ID",
      headClassName: HEAD,
      cell: (e) => (
        <span className="whitespace-nowrap font-mono text-xs font-semibold text-muted-foreground transition-colors group-hover:text-primary-ink">
          {e.id}
        </span>
      ),
    },
    /* Wide enough to read, truncating rather than pushing the table past the page. */
    {
      key: "detection",
      header: "Detection",
      className: "w-[30%] max-w-0",
      headClassName: HEAD,
      cell: (e) => (
        <div className="min-w-0">
          <TruncatedText text={e.typeLabel} className="line-clamp-2 font-semibold leading-snug text-foreground transition-colors group-hover:text-primary-ink" />
          <TruncatedText
            text={[e.assetId ?? e.personId ?? e.vehicleId, e.model].filter(Boolean).join(" · ")}
            className="text-xs text-muted-foreground"
          />
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      className: "w-[20%] max-w-0",
      headClassName: HEAD,
      cell: (e) => (
        <div className="min-w-0">
          <TruncatedText text={e.camera} className="text-foreground" />
          <TruncatedText text={`${e.areaDisplay} · ${e.siteDisplay}`} className="line-clamp-2 text-xs text-muted-foreground" />
        </div>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      headClassName: HEAD,
      cell: (e) => <SeverityBadge severity={e.severity} />,
    },
    /* Date over time, each with its icon, as the other modules' tables show them. */
    {
      key: "detected",
      header: "Detected At",
      className: "whitespace-nowrap",
      headClassName: HEAD,
      cell: (e) => (
        <>
          <p className="flex items-center gap-1.5 text-sm text-foreground">
            <Calendar className="size-3 shrink-0 text-muted-foreground" />
            {e.dateDisplay}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3 shrink-0" />
            {e.time.slice(0, 5)}
          </p>
        </>
      ),
    },
    {
      key: "status",
      header: "Status",
      headClassName: HEAD,
      cell: (e) => <StatusBadge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</StatusBadge>,
    },
    {
      key: "action",
      header: "Action",
      headClassName: HEAD,
      stopRowClick: true,
      cell: (e) => (
        /* Non-modal so an item can open a case modal without leaving the page's pointer events locked. */
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${e.id} · ${e.typeLabel}`}
              className="size-7 rounded border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground dark:hover:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent data-slot="events-table-actions-menu" align="end" className="w-48">
            <DropdownMenuItem className="gap-2" onSelect={() => onOpen(e.id)}>
              <Eye className="size-4" />
              View details
            </DropdownMenuItem>
            {e.status === "escalated" ? (
              <DropdownMenuItem className="gap-2" onSelect={() => onViewCase(e)}>
                <FolderPlus className="size-4" />
                View case
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuItem className="gap-2" onSelect={() => onEscalate(e.id)}>
                  <FolderPlus className="size-4" />
                  Escalate New Case
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2" onSelect={() => onLink(e.id)}>
                  <Link2 className="size-4" />
                  Link Existing Case
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem className="gap-2" onSelect={() => onExportClip(e)}>
              <Download className="size-4" />
              Export Clip
            </DropdownMenuItem>
            {e.status !== "escalated" && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="gap-2 text-severity-critical focus:bg-severity-critical/10 focus:text-severity-critical"
                  onSelect={() => onDismiss(e.id)}
                >
                  <Trash2 className="size-4 text-severity-critical" />
                  Dismiss
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <div data-slot="events-table" className="overflow-hidden rounded-xl border border-border bg-card">
      <DataTable
        variant="list"
        columns={columns}
        data={events}
        getRowId={(e) => e.id}
        onRowClick={(e) => onOpen(e.id)}
        getRowClassName={(e) => cn("transition-colors", selectedIds.has(e.id) && "bg-primary/5 data-[state=selected]:bg-primary/5")}
        isLoading={isLoading}
        skeletonRows={8}
        selection={{
          selectedIds,
          onToggle: (id) => onToggle(id),
          onToggleAll,
          selectAllLabel: "Select every event in the list",
          getRowLabel: (e) => `Select ${e.id} · ${e.typeLabel}`,
        }}
      />
    </div>
  );
}
