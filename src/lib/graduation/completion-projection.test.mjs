import test from "node:test";
import assert from "node:assert/strict";
import { parseSchoolTable } from "./table-parser.ts";
import { projectSchoolCompletion } from "./completion-projection.ts";
import { providedSchoolMarkdown } from "./provided-school-table.fixture.mjs";
const snapshot = () => ({ ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-20" });
const course = (patch = {}) => ({ id: "eng4", courseCode: "ENG4", name: "English for Global Citizens Ⅳ", credits: 2, category: "general_basic", status: "in_progress", year: 2026, semester: "2", meetings: [], ...patch });

test("수료 예상은 학교 현황을 바꾸지 않고 English IV와 필수과목 목록을 충족 예정으로 판정", () => {
  const source = snapshot(); const original = structuredClone(source);
  const result = projectSchoolCompletion(source, [course({ recognitionUncertain: true })], []);
  assert.equal(result.confirmed.credits.earned, 59);
  assert.equal(result.evaluation.credits.earned, 61);
  assert.equal(result.evaluation.summary.missingRequiredCourses.length, 0);
  assert.ok(result.expectedIds.has("basic-course:englishforglobalcitizensiv"));
  assert.ok(result.expectedIds.has("basic-courses"));
  assert.equal(result.evaluation.results.find(item => item.id === "general-basic").acquired, 12);
  assert.equal(result.expectedIds.has("general-basic"), false);
  assert.equal(result.recognitionReviewCount, 1);
  assert.deepEqual(source, original);
});
test("새 주제군을 이수하면 3/4가 4/4로 바뀌고 같은 주제군은 중복으로 세지 않음", () => {
  const source = snapshot();
  const elective = course({ id: "topic", courseCode: "TOPIC", category: "general_elective", name: "사회학", credits: 5, topicGroup: "사회와 공동체" });
  const result = projectSchoolCompletion(source, [elective], []);
  assert.equal(result.evaluation.results.find(item => item.id === "topics").acquired, 4);
  assert.ok(result.expectedIds.has("topics"));
  assert.ok(result.expectedIds.has("general-total"));
  const existing = projectSchoolCompletion(source, [{ ...elective, topicGroup: "언어와 문학" }], []);
  assert.equal(existing.evaluation.results.find(item => item.id === "topics").acquired, 3);
});
test("완료·예정·취소·미취득·중복·정보 누락 과목과 학교에서 이미 이수한 필수과목은 추가 합산에서 제외", () => {
  const source = snapshot();
  for (const status of ["completed", "planned", "cancelled", "failed", "unknown"]) {
    assert.equal(projectSchoolCompletion(source, [course({ status })], []).evaluation.credits.earned, 59);
  }
  const duplicate = projectSchoolCompletion(source, [course(), course({ id: "retake", status: "completed" })], []);
  assert.equal(duplicate.evaluation.credits.earned, 59);
  assert.equal(duplicate.excludedCourses, 1);
  assert.equal(projectSchoolCompletion(source, [course({ credits: null })], []).evaluation.credits.earned, 59);
  assert.equal(projectSchoolCompletion(source, [course({ name: "말하기와사고" })], []).evaluation.credits.earned, 59);
});
test("참여 예정·인정 대기 점수는 예상에만 반영하고 이미 인정된 기록과 중복 참여를 재합산하지 않음", () => {
  const source = snapshot(); source.items.find(item => item.id === "hexa").acquired = 20;
  source.items.find(item => item.id === "hexa").state = "short";
  const records = [{ id: "p", activityId: "p", title: "활동", status: "pending", expectedPoints: 6 }, { id: "n", activityId: "n", title: "예정 활동", status: "planned", expectedPoints: 4 }, { id: "r", activityId: "r", title: "완료 활동", status: "recognized", recognizedPoints: 20 }];
  const result = projectSchoolCompletion(source, [], records);
  assert.equal(result.confirmed.hexa.recognized, 20);
  assert.equal(result.evaluation.hexa.recognized, 30);
  assert.ok(result.expectedIds.has("hexa"));
  assert.equal(result.activityCount, 2);
  const duplicate = projectSchoolCompletion(source, [], [records[0], { ...records[0], id: "p2" }]);
  assert.equal(duplicate.evaluation.hexa.recognized, 20);
});
test("충돌·누락 요건과 자격증·논문은 수료 예상에서 충족으로 추정하지 않음", () => {
  const source = snapshot();
  source.items.find(item => item.id === "total").issue = "conflict";
  const result = projectSchoolCompletion(source, [course()], []);
  assert.equal(result.evaluation.results.find(item => item.id === "total").status, "needs_review");
  assert.equal(result.evaluation.results.find(item => item.id === "certification").status, "needs_review");
  assert.equal(result.evaluation.results.find(item => item.id === "thesis").status, "needs_review");
});

test("수료할 과목과 참여 기록이 없으면 숫자와 판정이 현재 현황과 동일함", () => {
  const source = snapshot();
  const result = projectSchoolCompletion(source, [], []);
  assert.deepEqual(result.evaluation, result.confirmed);
  assert.equal(result.expectedIds.size, 0);
});
