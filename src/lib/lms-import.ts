import { categories, days, periodTime, type Course, type CreditCategory, type Meeting, type Semester, type SyllabusDetails } from "./courses";

type CanvasSyllabus = { name: string; code: string; credits: number | null; category: string; instructor: string; overview: string };
export type CanvasCourse = { id: string; name: string; code: string; termId: string; termName: string; termStart?: string; termEnd?: string; meetings: Meeting[]; syllabus?: CanvasSyllabus };

function readTermDate(value: unknown): string | undefined {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value)) ? value : undefined;
}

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

function periodMeetings(day: string, periods: number[], location: string): Meeting[] {
  const groups: number[][] = [];
  for (const period of [...periods].sort((a, b) => a - b)) {
    const last = groups[groups.length - 1];
    if (last && last[last.length - 1] + 1 === period && periodTime(period)) last.push(period);
    else groups.push([period]);
  }
  return groups.map(group => {
    const first = periodTime(group[0]);
    const last = periodTime(group[group.length - 1]);
    return { day, start: first?.start ?? "", end: last?.end ?? "", location, periods: group };
  });
}

function readMeetings(raw: unknown): Meeting[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 14) throw new Error("수업 시간 응답 형식을 확인할 수 없습니다.");
  return raw.flatMap(item => {
    const periodsValid = Array.isArray(item?.periods) && item.periods.length > 0 && item.periods.length <= 15 &&
      item.periods.every((period: unknown) => Number.isInteger(period) && Number(period) >= 1 && Number(period) <= 15) &&
      new Set(item.periods).size === item.periods.length;
    const timesValid = typeof item?.start === "string" && typeof item?.end === "string" &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(item.start) && (/^([01]\d|2[0-3]):[0-5]\d$/.test(item.end) || item.end === "24:00") && item.start < item.end;
    if (!item || typeof item !== "object" || typeof item.day !== "string" || !days.includes(item.day) ||
        typeof item.start !== "string" || typeof item.end !== "string" ||
        !(timesValid || (periodsValid && !item.start && !item.end)) ||
        (item.periods !== undefined && !periodsValid) || typeof item.location !== "string" || item.location.length > 100) {
      throw new Error("수업 시간 응답 형식을 확인할 수 없습니다.");
    }
    if (periodsValid && !item.start && !item.end) return periodMeetings(item.day, item.periods, item.location.trim());
    return [{ day: item.day, start: item.start, end: item.end, location: item.location.trim(), ...(periodsValid ? { periods: [...item.periods].sort((a, b) => a - b) } : {}) }];
  });
}

export function inferSingleCanvasTerm(items: CanvasCourse[]): { termId: string; year: number; semester: Semester } | null {
  if (!items.length || items[0].termId === "unknown" || items.some(item => item.termId !== items[0].termId || item.termName !== items[0].termName)) return null;
  const name = items[0].termName.replace(/\s+/g, "");
  const years = [...name.matchAll(/20\d{2}/g)].map(match => Number(match[0]));
  if (years.length !== 1 || years[0] < 2000 || years[0] > 2100) return null;
  const choices: Semester[] = [];
  if (/여름|하계/.test(name)) choices.push("summer");
  if (/겨울|동계/.test(name)) choices.push("winter");
  if (/(?:제)?1학기/.test(name)) choices.push("1");
  if (/(?:제)?2학기/.test(name)) choices.push("2");
  if (!choices.length) {
    const numeric = name.match(/^20\d{2}[-./]([12])$/);
    if (numeric) choices.push(numeric[1] as Semester);
  }
  return choices.length === 1 ? { termId: items[0].termId, year: years[0], semester: choices[0] } : null;
}

export function inferCurrentCanvasTerm(items: CanvasCourse[], now = Date.now()): { termId: string; year: number; semester: Semester } | null {
  const groups = new Map<string, CanvasCourse[]>();
  for (const item of items) groups.set(item.termId, [...(groups.get(item.termId) ?? []), item]);
  if (!groups.size || groups.has("unknown")) return null;
  const termGroups = [...groups.values()];
  const withDates = termGroups.map(group => {
    const first = group[0];
    if (!first.termStart || !first.termEnd || group.some(item => item.termStart !== first.termStart || item.termEnd !== first.termEnd)) return null;
    const start = Date.parse(first.termStart);
    const end = Date.parse(first.termEnd);
    return start <= end ? { start, end, group } : null;
  });
  if (termGroups.length === 1 && !withDates[0]) return inferSingleCanvasTerm(termGroups[0]);
  if (withDates.some(item => item === null)) return null;
  const current = withDates.filter(item => item && item.start <= now && now <= item.end);
  return current.length === 1 && current[0] ? inferSingleCanvasTerm(current[0].group) : null;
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
      termId: item.termId, termName: item.termName.trim().slice(0, 200) || "학기 정보 없음", termStart: readTermDate(item.termStart), termEnd: readTermDate(item.termEnd), meetings: readMeetings(item.meetings), syllabus: readSyllabus(item.syllabus) });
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
      credits: item.syllabus?.credits ?? null, category: creditCategory(item.syllabus?.category ?? ""), status: "in_progress", recognitionUncertain: true, year, semester,
      meetings: item.meetings.map(meeting => ({ ...meeting, ...(meeting.periods ? { periods: [...meeting.periods] } : {}) })), syllabusDetails: syllabusDetails(item.syllabus) });
  }
  return added;
}

function upgradePeriodMeetings(existing: Meeting[], incoming: Meeting[]): Meeting[] | null {
  if (!existing.length || existing.some(meeting => meeting.start || meeting.end || !meeting.periods?.length)) return null;
  const keys = (meetings: Meeting[]) => meetings.flatMap(meeting => (meeting.periods ?? []).map(period => `${meeting.day}:${period}`)).sort();
  const oldKeys = keys(existing);
  const newKeys = keys(incoming);
  if (!newKeys.length || new Set(oldKeys).size !== oldKeys.length || new Set(newKeys).size !== newKeys.length || oldKeys.join("|") !== newKeys.join("|")) return null;
  const upgraded = incoming.map(meeting => {
    const original = existing.find(old => old.day === meeting.day && meeting.periods?.every(period => old.periods?.includes(period)));
    return { ...meeting, location: original?.location ?? "", ...(meeting.periods ? { periods: [...meeting.periods] } : {}) };
  });
  return JSON.stringify(existing) === JSON.stringify(upgraded) ? null : upgraded;
}

export function mergeLmsCourses(existing: Course[], items: CanvasCourse[], year: number, semester: Semester, createId: () => string) {
  const byCanvasId = new Map(items.map(item => [item.id, item]));
  const existingCounts = new Map<string, number>();
  for (const course of existing) if (course.canvasCourseId) existingCounts.set(course.canvasCourseId, (existingCounts.get(course.canvasCourseId) ?? 0) + 1);
  let updated = 0;
  let codeConflicts = 0;
  const preserved = existing.map(course => {
    const item = course.canvasCourseId ? byCanvasId.get(course.canvasCourseId) : undefined;
    if (!item || existingCounts.get(item.id) !== 1 || course.year !== year || course.semester !== semester) return course;
    const info = item.syllabus;
    const fields: Partial<Course> = {};
    if (course.status === "unknown") fields.status = "in_progress";
    let requiresReview = false;
    if (!course.meetings.length && item.meetings.length) fields.meetings = item.meetings.map(meeting => ({ ...meeting, ...(meeting.periods ? { periods: [...meeting.periods] } : {}) }));
    else {
      const upgraded = upgradePeriodMeetings(course.meetings, item.meetings);
      if (upgraded) fields.meetings = upgraded;
    }
    if (info?.code && info.code !== course.courseCode) {
      if (!course.courseCode || course.courseCode === item.code || course.courseCode === course.syllabusDetails?.courseCode) {
        fields.courseCode = info.code; requiresReview = true;
      } else codeConflicts++;
    }
    if (course.credits === null && info?.credits != null) { fields.credits = info.credits; requiresReview = true; }
    const category = creditCategory(info?.category ?? "");
    if (course.category === null && category) { fields.category = category; requiresReview = true; }
    const detail = syllabusDetails(info);
    if (detail) {
      const old = course.syllabusDetails;
      const combined = { instructor: old?.instructor || detail.instructor, overview: old?.overview || detail.overview, categoryLabel: old?.categoryLabel || detail.categoryLabel,
        courseName: old?.courseName || detail.courseName || "", courseCode: detail.courseCode || old?.courseCode || "" };
      if (combined.instructor !== (old?.instructor ?? "") || combined.overview !== (old?.overview ?? "") || combined.categoryLabel !== (old?.categoryLabel ?? "") ||
          combined.courseName !== (old?.courseName ?? "") || combined.courseCode !== (old?.courseCode ?? "")) fields.syllabusDetails = combined;
    }
    if (!Object.keys(fields).length) return course;
    updated++;
    return { ...course, ...fields, ...(requiresReview ? { recognitionUncertain: true } : {}) };
  });
  const added = prepareLmsCourses(existing, items, year, semester, createId);
  return { courses: [...preserved, ...added], added: added.length, updated, codeConflicts };
}
