import test from "node:test";
import assert from "node:assert/strict";
import { readCanvasCourses, prepareLmsCourses, mergeLmsCourses } from "./lms-import.ts";
import { summarizeCourses } from "./courses.ts";

const raw = [{ id: "123", name: " 자료구조 ", code: "CS101", termId: "10", termName: "2026 1학기" }];

test("가져온 과목은 알 수 없는 학점과 이수구분으로 보류된다", () => {
  const items = readCanvasCourses(raw);
  const added = prepareLmsCourses([], items, 2026, "1", () => "record-1");
  assert.equal(added[0].name, "자료구조");
  assert.equal(added[0].credits, null);
  assert.equal(added[0].category, null);
  assert.equal(added[0].status, "unknown");
  assert.equal(summarizeCourses(added).excluded.length, 1);
  assert.equal(summarizeCourses(added).withPlan, 0);
});

test("반복 가져오기는 이미 저장된 같은 Canvas 과목을 덮어쓰지 않는다", () => {
  const items = readCanvasCourses([...raw, ...raw]);
  assert.equal(items.length, 1);
  const existing = prepareLmsCourses([], items, 2026, "1", () => "record-1");
  existing[0].credits = 3;
  assert.deepEqual(prepareLmsCourses(existing, items, 2026, "1", () => "record-2"), []);
  assert.equal(existing[0].credits, 3);
});

test("잘못된 확장 프로그램 응답은 저장하지 않는다", () => {
  assert.throws(() => readCanvasCourses([{ ...raw[0], id: "not-a-canvas-id" }]));
  assert.throws(() => readCanvasCourses({ courses: raw }));
});

test("검증된 요일과 수업 시간을 복사하고 이수 학점은 확인 전까지 보류", () => {
  const meetings = [{ day: "월", start: "09:00", end: "10:30", location: "101호" }];
  const items = readCanvasCourses([{ ...raw[0], meetings }]);
  const [course] = prepareLmsCourses([], items, 2026, "1", () => "record-1");
  assert.deepEqual(course.meetings, meetings);
  assert.notEqual(course.meetings[0], items[0].meetings[0]);
  assert.equal(course.status, "unknown");
  assert.equal(summarizeCourses([course]).withPlan, 0);
});

test("잘못된 요일·시간이나 과도한 수업 시간 목록은 거부한다", () => {
  const example = { day: "월", start: "09:00", end: "10:30", location: "" };
  for (const meeting of [{ ...example, day: "평일" }, { ...example, start: "25:00" }, { ...example, end: "08:00" }, { ...example, start: "9:00" }]) {
    assert.throws(() => readCanvasCourses([{ ...raw[0], meetings: [meeting] }]));
  }
  assert.throws(() => readCanvasCourses([{ ...raw[0], meetings: Array(15).fill(example) }]));
});

test("LMS 교시는 시각을 추측하지 않고 저장하고, 재가져오기에서 비어 있는 시간표만 채운다", () => {
  const meeting = { day: "화", start: "", end: "", location: "", periods: [1, 2] };
  const items = readCanvasCourses([{ ...raw[0], meetings: [meeting] }]);
  const [old] = prepareLmsCourses([], readCanvasCourses(raw), 2026, "1", () => "old");
  old.credits = 3; old.status = "in_progress";
  const result = mergeLmsCourses([old], items, 2026, "1", () => "new");
  assert.equal(result.added, 0);
  assert.equal(result.updated, 1);
  assert.deepEqual(result.courses[0].meetings, [meeting]);
  assert.equal(result.courses[0].credits, 3);
  assert.deepEqual(old.meetings, []);
  const existingTime = { ...old, meetings: [{ day: "수", start: "10:00", end: "11:00", location: "직접 입력" }] };
  const again = mergeLmsCourses([existingTime], items, 2026, "1", () => "new");
  assert.equal(again.updated, 0);
  assert.deepEqual(again.courses[0].meetings, existingTime.meetings);
  assert.equal(mergeLmsCourses([old], items, 2025, "2", () => "new").updated, 0);
});

test("교시 정보가 불완전하거나 숫자 범위가 잘못되면 거부한다", () => {
  const meeting = { day: "화", start: "", end: "", location: "", periods: [1, 2] };
  for (const value of [{ ...meeting, periods: [0] }, { ...meeting, periods: [1, 1] }, { ...meeting, periods: [] }, { ...meeting, start: "09:10" }]) {
    assert.throws(() => readCanvasCourses([{ ...raw[0], meetings: [value] }]));
  }
});
