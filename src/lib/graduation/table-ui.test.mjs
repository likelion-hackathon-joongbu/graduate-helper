import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { schoolHtml, schoolMarkdown, schoolTsv } from "./school-table.fixture.mjs";
import { providedSchoolMarkdown } from "./provided-school-table.fixture.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/graduation" });
for (const name of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "Event", "MouseEvent", "StorageEvent"]) globalThis[name] = name === "window" ? dom.window : name === "document" ? dom.window.document : dom.window[name];
globalThis.localStorage = dom.window.localStorage;
globalThis.self = dom.window;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new dom.window.Event("close")); };
const { createElement, act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { GraduationView } = await import("../../components/graduation/graduation-view.tsx");
const { DashboardView } = await import("../../components/dashboard/dashboard-view.tsx");
const { CourseProvider } = await import("../../components/courses/provider.tsx");

async function click(container, text) {
  const button = [...container.querySelectorAll("button")].find(button => button.textContent === text);
  assert.ok(button, `Missing button ${text}`);
  await act(async () => button.click());
}
async function setInput(input, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
  await act(async () => { setter.call(input, value); input.dispatchEvent(new dom.window.Event("input", { bubbles: true })); input.dispatchEvent(new dom.window.Event("change", { bubbles: true })); });
}
async function paste(container, html, text) {
  const event = new dom.window.Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: type => type === "text/html" ? html : text } });
  await act(async () => container.querySelector("textarea").dispatchEvent(event));
}

for (const [format, html, text] of [["HTML", schoolHtml, "이 텍스트 대신 HTML을 사용해야 함"], ["마크다운", "", schoolMarkdown], ["탭", "", schoolTsv]]) {
  test(`/graduation ${format} 붙여넣기 → 미리보기 → 수정 → 확인 저장 → 홈 동일 결과`, async () => {
    localStorage.clear();
    const container = document.createElement("div"); document.body.append(container);
    const root = createRoot(container);
    const originalFetch = globalThis.fetch;
    let networkCalls = 0;
    globalThis.fetch = url => {
      if (url === "/api/courses/session") return Promise.resolve({ ok: true, json: async () => ({ userId: "test-user" }) });
      networkCalls++; throw new Error("Clipboard must stay local");
    };
    let homeRoot;
    let home;
    try {
      await act(async () => root.render(createElement(GraduationView)));
      await paste(container, html, text);
      await click(container, "추출 결과 미리보기");
      assert.equal(localStorage.length, 0, "preview must not persist");
      assert.match(container.textContent, /English for Global Citizens IV/);
      assert.match(container.textContent, /기초교양.*공통과목/);
      assert.match(container.textContent, /핵심교양/);
      const total = container.querySelector('[aria-label="total 취득값"]');
      await setInput(total, "60");
      await setInput(container.querySelector("#school-observed-on"), "2026-12-19");
      await click(container, "확인 후 내 현황에 반영");
      const saved = JSON.parse(localStorage.getItem("gradhelper.graduation.school-table.v1"));
      assert.equal(saved.items.find(item => item.id === "total").acquired, 60);
      assert.equal(saved.items.find(item => item.id === "total").required, 135);
      assert.equal("raw" in saved, false);
      assert.ok(!saved.items.some(item => /999/.test(JSON.stringify(item))));
      assert.match(container.textContent, /75학점/);
      assert.match(container.textContent, /2과목/);
      assert.match(container.textContent, /교양 최소학점/);
      assert.doesNotMatch(container.textContent, /부족한 HEXA/);
      assert.equal(container.querySelector('[aria-label="총 이수현황 상세 보기"]'), null);
      assert.match(container.textContent, /주제군 3 \/ 4개 이수/);
      const courses = [
        { id: "c1", courseCode: "C1", name: "입력 과목", credits: 3, category: "major_elective", status: "completed", year: 2026, semester: "1", meetings: [] },
        { id: "c2", courseCode: "C2", name: "예정 과목", credits: 4, category: "major_elective", status: "planned", year: 2026, semester: "2", meetings: [] },
      ];
      localStorage.setItem("gradhelper.courses.v2.test-user", JSON.stringify(courses));
      home = document.createElement("div"); document.body.append(home);
      homeRoot = createRoot(home);
      await act(async () => homeRoot.render(createElement(CourseProvider, null, createElement(DashboardView))));
      const summary = home.querySelector('[aria-label="학교 현황 졸업요건 요약"]');
      assert.match(summary.textContent, /75학점/);
      assert.match(summary.textContent, /2과목/);
      assert.match(summary.textContent, /0점/);
      const school = home.querySelector('[aria-label="학교 기준 현황"]');
      const manual = home.querySelector('[aria-label="내 수강 기록 학점"]');
      assert.match(school.textContent, /60학점/);
      assert.match(manual.textContent, /3학점/);
      assert.match(manual.textContent, /7학점/);
      assert.match(manual.textContent, /서로 합산하지 않습니다/);
      courses[0].credits = 5;
      await act(async () => { localStorage.setItem("gradhelper.courses.v2.test-user", JSON.stringify(courses)); window.dispatchEvent(new Event("gradhelper-courses")); });
      assert.match(manual.textContent, /5학점/);
      assert.match(manual.textContent, /9학점/);
      assert.match(school.textContent, /60학점/, "school observation must not add entered courses");
      // Re-paste the same normalized observation without adding to the stored baseline.
      await paste(container, html, text);
      await click(container, "추출 결과 미리보기");
      await setInput(container.querySelector('[aria-label="total 취득값"]'), "60");
      await click(container, "확인 후 내 현황에 반영");
      assert.equal(JSON.parse(localStorage.getItem("gradhelper.graduation.school-table.v1")).items.find(item => item.id === "total").acquired, 60);
      assert.equal(JSON.parse(localStorage.getItem("gradhelper.courses.v2.test-user"))[0].credits, 5, "school import must preserve course records");
      assert.equal(networkCalls, 0);
    } finally {
      await act(async () => { root.unmount(); homeRoot?.unmount(); });
      container.remove(); home?.remove(); globalThis.fetch = originalFetch;
    }
  });
}

test("취소·조회일 누락·잘못된 숫자는 기존 현황을 교체하지 않음", async () => {
  const previous = localStorage.getItem("gradhelper.graduation.school-table.v1");
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(GraduationView)));
    await paste(container, "", schoolTsv);
    await click(container, "추출 결과 미리보기");
    await click(container, "확인 후 내 현황에 반영");
    assert.match(container.querySelector('[role="alert"]').textContent, /조회일/);
    assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), previous);
    await setInput(container.querySelector("#school-observed-on"), "2026-12-19");
    await setInput(container.querySelector('[aria-label="total 취득값"]'), "-1");
    await click(container, "확인 후 내 현황에 반영");
    assert.match(container.querySelector('[role="alert"]').textContent, /숫자/);
    assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), previous);
    await click(container, "취소");
    assert.equal(container.querySelector("textarea").value, "");
    assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), previous);
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test("사용자 제공 실제 형식의 미리보기와 저장에 과목·조건 기준이 정상 반영", async () => {
  localStorage.clear();
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(GraduationView)));
    await paste(container, "", providedSchoolMarkdown);
    await click(container, "추출 결과 미리보기");
    for (const [id, current, target] of [["major-total", "31", "73"], ["total", "59", "135"], ["general-basic", "10", "10"], ["general-core", "6", "6"], ["general-elective", "12", "12"], ["topics", "3", "4"], ["hexa", "47", "30"]]) {
      assert.equal(container.querySelector(`[aria-label="${id} 취득값"]`).value, current);
      assert.equal(container.querySelector(`[aria-label="${id} 기준값"]`).value, target);
    }
    assert.equal(container.querySelector('[aria-label="basic-course:englishforglobalcitizensiv 이수 상태"]').value, "short");
    await setInput(container.querySelector("#school-observed-on"), "2026-12-19");
    await click(container, "확인 후 내 현황에 반영");
    assert.match(container.textContent, /1과목/);
    assert.match(container.textContent, /76학점/);
    assert.match(container.textContent, /주제군 3 \/ 4개 이수/);
    assert.equal(container.querySelector("dialog").open, false);
    await act(async () => container.querySelector('[aria-label="기초교양 상세 보기"]').click());
    assert.equal(container.querySelector("dialog").open, true);
    assert.match(container.querySelector("dialog").textContent, /English for Global Citizens IV부족/);
    await click(container, "닫기");
    assert.equal(container.querySelector("dialog").open, false);
    await act(async () => container.querySelector('[aria-label="핵심교양 상세 보기"]').click());
    assert.match(container.querySelector("dialog").textContent, /인성과소통충족/);
    assert.match(container.querySelector("dialog").textContent, /미래설계와창직충족/);
    await click(container, "닫기");
    assert.equal(container.querySelector('[aria-label="JB-HEXA 상세 보기"]'), null);
    assert.doesNotMatch(container.textContent, /기준값 미표시|2026학번 신입생 기준|PDF 7/);
    const selects = [...container.querySelectorAll("label")];
    const certificate = selects.find(label => label.textContent.startsWith("취득 자격증")).querySelector("select");
    const thesis = selects.find(label => label.textContent.startsWith("졸업논문·대체")).querySelector("select");
    await act(async () => { certificate.value = "CCNA"; certificate.dispatchEvent(new dom.window.Event("change", { bubbles: true })); });
    await act(async () => { thesis.value = "met"; thesis.dispatchEvent(new dom.window.Event("change", { bubbles: true })); });
    assert.deepEqual(JSON.parse(localStorage.getItem("gradhelper.graduation.school-table.v1")).personalRequirements, { certification: "CCNA", thesis: "met" });
    await paste(container, "", providedSchoolMarkdown);
    await click(container, "추출 결과 미리보기");
    await click(container, "확인 후 내 현황에 반영");
    assert.deepEqual(JSON.parse(localStorage.getItem("gradhelper.graduation.school-table.v1")).personalRequirements, { certification: "CCNA", thesis: "met" });
    assert.equal(container.querySelector("textarea").value, "");
  } finally { await act(async () => root.unmount()); container.remove(); }
});
