import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

// /app exige login. Sem chaves configuradas, a própria página mostra a
// tela de configuração em português (nunca erro quebrado).
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  if (!data.user) return NextResponse.redirect(new URL("/entrar", req.url));
  return res;
}

export const config = { matcher: ["/app/:path*"] };
