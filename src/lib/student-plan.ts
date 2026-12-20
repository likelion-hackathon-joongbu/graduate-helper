import { offers } from "@/data/activities";
import { summarizeCourses, type Course } from "./courses";
import type { Participation } from "./activities";
import { evaluateSchoolSnapshot } from "./graduation/school-snapshot";
import type { SchoolSnapshot } from "@/types/graduation-table";
import { getArchivedActivities } from "./activity-storage";

export function createStudentPlan(snapshot: SchoolSnapshot | null, courses: Course[], saved: string[], records: Participation[]) {
  const evaluation = snapshot ? evaluateSchoolSnapshot(snapshot) : null;
  const tasks = evaluation ? evaluation.results
    .filter(item => !item.informational && item.kind !== "topic" && item.status !== "met")
    .map(item => ({ id: item.id, title: item.label,
      detail: item.remaining !== null && item.remaining > 0 ? `${item.remaining}${item.unit} 부족` : item.status === "short" ? "미이수" : "확인 필요",
      href: "/graduation" })) : [{ id: "import", title: "학교 졸업 현황 가져오기", detail: "학교 현황을 등록하면 남은 요건을 확인할 수 있습니다.", href: "/graduation" }];
  const excluded = summarizeCourses(courses).excluded;
  if (excluded.length) tasks.push({ id: "course-review", title: "수강 기록 확인", detail: `${excluded.length}과목의 학점·이수구분·인정 여부 확인`, href: "/courses" });
  const semesterOrder = { "1": 0, summer: 1, "2": 2, winter: 3 };
  const activeCourses = courses.filter(course => course.status === "planned" || course.status === "in_progress" || (course.status === "unknown" && course.canvasCourseId))
    .sort((a, b) => a.year - b.year || semesterOrder[a.semester] - semesterOrder[b.semester] || a.name.localeCompare(b.name, "ko"));
  const meetings = activeCourses.filter(course => course.status === "in_progress" || (course.status === "unknown" && course.canvasCourseId)).flatMap(course => course.meetings.map((meeting, index) => ({
    id: `${course.id}-${index}`, title: course.name,
    dateLabel: `${meeting.day} ${meeting.start && meeting.end ? `${meeting.start}~${meeting.end === "24:00" ? "다음 날 00:00" : meeting.end}` : `${meeting.periods?.join(", ") ?? ""}교시 · 시각 확인 필요`}`,
    detail: `${course.year}년 · ${meeting.location || "강의실 미입력"}${course.status === "unknown" ? " · 이수 상태 확인 필요" : ""}`,
  })));
  const activities = offers.filter(offer => saved.includes(offer.id) || records.some(record => record.activityId === offer.id));
  return { evaluation, tasks, activeCourses, meetings, activities, archivedActivities: getArchivedActivities(saved, records) };
}
