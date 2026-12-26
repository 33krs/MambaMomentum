import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import AccessLayout from "../components/AccessLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch {
      setError("Email o contraseña incorrectos");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccessLayout
      title="Iniciar sesión"
      description="Inicia sesión para continuar tu progreso"
      footer={
        <>
          ¿No tienes cuenta?{" "}
          <Link to="/register" className="inline-flex min-h-11 items-center font-semibold text-accent underline decoration-1 underline-offset-4">
            Regístrate
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="mt-8 space-y-5" aria-label="Iniciar sesión">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
        />
        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
        />
        {error && <p id="login-error" role="alert" className="rounded-lg border border-danger p-3 text-sm font-medium text-danger">{error}</p>}
        <Button type="submit" isLoading={isSubmitting} className="w-full">
          {isSubmitting ? "Ingresando…" : "Iniciar sesión"}
        </Button>
        <p role="status" className="sr-only">{isSubmitting ? "Ingresando…" : ""}</p>
      </form>
    </AccessLayout>
  );
}
