"use client";

import Link from "next/link";
import { useCourses } from "@/components/courses/provider";
import { useActivities } from "@/components/activities/provider";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SectionHeading } from "@/components/ui/section-heading";
import { semesters, statuses } from "@/lib/courses";
import { createStudentPlan } from "@/lib/student-plan";
import type { SchoolSnapshot } from "@/types/graduation-table";
import type { SnapshotLoadStatus } from "@/lib/graduation/snapshot-action-types";

export function PlannerView({ snapshot, snapshotStatus }: { snapshot: SchoolSnapshot | null; snapshotStatus: SnapshotLoadStatus }) {
  const { courses, ready, error } = useCourses();
  const activityState = useActivities();
  const plan = createStudentPlan(snapshot, ready ? courses : [], activityState.saved, activityState.records);
  return <div className="grid gap-7">
    <header><h1 className="text-2xl font-extrabold tracking-tight text-[#203127]">내 계획</h1><p className="mt-2 text-sm text-[#718078]">남은 졸업요건과 등록한 수강·활동을 모아볼 수 있습니다.</p></header>
    {snapshotStatus !== "ready" && <p role="alert" className="text-sm text-amber-800">학교 현황을 불러오지 못했습니다. 졸업 체크에서 연결 상태를 확인해주세요.</p>}
    {(error || activityState.error) && <p role="alert" className="text-sm text-rose-700">{error || activityState.error}</p>}
    <section><SectionHeading title="남은 졸업요건" action={<Link href="/graduation" className="text-sm font-bold text-[#176b45]">졸업 체크 →</Link>} />
      {snapshot && <p className="mb-4 text-xs text-[#718078]">학교 현황 조회일 {snapshot.observedOn}</p>}
      <div className="grid gap-3 sm:grid-cols-2">{plan.tasks.map(task => <Link href={task.href} key={task.id}><Card className="flex h-full items-center justify-between gap-4 p-5"><h3 className="font-bold text-[#304036]">{task.title}</h3><span className="text-sm text-[#8b681c]">{task.detail}</span></Card></Link>)}</div>
      {!plan.tasks.length && <Card className="p-5 text-sm">현재 등록한 현황에서 부족한 요건이 없습니다.</Card>}
    </section>
    <section><SectionHeading title="수강 계획" action={<Link href="/courses" className="text-sm font-bold text-[#176b45]">과목 관리 →</Link>} />
      {!ready ? <Card className="p-5 text-sm">수강 기록을 불러오는 중입니다.</Card> : <div className="grid gap-3 sm:grid-cols-2">
        {plan.activeCourses.map(course => <Card key={course.id} className="p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-bold">{course.name}</h3><Badge>{course.status === "unknown" ? "이수 상태 확인 필요" : statuses[course.status]}</Badge></div><p className="mt-2 text-sm text-[#718078]">{course.year}년 {semesters[course.semester]} · {course.credits === null ? "학점 확인 필요" : `${course.credits}학점`}</p><div className="mt-3 grid gap-1 text-sm text-[#526158]">{course.meetings.map((meeting, index) => <p key={index}>{meeting.day} {meeting.periods?.length ? `${meeting.periods.join(", ")}교시 ` : ""}{meeting.start && meeting.end ? `${meeting.start}~${meeting.end === "24:00" ? "다음 날 00:00" : meeting.end}` : "시각 확인 필요"} {meeting.location}</p>)}</div></Card>)}
        {!plan.activeCourses.length && <Card className="p-5 text-sm text-[#718078]">등록한 수강 중·예정 과목이 없습니다.</Card>}
      </div>}
    </section>
    <section><SectionHeading title="관심 활동과 참여 기록" action={<Link href="/activities" className="text-sm font-bold text-[#176b45]">활동 찾기 →</Link>} />
      <div className="grid gap-3 sm:grid-cols-2">{plan.activities.map(activity => {
        const record = activityState.records.find(item => item.activityId === activity.id);
        return <Card key={activity.id} className="p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-bold">{activity.title}</h3><Badge>{record ? { planned: "참여 예정", pending: "인정 대기", recognized: "인정 완료" }[record.status] : "관심 저장"}</Badge></div><p className="mt-2 text-sm text-[#718078]">운영 시기 {activity.schedule}</p><a href={activity.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-[#176b45]">학교 프로그램 안내 ↗</a></Card>;
      })}{plan.archivedActivities.map(activity => <Card key={activity.id} className="p-5"><div className="flex items-center justify-between gap-3"><h3 className="font-bold">{activity.title}</h3><Badge tone="gray">이전 활동</Badge></div><p className="mt-2 text-sm text-[#718078]">{activity.record ? { planned: "참여 예정", pending: "인정 대기", recognized: "인정 완료" }[activity.record.status] : "관심 저장"}</p><Link href="/activities" className="mt-3 inline-flex text-sm font-semibold text-[#176b45]">내 기록 보기 →</Link></Card>)}{!plan.activities.length && !plan.archivedActivities.length && <Card className="p-5 text-sm text-[#718078]">저장한 활동이나 참여 기록이 없습니다.</Card>}</div>
    </section>
  </div>;
}
