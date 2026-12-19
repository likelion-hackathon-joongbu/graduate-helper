"use client";

import Link from "next/link";
import { useCourses } from "@/components/courses/provider";
import { summarizeCourses } from "@/lib/courses";
import { useActivityDashboard } from "@/components/activities/provider";
import { dashboardExample } from "@/data/dashboard-example";
import { emptyDashboardData } from "@/data/dashboard-empty";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { Icon } from "@/components/layout/workspace-shell";
import { createSchoolDashboardData } from "@/lib/graduation/dashboard";
import type { SchoolSnapshot } from "@/types/graduation-table";
import type { SnapshotLoadStatus } from "@/lib/graduation/snapshot-action-types";

function MetricCard({ title, value, unit, detail, icon, tone = "green" }: { title: string; value: number | null; unit: string; detail: string; icon: "book" | "target" | "spark"; tone?: "green" | "amber" }) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div><p className="text-sm font-semibold text-[#76837b]">{title}</p><p className="mt-3 text-[30px] font-extrabold tracking-[-0.04em] text-[#223329]">{value === null ? "확인 필요" : value.toLocaleString("ko-KR")}<span className="ml-1.5 text-sm font-semibold tracking-normal text-[#758279]">{value === null ? "" : unit}</span></p></div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "amber" ? "bg-[#fff4dc] text-[#a7771d]" : "bg-[#eaf5ed] text-[#176b45]"}`}><Icon name={icon} size={20} /></span>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#849087]">{detail}</p>
    </Card>
  );
}

export function DashboardView({
  demoEntry = false,
  snapshot = null,
  snapshotStatus = "ready",
}: { demoEntry?: boolean; snapshot?: SchoolSnapshot | null; snapshotStatus?: SnapshotLoadStatus }) {
  const { courses, ready, error: courseError } = useCourses();
  const credits = summarizeCourses(courses);
  const activityDashboard = useActivityDashboard();
  const visibleSnapshot = demoEntry ? null : snapshot;
  const schoolData = visibleSnapshot ? createSchoolDashboardData(emptyDashboardData, visibleSnapshot) : null;
  const baseData = demoEntry ? dashboardExample : schoolData ?? emptyDashboardData;
  const data = {
    ...baseData,
    hexa: demoEntry ? activityDashboard?.hexa ?? baseData.hexa : baseData.hexa,
    recommendations: activityDashboard?.recommendations ?? baseData.recommendations,
  };
  const plannedCredits = data.credits.withPlan !== null && data.credits.earned !== null ? data.credits.withPlan - data.credits.earned : null;
  const needsFirstRegistration = !demoEntry && snapshotStatus === "ready" && !visibleSnapshot;

  return (
    <div className="grid gap-7">
      <section className="relative overflow-hidden rounded-[26px] bg-[#155f3d] px-6 py-7 text-white sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full border-[38px] border-white/[0.055]" />
        <div className="pointer-events-none absolute right-28 top-28 h-20 w-20 rounded-full bg-[#83c797]/10 blur-xl" />
        <div className="relative max-w-3xl">
          <div className="mb-5 flex flex-wrap items-center gap-2"><Badge className="bg-white/15 text-white">{demoEntry ? "예시 데이터" : visibleSnapshot ? "학교 현황 반영" : needsFirstRegistration ? "현황 등록 전" : "현황 연결 확인 필요"}</Badge><Badge className="bg-[#f6d88a]/20 text-[#ffe7ac]">{demoEntry ? "공식 기준 아님" : visibleSnapshot ? `조회일 ${visibleSnapshot.observedOn}` : needsFirstRegistration ? "최초 등록 안내" : snapshotStatus === "unavailable" ? "Supabase 연결 필요" : "다시 시도 필요"}</Badge></div>
          <p className="text-sm font-medium text-[#c4e3ce]">{demoEntry ? "GradHelper 화면 미리보기" : "졸업 준비, 한눈에 살펴보기"}</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] sm:text-[32px]">{demoEntry ? `안녕하세요, ${data.student.major} ${data.student.admissionYear}학번 학생` : visibleSnapshot ? "학교 현황으로 졸업 준비를 확인해보세요" : needsFirstRegistration ? "졸업 현황을 먼저 등록해주세요" : "졸업 현황을 불러오지 못했습니다"}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#d4e9da]">{demoEntry ? "이 화면의 학점·HEXA 수치와 활동 유형은 UI 검토를 위한 임의 예시입니다. 실제 졸업 기준이나 모집 정보로 해석하지 마세요." : visibleSnapshot ? "학점과 HEXA는 확인 후 반영한 학교 표 기준입니다. 추천 활동·일정·할 일은 데이터가 연결되면 표시됩니다." : needsFirstRegistration ? "학교 졸업관리현황을 등록하면 학점과 HEXA 판정이 홈과 졸업 체크에 함께 반영됩니다." : snapshotStatus === "unavailable" ? "Supabase 연결을 설정한 뒤 내 졸업 현황을 확인할 수 있습니다." : "잠시 후 다시 시도해주세요. 예시 수치는 표시하지 않습니다."}</p>
          <Link href="/graduation" className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#155f3d] transition hover:bg-[#eff8f1]">{needsFirstRegistration ? "최초 현황 등록" : "졸업 체크 보기"} <Icon name="arrow" size={16} /></Link>
        </div>
      </section>

      {schoolData && <section aria-label="학교 현황 졸업요건 요약" className="grid gap-4 sm:grid-cols-3">
        <MetricCard title="남은 총학점" value={schoolData.graduation.summary.remainingCredits} unit="학점" detail="졸업 체크와 같은 학교 현황 판정" icon="book" />
        <MetricCard title="남은 필수과목" value={schoolData.graduation.summary.requiredCoursesNeedReview ? null : schoolData.graduation.summary.missingRequiredCourses.length} unit="과목" detail={schoolData.graduation.summary.missingRequiredCourses.join(", ") || "기초·핵심교양 개별 과목 기준"} icon="target" />
        <MetricCard title="부족한 HEXA" value={schoolData.graduation.summary.hexaRemaining} unit="점" detail="인정 대기 점수 제외" icon="spark" />
      </section>}

      <section aria-label="학교 기준 현황">
        <SectionHeading title="학점 요약" description={demoEntry ? "취득 학점과 계획을 포함한 예시 집계입니다." : visibleSnapshot ? "학교 조회 시점의 확정 취득입니다." : "학교 졸업 현황을 등록하면 표시됩니다."} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard title="취득 학점" value={data.credits.earned} unit="학점" detail={demoEntry ? "예시 데이터 · 공식 기준 아님" : visibleSnapshot ? "학교 표의 총 취득학점" : "등록 후 표시됩니다."} icon="book" />
          <MetricCard title={visibleSnapshot ? "조회 시점 현황" : "계획 포함"} value={data.credits.withPlan} unit="학점" detail={demoEntry ? `계획 학점 ${plannedCredits}학점을 단순 합산한 예시` : visibleSnapshot ? "예정 과목과 이중 합산 제외" : "등록 후 표시됩니다."} icon="target" />
          <MetricCard title="HEXA 인정" value={data.hexa.recognizedPoints} unit="점" detail={demoEntry ? "인정 완료 예시 점수" : visibleSnapshot ? "학교 표의 인정 완료 점수" : "등록 후 표시됩니다."} icon="spark" />
          <MetricCard title="HEXA 대기" value={data.hexa.pendingPoints} unit="점" detail={demoEntry ? "인정 대기 예시 점수 · 실제 반영 전" : visibleSnapshot ? "표에 없으면 확인 필요" : "등록 후 표시됩니다."} icon="spark" tone="amber" />
        </div>
      </section>

      {!demoEntry && <section aria-label="내 수강 기록 학점">
        <SectionHeading title="내 수강 기록" description="직접 입력하거나 LMS에서 가져온 과목 기준입니다. 학교 표와 중복될 수 있어 서로 합산하지 않습니다." action={<Link href="/courses" className="text-xs font-bold text-[#176b45]">과목 관리 <span aria-hidden="true">→</span></Link>} />
        <div className="grid gap-4 sm:grid-cols-3">
          <MetricCard title="입력한 과목 중 이수 완료" value={ready ? credits.earned : null} unit="학점" detail={courseError || (ready ? "입력한 이수 완료 과목 기준" : "과목 기록 불러오는 중")} icon="book" />
          <MetricCard title="입력한 과목의 계획 포함" value={ready ? credits.withPlan : null} unit="학점" detail="이수 완료·수강 중·예정 과목 기준" icon="target" />
          <MetricCard title="확인 필요한 과목" value={ready ? credits.excluded.length : null} unit="과목" detail="중복 또는 인정 확인 전까지 집계 보류" icon="spark" tone="amber" />
        </div>
        <Card className="mt-4 overflow-hidden">
          <div className="grid grid-cols-3 gap-3 border-b border-[#edf0ed] bg-[#fafbfa] px-5 py-3 text-xs font-semibold text-[#8a958d]"><span>입력한 이수 구분</span><span>이수 완료</span><span>계획 포함</span></div>
          {credits.areas.map(area => <div key={area.id} className="grid grid-cols-3 gap-3 border-b border-[#edf0ed] px-5 py-3 text-sm last:border-0"><span className="font-semibold">{area.label}</span><span>{ready ? `${area.earnedCredits}학점` : "확인 필요"}</span><span>{ready ? `${area.withPlan}학점` : "확인 필요"}</span></div>)}
        </Card>
      </section>}

      <div className="grid gap-7 xl:grid-cols-[1.2fr_0.8fr]">
        <section>
          <SectionHeading title="영역별 이수 현황" description={demoEntry ? "영역 이름과 수치는 화면 확인용 예시입니다." : visibleSnapshot ? "학교 표의 영역별 값이며 소계는 하위 영역을 포함합니다." : "학교 현황 등록 후 표시됩니다."} action={<Badge tone="gray">{demoEntry ? "예시" : visibleSnapshot ? "학교 표 기준" : "등록 후 표시"}</Badge>} />
          <Card className="overflow-hidden">
            <div className="hidden grid-cols-[1.1fr_0.8fr_0.8fr_0.8fr] gap-3 border-b border-[#edf0ed] bg-[#fafbfa] px-5 py-3 text-xs font-semibold text-[#8a958d] sm:grid"><span>영역</span><span>취득</span><span>계획</span><span>포함 합계</span></div>
            {data.creditAreas.length > 0 ? <div className="divide-y divide-[#edf0ed]">
              {data.creditAreas.map((area) => (
                <div key={area.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1.1fr_0.8fr_0.8fr_0.8fr] sm:items-center sm:gap-3">
                  <div><p className="text-sm font-bold text-[#304036]">{area.label}</p><p className="mt-1 text-xs text-[#98a29b] sm:hidden">{area.note}</p></div>
                  <p className="text-xs text-[#78857c] sm:text-sm"><span className="sm:hidden">취득 </span>{area.earnedCredits === null ? "확인 필요" : `${area.earnedCredits}학점`}</p>
                  <p className="text-xs text-[#78857c] sm:text-sm"><span className="sm:hidden">계획 </span>{area.plannedCredits === null ? "미제공" : `${area.plannedCredits}학점`}</p>
                  <p className="text-sm font-bold text-[#176b45]">{area.earnedCredits === null ? "확인 필요" : `${area.earnedCredits + (area.plannedCredits ?? 0)}학점`}</p>
                </div>
              ))}
            </div> : <p className="px-5 py-6 text-sm text-[#78857c]">{demoEntry ? "표시할 영역이 없습니다." : "학교 졸업 현황을 등록하면 영역별 취득 현황이 표시됩니다."}</p>}
            {data.creditAreas.length > 0 && <div className="border-t border-[#edf0ed] px-5 py-3 text-xs leading-5 text-[#8a958d]">{visibleSnapshot ? "필수과목과 주제군 상태는 졸업 체크에서 별도로 확인해주세요." : "공식 이수 영역·필요 학점·졸업 여부를 나타내지 않습니다."}</div>}
          </Card>
        </section>

        <section>
          <SectionHeading title="추천 활동" description={demoEntry || activityDashboard ? "관심 분야에 맞춘 시연용 활동입니다." : "활동 데이터가 연결되면 표시됩니다."} action={<Link href="/activities" className="text-xs font-bold text-[#176b45]">활동 화면 <span aria-hidden="true">→</span></Link>} />
          {data.recommendations.length > 0 ? <div className="grid gap-3">
            {data.recommendations.map((activity) => (
              <Card key={activity.id} className="p-4">
                <div className="flex items-start justify-between gap-3"><div><Badge>{activity.category}</Badge><h3 className="mt-3 text-sm font-bold text-[#2c3b31]">{activity.title}</h3><p className="mt-1.5 text-xs leading-5 text-[#849087]">{activity.reason}</p></div><Icon name="arrow" size={17} /></div>
                <p className="mt-3 border-t border-[#eef1ef] pt-3 text-[11px] text-[#a1772d]">모집 여부·기간·인정 정보 미확인</p>
              </Card>
            ))}
          </div> : <Card className="p-5 text-sm leading-6 text-[#78857c]">{activityDashboard ? "추천할 시연용 활동이 없습니다." : demoEntry ? "예시 활동이 없습니다." : "연결된 활동 데이터가 없습니다."}</Card>}
        </section>
      </div>

      <div className="grid gap-7 xl:grid-cols-2">
        <section>
          <SectionHeading title="다가오는 일정" description={demoEntry ? "예시 일정 · 실제 학사일정이 아닙니다." : "일정 데이터가 연결되면 표시됩니다."} action={<Link href="/planner" className="text-xs font-bold text-[#176b45]">내 계획 <span aria-hidden="true">→</span></Link>} />
          <Card className="divide-y divide-[#edf0ed]">
            {data.upcoming.length > 0 ? data.upcoming.map((item) => <div key={item.id} className="flex items-center gap-4 px-5 py-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f1f6f2] text-[#176b45]"><Icon name="calendar" size={19} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#304036]">{item.title}</p><p className="mt-1 text-xs text-[#87938a]">{item.detail}</p></div><span className="shrink-0 text-xs font-semibold text-[#718078]">{item.dateLabel}</span></div>) : <p className="px-5 py-6 text-sm text-[#78857c]">{demoEntry ? "예시 일정이 없습니다." : "연결된 일정이 없습니다."}</p>}
          </Card>
        </section>
        <section>
          <SectionHeading title="할 일" description={demoEntry ? "예시 할 일 · 저장 및 완료 기능은 준비 중입니다." : "할 일 데이터가 연결되면 표시됩니다."} />
          <Card className="divide-y divide-[#edf0ed]">
            {data.tasks.length > 0 ? data.tasks.map((item) => <div key={item.id} className="flex items-center gap-4 px-5 py-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f1f6f2] text-[#176b45]"><Icon name="check" size={19} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-[#304036]">{item.title}</p><p className="mt-1 text-xs text-[#87938a]">{item.detail}</p></div><Badge tone="gray">{item.dateLabel}</Badge></div>) : <p className="px-5 py-6 text-sm text-[#78857c]">{demoEntry ? "예시 할 일이 없습니다." : "연결된 할 일이 없습니다."}</p>}
          </Card>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5ece6] bg-white px-5 py-4">
        <p className="text-sm text-[#77847b]">전공·입학연도·관심 분야를 화면에 맞게 입력할 수 있습니다.</p>
        <Link href="/settings" className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-[#dce6df] bg-white px-3 text-sm font-semibold text-[#25372c] transition-colors hover:bg-[#f8faf8]">설정 입력하기 <Icon name="arrow" size={15} /></Link>
      </div>
    </div>
  );
}
