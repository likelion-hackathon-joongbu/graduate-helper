import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "GradHelper | 졸업 준비를 한곳에서",
    template: "%s | GradHelper",
  },
  description: "중부대학교 학생을 위한 졸업 준비 대시보드 예시 화면입니다.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
