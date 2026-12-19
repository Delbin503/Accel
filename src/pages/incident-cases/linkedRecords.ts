import * as React from "react";

/**
 * A kind of record a case can link to besides detection events — e.g. a DIP
 * situation (`SIT-…`). The case drawer shows each matching id in a section of
 * its own (rendered by `render`) instead of the "details pending sync" note.
 *
 * Nothing provides this in the app yet; the prototypes register DIP through
 * `LinkedRecordSourcesContext.Provider`. With no provider the drawer is unchanged.
 */
export interface LinkedRecordSource {
  /** Section title in the case drawer, e.g. "Raised from DIP". */
  title: string;
  /** data-slot for the section. */
  slot: string;
  /** Does this source own the linked id? */
  match: (id: string) => boolean;
  /** One card per matched id. */
  render: (id: string) => React.ReactNode;
}

export const LinkedRecordSourcesContext = React.createContext<LinkedRecordSource[]>([]);
