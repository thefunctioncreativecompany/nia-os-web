"use client";

import { useEffect, useSyncExternalStore } from "react";

// What the signed-in person can use, worked out on the server with the user menu, streamed in,
// and kept here for the navbar: Explore for the search hint's ideas (NAVBAR_BUILD.md N4), the PR
// directory for the PR tab. Both read false until the answer arrives.
function accessFlag() {
  let access = false;
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
  /** Rendered by the signed-in layout beside the user menu. */
  function Flag({ value }: { value: boolean }) {
    useEffect(() => {
      access = value;
      listeners.forEach((fn) => fn());
    }, [value]);
    return null;
  }
  const useAccess = () => useSyncExternalStore(subscribe, () => access, () => false);
  return { Flag, useAccess };
}

const explore = accessFlag();
export const ExploreAccessFlag = explore.Flag;
export const useExploreAccess = explore.useAccess;

const pr = accessFlag();
export const PrAccessFlag = pr.Flag;
export const usePrAccess = pr.useAccess;
