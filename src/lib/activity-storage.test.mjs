import test from "node:test";
import assert from "node:assert/strict";
import { parseActivityState, getArchivedActivities } from "./activity-storage.ts";
import { createStudentPlan } from "./student-plan.ts";
import { offers } from "../data/activities.ts";

test("현재 목록에서 빠진 참여 기록과 관심 저장 ID를 반복 저장해도 보존", () => {
  const original = { saved: ["retired-program", "saved-only", offers[0].id], interest: "",
    records: [{ id: "history-1", activityId: "retired-program", title: "종료된 프로그램", status: "pending", expectedPoints: 3 },
      { id: "active-1", activityId: offers[0].id, title: offers[0].title, status: "recognized", recognizedPoints: 1 }] };
  const loaded = parseActivityState(JSON.stringify(original));
  assert.deepEqual(loaded, original);
  assert.deepEqual(parseActivityState(JSON.stringify({ ...loaded, interest: "글로벌마인드" })).saved, original.saved);
  assert.deepEqual(parseActivityState(JSON.stringify(loaded)).records, original.records);
  const archived = getArchivedActivities(loaded.saved, loaded.records);
  assert.equal(archived.length, 2);
  assert.equal(archived[0].title, "종료된 프로그램");
  assert.equal(archived[1].title, "이전 관심 활동 (saved-only)");
  assert.equal(createStudentPlan(null, [], loaded.saved, loaded.records).archivedActivities.length, 2);
});

test("프로그램명 교정은 기존 활동 ID와 저장·참여 기록 연결을 유지", () => {
  const state = parseActivityState(JSON.stringify({ saved: ["jb-local-project"], interest: "",
    records: [{ id: "local", activityId: "jb-local-project", title: "JB지역사랑프로젝트 경진대회", status: "recognized", recognizedPoints: 6 }] }));
  assert.equal(state.records[0].title, "JB지역혁신프로젝트 경진대회");
  assert.equal(state.records[0].activityId, "jb-local-project");
  assert.deepEqual(state.saved, ["jb-local-project"]);
  assert.deepEqual(getArchivedActivities(state.saved, state.records), []);
});
