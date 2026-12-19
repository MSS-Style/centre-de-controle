import { NextResponse, type NextRequest } from "next/server";
import { saveConnectionFromCode } from "@/lib/google";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  let saved: { state?: string; back?: string } = {};
  try {
    saved = JSON.parse(request.cookies.get("g_oauth")?.value ?? "{}");
  } catch {}
  const back = saved.back?.startsWith("/") ? saved.back : "/planning";

  const fail = (reason: string) => {
    const res = NextResponse.redirect(`${origin}${back}?google=${reason}`);
    res.cookies.delete({ name: "g_oauth", path: "/api/google" });
    return res;
  };

  const code = searchParams.get("code");
  if (searchParams.get("error") || !code) return fail("refus");
  if (!saved.state || saved.state !== searchParams.get("state")) return fail("erreur");

  try {
    await saveConnectionFromCode(code, `${origin}/api/google/callback`);
  } catch (e) {
    console.error("Connexion Google échouée :", e instanceof Error ? e.message : e);
    return fail("erreur");
  }
  return fail("ok");
}
