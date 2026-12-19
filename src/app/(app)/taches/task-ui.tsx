"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { CalendarDays, ChevronDown, Trash2, Users } from "lucide-react";
import { formatDay } from "@/lib/dates";
import { btnDanger, btnPrimary, btnSecondary, card, input } from "@/components/ui";
import { addTask, deleteTask, setTaskShared, toggleTask, updateTask, type FormState } from "./actions";

export type Task = {
  id: string;
  owner_id: string;
  visibility: "private" | "household";
  title: string;
  priority: 1 | 2 | 3;
  due_date: string | null;
  note: string;
  done: boolean;
  done_at: string | null;
  mine: boolean;
  ownerName: string;
};

const PRIORITIES = {
  1: { label: "Haute", cls: "bg-terracotta-500 text-white" },
  2: { label: "Normale", cls: "bg-ocean-100 text-ocean-700" },
  3: { label: "Basse", cls: "bg-sand-100 text-muted" },
} as const;

export function AddTaskForm({ canShare }: { canShare: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addTask, null);
  const [more, setMore] = useState(false);
  // React vide le formulaire automatiquement après l'envoi.
  return (
    <form action={action} className={card}>
      <div className="flex gap-2">
        <input name="title" placeholder="Nouvelle tâche…" className={input} maxLength={200} required aria-label="Nouvelle tâche" />
        <button className={btnPrimary} disabled={pending}>
          Ajouter
        </button>
      </div>
      <button type="button" onClick={() => setMore((m) => !m)} className="mt-2 flex items-center gap-1 text-sm font-semibold text-ocean-700">
        <ChevronDown className={`h-4 w-4 transition ${more ? "rotate-180" : ""}`} /> Priorité, échéance, note
      </button>
      <div className={more ? "mt-3 grid gap-3 sm:grid-cols-3" : "hidden"}>
        <label className="text-sm font-semibold">
          Priorité
          <select name="priority" defaultValue="2" className={`${input} mt-1`}>
            <option value="1">Haute</option>
            <option value="2">Normale</option>
            <option value="3">Basse</option>
          </select>
        </label>
        <label className="text-sm font-semibold">
          Échéance
          <input type="date" name="due_date" className={`${input} mt-1`} />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
          <input type="checkbox" name="shared" disabled={!canShare} className="h-4 w-4 accent-lagoon-500" />
          Partager avec le foyer
        </label>
        <label className="text-sm font-semibold sm:col-span-3">
          Note
          <textarea name="note" rows={2} className={`${input} mt-1`} />
        </label>
      </div>
      {state?.error && <p className="mt-2 text-sm text-terracotta-600">{state.error}</p>}
    </form>
  );
}

export function TaskItem({ task, today, canShare }: { task: Task; today: string; canShare: boolean }) {
  const [done, setDone] = useOptimistic(task.done);
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [pending, startSave] = useTransition();
  const late = !done && task.due_date !== null && task.due_date < today;
  const p = PRIORITIES[task.priority];

  function onToggle() {
    startTransition(async () => {
      setDone(!done);
      await toggleTask(task.id, !done);
    });
  }

  function onSave(formData: FormData) {
    startSave(async () => {
      await updateTask(task.id, {
        title: String(formData.get("title") ?? ""),
        note: String(formData.get("note") ?? ""),
        priority: Number(formData.get("priority")),
        due_date: String(formData.get("due_date") ?? ""),
      });
      setOpen(false);
    });
  }

  function onDelete() {
    if (!confirm(`Supprimer définitivement « ${task.title} » ?`)) return;
    startSave(() => deleteTask(task.id));
  }

  return (
    <div className={`rounded-2xl bg-white shadow-sm ring-1 ring-sand-200 ${done ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3 p-3">
        <input
          type="checkbox"
          checked={done}
          onChange={onToggle}
          className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-lagoon-500"
          aria-label={`Marquer « ${task.title} » comme ${done ? "à faire" : "faite"}`}
        />
        <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <p className={`font-semibold ${done ? "line-through" : ""}`}>{task.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 font-bold ${p.cls}`}>{p.label}</span>
            {task.due_date && (
              <span className={`flex items-center gap-1 ${late ? "font-bold text-terracotta-600" : "text-muted"}`}>
                <CalendarDays className="h-3.5 w-3.5" /> {late ? "En retard : " : ""}
                {formatDay(task.due_date)}
              </span>
            )}
            {task.visibility === "household" && (
              <span className="flex items-center gap-1 text-lagoon-700">
                <Users className="h-3.5 w-3.5" /> Foyer{!task.mine && task.ownerName ? ` · de ${task.ownerName}` : ""}
              </span>
            )}
          </div>
          {task.note && !open && <p className="mt-1 line-clamp-2 text-sm text-muted">{task.note}</p>}
        </button>
      </div>

      {open && (
        <form action={onSave} className="space-y-3 border-t border-sand-100 p-3">
          <input name="title" defaultValue={task.title} className={input} maxLength={200} required aria-label="Titre" />
          <div className="grid gap-3 sm:grid-cols-2">
            <select name="priority" defaultValue={String(task.priority)} className={input} aria-label="Priorité">
              <option value="1">Priorité haute</option>
              <option value="2">Priorité normale</option>
              <option value="3">Priorité basse</option>
            </select>
            <input type="date" name="due_date" defaultValue={task.due_date ?? ""} className={input} aria-label="Échéance" />
          </div>
          <textarea name="note" defaultValue={task.note} rows={3} placeholder="Note ou commentaire…" className={input} aria-label="Note" />
          <div className="flex flex-wrap items-center gap-2">
            <button className={btnPrimary} disabled={pending}>
              Enregistrer
            </button>
            {task.mine && canShare && (
              <button
                type="button"
                className={btnSecondary}
                disabled={pending}
                onClick={() => startSave(() => setTaskShared(task.id, task.visibility !== "household"))}
              >
                {task.visibility === "household" ? "Rendre privée" : "Partager avec le foyer"}
              </button>
            )}
            {task.mine && (
              <button type="button" className={`${btnDanger} ml-auto flex items-center gap-1`} onClick={onDelete} disabled={pending}>
                <Trash2 className="h-4 w-4" /> Supprimer
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
