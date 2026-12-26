import LoadError from "../components/ui/LoadError";
import { dateFromValue, localDateValue } from "../utils/calendar";
import axios from "axios";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { archiveHabit, createHabit, fetchHabitStats, listHabits, markHabit, unmarkHabit, updateHabit } from "../api/habits";
import Button from "../components/ui/Button";
import Dialog from "../components/ui/Dialog";
import Field from "../components/ui/Field";
import type { Habit, HabitStats } from "../types";

interface EditingHabit {
  id: number;
  name: string;
  color: string;
}

function formatDate(value: string): string {
  return dateFromValue(value).toLocaleDateString("es-CL", { weekday: "short", day: "numeric", month: "short" });
}

function datesInRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const cursor = dateFromValue(start);
  const last = dateFromValue(end);
  while (cursor <= last) {
    dates.push(localDateValue(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error) && typeof error.response?.data?.detail === "string") return error.response.data.detail;
  return fallback;
}

function isMarkedOn(habit: Habit, date: string): boolean {
  return habit.logs.some((log) => log.date === date);
}

export default function HabitsPage() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [stats, setStats] = useState<HabitStats | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [name, setName] = useState("");
  const [color, setColor] = useState("#2563eb");
  const [editingHabit, setEditingHabit] = useState<EditingHabit | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const editNameInputRef = useRef<HTMLInputElement>(null);
  const editTriggerRef = useRef<HTMLButtonElement | null>(null);

  const today = stats?.end ?? localDateValue();
  const activeHabits = habits.filter((habit) => habit.status === "active");
  const archivedHabits = habits.filter((habit) => habit.status === "archived");
  const weekStart = dateFromValue(selectedDate || today);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const weekDates = datesInRange(localDateValue(weekStart), localDateValue(weekEnd));
  const isCurrentWeek = weekDates.includes(today);

  function moveWeek(offset: number) {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + offset * 7);
    setSelectedDate(localDateValue(next));
  }

  function closeEditDialog() {
    setEditingHabit(null);
  }

  async function loadData() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [habitData, statsData] = await Promise.all([listHabits(true), fetchHabitStats()]);
      setHabits(habitData);
      setStats(statsData);
      setError(null);
    } catch (requestError) {
      setLoadError(apiErrorMessage(requestError, "No se pudieron cargar los hábitos"));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (stats && !selectedDate) setSelectedDate(stats.end);
  }, [selectedDate, stats]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Ingresa un nombre para el hábito");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await createHabit({ name: trimmedName, color });
      setName("");
      setAnnouncement(`Hábito ${trimmedName} creado`);
      await loadData();
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "No se pudo crear el hábito"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleLog(habit: Habit, date: string) {
    if (isSaving) return;
    if (date > today) {
      setError("No se permiten fechas futuras");
      return;
    }

    setIsSaving(true);
    setError(null);
    const marked = isMarkedOn(habit, date);
    setAnnouncement("Guardando registro…");
    try {
      if (marked) {
        await unmarkHabit(habit.id, date);
        setAnnouncement(`${habit.name} desmarcado para ${formatDate(date)}`);
      } else if (date === today) {
        await markHabit(habit.id);
        setAnnouncement(`${habit.name} marcado para hoy`);
      } else {
        await markHabit(habit.id, date);
        setAnnouncement(`${habit.name} marcado para ${formatDate(date)}`);
      }
      await loadData();
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "No se pudo actualizar el registro"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingHabit) return;
    const trimmedName = editingHabit.name.trim();
    if (!trimmedName) {
      setError("Ingresa un nombre para el hábito");
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await updateHabit(editingHabit.id, { name: trimmedName, color: editingHabit.color });
      setAnnouncement(`Hábito ${trimmedName} actualizado`);
      setEditingHabit(null);
      await loadData();
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "No se pudo actualizar el hábito"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchive(habit: Habit) {
    setIsSaving(true);
    setError(null);
    try {
      await archiveHabit(habit.id);
      setAnnouncement(`Hábito ${habit.name} archivado`);
      await loadData();
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "No se pudo archivar el hábito"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRestore(habit: Habit) {
    setIsSaving(true);
    setError(null);
    try {
      await updateHabit(habit.id, { status: "active" });
      setAnnouncement(`Hábito ${habit.name} reactivado`);
      await loadData();
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "No se pudo reactivar el hábito"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="pb-8 text-ink">
      <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">Hábitos</h1>
      <div role="status" aria-live="polite" className="sr-only">{announcement}</div>
      {error && !editingHabit && <p role="alert" className="mb-5 rounded-lg border border-danger bg-surface px-4 py-3 text-sm text-danger">{error}</p>}

      <section aria-labelledby="habit-week-title" aria-busy={isLoading}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="habit-week-title" className="text-xl font-semibold">Tu semana</h2>
            <p className="mt-1 text-sm text-muted">Un toque para marcar. Otro para desmarcar.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" aria-label="Semana anterior" onClick={() => moveWeek(-1)}>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4"><path d="m12 5-5 5 5 5" /></svg>
            </Button>
            <Button variant="secondary" onClick={() => setSelectedDate(today)} disabled={isCurrentWeek}>Esta semana</Button>
            <Button variant="secondary" aria-label="Semana siguiente" onClick={() => moveWeek(1)} disabled={weekDates[6] >= today}>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4"><path d="m8 5 5 5-5 5" /></svg>
            </Button>
          </div>
        </div>
        <div className="my-5 flex flex-wrap items-end justify-between gap-4">
          <p className="text-sm font-semibold tabular-nums">{formatDate(weekDates[0])} — {formatDate(weekDates[6])}</p>
          <div className="w-full sm:w-48">
            <Field id="habit-date" label="Fecha a registrar" type="date" value={selectedDate} max={today}
              onChange={(event) => setSelectedDate(event.target.value)} />
          </div>
        </div>
        <p className="mb-4 text-sm text-muted">Puedes editar registros anteriores, nunca fechas futuras. Hoy aparece subrayado.</p>

        {loadError ? <LoadError message={loadError} onRetry={loadData} /> : isLoading && habits.length === 0 ? <p role="status" className="border-y border-line py-8 text-muted">Cargando hábitos…</p> : activeHabits.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line p-6 text-sm text-muted">Todavía no tienes hábitos activos. Crea uno para empezar a registrar tu progreso.</p>
        ) : (
          <ul aria-label="Hábitos activos" className="divide-y divide-line border-y border-line">
            {activeHabits.map((habit) => (
              <li key={habit.id} className="grid min-w-0 gap-3 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-8">
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: habit.color || "#64748b" }} />
                    <h3 className="font-semibold [overflow-wrap:anywhere]">{habit.name}</h3>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-4">
                    <button type="button" disabled={isSaving} onClick={(event) => {
                      editTriggerRef.current = event.currentTarget;
                      setEditingHabit({ id: habit.id, name: habit.name, color: habit.color || "#64748b" });
                    }} className="min-h-11 rounded text-sm text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60">Editar</button>
                    <button type="button" onClick={() => void handleArchive(habit)} disabled={isSaving}
                      className="min-h-11 rounded text-sm text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60">Archivar</button>
                  </div>
                </div>
                <div className="grid min-w-0 grid-cols-7 gap-1 sm:gap-2">
                  {weekDates.map((date) => {
                    const marked = isMarkedOn(habit, date);
                    const day = dateFromValue(date);
                    const fullDate = day.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
                    return (
                      <div key={date} className="min-w-0 text-center">
                        <time dateTime={date} className={`mb-2 block text-xs leading-5 ${date === today ? "font-bold text-ink underline decoration-2 underline-offset-4" : "text-muted"}`}>
                          <span className="block capitalize">{day.toLocaleDateString("es-CL", { weekday: "short" }).replace(".", "")}</span>
                          <span className="block tabular-nums">{day.getDate()}</span>
                        </time>
                        <button type="button" aria-label={`${marked ? "Desmarcar" : "Marcar"} ${habit.name}: ${fullDate}`}
                          aria-pressed={marked} aria-current={date === today ? "date" : undefined}
                          aria-disabled={isSaving || undefined} disabled={date > today}
                          onClick={() => void handleToggleLog(habit, date)}
                          className={`flex min-h-11 w-full items-center justify-center rounded-lg border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:border-dashed disabled:bg-canvas disabled:opacity-40 aria-disabled:cursor-wait aria-disabled:opacity-60 ${marked ? "border-accent bg-accent text-on-accent hover:brightness-110" : "border-muted bg-surface text-muted hover:border-accent hover:bg-accent-soft hover:text-ink"}`}>
                          {marked ? <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5"><path d="m5 10 3 3 7-7" /></svg>
                            : <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <section aria-labelledby="habit-summary-title">
          <h2 id="habit-summary-title" className="text-lg font-semibold">Resumen de esta semana</h2>
          {loadError ? <p className="mt-3 text-sm text-muted">Resumen no disponible.</p> : isLoading && !stats ? <p className="mt-3 text-sm text-muted">Cargando resumen…</p> : !stats || stats.active_habits === 0 ? (
            <p className="mt-3 text-sm text-muted">Crea un hábito activo para ver tu progreso semanal.</p>
          ) : <>
            <p className="mt-2 text-sm text-muted">{formatDate(stats.start)} — {formatDate(stats.end)}</p>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-2xl font-bold tabular-nums">{Math.round(stats.percentage)}%</p>
              <p className="text-sm text-muted">{stats.completed} completados de {stats.active_habits * stats.elapsed_days} posibles</p>
            </div>
            <progress aria-label="Progreso semanal" max={100} value={stats.percentage} className="mt-3 h-2 w-full accent-accent" />
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div><dt className="text-muted">Hábitos activos</dt><dd className="mt-1 font-semibold tabular-nums">{stats.active_habits}</dd></div>
              <div><dt className="text-muted">Racha actual</dt><dd className="mt-1 font-semibold tabular-nums">{stats.current_streak_days} días</dd></div>
            </dl>
          </>}
        </section>
        <section aria-labelledby="habit-create-title">
          <h2 id="habit-create-title" className="mb-4 text-lg font-semibold">Nuevo hábito</h2>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_5rem]">
            <Field id="habit-name" label="Nombre del hábito" value={name} onChange={(event) => setName(event.target.value)}
              maxLength={120} required placeholder="Ej. Leer 20 minutos" />
            <Field id="habit-color" label="Color" type="color" value={color} onChange={(event) => setColor(event.target.value)} />
            <div className="sm:col-span-2"><Button type="submit" isLoading={isSaving}>Añadir hábito</Button></div>
          </form>
        </section>
      </div>
      {archivedHabits.length > 0 && <section aria-labelledby="archived-habits-title" className="mt-8 border-t border-line pt-6">
        <h2 id="archived-habits-title" className="mb-2 text-lg font-semibold">Hábitos archivados</h2>
        <ul aria-label="Hábitos archivados" className="divide-y divide-line">
          {archivedHabits.map((habit) => <li key={habit.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="min-w-0 text-muted [overflow-wrap:anywhere]">{habit.name}</span>
            <Button variant="secondary" onClick={() => void handleRestore(habit)} disabled={isSaving}>Reactivar</Button>
          </li>)}
        </ul>
      </section>}

      {editingHabit && <Dialog title="Editar hábito" description="Edita el nombre y color del hábito. Presiona Escape para cancelar." onClose={closeEditDialog} initialFocusRef={editNameInputRef} restoreFocusRef={editTriggerRef}>
        <form onSubmit={handleSaveEdit} className="space-y-5">
          {error && <p role="alert" className="rounded-lg border border-line bg-canvas p-3 text-sm text-ink">{error}</p>}
          <Field id="edit-habit-name" ref={editNameInputRef} label="Nombre del hábito" value={editingHabit.name} onChange={(event) => setEditingHabit({ ...editingHabit, name: event.target.value })} maxLength={120} required />
          <Field id="edit-habit-color" label="Color" type="color" value={editingHabit.color} onChange={(event) => setEditingHabit({ ...editingHabit, color: event.target.value })} />
          <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
            <Button variant="ghost" onClick={closeEditDialog}>Cancelar</Button>
            <Button type="submit" isLoading={isSaving}>Guardar cambios</Button>
          </div>
        </form>
      </Dialog>}
    </div>
  );
}
