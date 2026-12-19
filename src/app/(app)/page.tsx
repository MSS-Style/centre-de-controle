import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Circle, Dumbbell, FolderKanban, ListTodo, Mail } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { ProjectIcon } from "@/components/project-icon";
import { addDays, formatDay, parisTime, todayISO } from "@/lib/dates";
import { getPlanning, itemsOn, type PlanningItem } from "@/lib/planning";
import { TYPE_STYLE } from "@/lib/planning-style";
import { listEmailsToHandle } from "@/lib/gmail";
import { colorOf } from "@/lib/project-style";
import { toggleTask } from "./taches/actions";

export default async function TodayPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const longToday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date());

  const [planning, tasksRes, projectsRes] = await Promise.all([
    getPlanning(today, tomorrow, user.id, user.displayName),
    supabase
      .from("tasks")
      .select("id, title, priority, due_date")
      .eq("done", false)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("priority")
      .limit(50),
    supabase
      .from("projects")
      .select("id, title, color, icon, status, project_steps(done), project_actions(title, due_date, done)")
      .eq("status", "active")
      .order("position")
      .limit(6),
  ]);

  const todayItems = itemsOn(planning.items, today);
  const tomorrowItems = itemsOn(planning.items, tomorrow);
  const muscu = todayItems.filter((i) => i.type === "muscu");
  const agenda = todayItems.filter((i) => i.type !== "muscu");

  // Tâches urgentes : en retard, pour aujourd'hui, ou priorité haute.
  const urgent = (tasksRes.data ?? []).filter((t) => (t.due_date && t.due_date <= today) || t.priority === 1).slice(0, 6);

  return (
    <>
      <PageHeader title={`Bonjour ${user.displayName.split(" ")[0]} 👋`} subtitle={`Aujourd'hui, ${longToday}`} />

      {!user.household && (
        <div className="bg-sunset mb-6 rounded-2xl p-6 text-white shadow-sm">
          <p className="text-lg font-extrabold">Première étape : créer votre foyer</p>
          <p className="mt-1 opacity-90">Le foyer relie ton compte à celui de ton épouse pour partager le planning et les projets.</p>
          <Link href="/foyer" className="mt-4 inline-block rounded-xl bg-white px-4 py-2 font-bold text-terracotta-600 hover:bg-sand-50">
            Créer ou rejoindre un foyer
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---------- Agenda du jour ---------- */}
        <Card title="Au programme aujourd'hui" icon={<CalendarDays className="h-5 w-5" />} href="/planning?vue=jour" more="Planning">
          {planning.googleError && <p className="mb-2 text-sm text-terracotta-600">{planning.googleError}</p>}
          {agenda.length === 0 ? (
            <Empty>Journée libre, rien au planning. 🌴</Empty>
          ) : (
            <ul className="space-y-2">
              {agenda.map((it) => (
                <AgendaRow key={it.id} it={it} />
              ))}
            </ul>
          )}
          {tomorrowItems.length > 0 && (
            <p className="mt-3 border-t border-sand-100 pt-3 text-sm text-muted">
              Demain : {tomorrowItems.slice(0, 3).map((i) => i.title).join(" · ")}
              {tomorrowItems.length > 3 && ` · +${tomorrowItems.length - 3}`}
            </p>
          )}
        </Card>

        {/* ---------- Muscu ---------- */}
        <Card title="Ta séance du jour" icon={<Dumbbell className="h-5 w-5" />} href="/musculation" more="Musculation">
          {muscu.length === 0 ? (
            <Empty>Pas de séance aujourd&apos;hui : jour de récupération. 💤</Empty>
          ) : (
            <ul className="space-y-2">
              {muscu.map((it) => (
                <li key={it.id}>
                  <RowLink href={it.href} className="flex items-center gap-3 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200 hover:ring-amber-400">
                    <Dumbbell className="h-5 w-5 text-amber-600" />
                    <span className="flex-1 font-bold">{it.title}</span>
                    <ArrowRight className="h-4 w-4 text-amber-700" />
                  </RowLink>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---------- Tâches ---------- */}
        <Card title="Tâches urgentes" icon={<ListTodo className="h-5 w-5" />} href="/taches" more="Toutes les tâches">
          {urgent.length === 0 ? (
            <Empty>Rien d&apos;urgent. Bravo ! ✨</Empty>
          ) : (
            <ul className="space-y-1">
              {urgent.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <form action={toggleTask.bind(null, t.id, true)}>
                    <button type="submit" aria-label="Marquer comme faite" className="rounded-full p-1 text-muted hover:text-lagoon-700">
                      <Circle className="h-5 w-5" />
                    </button>
                  </form>
                  <span className="flex-1">{t.title}</span>
                  {t.due_date && (
                    <span className={`text-xs font-semibold ${t.due_date < today ? "text-terracotta-600" : "text-muted"}`}>
                      {t.due_date < today ? "en retard" : t.due_date === today ? "aujourd'hui" : formatDay(t.due_date)}
                    </span>
                  )}
                  {t.priority === 1 && <span className="rounded-full bg-terracotta-400/15 px-2 text-xs font-bold text-terracotta-600">!</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ---------- Emails ---------- */}
        <Card title="Emails à traiter" icon={<Mail className="h-5 w-5" />} href="/emails" more="Emails">
          {/* Gmail peut être lent : le reste de la page s'affiche sans l'attendre. */}
          <Suspense fallback={<Empty>Lecture de tes emails…</Empty>}>
            <EmailsBlock />
          </Suspense>
        </Card>

        {/* ---------- Projets ---------- */}
        <div className="lg:col-span-2">
          <Card title="Projets en cours" icon={<FolderKanban className="h-5 w-5" />} href="/projets" more="Projets">
            {(projectsRes.data ?? []).length === 0 ? (
              <Empty>Aucun projet actif pour l&apos;instant.</Empty>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(projectsRes.data ?? []).map((p) => {
                  const c = colorOf(p.color);
                  const steps = p.project_steps as { done: boolean }[];
                  const pct = steps.length ? Math.round((steps.filter((s) => s.done).length / steps.length) * 100) : 0;
                  const next = (p.project_actions as { title: string; due_date: string | null; done: boolean }[])
                    .filter((a) => !a.done)
                    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))[0];
                  return (
                    <li key={p.id}>
                      <Link href={`/projets/${p.id}`} className="block rounded-xl p-3 ring-1 ring-sand-200 hover:ring-ocean-500">
                        <div className="flex items-center gap-2">
                          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${c.soft}`}>
                            <ProjectIcon icon={p.icon} className={`h-4 w-4 ${c.text}`} />
                          </span>
                          <span className="flex-1 truncate font-bold">{p.title}</span>
                          <span className="text-xs font-semibold text-muted">{pct} %</span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand-100">
                          <div className={`h-full ${c.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                        {next && (
                          <p className="mt-2 truncate text-xs text-muted">
                            Prochaine action : {next.title}
                            {next.due_date && ` · ${formatDay(next.due_date)}`}
                          </p>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function Card({ title, icon, href, more, children }: { title: string; icon: React.ReactNode; href: string; more: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-sand-200">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-extrabold text-ocean-900">
          <span className="text-terracotta-500">{icon}</span>
          {title}
        </h2>
        <Link href={href} className="text-sm font-semibold text-ocean-700 hover:underline">
          {more} →
        </Link>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-sand-50 p-4 text-center text-sm text-muted">{children}</p>;
}

/** Lien interne, lien externe (Google) ou action (copie d'une séance Google) sans préchargement. */
function RowLink({ href, className, children }: { href?: string; className: string; children: React.ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  if (href.startsWith("http"))
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {children}
      </a>
    );
  if (href.startsWith("/api/"))
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function AgendaRow({ it }: { it: PlanningItem }) {
  const s = TYPE_STYLE[it.type];
  const time = it.allDay || !it.start ? "Journée" : `${parisTime(it.start)}${it.end ? `–${parisTime(it.end)}` : ""}`;
  return (
    <li>
      <RowLink href={it.href} className="flex items-start gap-3 rounded-xl p-2 hover:bg-sand-50">
        <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${s.dot}`} />
        <span className="w-24 shrink-0 text-sm font-semibold text-muted">{time}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{it.title}</span>
          {it.detail && <span className="block truncate text-xs text-muted">{it.detail}</span>}
        </span>
        {it.type === "echeance" ? <CheckCircle2 className="h-4 w-4 text-lagoon-700" /> : null}
      </RowLink>
    </li>
  );
}

async function EmailsBlock() {
  const supabase = await createClient();
  const emails = await listEmailsToHandle();
  // Emails : on retire ceux déjà marqués « traité ».
  let emailCount = 0;
  let emailTop: { threadId: string; subject: string; fromName: string; link: string }[] = [];
  if (emails.status === "ok" && emails.items.length > 0) {
    const { data: states } = await supabase
      .from("email_states")
      .select("thread_id, handled_at")
      .in("thread_id", emails.items.map((i) => i.threadId));
    const handled = new Map((states ?? []).map((s) => [s.thread_id, s.handled_at as string | null]));
    const todo = emails.items.filter((i) => {
      const h = handled.get(i.threadId);
      return !(h && new Date(h).getTime() >= new Date(i.date).getTime());
    });
    emailCount = todo.length;
    emailTop = todo.slice(0, 3);
  }

  return (
    <>
          {emails.status === "not_connected" || emails.status === "needs_gmail" ? (
            <Empty>Connecte Gmail depuis la page Emails pour voir ceux qui attendent ta réponse.</Empty>
          ) : emails.status === "error" ? (
            <Empty>{emails.message}</Empty>
          ) : emailCount === 0 ? (
            <Empty>Aucun email n&apos;attend ta réponse. 🏝️</Empty>
          ) : (
            <>
              <p className="mb-2 text-sm text-muted">
                <span className="text-2xl font-extrabold text-ocean-900">{emailCount}</span> email{emailCount > 1 ? "s" : ""} attend
                {emailCount > 1 ? "ent" : ""} ta réponse
              </p>
              <ul className="space-y-1 text-sm">
                {emailTop.map((e) => (
                  <li key={e.threadId} className="truncate">
                    <a href={e.link} target="_blank" rel="noreferrer" className="hover:underline">
                      <span className="font-semibold">{e.fromName}</span> · {e.subject}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
    </>
  );
}
