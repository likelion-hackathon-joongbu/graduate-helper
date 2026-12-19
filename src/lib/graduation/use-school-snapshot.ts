"use client";

import { useSyncExternalStore } from "react";
import type { SchoolSnapshot } from "../../types/graduation-table";
import { normalizeSchoolSnapshot, replaceSchoolSnapshot } from "./school-snapshot";

const storageKey = "gradhelper.graduation.school-table.v1";
const eventName = "gradhelper:school-table-changed";
let cachedRaw: string | null | undefined;
let cachedSnapshot: SchoolSnapshot | null = null;

function readSnapshot() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedSnapshot = raw ? normalizeSchoolSnapshot(JSON.parse(raw)) : null;
    }
  } catch { /* Keep the last readable normalized observation when storage becomes unavailable. */ }
  return cachedSnapshot;
}
function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) listener(); };
  window.addEventListener("storage", onStorage);
  window.addEventListener(eventName, listener);
  return () => { window.removeEventListener("storage", onStorage); window.removeEventListener(eventName, listener); };
}
function serverSnapshot() { return null; }

export function saveSchoolSnapshot(value: SchoolSnapshot) {
  const previous = readSnapshot();
  const next = replaceSchoolSnapshot(previous, { ...value, personalRequirements: value.personalRequirements ?? previous?.personalRequirements });
  const serialized = JSON.stringify(next);
  // Write first so quota/permission failures leave the currently displayed baseline intact.
  localStorage.setItem(storageKey, serialized);
  cachedRaw = serialized;
  cachedSnapshot = next;
  window.dispatchEvent(new Event(eventName));
}

export function useSchoolSnapshot() {
  return useSyncExternalStore(subscribe, readSnapshot, serverSnapshot);
}
