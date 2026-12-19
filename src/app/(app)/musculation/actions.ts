"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

export type FormState = { error?: string; ok?: number } | null;

function refresh(id?: string) {
  revalidatePath("/musculation");
  if (id) revalidatePath(`/musculation/${id}`);
  revalidatePath("/");
}

function num(v: FormDataEntryValue | null | undefined): number | null {
  const s = String(v ?? "").replace(",", ".").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// ---------- Séances ----------
export async function createWorkout(_prev: FormState, formData: FormData): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  const date = String(formData.get("scheduled_on") ?? "");
  const templateId = String(formData.get("template_id") ?? "");
  if (!date) return { error: "Choisis une date." };

  const supabase = await createClient();
  let id: string;
  if (templateId) {
    const { data, error } = await supabase.rpc("duplicate_workout", { p_workout_id: templateId, p_date: date });
    if (error) return { error: "Impossible de copier le modèle : " + error.message };
    id = data as string;
    if (title) await supabase.from("workouts").update({ title }).eq("id", id);
  } else {
    if (!title) return { error: "Donne un nom à la séance (ex. : Haut du corps)." };
    const { data, error } = await supabase.from("workouts").insert({ title, scheduled_on: date }).select("id").single();
    if (error) return { error: "Impossible de créer la séance : " + error.message };
    id = data.id;
  }
  refresh();
  redirect(`/musculation/${id}`);
}

export async function updateWorkout(id: string, fields: { title?: string; scheduled_on?: string; note?: string }) {
  const patch: Record<string, unknown> = {};
  if (fields.title?.trim()) patch.title = fields.title.trim();
  if (fields.scheduled_on) patch.scheduled_on = fields.scheduled_on;
  if (fields.note !== undefined) patch.note = fields.note.trim();
  const supabase = await createClient();
  await supabase.from("workouts").update(patch).eq("id", id);
  refresh(id);
}

export async function setWorkoutCompleted(id: string, completed: boolean) {
  const supabase = await createClient();
  await supabase.from("workouts").update({ completed_at: completed ? new Date().toISOString() : null }).eq("id", id);
  refresh(id);
}

export async function setWorkoutTemplate(id: string, isTemplate: boolean) {
  const supabase = await createClient();
  await supabase.from("workouts").update({ is_template: isTemplate }).eq("id", id);
  refresh(id);
}

export async function setWorkoutShared(id: string, shared: boolean) {
  const user = await getCurrentUser();
  if (shared && !user.household) return;
  const supabase = await createClient();
  await supabase
    .from("workouts")
    .update({ visibility: shared ? "household" : "private", household_id: shared ? user.household!.id : null })
    .eq("id", id)
    .eq("owner_id", user.id);
  refresh(id);
}

export async function duplicateWorkout(id: string, date: string) {
  if (!date) return;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_workout", { p_workout_id: id, p_date: date });
  if (error) throw new Error(error.message);
  refresh();
  redirect(`/musculation/${data as string}`);
}

export async function deleteWorkout(id: string) {
  const supabase = await createClient();
  await supabase.from("workouts").delete().eq("id", id);
  refresh();
  redirect("/musculation");
}

// ---------- Exercices ----------
export async function addExercise(workoutId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Nom de l'exercice manquant." };
  const supabase = await createClient();
  const { count } = await supabase.from("workout_exercises").select("id", { count: "exact", head: true }).eq("workout_id", workoutId);
  const { error } = await supabase.from("workout_exercises").insert({
    workout_id: workoutId,
    position: count ?? 0,
    name,
    sets: num(formData.get("sets")),
    reps: String(formData.get("reps") ?? "").trim().slice(0, 20),
    load_kg: num(formData.get("load_kg")),
  });
  if (error) return { error: "Impossible d'ajouter l'exercice : " + error.message };
  refresh(workoutId);
  return { ok: Date.now() };
}

export async function toggleExercise(id: string, workoutId: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("workout_exercises").update({ done }).eq("id", id);
  refresh(workoutId);
}

export async function updateExercise(
  id: string,
  workoutId: string,
  fields: { name: string; sets: string; reps: string; load_kg: string; note: string },
) {
  const patch: Record<string, unknown> = {
    sets: num(fields.sets),
    reps: fields.reps.trim().slice(0, 20),
    load_kg: num(fields.load_kg),
    note: fields.note.trim(),
  };
  if (fields.name.trim()) patch.name = fields.name.trim();
  const supabase = await createClient();
  await supabase.from("workout_exercises").update(patch).eq("id", id);
  refresh(workoutId);
}

export async function deleteExercise(id: string, workoutId: string) {
  const supabase = await createClient();
  await supabase.from("workout_exercises").delete().eq("id", id);
  refresh(workoutId);
}
