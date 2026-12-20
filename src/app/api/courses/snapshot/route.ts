import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeCourses } from "@/lib/course-snapshot";
import type { Json } from "@/types/database";

const headers = { "Cache-Control": "no-store" };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers });
const fields = "courses, revision, updated_at";
function snapshot(row: { courses: unknown; revision: number; updated_at: string } | null) {
  return { courses: normalizeCourses(row?.courses ?? []), revision: row?.revision ?? null, updatedAt: row?.updated_at ?? null };
}

export async function GET() {
  try {
    const client = await createSupabaseServerClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return reply({ message: "로그인해 주세요." }, 401);
    const { data, error } = await client.from("course_snapshots").select(fields).eq("user_id", auth.user.id).maybeSingle();
    if (error) return reply({ message: "수강 기록을 불러오지 못했습니다. 다시 시도해 주세요." }, 503);
    return reply({ userId: auth.user.id, snapshot: snapshot(data) });
  } catch { return reply({ message: "수강 기록을 불러오지 못했습니다. 연결과 저장된 데이터 형식을 확인해 주세요." }, 503); }
}

export async function PUT(request: Request) {
  // Cookie-authenticated writes accept same-origin browser requests only.
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ message: "요청 출처를 확인할 수 없습니다." }, 403);
  try {
    const client = await createSupabaseServerClient();
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return reply({ message: "로그인해 주세요." }, 401);
    let input;
    let courses;
    try {
      input = await request.json();
      if (!input || input.accountId !== auth.user.id || !(input.expectedRevision === null || Number.isSafeInteger(input.expectedRevision) && input.expectedRevision > 0 && input.expectedRevision < Number.MAX_SAFE_INTEGER)) return reply({ message: "계정과 저장 기준을 다시 확인해 주세요." }, 400);
      courses = normalizeCourses(input.courses);
    } catch { return reply({ message: "과목 데이터 형식을 확인해 주세요." }, 400); }
    const table = client.from("course_snapshots");
    const result = input.expectedRevision === null
      ? await table.insert({ user_id: auth.user.id, courses: courses as unknown as Json[] }).select(fields).maybeSingle()
      : await table.update({ courses: courses as unknown as Json[], revision: input.expectedRevision + 1, updated_at: new Date().toISOString() }).eq("user_id", auth.user.id).eq("revision", input.expectedRevision).select(fields).maybeSingle();
    if (result.error?.code === "23505" || !result.error && !result.data) {
      const latest = await client.from("course_snapshots").select(fields).eq("user_id", auth.user.id).maybeSingle();
      if (latest.error || !latest.data) return reply({ message: "최신 수강 기록을 확인하지 못했습니다. 입력을 유지한 채 다시 시도해 주세요." }, 503);
      return reply({ userId: auth.user.id, snapshot: snapshot(latest.data), message: "다른 화면에서 수강 기록이 변경됐습니다." }, 409);
    }
    if (result.error) return reply({ message: "수강 기록을 저장하지 못했습니다. 입력을 유지한 채 다시 시도해 주세요." }, 503);
    return reply({ userId: auth.user.id, snapshot: snapshot(result.data) });
  } catch { return reply({ message: "수강 기록을 저장하지 못했습니다. 연결 상태를 확인해 주세요." }, 503); }
}
