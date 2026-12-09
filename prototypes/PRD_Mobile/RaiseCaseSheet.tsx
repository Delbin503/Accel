import * as React from "react";
import { toast } from "sonner";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { Label } from "@accel/ui/components/ui/label";
import { Textarea } from "@accel/ui/components/ui/textarea";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import type { Severity } from "@/types/detection";
import { ALERTS, ASSIGNEES, ME, SEV_OPTION_STYLES, SITES, SLA_BY_SEVERITY } from "./data";
import { useMobileStore } from "./store";
import { AppSheet, BIG, PickDropdown } from "./parts";

/* Same severity chips as the Detection Feed's "Escalate to Incident Case" dialog. */
/**
 * Raise an incident case — the Detection Feed's "Escalate to Incident Case"
 * dialog (src/pages/detection-feed/EscalateModal.tsx) for a phone: same fields
 * in the same order (Case Title, Severity, Assign To, SLA line, Initial
 * Notes) and the same Create Case action. From an alert it is prefilled and
 * linked; from the "+" on Cases (something seen on site that no camera
 * caught) it also asks for the site, which the web dialog takes from the event.
 */
export function RaiseCaseSheet({
  open,
  alertId,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  alertId: string | null;
  onOpenChange: (open: boolean) => void;
  onCreated: (caseId: string) => void;
}) {
  const alert = alertId ? ALERTS.find((a) => a.id === alertId) : undefined;
  const raiseCase = useMobileStore((s) => s.raiseCase);
  /* The parent remounts this (new key) each time it opens, so every open starts a fresh form. */
  const [title, setTitle] = React.useState(alert ? `${alert.useCase} — ${alert.siteDisplay} ${alert.cameras[0]}` : "");
  const [severity, setSeverity] = React.useState<Severity>(alert ? alert.severity : "medium");
  const [assigneeId, setAssigneeId] = React.useState(ASSIGNEES[0].id);
  const [site, setSite] = React.useState(alert ? alert.site : SITES[0].value);
  const [notes, setNotes] = React.useState("");
  const [titleErr, setTitleErr] = React.useState<string | null>(null);

  const sla = SLA_BY_SEVERITY[severity];
  const assignee = ASSIGNEES.find((p) => p.id === assigneeId) ?? ASSIGNEES[0];

  const submit = () => {
    if (!title.trim()) {
      setTitleErr("Provide a case title.");
      return;
    }
    const siteDisplay = SITES.find((s) => s.value === site)?.label ?? site;
    const id = raiseCase({ title: title.trim(), severity, assignee: assignee.name, notes: notes.trim(), photos: [], alertId: alert?.id, site, siteDisplay });
    onOpenChange(false);
    toast.success(`${id} created`, { description: assignee.name === ME.name ? "Assigned to you." : `Assigned to ${assignee.name} — they've been notified.` });
    onCreated(id);
  };

  return (
    <AppSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Escalate to Incident Case"
      footer={
        <Button onClick={submit} className={cn(BIG, "w-full")}>
          Create Case
        </Button>
      }
    >
      <form
        data-slot="mobile-raise-case-form"
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p data-slot="mobile-raise-case-form-intro" className="text-sm leading-relaxed text-muted-foreground">
          {alert ? (
            <>Create an incident case from <strong className="text-foreground">{alert.id}</strong>.</>
          ) : (
            <>Create an incident case for something you saw on site.</>
          )}
        </p>

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <Label htmlFor="case-title" className="text-md">Case Title</Label>
          <Input
            id="case-title"
            value={title}
            onChange={(e) => { setTitle(e.target.value); if (titleErr) setTitleErr(null); }}
            placeholder="Describe the incident..."
            aria-invalid={!!titleErr}
            aria-describedby={titleErr ? "case-title-error" : undefined}
            className="h-12 rounded-xl text-md"
          />
          {titleErr && <p id="case-title-error" data-slot="mobile-raise-case-form-error" className="text-sm text-destructive">{titleErr}</p>}
        </div>

        {!alert && (
          <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
            <Label htmlFor="case-site" className="text-md">Site</Label>
            <PickDropdown id="case-site" ariaLabel="Site" value={site} onChange={setSite} options={SITES.map((s) => ({ value: s.value, label: s.label }))} />
          </div>
        )}

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <span data-slot="mobile-raise-case-form-label" id="case-severity" className="text-md font-medium text-foreground">Severity</span>
          <SegmentedControl
            type="single"
            value={severity}
            onValueChange={(v) => v && setSeverity(v as Severity)}
            aria-labelledby="case-severity"
            className="flex w-full gap-2 rounded-none bg-transparent p-0"
          >
            {(["low", "medium", "critical"] as Severity[]).map((sev) => (
              <SegmentedControlItem
                key={sev}
                value={sev}
                className={cn(
                  "h-12 flex-1 rounded-xl border px-0 text-xs font-bold uppercase tracking-wider transition-colors data-[state=on]:shadow-none",
                  severity === sev ? SEV_OPTION_STYLES[sev] : "border-input text-muted-foreground"
                )}
              >
                {sev}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <Label htmlFor="case-assignee" className="text-md">Assign To</Label>
          <PickDropdown
            id="case-assignee"
            ariaLabel="Assign to"
            searchable
            searchPlaceholder="Search people"
            value={assigneeId}
            onChange={setAssigneeId}
            options={ASSIGNEES.map((p) => ({ value: p.id, label: p.name === ME.name ? `${p.name} (me)` : p.name, hint: p.id, avatar: p.name[0] }))}
          />
        </div>

        {/* The SLA box is one line under the severity it follows, as on the web. */}
        <p data-slot="mobile-raise-case-form-sla" className="text-sm text-muted-foreground">
          SLA: acknowledge in <strong className="text-foreground">{sla.acknowledge}</strong> · act within{" "}
          <strong className="text-foreground">{sla.action}</strong> · resolve within{" "}
          <strong className="text-foreground">{sla.resolution}</strong>
        </p>

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <Label htmlFor="case-notes" className="text-md">Initial Notes</Label>
          <Textarea id="case-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add context for the investigator..." rows={3} className="rounded-xl text-md" />
        </div>
      </form>
    </AppSheet>
  );
}
