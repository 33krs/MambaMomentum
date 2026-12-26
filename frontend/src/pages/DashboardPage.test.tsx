import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { fetchFocusHeatmap, fetchFocusTrends } from "../api/analytics";
import DashboardPage, { ChartLoadingFallback } from "./DashboardPage";

vi.mock("../api/analytics", () => ({
  fetchSummary: async () => ({
    focus_minutes_last_7_days: 145, focus_sessions_last_7_days: 3,
    workout_sessions_last_7_days: 1, current_focus_streak_days: 2,
  }),
  fetchFocusHeatmap: vi.fn(async () => [
    { date: "2026-12-22", value: 0, trained: true },
    { date: "2026-12-24", value: 100, trained: false },
    { date: "2026-12-25", value: 45, trained: true },
  ]),
  fetchFocusTrends: vi.fn(async () => []),
  fetchWorkoutVolume: async () => [],
}));

function openPanel() {
  vi.setSystemTime(new Date(2026, 11, 25, 23));
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><DashboardPage /></MemoryRouter>);
}

afterEach(() => vi.useRealTimers());

it("reserves the chart height and announces loading", () => {
  render(<ChartLoadingFallback />);
  const status = screen.getByRole("status");
  expect(status).toHaveClass("h-[280px]");
  expect(status).toHaveAttribute("aria-live", "polite");
  expect(status).toHaveTextContent("Cargando gráfico");
});

it("separates today's activity from the weekly summary and keeps the habits shortcut", async () => {
  openPanel();
  expect(await screen.findByRole("heading", { name: "Hoy" })).toBeVisible();
  expect(screen.getByText("45 min de foco")).toBeVisible();
  expect(screen.getByText("145 min")).toBeVisible();
  expect(screen.getByText("3 bloques")).toBeVisible();
  expect(screen.getByText("1 entrenamiento")).toBeVisible();
  expect(screen.getByText("2 días de racha")).toBeVisible();
  expect(screen.getByRole("link", { name: /hábitos/i })).toHaveAttribute("href", "/habits");
  fireEvent.click(screen.getByRole("button", { name: "26 sem." }));
  await waitFor(() => expect(fetchFocusTrends).toHaveBeenCalledWith(26));
});

it("distinguishes training-only days and gaps, and pages through all 182 days", async () => {
  openPanel();
  const trained = await screen.findByRole("button", { name: /22 de diciembre.*0 min.*con entrenamiento/ });
  fireEvent.click(trained);
  expect(trained).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: /23 de diciembre.*0 min.*sin entrenamiento/ })).toBeVisible();
  const previous = screen.getByRole("button", { name: "Dos semanas anteriores" });
  for (let i = 0; i < 12; i++) fireEvent.click(previous);
  expect(previous).toBeDisabled();
  expect(screen.getByRole("button", { name: /27 de junio/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Volver a hoy" }));
  expect(screen.getByRole("button", { name: "Dos semanas siguientes" })).toBeDisabled();
  expect(screen.getByRole("button", { name: /25 de diciembre/ })).toHaveAttribute("aria-pressed", "true");
});

it("does not report a failed activity request as an inactive day", async () => {
  vi.mocked(fetchFocusHeatmap).mockRejectedValueOnce(new Error("offline"));
  openPanel();
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar el panel");
  expect(screen.queryByText("0 min de foco")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("45 min de foco")).toBeVisible();
});

it("retries the trend without reloading the panel", async () => {
  vi.mocked(fetchFocusTrends).mockRejectedValueOnce(new Error("offline"));
  openPanel();
  expect(await screen.findByRole("alert")).toHaveTextContent("tendencia");
  const requests = vi.mocked(fetchFocusHeatmap).mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText(/No hay sesiones de foco/)).toBeVisible();
  expect(fetchFocusHeatmap).toHaveBeenCalledTimes(requests);
});
