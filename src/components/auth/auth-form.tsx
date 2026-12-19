"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, signUpAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { FieldShell, TextInput } from "@/components/ui/field";

export function AuthForm({ mode, configured, nextPath }: { mode: "login" | "signup"; configured: boolean; nextPath?: string }) {
  const isLogin = mode === "login";
  const [state, formAction, pending] = useActionState(isLogin ? signInAction : signUpAction, { message: "", error: false });

  return (
    <div className="w-full max-w-[440px]">
      <Link href="/demo" className="mb-8 inline-flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#176b45] text-sm font-extrabold text-white">G</span>
        <span className="text-lg font-extrabold tracking-[-0.04em] text-[#203127]">GradHelper</span>
      </Link>
      <div className="mb-7">
        <p className="text-sm font-semibold text-[#176b45]">중부대학교 학생을 위한 졸업 준비</p>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.04em] text-[#203127]">{isLogin ? "다시 만나 반가워요" : "GradHelper 시작하기"}</h1>
        <p className="mt-2 text-sm leading-6 text-[#7c8980]">{isLogin ? "계정에 로그인해 계속 진행해 주세요." : "이메일과 비밀번호로 계정을 만들 수 있습니다."}</p>
      </div>

      {!configured ? <div role="status" className="mb-5 rounded-xl border border-[#f0ddb5] bg-[#fff9eb] px-4 py-3 text-xs leading-5 text-[#88631c]">Supabase 연결 전입니다. 인증은 사용할 수 없으며, 실제 로그인 성공을 시뮬레이션하지 않습니다. 설정 없이 화면을 확인하려면 <Link href="/demo" className="font-bold underline underline-offset-2">데모 미리보기</Link>를 이용하세요.</div> : null}

      <form action={formAction} className="grid gap-5 rounded-2xl border border-[#e8ede9] bg-white p-5 shadow-[0_6px_24px_rgba(25,53,35,0.04)] sm:p-7">
        {isLogin && nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
        <FieldShell label="이메일" id="auth-email">
          <TextInput id="auth-email" type="email" name="email" autoComplete="email" required maxLength={254} placeholder="name@example.com" disabled={!configured || pending} />
        </FieldShell>
        <FieldShell label="비밀번호" id="auth-password" hint="6자 이상 입력해 주세요.">
          <TextInput id="auth-password" type="password" name="password" autoComplete={isLogin ? "current-password" : "new-password"} required minLength={6} maxLength={128} placeholder="비밀번호" disabled={!configured || pending} />
        </FieldShell>
        {state.message ? <p role="status" className={`text-sm leading-5 ${state.error ? "text-rose-600" : "text-[#176b45]"}`}>{state.message}</p> : null}
        <Button type="submit" disabled={!configured || pending} className="w-full">{pending ? "처리 중…" : isLogin ? "로그인" : "회원가입"}</Button>
        <p className="text-center text-sm text-[#7c8980]">{isLogin ? "처음이신가요?" : "이미 계정이 있으신가요?"} <Link className="font-bold text-[#176b45] hover:underline" href={isLogin ? "/signup" : "/login"}>{isLogin ? "회원가입" : "로그인"}</Link></p>
      </form>
      <p className="mt-5 text-center text-xs leading-5 text-[#939e96]">비밀번호는 Supabase Auth가 처리합니다. 서비스 역할 키는 클라이언트에 포함하지 않습니다.</p>
    </div>
  );
}
