import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

interface KanbanTaskActionsProps {
  taskTitle: string;
  triggerRef: RefObject<HTMLButtonElement>;
  disabled?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export default function KanbanTaskActions({ taskTitle, triggerRef, disabled, onEdit, onDelete }: KanbanTaskActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const initialItem = useRef(0);

  function closeMenu(restoreFocus = false) {
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  useLayoutEffect(() => {
    if (!isOpen) return;
    const placeMenu = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const menu = menuRef.current?.getBoundingClientRect();
      if (!trigger || !menu) return;
      const top = trigger.bottom + menu.height + 8 <= window.innerHeight ? trigger.bottom + 4 : trigger.top - menu.height - 4;
      setPosition({
        left: Math.max(8, Math.min(trigger.right - menu.width, window.innerWidth - menu.width - 8)),
        top: Math.max(8, Math.min(top, window.innerHeight - menu.height - 8)),
      });
    };
    placeMenu();
    menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]")[initialItem.current]?.focus();
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", placeMenu, true);
    return () => {
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", placeMenu, true);
    };
  }, [isOpen, triggerRef]);

  useEffect(() => {
    if (!isOpen) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [isOpen, triggerRef]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={`Acciones de ${taskTitle}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onMouseDown={(event) => { if (isOpen) event.preventDefault(); }}
        onClick={() => {
          if (isOpen) return closeMenu(true);
          initialItem.current = 0;
          setIsOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            initialItem.current = event.key === "ArrowUp" ? 1 : 0;
            setIsOpen(true);
          }
        }}
        className="inline-flex min-h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-current hover:bg-black/10 focus-visible:outline-current disabled:opacity-40"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg>
      </button>
      {isOpen && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`Acciones de ${taskTitle}`}
          style={position}
          onMouseDown={(event) => event.preventDefault()}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) closeMenu(); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { event.preventDefault(); closeMenu(true); }
            if (event.key === "Tab") closeMenu(true);
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
              event.preventDefault();
              const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=menuitem]"));
              const current = items.indexOf(document.activeElement as HTMLButtonElement);
              const index = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
              items[index]?.focus();
            }
          }}
          className="fixed z-50 w-44 max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-line bg-surface p-1 text-ink"
        >
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => { closeMenu(); onEdit(); }} className="flex min-h-11 w-full items-center rounded-lg px-3 text-start text-sm font-semibold hover:bg-canvas focus:bg-canvas">Editar</button>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => { closeMenu(true); onDelete(); }} className="flex min-h-11 w-full items-center rounded-lg px-3 text-start text-sm font-semibold text-danger hover:bg-canvas focus:bg-canvas">Eliminar</button>
        </div>, document.body,
      )}
    </>
  );
}
