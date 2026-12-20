"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SelectInput, TextInput } from "@/components/ui/field";
import { SectionHeading } from "@/components/ui/section-heading";
import { offers } from "@/data/activities";
import { changeRecord, searchActivities, summarize, type Activity, type Participation } from "@/lib/activities";
import { useActivities } from "./provider";
import { evaluateSchoolSnapshot } from "@/lib/graduation/school-snapshot";
import type { SchoolSnapshot } from "@/types/graduation-table";
import { useCourses } from "@/components/courses/provider";
import { getArchivedActivities } from "@/lib/activity-storage";

const labels = { none: "기록 없음", planned: "참여 예정", pending: "인정 대기", recognized: "인정 완료" };
const categories = Array.from(new Set(offers.map(a => a.category)));

function RecordForm({ activity, record }: { activity: Pick<Activity, "id" | "title" | "advertisedHexaPoints">; record?: Participation }) {
  const { setRecords, ready } = useActivities();
  const [status, setStatus] = useState<keyof typeof labels>(record?.status ?? "none");
  return (
    <form className="mt-4 grid gap-3 border-t border-[#e8ede9] pt-4 text-sm" onSubmit={event => {
      event.preventDefault();
      const points = Number(new FormData(event.currentTarget).get("points"));
      if (setRecords(previous => changeRecord(previous, activity, status, points))) event.currentTarget.closest("details")?.removeAttribute("open");
    }}>
      <label>참여 상태
        <SelectInput value={status} onChange={e => setStatus(e.target.value as keyof typeof labels)}>
          {Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </SelectInput>
      </label>
      {status !== "none" && <label>{status === "recognized" ? "학교에서 인정한 점수" : "예상 점수"}
        <TextInput key={status} name="points" required type="number" min="0" max="10000" step="0.1"
          defaultValue={record?.status === status ? (record.status === "recognized" ? record.recognizedPoints : record.expectedPoints)
            : status === "recognized" ? "" : activity.advertisedHexaPoints} />
      </label>}
      <Button disabled={!ready || (!record && status === "none")}>{status === "none" ? "기록 삭제" : "기록 반영"}</Button>
    </form>
  );
}

export function ActivitiesView({ snapshot = null }: { snapshot?: SchoolSnapshot | null }) {
  const { editorKey } = useCourses();
  return <ActivitiesContent key={editorKey} snapshot={snapshot} />;
}

function ActivitiesContent({ snapshot }: { snapshot: SchoolSnapshot | null }) {
  const { saved, setSaved, records, interest, setInterest, dashboard, ready, error } = useActivities();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("전체");
  const totals = summarize(records);
  const school = snapshot ? evaluateSchoolSnapshot(snapshot) : null;
  const results = searchActivities(offers, query, interest).filter(a =>
    tab === "전체" || (tab === "관심 저장" ? saved.includes(a.id) : records.some(r => r.activityId === a.id)));
  const archived = getArchivedActivities(saved, records).filter(activity =>
    activity.title.toLowerCase().includes(query.trim().toLowerCase()) &&
    (tab === "전체" || (tab === "관심 저장" ? activity.saved : Boolean(activity.record))));
  return <div className="grid gap-6">
    <section className="rounded-3xl bg-[#155f3d] p-6 text-white sm:p-8">
      <h1 className="text-2xl font-bold">교내 활동</h1>
      <p className="mt-2 text-sm leading-6 text-[#d4e9da]">학교 인정 HEXA {school?.hexa.recognized === null || !school ? "확인 필요" : `${school.hexa.recognized}점`} {snapshot && `· 조회일 ${snapshot.observedOn}`}</p>
      <h2 className="mt-5 text-sm font-semibold">활동별 내 입력 기록</h2>
      <div aria-live="polite" className="mt-6 grid grid-cols-3 gap-2">
        {([["인정 완료", totals.recognizedPoints], ["인정 대기", totals.pendingPoints], ["참여 예정", totals.plannedPoints]] as const).map(([label, points]) =>
          <div key={label}><p className="text-xs text-[#d4e9da]">{label}</p><strong className="text-2xl">{ready ? `${points}점` : "확인 중"}</strong></div>)}
      </div>
      <p className="mt-4 text-sm">내 입력 기록은 이 브라우저에 계정별로 저장됩니다. 졸업 판정에는 학교에서 가져온 HEXA 현황을 사용합니다.</p>
      {totals.review && <p role="alert">중복 기록은 확인이 필요해 합산에서 제외했어요.</p>}
    </section>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <section>
      <SectionHeading title="활동 찾기" description="학교 공식 프로그램 안내입니다. 신청 기간과 참여 조건은 학교 공지에서 확인해주세요." />
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <TextInput type="search" aria-label="활동 검색" placeholder="활동명이나 키워드 검색" value={query} onChange={e => setQuery(e.target.value)} />
        <SelectInput aria-label="관심 분야" disabled={!ready} value={interest} onChange={e => setInterest(e.target.value)}>
          <option value="">모든 분야</option>{categories.map(c => <option key={c}>{c}</option>)}
        </SelectInput>
      </div>
      <div className="my-4 flex flex-wrap gap-2">{["전체", "관심 저장", "내 기록"].map(name =>
        <Button key={name} size="sm" aria-pressed={tab === name} variant={tab === name ? "primary" : "secondary"} onClick={() => setTab(name)}>{name}</Button>)}</div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {results.map(a => {
          const marked = saved.includes(a.id);
          const record = records.find(r => r.activityId === a.id);
          const recommendation = dashboard.recommendations.find(r => r.id === a.id);
          return <Card key={a.id} className="p-5">
            <div className="flex items-center justify-between gap-2"><Badge>{a.category}</Badge>
              <Button size="sm" variant="secondary" disabled={!ready} aria-pressed={marked} onClick={() => setSaved(previous => marked ? previous.filter(id => id !== a.id) : [...previous, a.id])}>{marked ? "저장 취소" : "관심 저장"}</Button></div>
            <h2 className="mt-3 text-lg font-bold">{a.title}</h2>
            <p className="my-2 text-sm text-[#54635a]">{a.description}</p>
            {recommendation && <p className="mb-3 text-xs font-semibold text-[#176b45]">추천 · {recommendation.reason === a.description ? "새롭게 살펴볼 활동" : recommendation.reason}</p>}
            <p className="text-xs text-[#54635a]">안내 HEXA {a.pointDetails ?? (a.advertisedHexaPoints === undefined ? "확인 필요" : a.advertisedHexaPoints + "점")} · 운영 시기 {a.schedule}</p>
            <a href={a.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-[#176b45]">학교 프로그램 안내 ↗</a>
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-[#176b45]">{record ? labels[record.status] + " " + (record.status === "recognized" ? record.recognizedPoints : record.expectedPoints) + "점 · 수정" : "참여 기록 추가"}</summary>
              <RecordForm key={JSON.stringify(record)} activity={a} record={record} />
            </details>
          </Card>;
        })}
        {!results.length && !archived.length && <Card className="p-6 text-sm">조건에 맞는 활동이 없습니다. <Button variant="ghost" onClick={() => { setQuery(""); setInterest(""); setTab("전체"); }}>전체 보기</Button></Card>}
      </div>
    </section>
    {archived.length > 0 && <section aria-label="이전 활동 기록">
      <SectionHeading title="이전 활동 기록" />
      <div className="grid items-start gap-4 lg:grid-cols-2">{archived.map(activity => <Card key={activity.id} className="p-5">
        <div className="flex items-center justify-between gap-2"><Badge tone="gray">이전 활동</Badge><Button disabled={!ready} size="sm" variant="secondary" aria-pressed={activity.saved} onClick={() => setSaved(previous => activity.saved ? previous.filter(id => id !== activity.id) : [...previous, activity.id])}>{activity.saved ? "저장 취소" : "관심 저장"}</Button></div>
        <h2 className="mt-3 text-lg font-bold">{activity.title}</h2>
        <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-[#176b45]">{activity.record ? `${labels[activity.record.status]} ${activity.record.status === "recognized" ? activity.record.recognizedPoints : activity.record.expectedPoints}점 · 수정` : "참여 기록 추가"}</summary>
          <RecordForm key={JSON.stringify(activity.record)} activity={activity} record={activity.record} />
        </details>
      </Card>)}</div>
    </section>}
  </div>;
}
