import * as React from "react";
import { toast } from "sonner";
import { Bell, Camera, ImagePlus, X } from "lucide-react";
import { cn } from "@accel/ui/lib/utils";
import { Button } from "@accel/ui/components/ui/button";
import { Input } from "@accel/ui/components/ui/input";
import { Label } from "@accel/ui/components/ui/label";
import { Textarea } from "@accel/ui/components/ui/textarea";
import { SegmentedControl, SegmentedControlItem } from "@accel/ui/components/ui/segmented-control";
import type { Severity } from "@/types/detection";
import { ALERTS, ASSIGNEES, ME, MOCK_PHOTOS, SITES } from "./data";
import { useMobileStore } from "./store";
import { AppSheet, BIG } from "./parts";

/**
 * Raise an incident case — from an alert (prefilled, linked) or from scratch
 * (the "+" on Cases: something the operator saw on site that no camera caught).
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
  const [title, setTitle] = React.useState(alert ? alert.title : "");
  const [severity, setSeverity] = React.useState<Severity>(alert ? alert.severity : "medium");
  const [assignee, setAssignee] = React.useState(ME.name);
  const [site, setSite] = React.useState(alert ? alert.site : SITES[0].value);
  const [notes, setNotes] = React.useState("");
  const [photos, setPhotos] = React.useState<string[]>([]);
  const [touched, setTouched] = React.useState(false);

  const titleError = touched && !title.trim() ? "Give the case a short title." : undefined;

  const submit = () => {
    setTouched(true);
    if (!title.trim()) return;
    const siteDisplay = SITES.find((s) => s.value === site)?.label ?? site;
    const id = raiseCase({ title: title.trim(), severity, assignee, notes: notes.trim(), photos, alertId: alert?.id, site, siteDisplay });
    onOpenChange(false);
    toast.success(`${id} created`, { description: assignee === ME.name ? "Assigned to you." : `Assigned to ${assignee} — they've been notified.` });
    onCreated(id);
  };

  const addPhoto = () => setPhotos((p) => [...p, MOCK_PHOTOS[p.length % MOCK_PHOTOS.length]]);

  return (
    <AppSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Raise incident case"
      description={alert ? `From alert ${alert.id}` : "Report something you saw on site"}
      footer={
        <Button onClick={submit} className={cn(BIG, "w-full")}>
          Create case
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
        {alert && (
          <div data-slot="mobile-raise-case-form-linked" className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
            <Bell className="size-4 shrink-0" />
            <span data-slot="mobile-raise-case-form-linked-text" className="truncate">Linked alert · {alert.siteDisplay} · {alert.areaDisplay}</span>
          </div>
        )}

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <Label htmlFor="case-title" className="text-md">Title</Label>
          <Input
            id="case-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="e.g. Door 4 propped open"
            aria-invalid={!!titleError}
            aria-describedby={titleError ? "case-title-error" : undefined}
            className="h-12 rounded-xl text-md"
          />
          {titleError && <p id="case-title-error" data-slot="mobile-raise-case-form-error" className="text-sm text-destructive">{titleError}</p>}
        </div>

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <span data-slot="mobile-raise-case-form-label" id="case-severity" className="text-md font-medium text-foreground">Severity</span>
          <SegmentedControl type="single" value={severity} onValueChange={(v) => v && setSeverity(v as Severity)} aria-labelledby="case-severity" className="grid w-full grid-cols-3 rounded-xl bg-muted p-1">
            <SegmentedControlItem value="critical" className="h-10 rounded-lg text-md">Critical</SegmentedControlItem>
            <SegmentedControlItem value="medium" className="h-10 rounded-lg text-md">Medium</SegmentedControlItem>
            <SegmentedControlItem value="low" className="h-10 rounded-lg text-md">Low</SegmentedControlItem>
          </SegmentedControl>
        </div>

        {!alert && (
          <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
            <span data-slot="mobile-raise-case-form-label" id="case-site" className="text-md font-medium text-foreground">Site</span>
            <SegmentedControl type="single" variant="outline" value={site} onValueChange={(v) => v && setSite(v)} aria-labelledby="case-site" className="flex flex-wrap gap-2">
              {SITES.map((s) => (
                <SegmentedControlItem key={s.value} value={s.value} className="h-10 px-4 text-md">{s.label}</SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
        )}

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <span data-slot="mobile-raise-case-form-label" id="case-assignee" className="text-md font-medium text-foreground">Assign to</span>
          <SegmentedControl type="single" variant="outline" value={assignee} onValueChange={(v) => v && setAssignee(v)} aria-labelledby="case-assignee" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {ASSIGNEES.map((p) => (
              <SegmentedControlItem key={p.id} value={p.name} className="h-10 shrink-0 gap-2 pr-4 pl-1.5 text-md">
                <span data-slot="mobile-raise-case-form-avatar" className="flex size-7 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">{p.name[0]}</span>
                {p.name === ME.name ? "Me" : p.name}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <Label htmlFor="case-notes" className="text-md">Notes</Label>
          <Textarea id="case-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you see? Who's on site?" rows={3} className="rounded-xl text-md" />
        </div>

        <div data-slot="mobile-raise-case-form-field" className="flex flex-col gap-1.5">
          <span data-slot="mobile-raise-case-form-label" className="text-md font-medium text-foreground">Photos</span>
          <div data-slot="mobile-raise-case-form-photos" className="flex flex-wrap gap-2">
            {photos.map((src, i) => (
              <div key={`${src}-${i}`} data-slot="mobile-raise-case-form-photo" className="relative size-20 overflow-hidden rounded-xl bg-media">
                <img data-slot="mobile-raise-case-form-photo-image" src={src} alt={`Attached photo ${i + 1}`} className="size-full object-cover" />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-xs"
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute top-1 right-1 rounded-full bg-scrim/70 text-media-foreground hover:bg-scrim/90"
                >
                  <X />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" onClick={addPhoto} className="size-20 flex-col gap-1 rounded-xl border-dashed text-xs text-muted-foreground">
              <Camera className="size-5" /> Camera
            </Button>
            <Button type="button" variant="outline" onClick={addPhoto} className="size-20 flex-col gap-1 rounded-xl border-dashed text-xs text-muted-foreground">
              <ImagePlus className="size-5" /> Library
            </Button>
          </div>
        </div>
      </form>
    </AppSheet>
  );
}
