import { useEffect, useState } from "react";

import { createFocusSession } from "../api/focusSessions";
import { useCategories } from "../context/CategoriesContext";
import { playChime, unlockAudio } from "../utils/chime";
import Button from "./ui/Button";
import Field from "./ui/Field";

type Mode = "pomodoro" | "stopwatch";
type Phase = "work" | "break";

const PRESETS = [
  { label: "15/3", work: 15, break: 3 },
  { label: "25/5", work: 25, break: 5 },
  { label: "30/5", work: 30, break: 5 },
  { label: "40/10", work: 40, break: 10 },
  { label: "45/15", work: 45, break: 15 },
  { label: "50/10", work: 50, break: 10 },
  { label: "60/15", work: 60, break: 15 },
  { label: "90/20", work: 90, break: 20 },
];

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export default function FocusTimer({ onLogged }: { onLogged: () => void }) {
  const { categories } = useCategories();
  const [mode, setMode] = useState<Mode>("pomodoro");
  const [workMinutes, setWorkMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [phase, setPhase] = useState<Phase>("work");
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(workMinutes * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [phaseStartedAt, setPhaseStartedAt] = useState<Date | null>(null);
  const [category, setCategory] = useState(categories[0]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Si la categoría seleccionada se renombra o elimina, cae a la primera disponible.
  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory(categories[0]);
    }
  }, [categories, category]);

  // Mantiene la cuenta regresiva sincronizada con los minutos configurados mientras no corre.
  useEffect(() => {
    if (!running) {
      setSecondsLeft((phase === "work" ? workMinutes : breakMinutes) * 60);
    }
  }, [workMinutes, breakMinutes, phase, running]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (mode === "stopwatch") {
        setElapsedSeconds((s) => s + 1);
      } else {
        setSecondsLeft((s) => Math.max(0, s - 1));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode]);

  useEffect(() => {
    if (mode === "pomodoro" && running && secondsLeft === 0) {
      completePhase();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  async function logFocusSession(start: Date, end: Date, notes: string) {
    const minutes = (end.getTime() - start.getTime()) / 60000;
    if (minutes < 1) {
      setStatusMessage("Duró menos de un minuto, no se registró");
      return;
    }
    try {
      await createFocusSession({
        category,
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        notes,
      });
      setStatusMessage("Bloque de concentración registrado ✓");
      onLogged();
    } catch {
      setStatusMessage("No se pudo registrar el bloque");
    }
  }

  function completePhase() {
    playChime();
    const now = new Date();
    if (phase === "work" && phaseStartedAt) {
      void logFocusSession(phaseStartedAt, now, "Pomodoro");
    }
    const nextPhase: Phase = phase === "work" ? "break" : "work";
    setPhase(nextPhase);
    setSecondsLeft((nextPhase === "work" ? workMinutes : breakMinutes) * 60);
    setPhaseStartedAt(now);
  }

  function applyPreset(preset: { work: number; break: number }) {
    setWorkMinutes(preset.work);
    setBreakMinutes(preset.break);
  }

  function handleModeChange(nextMode: Mode) {
    if (running) handleStop();
    setMode(nextMode);
    setStatusMessage(null);
  }

  function handleStart() {
    unlockAudio();
    setStatusMessage(null);
    const now = new Date();
    setPhaseStartedAt(now);
    if (mode === "pomodoro") {
      setPhase("work");
      setSecondsLeft(workMinutes * 60);
    } else {
      setElapsedSeconds(0);
    }
    setRunning(true);
  }

  function handleStop() {
    setRunning(false);
    const now = new Date();
    if (phaseStartedAt && (mode === "stopwatch" || phase === "work")) {
      void logFocusSession(phaseStartedAt, now, mode === "stopwatch" ? "Cronómetro libre" : "Pomodoro");
    }
    playChime();
    setPhase("work");
    setSecondsLeft(workMinutes * 60);
    setElapsedSeconds(0);
    setPhaseStartedAt(null);
  }

  const countdown = mode === "pomodoro";
  const duration = phase === "work" ? workMinutes : breakMinutes;
  const progress = 1 - secondsLeft / (duration * 60);
  const clock = formatTime(countdown ? secondsLeft : elapsedSeconds);

  return (
    <section aria-label="Temporizador" className="[container-type:inline-size] min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-8">
      <div role="group" aria-label="Modo del temporizador" className="mx-auto flex max-w-sm rounded-xl bg-canvas p-1">
        {(["pomodoro", "stopwatch"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            disabled={running && mode === option}
            onClick={() => handleModeChange(option)}
            className="min-h-11 flex-1 rounded-lg px-1 text-sm font-medium text-muted hover:text-ink aria-pressed:bg-surface aria-pressed:font-bold aria-pressed:text-accent aria-pressed:shadow-sm"
          >
            {option === "pomodoro" ? "Pomodoro" : "Cronómetro libre"}
          </button>
        ))}
      </div>

      <div className="mx-auto max-w-lg py-8 text-center sm:py-12">
        <p role="status" className="font-medium text-muted">
          {!running ? "Listo para empezar" : countdown && phase === "break" ? "Descansando" : "Trabajando"}
        </p>
        <p
          role="timer"
          aria-label={countdown ? "Tiempo restante" : "Tiempo transcurrido"}
          className="timer-digits my-3 text-center font-bold leading-none text-ink"
          style={{ fontSize: `min(9rem, ${120 / clock.length}cqi)` }}
        >
          {clock}
        </p>
        {countdown && (
          <div aria-hidden="true" className="mx-auto mt-6 max-w-md">
            <div className="relative h-1 rounded-full bg-line">
              <div className="h-full rounded-full bg-accent" style={{ width: `${progress * 100}%` }} />
              <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${progress * 100}%` }} />
            </div>
            <div className="mt-1 flex justify-between">
              {Array.from({ length: 41 }, (_, index) => (
                <span key={index} className={`w-px bg-muted ${index % 5 ? "h-1 opacity-40" : "h-2"}`} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
              <span>0 min</span><span>{duration} min</span>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto grid max-w-md gap-3 sm:grid-cols-2">
        <select
          aria-label="Categoría del temporizador"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          disabled={running}
          className="min-h-12 w-full min-w-0 rounded-lg border border-muted bg-surface px-3 text-base text-ink disabled:text-muted"
        >
          {categories.map(name => <option key={name}>{name}</option>)}
        </select>
        <Button onClick={running ? handleStop : handleStart} className="min-h-12">
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="currentColor">
            {running ? <rect x="4" y="4" width="12" height="12" rx="2" /> : <path d="M5 3L17 10 5 17Z" />}
          </svg>
          {running ? "Detener" : "Iniciar"}
        </Button>
      </div>
      {statusMessage && <p role="status" className="mt-4 text-center text-sm text-muted">{statusMessage}</p>}

      {countdown && (
        <details className="mt-6 border-t border-line pt-2">
          <summary className="cursor-pointer py-3 text-sm font-semibold">
            <span>Duración</span>
            <span className="ml-2 font-normal text-muted">{workMinutes} min de foco · {breakMinutes} min de descanso</span>
          </summary>
          <div className="mt-2 grid grid-cols-4 gap-2" role="group" aria-label="Minutos de trabajo y descanso">
            {PRESETS.map(preset => (
              <button
                key={preset.label}
                onClick={() => applyPreset(preset)}
                disabled={running}
                aria-pressed={workMinutes === preset.work && breakMinutes === preset.break}
                className="min-h-11 rounded-lg border border-line text-sm tabular-nums hover:bg-canvas disabled:opacity-60 aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:font-bold aria-pressed:text-accent"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="Trabajo (min)" type="number" min={1} value={workMinutes} disabled={running}
              onChange={event => setWorkMinutes(Math.max(1, Number(event.target.value)))} />
            <Field label="Descanso (min)" type="number" min={1} value={breakMinutes} disabled={running}
              onChange={event => setBreakMinutes(Math.max(1, Number(event.target.value)))} />
          </div>
        </details>
      )}
    </section>
  );
}
