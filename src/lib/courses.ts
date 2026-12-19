export type CourseStatus = "completed" | "in_progress" | "planned" | "cancelled" | "failed";
export type CreditCategory = "general_basic" | "general_core" | "general_elective" | "major_basic" | "major_career" | "major_required" | "major_elective" | "elective";
export type Semester = "1" | "summer" | "2" | "winter";
// 시각으로 표현할 수 없는 교시는 start/end를 비워 둔다.
export type Meeting = { day: string; start: string; end: string; location: string; periods?: number[] };
export type SyllabusDetails = { instructor: string; overview: string; categoryLabel: string; courseName?: string; courseCode?: string };

// Fields shared with feat/graduation-hexa's CourseRecord; extra fields support the timetable.
export type Course = {
  id: string; courseCode: string; name: string; credits: number | null; category: CreditCategory | null;
  topicGroup?: string; status: CourseStatus | "unknown"; equivalenceKey?: string; recognitionUncertain?: boolean;
  year: number; semester: Semester; meetings: Meeting[];
  canvasCourseId?: string;
  syllabusDetails?: SyllabusDetails;
};

export const categories: Record<CreditCategory, string> = {
  general_basic: "기초교양", general_core: "핵심교양", general_elective: "자유교양",
  major_basic: "전공기초", major_career: "전공기초(진로)", major_required: "전공필수",
  major_elective: "전공선택", elective: "일반선택",
};
export const statuses: Record<CourseStatus, string> = {
  completed: "이수 완료", in_progress: "수강 중", planned: "수강 예정", cancelled: "취소", failed: "미취득",
};
export const semesters: Record<Semester, string> = { "1": "1학기", summer: "여름학기", "2": "2학기", winter: "겨울학기" };
export const days = ["월", "화", "수", "목", "금", "토", "일"];
export const topics = ["언어와 문학", "역사와 철학", "사회와 공동체", "생명과 자연", "과학과 기술", "문화와 예술"];

function eligible(courses: Course[], plan: boolean) {
  const relevant = courses.filter(c => c.status === "completed" || (plan && (c.status === "in_progress" || c.status === "planned")));
  const duplicates = (value: string, get: (c: Course) => string | undefined) => !!value && relevant.filter(c => get(c) === value).length > 1;
  return relevant.filter(c => !c.recognitionUncertain && c.id && c.courseCode && typeof c.credits === "number" && Number.isFinite(c.credits) && c.credits >= 0 && c.category !== null &&
    !duplicates(c.id, x => x.id) && !duplicates(c.courseCode, x => x.courseCode) &&
    !duplicates(c.equivalenceKey ?? "", x => x.equivalenceKey));
}

export function summarizeCourses(courses: Course[]) {
  const confirmed = eligible(courses, false);
  const planned = eligible(courses, true);
  const sum = (list: Course[]) => list.reduce((total, c) => total + (c.credits ?? 0), 0);
  return {
    earned: sum(confirmed), withPlan: sum(planned),
    excluded: courses.filter(c => c.status === "unknown" || (["completed", "in_progress", "planned"].includes(c.status) && !planned.includes(c))),
    areas: Object.entries(categories).map(([key, label]) => ({ id: key, label,
      earnedCredits: sum(confirmed.filter(c => c.category === key)),
      withPlan: sum(planned.filter(c => c.category === key)) })),
  };
}

export function periodTime(period: number): { start: string; end: string } | null {
  // 1교시 09:10~10:00, 이후 1시간 간격. 24:00은 해당 요일의 끝이다.
  if (!Number.isInteger(period) || period < 1 || period > 15) return null;
  const hour = period + 8;
  return { start: `${String(hour).padStart(2, "0")}:10`, end: `${String(hour + 1).padStart(2, "0")}:00` };
}

function intervals(meeting: Meeting): Array<{ start: string; end: string }> {
  if (meeting.periods?.length) {
    const periods = meeting.periods.map(periodTime);
    if (periods.every((value): value is { start: string; end: string } => value !== null)) {
      const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start));
      if ((!meeting.start && !meeting.end) || (meeting.start === sorted[0].start && meeting.end === sorted[sorted.length - 1].end)) return sorted;
    }
  }
  return meeting.start && meeting.end ? [{ start: meeting.start, end: meeting.end }] : [];
}

export function overlaps(a: Meeting, b: Meeting) {
  if (a.day !== b.day) return false;
  const aTimes = intervals(a);
  const bTimes = intervals(b);
  if (aTimes.length && bTimes.length) return aTimes.some(x => bTimes.some(y => x.start < y.end && y.start < x.end));
  return Boolean(a.periods?.length && b.periods?.length && a.periods.some(period => b.periods!.includes(period)));
}
