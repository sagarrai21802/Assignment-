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

  // Collapsible sidebar state
  const [sidebarExpanded, setSidebarExpanded] = useState(true);

  // Create task modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Drag-and-drop state (silky smooth, zero flicker)
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);
  const draggedTaskIdRef = useRef<string | null>(null);
  const dragRafRef = useRef<number | null>(null);

  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState("⌘K");

  useEffect(() => {
    const isMac =
      typeof navigator !== "undefined" &&
      /Mac|iPod|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
    setShortcutLabel(isMac ? "⌘K" : "Ctrl+K");
  }, []);

  // Keyboard shortcuts: Cmd+K / Ctrl+K opens New Task, Esc closes dropdown/modal
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setFormError(null);
        setIsModalOpen(true);
      } else if (e.key === "Escape") {
        if (dropdownOpen) {
          setDropdownOpen(false);
        } else if (isModalOpen) {
          setIsModalOpen(false);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, dropdownOpen]);

  // Close custom dropdown when clicking outside
  useEffect(() => {
    if (!dropdownOpen) return;
    function onMouseDown(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [dropdownOpen]);

  useEffect(() => {
    if (isModalOpen) {
      const timer = setTimeout(() => titleInputRef.current?.focus(), 30);
      return () => clearTimeout(timer);
    } else {
      setDropdownOpen(false);
    }
  }, [isModalOpen]);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, []);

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
      setDropdownOpen(false);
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

  // Defer visual dragging class with rAF so the browser snapshots a crisp drag ghost without stutter
  function onDragStart(event: DragEvent<HTMLDivElement>, taskId: string) {
    draggedTaskIdRef.current = taskId;
    event.dataTransfer.setData("text/plain", taskId);
    event.dataTransfer.effectAllowed = "move";
    dragRafRef.current = requestAnimationFrame(() => {
      setDraggedTaskId(taskId);
    });
  }

  function onDragEnd() {
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    draggedTaskIdRef.current = null;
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

  function onDragLeaveColumn(
    event: DragEvent<HTMLDivElement>,
    columnStatus: TaskStatus
  ) {
    // Only clear when actually leaving the column container (prevents child-element flicker)
    if (
      dragOverColumn === columnStatus &&
      !event.currentTarget.contains(event.relatedTarget as Node | null)
    ) {
      setDragOverColumn(null);
    }
  }

  function onDropColumn(
    event: DragEvent<HTMLDivElement>,
    targetStatus: TaskStatus
  ) {
    event.preventDefault();
    const taskId =
      event.dataTransfer.getData("text/plain") || draggedTaskIdRef.current;
    draggedTaskIdRef.current = null;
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

  const initials = (user.name || user.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex min-h-screen bg-white text-[#09090b]">
      {/* Collapsible GetClarity-style Sidebar */}
      <aside
        className={`clarity-sidebar sticky top-0 flex h-screen shrink-0 flex-col border-r border-[#e4e4e7] bg-[#fafafa] ${
          sidebarExpanded ? "w-[220px]" : "w-[56px]"
        }`}
      >
        {/* Sidebar Top: Toggle + Logo */}
        <div className="flex h-14 items-center justify-between border-b border-[#e4e4e7] px-3">
          {sidebarExpanded && (
            <div className="min-w-0 overflow-hidden">
              <Image
                src="/company-logo.png"
                alt="Digitally Next"
                width={132}
                height={40}
                priority
                className="h-7 w-auto object-contain"
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarExpanded((prev) => !prev)}
            title={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
            aria-label={sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
            className="clarity-transition inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b]"
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <rect
                x="2"
                y="2.5"
                width="12"
                height="11"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path
                d="M6 2.5V13.5"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
          </button>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 p-2" aria-label="Primary">
          <div
            className={`flex h-8 items-center gap-2 rounded-[4px] bg-[#f4f4f5] px-2 text-[13px] font-normal text-[#09090b] ${
              sidebarExpanded ? "justify-start" : "justify-center"
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className="h-4 w-4 shrink-0 text-[#09090b]"
              aria-hidden="true"
            >
              <rect
                x="2"
                y="2.5"
                width="3.2"
                height="11"
                rx="0.75"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <rect
                x="6.4"
                y="2.5"
                width="3.2"
                height="7.5"
                rx="0.75"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <rect
                x="10.8"
                y="2.5"
                width="3.2"
                height="9.5"
                rx="0.75"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
            {sidebarExpanded && <span className="truncate">Board</span>}
          </div>
        </nav>

        {/* Sidebar Bottom: User Name + Sign Out Icon (single row with hover tooltip) */}
        <div className="border-t border-[#e4e4e7] p-2">
          <div
            className={`flex items-center gap-2 rounded-[8px] px-1.5 py-1 ${
              sidebarExpanded ? "justify-between" : "justify-center"
            }`}
          >
            {sidebarExpanded && (
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-[#e4e4e7] bg-white text-[11px] font-normal text-[#09090b]">
                  {initials}
                </span>
                <span className="truncate text-[13px] font-normal text-[#09090b]">
                  {user.name}
                </span>
              </div>
            )}

            <div className="group relative shrink-0">
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Sign out"
                title="Sign out"
                className="clarity-transition inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loggingOut ? (
                  <span className="clarity-spinner" aria-hidden="true" />
                ) : (
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M6 2.5H3.5C2.95 2.5 2.5 2.95 2.5 3.5V12.5C2.5 13.05 2.95 13.5 3.5 13.5H6"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M10.5 5L13.5 8L10.5 11M6.5 8H13"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-[#09090b] px-2 py-1 text-[11px] font-normal text-white opacity-0 transition-opacity duration-100 group-hover:opacity-100"
              >
                {loggingOut ? "Signing out..." : "Sign out"}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Top Bar: Single Primary CTA only (logo lives in sidebar) */}
        <header className="flex h-14 items-center justify-end border-b border-[#e4e4e7] bg-white px-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="clarity-transition inline-flex h-8 cursor-pointer items-center gap-2 rounded-[7px] bg-[#09090b] px-3 text-[13px] font-normal text-white hover:bg-[#27272a]"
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
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
            <span>New task</span>
            <kbd className="hidden rounded-[3px] border border-white/20 bg-white/10 px-1.5 py-0.5 text-[11px] font-normal leading-none text-white/80 sm:inline-block">
              {shortcutLabel}
            </kbd>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <p className="text-[13px] font-normal text-[#71717a]">
              Drag and drop tasks across columns to update their status.
            </p>
            <span className="text-[12px] font-normal tabular-nums text-[#71717a]">
              {loading ? "Loading..." : `${tasks.length} total`}
            </span>
          </div>

          {loadError && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-[4px] border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] font-normal text-red-700"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={fetchTasks}
                className="cursor-pointer font-normal underline hover:text-red-800"
              >
                Retry
              </button>
            </div>
          )}

          {/* 3-Column Kanban Board (GetClarity 12px rounded cards & columns) */}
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
                  onDragLeave={(e) => onDragLeaveColumn(e, colStatus)}
                  onDrop={(e) => onDropColumn(e, colStatus)}
                  className={`clarity-transition flex min-h-[440px] flex-col gap-2 rounded-[12px] border p-3 ${
                    isDragOver
                      ? "border-[#71717a] bg-[#f4f4f5]"
                      : "border-[#e4e4e7] bg-[#fafafa]"
                  }`}
                >
                  {/* Column Header (32px height, left icon + title, right tabular count) */}
                  <div className="flex h-8 min-h-8 items-center justify-between px-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[#71717a]">
                        <StatusIcon status={colStatus} />
                      </span>
                      <h2 className="truncate text-[13px] font-normal tracking-[0.01rem] text-[#09090b]">
                        {TASK_STATUS_LABELS[colStatus]}
                      </h2>
                    </div>
                    <span className="text-[13px] font-normal tabular-nums text-[#71717a]">
                      {loading ? "–" : columnTasks.length}
                    </span>
                  </div>

                  {/* Cards container */}
                  <div className="flex flex-1 flex-col gap-2">
                    {loading ? (
                      <>
                        <div className="h-[82px] animate-pulse rounded-[12px] border border-[#e5e5e3] bg-white" />
                        <div className="h-[82px] animate-pulse rounded-[12px] border border-[#e5e5e3] bg-white" />
                      </>
                    ) : columnTasks.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-[12px] border border-dashed border-[#e4e4e7] px-4 py-8 text-center">
                        <p className="text-[12px] font-normal text-[#a1a1aa]">
                          {isDragOver
                            ? `Drop in ${TASK_STATUS_LABELS[colStatus]}`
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
                            className={`clarity-transition select-none cursor-grab rounded-[12px] border border-[#e5e5e3] bg-white p-5 active:cursor-grabbing ${
                              isDragging
                                ? "opacity-45 bg-[#e4e4e7]"
                                : "hover:bg-[#fafaf9]"
                            } ${isUpdating ? "opacity-70" : ""}`}
                          >
                            <p className="text-[13px] font-normal leading-snug text-[#09090b]">
                              {task.title}
                            </p>
                            <div className="mt-3 flex items-center justify-between gap-2 text-[12px] font-normal text-[#71717a]">
                              <span className="inline-flex items-center gap-1.5">
                                {isUpdating ? (
                                  <span
                                    className="clarity-spinner"
                                    style={{ width: 12, height: 12 }}
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <StatusIcon
                                    status={task.status}
                                    className="h-3.5 w-3.5"
                                  />
                                )}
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
      </div>

      {/* Create Task Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-title"
            className="clarity-modal-enter w-full max-w-md rounded-[12px] border border-[#e4e4e7] bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e4e7] pb-3">
              <h2
                id="create-task-title"
                className="text-[14px] font-normal text-[#09090b]"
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

            <form onSubmit={handleCreateTask} className="mt-5 space-y-4">
              <div className="floating-field">
                <input
                  ref={titleInputRef}
                  id="task-title"
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder=" "
                  className="floating-input"
                />
                <label htmlFor="task-title" className="floating-label">
                  Task title
                </label>
              </div>

              {/* Custom Progressive-Expansion Animated Dropdown */}
              <div ref={dropdownRef} className="relative">
                <span className="mb-1.5 block text-[12px] font-normal text-[#71717a]">
                  Column
                </span>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={dropdownOpen}
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="clarity-transition flex h-10 w-full cursor-pointer items-center justify-between rounded-[8px] border border-[#e4e4e7] bg-white px-3 text-[13px] font-normal text-[#09090b] hover:border-[#a1a1aa] focus:border-[#09090b] focus:outline-none"
                >
                  <span className="inline-flex items-center gap-2">
                    <StatusIcon
                      status={status}
                      className="h-3.5 w-3.5 text-[#71717a]"
                    />
                    <span>{TASK_STATUS_LABELS[status]}</span>
                  </span>
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    className={`h-3.5 w-3.5 text-[#71717a] transition-transform duration-150 ${
                      dropdownOpen ? "rotate-180" : "rotate-0"
                    }`}
                    aria-hidden="true"
                  >
                    <path
                      d="M4 6L8 10L12 6"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <div
                  className="clarity-dropdown-shell mt-1 rounded-[8px] border border-[#e4e4e7] bg-white"
                  data-open={dropdownOpen ? "true" : "false"}
                  style={{
                    borderWidth: dropdownOpen ? 1 : 0,
                  }}
                >
                  <div className="clarity-dropdown-inner">
                    <ul role="listbox" aria-label="Select column" className="p-1">
                      {TASK_STATUSES.map((option) => {
                        const selected = option === status;
                        return (
                          <li key={option} role="option" aria-selected={selected}>
                            <button
                              type="button"
                              onClick={() => {
                                setStatus(option);
                                setDropdownOpen(false);
                              }}
                              className={`clarity-transition flex h-8 w-full cursor-pointer items-center justify-between rounded-[4px] px-2.5 text-[13px] font-normal ${
                                selected
                                  ? "bg-[#f4f4f5] text-[#09090b]"
                                  : "text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b]"
                              }`}
                            >
                              <span className="inline-flex items-center gap-2">
                                <StatusIcon
                                  status={option}
                                  className="h-3.5 w-3.5"
                                />
                                <span>{TASK_STATUS_LABELS[option]}</span>
                              </span>
                              {selected && (
                                <svg
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  className="h-3.5 w-3.5 text-[#09090b]"
                                  aria-hidden="true"
                                >
                                  <path
                                    d="M3.5 8.5L6.5 11.5L12.5 4.5"
                                    stroke="currentColor"
                                    strokeWidth="1.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-[12px] font-normal text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="clarity-transition h-8 cursor-pointer rounded-[7px] border border-[#e4e4e7] bg-white px-3 text-[13px] font-normal text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#09090b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="clarity-transition inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-[7px] bg-[#09090b] px-3.5 text-[13px] font-normal text-white hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-75"
                >
                  {creating ? (
                    <>
                      <span className="clarity-spinner" aria-hidden="true" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    "Create task"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
