import Link from "next/link";
import { CalendarDays, Plus, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDay, todayISO } from "@/lib/dates";
import { colorOf } from "@/lib/project-style";
import { ProjectIcon } from "@/components/project-icon";
import { PageHeader } from "@/components/page-header";
import { btnPrimary } from "@/components/ui";
import { ReorderList } from "./project-ui";

type Row = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  color: string;
  icon: string;
  status: "active" | "done" | "archived";
  visibility: string;
  project_steps: { done: boolean }[];
  project_actions: { title: string; due_date: string | null; done: boolean }[];
};

export default async function ProjetsPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select("id, owner_id, title, description, color, icon, status, visibility, project_steps(done), project_actions(title, due_date, done)")
    .order("position")
    .order("created_at");
  const rows = (data ?? []) as Row[];
  const today = todayISO();
  const active = rows.filter((p) => p.status === "active");
  const others = rows.filter((p) => p.status !== "active");

  return (
    <>
      <PageHeader title="Projets" subtitle="Vos projets perso et communs">
        <Link href="/projets/nouveau" className={`${btnPrimary} flex items-center gap-1`}>
          <Plus className="h-4 w-4" /> Nouvel onglet
        </Link>
      </PageHeader>

      {active.length === 0 ? (
        <p className="rounded-2xl bg-white/70 p-8 text-center text-muted">
          Aucun projet en cours. Crée ton premier onglet avec le bouton ci-dessus.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {active.map((p) => (
            <ProjectCard key={p.id} p={p} today={today} mine={p.owner_id === user.id} />
          ))}
        </div>
      )}

      {active.length > 1 && (
        <details className="mt-8">
          <summary className="cursor-pointer font-bold text-muted">Changer l&apos;ordre des onglets</summary>
          <p className="mt-2 text-sm text-muted">Sur ordinateur, tu peux aussi glisser-déposer les onglets directement dans la barre de gauche.</p>
          <ReorderList items={active.map((p) => ({ id: p.id, title: p.title }))} />
        </details>
      )}

      {others.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-extrabold text-ocean-900">Terminés et archivés</h2>
          <div className="grid gap-4 md:grid-cols-2 opacity-80">
            {others.map((p) => (
              <ProjectCard key={p.id} p={p} today={today} mine={p.owner_id === user.id} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function ProjectCard({ p, today, mine }: { p: Row; today: string; mine: boolean }) {
  const c = colorOf(p.color);
  const total = p.project_steps.length;
  const done = p.project_steps.filter((s) => s.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const next = p.project_actions
    .filter((a) => !a.done)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))[0];

  return (
    <Link href={`/projets/${p.id}`} className="block rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand-200 transition hover:ring-ocean-500">
      <div className="flex items-center gap-3">
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${c.soft}`}>
          <ProjectIcon icon={p.icon} className={`h-6 w-6 ${c.text}`} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{p.title}</p>
          <p className="flex items-center gap-2 text-xs text-muted">
            {p.status === "done" ? "Terminé" : p.status === "archived" ? "Archivé" : `${pct} % · ${done}/${total} étapes`}
            {p.visibility === "household" && (
              <span className="flex items-center gap-1 text-lagoon-700">
                <Users className="h-3.5 w-3.5" /> {mine ? "Partagé" : "Du foyer"}
              </span>
            )}
          </p>
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-sand-100">
        <div className={`h-full ${c.bar}`} style={{ width: `${pct}%` }} />
      </div>
      {next && (
        <p className={`mt-3 flex items-center gap-1 text-sm ${next.due_date && next.due_date < today ? "font-bold text-terracotta-600" : "text-ink/80"}`}>
          <CalendarDays className="h-4 w-4 shrink-0" />
          <span className="truncate">
            Prochaine action : {next.title}
            {next.due_date ? ` · ${formatDay(next.due_date)}` : ""}
          </span>
        </p>
      )}
    </Link>
  );
}
