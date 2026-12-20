import { evaluateSchoolSnapshot, normalizeSchoolSnapshot } from "./school-snapshot";
import type { SnapshotRecord, SnapshotSaveRequest } from "./snapshot-action-types";
import type { SchoolSnapshot } from "../../types/graduation-table";

export const maxSchoolSnapshotBytes = 256 * 1024;

export type StoredSchoolSnapshot = {
  snapshot: unknown;
  personalRequirements: unknown;
  revision: number;
};

export type SnapshotRepository = {
  findByUserId(userId: string): Promise<{ row: StoredSchoolSnapshot | null; error: unknown | null }>;
  saveForUser(userId: string, snapshot: SchoolSnapshot, expectedRevision: number | null, operation: SnapshotSaveRequest["operation"]): Promise<{ error: unknown | null; conflict: boolean }>;
};

export type SnapshotPersistenceResult =
  | ({ ok: true } & SnapshotRecord)
  | { ok: false; reason: "error" | "conflict"; message: string; latest?: SnapshotRecord };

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
  if (stored.row === null) return { ok: true, snapshot: null, revision: null };

  const validated = validateSchoolSnapshotInput({
    ...(stored.row.snapshot as Record<string, unknown>),
    personalRequirements: stored.row.personalRequirements,
  });
  if (!validated.ok) return { ok: false, reason: "error", message: "저장된 졸업 현황을 읽을 수 없습니다. 다시 등록해주세요." };
  return { ok: true, snapshot: validated.snapshot, revision: stored.row.revision };
}

/** expectedRevision belongs to the rendered form, never to a fresh server-side read. */
export async function saveSchoolSnapshotForUser(
  userId: string,
  value: unknown,
  repository: SnapshotRepository,
): Promise<SnapshotPersistenceResult> {
  if (!value || typeof value !== "object") return { ok: false, reason: "error", message: "저장 요청을 확인해주세요." };
  const request = value as Record<string, unknown>;
  const revision = request.expectedRevision;
  if (!(revision === null || (Number.isSafeInteger(revision) && Number(revision) > 0 && Number(revision) < 2147483647)) ||
      !["replace_school", "update_personal"].includes(String(request.operation)) ||
      (request.operation === "update_personal" && revision === null)) {
    return { ok: false, reason: "error", message: "화면의 현황 버전을 확인할 수 없습니다. 새로고침 후 다시 시도해주세요." };
  }
  const expectedRevision = revision as number | null;
  const conflict = async (): Promise<SnapshotPersistenceResult> => {
    const latest = await loadSchoolSnapshotForUser(userId, repository);
    return { ok: false, reason: "conflict", message: "다른 탭에서 졸업 현황이 먼저 바뀌어 저장하지 않았습니다. 최신 현황과 작성 중인 입력을 비교하고 다시 확인해주세요.",
      ...(latest.ok ? { latest: { snapshot: latest.snapshot, revision: latest.revision } } : {}) };
  };
  const loaded = await loadSchoolSnapshotForUser(userId, repository);
  if (!loaded.ok) return loaded;
  if (loaded.revision !== expectedRevision) return conflict();

  let validated: ReturnType<typeof validateSchoolSnapshotInput>;
  if (request.operation === "replace_school") {
    if (!request.snapshot || typeof request.snapshot !== "object") return { ok: false, reason: "error", message: "학교 현황을 확인해주세요." };
    // Personal fields in the imported payload are never authoritative.
    validated = validateSchoolSnapshotInput({ ...(request.snapshot as Record<string, unknown>),
      personalRequirements: loaded.snapshot?.personalRequirements ?? { certification: null, thesis: "unknown" } });
  } else {
    const patch = request.patch;
    if (!loaded.snapshot || !patch || typeof patch !== "object" || Array.isArray(patch) ||
        Object.keys(patch).length !== 1 || !Object.keys(patch).every(key => ["certification", "thesis"].includes(key))) {
      return { ok: false, reason: "error", message: "변경할 자격증 또는 논문 항목을 확인해주세요." };
    }
    validated = validateSchoolSnapshotInput({ ...loaded.snapshot,
      personalRequirements: { ...(loaded.snapshot.personalRequirements ?? { certification: null, thesis: "unknown" }), ...patch } });
  }
  if (!validated.ok) return { ok: false, reason: "error", message: validated.message };
  const saved = await repository.saveForUser(userId, validated.snapshot, expectedRevision, request.operation as SnapshotSaveRequest["operation"]);
  if (saved.conflict) return conflict();
  if (saved.error) return { ok: false, reason: "error", message: "졸업 현황을 저장하지 못했습니다. 입력은 유지됩니다. 연결 상태를 확인한 뒤 다시 시도해주세요." };
  return { ok: true, snapshot: validated.snapshot, revision: (expectedRevision ?? 0) + 1 };
}
