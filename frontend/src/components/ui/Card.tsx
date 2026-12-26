import type { ReactNode } from "react";

interface CardProps {
  title?: string;
  children: ReactNode;
  className?: string;
}

export default function Card({ title, children, className = "" }: CardProps) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 text-ink sm:p-6 ${className}`}>
      {title && <h2 className="mb-4 text-lg font-bold tracking-tight text-ink">{title}</h2>}
      {children}
    </section>
  );
}
