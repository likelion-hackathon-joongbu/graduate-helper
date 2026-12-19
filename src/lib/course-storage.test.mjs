import { test } from "node:test";
import assert from "node:assert/strict";
import { courseKey, hasLegacyCourses, importLegacyCourses, legacyCourseKey, readCourses } from "./course-storage.ts";

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
const course = (id, canvasCourseId) => ({ id, canvasCourseId, courseCode: id, name: id, meetings: [] });

test("공용 기록을 자동 귀속하지 않고 확인 후 복사하며 기존 과목과 원본을 보존", () => {
  const original = JSON.stringify([course("a", "canvas-a"), course("b", "canvas-b")]);
  const s = storage({ [legacyCourseKey]: original, [courseKey("A")]: JSON.stringify([course("existing", "canvas-a")]) });
  assert.equal(hasLegacyCourses(s), true);
  assert.deepEqual(readCourses(s, "B"), []);
  assert.equal(importLegacyCourses(s, "A"), 1);
  assert.deepEqual(readCourses(s, "A").map(c => c.id), ["existing", "b"]);
  assert.equal(s.getItem(legacyCourseKey), original);
  assert.deepEqual(readCourses(s, "B"), []);
  assert.equal(importLegacyCourses(s, "A"), 0);
});

test("손상된 기록이나 저장 실패 시 기존 데이터와 공용 원본을 변경하지 않음", () => {
  const original = JSON.stringify([course("a")]);
  const s = storage({ [legacyCourseKey]: original, [courseKey("A")]: "bad json" });
  assert.throws(() => importLegacyCourses(s, "A"));
  assert.equal(s.getItem(courseKey("A")), "bad json");
  const failing = { ...storage({ [legacyCourseKey]: original }), setItem: () => { throw new Error("quota"); } };
  assert.throws(() => importLegacyCourses(failing, "A"));
  assert.equal(failing.getItem(legacyCourseKey), original);
  assert.equal(failing.getItem(courseKey("A")), null);
});
