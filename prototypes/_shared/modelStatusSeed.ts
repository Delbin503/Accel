import { MOCK_CAMERAS } from "@/mocks/cameras";
import { MOCK_DEPLOYMENTS } from "@/mocks/deployments";
import { countModelStatus, useModelStatusStore } from "@/stores/useModelStatusStore";
import { useReidMapsStore } from "../PRD_Phase_1_3/reid/reidMaps";
import { REID_CATEGORY, useReidModelsStore } from "../PRD_Phase_1_3/reid/reidModels";

/* Starting model counts for the System Status menu's Models row, matching what
   Model Deployment opens with: the mock deployments plus the Re-ID model's
   cameras on the seeded maps (active when the camera is online — the same rule
   as seedReidDeployments, which isn't called here so no deployment ids are used up).
   Imported for its side effect by protoRoutes, so every prototype gets it. */
const reid = useReidModelsStore.getState().models.find((m) => m.category === REID_CATEGORY);
const reidRecords = reid
  ? useReidMapsStore.getState().maps.flatMap((map) =>
      map.cameraIds.flatMap((id) => {
        const cam = MOCK_CAMERAS.find((c) => c.id === id);
        return cam ? [{ modelId: reid.id, status: cam.status === "online" ? ("active" as const) : ("pending-camera" as const) }] : [];
      })
    )
  : [];
useModelStatusStore.getState().setCounts(countModelStatus([...reidRecords, ...MOCK_DEPLOYMENTS]));
