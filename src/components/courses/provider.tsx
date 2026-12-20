"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Course } from "@/lib/courses";
import { courseKey, legacyCourseKey } from "@/lib/course-storage";
import { normalizeCourses, readCourseSnapshot, type CourseSnapshot } from "@/lib/course-snapshot";

type Conflict = { latest: CourseSnapshot; draft: Course[] };
type CourseContext = {
  userId: string | null; editorKey: string; courses: Course[]; ready: boolean; error: string;
  saving: boolean; conflict: Conflict | null; hasLegacy: boolean;
  importLegacy: () => Promise<number | null>;
  save: (courses: Course[]) => Promise<boolean>;
  update: (transform: (courses: Course[]) => Course[]) => Promise<boolean>;
  resolveConflict: (replace: boolean) => Promise<void>; reload: () => void;
};
const Context = createContext<CourseContext | null>(null);
function mergeBrowserCourses(current: Course[], incoming: Course[]) {
  const ids = new Set(current.map(c => c.id));
  const canvasIds = new Set(current.map(c => c.canvasCourseId).filter(Boolean));
  const added = incoming.filter(c => {
    if (ids.has(c.id) || c.canvasCourseId && canvasIds.has(c.canvasCourseId)) return false;
    ids.add(c.id);
    if (c.canvasCourseId) canvasIds.add(c.canvasCourseId);
    return true;
  });
  return [...current, ...added];
}
function browserSource(userId: string) {
  return [localStorage.getItem(courseKey(userId)), localStorage.getItem(legacyCourseKey)];
}
function importReceiptKey(userId: string) { return courseKey(userId) + ".imported"; }
function browserCourses(userId: string): Course[] {
  const own = normalizeCourses(JSON.parse(localStorage.getItem(courseKey(userId)) ?? "[]"));
  const legacy = normalizeCourses(JSON.parse(localStorage.getItem(legacyCourseKey) ?? "[]"));
  return mergeBrowserCourses(own, legacy);
}

function UserCourses({ userId, editorKey, sessionError, children }: { userId: string | null; editorKey: string; sessionError: string; children: ReactNode }) {
  const [loaded, setLoaded] = useState<{ userId: string; snapshot: CourseSnapshot } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [hasLegacy, setHasLegacy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [editorVersion, setEditorVersion] = useState(0);
  const currentAccess = useRef<string | null>(null);
  const snapshotRef = useRef(loaded);
  const savingRef = useRef(false);
  useLayoutEffect(() => {
    currentAccess.current = userId;
    return () => { currentAccess.current = null; };
  }, [userId]);
  const ready = Boolean(userId && loaded?.userId === userId);
  const courses = ready ? loaded!.snapshot.courses : [];

  useEffect(() => {
    if (!userId || snapshotRef.current?.userId === userId) return;
    let active = true;
    setError(""); setConflict(null); setHasLegacy(false);
    async function load() {
      try {
        const response = await fetch("/api/courses/snapshot", { cache: "no-store" });
        const data = await response.json();
        if (!active) return;
        if (!response.ok || data.userId !== userId) throw new Error(data.message || "수강 기록을 불러오지 못했습니다.");
        const snapshot = readCourseSnapshot(data.snapshot);
        snapshotRef.current = { userId: userId!, snapshot };
        setLoaded(snapshotRef.current);
        // Inspect presence only. Unowned contents are read after confirmation.
        try {
          const source = browserSource(userId!);
          setHasLegacy(source.some(raw => raw !== null && raw.trim() !== "[]") && localStorage.getItem(importReceiptKey(userId!)) !== JSON.stringify(source));
        } catch { /* DB access works without browser storage. */ }
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : "수강 기록을 불러오지 못했습니다."); }
    }
    void load();
    return () => { active = false; };
  }, [userId, reloadKey]);

  async function persist(next: Course[], expectedRevision: number | null) {
    if (!userId || currentAccess.current !== userId || savingRef.current) return false;
    savingRef.current = true; setSaving(true); setError("");
    try {
      const normalized = normalizeCourses(next);
      const response = await fetch("/api/courses/snapshot", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountId: userId, expectedRevision, courses: normalized }) });
      const data = await response.json();
      if (currentAccess.current !== userId) return false;
      if (response.status === 409 && data.userId === userId) {
        setConflict({ latest: readCourseSnapshot(data.snapshot), draft: normalized });
        setError("다른 화면에서 저장한 최신 기록을 확인한 후 처리해 주세요.");
        return false;
      }
      if (!response.ok || data.userId !== userId) throw new Error(data.message || "수강 기록을 저장하지 못했습니다.");
      const snapshot = readCourseSnapshot(data.snapshot);
      snapshotRef.current = { userId, snapshot }; setLoaded(snapshotRef.current); setConflict(null);
      return true;
    } catch (reason) {
      if (currentAccess.current === userId) setError(reason instanceof Error ? reason.message : "수강 기록을 저장하지 못했습니다. 다시 시도해 주세요.");
      return false;
    } finally { savingRef.current = false; setSaving(false); }
  }
  async function update(transform: (courses: Course[]) => Course[]) {
    const current = snapshotRef.current;
    if (!userId || currentAccess.current !== userId || current?.userId !== userId || conflict || savingRef.current) return false;
    try {
      const next = transform(current.snapshot.courses);
      if (next === current.snapshot.courses) return true;
      return await persist(next, current.snapshot.revision);
    } catch { setError("과목 변경 내용을 확인해 주세요."); return false; }
  }
  async function importLegacy() {
    if (!userId || !ready) return null;
    try {
      const source = JSON.stringify(browserSource(userId));
      const next = mergeBrowserCourses(courses, browserCourses(userId));
      const count = next.length - courses.length;
      if (!await update(() => next)) return null;
      setHasLegacy(false);
      try { localStorage.setItem(importReceiptKey(userId), source); } catch { /* The DB save already succeeded. Retain the source. */ }
      return count;
    } catch { setError("브라우저 기록을 가져오지 못했습니다. 원본과 데이터 형식을 확인해 주세요."); return null; }
  }
  async function resolveConflict(replace: boolean) {
    if (!conflict || !userId || currentAccess.current !== userId || savingRef.current) return;
    if (replace) { if (await persist(conflict.draft, conflict.latest.revision)) setEditorVersion(version => version + 1); return; }
    snapshotRef.current = { userId, snapshot: conflict.latest }; setLoaded(snapshotRef.current); setConflict(null); setError(""); setEditorVersion(version => version + 1);
  }
  function reload() {
    if (savingRef.current || conflict) return;
    snapshotRef.current = null; setLoaded(null); setReloadKey(key => key + 1);
  }
  return <Context.Provider value={{ userId, editorKey: editorKey + ":" + editorVersion, courses, ready, error: sessionError || error, saving, conflict: ready ? conflict : null, hasLegacy: ready && hasLegacy, importLegacy, save: next => update(() => next), update, resolveConflict, reload }}>{children}</Context.Provider>;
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

export function useOptionalCourses() {
  return useContext(Context);
}
