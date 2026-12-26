import { forwardRef, type ButtonHTMLAttributes } from "react";

const variants = {
  primary: "border-transparent bg-accent text-on-accent [@media(hover:hover)]:hover:brightness-110",
  secondary: "border-line bg-surface text-ink [@media(hover:hover)]:hover:bg-canvas",
  ghost: "border-transparent bg-transparent text-ink [@media(hover:hover)]:hover:bg-canvas",
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  isLoading?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  variant = "primary", isLoading = false, disabled, type = "button", className = "", children, ...props
}, ref) {
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {isLoading && <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 animate-spin motion-reduce:animate-none" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2" strokeDasharray="30 14" /></svg>}
      {children}
    </button>
  );
});

export default Button;
