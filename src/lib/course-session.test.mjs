import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/courses" });
for (const name of ["window", "document", "HTMLElement", "HTMLInputElement", "Event", "MouseEvent", "StorageEvent"]) globalThis[name] = name === "window" ? dom.window : name === "document" ? dom.window.document : dom.window[name];
globalThis.localStorage = dom.window.localStorage;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement, act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { CourseProvider } = await import("../components/courses/provider.tsx");
const { CoursesView } = await import("../components/courses/view.tsx");

const course = name => ({ id: name, courseCode: name, name, credits: 3, category: "major_elective", status: "completed", year: 2026, semester: "1", meetings: [] });
const reply = userId => ({ ok: Boolean(userId), status: userId ? 200 : 401, json: async () => ({ userId }) });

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
