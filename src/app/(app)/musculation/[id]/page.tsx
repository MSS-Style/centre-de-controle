import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatLongDay, todayISO } from "@/lib/dates";
import {
  AddExerciseForm,
  DeleteWorkoutButton,
  ExerciseItem,
  WorkoutControls,
  WorkoutNote,
  type Exercise,
  type LastTime,
} from "../workout-ui";

type PastRow = {
  name: string;
  sets: number | null;
  reps: string;
  load_kg: number | null;
  workouts: { scheduled_on: string } | { scheduled_on: string }[];
};

export default async function WorkoutPage({ params }: PageProps<"/musculation/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data: w } = await supabase
    .from("workouts")
    .select("id, owner_id, title, scheduled_on, note, is_template, completed_at, visibility, profiles(display_name)")
    .eq("id", id)
    .maybeSingle();
  if (!w) notFound();

  const [{ data: exData }, { data: pastData }] = await Promise.all([
    supabase
      .from("workout_exercises")
      .select("id, name, sets, reps, load_kg, note, done")
      .eq("workout_id", id)
      .order("position")
      .order("created_at"),
    // Mes exercices des séances précédentes : pour « Dernière fois » et les suggestions de noms.
    supabase
      .from("workout_exercises")
      .select("name, sets, reps, load_kg, workouts!inner(scheduled_on, owner_id)")
      .eq("workouts.owner_id", user.id)
      .lt("workouts.scheduled_on", w.scheduled_on)
      .limit(1000),
  ]);

  const exercises = (exData ?? []) as Exercise[];
  const past = ((pastData ?? []) as PastRow[])
    .map((r) => ({ ...r, date: (Array.isArray(r.workouts) ? r.workouts[0] : r.workouts).scheduled_on }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const lastByName = new Map<string, LastTime>();
  for (const r of past) {
    const key = r.name.trim().toLowerCase();
    if (!lastByName.has(key)) lastByName.set(key, { date: r.date, sets: r.sets, reps: r.reps, load_kg: r.load_kg });
  }
  const suggestions = [...new Set(past.map((r) => r.name.trim()))].slice(0, 100);

  const mine = w.owner_id === user.id;
  const owner = (Array.isArray(w.profiles) ? w.profiles[0] : w.profiles) as { display_name: string } | null;
  const done = exercises.filter((e) => e.done).length;

  return (
    <>
      <Link href="/musculation" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ocean-700 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Toutes les séances
      </Link>

      <div className="mb-5">
        <h1 className="text-2xl font-extrabold text-ocean-900 md:text-3xl">{w.title}</h1>
        <p className="mt-1 text-muted first-letter:uppercase">
          {formatLongDay(w.scheduled_on)} · {done}/{exercises.length} exercice{exercises.length > 1 ? "s" : ""} réalisé{done > 1 ? "s" : ""}
        </p>
        {w.visibility === "household" && (
          <p className="mt-1 flex items-center gap-1 text-sm text-lagoon-700">
            <Users className="h-4 w-4" /> {mine ? "Partagée avec le foyer" : `Séance de ${owner?.display_name ?? "ton foyer"}`}
          </p>
        )}
        {exercises.length > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-200">
            <div className="bg-sunset h-full transition-all" style={{ width: `${(done / exercises.length) * 100}%` }} />
          </div>
        )}
      </div>

      <WorkoutControls
        w={{ ...w, mine } as Parameters<typeof WorkoutControls>[0]["w"]}
        canShare={!!user.household}
        defaultCopyDate={addDays(w.scheduled_on > todayISO() ? w.scheduled_on : todayISO(), 7)}
      />

      <section className="mt-6 space-y-2">
        {exercises.length === 0 && (
          <p className="rounded-2xl bg-white/70 p-5 text-center text-muted">Aucun exercice pour l&apos;instant. Ajoute le premier ci-dessous.</p>
        )}
        {exercises.map((ex) => (
          <ExerciseItem key={ex.id} ex={ex} workoutId={w.id} last={lastByName.get(ex.name.trim().toLowerCase())} />
        ))}
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <AddExerciseForm workoutId={w.id} suggestions={suggestions} />
        <WorkoutNote id={w.id} note={w.note} />
      </div>

      {mine && (
        <div className="mt-8 flex justify-end">
          <DeleteWorkoutButton id={w.id} title={w.title} />
        </div>
      )}
    </>
  );
}
