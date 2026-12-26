import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import NavIcon from "./NavIcon";

const links = [
  { to: "/", label: "Panel", icon: "panel" },
  { to: "/focus", label: "Concentración", icon: "focus" },
  { to: "/workouts", label: "Entrenamientos", icon: "workouts" },
  { to: "/kanban", label: "Kanban", icon: "kanban" },
  { to: "/habits", label: "Hábitos", icon: "habits" },
] as const;

const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";
const actionClass = `inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl text-muted [@media(hover:hover)]:hover:bg-accent-soft [@media(hover:hover)]:hover:text-ink ${focusClass}`;

function linkClassName({ isActive }: { isActive: boolean }): string {
  return `relative flex min-h-12 items-center gap-2.5 whitespace-nowrap rounded-xl px-4 text-sm font-medium ${focusClass} ${isActive ? "bg-accent-soft text-accent after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent" : "text-muted [@media(hover:hover)]:hover:bg-canvas [@media(hover:hover)]:hover:text-ink"}`;
}

export default function NavBar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const mobileNavId = useId();

  useEffect(() => { setIsMenuOpen(false); }, [pathname]);

  function handleLogout() {
    setIsMenuOpen(false);
    logout();
    navigate("/login");
  }

  return (
    <header
      className="sticky top-0 z-30 border-b border-line bg-surface text-ink"
      onKeyDown={(event) => {
        if (event.key === "Escape" && isMenuOpen) {
          event.preventDefault();
          setIsMenuOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[76px] items-center justify-between gap-3">
          <Link to="/" aria-label="MambaMomentum, ir al panel" onClick={() => setIsMenuOpen(false)} className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg ${focusClass}`}>
            <svg viewBox="0 0 40 40" className="h-10 w-10 text-accent" fill="none" aria-hidden="true" focusable="false">
              <path d="M6 29V16a5 5 0 0 1 10 0v8a4 4 0 0 0 8 0V14a5 5 0 0 1 10 0v15" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span className="flex flex-col leading-tight sm:flex-row sm:gap-0.5">
              <span className="text-base font-bold tracking-tight">Mamba</span>
              <span className="text-xs font-medium text-muted sm:text-base sm:tracking-tight">Momentum</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <span className="mr-2 hidden min-w-0 items-center gap-2 text-sm text-muted md:flex">
              <NavIcon name="account" className="h-4 w-4 shrink-0" />
              <span className="max-w-48 truncate" title={user?.email}>{user?.email}</span>
            </span>
            <button type="button" onClick={toggleTheme} title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"} className={actionClass}>
              <NavIcon name={theme === "dark" ? "sun" : "moon"} />
              <span className="sr-only">Cambiar tema</span>
            </button>
            <button type="button" onClick={handleLogout} className={`${actionClass} sm:px-3`}>
              <NavIcon name="logout" />
              <span className="sr-only text-sm font-medium sm:not-sr-only">Cerrar sesión</span>
            </button>
            <button
              ref={menuButton}
              type="button"
              onClick={() => setIsMenuOpen((previous) => !previous)}
              aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={isMenuOpen}
              aria-controls={mobileNavId}
              className={`${actionClass} lg:hidden`}
            >
              <NavIcon name={isMenuOpen ? "close" : "menu"} />
            </button>
          </div>
        </div>
        <nav className="hidden items-center gap-1 pb-3 lg:flex" aria-label="Navegación principal">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/"} className={linkClassName}>
              <NavIcon name={link.icon} />{link.label}
            </NavLink>
          ))}
        </nav>
        {isMenuOpen && (
          <nav id={mobileNavId} className="grid max-h-[calc(100dvh-76px)] gap-1 overflow-y-auto overscroll-contain border-t border-line py-3 lg:hidden" aria-label="Navegación principal móvil">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === "/"} className={linkClassName} onClick={() => setIsMenuOpen(false)}>
                <NavIcon name={link.icon} />{link.label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
