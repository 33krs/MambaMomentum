import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import HeatmapCalendar from "../components/charts/HeatmapCalendar";
import { CategoriesProvider } from "../context/CategoriesContext";
import { dateFromValue, localDateValue } from "../utils/calendar";
import FocusSessionsPage from "./FocusSessionsPage";
import WorkoutsPage from "./WorkoutsPage";

vi.mock("../api/focusSessions", () => ({ listFocusSessions: async () => [] }));
vi.mock("../api/workouts", () => ({
  listExercises: async () => [],
  listWorkoutTemplates: async () => [],
  listWorkoutSessions: async () => [{ id: 1, name: "Torso", date: "2026-12-25", sets: [] }],
}));

afterEach(() => vi.useRealTimers());

it("uses the local evening for both date inputs and preserves calendar dates in history", async () => {
  vi.setSystemTime(new Date(2026, 11, 25, 23, 30));
  const { container } = render(
    <CategoriesProvider><FocusSessionsPage /><WorkoutsPage /></CategoriesProvider>,
  );
  await screen.findByText("Torso");
  expect(Array.from(container.querySelectorAll<HTMLInputElement>('input[type="date"]'), input => input.value))
    .toEqual(["2026-12-25", "2026-12-25"]);
  expect(screen.getByText(new Date(2026, 11, 25).toLocaleDateString("es-ES"), { exact: false })).toBeVisible();
});

it.each(["2026-04-06", "2026-09-06", "2026-04-05", "2028-02-29", "2027-01-01"])(
  "ends the calendar on %s without skipping or duplicating days",
  (date) => {
    const [year, month, day] = date.split("-").map(Number);
    vi.setSystemTime(new Date(year, month - 1, day, 23, 59));
    expect(localDateValue()).toBe(date);
    expect(localDateValue(dateFromValue(date))).toBe(date);
    render(<HeatmapCalendar weeksToShow={1} points={[{ date, value: 70, trained: false }]} />);
    const days = screen.getAllByTitle(/min de concentración/);
    expect(days[days.length - 1].title).toContain("70 min");
    expect(days.filter(cell => cell.title.includes("70 min"))).toHaveLength(1);
    expect(days.length).toBeGreaterThanOrEqual(7);
    expect(days.length).toBeLessThanOrEqual(13);
    expect(new Set(days.map(cell => cell.title)).size).toBe(days.length);
    expect(screen.getByText(/10\.0 min\/día/)).toBeVisible();
  },
);
