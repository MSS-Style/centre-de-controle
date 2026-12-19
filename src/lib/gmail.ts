import "server-only";
import { GOOGLE_SCOPES, GoogleAuthError, getAccessToken, getConnection } from "@/lib/google";

// Lecture seule de Gmail. Rien n'est jamais modifié ni envoyé chez Google.
// Les emails ne sont PAS enregistrés dans notre base : on les relit à chaque visite.

export const EMAIL_WINDOW_DAYS = 21;
const MAX_THREADS = 40;

export type EmailItem = {
  threadId: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  date: string; // instant ISO du dernier message reçu
  snippet: string;
  link: string;
};

export type EmailResult =
  | { status: "not_connected" }
  | { status: "needs_gmail" }
  | { status: "error"; message: string }
  | { status: "ok"; account: string; items: EmailItem[]; scanned: number; partial: boolean };

type Header = { name: string; value: string };
type Part = { mimeType?: string; headers?: Header[]; body?: { data?: string }; parts?: Part[] };
type GMessage = { id: string; internalDate?: string; labelIds?: string[]; snippet?: string; payload?: Part };

// ---------- Règles simples ----------

// Expéditeurs automatiques (partie avant le @).
const AUTOMATED_SENDER =
  /(^|[._+-])(no-?reply|do-?not-?reply|ne-?pas-?repondre|nepasrepondre|noreply|notifications?|notif|alerts?|mailer-daemon|postmaster|bounces?|newsletters?|news|marketing|automated|robot|ne_pas_repondre)([._+-]|$)/i;

// Formules qui demandent une réponse.
const ASKS_REPLY =
  /\?|peux-tu|pouvez-vous|pourrais-tu|pourriez-vous|merci de (me |nous )?(confirmer|r[ée]pondre|faire|renvoyer|envoyer|indiquer|transmettre|valider|signer|rappeler)|tiens-moi au courant|tenez-moi au courant|dis-moi|dites-moi|ton avis|votre avis|confirmer|confirmation|r[ée]ponse|r[ée]pondre|disponible|disponibilit[ée]|s'il te pla[iî]t|s'il vous pla[iî]t|svp|stp|urgent|rappelle-moi|rappelez-moi|qu'en penses-tu|qu'en pensez-vous|can you|could you|please|let me know/i;

function header(m: GMessage, name: string) {
  return m.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function addresses(value: string): string[] {
  return (value.match(/[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(\.[\w-]+)+/g) ?? []).map((a) => a.toLowerCase());
}

function parseFrom(value: string) {
  const email = addresses(value)[0] ?? "";
  let name = value.replace(/<[^>]*>/g, "").replace(/"/g, "").trim();
  if (!name || name.includes("@")) name = email.split("@")[0] ?? "";
  return { name, email };
}

function decode(data?: string) {
  return data ? Buffer.from(data, "base64url").toString("utf8") : "";
}

function bodyText(part?: Part): string {
  if (!part) return "";
  const plain = findPart(part, "text/plain");
  if (plain) return decode(plain.body?.data);
  const html = findPart(part, "text/html");
  if (html)
    return decode(html.body?.data)
      .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/p>|<\/div>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&#39;|&rsquo;/g, "'");
  return "";
}

function findPart(part: Part, mime: string): Part | null {
  if (part.mimeType === mime && part.body?.data) return part;
  for (const p of part.parts ?? []) {
    const found = findPart(p, mime);
    if (found) return found;
  }
  return null;
}

/** Garde le nouveau texte du message, sans la citation des messages précédents. */
function ownText(text: string) {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (/^\s*(Le .{3,120} a écrit\s*:|On .{3,120} wrote:|-----\s*Original Message|De\s*:.*|From:.*)\s*$/i.test(line)) break;
    out.push(line);
  }
  return out.join("\n").slice(0, 5000);
}

type Verdict = { keep: true } | { keep: false; reason: string };

/** Gmail ignore les points et le « +étiquette » : prenom.nom+x@gmail.com = prenomnom@gmail.com. */
function normalizeAddress(addr: string) {
  const [l = "", d = ""] = addr.toLowerCase().split("@");
  if (d === "gmail.com" || d === "googlemail.com") return `${l.split("+")[0].replace(/\./g, "")}@gmail.com`;
  return `${l}@${d}`;
}

/** Règles sur les en-têtes seulement (pas besoin de lire le corps). */
function judgeHeaders(m: GMessage, isMe: (addr: string) => boolean): Verdict {
  const from = parseFrom(header(m, "From"));
  const [local] = from.email.split("@");
  if (!from.email || isMe(from.email)) return { keep: false, reason: "envoyé par toi" };
  if (AUTOMATED_SENDER.test(local ?? "")) return { keep: false, reason: "expéditeur automatique" };
  if (header(m, "List-Unsubscribe") || header(m, "List-Id")) return { keep: false, reason: "newsletter ou liste" };
  if (/bulk|list|junk/i.test(header(m, "Precedence"))) return { keep: false, reason: "envoi de masse" };
  const auto = header(m, "Auto-Submitted");
  if (auto && auto.toLowerCase() !== "no") return { keep: false, reason: "envoi automatique" };
  if (!addresses(header(m, "To")).some(isMe)) return { keep: false, reason: "pas adressé directement" };
  return { keep: true };
}

/** Le message demande-t-il une réponse ? (lit le corps, sans la citation des anciens messages) */
function asksReply(m: GMessage) {
  return ASKS_REPLY.test(`${header(m, "Subject")}\n${ownText(bodyText(m.payload)) || m.snippet || ""}`);
}

// ---------- Lecture Gmail ----------

class GmailError extends Error {
  constructor(public status: number, public body: string) {
    super(`Gmail ${status}`);
  }
}

const isRateLimit = (e: unknown) => e instanceof GmailError && (e.status === 429 || /rateLimitExceeded|userRateLimitExceeded|Quota exceeded/i.test(e.body));

async function gmail<T>(token: string, path: string): Promise<T> {
  // Google limite le nombre de lectures par minute : en cas de dépassement, on patiente et on réessaie.
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (res.ok) return res.json() as Promise<T>;
    const err = new GmailError(res.status, await res.text());
    if (!isRateLimit(err) || attempt >= 3) throw err;
    await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
  }
}

// Mémoire côté serveur, pour ménager la limite de lecture de Google :
// - la liste complète est gardée 3 minutes ;
// - chaque conversation déjà analysée n'est relue que si elle a changé (historyId).
const cache = new Map<string, { at: number; result: EmailResult }>();
const inFlight = new Map<string, Promise<EmailResult>>();
const threadMemo = new Map<string, { historyId: string; item: EmailItem | null }>();
const CACHE_MS = 3 * 60 * 1000;
const HEADERS = ["From", "To", "Subject", "List-Unsubscribe", "List-Id", "Precedence", "Auto-Submitted"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Exécute les lectures par petits paquets, avec une pause entre chaque, pour rester sous la limite de Google. */
async function paced<T, R>(list: T[], size: number, pauseMs: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < list.length; i += size) {
    if (i > 0) await sleep(pauseMs);
    out.push(...(await Promise.all(list.slice(i, i + size).map(fn))));
  }
  return out;
}

/** Emails importants qui attendent ta réponse (fils où le dernier message n'est pas de toi). */
export async function listEmailsToHandle(opts: { fresh?: boolean } = {}): Promise<EmailResult> {
  const connection = await getConnection();
  if (!connection) return { status: "not_connected" };
  if (!connection.scopes.includes(GOOGLE_SCOPES.gmail)) return { status: "needs_gmail" };

  const key = connection.email;
  const hit = cache.get(key);
  if (!opts.fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.result;
  // Une seule lecture à la fois par compte, même si la page est demandée deux fois.
  const running = inFlight.get(key);
  if (running) return running;
  const p = readGmail(connection).finally(() => inFlight.delete(key));
  inFlight.set(key, p);
  const result = await p;
  if (result.status === "ok" && !result.partial) cache.set(key, { at: Date.now(), result });
  return result;
}

async function readGmail(connection: { email: string }): Promise<EmailResult> {
  let token: string | null;
  try {
    token = await getAccessToken();
  } catch (e) {
    return {
      status: "error",
      message: e instanceof GoogleAuthError ? "L'accès Google a expiré : reconnecte ton compte ci-dessous." : "Gmail est indisponible pour le moment.",
    };
  }
  if (!token) return { status: "not_connected" };

  try {
    const profile = await gmail<{ emailAddress: string }>(token, "profile");
    const mine = new Set([profile.emailAddress, connection.email].filter(Boolean).map(normalizeAddress));
    const isMe = (addr: string) => mine.has(normalizeAddress(addr));

    const q = `in:inbox newer_than:${EMAIL_WINDOW_DAYS}d -category:promotions -category:social -category:forums`;
    const list = await gmail<{ threads?: { id: string; historyId: string }[] }>(
      token,
      `threads?${new URLSearchParams({ q, maxResults: String(MAX_THREADS) })}`,
    );
    const threads = list.threads ?? [];
    const toRead = threads.filter((t) => threadMemo.get(`${connection.email}:${t.id}`)?.historyId !== t.historyId);

    let failed = 0;
    const metaParams = new URLSearchParams({ format: "metadata" });
    for (const h of HEADERS) metaParams.append("metadataHeaders", h);

    await paced(toRead, 5, 400, async (t) => {
      try {
        const th = await gmail<{ messages?: GMessage[] }>(token!, `threads/${t.id}?${metaParams}`);
        const msgs = (th.messages ?? []).filter((m) => !m.labelIds?.includes("DRAFT"));
        msgs.sort((a, b) => Number(a.internalDate ?? 0) - Number(b.internalDate ?? 0));
        const last = msgs[msgs.length - 1];
        let item: EmailItem | null = null;
        // Tu as répondu dans le fil (dernier message de toi) ou email non « humain » : rien à lire de plus.
        if (last && !last.labelIds?.includes("SENT") && judgeHeaders(last, isMe).keep) {
          const full = await gmail<GMessage>(token!, `messages/${last.id}?format=full`);
          if (asksReply(full)) {
            const from = parseFrom(header(last, "From"));
            item = {
              threadId: t.id,
              subject: header(last, "Subject") || "(Sans objet)",
              fromName: from.name,
              fromEmail: from.email,
              date: new Date(Number(last.internalDate ?? Date.now())).toISOString(),
              snippet: (last.snippet ?? "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&"),
              link: `https://mail.google.com/mail/?authuser=${encodeURIComponent(profile.emailAddress)}#inbox/${t.id}`,
            };
          }
        }
        threadMemo.set(`${connection.email}:${t.id}`, { historyId: t.historyId, item });
      } catch (e) {
        failed++;
        if (!isRateLimit(e)) console.warn("Gmail : conversation illisible", e instanceof GmailError ? e.status : e);
      }
    });

    const items = threads.map((t) => threadMemo.get(`${connection.email}:${t.id}`)?.item).filter((i): i is EmailItem => !!i);
    items.sort((a, b) => b.date.localeCompare(a.date));
    return { status: "ok", account: profile.emailAddress, items, scanned: threads.length - failed, partial: failed > 0 };
  } catch (e) {
    // console.warn et non console.error : ne pas ouvrir la fenêtre d'erreur de Next.js pour un souci passager.
    if (e instanceof GmailError) console.warn("Gmail :", e.status, e.body.slice(0, 300));
    else console.warn("Gmail :", e);
    if (isRateLimit(e)) return { status: "error", message: "Google limite le nombre de lectures par minute. Patiente une minute puis recharge la page." };
    if (e instanceof GmailError && e.status === 403) {
      if (/accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(e.body))
        return { status: "error", message: "L'API Gmail n'est pas encore activée dans Google Cloud (ou vient de l'être : attends 2 minutes puis recharge la page)." };
      if (/insufficient/i.test(e.body)) return { status: "needs_gmail" };
      return { status: "error", message: "Google refuse l'accès à Gmail. Reconnecte ton compte ci-dessous." };
    }
    if (e instanceof GmailError && e.status === 401) return { status: "error", message: "L'accès Google a expiré : reconnecte ton compte ci-dessous." };
    return { status: "error", message: "Gmail est indisponible pour le moment." };
  }
}
