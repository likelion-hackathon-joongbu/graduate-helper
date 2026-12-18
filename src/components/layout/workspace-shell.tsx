"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

const navItems = [
  { href: "/dashboard", label: "홈", icon: "home" },
  { href: "/graduation", label: "졸업 체크", icon: "check" },
  { href: "/courses", label: "수강·시간표", icon: "book" },
  { href: "/activities", label: "교내 활동", icon: "spark" },
  { href: "/planner", label: "내 계획", icon: "calendar" },
];

type IconName = "home" | "check" | "book" | "spark" | "calendar" | "settings" | "menu" | "close" | "arrow" | "clock" | "target" | "list";

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const shared = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" /><path d="M8 7h7" /></>,
    spark: <><path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.2.9-1.2 2.1-1.4-.5a7.8 7.8 0 0 1-1.7 1l-.2 1.5h-2.4l-.3-1.5a7.8 7.8 0 0 1-1.7-1l-1.4.5-1.2-2.1 1.2-.9a7 7 0 0 1 0-2l-1.2-.9 1.2-2.1 1.4.5a7.8 7.8 0 0 1 1.7-1l.3-1.5h2.4l.2 1.5a7.8 7.8 0 0 1 1.7 1l1.4-.5 1.2 2.1-1.2.9a7 7 0 0 1 0 2Z" transform="translate(-1 -1)" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
    list: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>,
  };
  return <svg {...shared}>{paths[name]}</svg>;
}

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const current = navItems.find((item) => isActive(pathname, item.href)) ?? { href: "/dashboard", label: pathname === "/settings" ? "사용자 설정" : "데모 미리보기", icon: "home" };

  return (
    <div className="min-h-screen lg:flex">
      {menuOpen ? <button aria-label="메뉴 닫기" className="fixed inset-0 z-30 bg-[#14241a]/35 lg:hidden" onClick={() => setMenuOpen(false)} /> : null}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-[#e8ede9] bg-white px-4 py-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-2 pb-7">
          <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#176b45] text-sm font-extrabold text-white">G</span>
            <span className="text-lg font-extrabold tracking-[-0.04em] text-[#203127]">GradHelper</span>
          </Link>
          <button aria-label="메뉴 닫기" onClick={() => setMenuOpen(false)} className="rounded-lg p-2 text-[#738078] hover:bg-[#f2f5f2] lg:hidden"><Icon name="close" /></button>
        </div>

        <div className="px-3 pb-2 text-[11px] font-bold tracking-[0.12em] text-[#a0aaa3]">WORKSPACE</div>
        <nav aria-label="주 메뉴" className="grid gap-1">
          {navItems.map((item) => {
            const selected = isActive(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} aria-current={selected ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors ${selected ? "bg-[#eaf5ed] text-[#176b45]" : "text-[#647168] hover:bg-[#f5f7f5] hover:text-[#25372c]"}`}>
                <Icon name={item.icon as IconName} size={19} />{item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto">
          <Link href="/settings" onClick={() => setMenuOpen(false)} aria-current={pathname === "/settings" ? "page" : undefined} className={`mb-4 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold ${pathname === "/settings" ? "bg-[#eaf5ed] text-[#176b45]" : "text-[#647168] hover:bg-[#f5f7f5]"}`}><Icon name="settings" size={19} />사용자 설정</Link>
          <div className="rounded-2xl bg-[#f5f8f5] p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d8ebdd] text-xs font-bold text-[#176b45]">26</span>
              <div className="min-w-0"><p className="truncate text-sm font-bold text-[#34443a]">정보보호학전공</p><p className="mt-0.5 text-xs text-[#7a887f]">26학번 · 예시 프로필</p></div>
            </div>
            <p className="mt-3 border-t border-[#e5ebe6] pt-3 text-[11px] leading-5 text-[#86928a]">표시된 학점과 활동은 화면 확인용 예시입니다.</p>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e8ede9] bg-[#f8faf8]/95 px-4 backdrop-blur sm:px-7 lg:px-9">
          <div className="flex items-center gap-3">
            <button aria-label="메뉴 열기" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} className="rounded-xl border border-[#e4eae5] bg-white p-2.5 text-[#526158] lg:hidden"><Icon name="menu" /></button>
            <div><p className="text-sm font-bold text-[#27372d]">{current.label}</p><p className="hidden text-xs text-[#839087] sm:block">GradHelper · 학생 지원 워크스페이스</p></div>
          </div>
          <Link href="/demo" className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#e2e9e3] bg-white px-3 text-xs font-semibold text-[#536258] hover:border-[#b9d1c0]">
            <span className="h-2 w-2 rounded-full bg-[#76b98a]" />예시 화면
          </Link>
        </header>
        <main id="main-content" className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-7 sm:py-9 lg:px-9">{children}</main>
      </div>
    </div>
  );
}
