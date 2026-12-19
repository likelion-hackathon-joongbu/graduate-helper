"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { initialRecords, offers } from "@/data/activities";
import { activityDashboard } from "@/lib/activities";

function useActivityState() {
  const [saved, setSaved] = useState<string[]>([]);
  const [records, setRecords] = useState(initialRecords);
  const [interest, setInterest] = useState("");
  const dashboard = activityDashboard(offers, records, saved, interest);
  return { saved, setSaved, records, setRecords, interest, setInterest, dashboard };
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
  return useContext(Context)?.dashboard ?? null;
}
