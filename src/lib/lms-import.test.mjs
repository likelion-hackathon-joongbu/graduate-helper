import test from "node:test";
import assert from "node:assert/strict";
import { inferCurrentCanvasTerm, inferSingleCanvasTerm, readCanvasCourses, prepareLmsCourses, mergeLmsCourses } from "./lms-import.ts";
import { summarizeCourses } from "./courses.ts";

const raw = [{ id: "123", name: " 자료구조 ", code: "CS101", termId: "10", termName: "2026 1학기" }];

test("가져온 과목은 알 수 없는 학점과 이수구분으로 보류된다", () => {
  const items = readCanvasCourses(raw);
  const added = prepareLmsCourses([], items, 2026, "1", () => "record-1");
  assert.equal(added[0].name, "자료구조");
  assert.equal(added[0].credits, null);
  assert.equal(added[0].category, null);
  assert.equal(added[0].status, "in_progress");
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
  assert.equal(course.status, "in_progress");
  assert.equal(summarizeCourses([course]).withPlan, 0);
});

test("잘못된 요일·시간이나 과도한 수업 시간 목록은 거부한다", () => {
  const example = { day: "월", start: "09:00", end: "10:30", location: "" };
  for (const meeting of [{ ...example, day: "평일" }, { ...example, start: "25:00" }, { ...example, end: "08:00" }, { ...example, start: "9:00" }]) {
    assert.throws(() => readCanvasCourses([{ ...raw[0], meetings: [meeting] }]));
  }
  assert.throws(() => readCanvasCourses([{ ...raw[0], meetings: Array(15).fill(example) }]));
});

test("LMS 교시를 학교 시간으로 변환하고, 재가져오기에서 비어 있는 시간표만 채운다", () => {
  const meeting = { day: "화", start: "", end: "", location: "", periods: [1, 2] };
  const items = readCanvasCourses([{ ...raw[0], meetings: [meeting] }]);
  const [old] = prepareLmsCourses([], readCanvasCourses(raw), 2026, "1", () => "old");
  old.credits = 3; old.status = "in_progress";
  const result = mergeLmsCourses([old], items, 2026, "1", () => "new");
  assert.equal(result.added, 0);
  assert.equal(result.updated, 1);
  assert.deepEqual(result.courses[0].meetings, [{ ...meeting, start: "09:10", end: "11:00" }]);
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

test("계획서 학점과 이수구분은 가져오되 이수 여부 확인 전까지 학점에 합산하지 않는다", () => {
  const syllabus = { name: "보안알고리즘", code: "62139-01", credits: 3, category: "전공필수", instructor: "홍교수", overview: "수업 개요" };
  const [item] = readCanvasCourses([{ ...raw[0], syllabus }]);
  const [course] = prepareLmsCourses([], [item], 2026, "1", () => "record-1");
  assert.equal(course.name, "보안알고리즘");
  assert.equal(course.courseCode, "62139-01");
  assert.equal(course.credits, 3);
  assert.equal(course.category, "major_required");
  assert.deepEqual(course.syllabusDetails, { instructor: "홍교수", overview: "수업 개요", categoryLabel: "전공필수", courseName: "보안알고리즘", courseCode: "62139-01" });
  assert.equal(course.status, "in_progress");
  assert.equal(course.recognitionUncertain, true);
  assert.equal(summarizeCourses([course]).withPlan, 0);
});

test("재가져오기에서 사용자 입력은 보존하고 빈 학사 정보를 채울 때는 다시 확인하도록 보류한다", () => {
  const info = { name: "계획서 과목명", code: "62139-01", credits: 3, category: "전공필수", instructor: "홍교수", overview: "개요" };
  const [old] = prepareLmsCourses([], readCanvasCourses(raw), 2026, "1", () => "old");
  old.status = "completed"; old.recognitionUncertain = false;
  const items = readCanvasCourses([{ ...raw[0], syllabus: info }]);
  const updated = mergeLmsCourses([old], items, 2026, "1", () => "new").courses[0];
  assert.equal(updated.name, old.name);
  assert.equal(updated.courseCode, "62139-01");
  assert.equal(updated.credits, 3);
  assert.equal(updated.category, "major_required");
  assert.equal(updated.recognitionUncertain, true);
  assert.equal(summarizeCourses([updated]).earned, 0);
  const edited = { ...old, courseCode: "내가수정한코드", credits: 4, category: "major_elective", syllabusDetails: { instructor: "직접 확인한 교수", overview: "내 기록", categoryLabel: "기존 구분", courseName: "기존 이름", courseCode: "기존 코드" } };
  const preserved = mergeLmsCourses([edited], items, 2026, "1", () => "new");
  assert.equal(preserved.codeConflicts, 1);
  assert.equal(preserved.courses[0].courseCode, "내가수정한코드");
  assert.equal(preserved.courses[0].credits, 4);
  assert.equal(preserved.courses[0].syllabusDetails.overview, "내 기록");
  assert.equal(preserved.courses[0].syllabusDetails.courseCode, "62139-01");
});

test("수업 교시가 비연속이면 실제 수업 시간만 별도 표시한다", () => {
  const meetings = [{ day: "화", start: "", end: "", location: "101호", periods: [1, 3, 4] }];
  const [item] = readCanvasCourses([{ ...raw[0], meetings }]);
  assert.deepEqual(item.meetings, [
    { day: "화", start: "09:10", end: "10:00", location: "101호", periods: [1] },
    { day: "화", start: "11:10", end: "13:00", location: "101호", periods: [3, 4] },
  ]);
  const [late] = readCanvasCourses([{ ...raw[0], meetings: [{ ...meetings[0], periods: [15] }] }]);
  assert.deepEqual(late.meetings[0], { day: "화", start: "23:10", end: "24:00", location: "101호", periods: [15] });
});

test("이전에 저장한 교시만 있는 시간표를 자동으로 채우되 직접 수정한 시간은 유지한다", () => {
  const oldMeeting = { day: "화", start: "", end: "", location: "기존 강의실", periods: [1, 2] };
  const [old] = prepareLmsCourses([], readCanvasCourses(raw), 2026, "1", () => "old");
  old.meetings = [oldMeeting];
  const items = readCanvasCourses([{ ...raw[0], meetings: [{ ...oldMeeting, location: "" }] }]);
  const updated = mergeLmsCourses([old], items, 2026, "1", () => "new");
  assert.deepEqual(updated.courses[0].meetings, [{ ...oldMeeting, start: "09:10", end: "11:00" }]);
  const manual = { ...old, meetings: [{ ...oldMeeting, start: "09:30", end: "10:50" }] };
  assert.deepEqual(mergeLmsCourses([manual], items, 2026, "1", () => "new").courses[0].meetings, manual.meetings);
});

test("학기와 연도가 명확한 단일 학기만 자동으로 선택한다", () => {
  const one = readCanvasCourses([{ ...raw[0], termName: "2026년 2학기" }]);
  assert.deepEqual(inferSingleCanvasTerm(one), { termId: "10", year: 2026, semester: "2" });
  assert.deepEqual(inferSingleCanvasTerm(readCanvasCourses([{ ...raw[0], termName: "2026-1" }])), { termId: "10", year: 2026, semester: "1" });
  assert.equal(inferSingleCanvasTerm(readCanvasCourses([{ ...raw[0], termName: "1학기" }])), null);
  assert.equal(inferSingleCanvasTerm(readCanvasCourses([{ ...raw[0], termName: "2026년 1학기" }, { ...raw[0], id: "124", termId: "11", termName: "2026년 2학기" }])), null);
  assert.equal(inferSingleCanvasTerm(readCanvasCourses([{ ...raw[0], termId: "unknown", termName: "2026년 1학기" }])), null);
});

test("학기 날짜가 명확할 때만 여러 학기에서 현재 학기를 자동 선택한다", () => {
  const first = { ...raw[0], termName: "2026년 1학기", termStart: "2026-03-01T00:00:00Z", termEnd: "2026-08-31T23:59:59Z" };
  const second = { ...raw[0], id: "124", termId: "11", termName: "2026년 2학기", termStart: "2026-09-01T00:00:00Z", termEnd: "2027-02-28T23:59:59Z" };
  const now = Date.parse("2026-10-01T00:00:00Z");
  assert.deepEqual(inferCurrentCanvasTerm(readCanvasCourses([first, second]), now), { termId: "11", year: 2026, semester: "2" });
  assert.equal(inferCurrentCanvasTerm(readCanvasCourses([first, { ...second, termEnd: "" }]), now), null);
  assert.equal(inferCurrentCanvasTerm(readCanvasCourses([{ ...first, termEnd: "2026-12-01T00:00:00Z" }, second]), now), null);
  assert.equal(inferCurrentCanvasTerm(readCanvasCourses([first]), now), null);
  assert.equal(inferCurrentCanvasTerm(readCanvasCourses([first, { ...second, termId: "unknown" }]), now), null);
  assert.deepEqual(inferCurrentCanvasTerm(readCanvasCourses([{ ...first, termStart: "", termEnd: "" }]), now), { termId: "10", year: 2026, semester: "1" });
});

test("알 수 없는 이수구분은 임의 분류하지 않고 원본 표기를 보관한다", () => {
  const syllabus = { name: "", code: "", credits: 2, category: "새로운 이수구분", instructor: "", overview: "" };
  const [item] = readCanvasCourses([{ ...raw[0], syllabus }]);
  const [course] = prepareLmsCourses([], [item], 2026, "1", () => "record-1");
  assert.equal(course.category, null);
  assert.equal(course.syllabusDetails.categoryLabel, "새로운 이수구분");
  assert.throws(() => readCanvasCourses([{ ...raw[0], syllabus: { ...syllabus, credits: -1 } }]));
  assert.throws(() => readCanvasCourses([{ ...raw[0], syllabus: { ...syllabus, overview: "x".repeat(3001) } }]));
});

test("다시 가져온 미확인 과목은 수강 중으로 바꾸고 사용자가 정한 이수 상태는 보존", () => {
  const items = readCanvasCourses(raw);
  const [course] = prepareLmsCourses([], items, 2026, "1", () => "existing");
  const legacy = { ...course, status: "unknown" };
  const updated = mergeLmsCourses([legacy], items, 2026, "1", () => "unused");
  assert.equal(updated.courses[0].status, "in_progress");
  assert.equal(updated.added, 0);
  assert.equal(updated.updated, 1);
  for (const status of ["completed", "planned", "cancelled", "failed"]) {
    assert.equal(mergeLmsCourses([{ ...course, status }], items, 2026, "1", () => "unused").courses[0].status, status);
  }
});
