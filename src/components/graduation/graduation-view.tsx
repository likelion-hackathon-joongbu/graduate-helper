"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GraduationTableImport } from "@/components/graduation/graduation-table-import";
import { SchoolSnapshotView } from "@/components/graduation/school-snapshot-view";
import { evaluateSchoolSnapshot } from "@/lib/graduation/school-snapshot";
import { projectSchoolCompletion } from "@/lib/graduation/completion-projection";
import { useOptionalCourses } from "@/components/courses/provider";
import { useActivityDashboard } from "@/components/activities/provider";
import type { SnapshotLoadStatus, SnapshotRecord, SnapshotSaveAction } from "@/lib/graduation/snapshot-action-types";
import type { SchoolSnapshot } from "@/types/graduation-table";

export function GraduationView({
  initialSnapshot,
  accountId,
  initialRevision = null,
  snapshotStatus = "ready",
  saveAction,
}: { accountId?: string | null; initialSnapshot: SchoolSnapshot | null; initialRevision?: number | null; snapshotStatus?: SnapshotLoadStatus; saveAction: SnapshotSaveAction }) {
  const [record, setRecord] = useState<SnapshotRecord | null>(null);
  // First import is an active editor too: a newer server record must not unmount it.
  const [importOpen, setImportOpen] = useState(initialSnapshot === null);
  const [notice, setNotice] = useState("");
  const [forecast, setForecast] = useState(false);
  const courseState = useOptionalCourses();
  const activityState = useActivityDashboard();
  const current = record && (initialRevision === null || (record.revision ?? 0) >= initialRevision)
    ? record : { snapshot: initialSnapshot, revision: initialRevision };
  const snapshot = current.snapshot;
  const verified = Boolean(courseState?.ready && (!accountId || accountId === courseState.userId));
  const projection = snapshot ? projectSchoolCompletion(snapshot, verified ? courseState!.courses : [], verified ? activityState?.records ?? [] : []) : null;
  const persist: SnapshotSaveAction = async request => {
    const result = await saveAction(request);
    if (result.status === "success") {
      setRecord(result.record);
      if (request.operation === "replace_school") { setImportOpen(false); setNotice(result.message); }
    } else if (result.status === "conflict" && result.latest) {
      setRecord(result.latest);
    }
    return result;
  };
  if (accountId && courseState?.userId && accountId !== courseState.userId) return <Card role="alert" className="grid gap-3 p-5"><p>로그인 계정이 변경됐습니다. 현재 계정의 졸업 현황을 다시 불러와 주세요.</p><Button onClick={() => window.location.reload()}>현재 계정 현황 불러오기</Button></Card>;
  return (
    <div className="grid gap-7">
      <section className="flex flex-wrap items-start justify-between gap-4"><div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#203127] sm:text-3xl">
          {snapshot ? "졸업 현황과 남은 요건" : "학교 졸업 현황 등록"}
        </h1>
        {snapshot && <p className="mt-2 text-sm leading-6 text-[#718078]">{forecast ? "수료 후 예상 현황입니다." : "저장된 사용자 현황을 기준으로 판정합니다."} 조회일 {snapshot.observedOn}</p>}
      </div>{snapshot && !importOpen && <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="졸업 현황 보기" className="relative isolate flex rounded-xl border border-[#dce6df] bg-[#edf2ee] p-1">
          <span aria-hidden="true" className={"pointer-events-none absolute inset-y-1 left-1 -z-10 w-[calc(50%-4px)] rounded-lg bg-white shadow-sm transition-transform duration-300 motion-reduce:transition-none " + (forecast ? "translate-x-full" : "translate-x-0")} />
          <button type="button" aria-pressed={!forecast} onClick={() => setForecast(false)} className={"min-h-9 min-w-24 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#176b45] " + (!forecast ? "text-[#176b45]" : "text-[#7b8980]")}>현재 현황</button>
          <button type="button" aria-pressed={forecast} disabled={!verified} onClick={() => setForecast(true)} className={"min-h-9 min-w-24 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#176b45] disabled:opacity-50 " + (forecast ? "text-[#176b45]" : "text-[#7b8980]")}>수료 예상</button>
        </div>
        <Button variant="secondary" onClick={() => { setImportOpen(true); setForecast(false); setNotice(""); }}>다시 가져오기</Button>
      </div>}
      </section>
      {notice && <p role="status" className="text-sm text-[#176b45]">{notice}</p>}

      {snapshotStatus === "unavailable" && <Card role="alert" className="border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
        Supabase 연결 설정이 없어 사용자별 현황을 불러오거나 저장할 수 없습니다. 환경변수를 설정한 뒤 다시 시도해주세요.
      </Card>}
      {snapshotStatus === "error" && <Card role="alert" className="border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
        저장된 졸업 현황을 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.
      </Card>}
      {snapshotStatus === "ready" && !snapshot && <Card className="border-[#dce9de] bg-[#f4faf5] p-5">
        <h2 className="font-bold text-[#203127]">처음 현황을 등록해주세요</h2>
        <p className="mt-2 text-sm leading-6 text-[#718078]">학교 종합정보시스템의 졸업관리현황 표를 가져오면 내 계정에 저장됩니다. 저장 전 미리보기에서 숫자와 과목 상태를 확인할 수 있습니다. 기존 브라우저 데이터는 계정에 자동으로 옮기지 않습니다.</p>
      </Card>}

      {snapshotStatus === "ready" && (!snapshot || importOpen) && <GraduationTableImport revision={current.revision} saveAction={persist} onCancel={snapshot ? () => setImportOpen(false) : undefined} />}
      {snapshot && projection && <>
        {forecast && verified && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#cde1d3] bg-[#edf6ef] px-5 py-4 text-sm text-[#355a43]">
          <p><span className="font-bold">수강 중 {projection.courseCount}과목 · 참여 활동 {projection.activityCount}개 수료 예상</span><span className="mt-1 block text-xs leading-5 text-[#637b6b]">과목 이수와 활동 점수가 정상 인정되는 경우를 가정합니다.</span></p>
          {projection.excludedCourses > 0 && <p className="text-xs">중복·정보 누락 {projection.excludedCourses}과목 확인 필요</p>}
          {projection.recognitionReviewCount > 0 && <p className="text-xs">인정 확인이 필요한 {projection.recognitionReviewCount}과목 포함</p>}
        </div>}
        {forecast && !verified && <p role="status" className="text-sm text-[#718078]">수강·활동 기록을 확인하는 중입니다.</p>}
        <div hidden={forecast && !verified}><SchoolSnapshotView snapshot={snapshot} revision={current.revision} evaluation={forecast ? projection.evaluation : evaluateSchoolSnapshot(snapshot)} confirmedEvaluation={projection.confirmed} forecast={forecast} expectedIds={forecast ? projection.expectedIds : undefined} saveAction={persist} /></div>
      </>}
      {!snapshot && <p className="text-xs text-[#718078]">최종 졸업사정 결과는 학교에서 확인해주세요.</p>}
    </div>
  );
}
