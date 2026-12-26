import LoadError from "../components/ui/LoadError";
import axios from "axios";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";

import { createTask, deleteTask, fetchBoard, moveTask, updateTask } from "../api/kanban";
import KanbanTaskActions from "../components/KanbanTaskActions";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import type { KanbanBoard, KanbanColumn, KanbanTask } from "../types";

const smallInputClass = "min-h-11 rounded-lg border border-muted bg-surface px-3 py-2 text-base text-ink placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const DEFAULT_TASK_COLOR = "#e2e8f0";
const moveButtonClass = "inline-flex min-h-9 w-9 shrink-0 items-center justify-center rounded-md border border-current hover:bg-black/10 focus-visible:outline-current disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

function taskForeground(background: string): string {
  const channels = [1, 3, 5].map((offset) => {
    const channel = parseInt(background.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return luminance > 0.179 ? "#000000" : "#ffffff";
}

function MoveIcon({ direction }: { direction: MoveDirection }) {
  const paths = { prev: "m14 7-5 5 5 5", up: "m7 14 5-5 5 5", down: "m7 10 5 5 5-5", next: "m10 7 5 5-5 5" };
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={paths[direction]} /></svg>;
}

function apiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err) && typeof err.response?.data?.detail === "string") return err.response.data.detail;
  return fallback;
}

function buildMoveAnnouncement(board: KanbanBoard, taskId: number, taskTitle: string): string {
  for (const column of board.columns) {
    const tasksInOrder = [...column.tasks].sort((a, b) => a.position - b.position);
    const index = tasksInOrder.findIndex((task) => task.id === taskId);
    if (index !== -1) {
      return `"${taskTitle}" movida a ${column.name}, posición ${index + 1} de ${tasksInOrder.length}`;
    }
  }
  return `"${taskTitle}" movida`;
}

interface DraggedTaskPayload {
  taskId: number;
  taskTitle: string;
  sourceColumnId: number;
}

function parseDraggedTask(event: DragEvent<HTMLElement>): DraggedTaskPayload | null {
  const raw = event.dataTransfer.getData("application/json");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DraggedTaskPayload;
  } catch {
    return null;
  }
}

interface DropSlotProps {
  slotKey: string;
  isActive: boolean;
  onSlotDragOver: () => void;
  onSlotDragLeave: () => void;
  onSlotDrop: (event: DragEvent<HTMLDivElement>) => void;
}

function DropSlot({ slotKey, isActive, onSlotDragOver, onSlotDragLeave, onSlotDrop }: DropSlotProps) {
  return (
    <div
      data-testid={`drop-slot-${slotKey}`}
      onDragOver={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onSlotDragOver();
      }}
      onDragLeave={(event) => {
        event.stopPropagation();
        onSlotDragLeave();
      }}
      onDrop={(event) => {
        event.stopPropagation();
        onSlotDrop(event);
      }}
      className={`h-2 rounded-full transition-colors ${isActive ? "bg-accent" : "bg-transparent"}`}
    />
  );
}

interface MoveTargetColumn {
  id: number;
  name: string;
  taskCount: number;
}

const MOVE_DIRECTIONS = ["prev", "up", "down", "next"] as const;
type MoveDirection = (typeof MOVE_DIRECTIONS)[number];

interface TaskCardProps {
  task: KanbanTask;
  taskIndex: number;
  totalTasksInColumn: number;
  allColumns: MoveTargetColumn[];
  onBoardChange: (board: KanbanBoard) => void;
  onTaskMoved: (board: KanbanBoard, taskId: number, taskTitle: string) => void;
  onBeforeCrossColumnMove: (taskId: number, direction: MoveDirection) => void;
  registerMoveButtonRef: (taskId: number, direction: MoveDirection, el: HTMLButtonElement | null) => void;
}

function TaskCard({
  task,
  taskIndex,
  totalTasksInColumn,
  allColumns,
  onBoardChange,
  onTaskMoved,
  onBeforeCrossColumnMove,
  registerMoveButtonRef,
}: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [color, setColor] = useState(task.background_color);
  const [error, setError] = useState<string | null>(null);

  const actionsRef = useRef<HTMLButtonElement>(null);
  const editTitleRef = useRef<HTMLInputElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (isEditing) editTitleRef.current?.focus();
    else if (wasEditing.current) actionsRef.current?.focus();
    wasEditing.current = isEditing;
  }, [isEditing]);

  const columnIndex = allColumns.findIndex((column) => column.id === task.column_id);
  const isFirstColumn = columnIndex <= 0;
  const isLastColumn = columnIndex === -1 || columnIndex >= allColumns.length - 1;
  const isFirstInColumn = taskIndex <= 0;
  const isLastInColumn = taskIndex >= totalTasksInColumn - 1;

  function handleDragStart(event: DragEvent<HTMLDivElement>) {
    const payload: DraggedTaskPayload = { taskId: task.id, taskTitle: task.title, sourceColumnId: task.column_id };
    event.dataTransfer.setData("application/json", JSON.stringify(payload));
    event.dataTransfer.effectAllowed = "move";
  }

  async function handleMoveToAdjacentColumn(direction: "prev" | "next") {
    const destination = allColumns[direction === "prev" ? columnIndex - 1 : columnIndex + 1];
    if (!destination) return;
    onBeforeCrossColumnMove(task.id, direction);
    try {
      const board = await moveTask(task.id, { column_id: destination.id, position: destination.taskCount });
      onTaskMoved(board, task.id, task.title);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo mover la tarea"));
    }
  }

  async function handleReorderWithinColumn(direction: "up" | "down") {
    const targetPosition = direction === "up" ? taskIndex - 1 : taskIndex + 1;
    if (targetPosition < 0 || targetPosition >= totalTasksInColumn) return;
    try {
      const board = await moveTask(task.id, { column_id: task.column_id, position: targetPosition });
      onTaskMoved(board, task.id, task.title);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo mover la tarea"));
    }
  }

  function cancelEdit() {
    setIsEditing(false);
    setTitle(task.title);
    setDescription(task.description ?? "");
    setColor(task.background_color);
    setError(null);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    try {
      const board = await updateTask(task.id, {
        title: title.trim(),
        description: description.trim() ? description.trim() : null,
        background_color: color,
      });
      onBoardChange(board);
      setIsEditing(false);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo actualizar la tarea"));
    }
  }

  async function handleDelete() {
    try {
      await deleteTask(task.id);
      const board = await fetchBoard();
      document.getElementById(`kanban-add-${task.column_id}`)?.focus();
      onBoardChange(board);
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo eliminar la tarea"));
    }
  }

  return (
    <div
      draggable={!isEditing}
      onDragStart={handleDragStart}
      data-testid={`task-${task.id}`}
      style={{ backgroundColor: isEditing ? "var(--surface)" : task.background_color, color: isEditing ? "var(--ink)" : taskForeground(task.background_color) }}
      className="min-w-0 cursor-grab rounded-xl p-4 active:cursor-grabbing"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words pt-2 text-base font-semibold leading-snug [overflow-wrap:anywhere]">{task.title}</h3>
        <KanbanTaskActions taskTitle={task.title} triggerRef={actionsRef} disabled={isEditing} onEdit={() => setIsEditing(true)} onDelete={handleDelete} />
      </div>
      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-2">
          <Field
            ref={editTitleRef}
            label="Título de la tarea"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className={`w-full ${smallInputClass}`}
            aria-label="Título de la tarea"
          />
          <label htmlFor={`task-description-${task.id}`} className="block text-sm font-semibold">Descripción de la tarea</label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            id={`task-description-${task.id}`}
            placeholder="Descripción (opcional)"
            className={`w-full ${smallInputClass}`}
          />
          <Field
            label="Color de la tarea"
            className="!p-1"
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            aria-label="Color de la tarea"
          />
          {error && <p role="alert" className="text-sm">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Guardar</Button>
            <Button variant="secondary" onClick={cancelEdit}>Cancelar</Button>
          </div>
        </form>
      ) : (
        <>
          {task.description && <p className="mb-4 whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">{task.description}</p>}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mover tarea">
            <button
              type="button"
              ref={(el) => registerMoveButtonRef(task.id, "prev", el)}
              onClick={() => handleMoveToAdjacentColumn("prev")}
              disabled={isFirstColumn}
              aria-label="Mover a la columna anterior"
              className={moveButtonClass}
            >
              <MoveIcon direction="prev" />
            </button>
            <button
              type="button"
              ref={(el) => registerMoveButtonRef(task.id, "up", el)}
              onClick={() => handleReorderWithinColumn("up")}
              disabled={isFirstInColumn}
              aria-label="Subir"
              className={moveButtonClass}
            >
              <MoveIcon direction="up" />
            </button>
            <button
              type="button"
              ref={(el) => registerMoveButtonRef(task.id, "down", el)}
              onClick={() => handleReorderWithinColumn("down")}
              disabled={isLastInColumn}
              aria-label="Bajar"
              className={moveButtonClass}
            >
              <MoveIcon direction="down" />
            </button>
            <button
              type="button"
              ref={(el) => registerMoveButtonRef(task.id, "next", el)}
              onClick={() => handleMoveToAdjacentColumn("next")}
              disabled={isLastColumn}
              aria-label="Mover a la columna siguiente"
              className={moveButtonClass}
            >
              <MoveIcon direction="next" />
            </button>
          </div>
          {error && <p role="alert" className="mt-3 text-sm font-medium">{error}</p>}
        </>
      )}
    </div>
  );
}

interface AddTaskFormProps {
  columnId: number;
  nextPosition: number;
  onBoardChange: (board: KanbanBoard) => void;
}

function AddTaskForm({ columnId, nextPosition, onBoardChange }: AddTaskFormProps) {
  const [title, setTitle] = useState("");
  const [color, setColor] = useState(DEFAULT_TASK_COLOR);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    try {
      const board = await createTask({
        column_id: columnId,
        position: nextPosition,
        title: title.trim(),
        background_color: color,
      });
      onBoardChange(board);
      setTitle("");
      setColor(DEFAULT_TASK_COLOR);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, "No se pudo crear la tarea"));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-line pt-4">
      <Field
        id={`kanban-add-${columnId}`}
        label="Nueva tarea"
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Nueva tarea"
        aria-label="Título de la nueva tarea"
      />
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-end gap-3">
        <Field
          label="Color"
          className="!p-1"
          type="color"
          value={color}
          onChange={(event) => setColor(event.target.value)}
          aria-label="Color de la nueva tarea"
        />
        <Button type="submit" variant="secondary" className="flex-1">Añadir</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </form>
  );
}

interface KanbanColumnViewProps {
  column: KanbanColumn;
  allColumns: MoveTargetColumn[];
  onBoardChange: (board: KanbanBoard) => void;
  onTaskMoved: (board: KanbanBoard, taskId: number, taskTitle: string) => void;
  onBeforeCrossColumnMove: (taskId: number, direction: MoveDirection) => void;
  registerMoveButtonRef: (taskId: number, direction: MoveDirection, el: HTMLButtonElement | null) => void;
  dragOverColumnId: number | null;
  setDragOverColumnId: (id: number | null) => void;
  dragOverSlotKey: string | null;
  setDragOverSlotKey: (key: string | null) => void;
}

function KanbanColumnView({
  column,
  allColumns,
  onBoardChange,
  onTaskMoved,
  onBeforeCrossColumnMove,
  registerMoveButtonRef,
  dragOverColumnId,
  setDragOverColumnId,
  dragOverSlotKey,
  setDragOverSlotKey,
}: KanbanColumnViewProps) {
  const [moveError, setMoveError] = useState<string | null>(null);

  function destinationPosition(rawIndex: number, sourceColumnId: number, draggedTaskId: number): number {
    if (sourceColumnId !== column.id) return rawIndex;
    const draggedIndex = column.tasks.findIndex((task) => task.id === draggedTaskId);
    if (draggedIndex === -1) return rawIndex;
    return rawIndex > draggedIndex ? rawIndex - 1 : rawIndex;
  }

  function dropAtIndex(rawIndex: number, event: DragEvent<HTMLElement>) {
    event.preventDefault();
    const dragged = parseDraggedTask(event);
    setDragOverColumnId(null);
    setDragOverSlotKey(null);
    if (!dragged) return;
    const position = destinationPosition(rawIndex, dragged.sourceColumnId, dragged.taskId);
    moveTask(dragged.taskId, { column_id: column.id, position })
      .then((board) => {
        onTaskMoved(board, dragged.taskId, dragged.taskTitle);
        setMoveError(null);
      })
      .catch((err) => setMoveError(apiErrorMessage(err, "No se pudo mover la tarea")));
  }

  return (
    <section
      data-testid={`column-${column.key}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragOverColumnId(column.id);
      }}
      onDragLeave={() => setDragOverColumnId(dragOverColumnId === column.id ? null : dragOverColumnId)}
      onDrop={(event) => dropAtIndex(column.tasks.length, event)}
      aria-label={column.name}
      className={`min-w-0 border-t-2 pt-4 transition-colors ${dragOverColumnId === column.id ? "border-accent bg-accent-soft" : "border-line"}`}
    >
      <h2 className="mb-3 flex items-center justify-between gap-3 text-base font-semibold text-ink">
        <span>{column.name}</span>
        <span aria-label={`${column.tasks.length} tareas`} className="text-sm tabular-nums text-muted">{column.tasks.length}</span>
      </h2>
      <div className="flex flex-col gap-2">
        <DropSlot
          slotKey={`${column.id}:0`}
          isActive={dragOverSlotKey === `${column.id}:0`}
          onSlotDragOver={() => setDragOverSlotKey(`${column.id}:0`)}
          onSlotDragLeave={() => setDragOverSlotKey(null)}
          onSlotDrop={(event) => dropAtIndex(0, event)}
        />
        {column.tasks.map((task, index) => (
          <div key={task.id} className="flex flex-col gap-2">
            <TaskCard
              task={task}
              taskIndex={index}
              totalTasksInColumn={column.tasks.length}
              allColumns={allColumns}
              onBoardChange={onBoardChange}
              onTaskMoved={onTaskMoved}
              onBeforeCrossColumnMove={onBeforeCrossColumnMove}
              registerMoveButtonRef={registerMoveButtonRef}
            />
            <DropSlot
              slotKey={`${column.id}:${index + 1}`}
              isActive={dragOverSlotKey === `${column.id}:${index + 1}`}
              onSlotDragOver={() => setDragOverSlotKey(`${column.id}:${index + 1}`)}
              onSlotDragLeave={() => setDragOverSlotKey(null)}
              onSlotDrop={(event) => dropAtIndex(index + 1, event)}
            />
          </div>
        ))}
      </div>
      {column.tasks.length === 0 && <p className="py-6 text-sm leading-relaxed text-muted">Sin tareas. Añade una o mueve una desde otra columna.</p>}
      {moveError && <p role="alert" className="mt-2 text-sm text-danger">{moveError}</p>}
      <AddTaskForm columnId={column.id} nextPosition={column.tasks.length} onBoardChange={onBoardChange} />
    </section>
  );
}

export default function KanbanPage() {
  const [board, setBoard] = useState<KanbanBoard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<number | null>(null);
  const [dragOverSlotKey, setDragOverSlotKey] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [pendingFocus, setPendingFocus] = useState<{ taskId: number; direction: MoveDirection } | null>(null);
  const moveButtonRefs = useRef(new Map<string, HTMLButtonElement>());

  function loadData() {
    setIsLoading(true);
    fetchBoard()
      .then((data) => {
        setBoard(data);
        setLoadError(null);
      })
      .catch((err) => setLoadError(apiErrorMessage(err, "No se pudo cargar el tablero")))
      .finally(() => setIsLoading(false));
  }

  useEffect(loadData, []);

  useEffect(() => {
    if (!pendingFocus) return;
    const { taskId, direction } = pendingFocus;
    const candidateDirections = [direction, ...MOVE_DIRECTIONS.filter((candidate) => candidate !== direction)];
    for (const candidate of candidateDirections) {
      const button = moveButtonRefs.current.get(`${taskId}:${candidate}`);
      if (button && !button.disabled) {
        button.focus();
        break;
      }
    }
    setPendingFocus(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  function handleTaskMoved(newBoard: KanbanBoard, taskId: number, taskTitle: string) {
    setBoard(newBoard);
    setAnnouncement(buildMoveAnnouncement(newBoard, taskId, taskTitle));
  }

  function registerMoveButtonRef(taskId: number, direction: MoveDirection, el: HTMLButtonElement | null) {
    const key = `${taskId}:${direction}`;
    if (el) {
      moveButtonRefs.current.set(key, el);
    } else {
      moveButtonRefs.current.delete(key);
    }
  }

  const columns = board ? [...board.columns].sort((a, b) => a.position - b.position) : [];
  const allColumns: MoveTargetColumn[] = columns.map((column) => ({ id: column.id, name: column.name, taskCount: column.tasks.length }));

  return (
    <div className="space-y-6 pb-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Kanban</h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted">Arrastra las tareas o usa las flechas de cada una para moverlas.</p>
      </header>

      <div role="status" aria-live="polite" className="sr-only">{announcement}</div>

      <section aria-label="Tablero" aria-busy={isLoading}>
        {isLoading ? (
          <p role="status" className="text-muted">Cargando tablero…</p>
        ) : loadError ? (
          <LoadError message={loadError} onRetry={loadData} />
        ) : (
          <>
            <p className="sr-only">
              Usa Tab para recorrer los controles y Enter para activarlos. Las flechas izquierda y derecha cambian de columna; arriba y abajo cambian el orden.
            </p>
            <div className="grid grid-cols-1 items-start gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {columns.map((column) => (
                <KanbanColumnView
                  key={column.id}
                  column={column}
                  allColumns={allColumns}
                  onBoardChange={setBoard}
                  onTaskMoved={handleTaskMoved}
                  onBeforeCrossColumnMove={(taskId, direction) => setPendingFocus({ taskId, direction })}
                  registerMoveButtonRef={registerMoveButtonRef}
                  dragOverColumnId={dragOverColumnId}
                  setDragOverColumnId={setDragOverColumnId}
                  dragOverSlotKey={dragOverSlotKey}
                  setDragOverSlotKey={setDragOverSlotKey}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
