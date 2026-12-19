"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GraduationTableImport } from "@/components/graduation/graduation-table-import";
import { SchoolSnapshotView } from "@/components/graduation/school-snapshot-view";
import { evaluateSchoolSnapshot } from "@/lib/graduation/school-snapshot";
import type { SnapshotLoadStatus, SnapshotRecord, SnapshotSaveAction } from "@/lib/graduation/snapshot-action-types";
import type { SchoolSnapshot } from "@/types/graduation-table";

export function GraduationView({
  initialSnapshot,
  initialRevision = null,
  snapshotStatus = "ready",
  saveAction,
}: { initialSnapshot: SchoolSnapshot | null; initialRevision?: number | null; snapshotStatus?: SnapshotLoadStatus; saveAction: SnapshotSaveAction }) {
  const [record, setRecord] = useState<SnapshotRecord | null>(null);
  // First import is an active editor too: a newer server record must not unmount it.
  const [importOpen, setImportOpen] = useState(initialSnapshot === null);
  const [notice, setNotice] = useState("");
  const current = record && (initialRevision === null || (record.revision ?? 0) >= initialRevision)
    ? record : { snapshot: initialSnapshot, revision: initialRevision };
  const snapshot = current.snapshot;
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
  return (
    <div className="grid gap-7">
      <section className="flex flex-wrap items-start justify-between gap-4"><div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#203127] sm:text-3xl">
          {snapshot ? "졸업 현황과 남은 요건" : "학교 졸업 현황 등록"}
        </h1>
        {snapshot && <p className="mt-2 text-sm leading-6 text-[#718078]">저장된 사용자 현황을 기준으로 판정합니다. 조회일 {snapshot.observedOn}</p>}
      </div>{snapshot && !importOpen && <Button variant="secondary" onClick={() => { setImportOpen(true); setNotice(""); }}>다시 가져오기</Button>}
      </section>
      {notice && <p role="status" className="text-sm text-[#176b45]">{notice}</p>}

      {snapshotStatus === "unavailable" && <Card role="alert" className="border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
        Supabase 연결 설정이 없어 사용자별 현황을 불러오거나 저장할 수 없습니다. 환경변수를 설정한 뒤 다시 시도해주세요.
      </Card>}
      {snapshotStatus === "error" && <Card role="alert" className="border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
        저장된 졸업 현황을 불러오지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요. 예시 수치는 표시하지 않습니다.
      </Card>}
      {snapshotStatus === "ready" && !snapshot && <Card className="border-[#dce9de] bg-[#f4faf5] p-5">
        <h2 className="font-bold text-[#203127]">처음 현황을 등록해주세요</h2>
        <p className="mt-2 text-sm leading-6 text-[#718078]">학교 종합정보시스템의 졸업관리현황 표를 가져오면 내 계정에 저장됩니다. 저장 전 미리보기에서 숫자와 과목 상태를 확인할 수 있습니다. 기존 브라우저 데이터는 계정에 자동으로 옮기지 않습니다.</p>
      </Card>}

      {snapshotStatus === "ready" && (!snapshot || importOpen) && <GraduationTableImport revision={current.revision} saveAction={persist} onCancel={snapshot ? () => setImportOpen(false) : undefined} />}
      {snapshot && <SchoolSnapshotView snapshot={snapshot} revision={current.revision} evaluation={evaluateSchoolSnapshot(snapshot)} saveAction={persist} />}
      <p className="text-xs text-[#718078]">최종 졸업사정 결과는 학교에서 확인해주세요.</p>
    </div>
  );
}
