import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CourseProvider } from "@/components/courses/provider";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <CourseProvider><WorkspaceShell>{children}</WorkspaceShell></CourseProvider>;
}
