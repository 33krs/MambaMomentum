import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import * as api from "../api/workouts";
import type { WorkoutSession, WorkoutSet, WorkoutTemplate } from "../types";
import WorkoutsPage from "./WorkoutsPage";

vi.mock("../api/workouts", () => ({
  listExercises: vi.fn(), listWorkoutSessions: vi.fn(), listWorkoutTemplates: vi.fn(),
  createExercise: vi.fn(), updateExercise: vi.fn(), deleteExercise: vi.fn(),
  createWorkoutSession: vi.fn(), updateWorkoutSession: vi.fn(), deleteWorkoutSession: vi.fn(),
  createWorkoutTemplate: vi.fn(), updateWorkoutTemplate: vi.fn(), deleteWorkoutTemplate: vi.fn(),
}));

const exercise = { id: 1, name: "Sentadilla", muscle_group: null, is_system: false };
const set = (patch: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: 1, workout_session_id: 1, exercise_id: 1, exercise_name: "Sentadilla",
  exercise, set_number: 1, reps: 8, weight_kg: 42.5, rpe: 7.5, ...patch,
});
const session = (sets: WorkoutSet[]): WorkoutSession => ({
  id: 1, user_id: 1, name: "Piernas", date: "2026-12-25", notes: null, created_at: "", sets,
});
const template: WorkoutTemplate = {
  id: 1, user_id: 1, name: "Fuerza", created_at: "",
  items: [{ id: 1, template_id: 1, exercise_id: 1, exercise_name: "Sentadilla", sets_count: 2, order_index: 0, exercise }],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.listExercises).mockResolvedValue([exercise]);
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([]);
  vi.mocked(api.listWorkoutTemplates).mockResolvedValue([]);
});

async function newWorkout() {
  render(<WorkoutsPage />);
  await waitFor(() => expect(api.listExercises).toHaveBeenCalled());
  const form = screen.getByRole("heading", { name: "Nuevo entrenamiento" }).closest("section")!;
  fireEvent.change(within(form).getByLabelText("Nombre"), { target: { value: "Torso" } });
  await waitFor(() => expect(within(form).getByRole("button", { name: /Añadir ejercicio/ })).toBeEnabled());
  fireEvent.click(within(form).getByRole("button", { name: /Añadir ejercicio/ }));
  fireEvent.focus(within(form).getByLabelText("Ejercicio"));
  fireEvent.click(within(form).getByRole("button", { name: "Sentadilla" }));
  return within(form);
}

it("selects a search result before mouse focus loss can dismiss the list", async () => {
  render(<WorkoutsPage />);
  const add = screen.getByRole("button", { name: "Añadir ejercicio" });
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);
  const search = screen.getByLabelText("Ejercicio");
  fireEvent.focus(search);
  fireEvent.change(search, { target: { value: "Sent" } });
  const result = screen.getByRole("button", { name: "Sentadilla" });

  // jsdom doesn't perform the browser's default focus change on mouse down.
  if (fireEvent.mouseDown(result)) fireEvent.blur(search, { relatedTarget: null });
  fireEvent.mouseUp(result);
  fireEvent.click(result);

  expect(search).toHaveValue("Sentadilla");
  expect(search).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByRole("group", { name: "Sentadilla" })).toBeVisible();
});

it("creates real per-set reps and fractional or zero kg without fake defaults", async () => {
  const form = await newWorkout();
  expect(form.getByLabelText("Repeticiones, serie 1")).toHaveValue(null);
  expect(form.getByLabelText("Peso (kg), serie 1")).toHaveValue(null);
  fireEvent.change(form.getByLabelText("Repeticiones, serie 1"), { target: { value: "8" } });
  fireEvent.change(form.getByLabelText("Peso (kg), serie 1"), { target: { value: "42.5" } });
  fireEvent.click(form.getByRole("button", { name: "Añadir serie" }));
  fireEvent.change(form.getByLabelText("Repeticiones, serie 2"), { target: { value: "12" } });
  fireEvent.change(form.getByLabelText("Peso (kg), serie 2"), { target: { value: "0" } });
  fireEvent.click(form.getByRole("button", { name: "Guardar entrenamiento" }));
  await waitFor(() => expect(api.createWorkoutSession).toHaveBeenCalledWith(expect.objectContaining({
    name: "Torso", sets: [
      { exercise_id: 1, set_number: 1, reps: 8, weight_kg: 42.5, rpe: null },
      { exercise_id: 1, set_number: 2, reps: 12, weight_kg: 0, rpe: null },
    ],
  })));
});

it.each([["", ""], ["0", "5"], ["1.5", "5"], ["8", "-1"]])(
  "rejects incomplete or invalid set values (%s reps, %s kg)", async (reps, weight) => {
    const form = await newWorkout();
    fireEvent.change(form.getByLabelText("Repeticiones, serie 1"), { target: { value: reps } });
    fireEvent.change(form.getByLabelText("Peso (kg), serie 1"), { target: { value: weight } });
    fireEvent.submit(form.getByRole("button", { name: "Guardar entrenamiento" }).closest("form")!);
    expect(api.createWorkoutSession).not.toHaveBeenCalled();
    expect(form.getByRole("alert")).toHaveTextContent(/repeticiones|peso/i);
  },
);

it("hydrates count-only templates as blank editable series and keeps the template payload count-only", async () => {
  const before = JSON.stringify(template);
  vi.mocked(api.listWorkoutTemplates).mockResolvedValue([template]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Usar Fuerza" }));
  expect(screen.getByLabelText("Repeticiones, serie 1")).toHaveValue(null);
  expect(screen.getByLabelText("Repeticiones, serie 2")).toHaveValue(null);
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento" }));
  expect(api.createWorkoutSession).not.toHaveBeenCalled();
  for (const [number, reps, weight] of [[1, 11, 15.25], [2, 9, 0]]) {
    fireEvent.change(screen.getByLabelText(`Repeticiones, serie ${number}`), { target: { value: String(reps) } });
    fireEvent.change(screen.getByLabelText(`Peso (kg), serie ${number}`), { target: { value: String(weight) } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento" }));
  await waitFor(() => expect(api.createWorkoutSession).toHaveBeenCalledWith(expect.objectContaining({
    name: "Fuerza", sets: [
      { exercise_id: 1, set_number: 1, reps: 11, weight_kg: 15.25, rpe: null },
      { exercise_id: 1, set_number: 2, reps: 9, weight_kg: 0, rpe: null },
    ],
  })));
  expect(JSON.stringify(template)).toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Editar plantilla Fuerza" }));
  fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(api.updateWorkoutTemplate).toHaveBeenCalledWith(1, {
    name: "Fuerza", items: [{ exercise_id: 1, sets_count: 2, order_index: 0 }],
  }));
  expect(JSON.stringify(template)).toBe(before);
});

it("shows history and preserves every existing value, RPE, order and numbering on edit", async () => {
  const originalSets = [set({ set_number: 3 }), set({ id: 2, set_number: 5, reps: 6, weight_kg: 50, rpe: 9 })];
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session(originalSets)]);
  render(<WorkoutsPage />);
  expect(await screen.findByText("8 reps · 42.5 kg")).toBeVisible();
  expect(screen.getByText("6 reps · 50 kg")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Editar entrenamiento Piernas" }));
  expect(screen.getByLabelText("Repeticiones, serie 3")).toHaveValue(8);
  expect(screen.getByLabelText("Peso (kg), serie 5")).toHaveValue(50);
  fireEvent.change(screen.getByLabelText("Repeticiones, serie 3"), { target: { value: "9" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  await waitFor(() => expect(api.updateWorkoutSession).toHaveBeenCalledWith(1, { sets: [
    { exercise_id: 1, set_number: 3, reps: 9, weight_kg: 42.5, rpe: 7.5 },
    { exercise_id: 1, set_number: 5, reps: 6, weight_kg: 50, rpe: 9 },
  ] }));
});

it.each([null, 99])("retains missing exercise reference %s and blocks saving until explicitly resolved", async (exerciseId) => {
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session([set(), set({ id: 2, exercise_id: exerciseId, exercise: null, exercise_name: "Remo eliminado" })])]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  expect(screen.getByText(/Remo eliminado.*eliminado/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  expect(api.updateWorkoutSession).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(/ejercicio/i);
  const deletedRow = within(screen.getByRole("group", { name: "Remo eliminado" }));
  fireEvent.focus(deletedRow.getByLabelText("Ejercicio"));
  fireEvent.click(deletedRow.getByRole("button", { name: "Sentadilla" }));
  expect(screen.queryByText(/\(ejercicio eliminado\)/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  await waitFor(() => expect(api.updateWorkoutSession).toHaveBeenCalledWith(1, { sets: [
    { exercise_id: 1, set_number: 1, reps: 8, weight_kg: 42.5, rpe: 7.5 },
    { exercise_id: 1, set_number: 1, reps: 8, weight_kg: 42.5, rpe: 7.5 },
  ] }));
});

it("does not replace a stored workout with an empty set collection", async () => {
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session([set()])]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  fireEvent.click(screen.getByRole("button", { name: "Quitar ejercicio Sentadilla" }));
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  expect(api.updateWorkoutSession).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(/serie/i);
});

it.each(["", "0", "-2", "2.5"])("retains interleaved exercises and rejects invalid edited reps %s without resetting other values", async (value) => {
  const other = { ...exercise, id: 2, name: "Remo" };
  vi.mocked(api.listExercises).mockResolvedValue([exercise, other]);
  const storedSets = [
    set(), set({ id: 2, exercise_id: 2, exercise: other, exercise_name: "Remo", reps: 10, weight_kg: 30 }),
    set({ id: 3, set_number: 7, reps: 4, weight_kg: 60, rpe: 10 }),
  ];
  const before = JSON.stringify(storedSets);
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session(storedSets)]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  fireEvent.change(screen.getByLabelText("Repeticiones, serie 7"), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  expect(api.updateWorkoutSession).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Repeticiones, serie 7")).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText("Peso (kg), serie 7")).toHaveValue(60);
  expect(JSON.stringify(storedSets)).toBe(before);
  fireEvent.change(screen.getByLabelText("Repeticiones, serie 7"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  await waitFor(() => expect(api.updateWorkoutSession).toHaveBeenCalledWith(1, { sets: [
    { exercise_id: 1, set_number: 1, reps: 8, weight_kg: 42.5, rpe: 7.5 },
    { exercise_id: 2, set_number: 1, reps: 10, weight_kg: 30, rpe: 7.5 },
    { exercise_id: 1, set_number: 7, reps: 5, weight_kg: 60, rpe: 10 },
  ] }));
});

it("keeps deleted template rows visible and requires an explicit replacement", async () => {
  vi.mocked(api.listWorkoutTemplates).mockResolvedValue([{ ...template, items: [
    template.items[0], { ...template.items[0], id: 2, exercise_id: null, exercise: null, exercise_name: "Press eliminado", order_index: 1 },
  ] }]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar plantilla Fuerza" }));
  expect(screen.getByRole("group", { name: "Press eliminado" })).toBeVisible();
  expect(screen.getAllByLabelText("Número de series")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(api.updateWorkoutTemplate).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(/ejercicio disponible/i);
});

it("keeps exercise search and catalog creation and renaming working", async () => {
  vi.mocked(api.createExercise).mockResolvedValue({ ...exercise, id: 2, name: "Remo" });
  const form = await newWorkout();
  fireEvent.focus(form.getByLabelText("Ejercicio"));
  fireEvent.change(form.getByLabelText("Ejercicio"), { target: { value: "sent" } });
  expect(form.getByLabelText("Ejercicio")).toHaveValue("sent");
  fireEvent.click(form.getByRole("button", { name: "Sentadilla" }));
  fireEvent.click(screen.getByText("Catálogo de ejercicios"));
  fireEvent.change(screen.getByLabelText("Nuevo ejercicio"), { target: { value: "Remo" } });
  fireEvent.click(screen.getByRole("button", { name: "Añadir al catálogo" }));
  await waitFor(() => expect(api.createExercise).toHaveBeenCalledWith("Remo"));
  expect(await screen.findByRole("button", { name: "Renombrar Remo" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Renombrar Sentadilla" }));
  fireEvent.change(screen.getByLabelText("Nombre del ejercicio"), { target: { value: "Sentadilla frontal" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar nombre" }));
  await waitFor(() => expect(api.updateExercise).toHaveBeenCalledWith(1, { name: "Sentadilla frontal" }));
});

it("retains a rejected update draft for retry without mutating stored sets", async () => {
  const storedSets = [set({ set_number: 2, weight_kg: 12.75, rpe: 9 }), set({ id: 2, set_number: 5, reps: 14, weight_kg: 0, rpe: null })];
  const stored = session(storedSets);
  const before = JSON.stringify(storedSets);
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([stored]);
  vi.mocked(api.updateWorkoutSession).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(stored);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  fireEvent.change(screen.getByLabelText("Repeticiones, serie 2"), { target: { value: "7" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Repeticiones, serie 2")).toHaveValue(7);
  expect(JSON.stringify(storedSets)).toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  await waitFor(() => expect(api.updateWorkoutSession).toHaveBeenCalledTimes(2));
  expect(api.updateWorkoutSession).toHaveBeenLastCalledWith(1, { sets: [
    { exercise_id: 1, set_number: 2, reps: 7, weight_kg: 12.75, rpe: 9 },
    { exercise_id: 1, set_number: 5, reps: 14, weight_kg: 0, rpe: null },
  ] });
});

it("rejects invalid edited weights and an exercise with all series removed", async () => {
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session([set(), set({ id: 2, set_number: 2 })])]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  for (const value of ["", "-0.5"]) {
    fireEvent.change(screen.getByLabelText("Peso (kg), serie 1"), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
    expect(api.updateWorkoutSession).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Completa el peso");
  }
  fireEvent.click(screen.getByRole("button", { name: "Quitar serie 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Quitar serie 2" }));
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  expect(api.updateWorkoutSession).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Añade al menos una serie");
});

it("does not call a live exercise deleted while its replacement is unselected", async () => {
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session([set(), set({ id: 2, set_number: 2, reps: 14 })])]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  fireEvent.change(screen.getByLabelText("Ejercicio"), { target: { value: "Unknown" } });
  expect(screen.queryByText(/\(ejercicio eliminado\)/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Guardar entrenamiento editado" }));
  expect(api.updateWorkoutSession).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Selecciona un ejercicio disponible");
  expect(screen.getByLabelText("Peso (kg), serie 1")).toHaveValue(42.5);
  expect(screen.getByLabelText("Repeticiones, serie 2")).toHaveValue(14);
});

it("keeps a replacement search attached to its row when a preceding row is removed", async () => {
  const other = { ...exercise, id: 2, name: "Remo" };
  const replacement = { ...exercise, id: 3, name: "Press" };
  vi.mocked(api.listExercises).mockResolvedValue([exercise, other, replacement]);
  vi.mocked(api.listWorkoutSessions).mockResolvedValue([session([
    set(), set({ id: 2, exercise_id: 2, exercise: other, exercise_name: "Remo", set_number: 4, reps: 10 }),
  ])]);
  render(<WorkoutsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Editar entrenamiento Piernas" }));
  const second = within(screen.getByRole("group", { name: "Remo" }));
  fireEvent.change(second.getByLabelText("Ejercicio"), { target: { value: "Press" } });
  fireEvent.click(second.getByRole("button", { name: "Press" }));
  expect(second.getByLabelText("Ejercicio")).toHaveValue("Press");
  fireEvent.change(second.getByLabelText("Ejercicio"), { target: { value: "Press inclinado" } });
  fireEvent.click(screen.getByRole("button", { name: "Quitar ejercicio Sentadilla" }));
  expect(screen.getByLabelText("Ejercicio")).toHaveValue("Press inclinado");
  expect(screen.getByLabelText("Repeticiones, serie 4")).toHaveValue(10);
  expect(screen.queryByText(/\(ejercicio eliminado\)/)).not.toBeInTheDocument();
});

it("retries failed workout data before showing empty sessions or templates", async () => {
  vi.mocked(api.listExercises).mockRejectedValueOnce(new Error("offline"));
  render(<WorkoutsPage />);
  expect(screen.queryByText(/Todavía no creaste plantillas/)).toBeNull();
  expect(await screen.findByRole("alert")).toHaveTextContent("cargar los entrenamientos");
  expect(screen.queryByText(/Aún no registraste/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText(/Aún no registraste/)).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});
