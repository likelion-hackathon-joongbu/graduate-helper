import { Card } from "@/components/ui/card";

export default function SettingsLoading() {
  return (
    <div className="grid max-w-3xl gap-6" aria-busy="true" aria-live="polite">
      <div><h1 className="text-2xl font-extrabold text-[#203127]">사용자 설정</h1><p className="mt-2 text-sm text-[#78867d]">프로필을 불러오는 중입니다…</p></div>
      <Card className="grid gap-5 p-6"><div className="h-4 w-32 animate-pulse rounded bg-[#e8ede9]" /><div className="h-11 animate-pulse rounded-xl bg-[#f1f4f1]" /><div className="h-4 w-28 animate-pulse rounded bg-[#e8ede9]" /><div className="h-11 animate-pulse rounded-xl bg-[#f1f4f1]" /><div className="h-10 w-36 animate-pulse rounded-xl bg-[#eaf5ed]" /></Card>
    </div>
  );
}
