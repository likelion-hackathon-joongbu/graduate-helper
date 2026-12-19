import type { Course, Semester } from "./courses";

export type CanvasCourse = { id: string; name: string; code: string; termId: string; termName: string };

export function readCanvasCourses(raw: unknown): CanvasCourse[] {
  if (!Array.isArray(raw) || raw.length > 2000) throw new Error("과목 응답 형식을 확인할 수 없습니다.");
  const unique = new Map<string, CanvasCourse>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !/^\d{1,20}$/.test(item.id) || typeof item.name !== "string" || !item.name.trim() ||
        typeof item.code !== "string" || typeof item.termId !== "string" || !/^(\d{1,20}|unknown)$/.test(item.termId) || typeof item.termName !== "string") {
      throw new Error("과목 응답 형식을 확인할 수 없습니다.");
    }
    unique.set(item.id, { id: item.id, name: item.name.trim().slice(0, 200), code: item.code.trim().slice(0, 200),
      termId: item.termId, termName: item.termName.trim().slice(0, 200) || "학기 정보 없음" });
  }
  return [...unique.values()];
}

export function prepareLmsCourses(existing: Course[], items: CanvasCourse[], year: number, semester: Semester, createId: () => string) {
  const seen = new Set(existing.map(course => course.canvasCourseId).filter(Boolean));
  const added: Course[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    added.push({ id: createId(), canvasCourseId: item.id, courseCode: item.code, name: item.name,
      credits: null, category: null, status: "unknown", recognitionUncertain: true, year, semester, meetings: [] });
  }
  return added;
}
