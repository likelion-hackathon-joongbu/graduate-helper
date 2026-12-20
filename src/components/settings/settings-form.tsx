"use client";

import { useActionState, useState } from "react";
import { saveProfileAction } from "@/app/actions/profile";
import { initialProfileActionState } from "@/lib/profile-state";
import { PROFILE_INTEREST_OPTIONS } from "@/lib/profile-options";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldShell, SelectInput, TextInput } from "@/components/ui/field";

const departments = ["정보보호학전공", "컴퓨터공학전공", "소프트웨어공학전공", "기타"];

type ProfileDraft = { name: string; department: string; admissionYear: string; interests: string[] };

export function SettingsForm({ initialProfile, initialName = "", userId, loadError, saveAction = saveProfileAction }: { initialProfile: ProfileDraft | null; initialName?: string; userId: string; loadError: string | null; saveAction?: typeof saveProfileAction }) {
  const [draft, setDraft] = useState<ProfileDraft>(initialProfile ?? { name: initialName, department: "", admissionYear: "", interests: [] });
  const [state, formAction, pending] = useActionState(saveAction, initialProfileActionState);
  const [edited, setEdited] = useState(false);
  const errors = edited ? {} : state.fieldErrors ?? {};

  function updateDraft(next: ProfileDraft) {
    setDraft(next);
    setEdited(true);
  }

  function toggleInterest(interest: string) {
    updateDraft({
      ...draft,
      interests: draft.interests.includes(interest)
        ? draft.interests.filter((item) => item !== interest)
        : [...draft.interests, interest],
    });
  }

  function handleSubmit() {
    setEdited(false);
  }

  return (
    <Card className="max-w-3xl p-5 sm:p-8">
      <div className="mb-7">
        <h2 className="text-lg font-bold text-[#26372d]">학생 프로필</h2>
        <p className="mt-1.5 text-sm text-[#839087]">이름, 학과, 입학연도, 관심 분야를 관리합니다.</p>
      </div>
      {loadError ? <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{loadError}</p> : null}
      {!initialProfile && !loadError ? <p className="mb-5 rounded-xl bg-[#f5f8f5] px-4 py-3 text-sm text-[#78867d]">저장된 프로필이 없습니다. 정보를 입력하고 저장해 주세요.</p> : null}

      <form action={formAction} onSubmit={handleSubmit} className="grid gap-6">
        <input type="hidden" name="accountId" value={userId} />
        <FieldShell label="이름" id="profile-name" error={errors.name}>
          <TextInput id="profile-name" name="name" autoComplete="name" value={draft.name} disabled={pending} onChange={event => updateDraft({ ...draft, name: event.target.value })} maxLength={50} placeholder="이름을 입력해주세요" />
        </FieldShell>
        {draft.interests.map((interest) => <input key={interest} type="hidden" name="interests" value={interest} />)}
        <FieldShell label="학과" id="department" error={errors.department} hint="학과명 입력 또는 목록에서 선택">
          <div className="grid gap-2 sm:grid-cols-[1fr_190px]">
            <TextInput id="department" name="department" aria-label="학과 직접 입력" disabled={pending} value={draft.department} onChange={(event) => updateDraft({ ...draft, department: event.target.value })} maxLength={100} placeholder="예: 정보보호학전공" />
            <SelectInput id="department-quick-select" aria-label="학과 빠른 선택" disabled={pending} value={departments.includes(draft.department) ? draft.department : ""} onChange={(event) => { if (event.target.value) updateDraft({ ...draft, department: event.target.value }); }}>
              <option value="">빠른 선택</option>{departments.map((department) => <option key={department} value={department}>{department}</option>)}
            </SelectInput>
          </div>
        </FieldShell>

        <FieldShell label="입학연도" id="admission-year" error={errors.admissionYear} hint="네 자리 연도를 입력해 주세요.">
          <TextInput id="admission-year" name="admissionYear" inputMode="numeric" disabled={pending} value={draft.admissionYear} onChange={(event) => updateDraft({ ...draft, admissionYear: event.target.value.replace(/\D/g, "").slice(0, 4) })} placeholder="예: 2026" />
        </FieldShell>

        <fieldset>
          <legend className="text-sm font-semibold text-[#26372d]">관심 분야</legend>
          <p className="mt-1 text-xs text-[#7a887f]">하나 이상 선택해 주세요.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PROFILE_INTEREST_OPTIONS.map((interest) => {
              const selected = draft.interests.includes(interest);
              return <button key={interest} type="button" disabled={pending} aria-pressed={selected} onClick={() => toggleInterest(interest)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition ${selected ? "border-[#176b45] bg-[#eaf5ed] text-[#176b45]" : "border-[#e0e7e1] bg-white text-[#68766d] hover:border-[#b7ccbc]"}`}>{selected ? "✓ " : "+ "}{interest}</button>;
            })}
          </div>
          {errors.interests ? <p className="mt-2 text-xs font-medium text-rose-600">{errors.interests}</p> : null}
        </fieldset>

        <div className="rounded-xl border border-[#e7ece8] bg-[#f8faf8] px-4 py-3 text-xs leading-5 text-[#78867d]">프로필은 로그인 계정에 연결되어 저장됩니다. 다른 계정의 프로필은 조회하거나 수정할 수 없습니다.</div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending}>{pending ? "저장 중…" : "프로필 저장"}</Button>
          {state.message && !edited && !pending ? <p role={state.status === "error" ? "alert" : "status"} className={`text-xs leading-5 ${state.status === "error" ? "text-rose-600" : "text-[#176b45]"}`}>{state.message}</p> : null}
        </div>
      </form>
    </Card>
  );
}
