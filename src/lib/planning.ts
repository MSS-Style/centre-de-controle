import "server-only";
import { createClient } from "@/lib/supabase/server";
import { listCalendarEvents } from "@/lib/google";
import { googleKey, listMyGoogleWorkouts } from "@/lib/muscu-google";
import { addDays, parisDate, parisToUtc } from "@/lib/dates";

export type ItemType = "travail" | "travail_autre" | "couple" | "rdv" | "muscu" | "echeance" | "ferie";

const simplify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * Couleur d'un événement Google selon le nom de son agenda :
 * « Travail <ton prénom> » → ton travail ; « Travail <autre> » → travail du conjoint ;
 * un nom avec « et » ou « & » (ex. « Mouloud et Claire ») → à deux ; jours fériés → gris ; le reste → RDV.
 */
export function typeOfCalendar(calendarName: string, displayName: string): ItemType {
  const name = simplify(calendarName);
  const first = simplify(displayName.split(/\s+/)[0] ?? "");
  if (/feries|fetes|holiday/.test(name)) return "ferie";
  if (/^\s*travail\b/.test(name)) {
    const who = name.replace(/^\s*travail\s*/, "").trim();
    return !who || (first && who.split(/\s+/).includes(first)) ? "travail" : "travail_autre";
  }
  if (/\s(et|&)\s/.test(` ${name} `)) return "couple";
  return "rdv";
}

export type PlanningItem = {
  id: string;
  type: ItemType;
  title: string;
  date: string; // jour (Paris) où l'élément commence
  endDate: string; // dernier jour couvert (Paris)
  start?: string; // instant ISO si horaire précis
  end?: string;
  allDay: boolean;
  href?: string;
  external?: boolean;
  detail?: string;
  shared?: boolean;
};

export type PlanningData = { items: PlanningItem[]; googleError?: string; googleConnected: boolean };

/** Tout ce qui se passe entre deux jours (inclus) : travail, RDV Google, muscu, échéances de projets. */
export async function getPlanning(from: string, to: string, userId: string, displayName = ""): Promise<PlanningData> {
  const supabase = await createClient();
  const fromUtc = parisToUtc(from);
  const toUtc = parisToUtc(addDays(to, 1));

  const [work, workouts, actions, conn] = await Promise.all([
    supabase
      .from("work_events")
      .select("id, owner_id, title, kind, starts_at, ends_at, note, visibility, profiles(display_name)")
      .lt("starts_at", toUtc)
      .gt("ends_at", fromUtc)
      .order("starts_at"),
    supabase
      .from("workouts")
      .select("id, owner_id, title, scheduled_on, completed_at, visibility, google_event_id, profiles(display_name)")
      .gte("scheduled_on", from)
      .lte("scheduled_on", to)
      .eq("is_template", false),
    supabase
      .from("project_actions")
      .select("id, title, due_date, done, project_id, projects(title)")
      .gte("due_date", from)
      .lte("due_date", to)
      .eq("done", false),
    supabase.from("google_connections").select("scopes").maybeSingle(),
  ]);

  const items: PlanningItem[] = [];
  const nameOf = (p: unknown) => ((Array.isArray(p) ? p[0] : p) as { display_name?: string } | null)?.display_name;

  for (const w of work.data ?? []) {
    const kind = w.kind === "garde" ? "Garde" : w.kind === "poste" ? "Poste" : "Travail";
    const who = w.owner_id !== userId ? nameOf(w.profiles) : undefined;
    items.push({
      id: `travail-${w.id}`,
      type: "travail",
      title: who ? `${w.title} · ${who}` : w.title,
      date: parisDate(w.starts_at),
      endDate: parisDate(new Date(new Date(w.ends_at).getTime() - 1).toISOString()),
      start: w.starts_at,
      end: w.ends_at,
      allDay: false,
      href: `/planning/travail/${w.id}`,
      detail: [kind, w.note].filter(Boolean).join(" · "),
      shared: w.visibility === "household",
    });
  }

  for (const s of workouts.data ?? []) {
    const who = s.owner_id !== userId ? nameOf(s.profiles) : undefined;
    items.push({
      id: `muscu-${s.id}`,
      type: "muscu",
      title: (who ? `${s.title} · ${who}` : s.title) + (s.completed_at ? " ✓" : ""),
      date: s.scheduled_on,
      endDate: s.scheduled_on,
      allDay: true,
      href: `/musculation/${s.id}`,
      shared: s.visibility === "household",
    });
  }

  for (const a of actions.data ?? []) {
    const project = (Array.isArray(a.projects) ? a.projects[0] : a.projects) as { title: string } | null;
    items.push({
      id: `echeance-${a.id}`,
      type: "echeance",
      title: a.title,
      date: a.due_date!,
      endDate: a.due_date!,
      allDay: true,
      href: `/projets/${a.project_id}`,
      detail: project ? `Projet ${project.title}` : undefined,
    });
  }

  const googleConnected = !!conn.data?.scopes.includes("calendar");
  let googleError: string | undefined;
  if (googleConnected) {
    const [res, muscu] = await Promise.all([listCalendarEvents(fromUtc, toUtc), listMyGoogleWorkouts(fromUtc, toUtc, displayName)]);
    googleError = res.error;
    // Séances de muscu Google pas encore copiées dans l'appli : affichées en « Muscu », un clic les copie.
    const imported = new Set((workouts.data ?? []).map((w) => w.google_event_id).filter(Boolean));
    for (const m of muscu.events) {
      if (imported.has(googleKey(m))) continue;
      items.push({
        id: `muscu-g-${googleKey(m)}`,
        type: "muscu",
        title: m.title,
        date: m.date,
        endDate: m.date,
        allDay: true,
        href: `/api/muscu/import?${new URLSearchParams({ cal: m.calendarId, event: m.eventId })}`,
        detail: "Depuis Google Agenda",
      });
    }
    for (const e of res.events) {
      const date = e.allDay ? e.start : parisDate(e.start);
      // Pour une journée entière, Google donne une fin exclusive (le lendemain).
      const endDate = e.allDay ? addDays(e.end, -1) : parisDate(new Date(new Date(e.end).getTime() - 1).toISOString());
      items.push({
        id: `rdv-${e.id}`,
        type: typeOfCalendar(e.calendar, displayName),
        title: e.title,
        date,
        endDate: endDate < date ? date : endDate,
        start: e.allDay ? undefined : e.start,
        end: e.allDay ? undefined : e.end,
        allDay: e.allDay,
        href: e.link,
        external: true,
        detail: [e.calendar, e.location].filter(Boolean).join(" · "),
      });
    }
  }

  items.sort((a, b) => a.date.localeCompare(b.date) || Number(b.allDay) - Number(a.allDay) || (a.start ?? "").localeCompare(b.start ?? ""));
  return { items, googleError, googleConnected };
}

/** Les éléments d'un jour donné (y compris ceux qui ont commencé avant, comme une garde de nuit). */
export function itemsOn(items: PlanningItem[], day: string) {
  return items.filter((i) => i.date <= day && i.endDate >= day);
}
