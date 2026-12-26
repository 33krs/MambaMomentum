import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { createFocusSession, deleteFocusSession, listFocusSessions } from "../api/focusSessions";
import { CategoriesProvider } from "../context/CategoriesContext";
import FocusSessionsPage from "./FocusSessionsPage";

vi.mock("../api/focusSessions", () => ({
  createFocusSession: vi.fn(async () => ({})),
  deleteFocusSession: vi.fn(async () => undefined),
  listFocusSessions: vi.fn(async () => [{
    id: 7, category: "Estudio", notes: "Examen", duration_minutes: 30,
    start_time: "2026-12-24T23:45:00", end_time: "2026-12-25T00:15:00",
  }]),
}));
vi.mock("../utils/chime", () => ({ unlockAudio: vi.fn(), playChime: vi.fn() }));

async function openPage() {
  render(<CategoriesProvider><FocusSessionsPage /></CategoriesProvider>);
  await screen.findByText("Examen");
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  localStorage.clear();
});

it("keeps the clock and start control visible with duration settings folded", async () => {
  await openPage();
  expect(screen.getByRole("timer")).toHaveTextContent("25:00");
  expect(screen.getByRole("button", { name: "Iniciar" })).toBeVisible();
  expect(screen.getByLabelText("Trabajo (min)")).not.toBeVisible();
  fireEvent.click(screen.getByText("Duración"));
  fireEvent.click(screen.getByRole("button", { name: "15/3" }));
  expect(screen.getByRole("timer")).toHaveTextContent("15:00");
  expect(screen.getByLabelText("Descanso (min)")).toHaveValue(3);
  fireEvent.change(screen.getByLabelText("Trabajo (min)"), { target: { value: "1" } });
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
  await act(async () => { vi.advanceTimersByTime(60000); });
  expect(screen.getByText("Descansando")).toBeVisible();
  expect(screen.getByRole("timer")).toHaveTextContent("03:00");
  expect(createFocusSession).toHaveBeenCalledWith(expect.objectContaining({ notes: "Pomodoro" }));
  fireEvent.click(screen.getByRole("button", { name: "Detener" }));
  expect(createFocusSession).toHaveBeenCalledTimes(1);
});

it("records the selected category when stopping the free stopwatch", async () => {
  await openPage();
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "Cronómetro libre" }));
  fireEvent.change(screen.getByLabelText("Categoría del temporizador"), { target: { value: "Estudio" } });
  fireEvent.click(screen.getByRole("button", { name: "Iniciar" }));
  act(() => { vi.advanceTimersByTime(65000); });
  expect(screen.getByRole("timer")).toHaveTextContent("01:05");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Detener" })); });
  expect(createFocusSession).toHaveBeenCalledWith(expect.objectContaining({ category: "Estudio", notes: "Cronómetro libre" }));
  expect(screen.getByRole("timer")).toHaveTextContent("00:00");
});

it("keeps category management collapsed and makes additions available to both forms", async () => {
  await openPage();
  const input = screen.getByLabelText("Nueva categoría");
  expect(input).not.toBeVisible();
  fireEvent.click(screen.getByText("Categorías"));
  fireEvent.change(input, { target: { value: "Diseño" } });
  fireEvent.click(screen.getByRole("button", { name: "Añadir" }));
  expect(screen.getAllByRole("option", { name: "Diseño", hidden: true })).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Renombrar Diseño" }));
  fireEvent.change(screen.getByLabelText("Nombre de categoría"), { target: { value: "Arte" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
  fireEvent.click(screen.getByRole("button", { name: "Eliminar categoría Arte" }));
  expect(screen.queryByText("Arte")).not.toBeInTheDocument();
});

it("preserves manual registration and compact history across midnight", async () => {
  await openPage();
  const history = screen.getByRole("region", { name: "Historial" });
  expect(within(history).getByText("30 min")).toBeVisible();
  expect(history).toHaveTextContent(/24 dic.*23:45.*25 dic.*00:15/);
  fireEvent.click(screen.getByText("Registrar bloque manual"));
  fireEvent.change(screen.getByLabelText("Notas"), { target: { value: "Repaso" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Guardar bloque" })); });
  expect(createFocusSession).toHaveBeenCalledWith(expect.objectContaining({ notes: "Repaso" }));
  expect(screen.getByLabelText("Notas")).toHaveValue("");
  await act(async () => { fireEvent.click(within(history).getByRole("button", { name: /Eliminar bloque de Estudio/ })); });
  expect(deleteFocusSession).toHaveBeenCalledWith(7);
  expect(listFocusSessions).toHaveBeenCalledTimes(3);
});

it("retries history without resetting the timer", async () => {
  vi.mocked(listFocusSessions).mockRejectedValueOnce(new Error("offline"));
  render(<CategoriesProvider><FocusSessionsPage /></CategoriesProvider>);
  const timer = screen.getByRole("timer");
  expect(await screen.findByRole("alert")).toHaveTextContent("historial");
  expect(screen.queryByText(/Aún no has registrado/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Examen")).toBeVisible();
  expect(screen.getByRole("timer")).toBe(timer);
});

it("keeps the block visible when deletion fails", async () => {
  await openPage();
  vi.mocked(deleteFocusSession).mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: /Eliminar bloque/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("eliminar el bloque");
  expect(screen.getByText("Examen")).toBeVisible();
});
