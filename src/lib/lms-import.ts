import { categories, days, type Course, type CreditCategory, type Meeting, type Semester, type SyllabusDetails } from "./courses";

type CanvasSyllabus = { name: string; code: string; credits: number | null; category: string; instructor: string; overview: string };
export type CanvasCourse = { id: string; name: string; code: string; termId: string; termName: string; meetings: Meeting[]; syllabus?: CanvasSyllabus };

function readSyllabus(raw: unknown): CanvasSyllabus | undefined {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== "object") throw new Error("강의계획서 응답 형식을 확인할 수 없습니다.");
  const item = raw as Record<string, unknown>;
  const validText = (value: unknown, max: number) => typeof value === "string" && value.length <= max;
  if (!validText(item.name, 200) || !validText(item.code, 100) || !validText(item.category, 100) ||
      !validText(item.instructor, 100) || !validText(item.overview, 3000) ||
      !(item.credits === null || (typeof item.credits === "number" && Number.isFinite(item.credits) && item.credits >= 0 && item.credits <= 30 && Number.isInteger(item.credits * 2)))) {
    throw new Error("강의계획서 응답 형식을 확인할 수 없습니다.");
  }
  return { name: (item.name as string).trim(), code: (item.code as string).trim(), credits: item.credits as number | null,
    category: (item.category as string).trim(), instructor: (item.instructor as string).trim(), overview: (item.overview as string).trim() };
}

function creditCategory(label: string): CreditCategory | null {
  return (Object.entries(categories).find(([, name]) => name.replace(/\s+/g, "") === label.replace(/\s+/g, ""))?.[0] as CreditCategory | undefined) ?? null;
}

function syllabusDetails(info: CanvasSyllabus | undefined): SyllabusDetails | undefined {
  return info && (info.name || info.code || info.instructor || info.overview || info.category) ? { instructor: info.instructor, overview: info.overview, categoryLabel: info.category, courseName: info.name, courseCode: info.code } : undefined;
}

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
      termId: item.termId, termName: item.termName.trim().slice(0, 200) || "학기 정보 없음", meetings: readMeetings(item.meetings), syllabus: readSyllabus(item.syllabus) });
  }
  return [...unique.values()];
}

export function prepareLmsCourses(existing: Course[], items: CanvasCourse[], year: number, semester: Semester, createId: () => string) {
  const seen = new Set(existing.map(course => course.canvasCourseId).filter(Boolean));
  const added: Course[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    added.push({ id: createId(), canvasCourseId: item.id, courseCode: item.syllabus?.code || item.code, name: item.syllabus?.name || item.name,
      credits: item.syllabus?.credits ?? null, category: creditCategory(item.syllabus?.category ?? ""), status: "unknown", recognitionUncertain: true, year, semester,
      meetings: item.meetings.map(meeting => ({ ...meeting, ...(meeting.periods ? { periods: [...meeting.periods] } : {}) })), syllabusDetails: syllabusDetails(item.syllabus) });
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
    if (!item || existingCounts.get(item.id) !== 1 || course.year !== year || course.semester !== semester) return course;
    const info = item.syllabus;
    const fields: Partial<Course> = {};
    let requiresReview = false;
    if (!course.meetings.length && item.meetings.length) fields.meetings = item.meetings.map(meeting => ({ ...meeting, ...(meeting.periods ? { periods: [...meeting.periods] } : {}) }));
    if (!course.courseCode && info?.code) { fields.courseCode = info.code; requiresReview = true; }
    if (course.credits === null && info?.credits != null) { fields.credits = info.credits; requiresReview = true; }
    const category = creditCategory(info?.category ?? "");
    if (course.category === null && category) { fields.category = category; requiresReview = true; }
    const detail = syllabusDetails(info);
    if (detail) {
      const old = course.syllabusDetails;
      const combined = { instructor: old?.instructor || detail.instructor, overview: old?.overview || detail.overview, categoryLabel: old?.categoryLabel || detail.categoryLabel,
        courseName: old?.courseName || detail.courseName || "", courseCode: old?.courseCode || detail.courseCode || "" };
      if (combined.instructor !== (old?.instructor ?? "") || combined.overview !== (old?.overview ?? "") || combined.categoryLabel !== (old?.categoryLabel ?? "") ||
          combined.courseName !== (old?.courseName ?? "") || combined.courseCode !== (old?.courseCode ?? "")) fields.syllabusDetails = combined;
    }
    if (!Object.keys(fields).length) return course;
    updated++;
    return { ...course, ...fields, ...(requiresReview ? { recognitionUncertain: true } : {}) };
  });
  const added = prepareLmsCourses(existing, items, year, semester, createId);
  return { courses: [...preserved, ...added], added: added.length, updated };
}
