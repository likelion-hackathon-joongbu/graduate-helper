import { redirect } from "next/navigation";
import { signOutAction } from "@/app/actions/auth";
import { SettingsForm } from "@/components/settings/settings-form";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getDisplayName } from "@/lib/profile-state";

export const metadata = { title: "사용자 설정" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ auth?: string | string[] }> }) {
  const params = await searchParams;
  const signOutFailed = params.auth === "signout-error";

  if (!isSupabaseConfigured()) redirect("/login?next=/settings");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login?next=/settings");

  const { data, error } = await supabase
    .from("profiles")
    .select("department, admission_year, interests")
    .eq("id", user.id)
    .maybeSingle();

  const initialProfile = data
    ? { name: getDisplayName(user.user_metadata), department: data.department, admissionYear: String(data.admission_year), interests: data.interests }
    : null;
  const loadError = error ? "프로필을 불러오지 못했습니다. 연결과 profiles 마이그레이션 적용 상태를 확인해 주세요." : null;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[#203127]">사용자 설정</h1><p className="mt-2 text-sm text-[#78867d]">이름, 학과, 입학연도, 관심 분야를 설정합니다.</p></div>
        <form action={signOutAction}><Button type="submit" variant="secondary">로그아웃</Button></form>
      </div>
      {signOutFailed ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">로그아웃하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.</p> : null}
      <SettingsForm userId={user.id} initialName={getDisplayName(user.user_metadata)} initialProfile={initialProfile} loadError={loadError} />
    </div>
  );
}
