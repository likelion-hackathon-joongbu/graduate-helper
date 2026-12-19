import test from "node:test";
import assert from "node:assert/strict";
import { createStudentPlan } from "./student-plan.ts";
import { parseSchoolTable } from "./graduation/table-parser.ts";
import { normalizeSchoolSnapshot } from "./graduation/school-snapshot.ts";
import { providedSchoolMarkdown } from "./graduation/provided-school-table.fixture.mjs";
import { offers } from "../data/activities.ts";
import { activityKey, parseActivityState } from "./activity-storage.ts";

const snapshot = normalizeSchoolSnapshot({ ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-19" });
const course = status => ({ id: status, courseCode: status, name: status, credits: 3, category: "major_elective", year: 2026, semester: "1", status, meetings: [{ day: "월", start: "09:00", end: "10:00", location: "고양" }] });

test("내 계획은 학교 판정의 개별 미이수 과목과 주제군 부족을 유지하며 계획 과목을 합산하지 않음", () => {
  const plan = createStudentPlan(snapshot, [course("completed"), course("planned"), course("in_progress"), course("cancelled")], [offers[0].id], []);
  assert.equal(plan.evaluation.credits.earned, 59);
  assert.ok(plan.tasks.some(task => task.title.includes("Citizens IV")));
  assert.ok(plan.tasks.some(task => task.title === "자유교양 이수 주제군" && task.detail === "1주제군 부족"));
  assert.ok(!plan.tasks.some(task => task.title === "기초교양 학점" || task.title === "핵심교양 학점"));
  assert.deepEqual(plan.activeCourses.map(item => item.id).sort(), ["in_progress", "planned"]);
  assert.equal(plan.meetings.length, 1);
  assert.equal(plan.meetings[0].title, "in_progress");
  assert.equal(plan.activities[0].id, offers[0].id);
});

test("공식 프로그램에는 출처가 있으며 신규 계정에 개인 인정 기록을 만들지 않음", () => {
  assert.ok(offers.every(offer => offer.source.verified && new URL(offer.source.url).hostname === "www.joongbu.ac.kr"));
  assert.ok(!JSON.stringify(offers).includes("시연"));
  assert.deepEqual(parseActivityState(null), { records: [], saved: [], interest: "" });
  assert.notEqual(activityKey("A"), activityKey("B"));
  const state = parseActivityState(JSON.stringify({ saved: [offers[0].id], interest: "", records: [{ id: "pending", activityId: offers[0].id, status: "pending", expectedPoints: 1 }] }));
  assert.equal(state.records[0].status, "pending");
  assert.equal(state.records[0].recognizedPoints, undefined);
  assert.throws(() => parseActivityState(JSON.stringify({ ...state, records: [{ ...state.records[0], expectedPoints: -1 }] })));
  assert.ok(createStudentPlan(null, [], [], []).tasks.some(task => task.id === "import"));
});

test("미확인 LMS 시간표는 계획에 표시하되 확정 학점에 합산하지 않고 자정 종료를 표시", () => {
  const imported = { ...course("unknown"), canvasCourseId: "123", recognitionUncertain: true,
    meetings: [{ day: "화", start: "23:10", end: "24:00", location: "", periods: [15] }] };
  const plan = createStudentPlan(snapshot, [imported], [], []);
  assert.equal(plan.activeCourses.length, 1);
  assert.match(plan.meetings[0].dateLabel, /다음 날 00:00/);
  assert.match(plan.meetings[0].detail, /이수 상태 확인 필요/);
  assert.equal(plan.evaluation.credits.earned, 59);
  assert.ok(plan.tasks.some(task => task.id === "course-review"));
});
