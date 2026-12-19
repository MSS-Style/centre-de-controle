import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/page-header";
import { AddTaskForm, TaskItem, type Task } from "./task-ui";

export default async function TachesPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("tasks")
    .select("id, owner_id, visibility, title, priority, due_date, note, done, done_at, profiles(display_name)")
    .order("done")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("priority")
    .order("created_at", { ascending: false });

  const tasks: Task[] = (data ?? []).map((t) => {
    const p = (Array.isArray(t.profiles) ? t.profiles[0] : t.profiles) as { display_name: string } | null;
    return { ...t, mine: t.owner_id === user.id, ownerName: p?.display_name ?? "" } as Task;
  });
  const todo = tasks.filter((t) => !t.done);
  const done = tasks
    .filter((t) => t.done)
    .sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""))
    .slice(0, 30);
  const today = todayISO();

  return (
    <>
      <PageHeader title="Tâches" subtitle={`${todo.length} à faire`} />
      <AddTaskForm canShare={!!user.household} />

      <section className="mt-6 space-y-2">
        {todo.length === 0 && <p className="rounded-2xl bg-white/70 p-6 text-center text-muted">Rien à faire pour l&apos;instant. Profite du voyage ✈️</p>}
        {todo.map((t) => (
          <TaskItem key={t.id} task={t} today={today} canShare={!!user.household} />
        ))}
      </section>

      {done.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer font-bold text-muted">Terminées récemment ({done.length})</summary>
          <div className="mt-3 space-y-2">
            {done.map((t) => (
              <TaskItem key={t.id} task={t} today={today} canShare={!!user.household} />
            ))}
          </div>
        </details>
      )}
    </>
  );
}
