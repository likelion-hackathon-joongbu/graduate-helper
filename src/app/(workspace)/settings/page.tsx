import { SettingsForm } from "@/components/settings/settings-form";

export const metadata = { title: "사용자 설정" };

export default function SettingsPage() {
  return <div className="grid gap-6"><div><h1 className="text-2xl font-extrabold tracking-[-0.04em] text-[#203127]">사용자 설정</h1><p className="mt-2 text-sm text-[#78867d]">학과, 입학연도, 관심 분야를 설정합니다.</p></div><SettingsForm /></div>;
}
