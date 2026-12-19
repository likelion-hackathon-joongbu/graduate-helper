import { evaluateSchoolSnapshot, normalizeSchoolSnapshot } from "./school-snapshot";
import type { SchoolSnapshot } from "../../types/graduation-table";

export const maxSchoolSnapshotBytes = 256 * 1024;

export type StoredSchoolSnapshot = {
  snapshot: unknown;
  personalRequirements: unknown;
  revision: number;
};

export type SnapshotRepository = {
  findByUserId(userId: string): Promise<{ row: StoredSchoolSnapshot | null; error: unknown | null }>;
  saveForUser(userId: string, snapshot: SchoolSnapshot, expectedRevision: number | null): Promise<{ error: unknown | null; conflict: boolean }>;
};

export type SnapshotPersistenceResult =
  | { ok: true; snapshot: SchoolSnapshot | null }
  | { ok: false; reason: "error" | "conflict"; message: string };

export function validateSchoolSnapshotInput(value: unknown): { ok: true; snapshot: SchoolSnapshot } | { ok: false; message: string } {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { ok: false, message: "현황 형식이 올바르지 않습니다." };
  }
  if (!serialized || new TextEncoder().encode(serialized).byteLength > maxSchoolSnapshotBytes) {
    return { ok: false, message: "현황이 너무 큽니다. 학교 표의 불필요한 항목을 줄여 다시 시도해주세요." };
  }

  try {
    const snapshot = normalizeSchoolSnapshot(value);
    evaluateSchoolSnapshot(snapshot);
    return { ok: true, snapshot };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "현황을 확인해주세요." };
  }
}

export async function loadSchoolSnapshotForUser(userId: string, repository: SnapshotRepository): Promise<SnapshotPersistenceResult> {
  const stored = await repository.findByUserId(userId);
  if (stored.error) return { ok: false, reason: "error", message: "졸업 현황을 불러오지 못했습니다." };
  if (stored.row === null) return { ok: true, snapshot: null };

  const validated = validateSchoolSnapshotInput({
    ...(stored.row.snapshot as Record<string, unknown>),
    personalRequirements: stored.row.personalRequirements,
  });
  if (!validated.ok) return { ok: false, reason: "error", message: "저장된 졸업 현황을 읽을 수 없습니다. 다시 등록해주세요." };
  return { ok: true, snapshot: validated.snapshot };
}

export async function saveSchoolSnapshotForUser(
  userId: string,
  value: unknown,
  repository: SnapshotRepository,
): Promise<SnapshotPersistenceResult> {
  const incoming = validateSchoolSnapshotInput(value);
  if (!incoming.ok) return { ok: false, reason: "error", message: incoming.message };

  const stored = await repository.findByUserId(userId);
  if (stored.error) return { ok: false, reason: "error", message: "기존 현황을 확인하지 못해 저장하지 못했습니다. 다시 시도해주세요." };

  let previous: SchoolSnapshot | null = null;
  if (stored.row !== null) {
    const validated = validateSchoolSnapshotInput({
      ...(stored.row.snapshot as Record<string, unknown>),
      personalRequirements: stored.row.personalRequirements,
    });
    if (!validated.ok) return { ok: false, reason: "error", message: "저장된 현황을 읽을 수 없어 교체하지 못했습니다." };
    previous = validated.snapshot;
  }

  let snapshot: SchoolSnapshot;
  try {
    snapshot = normalizeSchoolSnapshot({
      ...incoming.snapshot,
      personalRequirements: incoming.snapshot.personalRequirements ?? previous?.personalRequirements,
    });
    evaluateSchoolSnapshot(snapshot);
  } catch {
    return { ok: false, reason: "error", message: "현황을 확인해주세요." };
  }

  const saved = await repository.saveForUser(userId, snapshot, stored.row?.revision ?? null);
  if (saved.conflict) return { ok: false, reason: "conflict", message: "다른 탭에서 졸업 현황이 먼저 바뀌어 저장하지 않았습니다. 최신 현황을 불러왔으니 확인 후 다시 수정해주세요." };
  if (saved.error) return { ok: false, reason: "error", message: "졸업 현황을 저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요." };
  return { ok: true, snapshot };
}
