"use client";

import { useActionState } from "react";
import { PROJECT_COLORS, PROJECT_ICONS } from "@/lib/project-style";
import { btnPrimary, input } from "@/components/ui";
import { createProject, updateProject, type FormState } from "./actions";

type Initial = {
  id: string;
  title: string;
  description: string;
  color: string;
  icon: string;
  visibility: "private" | "household";
  mine: boolean;
};

export function ProjectForm({ initial, canShare, onDone }: { initial?: Initial; canShare: boolean; onDone?: () => void }) {
  const action = initial ? updateProject.bind(null, initial.id) : createProject;
  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await action(prev, fd);
    if (res?.ok) onDone?.();
    return res;
  }, null);

  const color = initial?.color ?? "ocean";
  const icon = initial?.icon ?? "luggage";
  const showShare = !initial || initial.mine;

  return (
    <form action={formAction} className="space-y-4">
      <label className="block text-sm font-semibold">
        Nom du projet
        <input name="title" defaultValue={initial?.title} placeholder="Ex. : Vacances au Maroc" className={`${input} mt-1`} maxLength={80} required />
      </label>
      <label className="block text-sm font-semibold">
        Description (facultatif)
        <textarea name="description" defaultValue={initial?.description} rows={2} className={`${input} mt-1`} />
      </label>

      <fieldset>
        <legend className="text-sm font-semibold">Couleur</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(PROJECT_COLORS).map(([key, c]) => (
            <label key={key} className="cursor-pointer" title={c.label}>
              <input type="radio" name="color" value={key} defaultChecked={key === color} className="peer sr-only" />
              <span className={`block h-9 w-9 rounded-full ${c.dot} ring-2 ring-transparent ring-offset-2 peer-checked:ring-ink peer-focus-visible:ring-ocean-500`} />
              <span className="sr-only">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Icône</legend>
        <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-9">
          {Object.entries(PROJECT_ICONS).map(([key, { label, icon: Icon }]) => (
            <label key={key} className="cursor-pointer" title={label}>
              <input type="radio" name="icon" value={key} defaultChecked={key === icon} className="peer sr-only" />
              <span className="flex h-11 items-center justify-center rounded-xl bg-white ring-1 ring-sand-200 peer-checked:bg-ocean-50 peer-checked:ring-2 peer-checked:ring-ocean-500">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="sr-only">{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {showShare && (
        <fieldset>
          <legend className="text-sm font-semibold">Qui peut voir ce projet ?</legend>
          {initial ? (
            <div className="mt-2 flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <input type="radio" name="visibility" value="private" defaultChecked={initial.visibility === "private"} className="accent-ocean-700" /> Moi seul
              </label>
              <label className={`flex items-center gap-2 ${canShare ? "" : "opacity-50"}`}>
                <input type="radio" name="visibility" value="household" defaultChecked={initial.visibility === "household"} disabled={!canShare} className="accent-ocean-700" />
                Partagé avec mon foyer
              </label>
            </div>
          ) : (
            <label className={`mt-2 flex items-center gap-2 ${canShare ? "" : "opacity-50"}`}>
              <input type="checkbox" name="shared" disabled={!canShare} className="h-4 w-4 accent-lagoon-500" />
              Partagé avec mon foyer (on peut tous les deux y contribuer)
            </label>
          )}
        </fieldset>
      )}

      {state?.error && <p className="text-sm text-terracotta-600">{state.error}</p>}
      <button className={btnPrimary} disabled={pending}>
        {pending ? "Enregistrement…" : initial ? "Enregistrer" : "Créer l'onglet"}
      </button>
    </form>
  );
}
