"use client";

import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode, type SetStateAction } from "react";
import { offers } from "@/data/activities";
import { activityDashboard } from "@/lib/activities";
import { activityKey, emptyActivityState, parseActivityState, type ActivityState } from "@/lib/activity-storage";
import { useCourseAccountId } from "@/components/courses/provider";

const initial = { ...emptyActivityState, ready: false, error: "" };
const invalid = { ...initial, error: "활동 기록을 읽지 못했습니다. 브라우저 저장소를 확인해주세요." };

function makeStore(userId: string | null) {
  let cachedRaw: string | null | undefined;
  let cached = initial;
  return {
    getSnapshot() {
      if (!userId) return initial;
      try {
        const raw = localStorage.getItem(activityKey(userId));
        if (raw === cachedRaw) return cached;
        const state = parseActivityState(raw);
        cachedRaw = raw;
        cached = { ...state, ready: true, error: "" };
        return cached;
      } catch { return invalid; }
    },
    subscribe(callback: () => void) {
      window.addEventListener("storage", callback);
      window.addEventListener("gradhelper-activities", callback);
      return () => { window.removeEventListener("storage", callback); window.removeEventListener("gradhelper-activities", callback); };
    },
  };
}

function useActivityState() {
  const userId = useCourseAccountId();
  const store = useMemo(() => makeStore(userId), [userId]);
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, () => initial);
  const [saveError, setSaveError] = useState({ userId: userId, message: "" });
  function update<K extends keyof ActivityState>(field: K, action: SetStateAction<ActivityState[K]>) {
    if (!userId) return false;
    try {
      const latest = parseActivityState(localStorage.getItem(activityKey(userId)));
      const value = typeof action === "function" ? (action as (previous: ActivityState[K]) => ActivityState[K])(latest[field]) : action;
      const next = parseActivityState(JSON.stringify({ ...latest, [field]: value }));
      localStorage.setItem(activityKey(userId), JSON.stringify(next));
      setSaveError({ userId, message: "" });
      window.dispatchEvent(new Event("gradhelper-activities"));
      return true;
    } catch { setSaveError({ userId, message: "활동 기록을 저장하지 못했습니다. 입력값과 브라우저 저장소를 확인해주세요." }); return false; }
  }
  const dashboard = activityDashboard(offers, state.records, state.saved, state.interest);
  return { ...state, error: (saveError.userId === userId ? saveError.message : "") || state.error,
    setSaved: (action: SetStateAction<string[]>) => update("saved", action),
    setRecords: (action: SetStateAction<ActivityState["records"]>) => update("records", action),
    setInterest: (action: SetStateAction<string>) => update("interest", action), dashboard };
}

const Context = createContext<ReturnType<typeof useActivityState> | null>(null);

export function ActivityProvider({ children }: { children: ReactNode }) {
  const state = useActivityState();
  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function useActivities() {
  const state = useContext(Context);
  if (!state) throw new Error("ActivityProvider missing");
  return state;
}

export function useActivityDashboard() {
  const state = useContext(Context);
  return state ? { ...state.dashboard, saved: state.saved, records: state.records } : null;
}
