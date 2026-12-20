import type { Activity } from "@/lib/activities";

const source = { title: "중부대학교 학생성장교양학부 비교과프로그램", url: "https://www.joongbu.ac.kr/menu.es?mid=j40302000000", reference: "교과 연계형·개인 참여형 프로그램 안내", asOf: "2026-12-20", verified: true };
export const offers: Activity[] = [
  { id: "jb-english-lab", title: "English Lab", category: "글로벌마인드", description: "원어민 교수와 함께하는 영어 학습", advertisedHexaPoints: 1, schedule: "3~5월, 9~11월", source },
  { id: "jb-speaking-writing", title: "JB말글특강", category: "의사소통 및 대인관계", description: "말하기와 글쓰기 역량을 기르는 온라인 특강", advertisedHexaPoints: 2, schedule: "3~5월, 9~11월", source },
  { id: "jb-excel", title: "엑셀 기초와 활용", category: "정보기술 및 활용", description: "스프레드시트로 데이터를 활용하는 학습", advertisedHexaPoints: 4, schedule: "1~11월", source },
  { id: "jb-startup-writing", title: "스타트업 글쓰기", category: "고차적사고", description: "글쓰기와독서 교과 연계 활동", pointDetails: "참여 3점 · 수상 6점", schedule: "4~5월, 10~11월", source },
  { id: "jb-convergence-ideas", title: "융복합 아이디어 경진대회", category: "고차적사고", description: "말하기와사고 교과 연계 아이디어 활동", pointDetails: "참여 3점 · 수상 6점", schedule: "4~5월, 10~11월", source },
  { id: "jb-local-project", title: "JB지역혁신프로젝트 경진대회", category: "의사소통 및 대인관계", description: "지역사회 프로젝트 성과를 공유하는 대회", advertisedHexaPoints: 6, schedule: "6월, 12월", source },
];
