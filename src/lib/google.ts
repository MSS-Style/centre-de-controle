import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { decrypt, encrypt } from "@/lib/crypto";

// Accès Google en LECTURE SEULE. Aucune écriture n'est jamais faite chez Google.
export const GOOGLE_SCOPES = {
  calendar: "https://www.googleapis.com/auth/calendar.readonly",
  gmail: "https://www.googleapis.com/auth/gmail.readonly",
} as const;

function clientId() {
  const v = process.env.GOOGLE_CLIENT_ID;
  if (!v) throw new Error("GOOGLE_CLIENT_ID manquant dans .env.local");
  return v;
}
function clientSecret() {
  const v = process.env.GOOGLE_CLIENT_SECRET;
  if (!v) throw new Error("GOOGLE_CLIENT_SECRET manquant dans .env.local");
  return v;
}

export function googleConfigured() {
  return !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET && !!process.env.TOKEN_ENCRYPTION_KEY;
}

export function buildAuthUrl(opts: { redirectUri: string; state: string; scopes: string[]; loginHint?: string }) {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: opts.redirectUri,
    response_type: "code",
    scope: ["openid", "email", ...opts.scopes].join(" "),
    access_type: "offline", // pour obtenir un jeton de rafraîchissement
    prompt: "consent",
    include_granted_scopes: "true",
    state: opts.state,
  });
  if (opts.loginHint) params.set("login_hint", opts.loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
  id_token?: string;
};

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId(), client_secret: clientSecret(), ...body }),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new GoogleAuthError(json.error_description || json.error || "Erreur Google");
  return json as TokenResponse;
}

export class GoogleAuthError extends Error {}

function emailFromIdToken(idToken?: string): string {
  if (!idToken) return "";
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : "";
  } catch {
    return "";
  }
}

/** Échange le code reçu de Google et enregistre les jetons chiffrés pour l'utilisateur connecté. */
export async function saveConnectionFromCode(code: string, redirectUri: string) {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Non connecté");

  const { data: existing } = await supabase.from("google_connections").select("refresh_token_enc").eq("user_id", auth.user.id).maybeSingle();
  const refreshEnc = t.refresh_token ? encrypt(t.refresh_token) : existing?.refresh_token_enc;
  if (!refreshEnc) throw new GoogleAuthError("Google n'a pas fourni d'accès durable. Réessaie.");

  const { error } = await supabase.from("google_connections").upsert({
    user_id: auth.user.id,
    google_email: emailFromIdToken(t.id_token),
    scopes: t.scope,
    refresh_token_enc: refreshEnc,
    access_token_enc: encrypt(t.access_token),
    access_expires_at: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export type GoogleConnection = { email: string; scopes: string[] };

export const getConnection = cache(async function getConnection(): Promise<GoogleConnection | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("google_connections").select("google_email, scopes").maybeSingle();
  if (!data) return null;
  return { email: data.google_email, scopes: data.scopes.split(" ").filter(Boolean) };
});

/** Jeton d'accès valide, rafraîchi automatiquement côté serveur si besoin. */
export const getAccessToken = cache(async function getAccessToken(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("google_connections")
    .select("user_id, refresh_token_enc, access_token_enc, access_expires_at")
    .maybeSingle();
  if (!data) return null;

  if (data.access_token_enc && data.access_expires_at && new Date(data.access_expires_at).getTime() > Date.now()) {
    return decrypt(data.access_token_enc);
  }

  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: decrypt(data.refresh_token_enc) });
  await supabase
    .from("google_connections")
    .update({
      access_token_enc: encrypt(t.access_token),
      access_expires_at: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(),
      ...(t.refresh_token ? { refresh_token_enc: encrypt(t.refresh_token) } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", data.user_id);
  return t.access_token;
});

/** Supprime la connexion et révoque l'accès chez Google. */
export async function disconnect() {
  const supabase = await createClient();
  const { data } = await supabase.from("google_connections").select("user_id, refresh_token_enc").maybeSingle();
  if (!data) return;
  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: decrypt(data.refresh_token_enc) }),
    });
  } catch {
    // Même si la révocation échoue, on oublie le jeton de notre côté.
  }
  await supabase.from("google_connections").delete().eq("user_id", data.user_id);
}

// ---------- Google Agenda ----------
export type CalendarEvent = {
  id: string;
  title: string;
  start: string; // instant ISO, ou date AAAA-MM-JJ si journée entière
  end: string;
  allDay: boolean;
  calendar: string;
  location?: string;
  link?: string;
};

type GEvent = {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};

export type CalendarResult = { events: CalendarEvent[]; error?: string };

type CalendarInfo = { id: string; summary: string; selected?: boolean; primary?: boolean };

/** Les agendas de musculation sont ceux dont le nom commence par « Musculation » (ex. « Musculation Claire »). */
export const isMuscuCalendar = (name: string) => /^\s*musculation\b/i.test(name);

const calendarContext = cache(async function calendarContext(): Promise<{ headers: Record<string, string>; calendars: CalendarInfo[] } | { error: string } | null> {
  let token: string | null;
  try {
    token = await getAccessToken();
  } catch (e) {
    return { error: e instanceof GoogleAuthError ? "L'accès Google a expiré : reconnecte ton agenda." : "Google Agenda est indisponible." };
  }
  if (!token) return null;
  const headers = { Authorization: `Bearer ${token}` };
  const listRes = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader", { headers, cache: "no-store" });
  if (!listRes.ok) {
    return { error: listRes.status === 403 ? "Accès à l'agenda refusé : reconnecte ton agenda." : "Google Agenda est indisponible." };
  }
  return { headers, calendars: ((await listRes.json()).items ?? []) as CalendarInfo[] };
});

// Mémoire courte (1 min) des événements lus, pour ne pas réinterroger Google à chaque page.
const eventsMemo = new Map<string, { at: number; events: GEvent[] }>();
const EVENTS_MS = 60 * 1000;

async function eventsOf(headers: Record<string, string>, calId: string, timeMin: string, timeMax: string): Promise<GEvent[]> {
  const key = `${calId}|${timeMin}|${timeMax}`;
  const hit = eventsMemo.get(key);
  if (hit && Date.now() - hit.at < EVENTS_MS) return hit.events;
  const events = await fetchEvents(headers, calId, timeMin, timeMax);
  if (eventsMemo.size > 200) eventsMemo.clear();
  eventsMemo.set(key, { at: Date.now(), events });
  return events;
}

async function fetchEvents(headers: Record<string, string>, calId: string, timeMin: string, timeMax: string): Promise<GEvent[]> {
  const params = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "250" });
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events?${params}`, {
    headers,
    cache: "no-store",
  });
  if (!res.ok) return [];
  return (((await res.json()).items ?? []) as GEvent[]).filter((e) => e.status !== "cancelled" && (e.start?.date || e.start?.dateTime));
}

/** Événements de tous les agendas cochés dans Google, entre deux instants (hors agendas « Musculation… », gérés à part). */
export async function listCalendarEvents(timeMin: string, timeMax: string): Promise<CalendarResult> {
  const ctx = await calendarContext();
  if (!ctx) return { events: [] };
  if ("error" in ctx) return { events: [], error: ctx.error };
  const chosen = ctx.calendars.filter((c) => (c.selected || c.primary) && !isMuscuCalendar(c.summary)).slice(0, 15);

  const results = await Promise.all(
    chosen.map(async (cal) =>
      (await eventsOf(ctx.headers, cal.id, timeMin, timeMax)).map<CalendarEvent>((e) => ({
        id: `${cal.id}:${e.id}`,
        title: e.summary || "(Sans titre)",
        start: e.start!.dateTime ?? e.start!.date!,
        end: e.end?.dateTime ?? e.end?.date ?? e.start!.dateTime ?? e.start!.date!,
        allDay: !e.start!.dateTime,
        calendar: cal.primary ? "Agenda principal" : cal.summary,
        location: e.location,
        link: e.htmlLink,
      })),
    ),
  );
  return { events: results.flat() };
}

// ---------- Séances de musculation écrites dans Google Agenda ----------
export type MuscuEvent = {
  calendarId: string;
  eventId: string;
  calendarName: string; // ex. « Musculation Claire »
  person: string; // ex. « Claire »
  title: string; // ex. « Séance A (45–60 min) »
  date: string; // AAAA-MM-JJ (Paris)
  description: string;
  link?: string;
};

function toMuscuEvent(cal: CalendarInfo, e: GEvent): MuscuEvent {
  const person = cal.summary.replace(/^\s*musculation\s*/i, "").trim();
  const raw = e.summary || "Séance";
  // Retire « — Musculation Claire » du titre : « Séance A — Musculation Claire (15–25 min) » → « Séance A (15–25 min) ».
  const title = raw.replace(/\s*[—–-]\s*musculation\s+[^()]*/i, " ").replace(/\s+/g, " ").trim() || raw;
  const start = e.start!.date ?? e.start!.dateTime!;
  const date = e.start!.date
    ? start
    : new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(start));
  return { calendarId: cal.id, eventId: e.id, calendarName: cal.summary, person, title, date, description: e.description ?? "", link: e.htmlLink };
}

/** Séances des agendas « Musculation… » entre deux instants. */
export async function listMuscuEvents(timeMin: string, timeMax: string): Promise<{ events: MuscuEvent[]; error?: string }> {
  const ctx = await calendarContext();
  if (!ctx) return { events: [] };
  if ("error" in ctx) return { events: [], error: ctx.error };
  const cals = ctx.calendars.filter((c) => isMuscuCalendar(c.summary)).slice(0, 10);
  const results = await Promise.all(
    cals.map(async (cal) => (await eventsOf(ctx.headers, cal.id, timeMin, timeMax)).map((e) => toMuscuEvent(cal, e))),
  );
  return { events: results.flat().sort((a, b) => a.date.localeCompare(b.date)) };
}

/** Une séance précise, pour la copier dans l'appli. */
export async function getMuscuEvent(calendarId: string, eventId: string): Promise<MuscuEvent | null> {
  const ctx = await calendarContext();
  if (!ctx || "error" in ctx) return null;
  const cal = ctx.calendars.find((c) => c.id === calendarId);
  if (!cal || !isMuscuCalendar(cal.summary)) return null;
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { headers: ctx.headers, cache: "no-store" },
  );
  if (!res.ok) return null;
  const e = (await res.json()) as GEvent;
  if (e.status === "cancelled" || !(e.start?.date || e.start?.dateTime)) return null;
  return toMuscuEvent(cal, e);
}
