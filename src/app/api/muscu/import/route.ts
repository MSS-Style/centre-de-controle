import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMuscuEvent } from "@/lib/google";
import { googleKey, parseProgram } from "@/lib/muscu-google";

// Copie une séance de Google Agenda dans l'appli (une seule fois), puis ouvre la séance.
// Rien n'est modifié chez Google.
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const calendarId = searchParams.get("cal") ?? "";
  const eventId = searchParams.get("event") ?? "";
  const back = (reason: string) => NextResponse.redirect(`${origin}/musculation?google=${reason}`);
  if (!calendarId || !eventId) return back("introuvable");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(`${origin}/login`);

  const key = googleKey({ calendarId, eventId });
  const existing = async () =>
    (await supabase.from("workouts").select("id").eq("owner_id", auth.user!.id).eq("google_event_id", key).maybeSingle()).data;

  const already = await existing();
  if (already) return NextResponse.redirect(`${origin}/musculation/${already.id}`);

  const ev = await getMuscuEvent(calendarId, eventId);
  if (!ev) return back("introuvable");
  const program = parseProgram(ev.description);

  const { data: created, error } = await supabase
    .from("workouts")
    .insert({
      title: ev.title.slice(0, 120),
      scheduled_on: ev.date,
      note: [program.intro, program.outro].filter(Boolean).join("\n\n"),
      google_event_id: key,
    })
    .select("id")
    .single();

  if (error || !created) {
    // Double clic : la séance vient d'être créée par l'autre requête.
    const again = await existing();
    if (again) return NextResponse.redirect(`${origin}/musculation/${again.id}`);
    console.warn("Import séance Google :", error?.message);
    return back("erreur");
  }

  if (program.exercises.length > 0) {
    await supabase.from("workout_exercises").insert(
      program.exercises.map((e, i) => ({ workout_id: created.id, position: i, name: e.name, sets: e.sets, reps: e.reps, note: e.note })),
    );
  }
  revalidatePath("/musculation");
  revalidatePath("/planning");
  revalidatePath("/");
  return NextResponse.redirect(`${origin}/musculation/${created.id}`);
}
