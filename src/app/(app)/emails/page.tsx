import { Check, ExternalLink, RefreshCw, RotateCcw, StickyNote } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { btnPrimary, btnSecondary, card, input } from "@/components/ui";
import { googleConfigured } from "@/lib/google";
import { EMAIL_WINDOW_DAYS, listEmailsToHandle, type EmailItem } from "@/lib/gmail";
import { createClient } from "@/lib/supabase/server";
import { markHandled, markUnhandled, saveEmailNote } from "./actions";

const GOOGLE_MESSAGES: Record<string, string> = {
  ok: "Gmail est connecté en lecture seule ✉️",
  refus: "Connexion Google annulée.",
  erreur: "La connexion à Google n'a pas abouti. Réessaie dans un instant.",
  config: "Il manque les identifiants Google dans .env.local.",
};

const when = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function EmailsPage({ searchParams }: PageProps<"/emails">) {
  const sp = await searchParams;
  const googleMsg = typeof sp.google === "string" ? GOOGLE_MESSAGES[sp.google] : undefined;
  const result = await listEmailsToHandle({ fresh: sp.actualiser === "1" });

  let states = new Map<string, { handled_at: string | null; note: string }>();
  if (result.status === "ok" && result.items.length > 0) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("email_states")
      .select("thread_id, handled_at, note")
      .in("thread_id", result.items.map((i) => i.threadId));
    states = new Map((data ?? []).map((s) => [s.thread_id, { handled_at: s.handled_at, note: s.note }]));
  }

  // « Traité » compte jusqu'à l'arrivée d'un nouveau message dans le fil.
  const isHandled = (i: EmailItem) => {
    const h = states.get(i.threadId)?.handled_at;
    return !!h && new Date(h).getTime() >= new Date(i.date).getTime();
  };
  const items = result.status === "ok" ? result.items : [];
  const todo = items.filter((i) => !isHandled(i));
  const done = items.filter(isHandled);

  return (
    <>
      <PageHeader
        title="Emails à traiter"
        subtitle={result.status === "ok" ? `${todo.length} email${todo.length > 1 ? "s" : ""} attend${todo.length > 1 ? "ent" : ""} ta réponse` : "Les emails qui attendent ta réponse"}
      >
        {result.status === "ok" && (
          <a href="/emails?actualiser=1" className={`${btnSecondary} flex items-center gap-1`}>
            <RefreshCw className="h-4 w-4" /> Actualiser
          </a>
        )}
      </PageHeader>

      {googleMsg && <p className="mb-4 rounded-xl bg-white p-3 text-sm ring-1 ring-sand-200">{googleMsg}</p>}

      {(result.status === "not_connected" || result.status === "needs_gmail") && (
        <div className="mb-6 rounded-2xl bg-ocean-50 p-5 ring-1 ring-ocean-100">
          <p className="font-bold">Connecte Gmail en lecture seule</p>
          <p className="mt-1 text-sm text-muted">
            L&apos;appli lit tes emails pour repérer ceux qui attendent une réponse. Elle ne peut ni envoyer, ni supprimer, ni modifier quoi que ce
            soit, et n&apos;enregistre pas le contenu de tes emails.
          </p>
          <div className="mt-3">
            {googleConfigured() ? (
              <a href="/api/google/connect?scopes=calendar,gmail&back=/emails" className={btnPrimary}>
                Connecter Gmail
              </a>
            ) : (
              <span className="text-sm text-muted">Identifiants Google à ajouter dans .env.local.</span>
            )}
          </div>
        </div>
      )}

      {result.status === "error" && (
        <div className="mb-6 rounded-2xl bg-white p-4 text-sm ring-1 ring-terracotta-400/40">
          <p>{result.message}</p>
          <a href="/api/google/connect?scopes=calendar,gmail&back=/emails" className={`${btnSecondary} mt-3 inline-block`}>
            Reconnecter Google
          </a>
        </div>
      )}

      {result.status === "ok" && (
        <>
          {result.partial && (
            <p className="mb-4 rounded-xl bg-white p-3 text-sm ring-1 ring-terracotta-400/40">
              Google a limité la lecture : certains emails n&apos;ont pas pu être vérifiés. Patiente une minute puis clique sur « Actualiser ».
            </p>
          )}
          {todo.length === 0 ? (
            <div className={`${card} text-center`}>
              <p className="text-lg font-bold text-lagoon-700">Boîte au calme 🏝️</p>
              <p className="mt-1 text-sm text-muted">Aucun email important n&apos;attend ta réponse.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {todo.map((i) => (
                <EmailCard key={i.threadId} item={i} note={states.get(i.threadId)?.note ?? ""} />
              ))}
            </ul>
          )}

          {done.length > 0 && (
            <details className="mt-8">
              <summary className="cursor-pointer text-sm font-semibold text-muted">Traités ({done.length})</summary>
              <ul className="mt-3 space-y-3 opacity-80">
                {done.map((i) => (
                  <EmailCard key={i.threadId} item={i} note={states.get(i.threadId)?.note ?? ""} handled />
                ))}
              </ul>
            </details>
          )}

          <details className="mt-8 text-sm text-muted">
            <summary className="cursor-pointer font-semibold">Comment l&apos;appli choisit ces emails</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Boîte de réception des {EMAIL_WINDOW_DAYS} derniers jours ({result.scanned} conversations lues), hors Promotions, Réseaux sociaux et Forums.</li>
              <li>Ton adresse est dans « À » (pas seulement en copie).</li>
              <li>Expéditeur humain : pas de noreply, notification, newsletter, lien de désinscription ou envoi automatique.</li>
              <li>Le message contient une question ou une demande (« peux-tu », « merci de confirmer », « ton avis »…).</li>
              <li>Il disparaît quand tu as répondu dans le fil, ou quand tu le marques « Traité ». S&apos;il reçoit un nouveau message, il revient.</li>
              <li>Limite : un email important sans question visible n&apos;apparaîtra pas. Compte connecté : {result.account}.</li>
            </ul>
          </details>
        </>
      )}
    </>
  );
}

function EmailCard({ item, note, handled }: { item: EmailItem; note: string; handled?: boolean }) {
  return (
    <li className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{item.fromName}</span> · {when.format(new Date(item.date))}
          </p>
          <p className="mt-0.5 font-bold text-ocean-900">{item.subject}</p>
          <p className="mt-1 line-clamp-2 text-sm text-muted">{item.snippet}</p>
          {note && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-sand-50 px-2 py-1 text-sm">
              <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-500" />
              <span className="whitespace-pre-wrap">{note}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a href={item.link} target="_blank" rel="noreferrer" className={btnSecondary} title="Ouvrir dans Gmail">
            <ExternalLink className="h-4 w-4" />
          </a>
          {handled ? (
            <form action={markUnhandled.bind(null, item.threadId)}>
              <button type="submit" className={`${btnSecondary} flex items-center gap-1`}>
                <RotateCcw className="h-4 w-4" /> À traiter
              </button>
            </form>
          ) : (
            <form action={markHandled.bind(null, item.threadId)}>
              <button type="submit" className={`${btnSecondary} flex items-center gap-1`}>
                <Check className="h-4 w-4" /> Traité
              </button>
            </form>
          )}
        </div>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs font-semibold text-muted">{note ? "Modifier la note" : "Ajouter une note"}</summary>
        <form action={saveEmailNote.bind(null, item.threadId)} className="mt-2 flex flex-col gap-2 sm:flex-row">
          <textarea name="note" defaultValue={note} rows={2} maxLength={2000} className={input} placeholder="Ex. : répondre après avoir vu le planning" />
          <button type="submit" className={`${btnSecondary} self-start`}>
            Enregistrer
          </button>
        </form>
      </details>
    </li>
  );
}
