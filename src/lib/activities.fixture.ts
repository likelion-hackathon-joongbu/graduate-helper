import type { Activity, Participation } from "@/lib/activities";

const source = { title: "팀 시연용 예시", reference: "공식 공지 미연결", asOf: "2026-12-19", verified: false };
export const offers: Activity[] = [
  { id: "security-career", title: "정보보호 직무 멘토링", category: "진로", description: "현직자와 함께 보안 직무별 준비 과정을 살펴봐요.", advertisedHexaPoints: 5, source },
  { id: "study", title: "전공 스터디 모임", category: "학습", description: "팀원과 함께 전공 학습 계획을 세워요.", advertisedHexaPoints: 4, source },
  { id: "volunteer", title: "디지털 교육 봉사", category: "봉사", description: "지역 주민의 스마트폰 활용을 도와요.", source },
  { id: "portfolio", title: "포트폴리오 클리닉", category: "진로", description: "프로젝트 경험을 정리하고 피드백을 받아요.", advertisedHexaPoints: 3, source },
  { id: "demo-activity-1", title: "보안 워크숍", category: "학습", description: "개인정보 보호 원칙을 사례로 배워요.", advertisedHexaPoints: 22, source },
  { id: "demo-activity-2", title: "학술 프로그램", category: "학습", description: "전공 연구 결과를 발표하고 토론해요.", advertisedHexaPoints: 8, source },
];

export const initialRecords: Participation[] = [
  { id: "hexa-1", activityId: "demo-activity-1", title: "보안 워크숍", status: "recognized", recognizedPoints: 22 },
  { id: "hexa-2", activityId: "demo-activity-2", title: "학술 프로그램", status: "pending", expectedPoints: 8 },
];
