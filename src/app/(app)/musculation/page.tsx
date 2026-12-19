import Link from "next/link";
import { CheckCircle2, ChevronRight, Star, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/page-header";
import { NewWorkoutForm } from "./workout-ui";

type Row = {
  id: string;
  owner_id: string;
  title: string;
  scheduled_on: string;
  completed_at: string | null;
  is_template: boolean;
  visibility: string;
  workout_exercises: { done: boolean }[];
};

export default async function MusculationPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("workouts")
    .select("id, owner_id, title, scheduled_on, completed_at, is_template, visibility, workout_exercises(done)")
    .order("scheduled_on", { ascending: false })
    .limit(200);

  const rows = (data ?? []) as Row[];
  const today = todayISO();
  const upcoming = rows.filter((w) => !w.completed_at && w.scheduled_on >= today).reverse();
  const history = rows.filter((w) => w.completed_at || w.scheduled_on < today);
  const templates = rows.filter((w) => w.is_template && w.owner_id === user.id);

  return (
    <>
      <PageHeader title="Musculation" subtitle="Tes séances, exercices et historique" />
      <NewWorkoutForm today={today} templates={templates.map((t) => ({ id: t.id, title: t.title }))} />

      <Section title="À venir" empty="Aucune séance prévue. Crée la prochaine ci-dessus.">
        {upcoming.map((w) => (
          <WorkoutLink key={w.id} w={w} today={today} mine={w.owner_id === user.id} />
        ))}
      </Section>

      {templates.length > 0 && (
        <Section title="Mes modèles">
          {templates.map((w) => (
            <WorkoutLink key={w.id} w={w} today={today} mine />
          ))}
        </Section>
      )}

      <Section title="Historique" empty="Tes séances passées apparaîtront ici.">
        {history.map((w) => (
          <WorkoutLink key={w.id} w={w} today={today} mine={w.owner_id === user.id} />
        ))}
      </Section>
    </>
  );
}

function Section({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode[] | React.ReactNode }) {
  const isEmpty = Array.isArray(children) && children.length === 0;
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-extrabold text-ocean-900">{title}</h2>
      {isEmpty ? <p className="rounded-2xl bg-white/70 p-5 text-center text-muted">{empty}</p> : <div className="space-y-2">{children}</div>}
    </section>
  );
}

function WorkoutLink({ w, today, mine }: { w: Row; today: string; mine: boolean }) {
  const total = w.workout_exercises.length;
  const done = w.workout_exercises.filter((e) => e.done).length;
  const isToday = w.scheduled_on === today;
  return (
    <Link
      href={`/musculation/${w.id}`}
      className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand-200 transition hover:ring-ocean-500"
    >
      <div className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-bold ${isToday ? "bg-sunset text-white" : "bg-ocean-50 text-ocean-700"}`}>
        {isToday ? "Auj." : formatDay(w.scheduled_on).split(" ").slice(0, 2).join(" ")}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{w.title}</p>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {formatDay(w.scheduled_on)} · {done}/{total} exercice{total > 1 ? "s" : ""}
          {w.completed_at && (
            <span className="flex items-center gap-1 text-lagoon-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Terminée
            </span>
          )}
          {w.is_template && (
            <span className="flex items-center gap-1 text-sunset-from">
              <Star className="h-3.5 w-3.5" /> Modèle
            </span>
          )}
          {w.visibility === "household" && (
            <span className="flex items-center gap-1 text-lagoon-700">
              <Users className="h-3.5 w-3.5" /> {mine ? "Partagée" : "De ton foyer"}
            </span>
          )}
        </p>
      </div>
      <ChevronRight className="h-5 w-5 text-muted" />
    </Link>
  );
}
