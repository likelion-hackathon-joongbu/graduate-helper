import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSchoolTable } from "./table-parser.ts";
import { evaluateSchoolSnapshot, normalizeSchoolSnapshot, replaceSchoolSnapshot } from "./school-snapshot.ts";
import { createSchoolDashboardData } from "./dashboard.ts";
import { dashboardExample } from "../../data/dashboard-example.ts";
import { schoolHtml, schoolMarkdown, schoolTsv } from "./school-table.fixture.mjs";
import { providedSchoolHtml, providedSchoolMarkdown } from "./provided-school-table.fixture.mjs";

const snapshot = draft => normalizeSchoolSnapshot({ ...draft, version: 1, observedOn: "2026-12-19" });
const row = (data, id) => data.items.find(item => item.id === id);
const result = (data, id) => data.results.find(item => item.id === id);

test("자격증·논문 직접 입력은 독립 저장·판정하고 주제군은 4개 기준으로 판정", () => {
  const data = snapshot(parseSchoolTable({ text: providedSchoolMarkdown }));
  data.personalRequirements = { certification: "CCNA", thesis: "short" };
  const normalized = normalizeSchoolSnapshot(data);
  const evaluated = evaluateSchoolSnapshot(normalized);
  assert.equal(result(evaluated, "certification").status, "met");
  assert.equal(result(evaluated, "thesis").status, "short");
  assert.equal(result(evaluated, "major-a").informational, true);
  assert.equal(result(evaluated, "major-a").label, "전공(전공+전기+전선+학기+학공)");
  assert.equal(result(evaluated, "major-b").label, "전공필수");
  assert.deepEqual(createSchoolDashboardData(dashboardExample, normalized).graduation, evaluated);
  data.personalRequirements = { certification: "none", thesis: "met" };
  assert.equal(result(evaluateSchoolSnapshot(data), "certification").status, "short");
  assert.equal(result(evaluateSchoolSnapshot(data), "thesis").status, "met");
  assert.throws(() => normalizeSchoolSnapshot({ ...data, personalRequirements: { certification: "지원하지 않는 자격증", thesis: "met" } }));
  // Four completed topics satisfy the group even while two individual topics remain incomplete.
  const completed = { ...normalized, items: normalized.items.map(item => item.id === "topics" ? { ...item, acquired: 4, state: "met" } : item.id === "topic:사회와공동체" ? { ...item, acquired: 1, state: "met" } : item) };
  assert.equal(result(evaluateSchoolSnapshot(completed), "topics").status, "met");
});

test("누락 기준은 2026 공식 기준으로 보완하고 학교 기준·원본·인정 상태는 보존", () => {
  const data = snapshot(parseSchoolTable({ text: providedSchoolMarkdown }));
  const original = JSON.stringify(data);
  const evaluated = evaluateSchoolSnapshot(data);
  assert.equal(result(evaluated, "major-b").required, 15);
  assert.equal(result(evaluated, "major-b").remaining, 9);
  assert.equal(result(evaluated, "major-b").requiredSource.verified, true);
  assert.equal(result(evaluated, "general-total").required, 33);
  assert.equal(result(evaluated, "certification").required, 1);
  assert.equal(result(evaluated, "certification").status, "needs_review");
  assert.equal(result(evaluated, "thesis").required, 1);
  assert.equal(result(evaluated, "thesis").status, "needs_review");
  assert.equal(result(evaluated, "total").required, 135);
  assert.equal(result(evaluated, "general-basic").required, 10);
  assert.equal(result(evaluated, "general-core").required, 6);
  assert.equal(result(evaluated, "major-a").required, null);
  assert.equal(result(evaluated, "basic-course:englishforglobalcitizensiv").required, null);
  assert.equal(JSON.stringify(data), original);
  const missing = { ...data, items: data.items.map(item => item.id === "total" ? { ...item, required: null } : item) };
  assert.equal(result(evaluateSchoolSnapshot(missing), "total").required, 130);
  const conflict = { ...data, items: data.items.map(item => item.id === "total" ? { ...item, acquired: null, required: null, issue: "conflict" } : item) };
  assert.equal(result(evaluateSchoolSnapshot(conflict), "total").required, null);
  assert.equal(result(evaluateSchoolSnapshot(conflict), "total").status, "needs_review");
});

for (const [format, input] of [["html", { html: schoolHtml, text: "invalid fallback" }], ["markdown", { text: schoolMarkdown }], ["tsv", { text: schoolTsv }]]) {
  test(`${format}에서 학교 요약·개별 과목·주제군·대기값을 별도 추출`, () => {
    const draft = parseSchoolTable(input);
    assert.equal(draft.format, format);
    assert.equal(draft.unsupported, false);
    assert.equal(draft.multiMajor, "none");
    assert.equal(row(draft, "major-a").acquired, 25);
    assert.equal(row(draft, "major-b").acquired, 6);
    assert.equal(row(draft, "major-total").acquired, 31);
    assert.equal(row(draft, "major-total").required, 73);
    assert.equal(row(draft, "total").acquired, 59);
    assert.equal(row(draft, "total").required, 135);
    assert.equal(row(draft, "hexa").acquired, 47);
    assert.equal(row(draft, "hexa-pending").acquired, 8);
    assert.equal(row(draft, "total-planned").acquired, 6);
    const evaluation = evaluateSchoolSnapshot(snapshot(draft));
    assert.equal(evaluation.credits.earned, 59);
    assert.equal(evaluation.hexa.recognized, 47);
    assert.equal(result(evaluation, "hexa-pending").status, "pending");
    assert.equal(result(evaluation, "total-planned").status, "planned");
  });

  test(`${format} 기초교양 학점 충족과 English IV 미이수는 독립 판정`, () => {
    const evaluation = evaluateSchoolSnapshot(snapshot(parseSchoolTable(input)));
    assert.equal(result(evaluation, "general-basic").status, "met");
    assert.equal(result(evaluation, "basic-course:englishforglobalcitizensiv").status, "short");
    assert.ok(evaluation.summary.missingRequiredCourses.includes("English for Global Citizens IV"));
    assert.equal(result(evaluation, "basic-course:공통과목").status, "met");
    assert.equal(result(evaluation, "core-course:공통과목").status, "short");
  });

  test(`${format} 자유교양 12학점 충족과 주제군 3/4 부족은 독립 판정`, () => {
    const evaluation = evaluateSchoolSnapshot(snapshot(parseSchoolTable(input)));
    assert.equal(result(evaluation, "general-elective").status, "met");
    assert.equal(result(evaluation, "topics").acquired, 3);
    assert.equal(result(evaluation, "topics").status, "short");
    assert.equal(result(evaluation, "topics").remaining, 1);
  });
}

test("세 형식의 정규화 결과가 동일하며 비고·각주는 합산하지 않음", () => {
  const html = parseSchoolTable({ html: schoolHtml });
  for (const input of [schoolMarkdown, schoolTsv]) assert.deepEqual(parseSchoolTable({ text: input }).items, html.items);
  assert.ok(!JSON.stringify(html.items).includes("999"));
});

test("동일 붙여넣기와 재반영은 중복 합산하지 않고 새 현황은 교체", () => {
  const first = snapshot(parseSchoolTable({ html: schoolHtml }));
  assert.equal(replaceSchoolSnapshot(first, first), first);
  const duplicate = snapshot(parseSchoolTable({ html: schoolHtml + schoolHtml }));
  assert.deepEqual(duplicate.items, first.items);
  assert.equal(evaluateSchoolSnapshot(replaceSchoolSnapshot(first, duplicate)).credits.earned, 59);
  const next = snapshot(parseSchoolTable({ text: schoolTsv.replace("59 / 135", "62 / 135") }));
  assert.equal(evaluateSchoolSnapshot(replaceSchoolSnapshot(first, next)).credits.earned, 62);
});

test("충돌하는 총학점은 확인 필요이며 기존 데이터나 기준으로 덮지 않음", () => {
  const draft = parseSchoolTable({ html: schoolHtml + '<h3>이수학점</h3><table><tr><th>구분</th><th>취득학점</th><th>기준학점</th></tr><tr><td>졸업이수학점</td><td>60</td><td>130</td></tr></table>' });
  const evaluation = evaluateSchoolSnapshot(snapshot(draft));
  assert.equal(result(evaluation, "total").status, "needs_review");
  assert.equal(evaluation.credits.earned, null);
  assert.equal(evaluation.summary.remainingCredits, null);
});

test("누락·미지원 형식 및 표에 없는 자격인증·논문은 확인 필요", () => {
  for (const input of [{ text: "plain unsupported text" }, { text: "" }, { html: "<p>표가 없습니다</p>" }]) {
    const evaluation = evaluateSchoolSnapshot(snapshot(parseSchoolTable(input)));
    assert.equal(evaluation.status, "needs_review");
    assert.equal(evaluation.credits.earned, null);
  }
  const evaluation = evaluateSchoolSnapshot(snapshot(parseSchoolTable({ text: schoolTsv })));
  assert.equal(result(evaluation, "certification").status, "needs_review");
  assert.equal(result(evaluation, "thesis").status, "needs_review");
});

test("HTML은 스크립트·속성·외부 리소스·식별정보를 실행하거나 저장하지 않음", () => {
  const draft = parseSchoolTable({ html: '<script>globalThis.stolen=true</script><img src="https://invalid.example/secret"><p>성명 비공개학생 학번 202612345</p>' + schoolHtml });
  const saved = JSON.stringify(snapshot(draft));
  for (const secret of ["stolen", "invalid.example", "비공개학생", "202612345", "<script", "raw", "html"]) {
    if (secret !== "html") assert.ok(!saved.includes(secret));
  }
  assert.equal(globalThis.stolen, undefined);
});

test("rowspan·colspan 제목과 열 및 중복된 요약 행을 처리", () => {
  const html = '<table><caption>이수학점</caption><tr><th rowspan="2">구분</th><th colspan="2">학점</th></tr><tr><th>취득학점</th><th>기준학점</th></tr><tr><td>졸업이수학점</td><td>59</td><td>135</td></tr></table>';
  const draft = parseSchoolTable({ html });
  assert.equal(row(draft, "total").acquired, 59);
  assert.equal(row(draft, "total").required, 135);
});

test("사용자 수정 후 주제군 숫자와 개별 이수 상태 충돌도 확인 필요", () => {
  const draft = parseSchoolTable({ text: schoolTsv });
  row(draft, "topics").acquired = 4;
  row(draft, "topics").issue = null;
  assert.equal(result(evaluateSchoolSnapshot(snapshot(draft)), "topics").status, "needs_review");
});

test("이수명 열의 예정 상태는 확정에서 분리하고 합쳐진 비율 머리글 지원", () => {
  const draft = parseSchoolTable({ text: "기초교양\n교과목명\t이수과목명\t이수학점\t기준학점\n계획과목\t수강 예정\t2\t2\n\nJB-hexa\n구분\t이수학점/최소인증기준\t비고\nJB-hexa\t47/30\t999" });
  const evaluation = evaluateSchoolSnapshot(snapshot(draft));
  assert.equal(result(evaluation, "basic-course:계획과목").status, "planned");
  assert.ok(evaluation.summary.missingRequiredCourses.includes("계획과목"));
  assert.equal(evaluation.hexa.recognized, 47);
});

test("개별 주제군 분류 누락 시 4개 충족으로 추정하지 않음", () => {
  const draft = parseSchoolTable({ text: schoolTsv });
  const topic = draft.items.find(item => item.id === "topic:언어와문학");
  topic.state = "unknown"; topic.acquired = null; topic.issue = "missing";
  const summary = row(draft, "topics"); summary.acquired = null; summary.state = "unknown"; summary.issue = "missing";
  assert.equal(result(evaluateSchoolSnapshot(snapshot(draft)), "topics").status, "needs_review");
});

test("홈과 졸업 체크가 같은 판정 결과·부족량을 사용하고 기존 이력은 합산하지 않음", () => {
  const saved = snapshot(parseSchoolTable({ text: schoolTsv }));
  const home = createSchoolDashboardData(dashboardExample, saved);
  assert.deepEqual(home.graduation, evaluateSchoolSnapshot(saved));
  assert.equal(home.credits.earned, 59);
  assert.equal(home.hexa.recognizedPoints, 47);
  assert.equal(home.graduation.summary.remainingCredits, 76);
  assert.equal(home.recommendations, dashboardExample.recommendations);
  assert.equal("courses" in saved, false);
});

test("저장 시 알 수 없는 원문 필드를 제거하고 잘못된 날짜·숫자·중복 ID를 거부", () => {
  const saved = snapshot(parseSchoolTable({ text: schoolTsv }));
  assert.equal("raw" in normalizeSchoolSnapshot({ ...saved, raw: "성명 비공개학생" }), false);
  assert.throws(() => normalizeSchoolSnapshot({ ...saved, observedOn: "2026-02-30" }));
  assert.throws(() => normalizeSchoolSnapshot({ ...saved, items: [...saved.items, saved.items[0]] }));
  assert.throws(() => normalizeSchoolSnapshot({ ...saved, items: [{ ...saved.items[0], acquired: -1 }] }));
});

test("사용자 제공 학교 원문의 조건·이수현황·굵은 글씨·br·요약 조건을 재현", () => {
  const draft = parseSchoolTable({ text: providedSchoolMarkdown });
  assert.equal(draft.unsupported, false);
  assert.equal(draft.multiMajor, "none");
  const evaluation = evaluateSchoolSnapshot(snapshot(draft));
  assert.equal(row(draft, "major-total").acquired, 31);
  assert.equal(row(draft, "major-total").required, 73);
  assert.equal(row(draft, "total").acquired, 59);
  assert.equal(row(draft, "total").required, 135);
  assert.equal(row(draft, "general-basic").acquired, 10);
  assert.equal(row(draft, "general-basic").required, 10);
  assert.equal(row(draft, "general-core").acquired, 6);
  assert.equal(row(draft, "general-core").required, 6);
  assert.equal(row(draft, "general-elective").acquired, 12);
  assert.equal(row(draft, "general-elective").required, 12);
  assert.equal(row(draft, "general-total").acquired, 28);
  assert.equal(row(draft, "general-total").required, null);
  assert.equal(draft.items.filter(item => item.kind === "course" && item.section === "basic").length, 7);
  assert.equal(draft.items.filter(item => item.kind === "course" && item.section === "core").length, 4);
  assert.deepEqual(evaluation.summary.missingRequiredCourses, ["English for Global Citizens IV"]);
  assert.equal(evaluation.summary.requiredCoursesNeedReview, false);
  assert.equal(result(evaluation, "topics").acquired, 3);
  assert.equal(result(evaluation, "topics").required, 4);
  assert.equal(result(evaluation, "topics").status, "short");
  assert.equal(evaluation.hexa.recognized, 47);
  assert.equal(evaluation.summary.remainingCredits, 76);
  assert.equal(evaluation.summary.hexaRemaining, 0);
});

test("제공 원문을 HTML 표로 복사한 형태도 마크다운과 동일하게 추출", () => {
  const markdown = parseSchoolTable({ text: providedSchoolMarkdown });
  const html = parseSchoolTable({ html: providedSchoolHtml, text: "다른 텍스트" });
  assert.equal(html.unsupported, false);
  assert.deepEqual(html.items, markdown.items);
  const basicOnly = providedSchoolHtml.slice(providedSchoolHtml.indexOf("<table>", providedSchoolHtml.indexOf("[기초교양]")), providedSchoolHtml.indexOf("<h4>", providedSchoolHtml.indexOf("[기초교양]")));
  const partial = parseSchoolTable({ html: basicOnly });
  assert.equal(partial.items.filter(item => item.section === "basic" && item.kind === "course").length, 7);
});

test("제목을 빼고 조건 표만 복사해도 명확한 과목·주제군 단서로 분류", () => {
  for (const [title, section, count] of [["[기초교양]", "basic", 7], ["[핵심교양]", "core", 4], ["[자유교양", "topics", 6]]) {
    const start = providedSchoolMarkdown.indexOf("| 조건", providedSchoolMarkdown.indexOf(`#### ${title}`));
    const end = providedSchoolMarkdown.indexOf("####", start);
    const partial = providedSchoolMarkdown.slice(start, end < 0 ? undefined : end);
    const draft = parseSchoolTable({ text: partial });
    assert.equal(draft.items.filter(item => item.section === section && item.kind === (section === "topics" ? "topic" : "course")).length, count);
  }
});

test("단일 비율 행·머리글 없는 과목 일부 복사도 원문 단서만 사용", () => {
  const total = parseSchoolTable({ text: "| 졸업총이수학점 | 59/135 | 이수학점/최소이수기준 |" });
  assert.equal(row(total, "total").required, 135);
  const hexa = parseSchoolTable({ text: "JB-hexa\t47/30\t비고" });
  assert.equal(row(hexa, "hexa").acquired, 47);
  const course = parseSchoolTable({ text: "English for Global Citizens Ⅳ\t\t미이수\t" });
  assert.equal(course.items.find(item => item.kind === "course").state, "short");
  const major = parseSchoolTable({ text: "전 공(A)\t25\t\n전 필(B)\t6\t\n총 소계(A+B)\t31/73\t비고" });
  assert.equal(row(major, "major-a").acquired, 25);
  assert.equal(row(major, "major-b").acquired, 6);
  assert.equal(row(major, "major-total").required, 73);
  assert.equal(parseSchoolTable({ text: "다전공 신청 내용이 없습니다." }).multiMajor, "none");
});

test("기초·핵심 판단 근거 없는 부분 표는 과목을 버리거나 임의 분류하지 않음", () => {
  const draft = parseSchoolTable({ text: "| 조건 | 이수현황 | 이수학점 |\n| --- | --- | --- |\n| 공통과목 | 공통과목 | 2학점 |" });
  const course = draft.items.find(item => item.kind === "course");
  assert.equal(course.section, "unknown");
  assert.equal(course.issue, "unsupported");
  assert.equal(evaluateSchoolSnapshot(snapshot(draft)).summary.requiredCoursesNeedReview, true);
});

test("코드블록 복사로 HTML 래퍼만 있는 경우 동반 텍스트 표를 파싱", () => {
  const draft = parseSchoolTable({ html: "<pre>학교 표 코드블록</pre>", text: providedSchoolMarkdown });
  assert.equal(draft.format, "markdown");
  assert.equal(row(draft, "total").acquired, 59);
  const htmlOnly = parseSchoolTable({ html: `<pre>${providedSchoolMarkdown.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>` });
  assert.equal(row(htmlOnly, "hexa").acquired, 47);
});
