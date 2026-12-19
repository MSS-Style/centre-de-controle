import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GOOGLE_SCOPES, buildAuthUrl, googleConfigured } from "@/lib/google";

// Démarre la connexion à Google (lecture seule). ?scopes=calendar ou calendar,gmail
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const back = searchParams.get("back")?.startsWith("/") ? searchParams.get("back")! : "/planning";
  if (!googleConfigured()) return NextResponse.redirect(`${origin}${back}?google=config`);

  const wanted = (searchParams.get("scopes") ?? "calendar").split(",");
  const scopes = wanted.filter((s): s is keyof typeof GOOGLE_SCOPES => s in GOOGLE_SCOPES).map((s) => GOOGLE_SCOPES[s]);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const state = randomBytes(16).toString("hex");

  const res = NextResponse.redirect(
    buildAuthUrl({ redirectUri: `${origin}/api/google/callback`, state, scopes, loginHint: data.user?.email ?? undefined }),
  );
  // Protection contre les requêtes falsifiées : on vérifie ce « state » au retour.
  res.cookies.set("g_oauth", JSON.stringify({ state, back }), {
    httpOnly: true,
    secure: origin.startsWith("https"),
    sameSite: "lax",
    path: "/api/google",
    maxAge: 600,
  });
  return res;
}
