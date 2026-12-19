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

const labels = { none: "기록 없음", planned: "참여 예정", pending: "인정 대기", recognized: "인정 완료" };
const categories = Array.from(new Set(offers.map(a => a.category)));

function RecordForm({ activity, record }: { activity: Activity; record?: Participation }) {
  const { setRecords } = useActivities();
  const [status, setStatus] = useState<keyof typeof labels>(record?.status ?? "none");
  return (
    <form className="mt-4 grid gap-3 border-t border-[#e8ede9] pt-4 text-sm" onSubmit={event => {
      event.preventDefault();
      const points = Number(new FormData(event.currentTarget).get("points"));
      setRecords(previous => changeRecord(previous, activity, status, points));
      event.currentTarget.closest("details")?.removeAttribute("open");
    }}>
      <label>참여 상태
        <SelectInput value={status} onChange={e => setStatus(e.target.value as keyof typeof labels)}>
          {Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </SelectInput>
      </label>
      {status !== "none" && <label>{status === "recognized" ? "학교에서 인정한 점수" : "예상 점수"}
        <TextInput key={status} name="points" required type="number" min="0" step="0.1"
          defaultValue={record?.status === status ? (record.status === "recognized" ? record.recognizedPoints : record.expectedPoints)
            : status === "recognized" ? "" : activity.advertisedHexaPoints} />
      </label>}
      <Button disabled={!record && status === "none"}>{status === "none" ? "기록 삭제" : "기록 반영"}</Button>
    </form>
  );
}

export function ActivitiesView() {
  const { saved, setSaved, records, interest, setInterest, dashboard } = useActivities();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("전체");
  const totals = summarize(records);
  const results = searchActivities(offers, query, interest).filter(a =>
    tab === "전체" || (tab === "관심 저장" ? saved.includes(a.id) : records.some(r => r.activityId === a.id)));
  return <div className="grid gap-6">
    <section className="rounded-3xl bg-[#155f3d] p-6 text-white sm:p-8">
      <div className="flex items-center gap-3"><h1 className="text-2xl font-bold">교내 활동</h1><Badge tone="amber">예시 데이터</Badge></div>
      <p className="mt-2 text-sm leading-6 text-[#d4e9da]">실제 모집 공지가 아닙니다. 변경한 기록은 새로고침하면 초기화됩니다.</p>
      <div aria-live="polite" className="mt-6 grid grid-cols-3 gap-2">
        {([["인정 완료", totals.recognizedPoints], ["인정 대기", totals.pendingPoints], ["참여 예정", totals.plannedPoints]] as const).map(([label, points]) =>
          <div key={label}><p className="text-xs text-[#d4e9da]">{label}</p><strong className="text-2xl">{points}점</strong></div>)}
      </div>
      <p className="mt-4 text-sm">HEXA 30점까지 {Math.max(0, 30 - totals.recognizedPoints)}점 남았어요. 대기·예정 점수는 제외했어요.</p>
      {totals.review && <p role="alert">중복 기록은 확인이 필요해 합산에서 제외했어요.</p>}
    </section>
    <section>
      <SectionHeading title="활동 찾기" description="관심 분야를 선택하면 홈 추천에도 반영됩니다." />
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
        <TextInput type="search" aria-label="활동 검색" placeholder="활동명이나 키워드 검색" value={query} onChange={e => setQuery(e.target.value)} />
        <SelectInput aria-label="관심 분야" value={interest} onChange={e => setInterest(e.target.value)}>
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
              <Button size="sm" variant="secondary" aria-pressed={marked} onClick={() => setSaved(marked ? saved.filter(id => id !== a.id) : [...saved, a.id])}>{marked ? "저장 취소" : "관심 저장"}</Button></div>
            <h2 className="mt-3 text-lg font-bold">{a.title}</h2>
            <p className="my-2 text-sm text-[#54635a]">{a.description}</p>
            {recommendation && <p className="mb-3 text-xs font-semibold text-[#176b45]">추천 · {recommendation.reason === a.description ? "새롭게 살펴볼 활동" : recommendation.reason}</p>}
            <p className="text-xs text-[#54635a]">공지 HEXA {a.advertisedHexaPoints === undefined ? "미확인" : a.advertisedHexaPoints + "점"} · {a.source.title}</p>
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold text-[#176b45]">{record ? labels[record.status] + " " + (record.status === "recognized" ? record.recognizedPoints : record.expectedPoints) + "점 · 수정" : "참여 기록 추가"}</summary>
              <RecordForm key={JSON.stringify(record)} activity={a} record={record} />
            </details>
          </Card>;
        })}
        {!results.length && <Card className="p-6 text-sm">조건에 맞는 활동이 없습니다. <Button variant="ghost" onClick={() => { setQuery(""); setInterest(""); setTab("전체"); }}>전체 보기</Button></Card>}
      </div>
    </section>
  </div>;
}
