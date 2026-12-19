import type { RuleSeverity } from "@/types/rules";

/**
 * Result of the check run on a step's model files after upload:
 * "checking" while it runs, "ready" when the files load, "failed" when they don't
 * (wrong format, corrupted weights, a manifest that doesn't match).
 */
export type ModelFileStatus = "checking" | "ready" | "failed";

export interface ModelStep {
  id: string;
  order: number;
  label: string;            // Model Title
  actionLabel: string;
  modelFile: string;        // CV model file (e.g. helmet.onnx)
  manifestFile: string;     // .json manifest
  /** Re-ID: the detector model (.onnx) — always exactly one. */
  detectorFile?: string;
  /** Re-ID: perception models (.onnx) — one or more. */
  perceptionFiles?: string[];
  /** Frames per inference batch for this step. */
  batchSize: number;
  /** Model-file check result. Unset means the files were checked and are ready. */
  fileStatus?: ModelFileStatus;
  /** Why the check failed — shown when the step is opened. Set only when fileStatus is "failed". */
  fileError?: string;
}

/**
 * A rule auto-extracted from a step's uploaded model file on parse. Surfaces in
 * the Detection Rules panel tagged with its source model. Carries the same
 * editable fields as a Rule-Library rule so the cards look and behave alike.
 * Two shapes are possible: several discrete rules, or one rule with many
 * conditions.
 */
export interface ExtractedRule {
  id: string;
  name: string;
  /**
   * The model file this rule was parsed out of (e.g. "chin_strap_verify.onnx").
   * Surfaces on the rule card in place of a generic "Model" tag so operators can
   * tell which of a sequence's models produced the rule.
   */
  sourceModel?: string;
  /** Unset until the user opens the rule on the builder page and picks a severity. */
  severity?: RuleSeverity;
  /** Object classes the rule watches. Each carries its own parameter values. */
  objectClasses: string[];
  description: string;
  tags: string[];
  conditions: string[];
}

export interface ModelData {
  id: string;
  name: string;
  description: string;
  tags: string[];
  iconKey: string;
  steps: ModelStep[];
  sequenceIds: string[];
  attachedRuleIds: string[];
  /** Rules auto-extracted from the uploaded model file (source: "model"). */
  extractedRules: ExtractedRule[];
  /** Uploaded CV model file name (e.g. helmet.onnx). */
  modelFile?: string;
  /** Uploaded manifest file name (.json). */
  manifestFile?: string;
  /**
   * Confidence threshold (%) the model was trained/tuned at. Seeds the Conf
   * score in the deployment wizard, where it can be tuned per deployment.
   */
  defaultConfidence: number;
  createdAt: string;
  createdAtDisplay: string;
}
