import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const canvasSource = await readFile(new URL("../../extension/lms/canvas.js", import.meta.url), "utf8");
const backgroundSource = await readFile(new URL("../../extension/lms/background.js", import.meta.url), "utf8");

function loadCanvas(fetch) {
  let listener;
  const chrome = { runtime: { id: "extension-id", onMessage: { addListener: callback => { listener = callback; } } } };
  vm.runInNewContext(canvasSource, { chrome, fetch, URL, location: { origin: "https://ccanvas.joongbu.ac.kr" } });
  return () => new Promise(resolve => listener({ type: "READ_CANVAS_COURSES" }, { id: "extension-id" }, resolve));
}

test("Canvas 페이지를 끝까지 읽고 요청된 과목 기본 정보만 전달한다", async () => {
  const requests = [];
  const read = loadCanvas(async (url, options) => {
    requests.push({ url, options });
    if (requests.length === 1) return new Response(JSON.stringify([{ id: 1, name: "자료구조", course_code: "C1", term: { id: 10, name: "1학기" }, secret: "성적 등 불필요한 정보" }]), { headers: { "Content-Type": "application/json", Link: '<https://ccanvas.joongbu.ac.kr/api/v1/courses?page=2>; rel="next"' } });
    return new Response(JSON.stringify([{ id: 2, name: "컴퓨터구조", enrollment_term_id: 11 }]), { headers: { "Content-Type": "application/json" } });
  });
  const result = await read();
  assert.equal(result.ok, true);
  assert.equal(requests.length, 2);
  assert(requests.every(r => new URL(r.url).pathname === "/api/v1/courses" && r.options.credentials === "same-origin"));
  assert.equal(result.courses.length, 2);
  assert.deepEqual(Object.keys(result.courses[0]).sort(), ["code", "id", "name", "termId", "termName"]);
  assert.equal(result.courses[1].termName, "학기 정보 없음");
});

test("로그인 만료와 다른 도메인으로 이동하는 페이지는 실패로 알린다", async () => {
  const expired = await loadCanvas(async () => new Response("", { status: 401 }))();
  assert.equal(expired.ok, false);
  assert.match(expired.error, /로그인/);
  let calls = 0;
  const invalid = await loadCanvas(async () => {
    calls++;
    return new Response("[]", { headers: { "Content-Type": "application/json", Link: '<https://example.test/api/v1/courses?page=2>; rel="next"' } });
  })();
  assert.equal(invalid.ok, false);
  assert.equal(calls, 1);
});

test("확장 프로그램은 로컬 과목 화면에서 온 요청만 Canvas로 전달한다", async () => {
  let listener;
  let queries = 0;
  const chrome = { runtime: { id: "extension-id", onMessage: { addListener: callback => { listener = callback; } } },
    tabs: { query: async () => { queries++; return [{ id: 5, status: "complete" }]; }, sendMessage: async () => ({ ok: true, courses: [] }) } };
  vm.runInNewContext(backgroundSource, { chrome, URL });
  const send = (url) => new Promise(resolve => listener({ type: "GET_CANVAS_COURSES", requestId: "12345678-1234-1234-1234-123456789012" }, { id: "extension-id", tab: { id: 1 }, url }, resolve));
  assert.equal((await send("https://example.test/courses")).ok, false);
  assert.equal((await send("http://localhost:3001/courses")).ok, false);
  assert.equal(queries, 0);
  assert.equal((await send("http://localhost:3000/courses")).ok, true);
  assert.equal(queries, 1);
});

test("Canvas 탭 검색이 비어도 임시 탭으로 읽고 자신이 연 탭만 닫는다", async () => {
  let listener;
  const removed = [];
  let attempts = 0;
  const chrome = { runtime: { id: "extension-id", onMessage: { addListener: callback => { listener = callback; } } },
    tabs: {
      query: async () => [],
      create: async input => { assert.equal(input.url, "https://ccanvas.joongbu.ac.kr/"); assert.equal(input.active, false); return { id: 7 }; },
      sendMessage: async () => { if (++attempts < 2) throw new Error("not ready"); return { ok: true, courses: [{ id: "1" }] }; },
      remove: async id => { removed.push(id); },
    } };
  vm.runInNewContext(backgroundSource, { chrome, URL, setTimeout: callback => callback() });
  const result = await new Promise(resolve => listener({ type: "GET_CANVAS_COURSES", requestId: "12345678-1234-1234-1234-123456789012" },
    { id: "extension-id", tab: { id: 1 }, url: "http://localhost:3000/courses" }, resolve));
  assert.equal(result.ok, true);
  assert.equal(attempts, 2);
  assert.deepEqual(removed, [7]);
});

test("로딩 중인 Canvas 탭도 사용할 수 있다", async () => {
  let listener;
  const chrome = { runtime: { id: "extension-id", onMessage: { addListener: callback => { listener = callback; } } },
    tabs: { query: async () => [{ id: 9, status: "loading" }], sendMessage: async id => ({ ok: id === 9, courses: [] }) } };
  vm.runInNewContext(backgroundSource, { chrome, URL });
  const result = await new Promise(resolve => listener({ type: "GET_CANVAS_COURSES", requestId: "12345678-1234-1234-1234-123456789012" },
    { id: "extension-id", tab: { id: 1 }, url: "http://localhost:3000/courses" }, resolve));
  assert.equal(result.ok, true);
});
