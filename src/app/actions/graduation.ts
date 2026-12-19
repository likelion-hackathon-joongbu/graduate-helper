"use server";

import { revalidatePath } from "next/cache";
import { saveCurrentSchoolSnapshot } from "@/lib/graduation/server";
import type { SnapshotActionResult, SnapshotSaveRequest } from "@/lib/graduation/snapshot-action-types";

export async function saveSchoolSnapshotAction(value: SnapshotSaveRequest): Promise<SnapshotActionResult> {
  const result = await saveCurrentSchoolSnapshot(value);
  if (result.status === "success") {
    revalidatePath("/dashboard");
    revalidatePath("/graduation");
  } else if (result.status === "conflict") {
    revalidatePath("/graduation");
    revalidatePath("/dashboard");
  }
  return result;
}
