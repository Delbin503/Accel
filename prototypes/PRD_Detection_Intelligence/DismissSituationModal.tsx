import * as React from "react";
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@accel/ui/components/shared/Modal";
import { ModalField } from "@accel/ui/components/shared/ModalForm";
import { ChoiceDropdown } from "@accel/ui/components/shared/ChoiceDropdown";
import { Button } from "@accel/ui/components/ui/button";
import { Textarea } from "@accel/ui/components/ui/textarea";
import type { Situation } from "./data";

/* Why the operator thinks DIP got it wrong. Each reason feeds a different part
   of the scoring: behaviour weights, context (zone / hours), or the detector. */
const REASONS = [
  { value: "expected", label: "Expected activity", description: "Normal for this place and time — lower the context weight" },
  { value: "authorised", label: "Authorised person", description: "They're allowed here — add to the access list" },
  { value: "wrong-context", label: "Wrong zone or hours", description: "The zone type or operating hours are set up wrong" },
  { value: "detection-error", label: "Detection error", description: "A detection was wrong (not a person, no weapon…)" },
  { value: "drill", label: "Drill or test", description: "Staged, training or maintenance" },
  { value: "other", label: "Other", description: "Say why in the notes" },
];

export function DismissSituationModal({
  situation,
  open,
  onClose,
  onConfirm,
}: {
  situation: Situation | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (feedback: { reason: string; notes: string }) => void;
}) {
  const [reason, setReason] = React.useState("expected");
  const [notes, setNotes] = React.useState("");

  // Reset each time it opens (adjusted during render, like the Phase 1 modal).
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setReason("expected");
      setNotes("");
    }
  }

  return (
    <Modal open={open} onOpenChange={(v) => !v && onClose()}>
      <ModalContent size="sm">
        <ModalHeader title="Dismiss situation" />
        <ModalBody className="space-y-4">
          <p data-slot="dip-dismiss-intro" className="text-sm leading-relaxed text-muted-foreground">
            Dismiss <strong className="text-foreground">{situation?.id}</strong>? Your reason tunes how DIP scores{" "}
            <strong className="text-foreground">{situation?.areaDisplay}</strong>, so similar situations score more
            accurately next time.
          </p>
          <ModalField label="Why isn't this a threat?">
            <ChoiceDropdown value={reason} onChange={setReason} ariaLabel="Why isn't this a threat?" options={REASONS} />
          </ModalField>
          <ModalField label="Notes (optional)">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              aria-label="Notes"
              placeholder="e.g. Night cleaner, works 02:00–05:00 on weekdays"
              className="min-h-[60px] w-full resize-y"
            />
          </ModalField>
        </ModalBody>
        <ModalFooter>
          <Button size="sm" variant="destructive" onClick={() => onConfirm({ reason: REASONS.find((r) => r.value === reason)?.label ?? reason, notes: notes.trim() })}>
            Dismiss situation
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
