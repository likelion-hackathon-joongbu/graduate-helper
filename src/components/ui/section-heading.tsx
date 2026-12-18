import type { ReactNode } from "react";

export function SectionHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-base font-bold tracking-[-0.02em] text-[#203127]">{title}</h2>
        {description ? <p className="mt-1 text-sm text-[#7b8980]">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
