import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../context/ThemeContext";
import LoginPage from "./LoginPage";
import RegisterPage from "./RegisterPage";

const { login, register } = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn() }));

vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ login }) }));
vi.mock("../api/auth", () => ({ register }));

function renderAccess(path = "/login") {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<h1>Panel</h1>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

function fillCredentials() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "trail@example.com" } });
  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "password123" } });
}

describe("Access pages", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it("labels login fields, supports password managers and preserves required validation", () => {
    renderAccess();

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Iniciar sesión", level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Email")).toBeRequired();
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByLabelText("Contraseña")).toBeRequired();
    expect(screen.getByLabelText("Contraseña")).not.toHaveAttribute("minlength");
    expect(screen.getByRole("link", { name: "Regístrate" })).toHaveAttribute("href", "/register");
  });

  it("keeps login arguments and redirect, announcing the pending state", async () => {
    let completeLogin = () => {};
    login.mockImplementation(() => new Promise<void>((resolve) => { completeLogin = resolve; }));
    renderAccess();
    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(login).toHaveBeenCalledWith("trail@example.com", "password123");
    expect(screen.getByRole("button", { name: "Ingresando…" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Ingresando…");
    await act(async () => { completeLogin(); });
    expect(await screen.findByRole("heading", { name: "Panel" })).toBeInTheDocument();
  });

  it("announces the original login failure and permits retry without clearing fields", async () => {
    login.mockRejectedValueOnce(new Error("Unauthorized"));
    renderAccess();
    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email o contraseña incorrectos");
    expect(screen.getByLabelText("Email")).toHaveValue("trail@example.com");
    expect(screen.getByLabelText("Contraseña")).toHaveValue("password123");
    expect(screen.getByRole("button", { name: "Iniciar sesión" })).toBeEnabled();
  });

  it("labels registration fields and retains the optional name and eight-character password rule", () => {
    renderAccess("/register");

    expect(screen.getByLabelText("Nombre completo")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText("Nombre completo")).not.toBeRequired();
    expect(screen.getByLabelText("Email")).toBeRequired();
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("minlength", "8");
    expect(screen.getByLabelText("Contraseña")).toHaveAccessibleDescription("Mínimo 8 caracteres.");
    expect(screen.getByRole("link", { name: "Inicia sesión" })).toHaveAttribute("href", "/login");
  });

  it("registers before logging in with the original arguments and redirects to the panel", async () => {
    register.mockResolvedValue({});
    login.mockResolvedValue(undefined);
    renderAccess("/register");
    fillCredentials();
    fireEvent.change(screen.getByLabelText("Nombre completo"), { target: { value: "Trail User" } });
    fireEvent.click(screen.getByRole("button", { name: "Registrarse" }));

    expect(register).toHaveBeenCalledWith("trail@example.com", "password123", "Trail User");
    await waitFor(() => expect(login).toHaveBeenCalledWith("trail@example.com", "password123"));
    expect(register.mock.invocationCallOrder[0]).toBeLessThan(login.mock.invocationCallOrder[0]);
    expect(await screen.findByRole("heading", { name: "Panel" })).toBeInTheDocument();
  });

  it.each([
    [{ isAxiosError: true, response: { data: { detail: "El email ya está registrado" } } }, "El email ya está registrado"],
    [new Error("Unavailable"), "No se pudo completar el registro"],
  ])("retains registration error handling without attempting login", async (error, message) => {
    register.mockRejectedValue(error);
    renderAccess("/register");
    fillCredentials();
    fireEvent.click(screen.getByRole("button", { name: "Registrarse" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(login).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Registrarse" })).toBeEnabled();
  });

  it("shares the persisted theme control on both access routes", () => {
    renderAccess();
    fireEvent.click(screen.getByRole("button", { name: "Cambiar a modo claro" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");
    fireEvent.click(screen.getByRole("link", { name: "Regístrate" }));
    expect(screen.getByRole("heading", { name: "Crear cuenta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar a modo oscuro" })).toBeInTheDocument();
  });
});
