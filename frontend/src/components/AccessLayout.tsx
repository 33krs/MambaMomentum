import { useId, type ReactNode } from "react";

import { useTheme } from "../context/ThemeContext";
import NavIcon from "./NavIcon";
import Button from "./ui/Button";

interface AccessLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}

export default function AccessLayout({ title, description, children, footer }: AccessLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const headingId = useId();

  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <header className="border-b border-line px-4 sm:px-8">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0 text-accent" fill="none" aria-hidden="true" focusable="false">
              <path d="M6 29V16a5 5 0 0 1 10 0v8a4 4 0 0 0 8 0V14a5 5 0 0 1 10 0v15" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span className="flex flex-col leading-tight sm:flex-row sm:gap-0.5">
              <span className="text-base font-bold tracking-tight">Mamba</span>
              <span className="text-xs font-medium text-muted sm:text-base sm:tracking-tight">Momentum</span>
            </span>
          </div>
          <Button
            variant="ghost"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="shrink-0 px-3"
          >
            <NavIcon name={theme === "dark" ? "sun" : "moon"} />
            <span className="hidden sm:inline">{theme === "dark" ? "Modo claro" : "Modo oscuro"}</span>
          </Button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <aside className="relative hidden min-w-0 flex-col justify-center overflow-hidden bg-canvas px-12 py-16 lg:flex xl:px-16">
          <p className="relative z-10 text-5xl font-bold leading-[1.08] tracking-[-0.03em]">
            Tu progreso,<br />a tu ritmo.
          </p>
          <svg viewBox="0 0 480 320" className="my-8 w-full overflow-visible" fill="none" aria-hidden="true" focusable="false">
            <path d="M-65 292C10 292 18 232 85 232S147 292 205 292 269 149 327 149 378 219 437 219 490 72 545 72" stroke="var(--line)" strokeWidth="2" />
            <path d="M-65 268C10 268 18 208 85 208S147 268 205 268 269 125 327 125 378 195 437 195 490 48 545 48" stroke="var(--line)" strokeWidth="2" />
            <path d="M-65 244C10 244 18 184 85 184S147 244 205 244 269 101 327 101 378 171 437 171 490 24 545 24" stroke="var(--accent)" strokeWidth="28" strokeLinecap="round" />
            <path d="M315 76H339L333 91V115H321V91Z" fill="var(--training)" stroke="var(--canvas)" strokeWidth="4" />
          </svg>
          <p className="relative z-10 max-w-xs text-base leading-relaxed text-muted">
            Concentración, entrenamiento y hábitos. Un espacio para continuar tu propio recorrido.
          </p>
        </aside>

        <main aria-labelledby={headingId} className="flex min-w-0 items-center justify-center px-6 py-10 sm:px-12 sm:py-16">
          <div className="w-full max-w-sm">
            <h1 id={headingId} className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 text-base leading-relaxed text-muted">{description}</p>
            {children}
            <p className="mt-8 text-sm leading-relaxed text-muted">{footer}</p>
          </div>
        </main>
      </div>
    </div>
  );
}
