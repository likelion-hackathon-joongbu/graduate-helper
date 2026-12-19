import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return <AuthForm mode="login" configured={isSupabaseConfigured()} />;
}
