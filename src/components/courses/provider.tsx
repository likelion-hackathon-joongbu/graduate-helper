"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Course } from "@/lib/courses";
import { courseKey, hasLegacyCourses, importLegacyCourses, readCourses } from "@/lib/course-storage";

type CourseContext = { userId: string | null; editorKey: string; courses: Course[]; ready: boolean; error: string; hasLegacy: boolean; importLegacy: () => number | null; save: (courses: Course[]) => boolean; update: (transform: (courses: Course[]) => Course[]) => boolean };
const Context = createContext<CourseContext | null>(null);
const empty = { courses: [] as Course[], ready: false, error: "", hasLegacy: false };
const invalid = { courses: [] as Course[], ready: false, error: "저장된 과목을 읽지 못했습니다. 브라우저 저장소를 확인해 주세요.", hasLegacy: false };

function makeStore(userId: string | null) {
  let cachedRaw: string | null | undefined;
  let cachedLegacy: boolean | undefined;
  let cached = empty;
  return {
    getSnapshot() {
      if (!userId) return empty;
      try {
        const raw = localStorage.getItem(courseKey(userId));
        const hasLegacy = hasLegacyCourses(localStorage);
        if (raw === cachedRaw && hasLegacy === cachedLegacy) return cached;
        const courses = readCourses(localStorage, userId);
        cachedRaw = raw;
        cachedLegacy = hasLegacy;
        cached = { courses, ready: true, error: "", hasLegacy };
        return cached;
      } catch { return invalid; }
    },
    subscribe(callback: () => void) {
      window.addEventListener("storage", callback);
      window.addEventListener("gradhelper-courses", callback);
      return () => { window.removeEventListener("storage", callback); window.removeEventListener("gradhelper-courses", callback); };
    },
  };
}

function UserCourses({ userId, editorKey, sessionError, children }: { userId: string | null; editorKey: string; sessionError: string; children: ReactNode }) {
  const store = useMemo(() => makeStore(userId), [userId]);
  const { courses, ready, error: loadError, hasLegacy } = useSyncExternalStore(store.subscribe, store.getSnapshot, () => empty);
  const currentAccess = useRef<{ userId: string | null; ready: boolean }>({ userId: null, ready: false });
  useLayoutEffect(() => {
    currentAccess.current = { userId, ready };
    return () => { currentAccess.current = { userId: null, ready: false }; };
  }, [userId, ready]);
  const [errorState, setErrorState] = useState<{ userId: string | null; message: string }>({ userId: null, message: "" });
  const [importedFor, setImportedFor] = useState<string | null>(null);
  const setError = (message: string) => setErrorState({ userId, message });
  function update(transform: (courses: Course[]) => Course[]) {
    if (!userId || !ready || currentAccess.current.userId !== userId || !currentAccess.current.ready) return false;
    try {
      const current = readCourses(localStorage, userId);
      const next = transform(current);
      if (next !== current) {
        localStorage.setItem(courseKey(userId), JSON.stringify(next));
        window.dispatchEvent(new Event("gradhelper-courses"));
      }
      setError("");
      return true;
    } catch { setError("브라우저에 저장하지 못했습니다. 저장 공간과 설정을 확인해 주세요."); return false; }
  }
  function save(next: Course[]) { return update(() => next); }
  function importLegacy() {
    if (!userId || !ready || currentAccess.current.userId !== userId || !currentAccess.current.ready) return null;
    try {
      const count = importLegacyCourses(localStorage, userId);
      window.dispatchEvent(new Event("gradhelper-courses"));
      setError("");
      setImportedFor(userId);
      return count;
    } catch { setError("기존 기록을 가져오지 못했습니다. 원본은 그대로 보관됩니다. 브라우저 저장소와 데이터 형식을 확인해 주세요."); return null; }
  }
  const error = errorState.userId === userId ? errorState.message : "";
  return <Context.Provider value={{ userId, editorKey, courses, ready, error: error || loadError || sessionError, save, update, hasLegacy: hasLegacy && importedFor !== userId, importLegacy }}>{children}</Context.Provider>;
}

export function CourseProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState("");
  const [lastVerifiedUser, setLastVerifiedUser] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    let sequence = 0;
    async function check(block: boolean) {
      const request = ++sequence;
      if (block) { setUserId(null); setSessionError(""); }
      try {
        const response = await fetch("/api/courses/session", { cache: "no-store" });
        const data: unknown = await response.json();
        if (!active || request !== sequence) return;
        if (!response.ok || !data || typeof data !== "object" || !("userId" in data) || typeof data.userId !== "string" || !data.userId) {
          setUserId(null);
          setSessionError(response.status === 401 ? "수강 기록을 사용하려면 로그인해 주세요." : "로그인 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
          return;
        }
        setLastVerifiedUser(data.userId);
        setUserId(data.userId);
        setSessionError("");
      } catch {
        if (active && request === sequence) { setUserId(null); setSessionError("로그인 상태를 확인하지 못했습니다. 네트워크 연결을 확인해 주세요."); }
      }
    }
    const refresh = () => { if (document.visibilityState !== "hidden") void check(true); };
    void check(true);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(() => { if (document.visibilityState !== "hidden") void check(false); }, 10000);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); window.removeEventListener("pageshow", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return <UserCourses userId={userId} editorKey={userId ?? lastVerifiedUser ?? "unverified"} sessionError={sessionError}>{children}</UserCourses>;
}

export function useCourses() {
  const context = useContext(Context);
  if (!context) throw new Error("CourseProvider missing");
  return context;
}

export function useCourseAccountId() {
  return useContext(Context)?.userId ?? null;
}
