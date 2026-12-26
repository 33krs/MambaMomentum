import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import ActivityTrail from "../components/charts/ActivityTrail";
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
    render(<ActivityTrail today={localDateValue()} points={[{ date, value: 70, trained: false }]} />);
    const days = screen.getAllByRole("button", { name: /min de concentración/ });
    expect(days).toHaveLength(14);
    expect(days[13]).toHaveAccessibleName(/70 min/);
    expect(new Set(days.map(cell => cell.getAttribute("aria-label"))).size).toBe(days.length);
  },
);
