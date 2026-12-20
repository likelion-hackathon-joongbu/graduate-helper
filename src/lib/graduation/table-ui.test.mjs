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
const { GraduationTableImport } = await import("../../components/graduation/graduation-table-import.tsx");
const { DashboardView } = await import("../../components/dashboard/dashboard-view.tsx");
const { CourseProvider } = await import("../../components/courses/provider.tsx");
const { ActivityProvider, useActivities } = await import("../../components/activities/provider.tsx");
const { SchoolSnapshotView } = await import("../../components/graduation/school-snapshot-view.tsx");
const { parseSchoolTable } = await import("./table-parser.ts");
const { evaluateSchoolSnapshot, normalizeSchoolSnapshot } = await import("./school-snapshot.ts");

const success = { status: "success", message: "저장했습니다.", record: { snapshot: null, revision: 1 } };
globalThis.fetch = async url => {
  if (url === "/api/courses/session") return { ok: true, json: async () => ({ userId: "test-user" }) };
  if (url === "/api/courses/snapshot") return { ok: true, json: async () => ({ userId: "test-user", snapshot: { courses: [], revision: null, updatedAt: null } }) };
  throw new Error("Unexpected fetch");
};
const withCourses = child => createElement(CourseProvider, null, child);

async function click(container, text) {
  const button = [...container.querySelectorAll("button")].find(button => button.textContent === text);
  assert.ok(button, `Missing button ${text}`);
  await act(async () => { button.click(); await new Promise(resolve => setTimeout(resolve, 0)); });
}
async function setInput(input, value) {
  const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
  await act(async () => { setter.call(input, value); input.dispatchEvent(new dom.window.Event("input", { bubbles: true })); input.dispatchEvent(new dom.window.Event("change", { bubbles: true })); });
}
async function setSelect(select, value) {
  await act(async () => { select.value = value; select.dispatchEvent(new dom.window.Event("change", { bubbles: true })); await new Promise(resolve => setTimeout(resolve, 0)); });
}
async function paste(container, html, text) {
  const event = new dom.window.Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: type => type === "text/html" ? html : text } });
  await act(async () => container.querySelector("textarea").dispatchEvent(event));
}
function mount() {
  const container = document.createElement("div"); document.body.append(container);
  const root = createRoot(container);
  return { container, root, render: async next => act(async () => root.render(next)), unmount: async () => { await act(async () => root.unmount()); container.remove(); } };
}

for (const [format, html, text] of [["HTML", schoolHtml, "이 텍스트 대신 HTML을 사용해야 함"], ["마크다운", "", schoolMarkdown], ["탭", "", schoolTsv]]) {
  test(`/graduation ${format} 표를 미리 보고 저장하면 졸업 체크와 홈이 같은 계정 현황을 표시`, async () => {
    localStorage.setItem("gradhelper.graduation.school-table.v1", "legacy shared browser data");
    const legacyValue = localStorage.getItem("gradhelper.graduation.school-table.v1");
    let saved;
    const saveAction = async request => { saved = request.snapshot; return { ...success, record: {snapshot:saved,revision:1} }; };
    const importer = mount();
    const originalFetch = globalThis.fetch;
    let networkCalls = 0;
    let serverCourses = [];
    globalThis.fetch = url => {
      if (url === "/api/courses/session") return Promise.resolve({ ok: true, json: async () => ({ userId: "test-user" }) });
      if (url === "/api/courses/snapshot") return Promise.resolve({ ok: true, json: async () => ({ userId: "test-user", snapshot: { courses: serverCourses, revision: 1, updatedAt: null } }) });
      networkCalls++; throw new Error("Clipboard must stay local");
    };
    let graduation;
    let home;
    try {
      await importer.render(createElement(GraduationTableImport, { saveAction }));
      await paste(importer.container, html, text);
      await click(importer.container, "추출 결과 미리보기");
      assert.equal(saved, undefined, "preview must not call the save action");
      assert.match(importer.container.textContent, /English for Global Citizens IV/);
      assert.match(importer.container.textContent, /기초교양.*공통과목/);
      assert.match(importer.container.textContent, /핵심교양/);
      await setInput(importer.container.querySelector('[aria-label="total 취득값"]'), "60");
      await setInput(importer.container.querySelector("#school-observed-on"), "2026-12-19");
      await click(importer.container, "확인 후 내 현황에 반영");
      assert.equal(saved.items.find(item => item.id === "total").acquired, 60);
      assert.equal(saved.items.find(item => item.id === "total").required, 135);
      assert.equal("raw" in saved, false);
      assert.ok(!saved.items.some(item => /999/.test(JSON.stringify(item))));
      assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), legacyValue, "legacy browser data stays untouched and unassigned");

      const viewSaveAction = async () => success;
      graduation = mount();
      await graduation.render(createElement(GraduationView, { initialSnapshot: saved, snapshotStatus: "ready", saveAction: viewSaveAction }));
      assert.equal(graduation.container.textContent.split("최종 졸업사정 결과는 학교에서 확인해주세요.").length - 1, 1);
      assert.match(graduation.container.textContent, /75학점/);
      assert.match(graduation.container.textContent, /2과목/);
      assert.match(graduation.container.textContent, /교양 최소학점/);
      assert.doesNotMatch(graduation.container.textContent, /부족한 HEXA/);
      assert.equal(graduation.container.querySelector('[aria-label="총 이수현황 상세 보기"]'), null);
      assert.match(graduation.container.textContent, /주제군 3 \/ 4개 이수/);

      const courses = [
        { id: "c1", courseCode: "C1", name: "입력 과목", credits: 3, category: "major_elective", status: "completed", year: 2026, semester: "1", meetings: [] },
        { id: "c2", courseCode: "C2", name: "예정 과목", credits: 4, category: "major_elective", status: "planned", year: 2026, semester: "2", meetings: [] },
      ];
      serverCourses = structuredClone(courses);
      home = mount();
      await home.render(withCourses(createElement(DashboardView, { snapshot: saved, snapshotStatus: "ready" })));
      const summary = home.container.querySelector('[aria-label="학교 현황 졸업요건 요약"]');
      assert.match(summary.textContent, /75학점/);
      assert.match(summary.textContent, /2과목/);
      assert.match(summary.textContent, /0점/);
      let school = home.container.querySelector('[aria-label="학교 기준 현황"]');
      let manual = home.container.querySelector('[aria-label="내 수강 기록 학점"]');
      assert.match(school.textContent, /60학점/);
      assert.match(manual.textContent, /3학점/);
      assert.match(manual.textContent, /7학점/);
      courses[0].credits = 5;
      serverCourses = structuredClone(courses);
      await home.unmount(); home = mount();
      await home.render(withCourses(createElement(DashboardView, { snapshot: saved, snapshotStatus: "ready" })));
      manual = home.container.querySelector('[aria-label="내 수강 기록 학점"]');
      school = home.container.querySelector('[aria-label="학교 기준 현황"]');
      assert.match(manual.textContent, /5학점/);
      assert.match(manual.textContent, /9학점/);
      assert.match(school.textContent, /60학점/, "학교 표와 입력 과목은 합산하지 않음");
      assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), legacyValue);
      assert.match(home.container.textContent, /추천할 활동이 없습니다/);
      assert.match(home.container.textContent, /등록한 수업 시간이 없습니다/);
      assert.match(home.container.textContent, /English for Global Citizens IV/);
      assert.equal(networkCalls, 0, "the clipboard contents are not sent over fetch");
    } finally {
      await importer.unmount();
      await graduation?.unmount();
      await home?.unmount();
      globalThis.fetch = originalFetch;
    }
  });
}

test("기존 공용 현황을 가져오지 않고 최초 등록 안내를 표시하며 임의 수치를 표시하지 않음", async () => {
  localStorage.setItem("gradhelper.graduation.school-table.v1", "legacy account data");
  const saveAction = async () => success;
  const graduation = mount();
  const home = mount();
  try {
    await graduation.render(createElement(GraduationView, { initialSnapshot: null, snapshotStatus: "ready", saveAction }));
    await home.render(withCourses(createElement(DashboardView, { snapshot: null, snapshotStatus: "ready" })));
    assert.match(graduation.container.textContent, /처음 현황을 등록해주세요/);
    assert.doesNotMatch(graduation.container.textContent, /정보보호학전공|33학점|120점/);
    assert.match(home.container.textContent, /졸업 현황을 먼저 등록해주세요/);
    assert.match(home.container.textContent, /등록 후 표시됩니다/);
    assert.match(home.container.textContent, /추천할 활동이 없습니다/);
    assert.match(home.container.textContent, /등록한 수업 시간이 없습니다/);
    assert.doesNotMatch(home.container.textContent, /정보보호학전공|33학점|120점|방학 전공 스터디 계획/);
    assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), "legacy account data");
  } finally {
    await graduation.unmount(); await home.unmount();
  }
});

test("취소·조회일 누락·잘못된 숫자 및 저장 오류는 기존 DB 저장을 바꾸지 않고 원문도 저장하지 않음", async () => {
  const previous = "legacy browser data";
  localStorage.setItem("gradhelper.graduation.school-table.v1", previous);
  let saves = 0;
  const failedSave = async () => { saves++; return { status: "error", message: "DB 저장 오류" }; };
  const view = mount();
  try {
    await view.render(createElement(GraduationTableImport, { saveAction: failedSave }));
    await paste(view.container, "", schoolTsv);
    await click(view.container, "추출 결과 미리보기");
    await click(view.container, "확인 후 내 현황에 반영");
    assert.match(view.container.querySelector('[role="alert"]').textContent, /조회일/);
    assert.equal(saves, 0);
    await setInput(view.container.querySelector("#school-observed-on"), "2026-12-19");
    await setInput(view.container.querySelector('[aria-label="total 취득값"]'), "-1");
    await click(view.container, "확인 후 내 현황에 반영");
    assert.match(view.container.querySelector('[role="alert"]').textContent, /숫자/);
    assert.equal(saves, 0);
    await setInput(view.container.querySelector('[aria-label="total 취득값"]'), "60");
    await click(view.container, "확인 후 내 현황에 반영");
    assert.equal(saves, 1);
    assert.match(view.container.querySelector('[role="alert"]').textContent, /DB 저장 오류/);
    assert.ok(view.container.querySelector("textarea").value, "failed save keeps the pasted input for retry");
    await click(view.container, "취소");
    assert.equal(view.container.querySelector("textarea").value, "");
    assert.equal(localStorage.getItem("gradhelper.graduation.school-table.v1"), previous);
  } finally { await view.unmount(); }
});

test("사용자 제공 학교 표와 자격증·논문 입력이 서버 저장 action에 정규화된 상태로 전달", async () => {
  const calls = [];
  const saveAction = async request => { calls.push(request.snapshot); return { ...success, record: {snapshot:request.snapshot,revision:1} }; };
  const importer = mount();
  try {
    await importer.render(createElement(GraduationTableImport, { saveAction }));
    await paste(importer.container, "", providedSchoolMarkdown);
    await click(importer.container, "추출 결과 미리보기");
    for (const [id, current, target] of [["major-total", "31", "73"], ["total", "59", "135"], ["general-basic", "10", "10"], ["general-core", "6", "6"], ["general-elective", "12", "12"], ["topics", "3", "4"], ["hexa", "47", "30"]]) {
      assert.equal(importer.container.querySelector(`[aria-label="${id} 취득값"]`).value, current);
      assert.equal(importer.container.querySelector(`[aria-label="${id} 기준값"]`).value, target);
    }
    assert.equal(importer.container.querySelector('[aria-label="basic-course:englishforglobalcitizensiv 이수 상태"]').value, "short");
    await setInput(importer.container.querySelector("#school-observed-on"), "2026-12-19");
    await click(importer.container, "확인 후 내 현황에 반영");
    const saved = calls[0];
    assert.match(importer.container.textContent, /저장했습니다/);
    assert.equal(evaluateSchoolSnapshot(saved).results.find(item => item.id === "major-b").required, 15);
    assert.ok(!Object.hasOwn(saved, "raw"));
  } finally { await importer.unmount(); }

  const snapshot = normalizeSchoolSnapshot({ ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-19" });
  const personalCalls = [];
  const personalSave = async request => { personalCalls.push(request); return { ...success, record: {snapshot,revision:2} }; };
  const details = mount();
  try {
    await details.render(createElement(SchoolSnapshotView, { snapshot, revision: 1, evaluation: evaluateSchoolSnapshot(snapshot), saveAction: personalSave }));
    assert.match(details.container.textContent, /1과목/);
    assert.match(details.container.textContent, /76학점/);
    assert.match(details.container.textContent, /주제군 3 \/ 4개 이수/);
    await act(async () => details.container.querySelector('[aria-label="기초교양 상세 보기"]').click());
    assert.equal(details.container.querySelector("dialog").open, true);
    assert.match(details.container.querySelector("dialog").textContent, /English for Global Citizens IV부족/);
    await click(details.container, "닫기");
    await act(async () => details.container.querySelector('[aria-label="핵심교양 상세 보기"]').click());
    assert.match(details.container.querySelector("dialog").textContent, /인성과소통충족/);
    assert.match(details.container.querySelector("dialog").textContent, /미래설계와창직충족/);
    await click(details.container, "닫기");
    const labels = [...details.container.querySelectorAll("label")];
    const certificate = labels.find(label => label.textContent.startsWith("취득 자격증")).querySelector("select");
    await setSelect(certificate, "CCNA");
    assert.equal(personalCalls.length, 1);
    assert.deepEqual(personalCalls[0], { operation: "update_personal", expectedRevision: 1, patch: { certification: "CCNA" } });
    assert.equal(details.container.querySelector('[aria-label="JB-HEXA 상세 보기"]'), null);
    assert.doesNotMatch(details.container.textContent, /기준값 미표시|PDF 7/);
  } finally { await details.unmount(); }
});

const schoolFixture = () => normalizeSchoolSnapshot({ ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-19" });

test("활동 추천 변경은 학교 HEXA와 최초 등록 전 학점에 영향을 주지 않음", async () => {
  const home = mount();
  let activities;
  function ConnectedHome({ snapshot }) {
    activities = useActivities();
    return createElement(DashboardView, { snapshot });
  }
  const render = snapshot => home.render(withCourses(createElement(ActivityProvider, null, createElement(ConnectedHome, { snapshot }))));
  try {
    await render(schoolFixture());
    const metrics = () => [...home.container.querySelectorAll("section")].find(section => section.textContent.startsWith("학점 요약"));
    assert.match(metrics().textContent, /HEXA 인정47점/);
    assert.doesNotMatch(metrics().textContent, /HEXA 인정22점|HEXA 인정69점/);
    assert.match(home.container.textContent, /English Lab/);
    await act(async () => {
      activities.setSaved(["jb-english-lab"]);
      activities.setRecords([{ id: "test", activityId: "jb-excel", title: "엑셀 기초와 활용", status: "recognized", recognizedPoints: 100 }]);
    });
    assert.doesNotMatch(home.container.textContent, /English Lab/);
    assert.match(metrics().textContent, /HEXA 인정47점/);
    await render(null);
    assert.match(home.container.textContent, /졸업 현황을 먼저 등록해주세요/);
    assert.doesNotMatch(metrics().textContent, /100점|22점|8점/);
  } finally {
    await home.unmount();
  }
});

test("최초 가져오기 저장 후 접힘·다시 가져오기·취소가 기존 현황과 카드 순서를 유지", async () => {
  const view = mount(); const snapshot = schoolFixture(); const calls = [];
  const saveAction = async request => { calls.push(request); return { ...success, record: {snapshot:request.snapshot,revision:1} }; };
  try {
    await view.render(createElement(GraduationView,{initialSnapshot:null,initialRevision:null,saveAction}));
    await paste(view.container,"",providedSchoolMarkdown); await click(view.container,"추출 결과 미리보기");
    await setInput(view.container.querySelector('#school-observed-on'),'2026-12-19');
    await click(view.container,"확인 후 내 현황에 반영");
    assert.equal(calls[0].expectedRevision,null);assert.equal(calls[0].operation,'replace_school');
    assert.equal(view.container.querySelector('textarea'),null);
    assert.match(view.container.textContent,/76학점/);
    const cards=[...view.container.querySelectorAll('[aria-label$="상세 보기"]')].map(x=>x.getAttribute('aria-label'));
    await click(view.container,'다시 가져오기');
    await paste(view.container,"",providedSchoolMarkdown);await click(view.container,'추출 결과 미리보기');
    await click(view.container,'취소');
    assert.equal(calls.length,1);assert.equal(view.container.querySelector('textarea'),null);
    assert.deepEqual([...view.container.querySelectorAll('[aria-label$="상세 보기"]')].map(x=>x.getAttribute('aria-label')),cards);
    assert.match(view.container.textContent,/76학점/);
    // Server navigation reload uses the same saved record.
    await view.render(createElement(GraduationView,{initialSnapshot:snapshot,initialRevision:1,saveAction}));
    assert.equal(view.container.querySelector('textarea'),null);
  } finally {await view.unmount();}
});

test("학교 표 충돌은 최신 카드와 자격증을 표시하되 붙여넣기·미리보기 유지 후 명시적 재확인", async()=>{
  const view=mount();const baseline=schoolFixture();
  const latest={...baseline,personalRequirements:{certification:'CCNA',thesis:'unknown'}};const calls=[];
  const saveAction=async request=>{
    calls.push(request);
    return calls.length===1 ? {status:'conflict',message:'다른 탭에서 변경됨',latest:{snapshot:latest,revision:2}}
      : {...success,record:{snapshot:{...request.snapshot,personalRequirements:latest.personalRequirements},revision:3}};
  };
  try {
    await view.render(createElement(GraduationView,{initialSnapshot:baseline,initialRevision:1,saveAction}));
    await click(view.container,'다시 가져오기');await paste(view.container,'',providedSchoolMarkdown);await click(view.container,'추출 결과 미리보기');
    await setInput(view.container.querySelector('#school-observed-on'),'2026-12-19');await click(view.container,'확인 후 내 현황에 반영');
    assert.equal(calls[0].expectedRevision,1);assert.ok(view.container.querySelector('textarea').value);
    assert.ok(view.container.querySelector('[aria-label="total 취득값"]'));
    const cert=[...view.container.querySelectorAll('label')].find(x=>x.textContent.startsWith('취득 자격증')).querySelector('select');
    assert.equal(cert.value,'CCNA');
    const apply=[...view.container.querySelectorAll('button')].find(x=>x.textContent==='확인 후 내 현황에 반영');assert.equal(apply.disabled,true);
    await click(view.container,'최신 현황을 확인했습니다');await click(view.container,'확인 후 내 현황에 반영');
    assert.equal(calls[1].expectedRevision,2);assert.equal(view.container.querySelector('textarea'),null);
  } finally {await view.unmount();}
});

test("개인 입력 충돌은 최신 자격증과 미저장 논문 선택을 보존하고 재확인 시 patch만 전송",async()=>{
  const view=mount();const baseline=schoolFixture();const latest={...baseline,personalRequirements:{certification:'CCNA',thesis:'unknown'}};const calls=[];
  const saveAction=async request=>{calls.push(request);return calls.length===1
    ? {status:'conflict',message:'다른 탭에서 변경됨',latest:{snapshot:latest,revision:2}}
    : {...success,record:{snapshot:{...latest,personalRequirements:{certification:'CCNA',thesis:'met'}},revision:3}};};
  try {
    await view.render(createElement(GraduationView,{initialSnapshot:baseline,initialRevision:1,saveAction}));
    const label=t=>[...view.container.querySelectorAll('label')].find(x=>x.textContent.startsWith(t)).querySelector('select');
    await setSelect(label('졸업논문'),'met');
    assert.deepEqual(calls[0],{operation:'update_personal',expectedRevision:1,patch:{thesis:'met'}});
    assert.equal(label('취득 자격증').value,'CCNA');assert.equal(label('졸업논문').value,'met');
    assert.match(view.container.textContent,/76학점/);
    await click(view.container,'최신 현황 확인 후 다시 저장');
    assert.equal(calls[1].expectedRevision,2);assert.deepEqual(calls[1].patch,{thesis:'met'});
    assert.equal(label('취득 자격증').value,'CCNA');assert.equal(label('졸업논문').value,'met');
  }finally{await view.unmount();}
});

test("개인 입력 저장 실패는 선택값을 보존하고 취소는 저장된 값으로 복귀",async()=>{
 const view=mount();const snapshot=schoolFixture();
 try {
  await view.render(createElement(GraduationView,{initialSnapshot:snapshot,initialRevision:4,saveAction:async()=>({status:'error',message:'DB 오류'})}));
  const cert=()=>[...view.container.querySelectorAll('label')].find(x=>x.textContent.startsWith('취득 자격증')).querySelector('select');
  await setSelect(cert(),'CCNA');assert.equal(cert().value,'CCNA');assert.match(view.container.textContent,/DB 오류/);
  await click(view.container,'수정 취소');assert.equal(cert().value,'');assert.match(view.container.textContent,/76학점/);
 }finally{await view.unmount();}
});

for (const resolution of ['retry', 'cancel']) {
  test(`최초 등록 두 탭 경쟁: 충돌 입력 보존 후 ${resolution === 'retry' ? '최신 revision 재시도' : '취소로 먼저 저장된 현황 유지'}`, async () => {
    const { saveSchoolSnapshotForUser } = await import('./persistence-core.ts');
    let row = null;
    const calls = [];
    const results = [];
    const repository = {
      async findByUserId() { return { row: structuredClone(row), error: null }; },
      async saveForUser(_userId, snapshot, expectedRevision) {
        if ((row?.revision ?? null) !== expectedRevision) return { error: null, conflict: true };
        const { personalRequirements, ...school } = snapshot;
        row = { snapshot: school, personalRequirements, revision: (expectedRevision ?? 0) + 1 };
        return { error: null, conflict: false };
      },
    };
    const saveAction = async request => {
      calls.push(request);
      const result = await saveSchoolSnapshotForUser('same-account', request, repository);
      results.push(result);
      return result.ok
        ? { ...success, record: { snapshot: result.snapshot, revision: result.revision } }
        : { status: result.reason, message: result.message, latest: result.latest };
    };
    const first = mount();
    const second = mount();
    try {
      for (const view of [first, second]) {
        await view.render(createElement(GraduationView, { initialSnapshot: null, initialRevision: null, saveAction }));
        await paste(view.container, '', providedSchoolMarkdown);
        await click(view.container, '추출 결과 미리보기');
      }
      await setInput(first.container.querySelector('input[type="date"]'), '2026-12-18');
      await setInput(second.container.querySelector('input[type="date"]'), '2026-12-20');
      await setInput(second.container.querySelector('[aria-label="total 취득값"]'), '60');
      const textarea = second.container.querySelector('textarea');
      const raw = textarea.value;
      await click(first.container, '확인 후 내 현황에 반영');
      const firstSaved = structuredClone(row);
      await click(second.container, '확인 후 내 현황에 반영');
      assert.deepEqual(results.map(result => result.ok), [true, false]);
      assert.equal(results[1].reason, 'conflict');
      assert.deepEqual(calls.map(request => request.expectedRevision), [null, null]);
      assert.deepEqual(row, firstSaved);
      assert.equal(second.container.querySelector('textarea'), textarea, '편집 컴포넌트를 언마운트하지 않음');
      assert.equal(textarea.value, raw);
      assert.equal(second.container.querySelector('input[type="date"]').value, '2026-12-20');
      assert.equal(second.container.querySelector('[aria-label="total 취득값"]').value, '60');
      assert.match(second.container.querySelector('[role="alert"]').textContent, /다른 탭/);
      assert.match(second.container.textContent, /조회일 2026-12-18/);
      assert.match(second.container.textContent, /76학점/);
      const apply = [...second.container.querySelectorAll('button')].find(button => button.textContent === '확인 후 내 현황에 반영');
      assert.equal(apply.disabled, true);
      if (resolution === 'retry') {
        await click(second.container, '최신 현황을 확인했습니다');
        await click(second.container, '확인 후 내 현황에 반영');
        assert.equal(calls[2].expectedRevision, 1);
        assert.equal(results[2].ok, true);
        assert.equal(row.revision, 2);
        assert.equal(row.snapshot.observedOn, '2026-12-20');
        assert.equal(row.snapshot.items.find(item => item.id === 'total').acquired, 60);
        assert.match(second.container.textContent, /75학점/);
      } else {
        await click(second.container, '취소');
        assert.deepEqual(row, firstSaved);
        assert.equal(calls.length, 2);
        assert.match(second.container.textContent, /조회일 2026-12-18/);
        assert.match(second.container.textContent, /76학점/);
      }
      assert.equal(second.container.querySelector('textarea'), null);
      assert.ok([...second.container.querySelectorAll('button')].some(button => button.textContent === '다시 가져오기'));
    } finally { await first.unmount(); await second.unmount(); }
  });
}

test('최초 가져오기 편집 중 서버 현황 props가 갱신되어도 원문·미리보기·조회일 유지', async () => {
  const view = mount();
  const saveAction = async () => { throw new Error('이 테스트에서는 저장하지 않음'); };
  try {
    await view.render(createElement(GraduationView, { initialSnapshot: null, initialRevision: null, saveAction }));
    await paste(view.container, '', providedSchoolMarkdown);
    await click(view.container, '추출 결과 미리보기');
    await setInput(view.container.querySelector('input[type="date"]'), '2026-12-20');
    await setInput(view.container.querySelector('[aria-label="total 취득값"]'), '60');
    const textarea = view.container.querySelector('textarea');
    await view.render(createElement(GraduationView, { initialSnapshot: schoolFixture(), initialRevision: 1, saveAction }));
    assert.equal(view.container.querySelector('textarea'), textarea);
    assert.equal(view.container.querySelector('input[type="date"]').value, '2026-12-20');
    assert.equal(view.container.querySelector('[aria-label="total 취득값"]').value, '60');
    await click(view.container, '취소');
    assert.equal(view.container.querySelector('textarea'), null);
    assert.match(view.container.textContent, /76학점/);
  } finally { await view.unmount(); }
});

test("졸업 현황 토글은 카드와 세부 모달을 충족 예정으로 전환하고 현재 보기 복귀 시 원래 값 유지", async () => {
  localStorage.clear();
  const source = { ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-20" };
  source.items.find(item => item.id === "hexa").acquired = 20;
  source.items.find(item => item.id === "hexa").state = "short";
  const original = structuredClone(source);
  const courses = [
    { id: "english", courseCode: "ENG4", name: "English for Global Citizens Ⅳ", credits: 2, category: "general_basic", status: "in_progress", year: 2026, semester: "2", meetings: [] },
    { id: "topic", courseCode: "SOC", name: "사회학", credits: 3, category: "general_elective", topicGroup: "사회와 공동체", status: "in_progress", year: 2026, semester: "2", meetings: [] },
  ];
  const rawActivity = JSON.stringify({ saved: ["jb-english-lab"], records: [{ id: "a1", activityId: "jb-english-lab", title: "English Lab", status: "pending", expectedPoints: 10 }], interest: "" });
  localStorage.setItem("gradhelper.activities.v1.forecast-user", rawActivity);
  const previousFetch = globalThis.fetch;
  let saves = 0;
  globalThis.fetch = async (url, init) => {
    assert.equal(init?.method, undefined, "preview performs read-only requests");
    if (url === "/api/courses/session") return { ok: true, json: async () => ({ userId: "forecast-user" }) };
    if (url === "/api/courses/snapshot") return { ok: true, json: async () => ({ userId: "forecast-user", snapshot: { courses, revision: 1, updatedAt: null } }) };
    throw new Error(url);
  };
  const view = mount();
  try {
    await view.render(createElement(CourseProvider, null, createElement(ActivityProvider, null, createElement(GraduationView, { initialSnapshot: source, initialRevision: 1, saveAction: async () => { saves++; return success; } }))));
    assert.match(view.container.textContent, /76학점/);
    assert.equal([...view.container.querySelectorAll("button")].find(button => button.textContent === "현재 현황").getAttribute("aria-pressed"), "true");
    await click(view.container, "수료 예상");
    assert.match(view.container.textContent, /71학점/);
    assert.match(view.container.textContent, /충족 예정/);
    assert.match(view.container.querySelector('[aria-label="기초교양 상세 보기"]').textContent, /충족 예정/);
    assert.match(view.container.querySelector('[aria-label="자유교양 상세 보기"]').textContent, /충족 예정/);
    assert.ok([...view.container.querySelectorAll("select")].every(select => select.disabled));
    await act(async () => view.container.querySelector('[aria-label="기초교양 상세 보기"]').click());
    const iv = [...view.container.querySelectorAll("dialog h3")].find(heading => heading.textContent === "English for Global Citizens IV");
    assert.match(iv.parentElement.textContent, /충족 예정/);
    await click(view.container, "닫기");
    await click(view.container, "현재 현황");
    assert.match(view.container.textContent, /76학점/);
    assert.doesNotMatch(view.container.textContent, /충족 예정/);
    assert.ok([...view.container.querySelectorAll("select")].every(select => !select.disabled));
    assert.equal(saves, 0);
    assert.deepEqual(source, original);
    assert.equal(localStorage.getItem("gradhelper.activities.v1.forecast-user"), rawActivity);
  } finally { await view.unmount(); globalThis.fetch = previousFetch; }
});

test("다른 로그인 계정의 수강 기록을 기존 학교 현황과 결합하지 않음", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async url => url === "/api/courses/session"
    ? { ok: true, json: async () => ({ userId: "other-account" }) }
    : { ok: true, json: async () => ({ userId: "other-account", snapshot: { courses: [], revision: null, updatedAt: null } }) };
  const view = mount();
  try {
    await view.render(createElement(CourseProvider, null, createElement(GraduationView, { accountId: "original-account", initialSnapshot: { ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-20" }, saveAction: async () => success })));
    assert.match(view.container.textContent, /로그인 계정이 변경됐습니다/);
    assert.doesNotMatch(view.container.textContent, /76학점|수료 예상/);
  } finally { await view.unmount(); globalThis.fetch = previousFetch; }
});
