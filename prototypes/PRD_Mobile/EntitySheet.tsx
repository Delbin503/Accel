import type { ReactNode } from "react";
import { Clock, Cpu, MapPin } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { DescriptionItem, DescriptionList } from "@accel/ui/components/shared/DescriptionList";
import type { AnyEntity, AssetEntity, EntityLinkedCase, EntityTimelineEntry, VehicleEntity } from "@/types/entities";
import { CaseStatusBadge } from "@/pages/incident-cases/shared";
import type { CaseStatus } from "@/types/incidents";
import { AppSheet, SeverityBadge } from "./parts";

/* The desktop Entity drawer (src/pages/incident-cases/EntityDrawer.tsx) as a phone sheet:
   kind + identification badges, ID and subtitle, the three KPIs, the details grid,
   possible identity matches (people), the detected timeline and linked cases. */

const KIND: Record<AnyEntity["kind"], { label: string; tone: "info" | "primary" | "success" }> = {
  person: { label: "Person", tone: "info" },
  asset: { label: "Asset", tone: "primary" },
  vehicle: { label: "Vehicle", tone: "success" },
};

function subtitleOf(e: AnyEntity): string {
  if (e.kind === "person") return e.name;
  if (e.kind === "asset") return `${e.type} · ${e.category}`;
  return [e.vehicleType, e.color, e.plate].filter(Boolean).join(" · ");
}

function lastSeenOf(timeline: EntityTimelineEntry[]): string {
  const t = timeline[0];
  if (!t) return "—";
  return `${t.dateDisplay.replace(/^(Today|Yesterday)\s·\s/, "")}, ${t.time.slice(0, 5)}`;
}

export function EntitySheet({ entity, onClose }: { entity: AnyEntity | null; onClose: () => void }) {
  return (
    <AppSheet open={!!entity} onOpenChange={(o) => !o && onClose()} title={entity?.id ?? "Entity"} description={entity ? subtitleOf(entity) : undefined}>
      {entity && <EntityBody entity={entity} />}
    </AppSheet>
  );
}

function EntityBody({ entity: e }: { entity: AnyEntity }) {
  const total = e.kind === "person" ? e.totalDetections : e.totalIncidents;
  const reId = e.kind === "person" ? e.reIdConfidence : (e.reIdConfidence ?? null);
  const prior = Math.max(e.kind === "person" ? e.priorEventCount : (e.priorEventCount ?? 0), total - 1, 0);
  return (
    <div data-slot="mobile-entity-sheet" className="flex flex-col gap-5">
      <div data-slot="mobile-entity-sheet-badges" className="flex flex-wrap items-center gap-1.5">
        <StatusBadge tone={KIND[e.kind].tone} dot={false}>{KIND[e.kind].label}</StatusBadge>
        <StatusBadge tone={e.identified ? "success" : "neutral"} dot={false}>{e.identified ? "Identified" : "Unidentified"}</StatusBadge>
      </div>

      {/* The drawer's three KPI cards, as one 3-up stat card. */}
      <div data-slot="mobile-entity-sheet-kpis" className="grid grid-cols-3 overflow-hidden rounded-2xl border border-border bg-card">
        <Kpi label="Detections" value={String(total)} sub={total === 1 ? "1 event" : "Recorded events"} tone={total > 0 ? "text-severity-critical" : "text-foreground"} />
        <Kpi
          label="Re-ID conf."
          value={reId != null ? (reId / 100).toFixed(3) : "—"}
          sub={reId == null ? "Not available" : reId >= 85 ? "High" : reId >= 70 ? "Medium" : "Low"}
          tone={reId == null ? "text-foreground" : reId >= 85 ? "text-success" : "text-severity-medium"}
          divider
        />
        <Kpi label="Prior incidents" value={String(prior)} sub={prior === 0 ? "Clean history" : `${prior} prior case${prior === 1 ? "" : "s"}`} tone={prior > 0 ? "text-severity-medium" : "text-foreground"} divider />
      </div>

      <DescriptionList className="grid-cols-2 gap-x-4 rounded-2xl border border-border bg-card p-4">
        <DescriptionItem label={e.kind === "person" ? "Person ID" : "Asset ID"} mono>{e.id}</DescriptionItem>
        {e.kind === "person" ? (
          <DescriptionItem label="Last Seen">{`${e.lastSeen} (${e.lastSeenAgo})`}</DescriptionItem>
        ) : (
          <>
            <DescriptionItem label="Asset Title">{e.kind === "vehicle" ? titleOfVehicle(e) : e.type || "Unidentified Object"}</DescriptionItem>
            <DescriptionItem label="Asset Type">{e.kind === "vehicle" ? "Vehicle" : assetTypeOf(e)}</DescriptionItem>
            <DescriptionItem label="Last Seen">{lastSeenOf(e.timeline)}</DescriptionItem>
          </>
        )}
        <DescriptionItem label="Sites Observed" className="col-span-2">
          <span className="flex flex-wrap gap-1">
            {e.sitesObserved.map((s) => (
              <span key={s} className="rounded bg-muted px-1.5 py-px text-xs text-muted-foreground">{s}</span>
            ))}
          </span>
        </DescriptionItem>
        <DescriptionItem label="Identification">{e.identified ? "Identified" : "Unidentified"}</DescriptionItem>
      </DescriptionList>

      {e.kind === "person" && e.possibleMatches && e.possibleMatches.length > 0 && (
        <Section title="Possible Identity Matches" count={e.possibleMatches.length}>
          {e.possibleMatches.map((m) => (
            <div key={m.candidateId} data-slot="mobile-entity-sheet-match" className="flex flex-col gap-1.5 rounded-xl border border-info/40 bg-card p-3.5">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="text-md font-semibold text-foreground">Potentially <span className="font-mono text-success">{m.candidateId}</span></span>
                <StatusBadge tone={m.similarity >= 80 ? "success" : m.similarity >= 65 ? "warning" : "neutral"} dot={false}>{m.similarity}% match</StatusBadge>
              </span>
              <span className="text-sm text-muted-foreground">{m.candidateLabel} · {m.reasonLabel}</span>
              <span className="text-xs text-muted-foreground">Last seen {m.candidateLastSeen} · {m.candidateDetections} detections</span>
            </div>
          ))}
        </Section>
      )}

      <Section title="Detected Timeline" count={e.timeline.length}>
        {e.timeline.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-8 text-center text-md text-muted-foreground">No detections recorded.</p>
        ) : (
          e.timeline.map((t) => (
            <div key={t.id} data-slot="mobile-entity-sheet-timeline-row" className={cn("flex flex-col gap-1.5 rounded-xl border border-l-[3px] border-border bg-card p-3", EDGE[t.severity])}>
              <span className="flex flex-wrap items-center gap-1.5">
                <SeverityBadge severity={t.severity} />
                <span className="text-md font-semibold text-foreground">{t.eventType}</span>
              </span>
              <span className="flex flex-col gap-0.5 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{t.location}</span>
                <span className="inline-flex items-center gap-1.5"><Cpu className="size-3.5" />{t.camera} · {t.siteDisplay}</span>
                <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{t.dateDisplay}, {t.time}</span>
              </span>
              <span className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                {(t.confidence / 100).toFixed(3)} conf
                {t.caseId && <span className="rounded bg-muted px-1.5 py-px">{t.caseId}</span>}
              </span>
              {t.note && <span className="text-sm text-muted-foreground italic">“{t.note}”</span>}
            </div>
          ))
        )}
      </Section>

      {e.linkedCases.length > 0 && (
        <Section title="Linked Cases" count={e.linkedCases.length}>
          {e.linkedCases.map((c) => <LinkedCase key={c.id} c={c} />)}
        </Section>
      )}
    </div>
  );
}

const EDGE = { critical: "border-l-severity-critical", medium: "border-l-severity-medium", low: "border-l-severity-low" } as const;

/* Same derivations as the desktop drawer. */
function titleOfVehicle(v: VehicleEntity): string {
  const head = [v.color, v.vehicleType].filter(Boolean).join(" ");
  if (v.plate) return head ? `${head} · ${v.plate}` : v.plate;
  return head || "Unidentified Vehicle";
}

function assetTypeOf(a: AssetEntity): string {
  if (a.id.startsWith("AST-WPN")) return "Weapon";
  if (a.id.startsWith("AST-EQP")) return "Equipment";
  if (a.id.startsWith("AST-VEH")) return "Vehicle";
  return a.category || "Asset";
}

function Kpi({ label, value, sub, tone, divider }: { label: string; value: string; sub: string; tone: string; divider?: boolean }) {
  return (
    <div data-slot="mobile-entity-sheet-kpi" className={cn("flex min-w-0 flex-col gap-1 px-3 py-3", divider && "border-l border-border")}>
      <span data-slot="mobile-entity-sheet-kpi-label" className="truncate text-xs font-medium text-muted-foreground">{label}</span>
      <span data-slot="mobile-entity-sheet-kpi-value" className={cn("text-xl leading-none font-semibold tabular-nums", tone)}>{value}</span>
      <span data-slot="mobile-entity-sheet-kpi-sub" className="truncate text-xs text-muted-foreground">{sub}</span>
    </div>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section data-slot="mobile-entity-sheet-section" className="flex flex-col gap-2.5">
      <div data-slot="mobile-entity-sheet-section-head" className="flex items-center gap-2">
        <h3 data-slot="mobile-entity-sheet-heading" className="flex-1 text-md font-semibold text-foreground">{title}</h3>
        {count !== undefined && <span data-slot="mobile-entity-sheet-count" className="rounded-full bg-muted px-2 py-px text-xs font-semibold text-muted-foreground">{count}</span>}
      </div>
      {children}
    </section>
  );
}

function LinkedCase({ c }: { c: EntityLinkedCase }) {
  return (
    <div data-slot="mobile-entity-sheet-case" className={cn("flex flex-col gap-1.5 rounded-xl border border-l-[3px] border-border bg-card p-3.5", EDGE[c.severity])}>
      <span className="flex flex-wrap items-center gap-1.5">
        <SeverityBadge severity={c.severity} />
        <CaseStatusBadge status={c.status as CaseStatus} />
      </span>
      <span className="text-md leading-snug font-semibold text-foreground">{c.title}</span>
      <span className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="font-mono">{c.id}</span>
        <span>Assigned: {c.assignee}</span>
        <span className="ml-auto rounded-full bg-muted px-2 py-px font-semibold text-foreground">{c.eventCount} event{c.eventCount !== 1 ? "s" : ""}</span>
      </span>
    </div>
  );
}

