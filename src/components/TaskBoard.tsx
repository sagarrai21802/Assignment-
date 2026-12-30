"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/StatusBadge";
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

  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<TaskStatus>("TODO");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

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
    } catch {
      setFormError("Network error while creating task.");
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(taskId: string, newStatus: TaskStatus) {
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

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  const counts = tasks.reduce(
    (acc, task) => {
      acc[task.status] += 1;
      return acc;
    },
    { TODO: 0, IN_PROGRESS: 0, DONE: 0 } as Record<TaskStatus, number>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              TB
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight text-slate-900">
                Task Board
              </h1>
              <p className="text-xs text-slate-500">
                Signed in as {user.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {/* Summary counts */}
        <section className="grid grid-cols-3 gap-3 sm:gap-4">
          {TASK_STATUSES.map((s) => (
            <div
              key={s}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs"
            >
              <p className="text-xs font-medium text-slate-500">
                {TASK_STATUS_LABELS[s]}
              </p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {loading ? "–" : counts[s]}
              </p>
            </div>
          ))}
        </section>

        {/* Create task form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Create a new task
          </h2>
          <form
            onSubmit={handleCreateTask}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="task-title"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Title
              </label>
              <input
                id="task-title"
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Prepare API documentation"
                className="block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:w-44">
              <label
                htmlFor="task-status"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? "Adding..." : "Add task"}
            </button>
          </form>

          {formError && (
            <p role="alert" className="mt-2.5 text-sm text-red-600">
              {formError}
            </p>
          )}
        </section>

        {/* Task list */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold text-slate-900">
              Your tasks
            </h2>
            <span className="text-xs font-medium text-slate-500">
              {loading
                ? "Loading..."
                : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
            </span>
          </div>

          {loadError && (
            <div
              role="alert"
              className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 sm:mx-6"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={fetchTasks}
                className="font-medium underline hover:text-red-800"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3 p-5 sm:p-6">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-slate-700">
                No tasks yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add your first task using the form above to get started.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.map((task) => {
                const isUpdating = updatingTaskId === task.id;
                return (
                  <li
                    key={task.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {task.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <StatusBadge status={task.status} />
                        <span className="text-xs text-slate-400">
                          Updated{" "}
                          {new Date(task.updatedAt).toLocaleDateString(
                            undefined,
                            {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:shrink-0">
                      <label
                        htmlFor={`status-${task.id}`}
                        className="sr-only"
                      >
                        Update status for {task.title}
                      </label>
                      <select
                        id={`status-${task.id}`}
                        value={task.status}
                        disabled={isUpdating}
                        onChange={(e) =>
                          handleStatusChange(
                            task.id,
                            e.target.value as TaskStatus
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {TASK_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
