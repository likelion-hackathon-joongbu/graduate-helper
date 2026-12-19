"use server";

import { revalidatePath } from "next/cache";
import { PROFILE_INTEREST_OPTIONS } from "@/lib/profile-options";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ProfileActionState = {
  status: "idle" | "success" | "error";
  message: string;
  fieldErrors?: {
    department?: string;
    admissionYear?: string;
    interests?: string;
  };
};

export const initialProfileActionState: ProfileActionState = { status: "idle", message: "" };

export async function saveProfileAction(previous: ProfileActionState, formData: FormData): Promise<ProfileActionState> {
  void previous;
  if (!isSupabaseConfigured()) {
    return { status: "error", message: "Supabase 연결 설정이 없어 저장할 수 없습니다." };
  }

  const department = String(formData.get("department") ?? "").trim();
  const yearValue = String(formData.get("admissionYear") ?? "").trim();
  const admissionYear = Number(yearValue);
  const interests = Array.from(new Set(
    formData.getAll("interests")
      .filter((value): value is string => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean),
  ));

  const fieldErrors: NonNullable<ProfileActionState["fieldErrors"]> = {};
  if (department.length < 2 || department.length > 100) fieldErrors.department = "학과는 2~100자 사이로 입력해 주세요.";
  if (!/^\d{4}$/.test(yearValue) || admissionYear < 2000 || admissionYear > 2100) fieldErrors.admissionYear = "입학연도는 2000~2100년 사이의 네 자리 숫자여야 합니다.";
  if (interests.length === 0 || interests.some((interest) => !(PROFILE_INTEREST_OPTIONS as readonly string[]).includes(interest))) {
    fieldErrors.interests = "관심 분야를 하나 이상 선택해 주세요.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "입력값을 확인해 주세요.", fieldErrors };
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { status: "error", message: "로그인 상태를 확인할 수 없습니다. 다시 로그인해 주세요." };
  }

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    department,
    admission_year: admissionYear,
    interests,
    updated_at: new Date().toISOString(),
  }, { onConflict: "id" });

  if (error) {
    return { status: "error", message: "저장하지 못했습니다. 연결과 profiles 마이그레이션 적용 상태를 확인한 뒤 다시 시도해 주세요." };
  }

  revalidatePath("/settings");
  return { status: "success", message: "프로필을 저장했습니다." };
}
