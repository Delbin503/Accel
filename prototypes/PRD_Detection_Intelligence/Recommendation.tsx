import { ArrowRight, ChevronRight, CircleCheck } from "lucide-react";
import { ItemButton } from "@accel/ui/components/ui/item";
import { Checkbox } from "@accel/ui/components/ui/checkbox";
import { Banner } from "@accel/ui/components/shared/Banner";
import { StatusBadge } from "@accel/ui/components/shared/StatusBadge";
import { cn } from "@accel/ui/lib/utils";
import type { Severity } from "@/types/detection";
import { USE_CASE_LABEL, lifecycleOf, type Lifecycle, type Situation } from "./data";
import { severityOf } from "./helpers";
import { useDipStore, useDoneSteps } from "./store";

const STRIP: Record<Severity, { box: string; icon: string }> = {
  critical: { box: "border-l-severity-critical bg-severity-critical/10 hover:bg-severity-critical/15", icon: "text-severity-critical" },
  medium: { box: "border-l-severity-medium bg-severity-medium/10 hover:bg-severity-medium/15", icon: "text-severity-medium" },
  low: { box: "border-l-severity-low bg-severity-low/10 hover:bg-severity-low/15", icon: "text-severity-low" },
};

const ALL_DONE = { box: "border-l-success bg-success/10 hover:bg-success/15", icon: "text-success" };

/**
 * The next step on a situation card: the first one not yet ticked in the drawer,
 * with how many are done. When every step is ticked it says so. Clicking it opens
 * the drawer at the Recommendation section.
 * Without `onOpen` it is a plain (non-clickable) strip that wraps to two lines —
 * for cards that are themselves a button, like the mobile alert card.
 */
export function RecommendationStrip({ situation: s, onOpen }: { situation: Situation; onOpen?: () => void }) {
  const done = useDoneSteps(s.id);
  const total = s.recommendation.length;
  const next = s.recommendation.findIndex((_, i) => !done.includes(i));
  const allDone = total > 0 && next === -1;
  const doneCount = s.recommendation.filter((_, i) => done.includes(i)).length;
  /* Step 1 has a short card version; later steps show their own text. */
  const text = allDone
    ? `All ${total} steps done`
    : next === 0
      ? s.nextAction
      : s.recommendation[next].replace(/\.$/, "");
  const tone = allDone ? ALL_DONE : STRIP[severityOf(s)];
  const Icon = allDone ? CircleCheck : ArrowRight;
  const progress = !allDone && total > 1 && (
    <span className="shrink-0 text-xs text-muted-foreground">
      {doneCount > 0 ? `${doneCount} of ${total} done` : `+${total - 1} more`}
    </span>
  );
  if (!onOpen) {
    return (
      <span data-slot="dip-recommendation-strip" className={cn("flex w-full items-start gap-2 rounded-r-md border-l-2 px-3 py-2 text-left", tone.box)}>
        <Icon className={cn("mt-0.5 size-3.5 shrink-0", tone.icon)} aria-hidden />
        <span className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold text-foreground">{text}</span>
        {progress}
      </span>
    );
  }
  return (
    <ItemButton
      variant="plain"
      data-slot="dip-recommendation-strip"
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      aria-label={allDone ? `All ${total} recommended steps done. View steps` : `Next step: ${text}. ${doneCount} of ${total} done. View all steps`}
      className={cn("flex w-full items-center gap-2 rounded-r-md border-l-2 px-3 py-2 text-left transition-colors", tone.box)}
    >
      <Icon className={cn("size-3.5 shrink-0", tone.icon)} aria-hidden />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{text}</span>
      {progress}
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
    </ItemButton>
  );
}

const PRIORITY: Record<Lifecycle, { tone: "critical" | "warning" | "info" | "success"; title: string; text: string }> = {
  rising: { tone: "critical", title: "Respond now.", text: "This is getting worse." },
  active: { tone: "critical", title: "Respond now.", text: "This needs action." },
  cooling: { tone: "warning", title: "Follow up.", text: "It's calming down — confirm it's resolved." },
  watching: { tone: "info", title: "Keep watching.", text: "No alert yet — act if it gets worse." },
  cleared: { tone: "success", title: "No action needed.", text: "Normal for this place and time." },
};

/** Suggested next steps, numbered, most urgent first — a checklist the operator ticks off.
    Ticks live in the DIP store, so the card's next-step strip follows them. */
/* `showNote={false}` drops the footnote (the mobile alert screen has no room for it). */
export function RecommendationPanel({ situation: s, showNote = true }: { situation: Situation; showNote?: boolean }) {
  const p = PRIORITY[lifecycleOf(s)];
  const done = useDoneSteps(s.id);
  const toggleStep = useDipStore((st) => st.toggleStep);
  return (
    <div data-slot="dip-recommendation" className="space-y-3">
      <Banner tone={p.tone} title={p.title} size="sm">
        {p.text}
      </Banner>
      <ol className="divide-y divide-border rounded-lg border border-border bg-card">
        {s.recommendation.map((step, i) => {
          const id = `${s.id}-step-${i}`;
          const checked = done.includes(i);
          return (
            <li key={id} className="flex items-start gap-3 px-3 py-2.5">
              <span
                className={cn(
                  "mt-px flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-2xs font-bold",
                  i === s.recommendation.findIndex((_, j) => !done.includes(j))
                    ? "bg-primary-fill text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                )}
                aria-hidden
              >
                {i + 1}
              </span>
              <label
                htmlFor={id}
                className={cn("min-w-0 flex-1 cursor-pointer text-sm leading-relaxed", checked ? "text-muted-foreground line-through" : "text-foreground")}
              >
                {step}
                {s.prediction?.step === i && (
                  <StatusBadge tone="violet" dot={false} className="ml-1.5 align-middle">
                    From prediction
                  </StatusBadge>
                )}
              </label>
              <Checkbox id={id} checked={checked} onCheckedChange={() => toggleStep(s.id, i)} className="mt-0.5" />
            </li>
          );
        })}
      </ol>
      {showNote && <p className="text-xs text-muted-foreground">
        Suggested from the {USE_CASE_LABEL[s.useCase].toLowerCase()} SOP{s.prediction ? ", what DIP saw and where it expects them next" : " and what DIP saw"}. Tick steps as you go — you decide.
      </p>}
    </div>
  );
}
