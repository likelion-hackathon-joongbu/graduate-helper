import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/layout/workspace-shell";

export function ComingSoon({ title, description, owner }: { title: string; description: string; owner: string }) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6"><Badge>준비 중</Badge><h1 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-[#203127]">{title}</h1><p className="mt-2 text-sm leading-6 text-[#78867d]">{description}</p></div>
      <Card className="flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#eaf5ed] text-[#176b45]"><Icon name="spark" size={25} /></span>
        <div><p className="text-base font-bold text-[#2c3b31]">이 화면의 기반 UI가 준비되었습니다</p><p className="mt-2 text-sm leading-6 text-[#78867d]">여기에 실제 기능을 연결합니다. 현재 화면에는 실제 기준이나 사용자 데이터가 들어 있지 않습니다.</p><p className="mt-3 text-xs font-semibold text-[#176b45]">연결 담당: {owner}</p></div>
      </Card>
    </div>
  );
}
