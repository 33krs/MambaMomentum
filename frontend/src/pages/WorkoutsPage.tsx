import LoadError from "../components/ui/LoadError";
import axios from "axios";
import { useEffect, useState, type FormEvent } from "react";

import {
  createExercise, createWorkoutSession, createWorkoutTemplate, deleteExercise,
  deleteWorkoutSession, deleteWorkoutTemplate, listExercises, listWorkoutSessions,
  listWorkoutTemplates, updateExercise, updateWorkoutSession, updateWorkoutTemplate,
} from "../api/workouts";
import WorkoutSetEditor, { WorkoutExercisePicker } from "../components/WorkoutSetEditor";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import Field from "../components/ui/Field";
import type { Exercise, WorkoutSession, WorkoutTemplate } from "../types";
import { dateFromValue, localDateValue } from "../utils/calendar";
import { draftFromSets, draftFromTemplate, nextWorkoutDraftId, serializeWorkout, validateWorkout, type WorkoutExerciseDraft } from "../utils/workoutSets";

interface TemplateRow {
  draft_id: number;
  exercise_id: number | null;
  exercise_name: string;
  sets_count: string;
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error) && typeof error.response?.data?.detail === "string") return error.response.data.detail;
  return fallback;
}

export default function WorkoutsPage() {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState(() => localDateValue());
  const [rows, setRows] = useState<WorkoutExerciseDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [editingRows, setEditingRows] = useState<WorkoutExerciseDraft[]>([]);
  const [sessionEditError, setSessionEditError] = useState<string | null>(null);
  const [savingSession, setSavingSession] = useState(false);
  const [templateName, setTemplateName] = useState("Rutina");
  const [templateItems, setTemplateItems] = useState<TemplateRow[]>([]);
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const [templateEditorOpen, setTemplateEditorOpen] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [newExerciseName, setNewExerciseName] = useState("");
  const [editingExerciseId, setEditingExerciseId] = useState<number | null>(null);
  const [editingExerciseName, setEditingExerciseName] = useState("");
  const [exerciseError, setExerciseError] = useState<string | null>(null);

  function loadData() {
    setIsLoading(true);
    setLoadError(null);
    return Promise.all([listWorkoutSessions(), listExercises(), listWorkoutTemplates()])
      .then(([workoutData, exerciseData, templateData]) => {
        setSessions(workoutData);
        setExercises([...exerciseData].sort((a, b) => a.name.localeCompare(b.name, "es")));
        setTemplates(templateData);
      })
      .catch((err: unknown) => setLoadError(apiErrorMessage(err, "No se pudieron cargar los entrenamientos.")))
      .finally(() => setIsLoading(false));
  }
  useEffect(() => { void loadData(); }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const validation = !name.trim() ? "Ingresa un nombre para el entrenamiento." : !date ? "Selecciona una fecha." : validateWorkout(rows, exercises);
    setError(validation);
    if (validation || saving) {
      if (validation) (event.currentTarget.querySelector<HTMLInputElement>("input:invalid") ?? event.currentTarget.querySelector<HTMLInputElement>("input[type=search]"))?.focus();
      return;
    }
    setSaving(true);
    try {
      await createWorkoutSession({ name: name.trim(), date, sets: serializeWorkout(rows) });
      setRows([]); setName(""); await loadData();
    } catch (err) { setError(apiErrorMessage(err, "No se pudo guardar el entrenamiento. Tus series siguen aquí para reintentar.")); }
    finally { setSaving(false); }
  }

  function hydrateTemplate(template: WorkoutTemplate) {
    setName(template.name);
    setRows(draftFromTemplate(template));
    setError(template.items.some((item) => !exercises.some((exercise) => exercise.id === item.exercise_id))
      ? "La plantilla contiene ejercicios eliminados. Reemplázalos o quítalos antes de guardar." : null);
  }

  async function saveSession(event: FormEvent, sessionId: number) {
    event.preventDefault();
    const validation = validateWorkout(editingRows, exercises);
    setSessionEditError(validation);
    if (validation || savingSession) {
      if (validation) (event.currentTarget.querySelector<HTMLInputElement>("input:invalid") ?? event.currentTarget.querySelector<HTMLInputElement>("input[type=search]"))?.focus();
      return;
    }
    setSavingSession(true);
    try {
      await updateWorkoutSession(sessionId, { sets: serializeWorkout(editingRows) });
      setEditingSessionId(null); await loadData();
    } catch (err) { setSessionEditError(apiErrorMessage(err, "No se pudieron guardar los cambios. Puedes reintentar.")); }
    finally { setSavingSession(false); }
  }

  function editTemplate(template: WorkoutTemplate) {
    setEditingTemplateId(template.id); setTemplateName(template.name); setTemplateEditorOpen(true);
    setTemplateItems([...template.items].sort((a, b) => a.order_index - b.order_index).map((item) => ({
      draft_id: nextWorkoutDraftId(), exercise_id: item.exercise_id, exercise_name: item.exercise_name, sets_count: String(item.sets_count),
    })));
    setTemplateError(null);
  }

  function resetTemplateDraft() {
    setEditingTemplateId(null); setTemplateName("Rutina"); setTemplateItems([]); setTemplateError(null);
  }

  async function saveTemplate(event: FormEvent) {
    event.preventDefault(); setTemplateError(null);
    if (!templateName.trim()) { setTemplateError("Ingresa un nombre para la plantilla."); return; }
    if (!templateItems.length || templateItems.some((row) => !exercises.some((exercise) => exercise.id === row.exercise_id))) {
      setTemplateError("Selecciona un ejercicio disponible para cada fila de la plantilla."); return;
    }
    if (templateItems.some((row) => !row.sets_count.trim() || !Number.isInteger(Number(row.sets_count)) || Number(row.sets_count) <= 0)) {
      setTemplateError("El número de series debe ser un entero mayor que cero."); return;
    }
    if (savingTemplate) return;
    const items = templateItems.map((item, order_index) => {
      if (item.exercise_id === null) throw new Error("Unresolved template exercise");
      return { exercise_id: item.exercise_id, sets_count: Number(item.sets_count), order_index };
    });
    setSavingTemplate(true);
    try {
      const payload = { name: templateName.trim(), items };
      if (editingTemplateId === null) await createWorkoutTemplate(payload);
      else await updateWorkoutTemplate(editingTemplateId, payload);
      resetTemplateDraft(); await loadData();
    } catch (err) { setTemplateError(apiErrorMessage(err, "No se pudo guardar la plantilla.")); }
    finally { setSavingTemplate(false); }
  }

  async function removeTemplate(id: number) {
    if (!window.confirm("¿Eliminar esta plantilla? Esta acción no se puede deshacer.")) return;
    try {
      await deleteWorkoutTemplate(id);
      if (editingTemplateId === id) resetTemplateDraft();
      await loadData();
    } catch (err) { setTemplateError(apiErrorMessage(err, "No se pudo eliminar la plantilla.")); }
  }

  async function handleAddExercise(event: FormEvent) {
    event.preventDefault(); setExerciseError(null);
    if (!newExerciseName.trim()) { setExerciseError("Ingresa un nombre para el ejercicio."); return; }
    try {
      const exercise = await createExercise(newExerciseName.trim());
      setExercises((previous) => [...previous, exercise].sort((a, b) => a.name.localeCompare(b.name, "es")));
      setNewExerciseName("");
    } catch (err) { setExerciseError(apiErrorMessage(err, "No se pudo añadir el ejercicio.")); }
  }

  async function saveExerciseName(event: FormEvent, id: number) {
    event.preventDefault(); setExerciseError(null);
    if (!editingExerciseName.trim()) { setExerciseError("Ingresa un nombre para el ejercicio."); return; }
    try {
      await updateExercise(id, { name: editingExerciseName.trim() });
      setEditingExerciseId(null); await loadData();
    } catch (err) { setExerciseError(apiErrorMessage(err, "No se pudo renombrar el ejercicio.")); }
  }

  return (
    <div className="pb-8">
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Entrenamientos</h1>
      {loadError && <div className="mb-6"><LoadError message={loadError} onRetry={loadData} /></div>}
      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card title="Nuevo entrenamiento">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <Field label="Nombre" required value={name} placeholder="Nombre del entrenamiento" onChange={(event) => setName(event.target.value)} />
                <Field label="Fecha" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
              </div>
              <p className="text-sm text-muted">Registra las repeticiones y el peso real de cada serie. Usa 0 kg para ejercicios sin carga.</p>
              <WorkoutSetEditor rows={rows} exercises={exercises} onChange={setRows} showErrors={error !== null} errorId="workout-error" />
              {error && <p id="workout-error" role="alert" className="text-sm font-medium text-danger">{error}</p>}
              <Button type="submit" isLoading={saving}>Guardar entrenamiento</Button>
            </form>
          </Card>
          <Card title="Historial">
            {isLoading ? <p role="status" className="text-sm text-muted">Cargando entrenamientos…</p> : loadError ? <p className="text-sm text-muted">Historial no disponible.</p> : sessions.length === 0 ? <p className="text-sm text-muted">Aún no registraste entrenamientos.</p> : (
              <div className="divide-y divide-line">
                {sessions.map((session) => (
                  <article key={session.id} className="min-w-0 py-5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0"><h3 className="break-words font-bold text-ink">{session.name}</h3><p className="mt-1 text-sm text-muted">{dateFromValue(session.date).toLocaleDateString("es-ES")}</p></div>
                      <div className="flex flex-wrap gap-1">
                        <Button variant="ghost" className="px-2" aria-label={`Editar entrenamiento ${session.name}`} onClick={() => { setEditingSessionId(session.id); setEditingRows(draftFromSets(session.sets)); setSessionEditError(null); }}>Editar</Button>
                        <Button variant="ghost" className="px-2 text-danger" aria-label={`Eliminar entrenamiento ${session.name}`} onClick={async () => {
                          if (!window.confirm("¿Eliminar este entrenamiento? Esta acción no se puede deshacer.")) return;
                          try { await deleteWorkoutSession(session.id); await loadData(); }
                          catch (err) { setError(apiErrorMessage(err, "No se pudo eliminar el entrenamiento.")); }
                        }}>Eliminar</Button>
                      </div>
                    </div>
                    {editingSessionId === session.id ? (
                      <form noValidate onSubmit={(event) => saveSession(event, session.id)} className="mt-5 space-y-5">
                        <WorkoutSetEditor rows={editingRows} exercises={exercises} onChange={setEditingRows} showErrors={sessionEditError !== null} errorId="workout-edit-error" />
                        {sessionEditError && <p id="workout-edit-error" role="alert" className="text-sm font-medium text-danger">{sessionEditError}</p>}
                        <div className="flex flex-wrap gap-2">
                          <Button type="submit" aria-label="Guardar entrenamiento editado" isLoading={savingSession}>Guardar</Button>
                          <Button variant="ghost" disabled={savingSession} onClick={() => setEditingSessionId(null)}>Cancelar</Button>
                        </div>
                      </form>
                    ) : (
                      <ul className="mt-4 space-y-3">
                        {session.sets.map((set) => (
                          <li key={set.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                            <span className="min-w-0 break-words text-muted">{set.exercise?.name ?? set.exercise_name} · Serie {set.set_number}</span>
                            <span className="font-semibold tabular-nums text-ink">{set.reps} reps · {set.weight_kg} kg{set.rpe !== null && <span className="ms-2 font-normal text-muted">RPE {set.rpe}</span>}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Card>
        </div>
        <aside className="min-w-0 space-y-6">
          <Card title="Tus plantillas">
            <p className="mb-4 text-sm text-muted">Reutiliza los ejercicios y las series. Completa el peso y las repeticiones al entrenar.</p>
            {isLoading || loadError ? null : !templates.length ? <p className="text-sm text-muted">Todavía no creaste plantillas.</p> : (
              <div className="divide-y divide-line">
                {templates.map((template) => (
                  <article key={template.id} className="py-4 first:pt-0">
                    <h3 className="break-words font-bold text-ink">{template.name}</h3>
                    <p className="mt-1 break-words text-sm leading-relaxed text-muted">{template.items.map((item) => `${item.exercise?.name ?? item.exercise_name} · ${item.sets_count} series`).join(" / ")}</p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      <Button variant="secondary" aria-label={`Usar ${template.name}`} onClick={() => hydrateTemplate(template)}>Usar plantilla</Button>
                      <Button variant="ghost" className="px-2" aria-label={`Editar plantilla ${template.name}`} onClick={() => editTemplate(template)}>Editar</Button>
                      <Button variant="ghost" className="px-2 text-danger" aria-label={`Eliminar plantilla ${template.name}`} onClick={() => removeTemplate(template.id)}>Eliminar</Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <details open={templateEditorOpen} onToggle={(event) => setTemplateEditorOpen(event.currentTarget.open)} className="mt-5 border-t border-line pt-4">
              <summary className="cursor-pointer py-2 text-sm font-semibold text-ink">{editingTemplateId === null ? "Crear plantilla" : "Editar plantilla"}</summary>
              <form noValidate onSubmit={saveTemplate} className="mt-4 space-y-5">
                <Field label="Nombre de la plantilla" value={templateName} onChange={(event) => setTemplateName(event.target.value)} />
                {templateItems.map((row, index) => (
                  <fieldset key={row.draft_id} className="min-w-0 space-y-4 border-t border-line pt-4">
                    <legend className="break-words pe-2 text-sm font-semibold text-ink">{row.exercise_name || `Ejercicio ${index + 1}`}</legend>
                    <WorkoutExercisePicker exercises={exercises} value={row.exercise_id} onChange={(exercise_id) => setTemplateItems((previous) => previous.map((item, i) => i === index ? { ...item, exercise_id } : item))} />
                    <Field label="Número de series" type="number" min={1} step={1} value={row.sets_count} onChange={(event) => setTemplateItems((previous) => previous.map((item, i) => i === index ? { ...item, sets_count: event.target.value } : item))} />
                    <Button variant="ghost" className="text-danger" onClick={() => setTemplateItems((previous) => previous.filter((_, i) => i !== index))}>Quitar fila</Button>
                  </fieldset>
                ))}
                <Button variant="secondary" disabled={!exercises.length} onClick={() => setTemplateItems((previous) => [...previous, { draft_id: nextWorkoutDraftId(), exercise_id: null, exercise_name: "", sets_count: "3" }])}>Añadir ejercicio a plantilla</Button>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" isLoading={savingTemplate}>{editingTemplateId === null ? "Guardar plantilla" : "Guardar cambios"}</Button>
                  {editingTemplateId !== null && <Button variant="ghost" onClick={resetTemplateDraft}>Cancelar</Button>}
                </div>
              </form>
            </details>
            {templateError && <p role="alert" className="mt-4 text-sm font-medium text-danger">{templateError}</p>}
          </Card>
          <Card>
            <details>
              <summary className="cursor-pointer py-1 text-lg font-bold tracking-tight text-ink">Catálogo de ejercicios</summary>
              <form noValidate onSubmit={handleAddExercise} className="mt-5 space-y-3">
                <Field label="Nuevo ejercicio" value={newExerciseName} onChange={(event) => setNewExerciseName(event.target.value)} />
                <Button type="submit" variant="secondary">Añadir al catálogo</Button>
              </form>
              {exerciseError && <p role="alert" className="mt-4 text-sm font-medium text-danger">{exerciseError}</p>}
              <div className="mt-5 max-h-96 space-y-3 overflow-y-auto">
                {exercises.map((exercise) => editingExerciseId === exercise.id ? (
                  <form key={exercise.id} onSubmit={(event) => saveExerciseName(event, exercise.id)} className="space-y-2">
                    <Field label="Nombre del ejercicio" value={editingExerciseName} onChange={(event) => setEditingExerciseName(event.target.value)} />
                    <div className="flex flex-wrap gap-1"><Button type="submit" variant="secondary">Guardar nombre</Button><Button variant="ghost" onClick={() => setEditingExerciseId(null)}>Cancelar</Button></div>
                  </form>
                ) : (
                  <div key={exercise.id} className="flex flex-wrap items-center justify-between gap-1 border-b border-line pb-2 text-sm">
                    <span className="min-w-0 break-words text-ink">{exercise.name}</span>
                    {exercise.is_system ? <span className="text-xs text-muted">Sistema</span> : <div className="flex gap-1">
                      <Button variant="ghost" className="px-2" aria-label={`Renombrar ${exercise.name}`} onClick={() => { setEditingExerciseId(exercise.id); setEditingExerciseName(exercise.name); }}>Editar</Button>
                      <Button variant="ghost" className="px-2 text-danger" aria-label={`Eliminar ejercicio ${exercise.name}`} onClick={async () => {
                        if (!window.confirm("¿Eliminar este ejercicio? Las series guardadas conservarán su nombre y sus valores.")) return;
                        try { await deleteExercise(exercise.id); await loadData(); }
                        catch (err) { setExerciseError(apiErrorMessage(err, "No se pudo eliminar el ejercicio.")); }
                      }}>Eliminar</Button>
                    </div>}
                  </div>
                ))}
              </div>
            </details>
          </Card>
        </aside>
      </div>
    </div>
  );
}
