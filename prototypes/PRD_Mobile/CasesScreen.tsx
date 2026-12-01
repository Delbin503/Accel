import * as React from "react";
import { toast } from "sonner";
import { Bell, BriefcaseBusiness, Camera, Check, CircleAlert, MapPin, Plus, RotateCw, SendHorizontal, UserRound } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { ItemButton } from "@accel/ui/components/ui/item";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import { Skeleton } from "@accel/ui/components/ui/skeleton";
import { EmptyState } from "@accel/ui/components/shared/EmptyState";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import type { CaseStatus, IncidentCase } from "@/types/incidents";
import { ALERTS, ASSIGNEES, CASE_STATUS_LABEL, ME, MOCK_PHOTOS } from "./data";
import { useMobileStore } from "./store";
import { AppSheet, Group, Row, ScreenHeader, SeverityBadge } from "./parts";
import { useDevice } from "./DeviceFrame";
import type { ForcedState } from "./StateTester";

type Filter = "mine" | "open" | "closed";

const STATUS_TONE: Record<CaseStatus, "info" | "warning" | "violet" | "success"> = {
  open: "info",
  "in-review": "warning",
  "action-taken": "violet",
  closed: "success",
};

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  return <StatusBadge tone={STATUS_TONE[status]}>{CASE_STATUS_LABEL[status]}</StatusBadge>;
}

/* ─── List ─────────────────────────────────────────────────────────────── */

export function CasesScreen({
  forced,
  selectedId,
  onOpen,
  onNew,
  onRetry,
}: {
  forced: ForcedState;
  selectedId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  onRetry: () => void;
}) {
  const cases = useMobileStore((s) => s.cases);
  const [filter, setFilter] = React.useState<Filter>("mine");
  const all = forced === "empty" ? [] : cases;
  const mine = all.filter((c) => c.assignedTo.name === ME.name && c.status !== "closed");
  const shown = filter === "mine" ? mine : filter === "open" ? all.filter((c) => c.status !== "closed") : all.filter((c) => c.status === "closed");

  return (
    <div data-slot="mobile-cases-page" className="flex h-full flex-col">
      <ScreenHeader
        title="Cases"
        subtitle={`${mine.length} assigned to you`}
        actions={
          <Button onClick={onNew} aria-label="Raise a new case" className="h-9 rounded-full px-3 text-sm">
            <Plus className="size-4" /> New
          </Button>
        }
      />
      <div data-slot="mobile-cases-page-filters" className="shrink-0 px-4 pt-3 pb-2">
        <SegmentedControl type="single" variant="outline" size="lg" value={filter} onValueChange={(v) => v && setFilter(v as Filter)} aria-label="Show" className="flex gap-2">
          <SegmentedControlItem value="mine" className="h-9 px-3.5">Mine</SegmentedControlItem>
          <SegmentedControlItem value="open" className="h-9 px-3.5">All open</SegmentedControlItem>
          <SegmentedControlItem value="closed" className="h-9 px-3.5">Closed</SegmentedControlItem>
        </SegmentedControl>
      </div>

      <div data-slot="mobile-cases-page-list" className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-6">
        {forced === "loading" ? (
          <div data-slot="mobile-cases-page-loading" aria-busy="true" aria-label="Loading cases" className="flex flex-col gap-2.5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : forced === "error" ? (
          <EmptyState
            icon={CircleAlert}
            title="Couldn't load cases"
            description="Check your connection and try again."
            action={<Button variant="outline" onClick={onRetry} className="h-10 rounded-xl px-4"><RotateCw className="size-4" /> Try again</Button>}
            className="py-16"
          />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title={forced === "empty" ? "No cases yet" : filter === "mine" ? "Nothing assigned to you" : "No cases here"}
            description={forced === "empty" ? "Raise one from an alert, or report something you saw on site." : "Cases assigned to you show up here."}
            action={<Button onClick={onNew} className="h-10 rounded-xl px-4"><Plus className="size-4" /> Raise a case</Button>}
            className="py-16"
          />
        ) : (
          <ul data-slot="mobile-cases-page-items" className="flex flex-col gap-2.5">
            {shown.map((c) => (
              <li key={c.id} data-slot="mobile-cases-page-item">
                <CaseCard c={c} selected={selectedId === c.id} onOpen={() => onOpen(c.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CaseCard({ c, selected, onOpen }: { c: IncidentCase; selected: boolean; onOpen: () => void }) {
  return (
    <ItemButton variant="outline" selected={selected} onClick={onOpen} className="flex-col items-stretch gap-1.5 rounded-2xl p-3.5 active:scale-[0.99]">
      <span data-slot="mobile-case-card-top" className="flex items-center gap-1.5">
        <span data-slot="mobile-case-card-id" className="font-mono text-xs text-muted-foreground">{c.id}</span>
        <span data-slot="mobile-case-card-badges" className="ml-auto flex items-center gap-1.5">
          <SeverityBadge severity={c.severity} />
          <CaseStatusBadge status={c.status} />
        </span>
      </span>
      <span data-slot="mobile-case-card-title" className="line-clamp-2 text-md leading-snug font-semibold text-foreground">{c.title}</span>
      <span data-slot="mobile-case-card-meta" className="flex items-center gap-2 text-sm text-muted-foreground">
        <span data-slot="mobile-case-card-avatar" className="flex size-5 items-center justify-center rounded-full bg-primary/10 text-3xs font-bold text-primary-ink">{c.assignedTo.name[0]}</span>
        <span data-slot="mobile-case-card-assignee" className="truncate">{c.assignedTo.name === ME.name ? "You" : c.assignedTo.name}</span>
        <span data-slot="mobile-case-card-sep" aria-hidden>·</span>
        <span data-slot="mobile-case-card-site" className="truncate">{c.siteDisplay}</span>
        <span data-slot="mobile-case-card-updated" className="ml-auto shrink-0 text-xs">{c.updatedAtDisplay.split(", ")[1] ?? c.updatedAtDisplay}</span>
      </span>
    </ItemButton>
  );
}

/* ─── Detail ───────────────────────────────────────────────────────────── */

export function CaseDetail({ caseId, onBack, onOpenAlert }: { caseId: string; onBack?: () => void; onOpenAlert: (alertId: string) => void }) {
  const c = useMobileStore((s) => s.cases.find((x) => x.id === caseId));
  const extras = useMobileStore((s) => s.extras[caseId]);
  const alerts = useMobileStore((s) => s.alerts);
  const { setCaseStatus, reassignCase, addNote } = useMobileStore.getState();
  const { layout } = useDevice();
  const [note, setNote] = React.useState("");
  const [picker, setPicker] = React.useState(false);

  if (!c) return null;
  const linkedAlerts = ALERTS.filter((a) => alerts[a.id]?.caseId === c.id);
  const photos = extras?.photos ?? [];

  const send = () => {
    if (!note.trim()) return;
    addNote(c.id, note.trim());
    setNote("");
  };

  return (
    <div data-slot="mobile-case-detail-page" className="flex h-full flex-col bg-background">
      <ScreenHeader title={c.id} onBack={onBack} backLabel="Cases" large={false} />

      <div data-slot="mobile-case-detail-page-scroll" className={cn("flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto py-4", layout === "compact" ? "px-4" : "px-5")}>
        <div data-slot="mobile-case-detail-page-headline" className="flex flex-col gap-2">
          <div data-slot="mobile-case-detail-page-badges" className="flex items-center gap-1.5">
            <SeverityBadge severity={c.severity} />
            <CaseStatusBadge status={c.status} />
          </div>
          <h2 data-slot="mobile-case-detail-page-title" className="text-2xl leading-tight font-bold text-foreground">{c.title}</h2>
        </div>

        <section data-slot="mobile-case-detail-page-status" className="flex flex-col gap-1.5">
          <h3 data-slot="mobile-case-detail-page-heading" id="case-status-label" className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">Status</h3>
          <SegmentedControl
            type="single"
            value={c.status}
            onValueChange={(v) => {
              if (!v) return;
              setCaseStatus(c.id, v as CaseStatus);
              toast.success(`Status → ${CASE_STATUS_LABEL[v as CaseStatus]}`);
            }}
            aria-labelledby="case-status-label"
            className="grid w-full grid-cols-2 gap-1 rounded-xl bg-muted p-1"
          >
            {(Object.keys(CASE_STATUS_LABEL) as CaseStatus[]).map((s) => (
              <SegmentedControlItem key={s} value={s} className="h-10 rounded-lg text-md">{CASE_STATUS_LABEL[s]}</SegmentedControlItem>
            ))}
          </SegmentedControl>
        </section>

        <Group>
          <Row icon={UserRound} label="Assigned to" detail={c.assignedTo.name === ME.name ? `${c.assignedTo.name} (you)` : c.assignedTo.name} onClick={() => setPicker(true)} />
          <Row icon={MapPin} label="Site" detail={c.siteDisplay} />
          {linkedAlerts.map((a) => (
            <Row key={a.id} icon={Bell} label="Linked alert" detail={a.title} onClick={() => onOpenAlert(a.id)} />
          ))}
        </Group>

        {(photos.length > 0 || c.notes) && (
          <section data-slot="mobile-case-detail-page-evidence" className="flex flex-col gap-2">
            <h3 data-slot="mobile-case-detail-page-heading" className="text-lg font-semibold text-foreground">Notes & photos</h3>
            {c.notes && <p data-slot="mobile-case-detail-page-notes" className="text-md leading-relaxed text-foreground">{c.notes}</p>}
            {photos.length > 0 && (
              <div data-slot="mobile-case-detail-page-photos" className="grid grid-cols-3 gap-2">
                {photos.map((src, i) => (
                  <img key={`${src}-${i}`} data-slot="mobile-case-detail-page-photo" src={src} alt={`Case photo ${i + 1}`} className="aspect-square w-full rounded-xl bg-media object-cover" />
                ))}
              </div>
            )}
          </section>
        )}

        <section data-slot="mobile-case-detail-page-activity" className="flex flex-col gap-2">
          <h3 data-slot="mobile-case-detail-page-heading" className="text-lg font-semibold text-foreground">Activity</h3>
          <ol data-slot="mobile-case-detail-page-timeline" className="flex flex-col gap-4 border-l-2 border-border pl-4">
            {c.activity.map((act) => (
              <li key={act.id} data-slot="mobile-case-detail-page-event" className="relative flex flex-col">
                <span data-slot="mobile-case-detail-page-event-dot" className="absolute top-1.5 -left-[23px] size-3 rounded-full border-2 border-background bg-muted-foreground" />
                <span data-slot="mobile-case-detail-page-event-title" className="text-md text-foreground">{act.title}</span>
                {act.description && <span data-slot="mobile-case-detail-page-event-text" className="text-sm text-muted-foreground">{act.description}</span>}
                <span data-slot="mobile-case-detail-page-event-time" className="text-xs text-muted-foreground tabular-nums">{act.timestampDisplay}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Composer — notes and photos from the field */}
      <form
        data-slot="mobile-case-detail-page-composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex shrink-0 items-center gap-2 border-t border-border bg-background/90 px-3 pt-2.5 pb-[max(var(--safe-bottom),0.75rem)] backdrop-blur-xl"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label="Add a photo"
          onClick={() => {
            addNote(c.id, "", MOCK_PHOTOS[photos.length % MOCK_PHOTOS.length]);
            toast.success("Photo added to the case");
          }}
          className="size-11 rounded-full"
        >
          <Camera className="size-5" />
        </Button>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" aria-label="Add a note" className="h-11 flex-1 rounded-full px-4 text-md" />
        <Button type="submit" size="icon-lg" disabled={!note.trim()} aria-label="Post note" className="size-11 rounded-full">
          <SendHorizontal className="size-5" />
        </Button>
      </form>

      <AppSheet open={picker} onOpenChange={setPicker} title="Reassign case">
        <div data-slot="mobile-case-detail-page-assignees" className="flex flex-col gap-1">
          {ASSIGNEES.map((p) => (
            <ItemButton
              key={p.id}
              selected={c.assignedTo.name === p.name}
              onClick={() => {
                reassignCase(c.id, p.name);
                setPicker(false);
                if (c.assignedTo.name !== p.name) toast.success(`Reassigned to ${p.name}`);
              }}
              className="min-h-12 rounded-xl text-md"
            >
              <span data-slot="mobile-case-detail-page-avatar" className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary-ink">{p.name[0]}</span>
              <span data-slot="mobile-case-detail-page-assignee" className="flex-1">{p.name === ME.name ? `${p.name} (you)` : p.name}</span>
              {c.assignedTo.name === p.name && <Check className="size-5 text-primary-ink" />}
            </ItemButton>
          ))}
        </div>
      </AppSheet>
    </div>
  );
}
