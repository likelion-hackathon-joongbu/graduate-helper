"use client";

import { useState, type ClipboardEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectInput, TextInput } from "@/components/ui/field";
import { parseSchoolTable } from "@/lib/graduation/table-parser";
import { normalizeSchoolSnapshot } from "@/lib/graduation/school-snapshot";
import type { SnapshotSaveAction } from "@/lib/graduation/snapshot-action-types";
import type { SchoolItem, SchoolSnapshot, SchoolTableDraft } from "@/types/graduation-table";

const formats = { html: "HTML 표", markdown: "마크다운 표", tsv: "탭 구분 표", unsupported: "지원 형식 확인 필요" };

export function GraduationTableImport({ saveAction, revision = null, onCancel }: { saveAction: SnapshotSaveAction; revision?: number | null; onCancel?: () => void }) {
  // Freeze the revision when the editor opens, even if a revalidation updates the cards.
  const [expectedRevision, setExpectedRevision] = useState(revision);
  const [reviewRequired, setReviewRequired] = useState(false);
  const [latestRevision, setLatestRevision] = useState<number | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [clipboardHtml, setClipboardHtml] = useState("");
  const [draft, setDraft] = useState<SchoolTableDraft | null>(null);
  const [observedOn, setObservedOn] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const plain = event.clipboardData.getData("text/plain");
    setClipboardHtml(html);
    setText(plain);
    setDraft(null); setMessage(""); setError("");
  }
  function extract(event: FormEvent) {
    event.preventDefault(); setMessage(""); setError("");
    try { setDraft(parseSchoolTable({ html: clipboardHtml, text })); }
    catch (error) { setError((error as Error).message); setDraft(null); }
  }
  function updateItem(id: string, patch: Partial<SchoolItem>) {
    setDraft(current => current && ({ ...current, items: current.items.map(item => {
      if (item.id !== id) return item;
      const next = { ...item, ...patch, issue: null };
      if (patch.section && item.kind === "course") next.id = `${patch.section}-course:${item.id.slice(item.id.indexOf(":") + 1)}`;
      if (next.acquired !== null && next.required !== null) next.state = next.acquired >= next.required ? "met" : "short";
      return next;
    }) }));
    setError("");
  }
  async function apply() {
    if (!draft) return;
    let snapshot: SchoolSnapshot;
    try {
      snapshot = normalizeSchoolSnapshot({ ...draft, version: 1, observedOn });
    } catch (error) {
      setError(error instanceof Error ? error.message : "현황 입력값을 확인해주세요.");
      return;
    }
    setSaving(true);
    try {
      const result = await saveAction({ operation: "replace_school", expectedRevision, snapshot });
      if (result.status !== "success") {
        setError(result.message);
        if (result.status === "conflict") { setReviewRequired(true); setLatestRevision(result.latest?.revision); }
        return;
      }
      setDraft(null); setText(""); setClipboardHtml(""); setError("");
      setMessage("확인한 현황을 내 계정에 저장했습니다. 졸업 체크와 홈에 같은 결과가 반영됩니다.");
    } catch {
      setError("현황을 저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.");
    } finally {
      setSaving(false);
    }
  }

  return <Card className="p-5 sm:p-6">
    <h2 className="font-bold text-[#203127]">졸업관리현황 표 가져오기</h2>
    <p className="mt-2 text-sm leading-6 text-[#718078]">학교 종합정보시스템의 졸업관리현황 표를 복사해 붙여넣어주세요. 표 분석은 브라우저에서 처리하며 원문·이름·학번을 전송하거나 저장하지 않습니다.</p>
    <form onSubmit={extract} className="mt-4 grid gap-3">
      <label htmlFor="graduation-table" className="text-sm font-semibold text-[#304036]">학교 표 붙여넣기</label>
      <textarea id="graduation-table" rows={7} value={text} onPaste={paste} onChange={event => { setText(event.target.value); setClipboardHtml(""); setDraft(null); setError(""); setMessage(""); }} placeholder={clipboardHtml ? "HTML 표를 붙여넣었습니다. 추출 결과 미리보기를 눌러주세요." : "학교 표를 선택해 복사한 뒤 여기에 붙여넣으세요. 마크다운 표와 탭 구분 텍스트도 사용할 수 있습니다."} className="w-full rounded-xl border border-[#dce5de] bg-white p-3 text-sm leading-6 text-[#23352a]" />
      <div className="flex gap-3"><Button type="submit" className="w-fit" disabled={saving || (!text && !clipboardHtml)}>추출 결과 미리보기</Button>{onCancel && !draft && <Button type="button" variant="secondary" disabled={saving} onClick={onCancel}>취소</Button>}</div>
    </form>
    {draft && <section className="mt-6 border-t border-[#e8ede9] pt-5">
      <h3 className="font-bold text-[#304036]">미리보기 · {formats[draft.format]}</h3>
      <p className="mt-2 text-sm leading-6 text-[#718078]">숫자와 개별 과목·주제군 상태를 확인하고 수정해주세요. 확인 필요 항목은 그대로 남길 수 있습니다. 반영 버튼을 누르면 기존 현황 전체를 교체합니다.</p>
      {draft.unsupported && <p role="status" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">일부 행의 형식을 인식하지 못했습니다. 해당 항목은 확인 필요이며, 표 제목과 열 머리글을 포함해 다시 복사할 수 있습니다.</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold">학교 현황 조회일<TextInput id="school-observed-on" type="date" value={observedOn} onChange={event => setObservedOn(event.target.value)} /></label>
        <label className="grid gap-2 text-sm font-semibold">다전공 신청 여부<SelectInput value={draft.multiMajor} onChange={event => setDraft({ ...draft, multiMajor: event.target.value as SchoolTableDraft["multiMajor"] })}><option value="unknown">확인 필요</option><option value="none">신청내역 없음</option><option value="applied">신청내역 있음</option></SelectInput></label>
      </div>
      <div className="mt-5 grid gap-3">{draft.items.map(item => <div key={item.id} className="rounded-xl border border-[#e8ede9] p-4">
        <h4 className="text-sm font-semibold text-[#304036]">{item.kind === "course" && item.section === "basic" ? "기초교양 · " : item.kind === "course" && item.section === "core" ? "핵심교양 · " : ""}{item.label}{item.basis !== "confirmed" ? ` · ${item.basis === "pending" ? "인정 대기" : "수강 예정"}` : ""}</h4>
        {item.section === "unknown" && <label className="mt-3 grid max-w-sm gap-1 text-xs text-[#718078]">과목 영역 확인<SelectInput aria-label={`${item.id} 과목 영역`} value={item.section} onChange={event => updateItem(item.id, { section: event.target.value as SchoolItem["section"] })}><option value="unknown">확인 필요</option><option value="basic">기초교양</option><option value="core">핵심교양</option></SelectInput></label>}
        {item.issue && <p className="mt-1 text-xs text-[#9a6a12]">{item.issue === "conflict" ? "확인 필요 · 값 또는 상태 충돌" : "확인 필요 · 값이나 상태 누락"}</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-xs text-[#718078]">취득값 ({item.unit})<TextInput aria-label={`${item.id} 취득값`} type="number" min="0" max="10000" step="0.5" value={item.acquired ?? ""} placeholder="확인 필요" onChange={event => updateItem(item.id, { acquired: event.target.value === "" ? null : event.target.valueAsNumber })} /></label>
          <label className="grid gap-1 text-xs text-[#718078]">기준값 ({item.unit})<TextInput aria-label={`${item.id} 기준값`} type="number" min="0" max="10000" step="0.5" value={item.required ?? ""} placeholder="확인 필요" onChange={event => updateItem(item.id, { required: event.target.value === "" ? null : event.target.valueAsNumber })} /></label>
          <label className="grid gap-1 text-xs text-[#718078]">표의 이수 상태<SelectInput aria-label={`${item.id} 이수 상태`} value={item.state} disabled={item.acquired !== null && item.required !== null} onChange={event => updateItem(item.id, { state: event.target.value as SchoolItem["state"] })}><option value="unknown">확인 필요</option><option value="met">이수·충족</option><option value="short">미이수·부족</option></SelectInput></label>
        </div>
      </div>)}</div>
      <div className="mt-5 flex flex-wrap gap-3"><Button type="button" onClick={apply} disabled={saving || reviewRequired}>{saving ? "저장 중…" : "확인 후 내 현황에 반영"}</Button><Button type="button" variant="secondary" onClick={() => { setDraft(null); setText(""); setClipboardHtml(""); setError(""); setReviewRequired(false); onCancel?.(); }} disabled={saving}>취소</Button></div>
    </section>}
    {message && <p role="status" className="mt-4 text-sm text-[#176b45]">{message}</p>}
    {reviewRequired && latestRevision !== undefined && <Button type="button" variant="secondary" onClick={() => { setExpectedRevision(latestRevision); setReviewRequired(false); setError(""); }}>최신 현황을 확인했습니다</Button>}
    {error && <p role="alert" className="mt-4 text-sm text-amber-900">{error}</p>}
  </Card>;
}
