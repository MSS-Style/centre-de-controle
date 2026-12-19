import { notFound } from "next/navigation";
import { Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";
import { colorOf } from "@/lib/project-style";
import { ProjectIcon } from "@/components/project-icon";
import { Actions, Journal, ProjectSettings, Steps } from "../project-ui";

type NoteRow = {
  id: string;
  body: string;
  created_at: string;
  updated_at: string | null;
  author_id: string;
  profiles: { display_name: string } | { display_name: string }[] | null;
};

export default async function ProjectPage({ params }: PageProps<"/projets/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data: p } = await supabase
    .from("projects")
    .select("id, owner_id, title, description, color, icon, status, visibility, profiles(display_name)")
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const [{ data: steps }, { data: actions }, { data: notes }] = await Promise.all([
    supabase.from("project_steps").select("id, title, done").eq("project_id", id).order("position").order("created_at"),
    supabase
      .from("project_actions")
      .select("id, title, due_date, done")
      .eq("project_id", id)
      .order("done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at"),
    supabase
      .from("project_notes")
      .select("id, body, created_at, updated_at, author_id, profiles(display_name)")
      .eq("project_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const c = colorOf(p.color);
  const stepList = steps ?? [];
  const done = stepList.filter((s) => s.done).length;
  const pct = stepList.length ? Math.round((done / stepList.length) * 100) : 0;
  const mine = p.owner_id === user.id;
  const owner = (Array.isArray(p.profiles) ? p.profiles[0] : p.profiles) as { display_name: string } | null;

  const noteList = ((notes ?? []) as NoteRow[]).map((n) => {
    const author = Array.isArray(n.profiles) ? n.profiles[0] : n.profiles;
    return {
      id: n.id,
      body: n.body,
      created_at: n.created_at,
      updated_at: n.updated_at,
      authorName: author?.display_name ?? "Membre du foyer",
      mine: n.author_id === user.id,
    };
  });

  return (
    <>
      <div className="mb-5 flex items-start gap-4">
        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${c.soft}`}>
          <ProjectIcon icon={p.icon} className={`h-8 w-8 ${c.text}`} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-ocean-900 md:text-3xl">{p.title}</h1>
          {p.description && <p className="mt-1 whitespace-pre-wrap text-muted">{p.description}</p>}
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
            {p.status === "done" ? "Terminé" : p.status === "archived" ? "Archivé" : "En cours"}
            {p.visibility === "household" && (
              <span className="flex items-center gap-1 text-lagoon-700">
                <Users className="h-4 w-4" /> {mine ? "Partagé avec le foyer" : `Projet de ${owner?.display_name ?? "ton foyer"}, partagé`}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mb-5">
        <div className="mb-1 flex justify-between text-sm font-semibold">
          <span>Avancement</span>
          <span>
            {pct} % · {done}/{stepList.length} étapes
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-sand-200">
          <div className={`h-full ${c.bar} transition-all`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ProjectSettings
        p={{ ...p, mine } as Parameters<typeof ProjectSettings>[0]["p"]}
        canShare={!!user.household}
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Steps projectId={p.id} steps={stepList} />
        <Actions projectId={p.id} actions={actions ?? []} today={todayISO()} />
      </div>
      <div className="mt-4">
        <Journal projectId={p.id} notes={noteList} />
      </div>
    </>
  );
}
