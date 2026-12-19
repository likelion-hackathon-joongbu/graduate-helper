import type { HTMLAttributes } from "react";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & { tone?: "green" | "gray" | "amber" };

const tones = {
  green: "bg-[#eaf5ed] text-[#176b45]",
  gray: "bg-[#f0f3f1] text-[#67756c]",
  amber: "bg-[#fff5df] text-[#9a6a12]",
};

export function Badge({ tone = "gray", className = "", ...props }: BadgeProps) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]} ${className}`} {...props} />;
}
