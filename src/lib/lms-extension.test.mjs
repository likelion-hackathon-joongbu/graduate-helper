import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { JSDOM } from "jsdom";

const canvasSource = await readFile(new URL("../../extension/lms/canvas.js", import.meta.url), "utf8");
const backgroundSource = await readFile(new URL("../../extension/lms/background.js", import.meta.url), "utf8");
const dashboardSource = await readFile(new URL("../../extension/lms/dashboard.js", import.meta.url), "utf8");
const manifest = JSON.parse(await readFile(new URL("../../extension/lms/manifest.json", import.meta.url), "utf8"));
const productionOrigin = "https://gradhelper.vercel.app";

test("콘텐츠 스크립트는 기존 로컬 주소와 지정된 운영 도메인에서만 실행된다", () => {
  assert.deepEqual(manifest.content_scripts.find(script => script.js.includes("dashboard.js")).matches,
    ["http://localhost/*", "http://127.0.0.1/*", `${productionOrigin}/*`]);
  assert.deepEqual(manifest.host_permissions, ["https://ccanvas.joongbu.ac.kr/*"]);
});


function loadCanvas(fetch, pageFetch = async () => new Response("", { status: 404 })) {
  let listener;
  const chrome = { runtime: { id: "extension-id", onMessage: { addListener: callback => { listener = callback; } } } };
  const { document } = new JSDOM("<!doctype html><html><body></body></html>").window;
  const fetchByPath = (url, options) => /^\/courses\/\d+\/assignments\/syllabus$/.test(new URL(url).pathname) ? pageFetch(url, options) : fetch(url, options);
  vm.runInNewContext(canvasSource, { chrome, fetch: fetchByPath, URL, document, AbortController, setTimeout, clearTimeout, location: { origin: "https://ccanvas.joongbu.ac.kr" } });
  return () => new Promise(resolve => listener({ type: "READ_CANVAS_COURSES" }, { id: "extension-id" }, resolve));
}

test("Canvas 페이지를 끝까지 읽고 요청된 과목 기본 정보만 전달한다", async () => {
  const requests = [];
  const read = loadCanvas(async (url, options) => {
    requests.push({ url, options });
    if (requests.length === 1) return new Response(JSON.stringify([{ id: 1, name: "자료구조", course_code: "C1", term: { id: 10, name: "1학기", start_at: "2026-03-01T00:00:00Z", end_at: "2026-08-31T00:00:00Z" }, secret: "성적 등 불필요한 정보" }]), { headers: { "Content-Type": "application/json", Link: '<https://ccanvas.joongbu.ac.kr/api/v1/courses?page=2>; rel="next"' } });
    return new Response(JSON.stringify([{ id: 2, name: "컴퓨터구조", enrollment_term_id: 11 }]), { headers: { "Content-Type": "application/json" } });
  });
  const result = await read();
  assert.equal(result.ok, true);
  assert.equal(requests.length, 2);
  assert(requests.every(r => new URL(r.url).pathname === "/api/v1/courses" && r.options.credentials === "same-origin"));
  assert.equal(result.courses.length, 2);
  assert.deepEqual(Object.keys(result.courses[0]).sort(), ["code", "id", "meetings", "name", "syllabus", "termEnd", "termId", "termName", "termStart"]);
  assert.equal(result.courses[0].termStart, "2026-03-01T00:00:00Z");
  assert.equal(result.courses[1].termName, "학기 정보 없음");
});

test("API에 계획서 정보가 없으면 로그인된 과목의 수업계획서 페이지에서 읽는다", async () => {
  const page = `<html><body><table><tr><td>교과목코드</td><td>62139-01</td><td>수업시간</td><td>화(6,7)수(7,8)</td></tr></table></body></html>`;
  const paths = [];
  const read = loadCanvas(async () => new Response(JSON.stringify([{ id: 1, name: "보안알고리즘" }, { id: 2, name: "조회 불가" }]), { headers: { "Content-Type": "application/json" } }), async (url, options) => {
    paths.push(new URL(url).pathname);
    assert.equal(options.credentials, "same-origin");
    assert.equal(options.redirect, "error");
    return new URL(url).pathname.includes("/1/") ? new Response(page, { headers: { "Content-Type": "text/html" } }) : new Response("", { status: 403 });
  });
  const result = await read();
  assert.equal(result.ok, true);
  assert.deepEqual(paths.sort(), ["/courses/1/assignments/syllabus", "/courses/2/assignments/syllabus"]);
  assert.equal(result.courses[0].syllabus.code, "62139-01");
  assert.deepEqual(JSON.parse(JSON.stringify(result.courses[0].meetings)), [
    { day: "화", start: "", end: "", location: "", periods: [6, 7] },
    { day: "수", start: "", end: "", location: "", periods: [7, 8] },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(result.courses[1].meetings)), []);
});

test("강의계획서의 수업시간만 교시로 읽고 상담시간과 원문은 전달하지 않는다", async () => {
  const html = `<table><tr><th>상담시간</th><td>수요일 1:10시</td><th>수업시간</th><td>화(1,2)</td><th>이수구분</th><td>기초교양</td></tr></table>`;
  let requested;
  const read = loadCanvas(async url => {
    requested = new URL(url);
    return new Response(JSON.stringify([{ id: 1, name: "English", term: { id: 10 }, syllabus_body: html }]), { headers: { "Content-Type": "application/json" } });
  });
  const result = await read();
  assert.equal(result.ok, true);
  assert.ok(requested.searchParams.getAll("include[]").includes("syllabus_body"));
  assert.deepEqual(JSON.parse(JSON.stringify(result.courses[0].meetings)), [{ day: "화", start: "", end: "", location: "", periods: [1, 2] }]);
  assert.equal("syllabus_body" in result.courses[0], false);
  assert.equal(result.courses[0].syllabus.category, "기초교양");
  assert.doesNotMatch(JSON.stringify(result), /상담시간|1:10시/);
});

test("수업계획서에서 지정한 기본 정보와 수업 개요만 추출한다", async () => {
  const html = `<table>
    <tr><td>교과목명</td><td>보안알고리즘</td><td>교과목코드</td><td>62139-01</td><td>학점(시수)</td><td>3 ( 2 / 2 )</td></tr>
    <tr><td>담당교수명</td><td>홍교수</td><td>소속 학과</td><td>정보보호</td><td>연구실</td><td>비공개전화번호</td></tr>
    <tr><td>상담시간</td><td>수 5,6</td><td>수업시간</td><td>화(6,7)수(7,8)</td><td>이수구분</td><td>전공필수</td></tr>
    </table><h2>1. 수업 개요 및 목표</h2><table><tr><td>알고리즘 문제 해결 능력을 기릅니다.</td></tr></table><h2>2. 교수학습 유형 및 방법</h2><p>다른 내용</p>`;
  const read = loadCanvas(async () => new Response(JSON.stringify([{ id: 1, name: "Canvas 과목", term: { id: 10 }, syllabus_body: html }]), { headers: { "Content-Type": "application/json" } }));
  const result = await read();
  assert.deepEqual(JSON.parse(JSON.stringify(result.courses[0].syllabus)), { name: "보안알고리즘", code: "62139-01", credits: 3, category: "전공필수", instructor: "홍교수", overview: "알고리즘 문제 해결 능력을 기릅니다." });
  assert.deepEqual(JSON.parse(JSON.stringify(result.courses[0].meetings)), [
    { day: "화", start: "", end: "", location: "", periods: [6, 7] },
    { day: "수", start: "", end: "", location: "", periods: [7, 8] },
  ]);
  assert.doesNotMatch(JSON.stringify(result), /비공개전화번호|상담시간|다른 내용/);
});

test("모호한 학점 또는 중복된 상충 항목은 추측하지 않는다", async () => {
  const html = `<table><tr><td>학점(시수)</td><td>3 또는 4</td><td>이수구분</td><td>전공필수</td></tr><tr><td>이수구분</td><td>전공선택</td></tr></table>`;
  const result = await loadCanvas(async () => new Response(JSON.stringify([{ id: 1, name: "과목", syllabus_body: html }]), { headers: { "Content-Type": "application/json" } }))();
  assert.equal(result.courses[0].syllabus.credits, null);
  assert.equal(result.courses[0].syllabus.category, "");
});

test("수업시간이 없거나 일부만 해석되는 경우에는 교시를 추측하지 않는다", async () => {
  const values = ["화(1,2) / 목 3교시", "화(0,2)", "미정"];
  const data = values.map((value, index) => ({ id: index + 1, name: `과목 ${index}`, syllabus_body: `<table><tr><td>수업시간</td><td>${value}</td></tr></table>` }));
  const result = await loadCanvas(async () => new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } }))();
  assert.equal(result.ok, true);
  assert.ok(result.courses.every(course => course.meetings.length === 0));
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

test("확장 프로그램은 로컬 및 지정된 운영 주소의 요청만 Canvas로 전달한다", async () => {
  let listener;
  let queries = 0;
  const chrome = { runtime: { id: "extension-id", onMessage: { addListener: callback => { listener = callback; } } },
    tabs: { query: async () => { queries++; return [{ id: 5, status: "complete" }]; }, sendMessage: async () => ({ ok: true, courses: [] }) } };
  vm.runInNewContext(backgroundSource, { chrome, URL });
  const send = (url, frameId = 0) => new Promise(resolve => listener({ type: "GET_CANVAS_COURSES", requestId: "12345678-1234-1234-1234-123456789012" }, { id: "extension-id", tab: { id: 1 }, frameId, url }, resolve));
  assert.equal((await send("https://example.test/courses")).ok, false);
  assert.equal((await send("http://localhost:3001/courses")).ok, false);
  assert.equal((await send("http://gradhelper.vercel.app/courses")).ok, false);
  assert.equal((await send("https://gradhelper-preview.vercel.app/courses")).ok, false);
  assert.equal((await send("https://gradhelper.vercel.app:444/courses")).ok, false);
  assert.equal((await send(`${productionOrigin}/courses`, 1)).ok, false);
  assert.equal((await send("http://localhost:3000/courses", 1)).ok, false);
  assert.equal(queries, 0);
  assert.equal((await send("http://localhost:3000/courses")).ok, true);
  assert.equal((await send("http://localhost:3000/dashboard")).ok, true);
  assert.equal((await send(`${productionOrigin}/courses`)).ok, true);
  assert.equal(queries, 3);
});

test("홈에서 수강 화면으로 이동한 뒤에만 콘텐츠 스크립트가 요청을 전달한다", () => {
  let receive;
  let sent = 0;
  const window = { location: { origin: productionOrigin, pathname: "/dashboard" },
    addEventListener: (type, listener) => { if (type === "message") receive = listener; }, postMessage: () => {} };
  const chrome = { runtime: { sendMessage: (_message, callback) => { sent++; callback({ ok: true }); } } };
  vm.runInNewContext(dashboardSource, { window, chrome });
  const event = { source: window, origin: window.location.origin, data: { source: "gradhelper-page", type: "GET_CANVAS_COURSES", requestId: "12345678-1234-1234-1234-123456789012" } };
  receive(event);
  assert.equal(sent, 0);
  window.location.pathname = "/courses";
  receive(event);
  assert.equal(sent, 1);
  receive({ ...event, origin: "https://example.test" });
  assert.equal(sent, 1);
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
    { id: "extension-id", tab: { id: 1 }, frameId: 0, url: "http://localhost:3000/courses" }, resolve));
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
    { id: "extension-id", tab: { id: 1 }, frameId: 0, url: "http://localhost:3000/courses" }, resolve));
  assert.equal(result.ok, true);
});
