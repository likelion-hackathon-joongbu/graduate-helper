import type { CourseRecord, CreditCategory, GraduationStudent } from "../types/graduation";

/** All student records and course codes are fictitious. Official thresholds live in a separate provider. */
export function createGraduationExample(): GraduationStudent {
  const courses: CourseRecord[] = [];
  function addCourses(category: CreditCategory, credits: number[]) {
    credits.forEach((value, index) => courses.push({
      id: `${category}-${index}`, courseCode: `DEMO-${category}-${index}`, name: `가상 ${category} 과목 ${index + 1}`,
      category, credits: value, status: "completed",
    }));
  }
  addCourses("general_basic", [2, 2, 2, 2, 2, 2, 2]);
  addCourses("general_core", [3, 2, 1, 1]);
  addCourses("general_elective", [3, 3, 3, 3]);
  courses.filter(course => course.category === "general_elective").forEach((course, index) => {
    course.topicGroup = ["언어와 문학", "역사와 철학", "사회와 공동체", "과학과 기술"][index];
  });
  addCourses("major_basic", [3, 3, 3]);
  addCourses("major_career", [2, 2]);
  addCourses("major_required", [3, 3, 3, 3, 3]);
  addCourses("major_elective", Array.from({ length: 15 }, () => 3));
  addCourses("elective", Array.from({ length: 9 }, () => 3));
  return {
    isExample: true,
    scope: { campus: "고양캠퍼스", major: "정보보호학전공", admissionYear: 2026, track: "single", admissionType: "freshman", studentType: "domestic" },
    courses,
    hexa: [
      { id: "hexa-1", activityId: "demo-activity-1", title: "보안 워크숍", status: "recognized", recognizedPoints: 22, evidence: "시연용 인정 기록" },
      { id: "hexa-2", activityId: "demo-activity-2", title: "학술 프로그램", status: "pending", expectedPoints: 8 },
    ],
    separate: [
      { id: "cert-1", ruleId: "certification", status: "recognized", note: "정보보안기사 인정 완료", evidence: "시연용 학교 인정 기록" },
      { id: "thesis-1", ruleId: "thesis", status: "recognized", note: "논문 대체 시험 면제 인정", evidence: "시연용 학교 인정 기록" },
    ],
  };
}
