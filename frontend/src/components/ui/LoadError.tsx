import Button from "./Button";

interface LoadErrorProps {
  message: string;
  onRetry: () => void;
}

export default function LoadError({ message, onRetry }: LoadErrorProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-danger py-2 pl-4">
      <p role="alert" className="min-w-0 break-words text-sm font-medium text-danger">{message}</p>
      <Button variant="secondary" onClick={onRetry}>Reintentar</Button>
    </div>
  );
}
