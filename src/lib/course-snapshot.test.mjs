import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import ts from "typescript";
import { readFile } from "node:fs/promises";
import { normalizeCourses, readCourseSnapshot } from "./course-snapshot.ts";

const course = { id: "record-1", courseCode: "DUP", name: "학교 과목", credits: null, category: null, status: "unknown", year: 2026, semester: "2", meetings: [{ day: "화", start: "23:10", end: "24:00", location: "101호", periods: [15] }], syllabusDetails: { instructor: "교수", overview: "계획서", categoryLabel: "미확인", courseCode: "DUP", courseName: "학교 과목" } };
test("서버 저장 정규화는 선택 정보·미확인 값·중복 코드·자정·교시를 보존하고 허용 외 필드를 제거", () => {
  const normalized = normalizeCourses([{ ...course, token: "exclude", meetings: [{ ...course.meetings[0], html: "exclude" }] }, { ...course, id: "record-2", meetings: [{ day: "월", start: "", end: "", location: "", periods: [1, 2] }] }]);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].credits, null);
  assert.equal(normalized[0].status, "unknown");
  assert.equal(normalized[0].meetings[0].end, "24:00");
  assert.deepEqual(normalized[0].syllabusDetails, course.syllabusDetails);
  assert.equal("token" in normalized[0], false);
  assert.equal("html" in normalized[0].meetings[0], false);
  assert.deepEqual(normalizeCourses([]), []);
  assert.throws(() => normalizeCourses([course, course]));
  assert.throws(() => normalizeCourses([{ ...course, credits: NaN }]));
  assert.throws(() => normalizeCourses([{ ...course, status: "saved" }]));
  assert.throws(() => readCourseSnapshot({ courses: [], revision: -1, updatedAt: null }));
});

async function routes(userId = "A") {
  let row = null;
  let failRead = false;
  let failWrite = false;
  const writes = [];
  const client = { auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null }, error: null }) }, from(table) {
    assert.equal(table, "course_snapshots");
    let operation = "read", value, filters = [];
    const query = {
      select() { return query; }, eq(key, value) { filters.push([key, value]); return query; },
      insert(input) { operation = "insert"; value = input; return query; },
      update(input) { operation = "update"; value = input; return query; },
      async maybeSingle() {
        if (operation === "read") return { data: row, error: failRead ? { code: "network" } : null };
        writes.push({ operation, value, filters });
        if (failWrite) return { data: null, error: { code: "network" } };
        if (operation === "insert" && row) return { data: null, error: { code: "23505" } };
        if (operation === "update" && !filters.some(([key, value]) => key === "revision" && value === row?.revision)) return { data: null, error: null };
        row = { courses: value.courses, revision: value.revision ?? 1, updated_at: "2026-12-20T00:00:00Z" };
        return { data: row, error: null };
      },
    };
    return query;
  } };
  const source = await readFile(new URL("../app/api/courses/snapshot/route.ts", import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(output, { exports, Response, URL, Date, require(path) {
    if (path.endsWith("/supabase/server")) return { createSupabaseServerClient: async () => client };
    if (path.endsWith("/course-snapshot")) return { normalizeCourses };
    throw new Error(path);
  } });
  return { ...exports, writes, get row() { return row; }, setRow(value) { row = value; }, failRead() { failRead = true; }, failWrite() { failWrite = true; } };
}
const request = (expectedRevision, courses = [course], accountId = "A", origin = "http://localhost:3000") => new Request("http://localhost:3000/api/courses/snapshot", { method: "PUT", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify({ accountId, expectedRevision, courses }) });
test("계정 인증 조회·최초 등록·CAS 수정·빈 목록 삭제는 동일 테이블과 revision 계약을 사용", async () => {
  const api = await routes();
  assert.equal((await (await api.GET()).json()).snapshot.revision, null);
  assert.equal((await api.PUT(request(null))).status, 200);
  assert.equal(api.row.revision, 1);
  assert.equal((await api.PUT(request(1, []))).status, 200);
  assert.equal(api.row.revision, 2);
  assert.deepEqual(api.row.courses, []);
  assert.deepEqual(Array.from(api.writes[1].filters, item => Array.from(item)), [["user_id", "A"], ["revision", 1]]);
});
test("최초 등록 경쟁과 stale revision은 최신 목록을 반환하고 자동 덮어쓰기하지 않음", async () => {
  const api = await routes();
  await api.PUT(request(null));
  assert.equal((await api.PUT(request(null, []))).status, 409);
  assert.equal((await api.PUT(request(8, []))).status, 409);
  assert.equal(api.row.courses.length, 1);
  assert.equal(api.row.revision, 1);
});
test("익명·다른 계정·교차 출처·잘못된 입력·저장소 오류는 성공이나 빈 현황으로 취급하지 않음", async () => {
  const anonymous = await routes(null);
  assert.equal((await anonymous.GET()).status, 401);
  assert.equal((await anonymous.PUT(request(null))).status, 401);
  const api = await routes();
  assert.equal((await api.PUT(request(null, [], "B"))).status, 400);
  assert.equal((await api.PUT(request(null, [], "A", "https://other.example"))).status, 403);
  assert.equal((await api.PUT(request(-1))).status, 400);
  assert.equal((await api.PUT(request(null, [{ ...course, credits: -1 }]))).status, 400);
  assert.equal(api.writes.length, 0);
  api.failRead(); assert.equal((await api.GET()).status, 503);
  api.failWrite(); assert.equal((await api.PUT(request(null))).status, 503);
});
