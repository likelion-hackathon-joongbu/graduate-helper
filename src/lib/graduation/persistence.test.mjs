import { test } from "node:test";
import assert from "node:assert/strict";
import { providedSchoolMarkdown } from "./provided-school-table.fixture.mjs";

const { parseSchoolTable } = await import("./table-parser.ts");
const { normalizeSchoolSnapshot } = await import("./school-snapshot.ts");
const { loadSchoolSnapshotForUser, maxSchoolSnapshotBytes, saveSchoolSnapshotForUser, validateSchoolSnapshotInput } = await import("./persistence-core.ts");

function makeSnapshot(overrides = {}) {
  return normalizeSchoolSnapshot({ ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-19", ...overrides });
}

function createRepository() {
  const rows = new Map();
  const calls = [];
  return {
    rows,
    calls,
    async findByUserId(userId) {
      calls.push({ operation: "find", userId });
      return { row: rows.get(userId) ?? null, error: null };
    },
    async upsertForUser(userId, snapshot, expectedRevision) {
      calls.push({ operation: "upsert", userId, snapshot, expectedRevision });
      const { personalRequirements, ...schoolSnapshot } = snapshot;
      rows.set(userId, {
        snapshot: schoolSnapshot,
        personalRequirements: personalRequirements ?? { certification: null, thesis: "unknown" },
        revision: (expectedRevision ?? 0) + 1,
      });
      return { error: null };
    },
  };
}

test("서버 입력 검증은 기존 정규화·판정을 재사용하고 원문·식별 필드를 제거", () => {
  const input = { ...makeSnapshot(), raw: "clipboard html", studentNumber: "20261234", ownerId: "another-user" };
  const validated = validateSchoolSnapshotInput(input);
  assert.equal(validated.ok, true);
  assert.equal("raw" in validated.snapshot, false);
  assert.equal("studentNumber" in validated.snapshot, false);
  assert.equal("ownerId" in validated.snapshot, false);
  assert.equal(validated.snapshot.observedOn, "2026-12-19");
  assert.equal(validateSchoolSnapshotInput({ ...input, items: [{ ...input.items[0], acquired: -1 }] }).ok, false);
});

test("큰 payload, 날짜, 중복 ID, 미지원 분류와 개인 입력 오류를 서버에서 거부", () => {
  const valid = makeSnapshot();
  assert.ok(maxSchoolSnapshotBytes > 0);
  assert.equal(validateSchoolSnapshotInput({ ...valid, raw: "x".repeat(maxSchoolSnapshotBytes) }).ok, false);
  assert.equal(validateSchoolSnapshotInput({ ...valid, observedOn: "2026-02-31" }).ok, false);
  assert.equal(validateSchoolSnapshotInput({ ...valid, items: [valid.items[0], valid.items[0]] }).ok, false);
  assert.equal(validateSchoolSnapshotInput({ ...valid, items: [{ ...valid.items[0], section: "admin" }] }).ok, false);
  assert.equal(validateSchoolSnapshotInput({ ...valid, personalRequirements: { certification: "not allowed", thesis: "met" } }).ok, false);
});

test("인증 주체 ID만 저장 키와 user_id로 사용하고 서로 다른 계정의 현황을 분리", async () => {
  const repository = createRepository();
  const snapshot = { ...parseSchoolTable({ text: providedSchoolMarkdown }), version: 1, observedOn: "2026-12-19", raw: "must not be stored", user_id: "user-b" };
  const savedA = await saveSchoolSnapshotForUser("user-a", snapshot, repository);
  assert.equal(savedA.ok, true);
  assert.ok(repository.rows.has("user-a"));
  assert.equal(repository.rows.has("user-b"), false);
  assert.equal("raw" in repository.rows.get("user-a").snapshot, false);

  const loadedB = await loadSchoolSnapshotForUser("user-b", repository);
  assert.deepEqual(loadedB, { ok: true, snapshot: null });
  const savedB = await saveSchoolSnapshotForUser("user-b", { ...makeSnapshot(), observedOn: "2026-12-18" }, repository);
  assert.equal(savedB.ok, true);
  assert.equal((await loadSchoolSnapshotForUser("user-a", repository)).snapshot.observedOn, "2026-12-19");
  assert.equal((await loadSchoolSnapshotForUser("user-b", repository)).snapshot.observedOn, "2026-12-18");
  assert.ok(repository.calls.every(call => call.userId === "user-a" || call.userId === "user-b"));
});

test("새 학교 표는 기존 판정을 교체하고 저장된 자격증·논문 입력은 유지", async () => {
  const repository = createRepository();
  const first = makeSnapshot({ personalRequirements: { certification: "CCNA", thesis: "met" } });
  assert.equal((await saveSchoolSnapshotForUser("user-a", first, repository)).ok, true);
  const next = makeSnapshot({ observedOn: "2026-12-18", items: makeSnapshot().items.map(item => item.id === "total" ? { ...item, acquired: 61 } : item) });
  const saved = await saveSchoolSnapshotForUser("user-a", next, repository);
  assert.equal(saved.ok, true);
  assert.equal(saved.snapshot.observedOn, "2026-12-18");
  assert.equal(saved.snapshot.items.find(item => item.id === "total").acquired, 61);
  assert.deepEqual(saved.snapshot.personalRequirements, { certification: "CCNA", thesis: "met" });
  const row = repository.rows.get("user-a");
  assert.equal("personalRequirements" in row.snapshot, false);
  assert.deepEqual(row.personalRequirements, { certification: "CCNA", thesis: "met" });
  assert.equal(row.revision, 2);
});

test("읽기 실패와 깨진 기존 row를 예시 데이터로 바꾸지 않고 오류로 반환", async () => {
  const repository = createRepository();
  repository.findByUserId = async () => ({ snapshot: null, error: new Error("db offline") });
  assert.equal((await loadSchoolSnapshotForUser("user-a", repository)).ok, false);
  assert.equal((await saveSchoolSnapshotForUser("user-a", makeSnapshot(), repository)).ok, false);

  const malformed = createRepository();
  malformed.rows.set("user-a", {
    snapshot: { version: 1, observedOn: "bad", items: [] },
    personalRequirements: { certification: null, thesis: "unknown" },
    revision: 1,
  });
  const result = await loadSchoolSnapshotForUser("user-a", malformed);
  assert.equal(result.ok, false);
  assert.equal("snapshot" in result, false);
});
