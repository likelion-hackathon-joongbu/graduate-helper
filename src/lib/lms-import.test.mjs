import test from "node:test";
import assert from "node:assert/strict";
import { readCanvasCourses, prepareLmsCourses } from "./lms-import.ts";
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
