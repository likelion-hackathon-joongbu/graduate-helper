import test from "node:test";
import assert from "node:assert/strict";
import { summarizeCourses, overlaps, periodTime } from "./courses.ts";

const course = (id, status, extras = {}) => ({ id, courseCode: id, name: id, credits: 3, category: "major_required", year: 2026, semester: "1", meetings: [], status, ...extras });

test("이수 상태 변경과 학점 수정은 확정·계획 합계에 반영된다", () => {
  const records = [course("A", "completed"), course("B", "in_progress", { credits: 2 }), course("C", "planned"), course("D", "failed"), course("E", "cancelled")];
  assert.deepEqual([summarizeCourses(records).earned, summarizeCourses(records).withPlan], [3, 8]);
  records[1] = { ...records[1], status: "completed", credits: 4 };
  assert.deepEqual([summarizeCourses(records).earned, summarizeCourses(records).withPlan], [7, 10]);
});

test("중복과 인정 불확실 기록을 집계에서 보류한다", () => {
  const records = [course("A", "completed"), course("B", "planned", { courseCode: "A" }), course("C", "completed", { recognitionUncertain: true }), course("D", "completed", { equivalenceKey: "same" }), course("E", "completed", { equivalenceKey: "same" })];
  const summary = summarizeCourses(records);
  assert.equal(summary.earned, 3);
  assert.equal(summary.withPlan, 0);
  assert.equal(summary.excluded.length, 5);
});

test("시간표는 같은 요일에 실제로 겹치는 시간만 충돌로 판단한다", () => {
  const a = { day: "월", start: "09:00", end: "10:00", location: "" };
  assert.equal(overlaps(a, { ...a, start: "09:30", end: "10:30" }), true);
  assert.equal(overlaps(a, { ...a, start: "10:00", end: "11:00" }), false);
  assert.equal(overlaps(a, { ...a, day: "화" }), false);
});

test("교시로 가져온 수업은 같은 요일의 겹치는 교시만 충돌로 판단한다", () => {
  const a = { day: "화", start: "", end: "", location: "", periods: [1, 2] };
  assert.equal(overlaps(a, { ...a, periods: [2, 3] }), true);
  assert.equal(overlaps(a, { ...a, periods: [3, 4] }), false);
  assert.equal(overlaps(a, { ...a, day: "수" }), false);
  assert.equal(overlaps(a, { day: "화", start: "09:10", end: "10:00", location: "" }), true);
  assert.equal(overlaps(a, { day: "화", start: "10:00", end: "10:10", location: "" }), false);
  assert.deepEqual(periodTime(15), { start: "23:10", end: "24:00" });
  const late = { day: "화", start: "23:10", end: "24:00", location: "", periods: [15] };
  assert.equal(overlaps(late, { day: "화", start: "23:40", end: "23:50", location: "" }), true);
  assert.equal(overlaps(late, { day: "수", start: "00:00", end: "00:30", location: "" }), false);
});
