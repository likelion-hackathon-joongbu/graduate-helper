import { categories, days, semesters, statuses, type Course, type Meeting } from "./courses";

function text(value: unknown, max = 200): string {
  if (typeof value !== "string" || value.length > max) throw new Error("과목 문자열 형식을 확인해 주세요.");
  return value;
}
function optionalText(value: unknown, max = 200) { return value === undefined ? undefined : text(value, max); }
function meeting(value: unknown): Meeting {
  if (!value || typeof value !== "object") throw new Error("수업 시간 형식을 확인해 주세요.");
  const row = value as Record<string, unknown>;
  const day = text(row.day);
  const start = text(row.start);
  const end = text(row.end);
  const periods = row.periods;
  if (!days.includes(day) || (periods !== undefined && (!Array.isArray(periods) || !periods.length || periods.length > 15 || periods.some(p => !Number.isInteger(p) || p < 1 || p > 15) || new Set(periods).size !== periods.length))) throw new Error("요일과 교시를 확인해 주세요.");
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!(start === "" && end === "" && Array.isArray(periods) && periods.length) && !(time.test(start) && (time.test(end) || end === "24:00") && start < end)) throw new Error("수업 시간을 확인해 주세요.");
  return { day, start, end, location: text(row.location, 300), ...(periods === undefined ? {} : { periods: periods as number[] }) };
}

// Construct an allowlisted value before it crosses the storage boundary.
export function normalizeCourses(value: unknown): Course[] {
  if (!Array.isArray(value) || value.length > 1000) throw new Error("과목 목록 형식을 확인해 주세요.");
  const ids = new Set<string>();
  return value.map(raw => {
    if (!raw || typeof raw !== "object") throw new Error("과목 형식을 확인해 주세요.");
    const row = raw as Record<string, unknown>;
    const id = text(row.id);
    if (!id || ids.has(id)) throw new Error("과목 기록 ID가 비어 있거나 중복됩니다.");
    ids.add(id);
    const validCredits = row.credits === null || typeof row.credits === "number" && Number.isFinite(row.credits) && row.credits >= 0 && row.credits <= 30;
    const validCategory = row.category === null || typeof row.category === "string" && Object.hasOwn(categories, row.category);
    const validStatus = row.status === "unknown" || typeof row.status === "string" && Object.hasOwn(statuses, row.status);
    const validYear = Number.isInteger(row.year) && Number(row.year) >= 2000 && Number(row.year) <= 2100;
    const validSemester = typeof row.semester === "string" && Object.hasOwn(semesters, row.semester);
    const validMeetings = Array.isArray(row.meetings) && row.meetings.length <= 50;
    const validRecognition = row.recognitionUncertain === undefined || typeof row.recognitionUncertain === "boolean";
    if (!validCredits || !validCategory || !validStatus || !validYear || !validSemester || !validMeetings || !validRecognition) throw new Error("학점·이수 상태·학기 정보를 확인해 주세요.");
    const course: Course = { id, courseCode: text(row.courseCode), name: text(row.name), credits: row.credits as Course["credits"], category: row.category as Course["category"], status: row.status as Course["status"], year: Number(row.year), semester: row.semester as Course["semester"], meetings: (row.meetings as unknown[]).map(meeting) };
    for (const key of ["topicGroup", "equivalenceKey", "canvasCourseId"] as const) {
      const field = optionalText(row[key]);
      if (field !== undefined) course[key] = field;
    }
    if (row.recognitionUncertain !== undefined) course.recognitionUncertain = row.recognitionUncertain as boolean;
    if (row.syllabusDetails !== undefined) {
      if (!row.syllabusDetails || typeof row.syllabusDetails !== "object") throw new Error("수업계획서 형식을 확인해 주세요.");
      const info = row.syllabusDetails as Record<string, unknown>;
      course.syllabusDetails = { instructor: text(info.instructor), overview: text(info.overview, 3000), categoryLabel: text(info.categoryLabel), ...(info.courseName === undefined ? {} : { courseName: text(info.courseName) }), ...(info.courseCode === undefined ? {} : { courseCode: text(info.courseCode) }) };
    }
    return course;
  });
}

export type CourseSnapshot = { courses: Course[]; revision: number | null; updatedAt: string | null };
export function readCourseSnapshot(value: unknown): CourseSnapshot {
  if (!value || typeof value !== "object") throw new Error("서버 수강 기록을 확인할 수 없습니다.");
  const row = value as Record<string, unknown>;
  if (!(row.revision === null || Number.isSafeInteger(row.revision) && Number(row.revision) > 0) || !(row.updatedAt === null || typeof row.updatedAt === "string")) throw new Error("서버 revision을 확인할 수 없습니다.");
  return { courses: normalizeCourses(row.courses), revision: row.revision as number | null, updatedAt: row.updatedAt as string | null };
}
