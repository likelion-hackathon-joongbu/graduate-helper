"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type AuthActionState = { message: string; error: boolean };
const emptyState: AuthActionState = { message: "", error: false };

function readCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false as const, error: "올바른 이메일 주소를 입력해 주세요." };
  if (password.length < 6) return { ok: false as const, error: "비밀번호는 6자 이상 입력해 주세요." };
  return { ok: true as const, email, password };
}

function getSafeNextPath(value: FormDataEntryValue | null) {
  if (typeof value !== "string") return "/dashboard";
  const path = value.trim();
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : "/dashboard";
}

export async function signInAction(previous: AuthActionState = emptyState, formData: FormData): Promise<AuthActionState> {
  void previous;
  if (!isSupabaseConfigured()) return { message: "Supabase 환경변수를 설정한 뒤 이용해 주세요. 화면 미리보기는 데모 경로에서 볼 수 있습니다.", error: true };
  const credentials = readCredentials(formData);
  if (!credentials.ok) return { message: credentials.error, error: true };

  const supabase = await createSupabaseServerClient();
  const { email, password } = credentials;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: "로그인하지 못했습니다. 이메일과 비밀번호, Supabase Auth 설정을 확인해 주세요.", error: true };
  revalidatePath("/", "layout");
  redirect(getSafeNextPath(formData.get("next")));
}

export async function signUpAction(previous: AuthActionState = emptyState, formData: FormData): Promise<AuthActionState> {
  void previous;
  if (!isSupabaseConfigured()) return { message: "Supabase 환경변수를 설정한 뒤 이용해 주세요. 화면 미리보기는 데모 경로에서 볼 수 있습니다.", error: true };
  const credentials = readCredentials(formData);
  if (!credentials.ok) return { message: credentials.error, error: true };

  const supabase = await createSupabaseServerClient();
  const { email, password } = credentials;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${siteUrl}/auth/callback` },
  });

  if (error) return { message: "회원가입을 완료하지 못했습니다. 입력 정보와 Supabase Auth 설정을 확인해 주세요.", error: true };
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }
  return { message: "가입 요청을 보냈습니다. 이메일 인증을 마친 뒤 로그인해 주세요.", error: false };
}

export async function signOutAction(): Promise<never> {
  if (!isSupabaseConfigured()) redirect("/demo");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) redirect("/settings?auth=signout-error");

  revalidatePath("/", "layout");
  redirect("/login?auth=signed-out");
}
