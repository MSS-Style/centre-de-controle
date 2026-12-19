"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth";

export type FormState = { error?: string; ok?: number } | null;

function refresh() {
  revalidatePath("/taches");
  revalidatePath("/");
}

function parsePriority(v: FormDataEntryValue | null) {
  const n = Number(v);
  return n === 1 || n === 3 ? n : 2;
}

export async function addTask(_prev: FormState, formData: FormData): Promise<FormState> {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Écris la tâche." };
  const shared = formData.get("shared") === "on";
  const user = await getCurrentUser();
  if (shared && !user.household) return { error: "Crée d'abord ton foyer pour partager." };

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    title,
    priority: parsePriority(formData.get("priority")),
    due_date: String(formData.get("due_date") ?? "") || null,
    note: String(formData.get("note") ?? "").trim(),
    visibility: shared ? "household" : "private",
    household_id: shared ? user.household!.id : null,
  });
  if (error) return { error: "Impossible d'ajouter la tâche : " + error.message };
  refresh();
  return { ok: Date.now() };
}

export async function toggleTask(id: string, done: boolean) {
  const supabase = await createClient();
  await supabase.from("tasks").update({ done, done_at: done ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}

export async function updateTask(id: string, fields: { title?: string; note?: string; priority?: number; due_date?: string | null }) {
  const patch: Record<string, unknown> = {};
  if (fields.title !== undefined && fields.title.trim()) patch.title = fields.title.trim();
  if (fields.note !== undefined) patch.note = fields.note.trim();
  if (fields.priority !== undefined) patch.priority = parsePriority(String(fields.priority));
  if (fields.due_date !== undefined) patch.due_date = fields.due_date || null;
  const supabase = await createClient();
  await supabase.from("tasks").update(patch).eq("id", id);
  refresh();
}

export async function setTaskShared(id: string, shared: boolean) {
  const user = await getCurrentUser();
  if (shared && !user.household) return;
  const supabase = await createClient();
  await supabase
    .from("tasks")
    .update({ visibility: shared ? "household" : "private", household_id: shared ? user.household!.id : null })
    .eq("id", id)
    .eq("owner_id", user.id);
  refresh();
}

export async function deleteTask(id: string) {
  const supabase = await createClient();
  await supabase.from("tasks").delete().eq("id", id);
  refresh();
}
