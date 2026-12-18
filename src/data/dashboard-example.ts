import type { DashboardData } from "@/types/dashboard";

/** Clearly marked UI fixture; figures and activity categories are illustrative only. */
export const dashboardExample: DashboardData = {
  isExample: true,
  student: {
    major: "정보보호학전공",
    admissionYear: 2026,
  },
  credits: {
    earned: 33,
    withPlan: 45,
  },
  creditAreas: [
    { id: "major-foundation", label: "전공 기초", earnedCredits: 12, plannedCredits: 3, note: "예시 분류" },
    { id: "major-advanced", label: "전공 심화", earnedCredits: 6, plannedCredits: 6, note: "예시 분류" },
    { id: "general", label: "교양", earnedCredits: 9, plannedCredits: 3, note: "예시 분류" },
    { id: "elective", label: "자유 선택", earnedCredits: 6, plannedCredits: 0, note: "예시 분류" },
  ],
  hexa: {
    recognizedPoints: 120,
    pendingPoints: 80,
  },
  recommendations: [
    {
      id: "study",
      title: "전공 연계 학술 스터디",
      category: "학술·전공",
      reason: "관심 분야와 연결해 볼 수 있는 활동 유형입니다.",
    },
    {
      id: "sw-ai",
      title: "SW · AI 비교과 프로그램",
      category: "SW · AI",
      reason: "수업에서 다룬 내용을 프로젝트로 확장해 볼 수 있습니다.",
    },
    {
      id: "community",
      title: "지역사회 디지털 안전 봉사",
      category: "봉사",
      reason: "전공 지식을 나눔 활동에 활용하는 예시입니다.",
    },
  ],
  upcoming: [
    { id: "plan-study", title: "방학 전공 스터디 계획", dateLabel: "12월 22일", detail: "내 계획 · 예시 일정", kind: "schedule" },
    { id: "hexa-check", title: "활동 증빙 내역 살펴보기", dateLabel: "12월 26일", detail: "HEXA · 예시 일정", kind: "schedule" },
  ],
  tasks: [
    { id: "pick-interest", title: "관심 분야를 설정에 추가하기", dateLabel: "오늘", detail: "프로필 설정", kind: "task" },
    { id: "review-plan", title: "다음 학기 계획 초안 살펴보기", dateLabel: "이번 주", detail: "내 계획", kind: "task" },
  ],
};
