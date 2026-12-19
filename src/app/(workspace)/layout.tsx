import { ActivityProvider } from "@/components/activities/provider";
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CourseProvider } from "@/components/courses/provider";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <ActivityProvider><CourseProvider><WorkspaceShell>{children}</WorkspaceShell></CourseProvider></ActivityProvider>;
}
