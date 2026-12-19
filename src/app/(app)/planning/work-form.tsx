"use client";

import { useActionState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { btnDanger, btnPrimary, card, input } from "@/components/ui";
import { createWorkEvent, deleteWorkEvent, updateWorkEvent, type FormState } from "./actions";

type Initial = { id: string; title: string; kind: string; date: string; start: string; end: string; note: string; shared: boolean; mine: boolean };

export function WorkForm({ initial, defaultDate, canShare }: { initial?: Initial; defaultDate: string; canShare: boolean }) {
  const action = initial ? updateWorkEvent.bind(null, initial.id) : createWorkEvent;
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, null);
  const [deleting, startDelete] = useTransition();

  return (
    <form action={formAction} className={`${card} max-w-xl space-y-4`}>
      <fieldset>
        <legend className="text-sm font-semibold">Type</legend>
        <div className="mt-2 flex gap-4">
          {[
            ["garde", "Garde"],
            ["poste", "Poste"],
            ["autre", "Autre"],
          ].map(([v, l]) => (
            <label key={v} className="flex items-center gap-2">
              <input type="radio" name="kind" value={v} defaultChecked={(initial?.kind ?? "poste") === v} className="accent-terracotta-500" /> {l}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">
        Intitulé (facultatif)
        <input name="title" defaultValue={initial?.title} placeholder="Ex. : Garde urgences, Poste de jour…" className={`${input} mt-1`} maxLength={120} />
      </label>
      <div className="grid grid-cols-3 gap-2">
        <label className="text-sm font-semibold">
          Date
          <input type="date" name="date" defaultValue={initial?.date ?? defaultDate} className={`${input} mt-1`} required />
        </label>
        <label className="text-sm font-semibold">
          Début
          <input type="time" name="start" defaultValue={initial?.start ?? "08:00"} className={`${input} mt-1`} required />
        </label>
        <label className="text-sm font-semibold">
          Fin
          <input type="time" name="end" defaultValue={initial?.end ?? "20:00"} className={`${input} mt-1`} required />
        </label>
      </div>
      <p className="text-xs text-muted">Si l&apos;heure de fin est avant l&apos;heure de début, la fin tombe le lendemain (garde de nuit).</p>
      <label className="block text-sm font-semibold">
        Note
        <textarea name="note" defaultValue={initial?.note} rows={2} className={`${input} mt-1`} />
      </label>
      {(!initial || initial.mine) && (
        <label className={`flex items-center gap-2 text-sm font-semibold ${canShare ? "" : "opacity-50"}`}>
          <input type="checkbox" name="shared" defaultChecked={initial ? initial.shared : canShare} disabled={!canShare} className="h-4 w-4 accent-lagoon-500" />
          Visible dans le planning familial
        </label>
      )}
      {state?.error && <p className="text-sm text-terracotta-600">{state.error}</p>}
      <div className="flex items-center gap-2">
        <button className={btnPrimary} disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </button>
        {initial?.mine && (
          <button
            type="button"
            className={`${btnDanger} ml-auto flex items-center gap-1`}
            disabled={deleting}
            onClick={() => {
              if (confirm("Supprimer définitivement cet événement ?")) startDelete(() => deleteWorkEvent(initial.id));
            }}
          >
            <Trash2 className="h-4 w-4" /> Supprimer
          </button>
        )}
      </div>
    </form>
  );
}
