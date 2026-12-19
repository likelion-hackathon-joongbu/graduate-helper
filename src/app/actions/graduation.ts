"use server";

import { revalidatePath } from "next/cache";
import { saveCurrentSchoolSnapshot } from "@/lib/graduation/server";
import type { SnapshotActionResult } from "@/lib/graduation/snapshot-action-types";

export async function saveSchoolSnapshotAction(value: unknown): Promise<SnapshotActionResult> {
  const result = await saveCurrentSchoolSnapshot(value);
  if (result.status === "error") return result;

  revalidatePath("/dashboard");
  revalidatePath("/graduation");
  return result;
}
