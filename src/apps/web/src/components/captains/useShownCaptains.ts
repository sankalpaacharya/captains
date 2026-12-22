import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";

/** The captain rows to list. A collapsed section still lists the open captain, like the shelves. */
export function useShownCaptains(
  captains: ReadonlyArray<EnvironmentThreadShell>,
  openThreadKey: string | null,
) {
  const [expanded, setExpanded] = useLocalStorage(
    "t3code:sidebar:captains-expanded",
    true,
    Schema.Boolean,
  );
  const shownCaptains: ReadonlyArray<EnvironmentThreadShell> = expanded
    ? captains
    : captains.filter(
        (thread) =>
          scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)) === openThreadKey,
      );
  return {
    captainsExpanded: expanded,
    toggleCaptains: () => setExpanded((value) => !value),
    shownCaptains,
  };
}
