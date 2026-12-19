import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

type FieldShellProps = {
  label: string;
  id?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

export function FieldShell({ label, id, hint, error, children }: FieldShellProps) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-[#26372d]">{label}</label>
      {children}
      {error ? <span className="text-xs font-medium text-rose-600">{error}</span> : hint ? <span className="text-xs text-[#7a887f]">{hint}</span> : null}
    </div>
  );
}

const inputStyle = "min-h-11 w-full rounded-xl border border-[#dce5de] bg-white px-3.5 text-sm text-[#23352a] placeholder:text-[#a0aaa3] focus:border-[#78ad8c] focus:outline-none";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputStyle} ${props.className ?? ""}`} />;
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputStyle} ${props.className ?? ""}`} />;
}
