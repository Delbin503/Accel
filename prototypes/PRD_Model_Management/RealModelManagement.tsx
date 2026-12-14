import * as React from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@accel/ui/components/layout/PageHeader";
import { Button } from "@accel/ui/components/ui/button";
import { ReidModelManagement } from "../PRD_Phase_1_3/reid/ReidModelManagement";
import { ModelSkeleton, ErrorState, NoResultsState, type ForcedState } from "./shared";

function StateHeader({ loading = false }: { loading?: boolean }) {
  return (
    <PageHeader>
      <PageHeader.Content>
        <PageHeader.Title>Model Management</PageHeader.Title>
      </PageHeader.Content>
      {!loading && (
        <PageHeader.Actions>
          <Button size="sm" className="gap-1.5" disabled>
            <Plus className="size-4" />
            Add New Model
          </Button>
        </PageHeader.Actions>
      )}
    </PageHeader>
  );
}

export default function RealModelManagement({
  forced,
  onResolveForced,
}: {
  forced: ForcedState;
  onResolveForced: () => void;
}) {
  // Phase 1 and Phase 1.3 are merged: this is the Phase 1.3 page (model
  // categories incl. RE-ID, detector/perception files on RE-ID steps), shared
  // with the Re-ID module. Empty routes through the same page with no models so
  // the full scaffold stays visible.
  if (forced === "normal" || forced === "empty")
    return <ReidModelManagement key={forced} forcedState={forced === "empty" ? "empty" : "normal"} />;

  return (
    <div data-slot="model-management-page" className="flex flex-col gap-4">
      <StateHeader loading={forced === "loading"} />
      {forced === "loading" && <ModelSkeleton />}
      {forced === "noresults" && (
        <NoResultsState onClear={() => toast.message("Switch to “Populated” to use the live filters.")} />
      )}
      {forced === "error" && <ErrorState onRetry={onResolveForced} />}
    </div>
  );
}
