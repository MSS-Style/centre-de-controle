import "server-only";
import { listMuscuEvents, type MuscuEvent } from "@/lib/google";

// ---------- Lecture du programme écrit dans la description Google ----------

export type ParsedExercise = { name: string; sets: number | null; reps: string; note: string };
export type ParsedProgram = { intro: string; exercises: ParsedExercise[]; outro: string };

function decodeEntities(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;|&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

const stripTags = (s: string) => decodeEntities(s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).trim();

/** « Goblet squat : 3 × 10–12, KB 12 kg — 120 s. Pieds stables. » → nom, séries, répétitions, détails. */
export function parseExerciseLine(line: string): ParsedExercise {
  const text = line.replace(/\s+/g, " ").trim();
  const m = text.match(/^(.+?)\s*:\s*(.+)$/);
  if (!m) return { name: text.slice(0, 120), sets: null, reps: "", note: "" };
  const name = m[1].trim().slice(0, 120);
  let rest = m[2].trim();

  // Repos et conseil, après le tiret long : « — repos 90 s. Corps aligné. »
  let pause = "";
  let tip = "";
  const dash = rest.split(/\s+[—–]\s+/);
  if (dash.length > 1) {
    rest = dash[0];
    const after = dash.slice(1).join(" — ");
    const r = after.match(/^(?:repos\s*)?(\d+\s*(?:s|sec|min))\.?\s*(.*)$/i);
    if (r) {
      pause = r[1];
      tip = r[2];
    } else tip = after;
  }

  // « 3 × 10–12, KB 12 kg » ou « 2 × 8–10, sans charge puis KB 4 kg si tolérée. Amplitude confortable. »
  const sr = rest.match(/^(\d+)\s*[×xX]\s*([^,.]+?)(?:\s*,\s*(.+?))?\.?$/) ?? rest.match(/^(\d+)\s*[×xX]\s*([^,]+?)(?:,\s*(.+))?$/);
  let sets: number | null = null;
  let reps = "";
  let load = "";
  if (sr) {
    sets = Number(sr[1]);
    reps = sr[2].trim();
    load = (sr[3] ?? "").trim();
  } else load = rest;

  // Si la charge contient aussi un conseil (« …si tolérée. Amplitude confortable. »)
  if (!tip) {
    const cut = load.match(/^(.+?\.)\s+(.+)$/);
    if (cut) {
      load = cut[1];
      tip = cut[2];
    }
  }

  const note = [load && `Charge : ${load.replace(/\.$/, "")}`, pause && `Repos ${pause}`, tip.replace(/\.$/, "")]
    .filter(Boolean)
    .join(" · ");
  return { name, sets: sets && sets <= 100 ? sets : null, reps: reps.slice(0, 20), note };
}

export function parseProgram(description: string): ParsedProgram {
  const html = description || "";
  const items = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => stripTags(m[1]));
  if (items.length > 0) {
    const before = stripTags(html.slice(0, html.search(/<(ol|ul)[^>]*>/i)));
    const after = stripTags(html.slice(html.search(/<\/(ol|ul)>/i) + 5));
    return { intro: before, exercises: items.filter(Boolean).map(parseExerciseLine), outro: after };
  }
  // Texte simple : lignes « 1. … » ou « - … »
  const lines = stripTags(html).split(/\n+/).map((l) => l.trim());
  const ex = lines.filter((l) => /^(\d+[.)]|[-•])\s+/.test(l));
  return {
    intro: lines.filter((l) => !ex.includes(l)).join("\n"),
    exercises: ex.map((l) => parseExerciseLine(l.replace(/^(\d+[.)]|[-•])\s+/, ""))),
    outro: "",
  };
}

// ---------- Séances Google de la personne connectée ----------

const simplify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Garde les agendas « Musculation <prénom> » de la personne connectée. */
export function isMine(ev: MuscuEvent, displayName: string) {
  const first = simplify(displayName.split(/\s+/)[0] ?? "");
  const person = simplify(ev.person);
  if (!person) return true; // agenda nommé simplement « Musculation »
  return !!first && (person === first || person.split(/\s+/).includes(first));
}

export async function listMyGoogleWorkouts(from: string, to: string, displayName: string) {
  const res = await listMuscuEvents(from, to);
  return { events: res.events.filter((e) => isMine(e, displayName)), error: res.error };
}

/** Identifiant stocké en base : agenda + événement. */
export const googleKey = (ev: { calendarId: string; eventId: string }) => `${ev.calendarId}|${ev.eventId}`;
