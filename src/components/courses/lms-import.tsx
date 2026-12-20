"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectInput, TextInput } from "@/components/ui/field";
import { semesters, type Semester } from "@/lib/courses";
import { inferCurrentCanvasTerm, mergeLmsCourses, readCanvasCourses, type CanvasCourse } from "@/lib/lms-import";
import { useCourses } from "./provider";

type ExtensionResult = { ok?: boolean; error?: string; courses?: unknown };
const formatMeeting = (meeting: CanvasCourse["meetings"][number]) => [
  `${meeting.day}요일`,
  meeting.periods?.length ? `${meeting.periods.join(", ")}교시` : "",
  meeting.start && meeting.end ? `${meeting.start}–${meeting.end === "24:00" ? "다음 날 00:00" : meeting.end}` : "",
  meeting.location,
].filter(Boolean).join(" ");

function requestCanvasCourses(): Promise<ExtensionResult> {
  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();
    const timeout = window.setTimeout(() => { window.removeEventListener("message", receive); reject(new Error("확장 프로그램의 응답이 없습니다. 확장 프로그램을 설치하고 이 화면을 새로고침해 주세요.")); }, 60000);
    function receive(event: MessageEvent) {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "gradhelper-extension" ||
          event.data?.type !== "CANVAS_COURSES_RESULT" || event.data?.requestId !== requestId) return;
      window.clearTimeout(timeout);
      window.removeEventListener("message", receive);
      resolve(event.data.result ?? {});
    }
    window.addEventListener("message", receive);
    window.postMessage({ source: "gradhelper-page", type: "GET_CANVAS_COURSES", requestId }, window.location.origin);
  });
}

export function LmsImport({ onComplete }: { onComplete: (message: string) => void }) {
  const { ready, update } = useCourses();
  const [loading, setLoading] = useState(false);
  const [imported, setImported] = useState<CanvasCourse[] | null>(null);
  const [termId, setTermId] = useState("");
  const [year, setYear] = useState("");
  const [semester, setSemester] = useState<Semester | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const termOptions = Array.from(new Map((imported ?? []).map(c => [c.termId, c.termName])).entries());
  const selected = (imported ?? []).filter(c => c.termId === termId);

  async function applyCourses(items: CanvasCourse[], targetYear: number, targetSemester: Semester, excludedTerms = 0) {
    const report: { value?: ReturnType<typeof mergeLmsCourses> } = {};
    const saved = await update(current => {
      report.value = mergeLmsCourses(current, items, targetYear, targetSemester, () => crypto.randomUUID());
      return report.value.added || report.value.updated ? report.value.courses : current;
    });
    if (!saved || !report.value) { setError("과목을 저장하지 못했습니다. 로그인 상태와 서버 연결을 확인해 주세요."); return false; }
    const missingTime = items.filter(item => !item.meetings.length).length;
    const missingSchoolCode = items.filter(item => !item.syllabus?.code).length;
    const conflicts = report.value.codeConflicts;
    const message = `${report.value.added}개 과목을 추가하고 ${report.value.updated}개 과목을 갱신했습니다.${excludedTerms ? ` 다른 학기 과목 ${excludedTerms}개는 제외했습니다.` : ""}${missingTime ? ` 수업시간을 읽지 못한 과목 ${missingTime}개.` : ""}${missingSchoolCode ? ` 계획서 과목코드를 읽지 못한 과목 ${missingSchoolCode}개.` : ""}${conflicts ? ` 직접 수정한 코드 ${conflicts}개는 유지했습니다.` : ""}`;
    setMessage("");
    setError("");
    onComplete(message);
    return true;
  }

  async function fetchCourses() {
    setLoading(true); setError(""); setMessage(""); setImported(null); setTermId("");
    try {
      const response = await requestCanvasCourses();
      if (!response.ok) throw new Error(response.error || "Canvas 과목을 불러오지 못했습니다.");
      const result = readCanvasCourses(response.courses);
      if (!result.length) { setMessage("Canvas에서 현재 등록된 학생 과목을 찾지 못했습니다. 비활성 또는 종료된 과목은 제외될 수 있습니다."); return; }
      const automaticTerm = inferCurrentCanvasTerm(result);
      if (automaticTerm) {
        const current = result.filter(item => item.termId === automaticTerm.termId);
        if (await applyCourses(current, automaticTerm.year, automaticTerm.semester, result.length - current.length)) {
          setImported(null); setTermId("");
        } else {
          setImported(result); setTermId(automaticTerm.termId);
          setYear(String(automaticTerm.year)); setSemester(automaticTerm.semester);
        }
        return;
      }
      setImported(result);
      const terms = new Set(result.map(c => c.termId));
      if (terms.size === 1) setTermId(result[0].termId);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "과목을 불러오지 못했습니다."); }
    finally { setLoading(false); }
  }

  async function addCourses() {
    const parsedYear = Number(year);
    if (!termId || !semester || !/^\d{4}$/.test(year) || parsedYear < 2000 || parsedYear > 2100) {
      setError("가져올 Canvas 학기와 기록할 연도·학기를 확인해 주세요."); return;
    }
    if (await applyCourses(selected, parsedYear, semester)) { setImported(null); setTermId(""); }
  }

  return <Card className="grid gap-3 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold">LMS 과목 가져오기</h2><p className="mt-1 text-sm text-[#718078]">웨일 또는 Chrome에서 확장 프로그램을 설치하고 Canvas에 로그인한 뒤 불러오세요.</p></div><div className="flex flex-wrap gap-2"><a href="/downloads/gradhelper-lms-extension.zip" download className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#dce6df] bg-white px-4 text-sm font-semibold text-[#25372c] transition-colors hover:bg-[#f8faf8]">확장 프로그램 다운로드</a><Button type="button" variant="secondary" disabled={!ready || loading} onClick={fetchCourses}>{loading ? "불러오는 중…" : "LMS 과목 불러오기"}</Button></div></div>
    <details className="rounded-xl bg-[#f5f8f5] p-4 text-sm leading-6 text-[#54635a]">
      <summary className="cursor-pointer font-semibold text-[#25372c]">확장 프로그램 설치 방법</summary>
      <p className="mt-2">스토어 등록 전 개발용 버전입니다. 다운로드 후 아래 순서에 따라 직접 설치해 주세요.</p>
      <ol className="mt-2 list-inside list-decimal space-y-1">
        <li>다운로드한 ZIP 파일의 압축을 풉니다.</li>
        <li>웨일은 주소창에 <code>whale://extensions</code>, Chrome은 <code>chrome://extensions</code>를 입력합니다.</li>
        <li>개발자 모드를 켜고 ‘압축해제된 확장 프로그램 로드’를 선택한 뒤 압축을 푼 폴더를 선택합니다.</li>
        <li>Canvas와 GradHelper 탭을 새로고침하고 Canvas에 로그인한 뒤 ‘LMS 과목 불러오기’를 누릅니다.</li>
      </ol>
    </details>
    <p className="text-xs leading-5 text-[#718078]">이수 상태·인정 여부를 확인하고 수정해야 학점에 집계됩니다. <a href="https://ccanvas.joongbu.ac.kr/" target="_blank" rel="noreferrer" className="font-bold text-[#176b45] underline">Canvas 열기 ↗</a></p>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="text-sm text-[#176b45]">{message}</p>}
    {imported && imported.length > 0 && <div className="grid gap-4 border-t border-[#e8ede9] pt-4">
      <p className="text-sm font-semibold">가져올 학기와 과목을 확인해 주세요.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-2 text-sm font-semibold">Canvas 학기<SelectInput value={termId} onChange={e => setTermId(e.target.value)}><option value="">학기 선택</option>{termOptions.map(([id, name]) => <option value={id} key={id}>{name}{id === "unknown" ? "" : ` (${id})`}</option>)}</SelectInput></label>
        <label className="grid gap-2 text-sm font-semibold">기록할 연도<TextInput type="number" min="2000" max="2100" placeholder="예: 2026" value={year} onChange={e => setYear(e.target.value)} /></label>
        <label className="grid gap-2 text-sm font-semibold">기록할 학기<SelectInput value={semester} onChange={e => setSemester(e.target.value as Semester | "")}><option value="">학기 선택</option>{Object.entries(semesters).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</SelectInput></label>
      </div>
      <p className="text-xs text-[#718078]">Canvas 학기가 불분명하면 먼저 학교 LMS에서 확인해 주세요. Canvas 코드는 학사 과목코드와 다를 수 있습니다.</p>
      {termId && <div className="rounded-xl bg-[#f5f8f5] p-3"><p className="text-sm font-semibold">선택한 학기 {selected.length}개 과목</p><ul className="mt-2 grid gap-3 text-sm text-[#54635a]">{selected.map(course => <li key={course.id} className="border-t border-[#e1eae3] pt-2"><p className="font-semibold">{course.syllabus?.name || course.name} · {course.syllabus?.code || course.code || "코드 확인 필요"}</p><p>{course.syllabus?.credits != null ? `${course.syllabus.credits}학점` : "학점 확인 필요"} · {course.syllabus?.category || "이수구분 확인 필요"} · {course.meetings.length ? course.meetings.map(formatMeeting).join(" / ") : "수업 시간 확인 필요"}</p>{course.syllabus?.instructor && <p>담당교수: {course.syllabus.instructor}</p>}{course.syllabus?.overview && <details><summary className="cursor-pointer font-semibold text-[#176b45]">수업 개요 보기</summary><p className="mt-1 whitespace-pre-wrap leading-6">{course.syllabus.overview}</p></details>}</li>)}</ul></div>}
      <div><Button type="button" disabled={!termId || !year || !semester} onClick={addCourses}>선택 학기 과목 추가</Button></div>
    </div>}
  </Card>;
}
