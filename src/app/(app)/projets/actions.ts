"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";
import { PROJECT_COLORS, PROJECT_ICONS } from "@/lib/project-style";

export type FormState = { error?: string; ok?: number } | null;

// La barre latérale affiche les projets : on rafraîchit toute l'appli.
function refresh() {
  revalidatePath("/", "layout");
}

function cleanColor(v: unknown) {
  const s = String(v ?? "");
  return s in PROJECT_COLORS ? s : "ocean";
}
function cleanIcon(v: unknown) {
  const s = String(v ?? "");
  return s in PROJECT_ICONS ? s : "luggage";
}

// ---------- Projet ----------
export async function createProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Donne un nom au projet." };
  const shared = formData.get("shared") === "on";
  const user = await getCurrentUser();
  if (shared && !user.household) return { error: "Crée d'abord ton foyer pour partager." };

  const supabase = await createClient();
  const { data: last } = await supabase.from("projects").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("projects")
    .insert({
      title,
      description: String(formData.get("description") ?? "").trim(),
      color: cleanColor(formData.get("color")),
      icon: cleanIcon(formData.get("icon")),
      visibility: shared ? "household" : "private",
      household_id: shared ? user.household!.id : null,
      position: (last?.position ?? -1) + 1,
    })
    .select("id")
    .single();
  if (error) return { error: "Impossible de créer le projet : " + error.message };
  refresh();
  redirect(`/projets/${data.id}`);
}

export async function updateProject(_id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const id = _id;
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Le nom ne peut pas être vide." };
  const user = await getCurrentUser();
  const supabase = await createClient();
  const patch: Record<string, unknown> = {
    title,
    description: String(formData.get("description") ?? "").trim(),
    color: cleanColor(formData.get("color")),
    icon: cleanIcon(formData.get("icon")),
  };
  const { data: p } = await supabase.from("projects").select("owner_id").eq("id", id).maybeSingle();
  // Seul le créateur choisit si le projet est partagé.
  if (p?.owner_id === user.id && formData.has("visibility")) {
    const shared = formData.get("visibility") === "household" && !!user.household;
    patch.visibility = shared ? "household" : "private";
    patch.household_id = shared ? user.household!.id : null;
  }
  const { error } = await supabase.from("projects").update(patch).eq("id", id);
  if (error) return { error: "Impossible d'enregistrer : " + error.message };
  refresh();
  return { ok: Date.now() };
}

export async function setProjectStatus(id: string, status: "active" | "done" | "archived") {
  const supabase = await createClient();
  await supabase.from("projects").update({ status }).eq("id", id);
  refresh();
}

/** Enregistre un nouvel ordre des onglets (liste d'identifiants dans l'ordre voulu). */
export async function reorderProjects(ids: string[]) {
  const supabase = await createClient();
  await Promise.all(ids.map((id, i) => supabase.from("projects").update({ position: i }).eq("id", id)));
  refresh();
}

export async function deleteProject(id: string) {
  const supabase = await createClient();
  await supabase.from("projects").delete().eq("id", id);
  refresh();
  redirect("/projets");
}

// ---------- Étapes ----------
export async function addStep(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Écris l'étape." };
  const supabase = await createClient();
  const { count } = await supabase.from("project_steps").select("id", { count: "exact", head: true }).eq("project_id", projectId);
  const { error } = await supabase.from("project_steps").insert({ project_id: projectId, title, position: count ?? 0 });
  if (error) return { error: error.message };
  refresh();
  return { ok: Date.now() };
}

export async function toggleStep(id: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("project_steps").update({ done }).eq("id", id);
  refresh();
}

export async function deleteStep(id: string) {
  const supabase = await createClient();
  await supabase.from("project_steps").delete().eq("id", id);
  refresh();
}

// ---------- Prochaines actions ----------
export async function addAction(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Écris l'action." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("project_actions")
    .insert({ project_id: projectId, title, due_date: String(formData.get("due_date") ?? "") || null });
  if (error) return { error: error.message };
  refresh();
  return { ok: Date.now() };
}

export async function toggleAction(id: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("project_actions").update({ done }).eq("id", id);
  refresh();
}

export async function deleteAction(id: string) {
  const supabase = await createClient();
  await supabase.from("project_actions").delete().eq("id", id);
  refresh();
}

// ---------- Journal ----------
export async function addNote(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "La note est vide." };
  const supabase = await createClient();
  const { error } = await supabase.from("project_notes").insert({ project_id: projectId, body });
  if (error) return { error: error.message };
  refresh();
  return { ok: Date.now() };
}

export async function updateNote(id: string, body: string) {
  if (!body.trim()) return;
  const supabase = await createClient();
  await supabase.from("project_notes").update({ body: body.trim(), updated_at: new Date().toISOString() }).eq("id", id);
  refresh();
}

export async function deleteNote(id: string) {
  const supabase = await createClient();
  await supabase.from("project_notes").delete().eq("id", id);
  refresh();
}
