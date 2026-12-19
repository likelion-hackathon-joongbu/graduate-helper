import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateGraduation } from "./evaluate.ts";
import { createGraduationExample } from "../../data/graduation-example.ts";
import { demoGraduationCriteria, officialGraduationCriteria } from "../../data/graduation-criteria.ts";

const findRule = (result, id) => result.results.find(rule => rule.id === id);
const evaluate = (student, mode = "confirmed") => evaluateGraduation(demoGraduationCriteria, student, mode);
const plannedRequired = { id: "planned-required", courseCode: "DEMO-REQUIRED", category: "major_required", credits: 3, status: "planned" };

test("133학점이어도 필수 1과목과 HEXA 8점 부족", () => {
  const result = evaluate(createGraduationExample());
  assert.equal(findRule(result, "total").current, 133);
  assert.equal(result.summary.remainingCredits, 0);
  assert.deepEqual(result.summary.missingRequiredCourses, ["보안 프로젝트"]);
  assert.equal(result.summary.hexaRemaining, 8);
  assert.equal(result.status, "short");
});

test("계획 필수과목은 확정 133학점과 필수 충족에 미반영", () => {
  const student = createGraduationExample();
  student.courses.push(plannedRequired);
  const confirmed = evaluate(student);
  const planned = evaluate(student, "plan");
  assert.equal(confirmed.credits.earned, 133);
  assert.equal(findRule(confirmed, "demo-required").status, "short");
  assert.equal(planned.credits.withPlan, 136);
  assert.equal(findRule(planned, "demo-required").status, "met");
  assert.equal(planned.status, "met");
});

test("수강 중은 계획에만 포함하고 취소·미취득은 모두 제외", () => {
  const student = createGraduationExample();
  for (const status of ["in_progress", "cancelled", "failed"]) {
    student.courses = [{ ...plannedRequired, status }];
    assert.equal(findRule(evaluate(student), "total").current, 0);
    assert.equal(findRule(evaluate(student, "plan"), "total").current, status === "in_progress" ? 3 : 0);
  }
});

test("대기·예정 HEXA는 확정 22점에 미반영, 인정 완료 전환 후 30점", () => {
  const student = createGraduationExample();
  for (const status of ["pending", "planned"]) {
    student.hexa[1].status = status;
    assert.equal(findRule(evaluate(student), "hexa").current, 22);
    assert.equal(findRule(evaluate(student, "plan"), "hexa").current, 30);
  }
  student.hexa[1] = { ...student.hexa[1], status: "recognized", recognizedPoints: 8 };
  assert.equal(findRule(evaluate(student), "hexa").status, "met");
  assert.equal(evaluate(student).hexa.recognized, 30);
});

test("공식 과목 목록 미확인은 수치 충분해도 충족으로 표시되지 않음", () => {
  const result = evaluateGraduation(officialGraduationCriteria, createGraduationExample());
  assert.equal(findRule(result, "total").status, "met");
  assert.equal(findRule(result, "required-major-list").status, "needs_review");
  assert.equal(findRule(result, "required-general-list").status, "needs_review");
  assert.equal(result.summary.requiredCoursesNeedReview, true);
  assert.equal(result.status, "needs_review");
});

test("공식 출처 미확인·목표값 누락은 충족 불가", () => {
  const criteria = structuredClone(officialGraduationCriteria);
  criteria.rules[0].source.verified = false;
  assert.equal(findRule(evaluateGraduation(criteria, createGraduationExample()), "total").status, "needs_review");
  criteria.rules[0].source.verified = true;
  criteria.rules[0].target = undefined;
  assert.equal(findRule(evaluateGraduation(criteria, createGraduationExample()), "total").status, "needs_review");
});

test("자유교양 12학점이어도 같은 주제군이면 3개 주제군 부족", () => {
  const student = createGraduationExample();
  student.courses.filter(course => course.category === "general_elective").forEach(course => { course.topicGroup = "과학과 기술"; });
  const result = evaluate(student);
  assert.equal(findRule(result, "general-elective").status, "met");
  assert.equal(findRule(result, "topics").remaining, 3);
  assert.equal(findRule(result, "topics").status, "short");
});

test("0학점 과목은 주제군 수에 미반영, 분류 누락은 확인 필요", () => {
  const student = createGraduationExample();
  student.courses.filter(course => course.category === "general_elective")[0].credits = 0;
  assert.equal(findRule(evaluate(student), "topics").current, 3);
  student.courses.filter(course => course.category === "general_elective")[1].topicGroup = undefined;
  assert.equal(findRule(evaluate(student), "topics").status, "needs_review");
});

test("전공기초·전공필수는 전공 73학점 합계에 한 번만 포함", () => {
  const result = evaluate(createGraduationExample());
  assert.equal(findRule(result, "major-total").current, 73);
  assert.equal(findRule(result, "major-basic").current, 9);
  assert.equal(findRule(result, "major-career").current, 4);
  assert.equal(findRule(result, "major-required").current, 15);
});

test("자격인증 인정이 논문 인정으로 자동 전파되지 않음", () => {
  const student = createGraduationExample();
  student.separate = student.separate.filter(record => record.ruleId === "certification");
  assert.equal(findRule(evaluate(student), "certification").status, "met");
  assert.equal(findRule(evaluate(student), "thesis").status, "short");
  student.separate[0].status = "pending";
  assert.equal(findRule(evaluate(student, "plan"), "certification").status, "short");
});

test("재수강·동일코드·동일과목키 기록은 임의 합산하지 않음", () => {
  const student = createGraduationExample();
  student.courses.push({ ...student.courses[0], id: "retake" });
  const result = evaluate(student);
  assert.equal(result.credits.earned, 131);
  assert.equal(result.status, "needs_review");
  assert.equal(findRule(result, "total").status, "needs_review");
  student.courses = [{ ...plannedRequired, status: "completed", equivalenceKey: "same" }, { ...plannedRequired, id: "other", courseCode: "OTHER", equivalenceKey: "same" }];
  assert.equal(evaluate(student).credits.earned, 3);
  assert.equal(evaluate(student, "plan").credits.withPlan, 0);
});

test("중복 HEXA와 인정점수 없는 인정완료는 확인 필요", () => {
  const student = createGraduationExample();
  student.hexa.push({ ...student.hexa[0], id: "duplicate" });
  assert.equal(evaluate(student).hexa.recognized, 0);
  assert.equal(findRule(evaluate(student), "hexa").status, "needs_review");
  student.hexa = [{ id: "unknown", activityId: "unknown", title: "인정 기록", status: "recognized", expectedPoints: 30 }];
  assert.equal(evaluate(student).hexa.recognized, 0);
  assert.equal(evaluate(student).status, "needs_review");
});

test("교양 46학점 초과는 임의 차감 없이 인정 범위 확인", () => {
  const student = createGraduationExample();
  student.courses.push({ id: "extra-general", courseCode: "EXTRA", category: "general_elective", topicGroup: "과학과 기술", credits: 15, status: "completed" });
  const result = evaluate(student);
  assert.equal(findRule(result, "general-total").current, 48);
  assert.equal(findRule(result, "total").status, "needs_review");
});

test("학생 적용 범위 불일치·빈 기준은 확인 필요, 입력을 변경하지 않음", () => {
  const student = createGraduationExample();
  student.scope.admissionYear = 2025;
  const before = structuredClone(student);
  assert.equal(evaluate(student).status, "needs_review");
  assert.deepEqual(student, before);
  assert.equal(evaluateGraduation({ ...demoGraduationCriteria, rules: [] }, createGraduationExample()).status, "needs_review");
});
