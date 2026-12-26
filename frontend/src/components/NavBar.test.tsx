import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../context/ThemeContext";
import Layout from "./Layout";

const { logout } = vi.hoisted(() => ({ logout: vi.fn() }));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { email: "user@example.com" }, logout }),
}));

function CurrentRoute() {
  return <p data-testid="route">{useLocation().pathname}</p>;
}

function renderLayout(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <Layout><h1>Contenido</h1><CurrentRoute /></Layout>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe("navigation foundations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem("theme", "dark");
  });

  it("exposes a skip link to the focusable main landmark before navigation", () => {
    renderLayout();
    const skip = screen.getByRole("link", { name: "Saltar al contenido" });
    const main = screen.getByRole("main");
    expect(screen.getAllByRole("link")[0]).toBe(skip);
    expect(skip).toHaveAttribute("href", `#${main.id}`);
    expect(main).toHaveAttribute("tabindex", "-1");
    fireEvent.click(skip);
    expect(main).toHaveFocus();
  });

  it("connects the mobile disclosure and restores trigger focus on Escape", () => {
    renderLayout();
    expect(screen.queryByRole("navigation", { name: "Navegación principal móvil" })).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "Abrir menú" });
    fireEvent.click(trigger);
    const mobile = screen.getByRole("navigation", { name: "Navegación principal móvil" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls", mobile.id);
    const firstLink = within(mobile).getByRole("link", { name: "Panel" });
    firstLink.focus();
    fireEvent.keyDown(firstLink, { key: "Escape" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Navegación principal móvil" })).not.toBeInTheDocument();
  });

  it("preserves all existing routes and marks only the current route", () => {
    renderLayout("/habits");
    const navigation = screen.getByRole("navigation", { name: "Navegación principal" });
    const expected = [["Panel", "/"], ["Concentración", "/focus"], ["Entrenamientos", "/workouts"], ["Kanban", "/kanban"], ["Hábitos", "/habits"]];
    for (const [label, href] of expected) {
      expect(within(navigation).getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
    expect(within(navigation).getByRole("link", { name: "Hábitos" })).toHaveAttribute("aria-current", "page");
    expect(within(navigation).getByRole("link", { name: "Panel" })).not.toHaveAttribute("aria-current");
  });

  it("closes mobile navigation after selection and focuses the new content", () => {
    renderLayout();
    fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    const navigation = screen.getByRole("navigation", { name: "Navegación principal móvil" });
    fireEvent.click(within(navigation).getByRole("link", { name: "Hábitos" }));
    expect(screen.getByTestId("route")).toHaveTextContent("/habits");
    expect(screen.queryByRole("navigation", { name: "Navegación principal móvil" })).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("keeps account, theme switching and logout actions available", () => {
    renderLayout();
    expect(screen.getByText("user@example.com")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cambiar tema" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.getByTestId("route")).toHaveTextContent("/login");
  });
});
