import { createRef, StrictMode } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import Button from "./Button";
import Dialog from "./Dialog";
import Field from "./Field";

const originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "showModal");
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, "close");

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, writable: true, value() { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, writable: true, value() { this.removeAttribute("open"); } });
});

afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  if (originalShowModal) Object.defineProperty(HTMLDialogElement.prototype, "showModal", originalShowModal);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, "close", originalClose);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

describe("UI controls", () => {
  it("keeps buttons non-submitting by default and unavailable while busy", () => {
    const onClick = vi.fn();
    render(<Button isLoading onClick={onClick}>Guardar cambios</Button>);
    const button = screen.getByRole("button", { name: "Guardar cambios" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("associates field labels, hints and errors with the forwarded input", () => {
    const inputRef = createRef<HTMLInputElement>();
    render(<Field ref={inputRef} label="Nombre" hint="Máximo 120 caracteres" error="Ingresa un nombre" required />);
    const input = screen.getByLabelText("Nombre");
    expect(inputRef.current).toBe(input);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Máximo 120 caracteres Ingresa un nombre");
    expect(input).toBeRequired();
  });
});

describe("Dialog", () => {
  it("uses native modality, focuses its field and restores the trigger on unmount", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const close = vi.spyOn(HTMLDialogElement.prototype, "close");
    const inputRef = createRef<HTMLInputElement>();
    const onClose = vi.fn();
    const { rerender } = render(<Button>Abrir</Button>);
    const trigger = screen.getByRole("button", { name: "Abrir" });
    trigger.focus();
    rerender(<><Button>Abrir</Button><Dialog title="Editar hábito" description="Actualiza el nombre." initialFocusRef={inputRef} onClose={onClose}><Field ref={inputRef} label="Nombre" /></Dialog></>);
    const dialog = screen.getByRole("dialog", { name: "Editar hábito" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(showModal).toHaveBeenCalledOnce();
    expect(dialog).toHaveAccessibleDescription("Actualiza el nombre.");
    expect(within(dialog).getByLabelText("Nombre")).toHaveFocus();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledOnce();
    rerender(<Button>Abrir</Button>);
    expect(close).toHaveBeenCalledOnce();
    expect(trigger).toHaveFocus();
  });

  it("cleans up and reopens the native modal in StrictMode", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const close = vi.spyOn(HTMLDialogElement.prototype, "close");
    render(<StrictMode><Dialog title="Editar hábito" onClose={vi.fn()}><Button>Cancelar</Button></Dialog></StrictMode>);
    expect(showModal).toHaveBeenCalledTimes(2);
    expect(close).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
  });
});
