import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

import NavBar from "./NavBar";

export default function Layout({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      main.current?.focus();
      previousPath.current = pathname;
    }
  }, [pathname]);

  return (
    <div className="min-h-screen bg-canvas text-ink selection:bg-accent-soft selection:text-ink">
      <a href="#main-content" onClick={() => main.current?.focus()} className="fixed -translate-y-[150%] left-4 top-3 z-50 rounded-xl bg-accent px-4 py-3 font-semibold text-on-accent focus:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
        Saltar al contenido
      </a>
      <NavBar />
      <main ref={main} id="main-content" tabIndex={-1} className="mx-auto max-w-7xl scroll-mt-36 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">{children}</main>
    </div>
  );
}
