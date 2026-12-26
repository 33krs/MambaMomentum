import type { Exercise, WorkoutSet, WorkoutSetInput, WorkoutTemplate } from "../types";

export interface SetDraft {
  set_number: number;
  reps: string;
  weight_kg: string;
  rpe: number | null;
}

export interface WorkoutExerciseDraft {
  draft_id: number;
  exercise_id: number | null;
  exercise_name: string;
  sets: SetDraft[];
}

let draftId = 0;

export function nextWorkoutDraftId(): number {
  return draftId++;
}

export function blankSet(set_number: number): SetDraft {
  return { set_number, reps: "", weight_kg: "", rpe: null };
}

export function draftFromSets(sets: WorkoutSet[]): WorkoutExerciseDraft[] {
  const rows: WorkoutExerciseDraft[] = [];
  for (const set of sets) {
    const previous = rows[rows.length - 1];
    const draft = { set_number: set.set_number, reps: String(set.reps), weight_kg: String(set.weight_kg), rpe: set.rpe };
    if (previous && previous.exercise_id === set.exercise_id && previous.exercise_name === set.exercise_name) {
      previous.sets.push(draft);
    } else {
      rows.push({ draft_id: nextWorkoutDraftId(), exercise_id: set.exercise_id, exercise_name: set.exercise_name, sets: [draft] });
    }
  }
  return rows;
}

export function draftFromTemplate(template: WorkoutTemplate): WorkoutExerciseDraft[] {
  return [...template.items].sort((a, b) => a.order_index - b.order_index).map((item) => ({
    draft_id: nextWorkoutDraftId(),
    exercise_id: item.exercise_id,
    exercise_name: item.exercise?.name ?? item.exercise_name,
    sets: Array.from({ length: item.sets_count }, (_, index) => blankSet(index + 1)),
  }));
}

export function validateWorkout(rows: WorkoutExerciseDraft[], exercises: Exercise[]): string | null {
  if (!rows.length || rows.some((row) => !row.sets.length)) return "Añade al menos una serie por ejercicio antes de guardar.";
  if (rows.some((row) => !exercises.some((exercise) => exercise.id === row.exercise_id))) {
    return "Selecciona un ejercicio disponible en cada fila. Reemplaza o quita los ejercicios eliminados.";
  }
  if (rows.some((row) => row.sets.some((set) => !set.reps.trim() || !Number.isInteger(Number(set.reps)) || Number(set.reps) <= 0))) {
    return "Completa las repeticiones de cada serie con un número entero mayor que cero.";
  }
  if (rows.some((row) => row.sets.some((set) => !set.weight_kg.trim() || !Number.isFinite(Number(set.weight_kg)) || Number(set.weight_kg) < 0))) {
    return "Completa el peso de cada serie en kg. Puede ser decimal o cero, pero no negativo.";
  }
  return null;
}

// Call only after validateWorkout: missing references must never silently drop sets.
export function serializeWorkout(rows: WorkoutExerciseDraft[]): WorkoutSetInput[] {
  return rows.flatMap((row) => {
    if (row.exercise_id === null) throw new Error("Unresolved exercise reference");
    const exercise_id = row.exercise_id;
    return row.sets.map((set) => ({
      exercise_id, set_number: set.set_number, reps: Number(set.reps), weight_kg: Number(set.weight_kg), rpe: set.rpe,
    }));
  });
}
