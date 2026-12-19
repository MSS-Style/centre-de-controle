"use client";

import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { CheckCircle2, ChevronDown, Copy, History, Star, Trash2, Users } from "lucide-react";
import { btnDanger, btnPrimary, btnSecondary, card, input } from "@/components/ui";
import {
  addExercise,
  createWorkout,
  deleteExercise,
  deleteWorkout,
  duplicateWorkout,
  setWorkoutCompleted,
  setWorkoutShared,
  setWorkoutTemplate,
  toggleExercise,
  updateExercise,
  updateWorkout,
  type FormState,
} from "./actions";

// ---------- Nouvelle séance ----------
export function NewWorkoutForm({ today, templates }: { today: string; templates: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createWorkout, null);
  return (
    <form action={action} className={`${card} grid gap-3 sm:grid-cols-[1fr_auto_auto]`}>
      <input name="title" placeholder="Nouvelle séance (ex. : Haut du corps)" className={input} maxLength={120} aria-label="Nom de la séance" />
      <input type="date" name="scheduled_on" defaultValue={today} className={input} required aria-label="Date" />
      <button className={btnPrimary} disabled={pending}>
        {pending ? "Création…" : "Créer"}
      </button>
      {templates.length > 0 && (
        <label className="text-sm font-semibold sm:col-span-3">
          À partir d&apos;un modèle (facultatif)
          <select name="template_id" defaultValue="" className={`${input} mt-1`}>
            <option value="">Séance vide</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {state?.error && <p className="text-sm text-terracotta-600 sm:col-span-3">{state.error}</p>}
    </form>
  );
}

// ---------- En-tête d'une séance ----------
type WorkoutInfo = {
  id: string;
  title: string;
  scheduled_on: string;
  note: string;
  is_template: boolean;
  completed_at: string | null;
  visibility: "private" | "household";
  mine: boolean;
};

export function WorkoutControls({ w, canShare, defaultCopyDate }: { w: WorkoutInfo; canShare: boolean; defaultCopyDate: string }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  // Par défaut, la copie est proposée une semaine plus tard.
  const [dupDate, setDupDate] = useState(defaultCopyDate);

  return (
    <div className="space-y-4">
      {editing ? (
        <form
          action={(fd) =>
            start(async () => {
              await updateWorkout(w.id, { title: String(fd.get("title")), scheduled_on: String(fd.get("scheduled_on")) });
              setEditing(false);
            })
          }
          className={`${card} grid gap-3 sm:grid-cols-[1fr_auto_auto]`}
        >
          <input name="title" defaultValue={w.title} className={input} maxLength={120} required aria-label="Nom" />
          <input type="date" name="scheduled_on" defaultValue={w.scheduled_on} className={input} required aria-label="Date" />
          <button className={btnPrimary} disabled={pending}>
            Enregistrer
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`${w.completed_at ? "bg-lagoon-500 text-white" : "bg-white text-ink ring-1 ring-sand-200"} flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold`}
            disabled={pending}
            onClick={() => start(() => setWorkoutCompleted(w.id, !w.completed_at))}
          >
            <CheckCircle2 className="h-4 w-4" /> {w.completed_at ? "Séance terminée" : "Marquer terminée"}
          </button>
          <button type="button" className={btnSecondary} onClick={() => setEditing(true)}>
            Modifier nom / date
          </button>
          {w.mine && (
            <button
              type="button"
              className={`${btnSecondary} flex items-center gap-1`}
              disabled={pending}
              onClick={() => start(() => setWorkoutTemplate(w.id, !w.is_template))}
            >
              <Star className={`h-4 w-4 ${w.is_template ? "fill-sunset-from text-sunset-from" : ""}`} />
              {w.is_template ? "Retirer des modèles" : "Enregistrer comme modèle"}
            </button>
          )}
          {w.mine && canShare && (
            <button
              type="button"
              className={`${btnSecondary} flex items-center gap-1`}
              disabled={pending}
              onClick={() => start(() => setWorkoutShared(w.id, w.visibility !== "household"))}
            >
              <Users className="h-4 w-4" /> {w.visibility === "household" ? "Rendre privée" : "Partager avec le foyer"}
            </button>
          )}
        </div>
      )}

      <details className={card}>
        <summary className="flex cursor-pointer items-center gap-2 font-bold text-ocean-900">
          <Copy className="h-4 w-4" /> Réutiliser cette séance
        </summary>
        <p className="mt-2 text-sm text-muted">Copie la séance et ses exercices (séries, répétitions, charges) à une nouvelle date, tout décoché.</p>
        <div className="mt-3 flex gap-2">
          <input type="date" value={dupDate} onChange={(e) => setDupDate(e.target.value)} className={input} aria-label="Nouvelle date" />
          <button type="button" className={btnPrimary} disabled={pending || !dupDate} onClick={() => start(() => duplicateWorkout(w.id, dupDate))}>
            Copier
          </button>
        </div>
      </details>
    </div>
  );
}

export function WorkoutNote({ id, note }: { id: string; note: string }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(note);
  const dirty = value !== note;
  return (
    <div className={card}>
      <label htmlFor="workout-note" className="font-bold text-ocean-900">
        Note sur la séance
      </label>
      <textarea
        id="workout-note"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={3}
        placeholder="Ressenti, fatigue, objectif du jour…"
        className={`${input} mt-2`}
      />
      {dirty && (
        <button type="button" className={`${btnPrimary} mt-2`} disabled={pending} onClick={() => start(() => updateWorkout(id, { note: value }))}>
          Enregistrer la note
        </button>
      )}
    </div>
  );
}

export function DeleteWorkoutButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className={`${btnDanger} flex items-center gap-1`}
      disabled={pending}
      onClick={() => {
        if (confirm(`Supprimer définitivement la séance « ${title} » et ses exercices ?`)) start(() => deleteWorkout(id));
      }}
    >
      <Trash2 className="h-4 w-4" /> Supprimer la séance
    </button>
  );
}

// ---------- Exercices ----------
export type Exercise = {
  id: string;
  name: string;
  sets: number | null;
  reps: string;
  load_kg: number | null;
  note: string;
  done: boolean;
};

export type LastTime = { date: string; sets: number | null; reps: string; load_kg: number | null } | undefined;

function summary(sets: number | null, reps: string, load: number | null) {
  const parts: string[] = [];
  if (sets || reps) parts.push(`${sets ?? "?"} × ${reps || "?"}`);
  if (load !== null && load !== undefined) parts.push(`${String(load).replace(".", ",")} kg`);
  return parts.join(" à ") || "Aucun détail";
}

export function ExerciseItem({ ex, workoutId, last }: { ex: Exercise; workoutId: string; last: LastTime }) {
  const [done, setDone] = useOptimistic(ex.done);
  const [, startToggle] = useTransition();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);

  return (
    <div className={`rounded-2xl bg-white shadow-sm ring-1 ring-sand-200 ${done ? "ring-lagoon-400" : ""}`}>
      <div className="flex items-start gap-3 p-4">
        <input
          type="checkbox"
          checked={done}
          onChange={() =>
            startToggle(async () => {
              setDone(!done);
              await toggleExercise(ex.id, workoutId, !done);
            })
          }
          className="mt-1 h-6 w-6 shrink-0 cursor-pointer accent-lagoon-500"
          aria-label={`${ex.name} réalisé`}
        />
        <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <p className={`text-lg font-bold ${done ? "text-lagoon-700 line-through" : ""}`}>{ex.name}</p>
          <p className="font-semibold text-ocean-700">{summary(ex.sets, ex.reps, ex.load_kg)}</p>
          {last && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted">
              <History className="h-3.5 w-3.5" /> Dernière fois : {summary(last.sets, last.reps, last.load_kg)}
            </p>
          )}
          {ex.note && !open && <p className="mt-1 text-sm text-muted">📝 {ex.note}</p>}
        </button>
        <ChevronDown className={`mt-1 h-5 w-5 text-muted transition ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <form
          action={(fd) =>
            start(async () => {
              await updateExercise(ex.id, workoutId, {
                name: String(fd.get("name") ?? ""),
                sets: String(fd.get("sets") ?? ""),
                reps: String(fd.get("reps") ?? ""),
                load_kg: String(fd.get("load_kg") ?? ""),
                note: String(fd.get("note") ?? ""),
              });
              setOpen(false);
            })
          }
          className="space-y-3 border-t border-sand-100 p-4"
        >
          <input name="name" defaultValue={ex.name} className={input} required maxLength={120} aria-label="Exercice" />
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs font-semibold">
              Séries
              <input name="sets" inputMode="numeric" defaultValue={ex.sets ?? ""} className={`${input} mt-1`} />
            </label>
            <label className="text-xs font-semibold">
              Répétitions
              <input name="reps" defaultValue={ex.reps} placeholder="10 ou 8-12" className={`${input} mt-1`} maxLength={20} />
            </label>
            <label className="text-xs font-semibold">
              Charge (kg)
              <input name="load_kg" inputMode="decimal" defaultValue={ex.load_kg ?? ""} className={`${input} mt-1`} />
            </label>
          </div>
          <textarea name="note" defaultValue={ex.note} rows={2} placeholder="Note sur l'exercice (technique, sensation…)" className={input} />
          <div className="flex items-center gap-2">
            <button className={btnPrimary} disabled={pending}>
              Enregistrer
            </button>
            <button
              type="button"
              className={`${btnDanger} ml-auto flex items-center gap-1`}
              disabled={pending}
              onClick={() => {
                if (confirm(`Retirer « ${ex.name} » de la séance ?`)) start(() => deleteExercise(ex.id, workoutId));
              }}
            >
              <Trash2 className="h-4 w-4" /> Retirer
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AddExerciseForm({ workoutId, suggestions }: { workoutId: string; suggestions: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addExercise.bind(null, workoutId), null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className={`${card} space-y-3`}>
      <p className="font-bold text-ocean-900">Ajouter un exercice</p>
      <input name="name" list="exercise-names" placeholder="Ex. : Développé couché" className={input} required maxLength={120} aria-label="Exercice" />
      <datalist id="exercise-names">
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <div className="grid grid-cols-3 gap-2">
        <input name="sets" inputMode="numeric" placeholder="Séries" className={input} aria-label="Séries" />
        <input name="reps" placeholder="Répét." className={input} maxLength={20} aria-label="Répétitions" />
        <input name="load_kg" inputMode="decimal" placeholder="kg" className={input} aria-label="Charge en kg" />
      </div>
      {state?.error && <p className="text-sm text-terracotta-600">{state.error}</p>}
      <button className={btnPrimary} disabled={pending}>
        {pending ? "Ajout…" : "Ajouter"}
      </button>
    </form>
  );
}
