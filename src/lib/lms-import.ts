import { days, type Course, type Meeting, type Semester } from "./courses";

export type CanvasCourse = { id: string; name: string; code: string; termId: string; termName: string; meetings: Meeting[] };

function readMeetings(raw: unknown): Meeting[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 14) throw new Error("수업 시간 응답 형식을 확인할 수 없습니다.");
  return raw.map(item => {
    const periodsValid = Array.isArray(item?.periods) && item.periods.length > 0 && item.periods.length <= 15 &&
      item.periods.every((period: unknown) => Number.isInteger(period) && Number(period) >= 1 && Number(period) <= 15) &&
      new Set(item.periods).size === item.periods.length;
    const timesValid = typeof item?.start === "string" && typeof item?.end === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(item.start) && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.end) && item.start < item.end;
    if (!item || typeof item !== "object" || typeof item.day !== "string" || !days.includes(item.day) ||
        typeof item.start !== "string" || typeof item.end !== "string" ||
        !(timesValid || (periodsValid && !item.start && !item.end)) ||
        (item.periods !== undefined && !periodsValid) || typeof item.location !== "string" || item.location.length > 100) {
      throw new Error("수업 시간 응답 형식을 확인할 수 없습니다.");
    }
    return { day: item.day, start: item.start, end: item.end, location: item.location.trim(), ...(periodsValid ? { periods: [...item.periods].sort((a, b) => a - b) } : {}) };
  });
}

export function readCanvasCourses(raw: unknown): CanvasCourse[] {
  if (!Array.isArray(raw) || raw.length > 2000) throw new Error("과목 응답 형식을 확인할 수 없습니다.");
  const unique = new Map<string, CanvasCourse>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !/^\d{1,20}$/.test(item.id) || typeof item.name !== "string" || !item.name.trim() ||
        typeof item.code !== "string" || typeof item.termId !== "string" || !/^(\d{1,20}|unknown)$/.test(item.termId) || typeof item.termName !== "string") {
      throw new Error("과목 응답 형식을 확인할 수 없습니다.");
    }
    unique.set(item.id, { id: item.id, name: item.name.trim().slice(0, 200), code: item.code.trim().slice(0, 200),
      termId: item.termId, termName: item.termName.trim().slice(0, 200) || "학기 정보 없음", meetings: readMeetings(item.meetings) });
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
      credits: null, category: null, status: "unknown", recognitionUncertain: true, year, semester, meetings: item.meetings.map(meeting => ({ ...meeting, ...(meeting.periods ? { periods: [...meeting.periods] } : {}) })) });
  }
  return added;
}

export function mergeLmsCourses(existing: Course[], items: CanvasCourse[], year: number, semester: Semester, createId: () => string) {
  const byCanvasId = new Map(items.map(item => [item.id, item]));
  const existingCounts = new Map<string, number>();
  for (const course of existing) if (course.canvasCourseId) existingCounts.set(course.canvasCourseId, (existingCounts.get(course.canvasCourseId) ?? 0) + 1);
  let updated = 0;
  const preserved = existing.map(course => {
    const item = course.canvasCourseId ? byCanvasId.get(course.canvasCourseId) : undefined;
    if (!item || existingCounts.get(item.id) !== 1 || !item.meetings.length || course.meetings.length || course.year !== year || course.semester !== semester) return course;
    updated++;
    return { ...course, meetings: item.meetings.map(meeting => ({ ...meeting, ...(meeting.periods ? { periods: [...meeting.periods] } : {}) })) };
  });
  const added = prepareLmsCourses(existing, items, year, semester, createId);
  return { courses: [...preserved, ...added], added: added.length, updated };
}
