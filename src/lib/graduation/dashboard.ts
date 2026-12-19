import type { DashboardData } from "../../types/dashboard";
import type { GraduationCriteria, GraduationStudent } from "../../types/graduation";
import { evaluateGraduation } from "./evaluate";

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
