import type { GraduationCriteria, GraduationRule, GraduationScope, RequirementSource } from "../types/graduation";

export const graduationScope: GraduationScope = {
  campus: "고양캠퍼스", major: "정보보호학전공", admissionYear: 2026,
  track: "single", admissionType: "freshman", studentType: "domestic",
};

function guideSource(reference: string): RequirementSource {
  return {
    title: "2026년 중부대학교 교육과정 졸업기준 가이드",
    document: "2026년+중부대학교+교육과정+졸업기준+가이드.pdf",
    reference, asOf: "2026", verified: true,
  };
}

const majorSource: RequirementSource = {
  title: "정보보호학전공 학번별 졸업자격인증 및 졸업논문 대체기준표",
  document: "정보보호학전공+학번별+졸업자격인증+및+졸업논문+대체기준표(2026.4월+기준).pdf",
  reference: "PDF 2쪽 · 2023년 이후 입학자", asOf: "2026-04", verified: true,
};

export const generalTopicGroups = ["언어와 문학", "역사와 철학", "사회와 공동체", "생명과 자연", "과학과 기술", "문화와 예술"];

export const certificationOptions = [
  "CCNA", "OCA", "LPIC", "SCSA", "SCJP", "리눅스마스터", "전자상거래관리사",
  "정보처리(산업)기사", "정보보안(산업)기사", "윈도우포렌식", "네크워크관리사",
  "보안관제사", "인터넷보안전문가", "침해사고대응전문가", "정보보안운영관리전문가", "보안이벤트분석전문가",
];

/** Names are documented, but the table's entry-year column says 2025. Codes/2026 mapping await confirmation. */
export const generalRequiredCandidates = [
  "말하기와 사고", "글쓰기와 독서", "컴퓨팅 기반 문제해결",
  "English for Global citizens Ⅰ", "English for Global citizens Ⅱ", "English for Global citizens Ⅲ", "English for Global citizens Ⅳ",
  "JB지역혁신 프로젝트", "인성과 소통", "자기탐색과 성장비전", "미래설계와 창직",
];

export const officialGraduationCriteria: GraduationCriteria = {
  id: "joongbu-goyang-security-2026-single-v1", dataMode: "official", scope: graduationScope, reviewedOn: "2026-12-18",
  rules: [
    { id: "total", label: "총 이수학점", kind: "credits", target: 130, source: guideSource("인쇄 4쪽 · PDF 7쪽 · 2026학번 정보보호학전공") },
    { id: "general-basic", label: "기초교양", kind: "credits", categories: ["general_basic"], target: 14, source: guideSource("인쇄 4쪽 · PDF 7쪽") },
    { id: "general-core", label: "핵심교양", kind: "credits", categories: ["general_core"], target: 7, source: guideSource("인쇄 4쪽 · PDF 7쪽") },
    { id: "general-elective", label: "자유교양", kind: "credits", categories: ["general_elective"], target: 12, source: guideSource("인쇄 4~5쪽 · PDF 7~8쪽") },
    { id: "general-total", label: "교양 합계", kind: "credits", categories: ["general_basic", "general_core", "general_elective"], target: 33, description: "교양 46학점 제한 및 필수 최소학점 미충족 시 예외가 있습니다. 초과 기록은 인정 범위 확인이 필요합니다.", source: guideSource("인쇄 4~5쪽 · PDF 7~8쪽") },
    { id: "major-basic", label: "전공기초 · 기초", kind: "credits", categories: ["major_basic"], target: 9, source: guideSource("인쇄 4쪽 · PDF 7쪽") },
    { id: "major-career", label: "전공기초 · 진로", kind: "credits", categories: ["major_career"], target: 4, source: guideSource("인쇄 4쪽 · PDF 7쪽") },
    { id: "major-required", label: "전공필수 학점", kind: "credits", categories: ["major_required"], target: 15, source: guideSource("인쇄 4~5쪽 · PDF 7~8쪽") },
    { id: "major-total", label: "전공 합계", kind: "credits", categories: ["major_basic", "major_career", "major_required", "major_elective"], target: 73, description: "전공기초·전공필수는 전공 합계에 포함됩니다.", source: guideSource("인쇄 4쪽 · PDF 7쪽") },
    { id: "topics", label: "자유교양 주제군", kind: "topic_count", categories: ["general_elective"], topicGroups: generalTopicGroups, target: 4, description: "6개 주제군 중 4개 이상 이수하고, 자유교양 12학점도 함께 충족해야 합니다.", source: guideSource("인쇄 5·36쪽 · PDF 8·39쪽") },
    { id: "required-major-list", label: "지정 전공필수 과목", kind: "manual_review", description: "전공필수 15학점 기준은 확인됐습니다. 2026학번 필수과목 목록·과목코드는 추가 자료가 필요합니다.", source: guideSource("인쇄 4~5쪽 · PDF 7~8쪽 · 과목 목록 미수록") },
    { id: "required-general-list", label: "지정 교양필수 과목", kind: "manual_review", description: "필수 교양 이수 의무는 확인됐습니다. 필수과목 표의 2025학년도 입학자 열과 2026학번 적용 목록·과목코드 대조가 필요합니다.", source: guideSource("인쇄 5·32쪽 · PDF 8·35쪽") },
    { id: "hexa", label: "HEXA 인정 점수", kind: "hexa", target: 30, description: "2017학번 이후 적용. 편입생·외국인 제외. 활동 공지 점수와 개인 인정 점수는 별도로 관리합니다.", source: guideSource("인쇄 47쪽 · PDF 50쪽 · 사용자 제공 화면에서도 30점 확인") },
    { id: "certification", label: "졸업자격인증", kind: "separate", target: 1, description: "지정 자격증 16종 중 택1. 대체 경로는 졸업자격인증시험 통과 또는 학과 적용 확인 후 취업 증빙입니다. 취업 증빙은 재직증명서·4대보험 가입확인서이며 단기 아르바이트·사업자등록증은 불허됩니다.", source: majorSource },
    { id: "thesis", label: "졸업논문 또는 대체", kind: "separate", target: 1, description: "논문 또는 실기발표·실험실습보고서는 암호기술/시스템·네트워크/응용보안 중 택1, 80점 이상. 논문 대체 시험은 암호기술·네트워크/시스템보안·정보보안관리시스템 각 60점 이상이며 정보보안(산업)기사 취득자는 시험 면제입니다. 졸업자격인증시험과 별도입니다.", source: majorSource },
  ],
};

const demoSource: RequirementSource = { title: "시연 전용 가상 필수과목", reference: "학교 공식 과목·기준 아님", asOf: "2026-12-18", verified: false };
const demoRequiredRule: GraduationRule = { id: "demo-required", label: "보안 프로젝트", kind: "required_course", courseCode: "DEMO-REQUIRED", target: 1, source: demoSource };

export const demoGraduationCriteria: GraduationCriteria = {
  ...officialGraduationCriteria, id: "security-2026-demo-only", dataMode: "demo",
  rules: [...officialGraduationCriteria.rules.filter(rule => rule.kind !== "manual_review"), demoRequiredRule],
};
