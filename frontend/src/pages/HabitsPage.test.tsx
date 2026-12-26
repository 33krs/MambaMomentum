import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as habitsApi from "../api/habits";
import type { Habit, HabitStats } from "../types";
import HabitsPage from "./HabitsPage";

vi.mock("../api/habits", () => ({
  archiveHabit: vi.fn(),
  createHabit: vi.fn(),
  fetchHabitStats: vi.fn(),
  listHabits: vi.fn(),
  markHabit: vi.fn(),
  unmarkHabit: vi.fn(),
  updateHabit: vi.fn(),
}));

const mockedApi = vi.mocked(habitsApi, true);
const originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value() { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value() { this.removeAttribute("open"); } });
});

afterAll(() => {
  if (originalShowModal) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShowModal);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

const stats: HabitStats = {
  start: "2026-09-14",
  end: "2026-09-19",
  active_habits: 1,
  elapsed_days: 6,
  completed: 3,
  percentage: 50,
  current_streak_days: 2,
};

function makeHabit(overrides?: Partial<Habit>): Habit {
  return {
    id: 1,
    user_id: 1,
    name: "Leer",
    color: "#2563eb",
    status: "active",
    created_at: "2026-09-01T00:00:00Z",
    updated_at: "2026-09-01T00:00:00Z",
    logs: [],
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <HabitsPage />
    </MemoryRouter>
  );
}

function mockInitialLoad(habits: Habit[] = [makeHabit()]) {
  mockedApi.listHabits.mockResolvedValue(habits);
  mockedApi.fetchHabitStats.mockResolvedValue(stats);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("HabitsPage", () => {
  it("renders active habits and the API weekly summary", async () => {
    mockInitialLoad();

    renderPage();

    expect(await screen.findByText("Leer")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("3 completados de 6 posibles")).toBeInTheDocument();
  });

  it("marks and unmarks an individual week cell in one click without replacing the grid", async () => {
    mockInitialLoad();
    mockedApi.markHabit.mockImplementationOnce(async () => {
      mockedApi.listHabits.mockResolvedValue([makeHabit({ logs: [{ id: 1, habit_id: 1, date: "2026-09-16", created_at: "2026-09-16T12:00:00Z" }] })]);
    });
    mockedApi.unmarkHabit.mockImplementationOnce(async () => {
      mockedApi.listHabits.mockResolvedValue([makeHabit()]);
    });
    renderPage();
    const cell = await screen.findByRole("button", { name: "Marcar Leer: 16 de septiembre de 2026" });
    expect(cell).toHaveAttribute("aria-pressed", "false");
    cell.focus();
    fireEvent.click(cell);
    await waitFor(() => expect(mockedApi.markHabit).toHaveBeenCalledWith(1, "2026-09-16"));
    await waitFor(() => expect(cell).toHaveAttribute("aria-pressed", "true"));
    expect(cell).toHaveFocus();
    fireEvent.click(cell);
    await waitFor(() => expect(mockedApi.unmarkHabit).toHaveBeenCalledWith(1, "2026-09-16"));
    await waitFor(() => expect(cell).toHaveAttribute("aria-pressed", "false"));
  });

  it("shows seven dated cells, identifies business today, and disables future days", async () => {
    mockInitialLoad();
    renderPage();
    const today = await screen.findByRole("button", { name: "Marcar Leer: 19 de septiembre de 2026" });
    expect(today).toHaveAttribute("aria-current", "date");
    const future = screen.getByRole("button", { name: "Marcar Leer: 20 de septiembre de 2026" });
    expect(future).toBeDisabled();
    expect(screen.getAllByRole("button", { name: /^Marcar Leer:/ })).toHaveLength(7);
    fireEvent.click(today);
    await waitFor(() => expect(mockedApi.markHabit).toHaveBeenCalledWith(1));
  });

  it("retains marked dates at the year boundary and disables future cells", async () => {
    mockInitialLoad([makeHabit({
      logs: [{ id: 1, habit_id: 1, date: "2026-12-29", created_at: "2026-12-29T12:00:00Z" }],
    })]);
    mockedApi.fetchHabitStats.mockResolvedValue({
      ...stats, start: "2026-12-28", end: "2026-12-31", elapsed_days: 4,
      completed: 1, percentage: 25, current_streak_days: 0,
    });
    renderPage();
    const marked = await screen.findByRole("button", { name: "Desmarcar Leer: 29 de diciembre de 2026" });
    expect(marked).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Marcar Leer: 1 de enero de 2027" })).toBeDisabled();
    fireEvent.click(marked);
    await waitFor(() => expect(mockedApi.unmarkHabit).toHaveBeenCalledWith(1, "2026-12-29"));
    expect(mockedApi.markHabit).not.toHaveBeenCalled();
  });

  it("creates a habit from the labelled form", async () => {
    mockInitialLoad();
    mockedApi.createHabit.mockResolvedValueOnce(makeHabit({ id: 2, name: "Meditar" }));

    renderPage();
    await screen.findByText("Leer");

    fireEvent.change(screen.getByLabelText("Nombre del hábito"), { target: { value: "Meditar" } });
    fireEvent.click(screen.getByRole("button", { name: "Añadir hábito" }));

    await waitFor(() => expect(mockedApi.createHabit).toHaveBeenCalledWith({ name: "Meditar", color: "#2563eb" }));
  });

  it("marks a historical selected date with the date payload", async () => {
    mockInitialLoad();
    mockedApi.markHabit.mockResolvedValueOnce(undefined);

    renderPage();
    await screen.findByText("Leer");

    fireEvent.change(screen.getByLabelText("Fecha a registrar"), { target: { value: "2026-09-16" } });
    fireEvent.click(within(screen.getByLabelText("Hábitos activos")).getByRole("button", { name: "Marcar Leer: 16 de septiembre de 2026" }));

    await waitFor(() => expect(mockedApi.markHabit).toHaveBeenCalledWith(1, "2026-09-16"));
  });

  it("does not allow marking a future date", async () => {
    mockInitialLoad();

    renderPage();
    await screen.findByText("Leer");

    fireEvent.change(screen.getByLabelText("Fecha a registrar"), { target: { value: "2026-09-20" } });

    expect(within(screen.getByLabelText("Hábitos activos")).getByRole("button", { name: "Marcar Leer: 20 de septiembre de 2026" })).toBeDisabled();
    expect(mockedApi.markHabit).not.toHaveBeenCalled();
  });

  it("navigates previous weeks and keeps the API summary on the current week", async () => {
    mockInitialLoad();
    renderPage();
    await screen.findByText("Leer");
    expect(screen.getByRole("button", { name: "Semana siguiente" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    expect(screen.getByRole("button", { name: "Marcar Leer: 7 de septiembre de 2026" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Semana siguiente" })).toBeEnabled();
    expect(screen.getByText("3 completados de 6 posibles")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Marcar Leer: 7 de septiembre de 2026" }));
    await waitFor(() => expect(mockedApi.markHabit).toHaveBeenCalledWith(1, "2026-09-07"));
    fireEvent.click(screen.getByRole("button", { name: "Esta semana" }));
    expect(screen.getByRole("button", { name: "Marcar Leer: 19 de septiembre de 2026" })).toHaveAttribute("aria-current", "date");
  });

  it("keeps the saved state and allows retry when marking fails", async () => {
    mockInitialLoad();
    mockedApi.markHabit.mockRejectedValueOnce(new Error("Request failed"));
    renderPage();
    const cell = await screen.findByRole("button", { name: "Marcar Leer: 16 de septiembre de 2026" });
    fireEvent.click(cell);
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo actualizar el registro");
    expect(cell).toHaveAttribute("aria-pressed", "false");
    expect(cell).not.toHaveAttribute("aria-disabled", "true");
    fireEvent.click(cell);
    await waitFor(() => expect(mockedApi.markHabit).toHaveBeenCalledTimes(2));
  });

  it("reactivates an archived habit", async () => {
    mockInitialLoad([makeHabit({ status: "archived" })]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Reactivar" }));
    await waitFor(() => expect(mockedApi.updateHabit).toHaveBeenCalledWith(1, { status: "active" }));
  });

  it("edits and archives habits through accessible controls", async () => {
    mockInitialLoad();
    mockedApi.updateHabit.mockResolvedValueOnce(makeHabit({ name: "Leer un capítulo" }));
    mockedApi.archiveHabit.mockResolvedValueOnce(makeHabit({ status: "archived" }));

    renderPage();
    await screen.findByText("Leer");

    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Nombre del hábito"), { target: { value: "Leer un capítulo" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(mockedApi.updateHabit).toHaveBeenCalledWith(1, { name: "Leer un capítulo", color: "#2563eb" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Archivar" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Archivar" }));
    await waitFor(() => expect(mockedApi.archiveHabit).toHaveBeenCalledWith(1));
  });

  it("focuses the edit dialog and restores focus after Escape", async () => {
    mockInitialLoad();

    renderPage();
    await screen.findByText("Leer");

    const editButton = screen.getByRole("button", { name: "Editar" });
    editButton.focus();
    fireEvent.click(editButton);
    const dialog = screen.getByRole("dialog");

    expect(dialog.tagName).toBe("DIALOG");
    expect(within(dialog).getByLabelText("Nombre del hábito")).toHaveFocus();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(editButton).toHaveFocus();
  });

  it("restores the actual edit trigger when multiple habits exist", async () => {
    mockInitialLoad([makeHabit(), makeHabit({ id: 2, name: "Caminar" })]);
    renderPage();
    await screen.findByText("Caminar");
    const trigger = screen.getAllByRole("button", { name: "Editar" })[0];
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps failed edit feedback inside the modal", async () => {
    mockInitialLoad();
    mockedApi.updateHabit.mockRejectedValueOnce(new Error("Request failed"));
    renderPage();
    await screen.findByText("Leer");
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("No se pudo actualizar el hábito");
    expect(within(dialog).getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  });
});

it("retries the week without presenting a failed request as an empty habit list", async () => {
  mockInitialLoad();
  mockedApi.listHabits.mockRejectedValueOnce(new Error("offline"));
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("cargar los hábitos");
  expect(screen.queryByText(/Todavía no tienes hábitos/)).toBeNull();
  expect(screen.queryByText(/Crea un hábito activo/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Leer")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});
