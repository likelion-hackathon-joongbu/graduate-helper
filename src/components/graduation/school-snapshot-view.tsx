"use client";

import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { SelectInput } from "@/components/ui/field";
import { certificationOptions } from "@/data/graduation-criteria";
import type { SnapshotSaveAction } from "@/lib/graduation/snapshot-action-types";
import { Button } from "@/components/ui/button";
import type { PersonalRequirements } from "@/types/graduation-table";
import type { SchoolEvaluation, SchoolResult, SchoolSnapshot } from "@/types/graduation-table";

export const schoolStatusLabels = { met: "충족", short: "부족", needs_review: "확인 필요", planned: "수강 예정", pending: "인정 대기" };

const groups = [
  { id: "major", label: "전공", primary: "major-total" },
  { id: "basic", label: "기초교양", primary: "general-basic" },
  { id: "core", label: "핵심교양", primary: "general-core" },
  { id: "topics", label: "자유교양", primary: "general-elective" },
  { id: "other", label: "졸업자격인증 · 논문", primary: "certification" },
  { id: "hexa", label: "JB-HEXA", primary: "hexa" },
  { id: "unknown", label: "영역 확인 필요", primary: "" },
];

function groupId(item: SchoolResult) {
  return ["certification", "thesis"].includes(item.id) ? "other" : item.section;
}

function groupStatus(items: SchoolResult[]): SchoolResult["status"] {
  const requirements = items.filter(item => !item.informational && item.kind !== "topic");
  if (requirements.some(item => item.status === "short")) return "short";
  if (requirements.some(item => item.status !== "met")) return "needs_review";
  return "met";
}

function itemValue(item: SchoolResult, forecast = false) {
  if (item.required === null && item.acquired === null) return item.status === "met" ? "이수" : item.status === "short" ? "미이수" : "확인 필요";
  if (item.required === null) return `${item.acquired}${item.unit} ${forecast ? "예상" : "취득"}`;
  return `${item.acquired ?? "미표시"} / ${item.required}${item.unit}`;
}

function PersonalRequirementFields({ snapshot, revision, saveAction, disabled = false }: { snapshot: SchoolSnapshot; revision: number | null; saveAction: SnapshotSaveAction; disabled?: boolean }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Partial<PersonalRequirements>>({});
  const [retryRevision, setRetryRevision] = useState<number | null>(revision);
  const personal = snapshot.personalRequirements ?? { certification: null, thesis: "unknown" };
  async function update(patch: Partial<PersonalRequirements>, expectedRevision: number | null) {
    setDraft(patch);
    setRetryRevision(expectedRevision);
    if (expectedRevision === null) { setError("현황을 새로 불러온 뒤 다시 시도해주세요."); return; }
    setSaving(true);
    try {
      const result = await saveAction({ operation: "update_personal", expectedRevision, patch });
      if (result.status === "success") { setError(""); setDraft({}); }
      else {
        setError(result.message);
        if (result.status === "conflict") setRetryRevision(result.latest?.revision ?? null);
      }
    } catch { setError("저장하지 못했습니다. 선택한 값은 유지됩니다. 다시 시도해주세요."); }
    finally { setSaving(false); }
  }
  return <div className="mt-5 grid gap-4 sm:grid-cols-2">
    <label className="grid gap-2 text-sm font-semibold">취득 자격증<SelectInput disabled={disabled || saving || !!error} value={(Object.hasOwn(draft, "certification") ? draft.certification : personal.certification) ?? ""} onChange={event => void update({ certification: event.target.value || null }, revision)}><option value="">선택해주세요</option><option value="none">미취득</option>{certificationOptions.map(name => <option key={name} value={name}>{name}</option>)}</SelectInput></label>
    <label className="grid gap-2 text-sm font-semibold">졸업논문·대체<SelectInput disabled={disabled || saving || !!error} value={draft.thesis ?? personal.thesis} onChange={event => void update({ thesis: event.target.value as PersonalRequirements["thesis"] }, revision)}><option value="unknown">선택해주세요</option><option value="met">충족</option><option value="short">미충족</option></SelectInput></label>
    {error && <div className="sm:col-span-2"><p role="alert" className="text-sm text-amber-900">{error}</p><div className="mt-3 flex gap-3"><Button type="button" disabled={disabled || saving || retryRevision === null} onClick={() => void update(draft, retryRevision)}>최신 현황 확인 후 다시 저장</Button><Button type="button" variant="secondary" disabled={saving} onClick={() => { setDraft({}); setError(""); }}>수정 취소</Button></div></div>}
  </div>;
}

export function SchoolSnapshotView({
  snapshot,
  evaluation,
  revision = null,
  saveAction,
  confirmedEvaluation,
  forecast = false,
  expectedIds,
}: { snapshot: SchoolSnapshot; evaluation: SchoolEvaluation; revision?: number | null; saveAction: SnapshotSaveAction; confirmedEvaluation?: SchoolEvaluation; forecast?: boolean; expectedIds?: Set<string> }) {
  const { summary } = evaluation;
  const value = (item: SchoolResult) => itemValue(item, forecast && confirmedEvaluation?.results.find(original => original.id === item.id)?.acquired !== item.acquired);
  const label = (item: SchoolResult) => expectedIds?.has(item.id) ? "충족 예정" : schoolStatusLabels[item.status];
  const overallLabel = forecast && evaluation.status === "met" && confirmedEvaluation?.status !== "met" ? "충족 예정" : schoolStatusLabels[evaluation.status];
  const total = evaluation.results.find(item => item.id === "total");
  const general = evaluation.results.find(item => item.id === "general-total");
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const activeGroup = groups.find(group => group.id === selected);
  const details = evaluation.results.filter(item => groupId(item) === selected);
  return <div className={"grid gap-6 rounded-2xl transition-colors duration-300 motion-reduce:transition-none " + (forecast ? "bg-[#f2f8f3]/60" : "bg-transparent")}>
    <section>
      <SectionHeading title={`${forecast ? "수료 예상 판정" : "학교 현황 판정"} · ${overallLabel}`} description={`조회일 ${evaluation.observedOn} · 다전공 ${evaluation.multiMajor === "none" ? "신청내역 없음" : evaluation.multiMajor === "applied" ? "신청내역 있음" : "신청 여부 확인 필요"}`} />
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "남은 총학점", value: summary.remainingCredits === null ? "확인 필요" : `${summary.remainingCredits}학점`, detail: `${evaluation.credits.earned ?? "확인 필요"}학점 ${forecast ? "예상" : "취득"} / 학교 기준 ${total?.required ?? "확인 필요"}학점` },
          { label: "남은 필수과목", value: summary.requiredCoursesNeedReview ? "확인 필요" : `${summary.missingRequiredCourses.length}과목`, detail: summary.missingRequiredCourses.join(", ") || "기초·핵심교양 개별 과목 기준" },
          { label: "교양 최소학점", value: general ? value(general) : "확인 필요", detail: general?.remaining === null || general?.remaining === undefined ? "확인 필요" : general.remaining > 0 ? `${general.remaining}학점 부족` : general && expectedIds?.has(general.id) ? "충족 예정" : "학점 충족" },
        ].map(metric => <Card key={metric.label} className="p-5"><p className="text-sm font-semibold text-[#76837b]">{metric.label}</p><p className="mt-3 text-2xl font-extrabold text-[#223329]">{metric.value}</p><p className="mt-2 text-xs leading-5 text-[#7b8980]">{metric.detail}</p></Card>)}
      </div>
    </section>
    <section>
      <SectionHeading title="영역별 이수 현황" />
      <div className="grid gap-4 sm:grid-cols-2">{groups.map(group => {
        const items = evaluation.results.filter(item => groupId(item) === group.id);
        if (!items.length) return null;
        const primary = items.find(item => item.id === group.primary);
        const status = group.id === "hexa" && primary ? primary.status : groupStatus(items);
        const confirmedItems = confirmedEvaluation?.results.filter(item => groupId(item) === group.id) ?? items;
        const confirmedStatus = group.id === "hexa" ? confirmedItems.find(item => item.id === "hexa")?.status : groupStatus(confirmedItems);
        const expectedGroup = forecast && status === "met" && confirmedStatus !== "met";
        const groupLabel = expectedGroup ? "충족 예정" : schoolStatusLabels[status];
        const courses = items.filter(item => item.kind === "course");
        const topics = items.find(item => item.kind === "topic_count");
        if (group.id === "hexa") return <Card key={group.id} className="p-5 sm:col-span-2">
          <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-[#304036]">{group.label}</h3><Badge tone={status === "met" ? "green" : "amber"}>{groupLabel}</Badge></div>
          {items.map(item => <div key={item.id} className="mt-5"><p className="text-xl font-bold text-[#223329]">{value(item)}</p>{item.basis !== "confirmed" && <p className="mt-2 text-sm text-[#718078]">{label(item)}</p>}</div>)}
        </Card>;
        if (group.id === "other") return <Card key={group.id} className="p-5 sm:col-span-2">
          <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-[#304036]">{group.label}</h3><Badge tone={status === "met" ? "green" : "amber"}>{groupLabel}</Badge></div>
          <PersonalRequirementFields snapshot={snapshot} revision={revision} saveAction={saveAction} disabled={forecast} />
        </Card>;
        return <button key={group.id} type="button" aria-label={`${group.label} 상세 보기`} aria-haspopup="dialog" onClick={() => { setSelected(group.id); dialog.current?.showModal(); }} className="flex flex-col rounded-2xl border border-[#e8ede9] bg-white p-5 text-left shadow-[0_3px_14px_rgba(25,53,35,0.035)] transition hover:border-[#8bac95] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#176b45]">
          <div className="flex w-full items-start justify-between gap-3"><h3 className="font-bold text-[#304036]">{group.label}</h3><Badge tone={status === "met" ? "green" : "amber"}>{groupLabel}</Badge></div>
          <p className="mt-5 text-xl font-bold text-[#223329]">{primary ? value(primary) : "세부 현황 확인"}</p>
          {primary && <p className="mt-2 text-sm text-[#718078]">학점·점수 {label(primary)}</p>}
          {courses.length > 0 && <p className="mt-2 text-sm text-[#718078]">필수과목 {courses.filter(item => item.status === "met").length} / {courses.length}개 {forecast ? "이수 예상" : "이수"}</p>}
          {topics && <p className="mt-2 text-sm text-[#718078]">주제군 {topics.acquired ?? "확인 필요"} / {topics.required ?? "확인 필요"}개 {forecast ? "이수 예상" : "이수"}</p>}
          <p className="mt-auto pt-5 text-sm font-semibold text-[#176b45]">상세 보기 <span aria-hidden="true">↗</span></p>
        </button>;
      })}</div>
    </section>
    <dialog ref={dialog} aria-labelledby="school-detail-title" onClose={() => setSelected(null)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }} className="fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-5xl overflow-hidden rounded-3xl border border-[#dce5de] bg-[#f7faf7] p-0 text-[#304036] shadow-2xl backdrop:bg-[#14251b]/50">
      <div className="flex max-h-[88dvh] flex-col" onClick={event => event.stopPropagation()}>
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e8ede9] bg-white p-5 sm:p-7">
          <h2 id="school-detail-title" className="text-xl font-bold sm:text-2xl">{activeGroup?.label}</h2>
          <button type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="상세 창 닫기" className="rounded-xl border border-[#dce5de] px-4 py-2 text-sm font-semibold hover:bg-[#f3f7f3]">닫기</button>
        </header>
        <div className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-2 sm:p-7">{details.map(item => <Card key={item.id} className="p-5">
        <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-[#304036]">{item.label}</h3>{!item.informational && <Badge tone={item.status === "met" ? "green" : "amber"}>{label(item)}</Badge>}</div>
        <p className="mt-3 text-sm text-[#536258]">{value(item)}{item.remaining !== null && item.remaining > 0 ? ` · ${item.remaining}${item.unit} 부족` : ""}</p>
        {item.issue && <p className="mt-2 text-xs text-[#9a6a12]">{item.issue === "conflict" ? "표의 값이나 상태가 서로 달라 확인이 필요합니다." : item.issue === "unsupported" ? "지원하지 않는 형식입니다." : "표에 필요한 값 또는 상태가 없습니다."}</p>}
        </Card>)}</div>
      </div>
    </dialog>
    <p className="text-xs leading-5 text-[#718078]">최종 졸업사정 결과는 학교에서 확인해주세요.</p>
  </div>;
}
