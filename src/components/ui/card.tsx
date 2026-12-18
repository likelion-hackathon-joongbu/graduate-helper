import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-2xl border border-[#e8ede9] bg-white shadow-[0_3px_14px_rgba(25,53,35,0.035)] ${className}`} {...props} />;
}
