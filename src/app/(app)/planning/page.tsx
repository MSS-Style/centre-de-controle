import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, Plus, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getConnection, googleConfigured } from "@/lib/google";
import { getPlanning, itemsOn, type ItemType, type PlanningItem } from "@/lib/planning";
import {
  addDays,
  addMonths,
  formatDay,
  formatLongDay,
  formatMonth,
  isISODate,
  parisTime,
  startOfMonth,
  startOfWeek,
  todayISO,
} from "@/lib/dates";
import { btnPrimary, btnSecondary } from "@/components/ui";

type View = "jour" | "semaine" | "mois";

// Une couleur par type, bien distinctes les unes des autres.
const TYPE_STYLE: Record<ItemType, { label: string; chip: string; dot: string }> = {
  travail: { label: "Mon travail", chip: "bg-terracotta-400/15 text-terracotta-600 ring-terracotta-400/40", dot: "bg-terracotta-500" },
  travail_autre: { label: "Travail du conjoint", chip: "bg-violet-100 text-violet-800 ring-violet-300", dot: "bg-violet-500" },
  couple: { label: "À deux", chip: "bg-pink-100 text-pink-800 ring-pink-300", dot: "bg-pink-500" },
  rdv: { label: "RDV", chip: "bg-ocean-50 text-ocean-700 ring-ocean-500/30", dot: "bg-ocean-500" },
  muscu: { label: "Muscu", chip: "bg-amber-100 text-amber-800 ring-amber-300", dot: "bg-amber-500" },
  echeance: { label: "Échéance projet", chip: "bg-lagoon-400/15 text-lagoon-700 ring-lagoon-500/30", dot: "bg-lagoon-500" },
  ferie: { label: "Jour férié", chip: "bg-stone-100 text-stone-600 ring-stone-300", dot: "bg-stone-400" },
};

const GOOGLE_MESSAGES: Record<string, string> = {
  ok: "Google Agenda est connecté ✈️",
  refus: "Connexion Google annulée.",
  erreur: "La connexion à Google n'a pas abouti. Réessaie dans un instant.",
  config: "Il manque les identifiants Google dans .env.local (voir les étapes de la phase 4).",
  deconnecte: "Google Agenda est déconnecté.",
};

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default async function PlanningPage({ searchParams }: PageProps<"/planning">) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const today = todayISO();
  const view: View = sp.vue === "jour" || sp.vue === "mois" ? sp.vue : "semaine";
  const date = isISODate(sp.date as string) ? (sp.date as string) : today;

  let from: string, to: string, title: string, prev: string, next: string;
  if (view === "jour") {
    from = to = date;
    title = formatLongDay(date);
    prev = addDays(date, -1);
    next = addDays(date, 1);
  } else if (view === "semaine") {
    from = startOfWeek(date);
    to = addDays(from, 6);
    title = `Semaine du ${formatDay(from)} au ${formatDay(to)}`;
    prev = addDays(from, -7);
    next = addDays(from, 7);
  } else {
    const first = startOfMonth(date);
    from = startOfWeek(first);
    const last = addDays(addMonths(first, 1), -1);
    to = addDays(startOfWeek(last), 6);
    title = formatMonth(first);
    prev = addMonths(first, -1);
    next = addMonths(first, 1);
  }

  const [{ items, googleError, googleConnected }, connection] = await Promise.all([getPlanning(from, to, user.id, user.displayName), getConnection()]);
  const href = (v: View, d: string) => `/planning?vue=${v}&date=${d}`;
  const googleMsg = typeof sp.google === "string" ? GOOGLE_MESSAGES[sp.google] : undefined;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ocean-900 md:text-3xl">Planning</h1>
          <p className="mt-1 text-muted first-letter:uppercase">{title}</p>
        </div>
        <Link href={`/planning/travail/nouveau?date=${view === "jour" ? date : today}`} className={`${btnPrimary} flex items-center gap-1`}>
          <Plus className="h-4 w-4" /> Garde / poste
        </Link>
      </div>

      {(googleMsg || googleError) && (
        <p className="mb-4 rounded-xl bg-white p-3 text-sm ring-1 ring-sand-200">{googleError ?? googleMsg}</p>
      )}
      {!googleConnected && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ocean-50 p-4 ring-1 ring-ocean-100">
          <p className="text-sm">
            <span className="font-bold">Ajoute tes RDV Google Agenda</span> au planning (lecture seule, rien n&apos;est modifié chez Google).
          </p>
          {googleConfigured() ? (
            <a href="/api/google/connect?scopes=calendar" className={btnPrimary}>
              Connecter Google Agenda
            </a>
          ) : (
            <span className="text-sm text-muted">Identifiants Google à ajouter dans .env.local.</span>
          )}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Link href={href(view, prev)} className={btnSecondary} aria-label="Précédent">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link href={href(view, today)} className={btnSecondary}>
            Aujourd&apos;hui
          </Link>
          <Link href={href(view, next)} className={btnSecondary} aria-label="Suivant">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="ml-auto flex rounded-xl bg-white p-1 ring-1 ring-sand-200">
          {(["jour", "semaine", "mois"] as View[]).map((v) => (
            <Link
              key={v}
              href={href(v, date)}
              className={`rounded-lg px-3 py-1.5 text-sm font-bold capitalize ${view === v ? "bg-ocean-700 text-white" : "text-ink/70 hover:bg-sand-50"}`}
            >
              {v}
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-3 text-xs">
        {Object.entries(TYPE_STYLE).map(([k, s]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} /> {s.label}
          </span>
        ))}
      </div>

      {view === "jour" && <DayList items={itemsOn(items, date)} day={date} />}

      {view === "semaine" && (
        <div className="grid gap-3 lg:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => (
            <div key={d} className={`rounded-2xl bg-white p-3 ring-1 ${d === today ? "ring-2 ring-terracotta-400" : "ring-sand-200"}`}>
              <Link href={href("jour", d)} className="mb-2 block text-sm font-extrabold capitalize text-ocean-900 hover:underline">
                {formatDay(d)}
              </Link>
              <div className="space-y-1.5">
                {itemsOn(items, d).map((it) => (
                  <Chip key={it.id} it={it} day={d} />
                ))}
                {itemsOn(items, d).length === 0 && <p className="text-xs text-muted/70">—</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "mois" && (
        <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-sand-200">
          <div className="grid grid-cols-7 border-b border-sand-200 bg-sand-50 text-center text-xs font-bold text-muted">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-2">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1 }, (_, i) => addDays(from, i)).map((d) => {
              const dayItems = itemsOn(items, d);
              const inMonth = d.slice(0, 7) === startOfMonth(date).slice(0, 7);
              return (
                <Link
                  key={d}
                  href={href("jour", d)}
                  className={`min-h-20 border-b border-r border-sand-100 p-1.5 hover:bg-sand-50 sm:min-h-28 ${inMonth ? "" : "bg-sand-50/60 text-muted"}`}
                >
                  <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${d === today ? "bg-sunset text-white" : ""}`}>
                    {Number(d.slice(8))}
                  </span>
                  {/* Sur téléphone : des pastilles ; sur ordinateur : les titres */}
                  <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                    {dayItems.slice(0, 6).map((it) => (
                      <span key={it.id} className={`h-2 w-2 rounded-full ${TYPE_STYLE[it.type].dot}`} />
                    ))}
                  </div>
                  <div className="mt-1 hidden space-y-0.5 sm:block">
                    {dayItems.slice(0, 3).map((it) => (
                      <p key={it.id} className={`truncate rounded px-1 text-[11px] font-semibold ${TYPE_STYLE[it.type].chip}`}>
                        {!it.allDay && it.start && it.date === d ? `${parisTime(it.start)} ` : ""}
                        {it.title}
                      </p>
                    ))}
                    {dayItems.length > 3 && <p className="px-1 text-[11px] text-muted">+{dayItems.length - 3} autres</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {connection && (
        <form action="/api/google/disconnect" method="post" className="mt-8 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>
            Google connecté{connection.email ? ` (${connection.email})` : ""}, en lecture seule.
          </span>
          <button type="submit" className="font-semibold text-terracotta-600 hover:underline">
            Déconnecter
          </button>
        </form>
      )}
    </>
  );
}

function timeLabel(it: PlanningItem, day: string) {
  if (it.allDay || !it.start || !it.end) return "Journée";
  const s = it.date === day ? parisTime(it.start) : "…";
  const e = it.endDate === day ? parisTime(it.end) : "…";
  return `${s} – ${e}`;
}

function Chip({ it, day }: { it: PlanningItem; day: string }) {
  const s = TYPE_STYLE[it.type];
  const content = (
    <>
      <span className="block text-[11px] opacity-80">{timeLabel(it, day)}</span>
      <span className="line-clamp-2">{it.title}</span>
    </>
  );
  const cls = `block rounded-lg px-2 py-1 text-xs font-semibold ring-1 ${s.chip}`;
  if (!it.href) return <div className={cls}>{content}</div>;
  return it.external ? (
    <a href={it.href} target="_blank" rel="noreferrer" className={cls}>
      {content}
    </a>
  ) : it.href.startsWith("/api/") ? (
    // Lien simple pour une action (copie d'une séance Google) : pas de préchargement.
    <a href={it.href} className={cls}>
      {content}
    </a>
  ) : (
    <Link href={it.href} className={cls}>
      {content}
    </Link>
  );
}

function DayList({ items, day }: { items: PlanningItem[]; day: string }) {
  if (items.length === 0) return <p className="rounded-2xl bg-white/70 p-8 text-center text-muted">Rien de prévu ce jour-là. Bon vent !</p>;
  return (
    <ul className="space-y-2">
      {items.map((it) => {
        const s = TYPE_STYLE[it.type];
        const inner = (
          <div className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-sand-200 hover:ring-ocean-500">
            <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${s.dot}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-muted">
                {timeLabel(it, day)} · {s.label}
              </p>
              <p className="text-lg font-bold">{it.title}</p>
              {it.detail && <p className="text-sm text-muted">{it.detail}</p>}
            </div>
            {it.shared && <Users className="h-4 w-4 text-lagoon-700" aria-label="Partagé" />}
            {it.external && <ExternalLink className="h-4 w-4 text-muted" aria-label="Ouvrir dans Google Agenda" />}
          </div>
        );
        return (
          <li key={it.id}>
            {!it.href ? (
              inner
            ) : it.external ? (
              <a href={it.href} target="_blank" rel="noreferrer">
                {inner}
              </a>
            ) : it.href.startsWith("/api/") ? (
              <a href={it.href}>{inner}</a>
            ) : (
              <Link href={it.href}>{inner}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
