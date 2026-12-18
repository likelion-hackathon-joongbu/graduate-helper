"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldShell, SelectInput, TextInput } from "@/components/ui/field";

const STORAGE_KEY = "gradhelper.settings.draft.v1";
const departments = ["정보보호학전공", "컴퓨터공학전공", "소프트웨어공학전공", "기타"];
const interestOptions = ["정보보호", "SW · AI", "학술·연구", "창업", "봉사", "디자인·콘텐츠"];

type SettingsDraft = { department: string; admissionYear: string; interests: string[] };
const initialDraft: SettingsDraft = { department: "정보보호학전공", admissionYear: "2026", interests: ["정보보호", "SW · AI"] };

export function SettingsForm() {
  const [draft, setDraft] = useState<SettingsDraft>(initialDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const value: unknown = JSON.parse(saved);
      if (value && typeof value === "object" && "department" in value && "admissionYear" in value && "interests" in value) {
        const candidate = value as SettingsDraft;
        if (typeof candidate.department === "string" && typeof candidate.admissionYear === "string" && Array.isArray(candidate.interests) && candidate.interests.every((item) => typeof item === "string")) {
          const timer = window.setTimeout(() => setDraft(candidate), 0);
          return () => window.clearTimeout(timer);
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  function toggleInterest(interest: string) {
    setDraft((current) => ({
      ...current,
      interests: current.interests.includes(interest)
        ? current.interests.filter((item) => item !== interest)
        : [...current.interests, interest],
    }));
    setStatus("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const year = Number(draft.admissionYear);

    if (draft.department.trim().length < 2) nextErrors.department = "학과를 입력해 주세요.";
    if (!/^\d{4}$/.test(draft.admissionYear) || year < 2000 || year > 2100) nextErrors.admissionYear = "입학연도를 2000~2100년 사이의 네 자리 숫자로 입력해 주세요.";
    if (draft.interests.length === 0) nextErrors.interests = "관심 분야를 하나 이상 선택해 주세요.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setStatus("");
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      setStatus("입력값을 이 브라우저에 임시 저장했습니다. 계정이나 서버에는 저장되지 않았습니다.");
    } catch {
      setStatus("브라우저 저장 공간을 사용할 수 없습니다. 입력값은 현재 화면에만 남아 있습니다.");
    }
  }

  return (
    <Card className="max-w-3xl p-5 sm:p-8">
      <div className="mb-7"><h2 className="text-lg font-bold text-[#26372d]">학생 프로필</h2><p className="mt-1.5 text-sm text-[#839087]">졸업 준비 화면에 표시할 정보를 입력해 주세요.</p></div>
      <form onSubmit={handleSubmit} noValidate className="grid gap-6">
        <FieldShell label="학과" id="department" error={errors.department} hint="학과명 입력 또는 목록에서 선택">
          <div className="grid gap-2 sm:grid-cols-[1fr_190px]">
            <TextInput id="department" aria-label="학과 직접 입력" value={draft.department} onChange={(event) => { setDraft({ ...draft, department: event.target.value }); setStatus(""); }} maxLength={40} placeholder="예: 정보보호학전공" />
            <SelectInput id="department-quick-select" aria-label="학과 빠른 선택" value={departments.includes(draft.department) ? draft.department : ""} onChange={(event) => { if (event.target.value) setDraft({ ...draft, department: event.target.value }); setStatus(""); }}>
              <option value="">빠른 선택</option>{departments.map((department) => <option key={department} value={department}>{department}</option>)}
            </SelectInput>
          </div>
        </FieldShell>

        <FieldShell label="입학연도" id="admission-year" error={errors.admissionYear} hint="네 자리 연도를 입력해 주세요.">
          <TextInput id="admission-year" inputMode="numeric" value={draft.admissionYear} onChange={(event) => { setDraft({ ...draft, admissionYear: event.target.value.replace(/\D/g, "").slice(0, 4) }); setStatus(""); }} placeholder="예: 2026" aria-label="입학연도" />
        </FieldShell>

        <fieldset>
          <legend className="text-sm font-semibold text-[#26372d]">관심 분야</legend>
          <p className="mt-1 text-xs text-[#7a887f]">하나 이상 선택해 주세요.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {interestOptions.map((interest) => {
              const selected = draft.interests.includes(interest);
              return <button key={interest} type="button" aria-pressed={selected} onClick={() => toggleInterest(interest)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition ${selected ? "border-[#176b45] bg-[#eaf5ed] text-[#176b45]" : "border-[#e0e7e1] bg-white text-[#68766d] hover:border-[#b7ccbc]"}`}>{selected ? "✓ " : "+ "}{interest}</button>;
            })}
          </div>
          {errors.interests ? <p className="mt-2 text-xs font-medium text-rose-600">{errors.interests}</p> : null}
        </fieldset>

        <div className="rounded-xl border border-[#e7ece8] bg-[#f8faf8] px-4 py-3 text-xs leading-5 text-[#78867d]">현재 설정은 브라우저 로컬 저장 기능의 예시입니다. 계정별 저장은 Supabase 데이터 모델과 연결한 뒤 사용할 수 있습니다.</div>
        <div className="flex flex-wrap items-center gap-4"><Button type="submit">입력 확인 후 임시 저장</Button>{status ? <p role="status" className="text-xs leading-5 text-[#176b45]">{status}</p> : null}</div>
      </form>
    </Card>
  );
}
