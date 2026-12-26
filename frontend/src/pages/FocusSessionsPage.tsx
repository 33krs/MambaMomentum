import LoadError from "../components/ui/LoadError";
import { localDateValue } from "../utils/calendar";
import axios from "axios";
import { useEffect, useState, type FormEvent } from "react";

import { createFocusSession, deleteFocusSession, listFocusSessions } from "../api/focusSessions";
import FocusTimer from "../components/FocusTimer";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useCategories } from "../context/CategoriesContext";
import type { FocusSession } from "../types";

export default function FocusSessionsPage() {
  const { categories, addCategory, renameCategory, removeCategory } = useCategories();
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [category, setCategory] = useState(categories[0]);
  const [date, setDate] = useState(() => localDateValue());
  const [minutes, setMinutes] = useState(25);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");

  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory(categories[0]);
    }
  }, [categories, category]);

  function loadSessions() {
    setIsLoading(true);
    setLoadError(null);
    listFocusSessions()
      .then(setSessions)
      .catch(() => setLoadError("No se pudo cargar el historial de concentración."))
      .finally(() => setIsLoading(false));
  }

  useEffect(loadSessions, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (minutes < 1) {
      setError("Los minutos deben ser al menos 1");
      return;
    }
    try {
      const start = new Date(`${date}T12:00:00`);
      const end = new Date(start.getTime() + minutes * 60_000);
      await createFocusSession({
        category,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        notes: notes || undefined,
      });
      setNotes("");
      loadSessions();
    } catch (err) {
      const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
      const message = Array.isArray(detail) ? detail[0]?.msg : undefined;
      setError(message || "No se pudo registrar el bloque");
    }
  }

  async function handleDelete(id: number) {
    setDeleteFailed(false);
    try {
      await deleteFocusSession(id);
      loadSessions();
    } catch {
      setDeleteFailed(true);
    }
  }

  function handleAddCategory(event: FormEvent) {
    event.preventDefault();
    addCategory(newCategoryName);
    setNewCategoryName("");
  }

  function startEditCategory(name: string) {
    setEditingCategory(name);
    setEditingCategoryName(name);
  }

  function saveEditCategory() {
    if (editingCategory) {
      renameCategory(editingCategory, editingCategoryName);
    }
    setEditingCategory(null);
  }

  return (
    <div className="pb-6">
      <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">Concentración</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
        <FocusTimer onLogged={loadSessions} />
        <div className="min-w-0">
          <details className="border-b border-line">
            <summary className="cursor-pointer py-4 font-semibold">Registrar bloque manual</summary>
            <form onSubmit={handleSubmit} className="grid gap-4 pb-5 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-semibold">
                Categoría
                <select value={category} onChange={event => setCategory(event.target.value)}
                  className="mt-2 block min-h-11 w-full rounded-lg border border-muted bg-surface px-3 text-base font-normal">
                  {categories.map(name => <option key={name}>{name}</option>)}
                </select>
              </label>
              <Field label="Fecha" type="date" required value={date} onChange={event => setDate(event.target.value)} />
              <Field label="Minutos" type="number" required min={1} value={minutes}
                onChange={event => setMinutes(Number(event.target.value))} />
              <Field label="Notas" placeholder="Opcional" value={notes} onChange={event => setNotes(event.target.value)} />
              {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
              <Button type="submit" variant="secondary">Guardar bloque</Button>
            </form>
          </details>

          <details className="border-b border-line">
            <summary className="cursor-pointer py-4 font-semibold">Categorías</summary>
            <form onSubmit={handleAddCategory} className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <Field label="Nueva categoría" value={newCategoryName} onChange={event => setNewCategoryName(event.target.value)} />
              <Button type="submit" variant="secondary">Añadir</Button>
            </form>
            <ul className="mb-4 text-sm">
              {categories.map(name => (
                <li key={name} className="flex flex-wrap items-center gap-x-3 py-1">
                  {editingCategory === name ? (
                    <>
                      <input autoFocus aria-label="Nombre de categoría" value={editingCategoryName}
                        onChange={event => setEditingCategoryName(event.target.value)}
                        className="min-h-11 w-32 flex-auto rounded-lg border border-muted px-3 text-base" />
                      <button className="min-h-11 font-semibold text-accent" onClick={saveEditCategory}>Guardar</button>
                      <button className="min-h-11 text-muted" onClick={() => setEditingCategory(null)}>Cancelar</button>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
                      <button aria-label={`Renombrar ${name}`} className="min-h-11 font-semibold text-accent hover:underline"
                        onClick={() => startEditCategory(name)}>Renombrar</button>
                      <button aria-label={`Eliminar categoría ${name}`} disabled={categories.length <= 1}
                        className="min-h-11 text-danger hover:underline disabled:opacity-50" onClick={() => removeCategory(name)}>Eliminar</button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </details>

          <section aria-labelledby="history-title" className="mt-8">
            <h2 id="history-title" className="mb-2 text-xl font-bold tracking-tight">Historial</h2>
            {deleteFailed && <p role="alert" className="mb-3 text-sm text-danger">No se pudo eliminar el bloque. Vuelve a intentarlo.</p>}
            {isLoading ? (
              <p role="status" className="text-muted">Cargando historial…</p>
            ) : loadError ? (
              <LoadError message={loadError} onRetry={loadSessions} />
            ) : sessions.length === 0 ? (
              <p className="text-muted">Aún no has registrado bloques de concentración.</p>
            ) : (
              <ul className="divide-y divide-line">
                {sessions.map(session => <HistoryEntry key={session.id} session={session} onDelete={handleDelete} />)}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

const day = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function HistoryEntry({ session, onDelete }: { session: FocusSession; onDelete: (id: number) => void }) {
  const start = new Date(session.start_time);
  const end = new Date(session.end_time);
  const crossesMidnight = localDateValue(start) !== localDateValue(end);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 py-3 text-sm">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="font-semibold">{session.category}</p>
        <p className="mt-1 tabular-nums text-muted">
          <time className="inline-block" dateTime={session.start_time}>{day.format(start)} · {time.format(start)}</time>
          {" – "}
          <time className="inline-block" dateTime={session.end_time}>{crossesMidnight && `${day.format(end)} · `}{time.format(end)}</time>
        </p>
      </div>
      <strong className="tabular-nums">{session.duration_minutes} min</strong>
      <button
        aria-label={`Eliminar bloque de ${session.category}, ${day.format(start)} a las ${time.format(start)}`}
        onClick={() => onDelete(session.id)}
        className="grid size-11 place-items-center rounded-lg text-muted hover:bg-surface hover:text-danger"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7" />
        </svg>
      </button>
      {session.notes && <p className="col-span-full mt-1 text-muted [overflow-wrap:anywhere]">{session.notes}</p>}
    </li>
  );
}
