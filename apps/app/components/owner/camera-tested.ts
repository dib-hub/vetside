"use client";

import { useSyncExternalStore } from "react";

// The camera test is only true for this device, so it is remembered in this browser.
const CHANGED = "camera-tested";
const key = (visitId: string) => `camera-tested/${visitId}`;
const tested = new Set<string>();

export function markCameraTested(visitId: string) {
  tested.add(visitId);
  try {
    localStorage.setItem(key(visitId), "1");
  } catch {
    // Blocked storage only means the test is forgotten after a reload.
  }
  dispatchEvent(new Event(CHANGED));
}

function wasTested(visitId: string) {
  try {
    return tested.has(visitId) || localStorage.getItem(key(visitId)) !== null;
  } catch {
    return false;
  }
}

const subscribe = (changed: () => void) => {
  addEventListener(CHANGED, changed);
  return () => removeEventListener(CHANGED, changed);
};

export const useCameraTested = (visitId: string) => useSyncExternalStore(subscribe, () => wasTested(visitId), () => false);
