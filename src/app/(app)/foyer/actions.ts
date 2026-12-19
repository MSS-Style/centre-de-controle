"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error?: string; code?: string } | null;

export async function createHousehold(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Donne un nom à votre foyer." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", { p_name: name });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return null;
}

export async function createInvitation(): Promise<ActionState> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invitation");
  if (error) return { error: error.message };
  return { code: data as string };
}

export async function acceptInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Accepte un code seul ou un lien complet .../rejoindre/<code>
  const raw = String(formData.get("code") ?? "").trim();
  const code = raw.split("/").filter(Boolean).pop() ?? "";
  if (!code) return { error: "Colle le code ou le lien reçu." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_code: code });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect("/foyer");
}
