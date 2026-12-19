"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { acceptInvitation, createHousehold, createInvitation, type ActionState } from "./actions";

const input = "w-full rounded-xl border border-sand-200 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-ocean-500";
const btn = "rounded-xl bg-ocean-700 px-4 py-2 font-bold text-white hover:bg-ocean-900 disabled:opacity-60";

export function CreateHouseholdForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createHousehold, null);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor="name">Nom du foyer</label>
      <input id="name" name="name" placeholder="Ex. : Notre petite tribu" className={input} maxLength={80} required />
      {state?.error && <p className="text-sm text-terracotta-600">{state.error}</p>}
      <button className={btn} disabled={pending}>{pending ? "Création…" : "Créer le foyer"}</button>
    </form>
  );
}

export function JoinHouseholdForm({ defaultCode = "" }: { defaultCode?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(acceptInvitation, null);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-semibold" htmlFor="code">Code ou lien d&apos;invitation</label>
      <input id="code" name="code" defaultValue={defaultCode} className={input} required />
      {state?.error && <p className="text-sm text-terracotta-600">{state.error}</p>}
      <button className={btn} disabled={pending}>{pending ? "Un instant…" : "Rejoindre le foyer"}</button>
    </form>
  );
}

export function InviteButton() {
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setPending(true);
    setError(null);
    const res = await createInvitation();
    setPending(false);
    if (res?.error) return setError(res.error);
    if (res?.code) setLink(`${window.location.origin}/rejoindre/${res.code}`);
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={generate} className={btn} disabled={pending}>
        {pending ? "Génération…" : "Créer un lien d'invitation"}
      </button>
      {error && <p className="text-sm text-terracotta-600">{error}</p>}
      {link && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input readOnly value={link} className={input} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" onClick={copy} className="rounded-xl border border-sand-200 bg-white px-3" aria-label="Copier le lien">
              {copied ? <Check className="h-4 w-4 text-lagoon-700" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-sm text-muted">Envoie ce lien à ton épouse. Il fonctionne une seule fois et expire dans 7 jours.</p>
        </div>
      )}
    </div>
  );
}
