import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ userId: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return NextResponse.json({ userId: null }, { status: 401, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ userId: data.user.id }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ userId: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
