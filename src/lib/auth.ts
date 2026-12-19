import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  household: { id: string; name: string } | null;
};

// Lit l'utilisateur connecté, son profil et son foyer.
// Redirige vers /login si personne n'est connecté.
// cache() : lu une seule fois par affichage de page, même si la mise en page et la page le demandent.
export const getCurrentUser = cache(async function getCurrentUser(): Promise<CurrentUser> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login");

  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabase.from("profiles").select("display_name, avatar_url").eq("id", user.id).maybeSingle(),
    supabase
      .from("household_members")
      .select("household_id, households(id, name)")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const h = membership?.households as { id: string; name: string } | { id: string; name: string }[] | null | undefined;
  const household = Array.isArray(h) ? (h[0] ?? null) : (h ?? null);

  return {
    id: user.id,
    email: user.email ?? "",
    displayName: profile?.display_name || user.email?.split("@")[0] || "Moi",
    avatarUrl: profile?.avatar_url ?? null,
    household,
  };
});
