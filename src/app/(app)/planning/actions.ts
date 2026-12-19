"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { addDays, isISODate, parisDate, parisToUtc } from "@/lib/dates";

export type FormState = { error?: string } | null;

const TIME = /^\d{2}:\d{2}$/;

function readForm(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const kind = ["garde", "poste", "autre"].includes(String(formData.get("kind"))) ? String(formData.get("kind")) : "poste";
  const date = String(formData.get("date") ?? "");
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  const shared = formData.get("shared") === "on";
  if (!isISODate(date) || !TIME.test(start) || !TIME.test(end)) return { error: "Indique la date, l'heure de début et l'heure de fin." };
  // Une fin plus tôt que le début = le lendemain (garde de nuit).
  const endDate = end <= start ? addDays(date, 1) : date;
  return {
    values: {
      title: title || (kind === "garde" ? "Garde" : kind === "poste" ? "Poste" : "Travail"),
      kind,
      starts_at: parisToUtc(date, start),
      ends_at: parisToUtc(endDate, end),
      note,
    },
    shared,
  };
}

export async function createWorkEvent(_prev: FormState, formData: FormData): Promise<FormState> {
  const r = readForm(formData);
  if ("error" in r) return { error: r.error };
  const user = await getCurrentUser();
  const shared = r.shared && !!user.household;
  const supabase = await createClient();
  const { error } = await supabase
    .from("work_events")
    .insert({ ...r.values, visibility: shared ? "household" : "private", household_id: shared ? user.household!.id : null });
  if (error) return { error: "Impossible d'enregistrer : " + error.message };
  revalidatePath("/planning");
  revalidatePath("/");
  redirect(`/planning?vue=semaine&date=${parisDate(r.values.starts_at)}`);
}

export async function updateWorkEvent(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const r = readForm(formData);
  if ("error" in r) return { error: r.error };
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: ev } = await supabase.from("work_events").select("owner_id").eq("id", id).maybeSingle();
  const patch: Record<string, unknown> = { ...r.values };
  if (ev?.owner_id === user.id) {
    const shared = r.shared && !!user.household;
    patch.visibility = shared ? "household" : "private";
    patch.household_id = shared ? user.household!.id : null;
  }
  const { error } = await supabase.from("work_events").update(patch).eq("id", id);
  if (error) return { error: "Impossible d'enregistrer : " + error.message };
  revalidatePath("/planning");
  revalidatePath("/");
  redirect(`/planning?vue=semaine&date=${parisDate(r.values.starts_at)}`);
}

export async function deleteWorkEvent(id: string) {
  const supabase = await createClient();
  await supabase.from("work_events").delete().eq("id", id);
  revalidatePath("/planning");
  revalidatePath("/");
  redirect("/planning");
}
