import type { DashboardData } from "../../types/dashboard";
import type { GraduationCriteria, GraduationStudent } from "../../types/graduation";
import { evaluateGraduation } from "./evaluate";
import type { SchoolSnapshot } from "../../types/graduation-table";
import { evaluateSchoolSnapshot } from "./school-snapshot";

/** A can replace its example provider with this adapter while retaining recommendations and schedules. */
export function createGraduationDashboardData(base: DashboardData, criteria: GraduationCriteria, student: GraduationStudent) {
  const confirmed = evaluateGraduation(criteria, student, "confirmed");
  const planned = evaluateGraduation(criteria, student, "plan");
  return {
    ...base,
    student: { major: student.scope.major, admissionYear: student.scope.admissionYear },
    credits: confirmed.credits,
    creditAreas: confirmed.results.filter(rule => rule.kind === "credits" && rule.id !== "total").map(rule => ({
      id: rule.id, label: rule.label, earnedCredits: rule.current,
      plannedCredits: (planned.results.find(item => item.id === rule.id)?.current ?? rule.current) - rule.current,
      note: rule.status === "needs_review" ? "인정 확인 필요" : "세부 영역은 합계 영역에 포함됨",
    })),
    hexa: { recognizedPoints: confirmed.hexa.recognized, pendingPoints: confirmed.hexa.pending },
    graduation: { confirmed, planned },
  };
}

/** Uses the same school-snapshot evaluator as /graduation; unrelated A/D fixture data stays intact. */
export function createSchoolDashboardData(base: DashboardData, snapshot: SchoolSnapshot) {
  const evaluation = evaluateSchoolSnapshot(snapshot);
  return {
    ...base,
    isExample: false,
    credits: evaluation.credits,
    hexa: { recognizedPoints: evaluation.hexa.recognized, pendingPoints: evaluation.hexa.pending },
    creditAreas: evaluation.results.filter(item => item.kind === "credits" && item.basis === "confirmed" && item.id !== "total").map(item => ({
      id: item.id, label: item.label, earnedCredits: item.issue ? null : item.acquired, plannedCredits: null,
      note: "학교 현황 조회일의 확정 취득 · 합계 행 중복 합산 제외",
    })),
    graduation: evaluation,
  };
}
