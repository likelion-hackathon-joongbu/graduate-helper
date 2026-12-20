"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextInput, SelectInput } from "@/components/ui/field";
import { categories, statuses, semesters, days, topics, summarizeCourses, overlaps, type Course, type CourseStatus, type CreditCategory, type Semester, type Meeting } from "@/lib/courses";
import { useCourses } from "./provider";
import { LmsImport } from "./lms-import";

const labelStyle = "grid gap-2 text-sm font-semibold text-[#304036]";
const emptyMeeting = (): Meeting => ({ day: "월", start: "09:00", end: "10:00", location: "" });
const semesterName = (course: Course) => `${course.year}년 ${semesters[course.semester]}`;

function CourseForm({ initial, onClose }: { initial?: Course; onClose: () => void }) {
  const { courses, save, saving } = useCourses();
  const [meetings, setMeetings] = useState<Meeting[]>(initial?.meetings ?? []);
  const [category, setCategory] = useState<CreditCategory | "">(initial ? initial.category ?? "" : "major_elective");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const credits = Number(value("credits"));
    const year = Number(value("year"));
    if (!value("courseCode") || !value("name") || !value("credits") || !category || !value("status") || !Number.isFinite(credits) || credits < 0 || credits > 30 || !Number.isInteger(year) || year < 2000 || year > 2100) {
      setError("과목명, 과목코드, 0~30학점 및 2000~2100년을 확인해 주세요."); return;
    }
    if (meetings.some(m => !(m.periods?.length && !m.start && !m.end) && (!m.start || !m.end || m.start >= m.end))) { setError("수업 시작과 종료 시간을 모두 입력하고 종료 시간이 더 늦은지 확인해 주세요."); return; }
    const course: Course = {
      id: initial?.id ?? crypto.randomUUID(), courseCode: value("courseCode"), name: value("name"), credits, category,
      year, semester: value("semester") as Semester, status: value("status") as CourseStatus,
      topicGroup: category === "general_elective" ? value("topicGroup") || undefined : undefined,
      equivalenceKey: value("equivalenceKey") || undefined,
      recognitionUncertain: form.get("recognitionUncertain") === "on", meetings,
      canvasCourseId: initial?.canvasCourseId,
      syllabusDetails: initial?.syllabusDetails,
    };
    if (await save(initial ? courses.map(c => c.id === initial.id ? course : c) : [...courses, course])) onClose();
  }
  function updateMeeting(index: number, field: keyof Meeting, value: string) {
    setMeetings(meetings.map((m, i) => i === index ? { ...m, [field]: field === "end" && value === "00:00" && m.periods?.includes(15) ? "24:00" : value } : m));
  }
  return <Card className="p-5 sm:p-6"><h2 className="mb-4 text-lg font-bold">{initial ? "과목 수정" : "과목 추가"}</h2>
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className={labelStyle}>과목명<TextInput name="name" required maxLength={100} defaultValue={initial?.name} /></label>
        <label className={labelStyle}>과목코드<TextInput name="courseCode" required maxLength={100} defaultValue={initial?.courseCode} /></label>
        <label className={labelStyle}>학점<TextInput name="credits" type="number" required min="0" max="30" step="0.5" defaultValue={initial ? initial.credits ?? "" : 3} /></label>
        <label className={labelStyle}>연도<TextInput name="year" type="number" min="2000" max="2100" required defaultValue={initial?.year ?? new Date().getFullYear()} /></label>
        <label className={labelStyle}>학기<SelectInput name="semester" defaultValue={initial?.semester ?? "1"}>{Object.entries(semesters).map(([v, label]) => <option value={v} key={v}>{label}</option>)}</SelectInput></label>
        <label className={labelStyle}>이수 상태<SelectInput name="status" required defaultValue={initial?.status === "unknown" ? "" : initial?.status ?? "planned"}><option value="" disabled>선택해 주세요</option>{Object.entries(statuses).map(([v, label]) => <option value={v} key={v}>{label}</option>)}</SelectInput></label>
        <label className={labelStyle}>이수 구분<SelectInput required value={category} onChange={e => setCategory(e.target.value as CreditCategory)}><option value="" disabled>선택해 주세요</option>{Object.entries(categories).map(([v, label]) => <option value={v} key={v}>{label}</option>)}</SelectInput></label>
        {category === "general_elective" && <label className={labelStyle}>자유교양 주제군<SelectInput name="topicGroup" defaultValue={initial?.topicGroup ?? ""}><option value="">확인 필요</option>{topics.map(t => <option key={t}>{t}</option>)}</SelectInput></label>}
        <label className={labelStyle}>동일·대체 과목 키 (선택)<TextInput name="equivalenceKey" defaultValue={initial?.equivalenceKey} placeholder="학교에서 확인한 경우 입력" /></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="recognitionUncertain" defaultChecked={initial?.recognitionUncertain} />재수강·인정 여부 확인 필요 (집계 보류)</label>
      <fieldset className="grid gap-3"><legend className="mb-2 text-sm font-bold">수업 시간 (선택)</legend>
        {meetings.map((m, i) => <div key={i} className="grid gap-2 sm:grid-cols-[90px_1fr_1fr_1fr_auto]">
          <label className={labelStyle}>요일<SelectInput value={m.day} onChange={e => updateMeeting(i, "day", e.target.value)}>{days.map(d => <option key={d}>{d}</option>)}</SelectInput></label>
          <label className={labelStyle}>시작<TextInput type="time" required={!m.periods?.length} value={m.start} onChange={e => updateMeeting(i, "start", e.target.value)} /></label>
          <label className={labelStyle}>{m.end === "24:00" ? "종료 (다음 날)" : "종료"}<TextInput type="time" required={!m.periods?.length} value={m.end === "24:00" ? "00:00" : m.end} onChange={e => updateMeeting(i, "end", e.target.value)} /></label>
          <label className={labelStyle}>강의실<TextInput value={m.location} onChange={e => updateMeeting(i, "location", e.target.value)} /></label>
          <Button type="button" variant="ghost" className="self-end" onClick={() => setMeetings(meetings.filter((_, n) => n !== i))}>시간 삭제</Button>
          {Boolean(m.periods?.length) && <p className="text-xs text-[#718078] sm:col-span-5">LMS 교시: {m.periods?.join(", ")}교시{m.start && m.end ? "" : " · 시각 확인 필요"}</p>}
        </div>)}
        <div><Button type="button" variant="secondary" size="sm" onClick={() => setMeetings([...meetings, emptyMeeting()])}>+ 수업 시간 추가</Button></div>
      </fieldset>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex gap-2"><Button type="submit" disabled={saving}>{saving ? "저장 중…" : "저장"}</Button><Button type="button" variant="secondary" onClick={onClose}>취소</Button></div>
    </form>
  </Card>;
}

export function CoursesView() {
  const { editorKey, ready, error, saving, conflict, resolveConflict, reload } = useCourses();
  return <>
    {!ready && <div className="grid gap-3"><p role="status" className="text-sm text-[#718078]">{error || "로그인과 수강 기록을 확인하는 중입니다."}</p>{error && <Button variant="secondary" onClick={reload}>다시 불러오기</Button>}</div>}
    {conflict && <Card className="mb-5 grid gap-3 border-amber-300 p-5" role="alert">
      <h2 className="font-bold">수강 기록 저장 충돌</h2>
      <p className="text-sm">최신 기록과 이번 변경 내용을 확인해 주세요. 이번 변경으로 저장하면 최신 목록 전체가 교체됩니다.</p>
      <div className="grid gap-4 sm:grid-cols-2">{[{ label: "서버 최신 기록", items: conflict.latest.courses }, { label: "이번 변경 내용", items: conflict.draft }].map(({ label, items }) => <div key={label}><h3 className="font-semibold">{label}</h3><ul className="mt-2 max-h-60 overflow-auto text-sm">{items.map(c => <li key={c.id}>{c.name} · {c.courseCode} · {c.credits ?? "미확인"}학점 · {c.status === "unknown" ? "확인 필요" : statuses[c.status]}</li>)}{!items.length && <li>과목 없음</li>}</ul></div>)}</div>
      <div className="flex flex-wrap gap-2"><Button disabled={saving} onClick={() => void resolveConflict(true)}>확인 후 이번 변경으로 저장</Button><Button disabled={saving} variant="secondary" onClick={() => void resolveConflict(false)}>이번 변경 취소하고 최신 기록 사용</Button></div>
      {error && <p className="text-sm text-rose-700">{error}</p>}
    </Card>}
    <fieldset disabled={saving || Boolean(conflict)} hidden={!ready} className="min-w-0"><CoursesViewContent key={editorKey} /></fieldset>
  </>;
}

function CoursesViewContent() {
  const { courses, ready, error, save, hasLegacy, importLegacy } = useCourses();
  const [editing, setEditing] = useState<Course | "new" | null>(null);
  const [filter, setFilter] = useState("all");
  const [ownsLegacy, setOwnsLegacy] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importFeedback, setImportFeedback] = useState("");
  function finishImport(message: string) {
    setImportFeedback(message);
    setShowImport(false);
  }
  const summary = summarizeCourses(courses);
  const semesterKeys = Array.from(new Set(courses.map(c => `${c.year}|${c.semester}`))).sort().reverse();
  const visible = courses.filter(c => filter === "all" || `${c.year}|${c.semester}` === filter);
  const timetable = visible.filter(c => c.status === "in_progress" || c.status === "planned" || (c.status === "unknown" && c.canvasCourseId)).flatMap(c => c.meetings.map(m => ({ course: c, meeting: m })));
  const hasOverlap = timetable.some((a, i) => timetable.some((b, j) => i < j && a.course.year === b.course.year && a.course.semester === b.course.semester && overlaps(a.meeting, b.meeting)));
  return <div className="grid gap-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-bold">수강 · 시간표</h1><p className="mt-2 text-sm text-[#718078]">과목을 직접 입력하면 학점과 시간표가 갱신됩니다.</p></div><div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={!ready} aria-expanded={showImport} aria-controls="courses-import" onClick={() => setShowImport(open => !open)}>과목 가져오기</Button><Button disabled={!ready} onClick={() => setEditing("new")}>+ 과목 추가</Button></div></div>
    <section id="courses-import" aria-label="과목 가져오기" hidden={!showImport}><div className="grid gap-6">
    {hasLegacy && <Card className="grid gap-3 p-5"><h2 className="font-bold">기존 브라우저 수강 기록 가져오기</h2><p className="text-sm text-[#718078]">이 브라우저에 남은 기록이 본인 기록인지 확인하고 계정에 저장해 주세요.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ownsLegacy} onChange={event => setOwnsLegacy(event.target.checked)} />기존 기록이 본인의 기록임을 확인했습니다.</label><div><Button type="button" variant="secondary" disabled={!ready || !ownsLegacy} onClick={async () => { const count = await importLegacy(); if (count !== null) finishImport(`기존 기록 ${count}개를 가져왔습니다. 중복 기록은 기존 내용을 유지했습니다.`); }}>확인 후 기존 기록 가져오기</Button></div></Card>}
    <LmsImport onComplete={finishImport} />
    </div></section>
    {importFeedback && <p role="status" className="text-sm text-[#176b45]">{importFeedback}</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div aria-live="polite" className="grid gap-3 sm:grid-cols-3">{[["확정 학점", summary.earned], ["계획 포함 학점", summary.withPlan], ["집계 보류 과목", summary.excluded.length]].map(([label, number]) => <Card key={label} className="p-5"><p className="text-sm text-[#718078]">{label}</p><p className="mt-2 text-2xl font-bold">{ready ? `${number}${label === "집계 보류 과목" ? "개" : "학점"}` : "확인 필요"}</p></Card>)}</div>
    <p className="text-xs text-[#718078]">이수 완료는 확정, 수강 중·예정은 계획에 포함합니다. 취소·미취득과 중복 또는 인정 확인이 필요한 기록은 집계하지 않습니다. 학교의 최종 인정 학점과 다를 수 있습니다.</p>
    {editing && <CourseForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-lg font-bold">학기별 과목</h2><label className={labelStyle}>학기 선택<SelectInput value={filter} onChange={e => setFilter(e.target.value)}><option value="all">전체 학기</option>{semesterKeys.map(key => { const c = courses.find(course => `${course.year}|${course.semester}` === key)!; return <option key={key} value={key}>{semesterName(c)}</option>; })}</SelectInput></label></div>
    {!visible.length ? <Card className="p-5 text-sm text-[#718078]">표시할 과목이 없습니다. 과목을 추가해 주세요.</Card> : <div className="grid gap-3">{visible.map(c => <Card key={c.id} className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="min-w-0 flex-1"><h3 className="font-bold">{c.name} <span className="text-xs text-[#718078]">{c.courseCode || "과목코드 확인 필요"}</span></h3><p className="mt-1 text-sm text-[#718078]">{semesterName(c)} · {c.category ? categories[c.category] : "이수구분 확인 필요"} · {c.credits === null ? "학점 확인 필요" : `${c.credits}학점`} · {c.status === "unknown" ? "이수 상태 확인 필요" : statuses[c.status]}</p>{summary.excluded.includes(c) && <p className="mt-1 text-xs text-amber-700">중복 또는 인정 여부 확인 필요 · 집계 보류</p>}{c.syllabusDetails && <details className="mt-3 text-sm text-[#54635a]"><summary className="cursor-pointer font-semibold text-[#176b45]">강의계획서 정보</summary>{c.syllabusDetails.courseName && <p className="mt-2">계획서 과목명: {c.syllabusDetails.courseName}</p>}{c.syllabusDetails.courseCode && <p className="mt-1">계획서 과목코드: {c.syllabusDetails.courseCode}</p>}{c.syllabusDetails.instructor && <p className="mt-1">담당교수: {c.syllabusDetails.instructor}</p>}{c.syllabusDetails.categoryLabel && <p className="mt-1">계획서 이수구분: {c.syllabusDetails.categoryLabel}</p>}{c.syllabusDetails.overview && <p className="mt-2 whitespace-pre-wrap leading-6">{c.syllabusDetails.overview}</p>}</details>}</div><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setEditing(c)}>수정</Button><Button size="sm" variant="ghost" onClick={() => { if (window.confirm(`'${c.name}' 과목을 삭제할까요?`)) save(courses.filter(x => x.id !== c.id)); }}>삭제</Button></div></Card>)}</div>}
    <section><h2 className="text-lg font-bold">주간 시간표</h2>{hasOverlap && <p role="alert" className="mt-2 text-sm text-amber-700">같은 학기에 겹치는 수업 시간이 있습니다.</p>}<div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{days.map(day => <Card key={day} className="p-4"><h3 className="font-bold">{day}요일</h3>{timetable.filter(x => x.meeting.day === day).sort((a,b) => (a.meeting.periods?.[0] ?? 99) - (b.meeting.periods?.[0] ?? 99) || a.meeting.start.localeCompare(b.meeting.start)).map(({course, meeting}, index) => <div key={`${course.id}-${index}`} className="mt-3 rounded-xl bg-[#eaf5ed] p-3 text-sm"><p className="font-bold">{course.name}</p><p>{meeting.periods?.length ? `${meeting.periods.join(", ")}교시` : ""}{meeting.start && meeting.end ? ` ${meeting.start}–${meeting.end === "24:00" ? "다음 날 00:00" : meeting.end}` : " · 시각 확인 필요"} {meeting.location}</p><p className="text-xs text-[#718078]">{semesterName(course)}{course.status === "unknown" ? " · 이수 상태 확인 필요" : ""}</p></div>)}{!timetable.some(x => x.meeting.day === day) && <p className="mt-3 text-xs text-[#98a29b]">수업 없음</p>}</Card>)}</div></section>
  </div>;
}
