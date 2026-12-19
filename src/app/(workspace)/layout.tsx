import { ActivityProvider } from "@/components/activities/provider";
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell><ActivityProvider>{children}</ActivityProvider></WorkspaceShell>;
}
