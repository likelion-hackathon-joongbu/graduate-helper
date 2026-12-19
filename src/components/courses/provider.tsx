"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Course } from "@/lib/courses";

const key = "gradhelper.courses.v1";
type CourseContext = { courses: Course[]; ready: boolean; error: string; save: (courses: Course[]) => boolean };
const Context = createContext<CourseContext | null>(null);
const serverSnapshot = { courses: [] as Course[], ready: false, error: "" };
const invalidSnapshot = { courses: [] as Course[], ready: false, error: "저장된 과목을 읽지 못했습니다. 브라우저 저장소를 확인해 주세요." };
let cachedRaw: string | null | undefined;
let cachedSnapshot = serverSnapshot;

function getSnapshot() {
  try {
    const raw = localStorage.getItem(key);
    if (raw === cachedRaw) return cachedSnapshot;
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed) || !parsed.every(c => c && typeof c.id === "string" && typeof c.courseCode === "string" && Array.isArray(c.meetings))) throw new Error("invalid storage");
    cachedRaw = raw;
    cachedSnapshot = { courses: parsed as Course[], ready: true, error: "" };
    return cachedSnapshot;
  } catch { return invalidSnapshot; }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("gradhelper-courses", callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener("gradhelper-courses", callback); };
}

export function CourseProvider({ children }: { children: ReactNode }) {
  const { courses, ready, error: loadError } = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
  const [error, setError] = useState("");
  function save(next: Course[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event("gradhelper-courses"));
      setError("");
      return true;
    } catch { setError("브라우저에 저장하지 못했습니다. 저장 공간과 설정을 확인해 주세요."); return false; }
  }
  return <Context.Provider value={{ courses, ready, error: error || loadError, save }}>{children}</Context.Provider>;
}

export function useCourses() {
  const context = useContext(Context);
  if (!context) throw new Error("CourseProvider missing");
  return context;
}
