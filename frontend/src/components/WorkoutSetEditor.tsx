import { useEffect, useId, useState } from "react";

import type { Exercise } from "../types";
import { blankSet, nextWorkoutDraftId, type WorkoutExerciseDraft } from "../utils/workoutSets";
import Button from "./ui/Button";
import Field from "./ui/Field";

interface ExercisePickerProps {
  exercises: Exercise[];
  value: number | null;
  onChange: (id: number | null) => void;
}

export function WorkoutExercisePicker({ exercises, value, onChange }: ExercisePickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const id = useId();
  useEffect(() => {
    if (value !== null) setQuery(exercises.find((exercise) => exercise.id === value)?.name ?? "");
  }, [value, exercises]);
  const matches = exercises.filter((exercise) => exercise.name.toLocaleLowerCase("es").includes(query.toLocaleLowerCase("es")));
  return (
    <div className="min-w-0" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <Field label="Ejercicio" type="search" placeholder="Buscar ejercicio" value={query}
        aria-expanded={open} aria-controls={open ? id : undefined}
        onFocus={() => setOpen(true)} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        onChange={(event) => { setQuery(event.target.value); onChange(null); setOpen(true); }} />
      {open && <div id={id} className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-line bg-surface p-1">
        {matches.length ? matches.map((exercise) => (
          <button key={exercise.id} type="button" className="block min-h-11 w-full rounded-lg px-3 py-2 text-start text-sm font-semibold text-ink hover:bg-accent-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => { onChange(exercise.id); setQuery(exercise.name); setOpen(false); }}>{exercise.name}</button>
        )) : <p className="p-3 text-sm text-muted">No hay coincidencias. Crea un ejercicio en el catálogo.</p>}
      </div>}
    </div>
  );
}

interface WorkoutSetEditorProps {
  rows: WorkoutExerciseDraft[];
  exercises: Exercise[];
  onChange: (rows: WorkoutExerciseDraft[]) => void;
  showErrors?: boolean;
  errorId?: string;
}

export default function WorkoutSetEditor({ rows, exercises, onChange, showErrors = false, errorId }: WorkoutSetEditorProps) {
  function updateRow(index: number, patch: Partial<WorkoutExerciseDraft>) {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
  }
  return (
    <div className="space-y-6">
      {rows.map((row, index) => {
        const exercise = exercises.find((item) => item.id === row.exercise_id);
        const name = exercise?.name ?? row.exercise_name;
        return (
          <fieldset key={row.draft_id} className="min-w-0 space-y-4 border-t border-line pt-4">
            <legend className="max-w-full break-words pe-2 text-base font-bold text-ink">{name || `Ejercicio ${index + 1}`}</legend>
            <WorkoutExercisePicker exercises={exercises} value={row.exercise_id} onChange={(exercise_id) => updateRow(index, {
              exercise_id,
              exercise_name: exercises.find((item) => item.id === exercise_id)?.name ?? (exercise ? "" : row.exercise_name),
            })} />
            {!exercise && row.exercise_name && <p className="text-sm text-danger">{row.exercise_name} (ejercicio eliminado). Selecciona un reemplazo o quita esta fila.</p>}
            <div className="space-y-4">
              {row.sets.map((set, setIndex) => (
                <div key={setIndex} className="grid grid-cols-2 items-start gap-x-3 gap-y-2">
                  <p className="col-span-2 text-sm font-semibold text-muted">Serie {set.set_number}{set.rpe !== null ? ` · RPE ${set.rpe}` : ""}</p>
                  <Field label="Repeticiones" aria-label={`Repeticiones, serie ${set.set_number}`} type="number" inputMode="numeric" min={1} step={1} required
                    aria-describedby={showErrors ? errorId : undefined}
                    aria-invalid={showErrors && (!set.reps.trim() || !Number.isInteger(Number(set.reps)) || Number(set.reps) <= 0)}
                    value={set.reps} onChange={(event) => updateRow(index, { sets: row.sets.map((item, i) => i === setIndex ? { ...item, reps: event.target.value } : item) })} />
                  <Field label="Peso (kg)" aria-label={`Peso (kg), serie ${set.set_number}`} type="number" inputMode="decimal" min={0} step="any" required
                    aria-describedby={showErrors ? errorId : undefined}
                    aria-invalid={showErrors && (!set.weight_kg.trim() || !Number.isFinite(Number(set.weight_kg)) || Number(set.weight_kg) < 0)}
                    value={set.weight_kg} onChange={(event) => updateRow(index, { sets: row.sets.map((item, i) => i === setIndex ? { ...item, weight_kg: event.target.value } : item) })} />
                  <Button variant="ghost" className="col-span-2 justify-self-end px-2 text-danger" aria-label={`Quitar serie ${set.set_number}`} onClick={() => updateRow(index, { sets: row.sets.filter((_, i) => i !== setIndex) })}>Quitar serie</Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="secondary" onClick={() => updateRow(index, { sets: [...row.sets, blankSet(Math.max(0, ...row.sets.map((set) => set.set_number)) + 1)] })}>Añadir serie</Button>
              <Button variant="ghost" className="px-2 text-danger" aria-label={`Quitar ejercicio ${name || index + 1}`} onClick={() => onChange(rows.filter((_, i) => i !== index))}>Quitar ejercicio</Button>
            </div>
          </fieldset>
        );
      })}
      <Button variant="secondary" disabled={!exercises.length} onClick={() => onChange([...rows, { draft_id: nextWorkoutDraftId(), exercise_id: null, exercise_name: "", sets: [blankSet(1)] }])}>Añadir ejercicio</Button>
      {!exercises.length && <p className="text-sm text-muted">Añade un ejercicio al catálogo para empezar.</p>}
    </div>
  );
}
