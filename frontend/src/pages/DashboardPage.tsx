import LoadError from "../components/ui/LoadError";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { fetchFocusHeatmap, fetchFocusTrends, fetchSummary, fetchWorkoutVolume } from "../api/analytics";
import ActivityTrail, { HISTORY_DAYS } from "../components/charts/ActivityTrail";
import { localDateValue } from "../utils/calendar";
import type { DashboardSummary, HeatmapPoint, TrendPoint, VolumePoint } from "../types";

const TREND_PERIODS = [8, 12, 26];
const TrendBarChart = lazy(() => import("../components/charts/TrendBarChart"));
const WeeklyVolumeChart = lazy(() => import("../components/charts/WeeklyVolumeChart"));

export function ChartLoadingFallback() {
  return (
    <div className="flex h-[280px] items-center justify-center" role="status" aria-live="polite">
      <p className="text-sm text-muted">Cargando gráfico…</p>
    </div>
  );
}

function FocusHistory({ weeks }: { weeks: number }) {
  const [data, setData] = useState<TrendPoint[]>();
  const [failed, setFailed] = useState(false);

  function loadTrend() {
    setFailed(false);
    fetchFocusTrends(weeks).then(setData).catch(() => setFailed(true));
  }

  useEffect(loadTrend, [weeks]);

  if (failed) return <LoadError message="No se pudo cargar la tendencia de concentración." onRetry={loadTrend} />;
  if (!data) return <ChartLoadingFallback />;
  if (!data.length) return <p className="text-muted">No hay sesiones de foco en este período.</p>;
  return <TrendBarChart data={data} />;
}

interface PanelData {
  summary: DashboardSummary;
  points: HeatmapPoint[];
  volume: VolumePoint[];
}

export default function DashboardPage() {
  const [data, setData] = useState<PanelData>();
  const [failed, setFailed] = useState(false);
  const [trendWeeks, setTrendWeeks] = useState(12);

  function loadPanel() {
    setFailed(false);
    Promise.all([fetchSummary(), fetchFocusHeatmap(HISTORY_DAYS), fetchWorkoutVolume(12)])
      .then(([summary, points, volume]) => setData({ summary, points, volume }))
      .catch(() => setFailed(true));
  }

  useEffect(loadPanel, []);

  if (failed) return <LoadError message="No se pudo cargar el panel." onRetry={loadPanel} />;
  if (!data) return <p role="status" className="text-muted">Cargando panel…</p>;

  const { summary, points, volume } = data;
  const now = new Date();
  const today = localDateValue(now);
  const activity = points.find(point => point.date === today);
  const blocks = summary.focus_sessions_last_7_days;
  const workouts = summary.workout_sessions_last_7_days;
  const streak = summary.current_focus_streak_days;

  return (
    <div className="space-y-8 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Hoy</h1>
            <time dateTime={today} className="text-muted">
              {now.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })}
            </time>
          </div>
          <p className="mt-3 text-base sm:text-lg">
            <strong className="text-accent">{activity?.value ?? 0} min de foco</strong>
            <span className="text-muted"> · {activity?.trained ? "Entrenaste hoy" : "Sin entrenamiento"}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
          <Link to="/habits" className="inline-flex min-h-11 items-center underline underline-offset-4">Ver hábitos</Link>
          <Link to="/focus" className="rounded-lg bg-accent px-5 py-3 text-on-accent hover:brightness-110">Ir a concentración</Link>
        </div>
      </header>

      <ActivityTrail points={points} today={today} />

      <section className="flex flex-wrap items-baseline gap-x-7 gap-y-2 border-b border-line pb-6">
        <h2 className="text-lg font-bold">Últimos 7 días</h2>
        <p className="flex flex-wrap gap-x-5 gap-y-2 tabular-nums">
          <span>{summary.focus_minutes_last_7_days} min</span>
          <span>{blocks} {blocks === 1 ? "bloque" : "bloques"}</span>
          <span>{workouts} {workouts === 1 ? "entrenamiento" : "entrenamientos"}</span>
        </p>
        <p className="font-semibold text-accent sm:ml-auto">{streak} {streak === 1 ? "día" : "días"} de racha</p>
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section className="min-w-0">
          <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight">Concentración semanal</h2>
            <div role="group" aria-label="Período de tendencia" className="flex gap-1">
              {TREND_PERIODS.map(weeks => (
                <button key={weeks} aria-pressed={trendWeeks === weeks} onClick={() => setTrendWeeks(weeks)}
                  className="min-h-11 rounded-lg px-3 text-sm text-muted hover:bg-surface aria-pressed:bg-surface aria-pressed:font-bold aria-pressed:text-accent">
                  {weeks} sem.
                </button>
              ))}
            </div>
          </div>
          <Suspense fallback={<ChartLoadingFallback />}>
            <FocusHistory key={trendWeeks} weeks={trendWeeks} />
          </Suspense>
        </section>
        <section className="min-w-0">
          <div className="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight">Series de entrenamiento</h2>
            <p className="text-sm text-muted">Últimas 12 semanas</p>
          </div>
          <Suspense fallback={<ChartLoadingFallback />}>
            {volume.length ? <WeeklyVolumeChart data={volume} /> : <p className="text-muted">No hay series registradas en este período.</p>}
          </Suspense>
        </section>
      </div>
    </div>
  );
}
