"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { certificationOptions, demoGraduationCriteria } from "@/data/graduation-criteria";
import { createGraduationExample } from "@/data/graduation-example";
import { evaluateGraduation } from "@/lib/graduation/evaluate";
import type { EvaluationMode, RequirementStatus } from "@/types/graduation";
import { GraduationTableImport } from "@/components/graduation/graduation-table-import";
import { SchoolSnapshotView } from "@/components/graduation/school-snapshot-view";
import { useSchoolSnapshot } from "@/lib/graduation/use-school-snapshot";
import { evaluateSchoolSnapshot } from "@/lib/graduation/school-snapshot";

const statusLabels: Record<RequirementStatus, string> = { met: "충족", short: "부족", needs_review: "확인 필요" };
const recognitionLabels = { recognized: "인정 완료", pending: "인정 대기", planned: "참여 예정" };
const student = createGraduationExample();
const criteria = demoGraduationCriteria;

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <Card className="p-5"><p className="text-sm font-semibold text-[#76837b]">{label}</p><p className="mt-3 text-2xl font-extrabold tracking-tight text-[#223329]">{value}</p><p className="mt-2 text-xs leading-5 text-[#7b8980]">{detail}</p></Card>;
}

export function GraduationView() {
  const snapshot = useSchoolSnapshot();
  const [mode, setMode] = useState<EvaluationMode>("confirmed");
  const evaluation = evaluateGraduation(criteria, student, mode);
  const { summary } = evaluation;
  const totalTarget = evaluation.results.find(rule => rule.id === "total")?.target;
  const hexaTarget = evaluation.results.find(rule => rule.kind === "hexa")?.target;
  const requiredValue = summary.requiredCoursesNeedReview ? "확인 필요" : `${summary.missingRequiredCourses.length}과목`;
  const sorted = [...evaluation.results].sort((a, b) => Number(a.status === "met") - Number(b.status === "met"));

  return (
    <div className="grid gap-7">
      <section>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#203127] sm:text-3xl">졸업까지 남은 요건</h1>
        {!snapshot && <p className="mt-2 text-sm leading-6 text-[#718078]">고양캠퍼스 · 정보보호학전공 · 2026학번 · 단일전공 · 일반 신입학</p>}
      </section>
      <GraduationTableImport />
      {snapshot ? <SchoolSnapshotView evaluation={evaluateSchoolSnapshot(snapshot)} /> : <>

      <Card className="p-5">
        <fieldset className="flex flex-wrap gap-4 text-sm text-[#304036]">
          <legend className="mb-2 text-xs font-semibold text-[#7b8980]">계산 범위</legend>
          <label className="flex min-h-10 items-center gap-2"><input className="accent-[#176b45]" type="radio" name="graduation-mode" checked={mode === "confirmed"} onChange={() => setMode("confirmed")} />확정 취득</label>
          <label className="flex min-h-10 items-center gap-2"><input className="accent-[#176b45]" type="radio" name="graduation-mode" checked={mode === "plan"} onChange={() => setMode("plan")} />계획 포함</label>
        </fieldset>
      </Card>

      <section aria-live="polite" aria-atomic="true">
        <SectionHeading title={evaluation.status === "met" && mode === "plan" ? "계획상 요건 충족" : `현재 판정 · ${statusLabels[evaluation.status]}`} description={mode === "confirmed" ? "이수 완료 과목과 인정 완료 HEXA만 반영합니다." : "이수 완료·수강 중·수강 예정 과목과 대기·예정 HEXA 예상 점수를 포함한 전망입니다."} />
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard label="남은 총학점" value={summary.remainingCredits === null ? "확인 필요" : `${summary.remainingCredits}학점`} detail={`${mode === "confirmed" ? evaluation.credits.earned : evaluation.credits.withPlan}학점 집계 · 기준 ${totalTarget ?? "확인 필요"}학점`} />
          <SummaryCard label="남은 지정 필수과목" value={requiredValue} detail={summary.requiredCoursesNeedReview ? "2026학번 공식 과목 목록·코드 대조 필요" : summary.missingRequiredCourses.join(", ") || "현재 적용 기준의 지정 과목 충족"} />
          <SummaryCard label="부족한 HEXA" value={summary.hexaRemaining === null ? "확인 필요" : `${summary.hexaRemaining}점`} detail={`인정 완료 ${evaluation.hexa.recognized}점 · 기준 ${hexaTarget ?? "확인 필요"}점`} />
        </div>
        {evaluation.issues.length > 0 && <Card className="mt-4 border-amber-200 bg-amber-50 p-4"><ul className="list-inside list-disc text-sm leading-6 text-amber-900">{evaluation.issues.map(issue => <li key={issue}>{issue}</li>)}</ul></Card>}
      </section>

      <section>
        <SectionHeading title="요건별 이수 현황" description="부족하거나 확인이 필요한 요건부터 표시합니다." />
        <div className="grid gap-3 lg:grid-cols-2">
          {sorted.map(rule => <Card key={rule.id} className="p-5">
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-[#304036]">{rule.label}</h3><Badge tone={rule.status === "met" ? "green" : "amber"}>{statusLabels[rule.status]}</Badge></div>
            <p className="mt-3 text-sm font-semibold text-[#536258]">{rule.remaining === null ? "기준 또는 인정 내역 확인 필요" : `${rule.current} / ${rule.target}${rule.unit} · ${rule.remaining}${rule.unit} 부족`}</p>
          </Card>)}
        </div>
      </section>

      <section>
        <SectionHeading title="HEXA 인정 내역" />
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <SummaryCard label="인정 완료" value={`${evaluation.hexa.recognized}점`} detail="확정 점수에 반영" />
          <SummaryCard label="인정 대기" value={`${evaluation.hexa.pending}점`} detail="예상 점수 · 계획 포함에서 반영" />
          <SummaryCard label="참여 예정" value={`${evaluation.hexa.planned}점`} detail="예상 점수 · 계획 포함에서 반영" />
        </div>
        <Card className="divide-y divide-[#edf0ed]">{student.hexa.map(record => <div key={record.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="text-sm font-semibold text-[#304036]">{record.title}</p><p className="mt-1 text-xs text-[#7b8980]">{recognitionLabels[record.status]} · {record.status === "recognized" ? record.recognizedPoints : record.expectedPoints}점{record.status !== "recognized" ? " 예상" : ""}</p></div><Badge tone={record.status === "recognized" ? "green" : "gray"}>{recognitionLabels[record.status]}</Badge></div>)}</Card>
      </section>

      <section>
        <SectionHeading title="졸업자격인증 · 논문 기록" />
        <Card className="divide-y divide-[#edf0ed]">{student.separate.map(record => <div key={record.id} className="p-5"><p className="text-sm font-semibold text-[#304036]">{criteria.rules.find(rule => rule.id === record.ruleId)?.label ?? record.ruleId} · {recognitionLabels[record.status]}</p><p className="mt-1 text-sm text-[#718078]">{record.note}</p></div>)}</Card>
        <details className="mt-4 text-sm leading-6 text-[#718078]"><summary className="cursor-pointer font-semibold">인정 대상 자격증 16종 보기</summary><p className="mt-2">{certificationOptions.join(" · ")}</p></details>
      </section>

      <p className="text-xs text-[#718078]">최종 졸업사정 결과는 학교에서 확인해주세요.</p>
      </>}
    </div>
  );
}
