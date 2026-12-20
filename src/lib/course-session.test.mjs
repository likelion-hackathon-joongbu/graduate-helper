import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/courses" });
for (const name of ["window", "document", "HTMLElement", "HTMLInputElement", "Event", "MouseEvent", "StorageEvent"]) globalThis[name] = name === "window" ? dom.window : name === "document" ? dom.window.document : dom.window[name];
globalThis.localStorage = dom.window.localStorage;
globalThis.self = dom.window;
globalThis.FormData = dom.window.FormData;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement, act, useState } = await import("react");
const { createRoot } = await import("react-dom/client");
const { CourseProvider } = await import("../components/courses/provider.tsx");
const { CoursesView } = await import("../components/courses/view.tsx");
const { ActivityProvider, useActivities } = await import("../components/activities/provider.tsx");
const { ActivitiesView } = await import("../components/activities/view.tsx");
const { PlannerView } = await import("../components/planner/planner-view.tsx");

const course = name => ({ id: name, courseCode: name, name, credits: 3, category: "major_elective", status: "completed", year: 2026, semester: "1", meetings: [] });
const reply = userId => ({ ok: Boolean(userId), status: userId ? 200 : 401, json: async () => ({ userId }) });

test("이전 활동 기록을 화면에서 수정하고 현재 활동을 저장해도 과거 기록은 재접속·내 계획에서 유지", async () => {
  localStorage.clear();
  globalThis.fetch = async () => reply("history-user");
  const key = "gradhelper.activities.v1.history-user";
  localStorage.setItem(key, JSON.stringify({ saved: ["retired-program", "saved-only"], interest: "",
    records: [{ id: "history-1", activityId: "retired-program", title: "종료된 프로그램", status: "pending", expectedPoints: 3 }] }));
  const container = document.createElement("div"); document.body.append(container);
  let root = createRoot(container);
  const render = child => act(async () => root.render(createElement(CourseProvider, null, createElement(ActivityProvider, null, child))));
  try {
    await render(createElement(ActivitiesView));
    assert.doesNotMatch(container.textContent, /활동 기록을 읽지 못했습니다/);
    const history = container.querySelector('[aria-label="이전 활동 기록"]');
    assert.match(history.textContent, /종료된 프로그램/);
    assert.match(history.textContent, /이전 관심 활동 \(saved-only\)/);
    const currentCard = [...container.querySelectorAll("h2")].find(heading => heading.textContent === "English Lab").parentElement;
    await act(async () => currentCard.querySelector("button").click());
    assert.deepEqual(JSON.parse(localStorage.getItem(key)).saved, ["retired-program", "saved-only", "jb-english-lab"]);
    const detail = history.querySelector("details");
    await act(async () => detail.querySelector("summary").click());
    const select = detail.querySelector("select");
    await act(async () => { select.value = "recognized"; select.dispatchEvent(new Event("change", { bubbles: true })); });
    detail.querySelector('input[name="points"]').value = "4";
    await act(async () => detail.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    const saved = JSON.parse(localStorage.getItem(key));
    assert.equal(saved.records[0].recognizedPoints, 4);
    assert.equal(saved.records[0].title, "종료된 프로그램");
    await act(async () => root.unmount()); root = createRoot(container);
    await render(createElement(PlannerView, { snapshot: null, snapshotStatus: "ready" }));
    assert.match(container.textContent, /종료된 프로그램/);
    assert.match(container.textContent, /이전 관심 활동 \(saved-only\)/);
    assert.match(container.textContent, /인정 완료/);
    assert.deepEqual(JSON.parse(localStorage.getItem(key)), saved);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("활동 저장·참여 기록은 계정별 재접속에서 유지되고 다른 계정과 분리됨", async () => {
  localStorage.clear();
  let account = "activity-A";
  globalThis.fetch = async () => reply(account);
  let state;
  function Probe() { state = useActivities(); return createElement("p", null, JSON.stringify({ saved: state.saved, records: state.records })); }
  const container = document.createElement("div"); document.body.append(container);
  let root = createRoot(container);
  const render = () => act(async () => root.render(createElement(CourseProvider, null, createElement(ActivityProvider, null, createElement(Probe)))));
  try {
    await render();
    assert.deepEqual(state.records, []);
    await act(async () => {
      state.setSaved(["jb-english-lab"]);
      state.setRecords([{ id: "p1", activityId: "jb-english-lab", title: "English Lab", status: "pending", expectedPoints: 1 }]);
    });
    const original = localStorage.getItem("gradhelper.activities.v1.activity-A");
    assert.ok(original);
    assert.equal(state.dashboard.hexa.recognizedPoints, 0);
    await act(async () => root.unmount()); root = createRoot(container); await render();
    assert.deepEqual(state.saved, ["jb-english-lab"]);
    assert.equal(state.records[0].status, "pending");
    account = "activity-B";
    await act(async () => window.dispatchEvent(new Event("focus")));
    assert.deepEqual(state.saved, []); assert.deepEqual(state.records, []);
    assert.equal(localStorage.getItem("gradhelper.activities.v1.activity-A"), original);
    await act(async () => state.setSaved(["jb-excel"]));
    account = null;
    await act(async () => window.dispatchEvent(new Event("focus")));
    assert.deepEqual(state.saved, []);
    assert.equal(localStorage.getItem("gradhelper.activities.v1.activity-A"), original);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("서버 확인과 명시적 이전, 계정 전환·로그아웃·다시 접속에서 과목이 분리됨", async () => {
  localStorage.clear();
  localStorage.setItem("gradhelper.courses.v1", JSON.stringify([course("이전 공용 과목")]));
  localStorage.setItem("gradhelper.courses.v2.A", JSON.stringify([course("A 과목")]));
  localStorage.setItem("gradhelper.courses.v2.B", JSON.stringify([course("B 과목")]));
  let resolveSession;
  globalThis.fetch = () => new Promise(resolve => { resolveSession = resolve; });
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(CoursesView))));
    assert.doesNotMatch(container.textContent, /A 과목|B 과목|이전 공용 과목/);
    await act(async () => resolveSession(reply("A")));
    assert.match(container.textContent, /A 과목/);
    assert.doesNotMatch(container.textContent, /B 과목|이전 공용 과목/);
    const migrationButton = [...container.querySelectorAll("button")].find(button => button.textContent === "확인 후 기존 기록 가져오기");
    assert.equal(migrationButton.disabled, true);
    await act(async () => container.querySelector('input[type="checkbox"]').click());
    await act(async () => migrationButton.click());
    assert.match(container.textContent, /이전 공용 과목/);
    assert.ok(localStorage.getItem("gradhelper.courses.v1"));
    await act(async () => window.dispatchEvent(new Event("focus")));
    assert.doesNotMatch(container.textContent, /A 과목|이전 공용 과목|B 과목/);
    await act(async () => resolveSession(reply("B")));
    assert.match(container.textContent, /B 과목/);
    assert.doesNotMatch(container.textContent, /A 과목|이전 공용 과목/);
    assert.equal(JSON.parse(localStorage.getItem("gradhelper.courses.v2.B")).length, 1);
    await act(async () => window.dispatchEvent(new Event("focus")));
    await act(async () => resolveSession(reply(null)));
    assert.doesNotMatch(container.textContent, /A 과목|B 과목|이전 공용 과목/);
    assert.match(container.textContent, /로그인해 주세요/);
    await act(async () => window.dispatchEvent(new Event("focus")));
    await act(async () => resolveSession(reply("A")));
    assert.match(container.textContent, /A 과목/);
    assert.match(container.textContent, /이전 공용 과목/);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("로그인 재확인 중에도 활동 화면의 입력 상태와 Provider가 유지됨", async () => {
  let resolveSession;
  globalThis.fetch = () => new Promise(resolve => { resolveSession = resolve; });
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  function ActivityDraft() {
    const { interest, setInterest } = useActivities();
    const [draft, setDraft] = useState("");
    return createElement("button", { onClick: () => { setInterest("보안"); setDraft("작성 중"); } }, `${interest}/${draft}`);
  }
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(ActivityProvider, null, createElement(ActivityDraft)))));
    await act(async () => resolveSession(reply("A")));
    await act(async () => container.querySelector("button").click());
    assert.match(container.textContent, /보안\/작성 중/);
    await act(async () => window.dispatchEvent(new Event("focus")));
    assert.match(container.textContent, /작성 중/);
    await act(async () => resolveSession(reply("A")));
    assert.match(container.textContent, /보안\/작성 중/);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("같은 계정의 재확인은 과목 작성 내용을 보존하고 다른 계정으로 전환하면 지움", async () => {
  localStorage.clear();
  let resolveSession;
  globalThis.fetch = () => new Promise(resolve => { resolveSession = resolve; });
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(CoursesView))));
    await act(async () => resolveSession(reply("A")));
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "+ 과목 추가").click());
    const name = container.querySelector('input[name="name"]');
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
    await act(async () => { setter.call(name, "작성 중인 과목"); name.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => window.dispatchEvent(new Event("focus")));
    assert.equal(name.closest("[hidden]") !== null, true);
    await act(async () => resolveSession(reply("A")));
    assert.equal(container.querySelector('input[name="name"]').value, "작성 중인 과목");
    await act(async () => window.dispatchEvent(new Event("focus")));
    await act(async () => resolveSession(reply("B")));
    assert.equal(container.querySelector('input[name="name"]'), null);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("학기가 불명확한 경우 확인 후 LMS 교시와 학교 시간을 표시한다", async () => {
  localStorage.clear();
  globalThis.fetch = async () => reply("A");
  const oldPostMessage = window.postMessage;
  window.postMessage = message => {
    if (message.type !== "GET_CANVAS_COURSES") return;
    window.dispatchEvent(new dom.window.MessageEvent("message", { origin: window.location.origin, source: window,
      data: { source: "gradhelper-extension", type: "CANVAS_COURSES_RESULT", requestId: message.requestId,
        result: { ok: true, courses: [{ id: "123", name: "English", code: "11749-44", termId: "1", termName: "1학기", meetings: [{ day: "화", start: "", end: "", location: "", periods: [1, 2] }],
          syllabus: { name: "English", code: "11749-44", credits: 2, category: "기초교양", instructor: "홍교수", overview: "수업 목표" } }] } } }));
  };
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(CoursesView))));
    const click = async text => act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === text).click());
    await click("LMS 과목 불러오기");
    assert.match(container.textContent, /화요일 1, 2교시/);
    assert.match(container.textContent, /2학점 · 기초교양/);
    assert.match(container.textContent, /담당교수: 홍교수/);
    assert.match(container.textContent, /수업 목표/);
    const year = container.querySelector('input[placeholder="예: 2026"]');
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
    await act(async () => { setter.call(year, "2026"); year.dispatchEvent(new Event("input", { bubbles: true })); year.dispatchEvent(new Event("change", { bubbles: true })); });
    const semester = [...container.querySelectorAll("label")].find(label => label.textContent.startsWith("기록할 학기")).querySelector("select");
    await act(async () => { semester.value = "1"; semester.dispatchEvent(new Event("change", { bubbles: true })); });
    await click("선택 학기 과목 추가");
    const saved = JSON.parse(localStorage.getItem("gradhelper.courses.v2.A"));
    assert.deepEqual(saved[0].meetings[0].periods, [1, 2]);
    assert.equal(saved[0].meetings[0].start, "09:10");
    assert.equal(saved[0].meetings[0].end, "11:00");
    assert.equal(saved[0].credits, 2);
    assert.equal(saved[0].category, "general_basic");
    assert.match(container.textContent, /화요일.*English1, 2교시 09:10–11:00/);
    assert.match(container.textContent, /확정 학점0학점/);
    await click("수정");
    assert.match(container.textContent, /LMS 교시: 1, 2교시/);
    assert.ok([...container.querySelectorAll('input[type="time"]')].every(input => !input.required));
    const status = container.querySelector('select[name="status"]');
    await act(async () => { status.value = "in_progress"; status.dispatchEvent(new Event("change", { bubbles: true })); });
    await act(async () => container.querySelector('input[name="recognitionUncertain"]').click());
    await click("저장");
    const confirmed = JSON.parse(localStorage.getItem("gradhelper.courses.v2.A"))[0];
    assert.equal(confirmed.syllabusDetails.instructor, "홍교수");
    assert.equal(confirmed.syllabusDetails.overview, "수업 목표");
    assert.match(container.textContent, /계획 포함 학점2학점/);
  } finally { await act(async () => root.unmount()); container.remove(); window.postMessage = oldPostMessage; }
});

test("단일 학기가 명확하면 한 번의 가져오기로 과목코드와 수업시간을 저장하고 진행 중 추가된 기록을 보존한다", async () => {
  localStorage.clear();
  globalThis.fetch = async () => reply("A");
  const oldPostMessage = window.postMessage;
  let request;
  window.postMessage = message => { if (message.type === "GET_CANVAS_COURSES") request = message; };
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(CoursesView))));
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "LMS 과목 불러오기").click());
    await act(async () => { localStorage.setItem("gradhelper.courses.v2.A", JSON.stringify([course("진행 중 추가한 과목")])); window.dispatchEvent(new Event("gradhelper-courses")); });
    await act(async () => window.dispatchEvent(new dom.window.MessageEvent("message", { origin: window.location.origin, source: window,
      data: { source: "gradhelper-extension", type: "CANVAS_COURSES_RESULT", requestId: request.requestId,
        result: { ok: true, courses: [{ id: "123", name: "Canvas 과목", code: "Canvas 코드", termId: "10", termName: "2026년 2학기",
          meetings: [{ day: "화", start: "", end: "", location: "", periods: [6, 7] }],
          syllabus: { name: "보안알고리즘", code: "62139-01", credits: 3, category: "전공필수", instructor: "홍교수", overview: "수업 목표" } }] } } })));
    const saved = JSON.parse(localStorage.getItem("gradhelper.courses.v2.A"));
    assert.equal(saved.length, 2);
    assert.equal(saved[0].name, "진행 중 추가한 과목");
    assert.equal(saved[1].courseCode, "62139-01");
    assert.equal(saved[1].year, 2026);
    assert.equal(saved[1].semester, "2");
    assert.deepEqual(saved[1].meetings[0], { day: "화", start: "14:10", end: "16:00", location: "", periods: [6, 7] });
    assert.match(container.textContent, /보안알고리즘.*6, 7교시 14:10–16:00/);
    assert.equal(container.querySelector('input[placeholder="예: 2026"]'), null);
  } finally { await act(async () => root.unmount()); container.remove(); window.postMessage = oldPostMessage; }
});

test("가져오는 도중 로그인 계정이 바뀌면 이전 요청의 과목을 저장하지 않는다", async () => {
  localStorage.clear();
  let currentUser = "A";
  globalThis.fetch = async () => reply(currentUser);
  const oldPostMessage = window.postMessage;
  let request;
  window.postMessage = message => { if (message.type === "GET_CANVAS_COURSES") request = message; };
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(CoursesView))));
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "LMS 과목 불러오기").click());
    currentUser = "B";
    await act(async () => window.dispatchEvent(new Event("focus")));
    await act(async () => window.dispatchEvent(new dom.window.MessageEvent("message", { origin: window.location.origin, source: window,
      data: { source: "gradhelper-extension", type: "CANVAS_COURSES_RESULT", requestId: request.requestId,
        result: { ok: true, courses: [{ id: "123", name: "A 과목", code: "C1", termId: "1", termName: "2026년 1학기" }] } } })));
    assert.equal(localStorage.getItem("gradhelper.courses.v2.A"), null);
    assert.equal(localStorage.getItem("gradhelper.courses.v2.B"), null);
  } finally { await act(async () => root.unmount()); container.remove(); window.postMessage = oldPostMessage; }
});

test("15교시의 자정 종료는 다음 날로 표시하고 과목 수정 시 보존한다", async () => {
  localStorage.clear();
  globalThis.fetch = async () => reply("A");
  const late = { ...course("야간 과목"), status: "in_progress", canvasCourseId: "999", meetings: [{ day: "화", start: "23:10", end: "24:00", location: "", periods: [15] }] };
  localStorage.setItem("gradhelper.courses.v2.A", JSON.stringify([late]));
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(CourseProvider, null, createElement(CoursesView))));
    assert.match(container.textContent, /23:10–다음 날 00:00/);
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "수정").click());
    const timeInputs = [...container.querySelectorAll('input[type="time"]')];
    assert.equal(timeInputs[1].value, "00:00");
    assert.match(container.textContent, /종료 \(다음 날\)/);
    await act(async () => [...container.querySelectorAll("button")].find(button => button.textContent === "저장").click());
    assert.equal(JSON.parse(localStorage.getItem("gradhelper.courses.v2.A"))[0].meetings[0].end, "24:00");
  } finally { await act(async () => root.unmount()); container.remove(); }
});
