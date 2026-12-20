import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="flex min-h-screen items-center justify-center px-4 py-10"><div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#e5ebe6] bg-white shadow-[0_20px_70px_rgba(26,57,36,0.08)] lg:grid-cols-[0.9fr_1.1fr]"><section className="hidden flex-col justify-between bg-[#155f3d] p-10 text-white lg:flex"><div><span className="inline-flex rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-[#d6ebdc]">중부대학교 학생 지원</span><h2 className="mt-7 text-3xl font-extrabold leading-tight tracking-[-0.04em]">졸업 준비의 다음 단계를<br />한곳에서 살펴보세요.</h2><p className="mt-4 max-w-sm text-sm leading-6 text-[#c5e1ce]">학점, HEXA, 교내 활동과 계획을 한곳에서 관리하세요.</p></div><p className="text-xs text-[#c5e1ce]">학교 현황과 나의 계획을 계정에 연결해 관리합니다.</p></section><section className="flex justify-center p-6 sm:p-10 lg:p-12">{children}</section></div></main>;
}
