import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
};

const variants = {
  primary: "bg-[#176b45] text-white shadow-sm hover:bg-[#105638] disabled:bg-[#9bb8a7]",
  secondary: "border border-[#dce6df] bg-white text-[#25372c] hover:bg-[#f8faf8] disabled:text-[#9ca9a0]",
  ghost: "text-[#54635a] hover:bg-[#f0f4f1] disabled:text-[#a6b0a9]",
};

export function Button({ variant = "primary", size = "md", className = "", ...props }: ButtonProps) {
  const sizing = size === "sm" ? "min-h-9 px-3 text-sm" : "min-h-11 px-4 text-sm";
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed ${sizing} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
