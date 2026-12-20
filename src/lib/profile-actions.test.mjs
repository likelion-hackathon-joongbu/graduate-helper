import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { getDisplayName } from "./profile-state.ts";
import { PROFILE_INTEREST_OPTIONS } from "./profile-options.ts";

async function loadActions(file, client) {
  const source = await readFile(new URL(`../app/actions/${file}.ts`, import.meta.url), "utf8");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  const revalidated = [];
  vm.runInNewContext(output, { exports, require(path) {
    if (path === "next/cache") return { revalidatePath: (...args) => revalidated.push(args) };
    if (path === "next/navigation") return { redirect: url => { throw new Error(`redirect ${url}`); } };
    if (path.endsWith("/supabase/server")) return { createSupabaseServerClient: async () => client };
    if (path.endsWith("/supabase/config")) return { isSupabaseConfigured: () => true };
    if (path.endsWith("/profile-options")) return { PROFILE_INTEREST_OPTIONS };
    if (path.endsWith("/profile-state")) return { getDisplayName };
    throw new Error(`Unexpected import ${path}`);
  }, Date, console });
  return { ...exports, revalidated, source };
}

function form(values = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ accountId: "A", name: "테스트 이름", department: "정보보호학전공", admissionYear: "2026", interests: "정보보호", ...values })) data.set(key, value);
  return data;
}

function fakeClient() {
  const writes = [];
  const names = [];
  return { writes, names, auth: {
    getUser: async () => ({ data: { user: { id: "A", user_metadata: {} } }, error: null }),
    updateUser: async value => { names.push(value); return { error: null }; },
    signOut: async () => ({ error: null }),
  }, from: table => ({ upsert: async value => { writes.push({ table, value }); return { error: null }; } }) };
}

test("서버 액션 파일은 실행 시 실패하는 초기 상태 객체를 export하지 않음", async () => {
  for (const file of ["profile", "auth"]) {
    const { source } = await loadActions(file, fakeClient());
    const tree = ts.createSourceFile(`${file}.ts`, source, ts.ScriptTarget.Latest, true);
    for (const statement of tree.statements) {
      if (!statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
      if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) continue;
      assert.ok(ts.isFunctionDeclaration(statement) && statement.modifiers.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword));
    }
  }
});

test("프로필 저장은 서버 확인 계정의 프로필과 이름을 저장하고 레이아웃을 갱신", async () => {
  const client = fakeClient();
  const action = await loadActions("profile", client);
  assert.equal((await action.saveProfileAction({}, form())).status, "success");
  assert.equal(client.writes[0].table, "profiles");
  assert.equal(client.writes[0].value.id, "A");
  assert.equal(client.writes[0].value.admission_year, 2026);
  assert.equal(client.names[0].data.display_name, "테스트 이름");
  assert.equal(action.revalidated.length, 1);
  assert.equal(getDisplayName({ display_name: " 이름 " }), "이름");
  assert.equal(getDisplayName({ display_name: "", full_name: "기존 이름" }), "");
});

test("잘못된 입력과 계정 변경은 쓰기를 차단하고 필드 오류를 반환", async () => {
  const client = fakeClient();
  const { saveProfileAction } = await loadActions("profile", client);
  const invalid = await saveProfileAction({}, form({ name: "x".repeat(51), admissionYear: "0" }));
  assert.ok(invalid.fieldErrors.name);
  assert.ok(invalid.fieldErrors.admissionYear);
  assert.equal((await saveProfileAction({}, form({ accountId: "B" }))).status, "error");
  assert.equal(client.writes.length, 0);
  assert.equal(client.names.length, 0);
});

test("이름 저장만 실패하면 저장된 범위를 알리고 재시도할 수 있음", async () => {
  const client = fakeClient();
  client.auth.updateUser = async () => ({ error: new Error("network") });
  const { saveProfileAction } = await loadActions("profile", client);
  const result = await saveProfileAction({}, form());
  assert.equal(result.status, "error");
  assert.match(result.message, /이름을 저장하지 못했습니다/);
  assert.equal(client.writes.length, 1);
});

test("로그아웃 성공은 로그인으로 이동하고 네트워크 실패는 설정 오류 안내로 이동", async () => {
  const client = fakeClient();
  const { signOutAction } = await loadActions("auth", client);
  await assert.rejects(signOutAction(), /redirect \/login\?auth=signed-out/);
  client.auth.signOut = async () => { throw new Error("offline"); };
  await assert.rejects(signOutAction(), /redirect \/settings\?auth=signout-error/);
});
