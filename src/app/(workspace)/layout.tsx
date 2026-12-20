import { ActivityProvider } from "@/components/activities/provider";
import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { CourseProvider } from "@/components/courses/provider";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

import { getDisplayName } from "@/lib/profile-state";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  let profile = null;
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase.from("profiles").select("department, admission_year").eq("id", user.id).maybeSingle();
      profile = { name: getDisplayName(user.user_metadata), department: data?.department ?? null, admission_year: data?.admission_year ?? null };
    }
  }
  return <CourseProvider><ActivityProvider><WorkspaceShell profile={profile}>{children}</WorkspaceShell></ActivityProvider></CourseProvider>;
}
