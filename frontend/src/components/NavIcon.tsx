const paths = {
  panel: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  focus: "M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M12 8v4l3 2",
  workouts: "M7 7v10 M3 9v6 M17 7v10 M21 9v6 M7 12h10",
  kanban: "M4 4h16v16H4z M9 4v16 M15 4v16 M6.5 8v3 M12 8v6 M17.5 8v2",
  habits: "M8 4h8 M9 3h6v4H9z M6 5H4v16h16V5h-2 M8 14l3 3 5-6",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5",
  moon: "M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  close: "m6 6 12 12 M6 18 18 6",
  logout: "M9 4H4v16h5 M10 12h11 M17 8l4 4-4 4",
  account: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2",
} as const;

interface NavIconProps {
  name: keyof typeof paths;
  className?: string;
}

export default function NavIcon({ name, className = "h-5 w-5 shrink-0" }: NavIconProps) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  );
}
