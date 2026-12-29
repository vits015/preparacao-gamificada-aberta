import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

// Recebe o retorno do Google e do link de confirmação de e-mail.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const sb = await supabaseServer();
  if (sb && code) {
    await sb.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL("/app", req.url));
}
