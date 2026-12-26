import axios from "axios";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { register } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import AccessLayout from "../components/AccessLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await register(email, password, fullName);
      await login(email, password);
      navigate("/");
    } catch (err) {
      const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
      setError(typeof detail === "string" ? detail : "No se pudo completar el registro");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccessLayout
      title="Crear cuenta"
      description="Empieza a registrar tu productividad y entrenamiento"
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-accent underline decoration-1 underline-offset-4">
            Inicia sesión
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="mt-8 space-y-5" aria-label="Crear cuenta">
        <Field
          label="Nombre completo"
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          hint="Opcional."
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label="Contraseña"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="Mínimo 8 caracteres."
        />
        {error && <p role="alert" className="rounded-lg border border-danger p-3 text-sm font-medium text-danger">{error}</p>}
        <Button type="submit" isLoading={isSubmitting} className="w-full">
          {isSubmitting ? "Creando cuenta…" : "Registrarse"}
        </Button>
        <p role="status" className="sr-only">{isSubmitting ? "Creando cuenta…" : ""}</p>
      </form>
    </AccessLayout>
  );
}
