"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import { StatusIcon } from "@/components/StatusBadge";
import {
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type SessionUser,
  type TaskDTO,
  type TaskStatus,
} from "@/lib/validators";

interface TaskBoardProps {
  user: SessionUser;
}

export function TaskBoard({ user }: TaskBoardProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create task modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  // Drag-and-drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState("⌘K");

  useEffect(() => {
    const isMac =
      typeof navigator !== "undefined" &&
      /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
    setShortcutLabel(isMac ? "⌘K" : "Ctrl+K");
  }, []);

  // Global keyboard shortcut (Cmd+K / Ctrl+K) to open New Task modal, Esc to close
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsModalOpen(true);
        setFormError(null);
      } else if (e.key === "Escape" && isModalOpen) {
        setIsModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen]);

  useEffect(() => {
    if (isModalOpen) {
      const timer = setTimeout(() => titleInputRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
  }, [isModalOpen]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/tasks", { cache: "no-store" });
      if (response.status === 401) {
        router.push("/login");
        router.refresh();
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setLoadError(data.error ?? "Failed to load tasks.");
        return;
      }
      setTasks(data.tasks ?? []);
    } catch {
      setLoadError("Network error while loading tasks.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("Task title is required.");
      return;
    }

    setCreating(true);
    setFormError(null);

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmedTitle, status }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFormError(data.error ?? "Could not create task.");
        return;
      }

      setTasks((prev) => [data.task as TaskDTO, ...prev]);
      setTitle("");
      setStatus("TODO");
      setIsModalOpen(false);
    } catch {
      setFormError("Network error while creating task.");
    } finally {
      setCreating(false);
    }
  }

  async function handleMoveTask(taskId: string, newStatus: TaskStatus) {
    const current = tasks.find((t) => t.id === taskId);
    if (!current || current.status === newStatus) return;

    setUpdatingTaskId(taskId);
    setLoadError(null);

    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, status: newStatus } : task
      )
    );

    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setTasks(previousTasks);
        setLoadError(data.error ?? "Failed to update task status.");
        return;
      }

      setTasks((prev) =>
        prev.map((task) => (task.id === taskId ? (data.task as TaskDTO) : task))
      );
    } catch {
      setTasks(previousTasks);
      setLoadError("Network error while updating task status.");
    } finally {
      setUpdatingTaskId(null);
    }
  }

  function onDragStart(event: DragEvent<HTMLDivElement>, taskId: string) {
    setDraggedTaskId(taskId);
    event.dataTransfer.setData("text/plain", taskId);
    event.dataTransfer.effectAllowed = "move";
  }

  function onDragEnd() {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  }

  function onDragOverColumn(
    event: DragEvent<HTMLDivElement>,
    columnStatus: TaskStatus
  ) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverColumn !== columnStatus) {
      setDragOverColumn(columnStatus);
    }
  }

  function onDropColumn(
    event: DragEvent<HTMLDivElement>,
    targetStatus: TaskStatus
  ) {
    event.preventDefault();
    const taskId =
      event.dataTransfer.getData("text/plain") || draggedTaskId;
    setDragOverColumn(null);
    setDraggedTaskId(null);
    if (taskId) {
      handleMoveTask(taskId, targetStatus);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  const tasksByStatus = TASK_STATUSES.reduce(
    (acc, colStatus) => {
      acc[colStatus] = tasks.filter((t) => t.status === colStatus);
      return acc;
    },
    { TODO: [], IN_PROGRESS: [], DONE: [] } as Record<TaskStatus, TaskDTO[]>
  );

  return (
    <div className="min-h-screen bg-white text-[#09090b]">
      {/* Top Bar — Company Logo + Single Primary CTA + Quiet Sign Out */}
      <header className="border-b border-[#e4e4e7] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Image
              src="/company-logo.png"
              alt="Digitally Next"
              width={136}
              height={42}
              priority
              className="h-7 w-auto shrink-0 object-contain"
            />
            <span className="h-4 w-px bg-[#e4e4e7]" aria-hidden="true" />
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#09090b]">
                Task Board
              </h1>
              <span className="hidden text-[12px] text-[#71717a] sm:inline">
                · {user.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setIsModalOpen(true);
              }}
              className="clarity-transition inline-flex h-8 cursor-pointer items-center gap-2 rounded-[6px] bg-[#09090b] px-3 text-[13px] font-medium text-white hover:bg-[#27272a]"
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path
                  d="M8 3.25V12.75M3.25 8H12.75"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>New task</span>
              <kbd className="hidden rounded-[3px] border border-white/20 bg-white/10 px-1.5 py-0.5 text-[11px] font-normal leading-none text-white/80 sm:inline-block">
                {shortcutLabel}
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="clarity-transition inline-flex h-8 cursor-pointer items-center rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b] disabled:opacity-60"
            >
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <p className="text-[13px] text-[#71717a]">
            Drag and drop tasks across columns to update their status.
          </p>
          <span className="text-[12px] font-medium tabular-nums text-[#71717a]">
            {loading ? "Loading..." : `${tasks.length} total`}
          </span>
        </div>

        {loadError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] text-red-700"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={fetchTasks}
              className="cursor-pointer font-medium underline hover:text-red-800"
            >
              Retry
            </button>
          </div>
        )}

        {/* 3-Column Kanban Board */}
        <section
          aria-label="Kanban Board"
          className="grid grid-cols-1 gap-3 md:grid-cols-3"
        >
          {TASK_STATUSES.map((colStatus) => {
            const columnTasks = tasksByStatus[colStatus];
            const isDragOver = dragOverColumn === colStatus;

            return (
              <div
                key={colStatus}
                onDragOver={(e) => onDragOverColumn(e, colStatus)}
                onDragLeave={() => {
                  if (dragOverColumn === colStatus) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={(e) => onDropColumn(e, colStatus)}
                className={`clarity-transition flex min-h-[420px] flex-col gap-2 rounded-xl border p-3 ${
                  isDragOver
                    ? "border-[#71717a] bg-[#f4f4f5]"
                    : "border-[#e4e4e7] bg-[#fafafa]"
                }`}
              >
                {/* Column Header (32px height, left icon + title, right tabular count) */}
                <div className="flex h-8 min-h-8 items-center justify-between px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[#71717a]">
                      <StatusIcon status={colStatus} />
                    </span>
                    <h2 className="truncate text-[13px] font-semibold tracking-[0.01rem] text-[#09090b]">
                      {TASK_STATUS_LABELS[colStatus]}
                    </h2>
                  </div>
                  <span className="text-[13px] font-medium tabular-nums text-[#71717a]">
                    {loading ? "–" : columnTasks.length}
                  </span>
                </div>

                {/* Cards container */}
                <div className="flex flex-1 flex-col gap-2">
                  {loading ? (
                    <>
                      <div className="h-[74px] animate-pulse rounded-xl border border-[#e5e5e3] bg-white" />
                      <div className="h-[74px] animate-pulse rounded-xl border border-[#e5e5e3] bg-white" />
                    </>
                  ) : columnTasks.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[#e4e4e7] px-4 py-8 text-center">
                      <p className="text-[12px] text-[#a1a1aa]">
                        {isDragOver
                          ? `Drop to move to ${TASK_STATUS_LABELS[colStatus]}`
                          : "No tasks"}
                      </p>
                    </div>
                  ) : (
                    columnTasks.map((task) => {
                      const isDragging = draggedTaskId === task.id;
                      const isUpdating = updatingTaskId === task.id;

                      return (
                        <div
                          key={task.id}
                          draggable={!isUpdating}
                          onDragStart={(e) => onDragStart(e, task.id)}
                          onDragEnd={onDragEnd}
                          className={`clarity-transition cursor-grab rounded-xl border border-[#e5e5e3] bg-white p-4 active:cursor-grabbing ${
                            isDragging
                              ? "bg-[#e4e4e7] opacity-45"
                              : "hover:bg-[#fafaf9]"
                          } ${isUpdating ? "opacity-70" : ""}`}
                        >
                          <p className="text-[13px] font-medium leading-snug text-[#09090b]">
                            {task.title}
                          </p>
                          <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-[#71717a]">
                            <span className="inline-flex items-center gap-1.5">
                              <StatusIcon
                                status={task.status}
                                className="h-3.5 w-3.5"
                              />
                              <span>{TASK_STATUS_LABELS[task.status]}</span>
                            </span>
                            <span className="tabular-nums text-[#a1a1aa]">
                              {new Date(task.updatedAt).toLocaleDateString(
                                undefined,
                                {
                                  month: "short",
                                  day: "numeric",
                                }
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {/* Single Primary Action Modal: Create Task */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-title"
            className="clarity-modal-enter w-full max-w-md rounded-xl border border-[#e4e4e7] bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e4e7] pb-3">
              <h2
                id="create-task-title"
                className="text-[14px] font-semibold text-[#09090b]"
              >
                Create new task
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="clarity-transition inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[4px] text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="task-title"
                  className="mb-1.5 block text-[13px] font-medium text-[#09090b]"
                >
                  Task title
                </label>
                <input
                  ref={titleInputRef}
                  id="task-title"
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Review API authentication flow"
                  className="clarity-transition block h-9 w-full rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#09090b] placeholder:text-[#a1a1aa] focus:border-[#09090b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="task-status"
                  className="mb-1.5 block text-[13px] font-medium text-[#09090b]"
                >
                  Column
                </label>
                <select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="clarity-transition block h-9 w-full rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] text-[#09090b] focus:border-[#09090b] focus:outline-none"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              {formError && (
                <p role="alert" className="text-[12px] text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="clarity-transition h-8 cursor-pointer rounded-[6px] border border-[#e4e4e7] bg-white px-3 text-[13px] font-medium text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="clarity-transition h-8 cursor-pointer rounded-[6px] bg-[#09090b] px-3.5 text-[13px] font-medium text-white hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creating ? "Creating..." : "Create task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
