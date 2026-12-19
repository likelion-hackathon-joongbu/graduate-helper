import type { PersonalRequirements, SchoolSnapshot } from "@/types/graduation-table";

export type SnapshotRecord = { snapshot: SchoolSnapshot | null; revision: number | null };
export type SnapshotSaveRequest =
  | { operation: "replace_school"; expectedRevision: number | null; snapshot: unknown }
  | { operation: "update_personal"; expectedRevision: number; patch: Partial<PersonalRequirements> };
export type SnapshotActionResult =
  | { status: "success"; message: string; record: SnapshotRecord }
  | { status: "error"; message: string }
  | { status: "conflict"; message: string; latest?: SnapshotRecord };
export type SnapshotSaveAction = (request: SnapshotSaveRequest) => Promise<SnapshotActionResult>;
export type SnapshotLoadStatus = "ready" | "unavailable" | "error" | "unauthenticated";
