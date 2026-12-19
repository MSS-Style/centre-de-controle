"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const THREAD_ID = /^[0-9a-f]{6,64}$/i;

async function save(threadId: string, values: { handled_at?: string | null; note?: string }) {
  if (!THREAD_ID.test(threadId)) return;
  const supabase = await createClient();
  await supabase
    .from("email_states")
    .upsert({ thread_id: threadId, ...values, updated_at: new Date().toISOString() }, { onConflict: "user_id,thread_id" });
  revalidatePath("/emails");
  revalidatePath("/");
}

export async function markHandled(threadId: string) {
  await save(threadId, { handled_at: new Date().toISOString() });
}

export async function markUnhandled(threadId: string) {
  await save(threadId, { handled_at: null });
}

export async function saveEmailNote(threadId: string, formData: FormData) {
  await save(threadId, { note: String(formData.get("note") ?? "").trim().slice(0, 2000) });
}
