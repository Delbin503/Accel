import * as React from "react";
import type { LinkedRecordSource } from "@/pages/incident-cases/linkedRecords";
import { SITUATIONS } from "./data";
import { CaseSituationCard } from "./CaseSituationCard";

/** PROTOTYPE-ONLY. Tells the Incident Case drawer how to show a linked DIP situation (`SIT-…`). */
export const dipCaseLinks: LinkedRecordSource = {
  title: "Raised from DIP",
  slot: "case-drawer-dip-situation",
  match: (id) => SITUATIONS.some((s) => s.id === id),
  render: (id) => React.createElement(CaseSituationCard, { id }),
};
