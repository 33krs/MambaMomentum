import { useState } from "react";

import type { HeatmapPoint } from "../../types";
import { dateFromValue, localDateValue } from "../../utils/calendar";

export const HISTORY_DAYS = 182;
const PAGE_DAYS = 14;

function label(date: string, month: "long" | "short") {
  return dateFromValue(date).toLocaleDateString("es-CL", { day: "numeric", month, year: "numeric" });
}

function pageDays(today: string, page: number, points: HeatmapPoint[]) {
  const byDate = new Map(points.map(point => [point.date, point]));
  const cursor = dateFromValue(today);
  cursor.setHours(12);
  cursor.setDate(cursor.getDate() - page * PAGE_DAYS - PAGE_DAYS + 1);
  return Array.from({ length: PAGE_DAYS }, () => {
    const date = localDateValue(cursor);
    cursor.setDate(cursor.getDate() + 1);
    return byDate.get(date) ?? { date, value: 0, trained: false };
  });
}

// A shared tangent and half-width at each boundary join consecutive focus days.
function ribbon(width: number, left: number, right: number, index: number) {
  const start = left ? (left + width) / 2 : width;
  const end = right ? (right + width) / 2 : width;
  const bend = 16 * Math.sin(index * Math.PI / 2);
  const center = 50 + bend;
  const path = [
    `M0 ${50 - start}`,
    `C25 ${50 - start} 25 ${center - width} 50 ${center - width}`,
    `S75 ${50 - end} 100 ${50 - end}`,
    `L100 ${50 + end}`,
    `C75 ${50 + end} 75 ${center + width} 50 ${center + width}`,
    `S25 ${50 + start} 0 ${50 + start} Z`,
  ].join(" ");
  return { bend, path };
}

export default function ActivityTrail({ points, today }: { points: HeatmapPoint[]; today: string }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(PAGE_DAYS - 1);
  const days = pageDays(today, page, points);
  const current = days[selected];
  const max = Math.max(1, ...points.map(point => point.value));
  const widths = days.map(day => day.value > 0 ? 4 + 22 * day.value / max : 0);
  const navigation = "grid size-11 place-items-center rounded-lg border border-line hover:bg-canvas disabled:opacity-40";

  function changePage(next: number) {
    setPage(next);
    setSelected(PAGE_DAYS - 1);
  }

  return (
    <section aria-labelledby="trail-title" className="rounded-2xl border border-line bg-surface px-3 py-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="trail-title" className="text-2xl font-bold tracking-tight">El rastro</h2>
          <p className="mt-1 text-sm text-muted">{label(days[0].date, "short")} – {label(days[PAGE_DAYS - 1].date, "short")}</p>
        </div>
        <div className="flex items-center gap-2">
          {page > 0 && <button className="min-h-11 px-2 text-sm font-semibold text-accent" onClick={() => changePage(0)}>Volver a hoy</button>}
          <button aria-label="Dos semanas anteriores" className={navigation} disabled={(page + 1) * PAGE_DAYS >= HISTORY_DAYS} onClick={() => changePage(page + 1)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
          </button>
          <button aria-label="Dos semanas siguientes" className={navigation} disabled={!page} onClick={() => changePage(page - 1)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"><path d="M8 4l6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
          </button>
        </div>
      </div>
      <div className="my-5 grid grid-cols-7 gap-y-3 lg:grid-cols-[repeat(14,minmax(0,1fr))]">
        {days.map((day, i) => {
          const date = dateFromValue(day.date);
          const { path, bend } = ribbon(widths[i], widths[i - 1], widths[i + 1], i);
          return (
            <button
              key={day.date}
              aria-pressed={selected === i}
              aria-label={`${label(day.date, "long")}, ${day.value} min de concentración, ${day.trained ? "con" : "sin"} entrenamiento`}
              onClick={() => setSelected(i)}
              className="rounded-lg py-2 text-sm tabular-nums hover:bg-canvas focus-visible:relative aria-pressed:bg-accent-soft aria-pressed:font-bold"
            >
              <span className="text-muted">{date.toLocaleDateString("es-CL", { weekday: "short" })}</span>
              <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="h-20 w-full lg:h-28">
                {day.value > 0 ? <path d={path} fill="var(--accent)" /> :
                  <path d="M35 50H65" stroke="var(--muted)" strokeWidth="2" strokeDasharray="4 4" />}
                {day.trained && <path d="M40 -15H60L54 0V15H46V0Z" transform={`translate(0 ${day.value ? 50 + bend : 50})`} stroke="var(--surface)" strokeWidth="3" fill="var(--training)" />}
              </svg>
              <span className={selected === i ? "underline decoration-2 underline-offset-4" : ""}>{date.getDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <p aria-live="polite" aria-atomic="true">
          <strong>{label(current.date, "short")}</strong> · {current.value} min de concentración · {current.trained ? "Con entrenamiento" : "Sin entrenamiento"}
        </p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-muted">
          <span>Más grosor, más foco</span>
          <span className="inline-flex items-center gap-2"><svg aria-hidden="true" width="12" height="18" viewBox="0 0 12 18"><path d="M0 0H12L8 9V18H4V9Z" fill="var(--training)" /></svg>Entrenamiento</span>
          <span>Un corte indica un día sin foco</span>
        </p>
      </div>
    </section>
  );
}
