import { forwardRef, useId, type InputHTMLAttributes } from "react";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({
  label, hint, error, id, className = "", type = "text", "aria-describedby": describedBy, "aria-invalid": invalid, ...props
}, ref) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const description = [describedBy, hint && `${fieldId}-hint`, error && `${fieldId}-error`].filter(Boolean).join(" ") || undefined;

  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={fieldId} className="block text-sm font-semibold text-ink">{label}</label>
      <input
        {...props}
        ref={ref}
        id={fieldId}
        type={type}
        aria-invalid={error ? true : invalid}
        aria-describedby={description}
        className={`min-h-11 w-full rounded-lg border border-muted bg-surface px-3 py-2 text-base text-ink caret-accent placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 ${type === "color" ? "max-w-20 cursor-pointer p-1" : ""} ${className}`}
      />
      {hint && <p id={`${fieldId}-hint`} className="text-sm text-muted">{hint}</p>}
      {error && <p id={`${fieldId}-error`} className="text-sm font-medium text-ink">{error}</p>}
    </div>
  );
});

export default Field;
