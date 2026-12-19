import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Json } from "@/types/database";
import type { SchoolSnapshot } from "@/types/graduation-table";
import type { SnapshotActionResult, SnapshotLoadStatus } from "./snapshot-action-types";
import {
  loadSchoolSnapshotForUser,
  saveSchoolSnapshotForUser,
  type SnapshotRepository,
} from "./persistence-core";

export type CurrentSchoolSnapshot = {
  status: SnapshotLoadStatus;
  snapshot: SchoolSnapshot | null;
  revision: number | null;
  userId: string | null;
};

export type SnapshotSaveResult = SnapshotActionResult;

function createRepository(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): SnapshotRepository {
  return {
    async findByUserId(userId) {
      const { data, error } = await supabase
        .from("graduation_snapshots")
        .select("snapshot, personal_requirements, revision")
        .eq("user_id", userId)
        .maybeSingle();
      return {
        row: data ? { snapshot: data.snapshot, personalRequirements: data.personal_requirements, revision: data.revision } : null,
        error,
      };
    },
    async saveForUser(userId, snapshot, expectedRevision, operation) {
      const { personalRequirements, ...schoolSnapshot } = snapshot;
      const values = {
        user_id: userId,
        snapshot: schoolSnapshot as unknown as Json,
        personal_requirements: (personalRequirements ?? { certification: null, thesis: "unknown" }) as unknown as Json,
        updated_at: new Date().toISOString(),
      };

      if (expectedRevision === null) {
        const { error } = await supabase.from("graduation_snapshots").insert({ ...values, revision: 1 });
        return { error: error?.code === "23505" ? null : error, conflict: error?.code === "23505" };
      }

      // Compare the revision rendered in the submitting tab, including sequential stale saves.
      const { data, error } = await supabase.from("graduation_snapshots")
        .update({ ...(operation === "replace_school" ? { snapshot: values.snapshot } : { personal_requirements: values.personal_requirements }),
          revision: expectedRevision + 1, updated_at: values.updated_at })
        .eq("user_id", userId)
        .eq("revision", expectedRevision)
        .select("user_id")
        .maybeSingle();
      return {
        error,
        conflict: !error && !data,
      };
    },
  };
}

export async function loadCurrentSchoolSnapshot(): Promise<CurrentSchoolSnapshot> {
  if (!isSupabaseConfigured()) return { status: "unavailable", snapshot: null, revision: null, userId: null };

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { status: "unauthenticated", snapshot: null, revision: null, userId: null };

  const result = await loadSchoolSnapshotForUser(user.id, createRepository(supabase));
  if (!result.ok) return { status: "error", snapshot: null, revision: null, userId: user.id };
  return { status: "ready", snapshot: result.snapshot, revision: result.revision, userId: user.id };
}

export async function saveCurrentSchoolSnapshot(value: unknown): Promise<SnapshotSaveResult> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: "Supabase 연결 설정이 없어 저장할 수 없습니다." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { status: "error", message: "로그인 상태를 확인할 수 없습니다. 다시 로그인해 주세요." };
  }

  const result = await saveSchoolSnapshotForUser(user.id, value, createRepository(supabase));
  if (result.ok) return { status: "success", message: "확인한 졸업 현황을 저장했습니다.", record: { snapshot: result.snapshot, revision: result.revision } };
  return result.reason === "conflict"
    ? { status: "conflict", message: result.message, latest: result.latest }
    : { status: "error", message: result.message };
}
