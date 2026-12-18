import type { ModelFileStatus, ModelStep } from "@/types/modelManagement";

/* Model health — whether a model's files work, so it can be used.

   Each step's model files are checked after upload (fileStatus). A model is
   "error" when any step in its sequence failed that check; an error model is
   disabled in Model Deployment and Run Analysis until the step is fixed. The
   prototype has no backend, so the check is simulated by verifyModelFile. */

export type ModelHealth = "checking" | "ready" | "error";

interface HasSequence {
  steps: ModelStep[];
  sequenceIds: string[];
}

/** How long the simulated file check runs after an upload. */
export const MODEL_CHECK_MS = 2500;

const MODEL_EXTS = ["onnx", "pt", "pth", "engine", "trt", "tflite"];

export function stepFileStatus(step: Pick<ModelStep, "fileStatus">): ModelFileStatus {
  return step.fileStatus ?? "ready";
}

/** Steps in the model's sequence whose files failed the check. */
export function failedSteps(m: HasSequence): ModelStep[] {
  return m.sequenceIds
    .map((id) => m.steps.find((s) => s.id === id))
    .filter((s): s is ModelStep => !!s && stepFileStatus(s) === "failed");
}

export function modelHealth(m: HasSequence): ModelHealth {
  const seq = m.sequenceIds.map((id) => m.steps.find((s) => s.id === id)).filter((s): s is ModelStep => !!s);
  if (seq.some((s) => stepFileStatus(s) === "failed")) return "error";
  if (seq.some((s) => stepFileStatus(s) === "checking")) return "checking";
  return "ready";
}

/** A model can be deployed or run only when none of its steps failed. */
export function isModelUsable(m: HasSequence): boolean {
  return modelHealth(m) !== "error";
}

/** One line for the disabled state in Model Deployment and Run Analysis. */
export function modelErrorSummary(m: HasSequence): string {
  const n = failedSteps(m).length;
  return `${n} step${n === 1 ? "" : "s"} failed the model check. Fix ${n === 1 ? "it" : "them"} in Model Management.`;
}

/**
 * Simulated model check. A file fails when its format isn't a model format, or
 * when its name says it's broken ("corrupt", "broken", "invalid") — so the
 * Failed state can be tried by uploading a file named like that.
 */
export function verifyModelFile(step: Pick<ModelStep, "modelFile" | "manifestFile">): {
  fileStatus: Exclude<ModelFileStatus, "checking">;
  fileError?: string;
} {
  const ext = step.modelFile.split(".").pop()?.toLowerCase() ?? "";
  if (!MODEL_EXTS.includes(ext)) {
    return {
      fileStatus: "failed",
      fileError: `“${step.modelFile}” isn't a supported model format. Upload an .onnx or .pt model file.`,
    };
  }
  if (step.manifestFile && !step.manifestFile.toLowerCase().endsWith(".json")) {
    return {
      fileStatus: "failed",
      fileError: `The manifest “${step.manifestFile}” isn't a .json file, so the model's inputs and classes can't be read.`,
    };
  }
  if (/corrupt|broken|invalid/i.test(step.modelFile)) {
    return {
      fileStatus: "failed",
      fileError: `“${step.modelFile}” couldn't be loaded — its weights look corrupted or incomplete. Re-export the model and upload it again.`,
    };
  }
  return { fileStatus: "ready" };
}
