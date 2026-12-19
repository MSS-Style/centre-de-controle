"use client";

import { useActionState, useOptimistic, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CalendarDays, Pencil, Trash2 } from "lucide-react";
import { formatDay } from "@/lib/dates";
import { btnDanger, btnPrimary, btnSecondary, card, input } from "@/components/ui";
import {
  addAction,
  addNote,
  addStep,
  deleteAction,
  deleteNote,
  deleteProject,
  deleteStep,
  reorderProjects,
  setProjectStatus,
  toggleAction,
  toggleStep,
  updateNote,
  type FormState,
} from "./actions";
import { ProjectForm } from "./project-form";

// ---------- Réordonner (boutons haut/bas, pratique sur téléphone) ----------
export function ReorderList({ items }: { items: { id: string; title: string }[] }) {
  const [list, setList] = useState(items);
  const [pending, start] = useTransition();

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    start(() => reorderProjects(next.map((p) => p.id)));
  }

  return (
    <ul className="mt-3 max-w-md space-y-1">
      {list.map((p, i) => (
        <li key={p.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-sand-200">
          <span className="flex-1 truncate font-semibold">{p.title}</span>
          <button type="button" onClick={() => move(i, -1)} disabled={pending || i === 0} className="rounded-lg p-1 hover:bg-sand-50 disabled:opacity-30" aria-label={`Monter ${p.title}`}>
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => move(i, 1)}
            disabled={pending || i === list.length - 1}
            className="rounded-lg p-1 hover:bg-sand-50 disabled:opacity-30"
            aria-label={`Descendre ${p.title}`}
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

// ---------- Réglages du projet ----------
type ProjectInfo = {
  id: string;
  title: string;
  description: string;
  color: string;
  icon: string;
  status: "active" | "done" | "archived";
  visibility: "private" | "household";
  mine: boolean;
};

export function ProjectSettings({ p, canShare }: { p: ProjectInfo; canShare: boolean }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${btnSecondary} flex items-center gap-1`} onClick={() => setEditing((e) => !e)}>
          <Pencil className="h-4 w-4" /> Modifier l&apos;onglet
        </button>
        {p.status === "active" ? (
          <>
            <button type="button" className={btnSecondary} disabled={pending} onClick={() => start(() => setProjectStatus(p.id, "done"))}>
              Marquer terminé
            </button>
            <button type="button" className={btnSecondary} disabled={pending} onClick={() => start(() => setProjectStatus(p.id, "archived"))}>
              Archiver
            </button>
          </>
        ) : (
          <button type="button" className={btnSecondary} disabled={pending} onClick={() => start(() => setProjectStatus(p.id, "active"))}>
            Remettre en cours
          </button>
        )}
      </div>
      {editing && (
        <div className={`${card} mt-3`}>
          <ProjectForm initial={p} canShare={canShare} onDone={() => setEditing(false)} />
          {p.mine && (
            <div className="mt-6 border-t border-sand-100 pt-4">
              <button
                type="button"
                className={`${btnDanger} flex items-center gap-1`}
                disabled={pending}
                onClick={() => {
                  if (confirm(`Supprimer définitivement le projet « ${p.title} », ses étapes, actions et notes ?`)) start(() => deleteProject(p.id));
                }}
              >
                <Trash2 className="h-4 w-4" /> Supprimer le projet
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Ligne cochable (étape ou action) ----------
function CheckRow({
  label,
  done,
  extra,
  onToggle,
  onDelete,
}: {
  label: string;
  done: boolean;
  extra?: React.ReactNode;
  onToggle: (done: boolean) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [optimistic, setOptimistic] = useOptimistic(done);
  const [, start] = useTransition();
  return (
    <li className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sand-50">
      <input
        type="checkbox"
        checked={optimistic}
        onChange={() =>
          start(async () => {
            setOptimistic(!optimistic);
            await onToggle(!optimistic);
          })
        }
        className="h-5 w-5 shrink-0 cursor-pointer accent-lagoon-500"
        aria-label={label}
      />
      <span className={`flex-1 ${optimistic ? "text-muted line-through" : ""}`}>
        {label}
        {extra}
      </span>
      <button
        type="button"
        onClick={() => {
          if (confirm(`Supprimer « ${label} » ?`)) start(onDelete);
        }}
        className="rounded-lg p-1 text-muted opacity-60 hover:text-terracotta-600 group-hover:opacity-100"
        aria-label={`Supprimer ${label}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}

// ---------- Étapes ----------
export function Steps({ projectId, steps }: { projectId: string; steps: { id: string; title: string; done: boolean }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addStep.bind(null, projectId), null);
  return (
    <section className={card}>
      <h2 className="mb-2 text-lg font-extrabold text-ocean-900">Étapes</h2>
      {steps.length === 0 && <p className="mb-2 text-sm text-muted">Découpe ton projet en étapes : l&apos;avancement se calcule tout seul.</p>}
      <ul>
        {steps.map((s) => (
          <CheckRow key={s.id} label={s.title} done={s.done} onToggle={(d) => toggleStep(s.id, d)} onDelete={() => deleteStep(s.id)} />
        ))}
      </ul>
      <form action={action} className="mt-2 flex gap-2">
        <input name="title" placeholder="Nouvelle étape…" className={input} maxLength={200} required aria-label="Nouvelle étape" />
        <button className={btnPrimary} disabled={pending}>
          Ajouter
        </button>
      </form>
      {state?.error && <p className="mt-1 text-sm text-terracotta-600">{state.error}</p>}
    </section>
  );
}

// ---------- Prochaines actions ----------
export function Actions({
  projectId,
  actions,
  today,
}: {
  projectId: string;
  actions: { id: string; title: string; due_date: string | null; done: boolean }[];
  today: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addAction.bind(null, projectId), null);
  return (
    <section className={card}>
      <h2 className="mb-1 text-lg font-extrabold text-ocean-900">Prochaines actions</h2>
      <p className="mb-2 text-sm text-muted">Les actions datées apparaîtront dans le planning.</p>
      <ul>
        {actions.map((a) => {
          const late = !a.done && a.due_date !== null && a.due_date < today;
          return (
            <CheckRow
              key={a.id}
              label={a.title}
              done={a.done}
              onToggle={(d) => toggleAction(a.id, d)}
              onDelete={() => deleteAction(a.id)}
              extra={
                a.due_date && (
                  <span className={`ml-2 inline-flex items-center gap-1 text-xs ${late ? "font-bold text-terracotta-600" : "text-muted"}`}>
                    <CalendarDays className="h-3.5 w-3.5" /> {formatDay(a.due_date)}
                  </span>
                )
              }
            />
          );
        })}
      </ul>
      <form action={action} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input name="title" placeholder="Nouvelle action…" className={input} maxLength={200} required aria-label="Nouvelle action" />
        <input type="date" name="due_date" className={input} aria-label="Date" />
        <button className={btnPrimary} disabled={pending}>
          Ajouter
        </button>
      </form>
      {state?.error && <p className="mt-1 text-sm text-terracotta-600">{state.error}</p>}
    </section>
  );
}

// ---------- Journal de notes ----------
type Note = { id: string; body: string; created_at: string; updated_at: string | null; authorName: string; mine: boolean };

const fmtDateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

export function Journal({ projectId, notes }: { projectId: string; notes: Note[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addNote.bind(null, projectId), null);
  return (
    <section className={card}>
      <h2 className="mb-3 text-lg font-extrabold text-ocean-900">Journal</h2>
      <form action={action} className="space-y-2">
        <textarea name="body" rows={3} placeholder="Une idée, une décision, un point d'étape…" className={input} maxLength={5000} required aria-label="Nouvelle note" />
        <button className={btnPrimary} disabled={pending}>
          Ajouter au journal
        </button>
        {state?.error && <p className="text-sm text-terracotta-600">{state.error}</p>}
      </form>
      <ol className="mt-5 space-y-4 border-l-2 border-sand-200 pl-4">
        {notes.length === 0 && <li className="text-sm text-muted">Le journal est vide pour l&apos;instant.</li>}
        {notes.map((n) => (
          <NoteItem key={n.id} note={n} />
        ))}
      </ol>
    </section>
  );
}

function NoteItem({ note }: { note: Note }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(note.body);
  const [pending, start] = useTransition();
  return (
    <li className="relative">
      <span className="bg-sunset absolute -left-[23px] top-1.5 h-3 w-3 rounded-full" aria-hidden />
      <p className="text-xs text-muted">
        <span className="font-bold text-ink">{note.authorName}</span> · {fmtDateTime.format(new Date(note.created_at))}
        {note.updated_at && " · modifiée"}
      </p>
      {editing ? (
        <div className="mt-1 space-y-2">
          <textarea value={value} onChange={(e) => setValue(e.target.value)} rows={3} className={input} aria-label="Modifier la note" />
          <div className="flex gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await updateNote(note.id, value);
                  setEditing(false);
                })
              }
            >
              Enregistrer
            </button>
            <button type="button" className={btnSecondary} onClick={() => setEditing(false)}>
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1 whitespace-pre-wrap">{note.body}</p>
      )}
      {note.mine && !editing && (
        <div className="mt-1 flex gap-3 text-xs">
          <button type="button" className="font-semibold text-ocean-700 hover:underline" onClick={() => setEditing(true)}>
            Modifier
          </button>
          <button
            type="button"
            className="font-semibold text-terracotta-600 hover:underline"
            disabled={pending}
            onClick={() => {
              if (confirm("Supprimer cette note ?")) start(() => deleteNote(note.id));
            }}
          >
            Supprimer
          </button>
        </div>
      )}
    </li>
  );
}
