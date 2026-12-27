"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Task,
  fetchPersonalTasks,
  updateTaskStatus,
  createTask,
  deleteTask,
} from "@/lib/services/taskService";
import {
  getRealtimeEventType,
  isBoardRealtimeType,
  TMS_REALTIME_EVENT,
} from "@/lib/hooks/useNotificationSocket";
import { useThemeLocale } from "../components/ThemeLocaleContext";
import TaskCard from "./TaskCard";
import styles from "./TasksBoard.module.css";

type StatusType = "todo" | "processing" | "done";

const VALID_TRANSITIONS: Record<StatusType, StatusType[]> = {
  todo: ["processing"],
  processing: ["done", "todo"],
  done: ["processing"],
};

export default function TasksBoard() {
  const { t } = useThemeLocale();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StatusType>("todo");
  const [isMobile, setIsMobile] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<StatusType | null>(null);
  const [isDragValid, setIsDragValid] = useState(false);

  const touchStateRef = useRef<{
    taskId: string | null;
    startX: number;
    startY: number;
    isDragging: boolean;
    ghostEl: HTMLDivElement | null;
    currentColumn: StatusType | null;
  }>({
    taskId: null,
    startX: 0,
    startY: 0,
    isDragging: false,
    ghostEl: null,
    currentColumn: null,
  });

  const [showDropZones, setShowDropZones] = useState(false);
  const [hoverDropZone, setHoverDropZone] = useState<StatusType | null>(null);
  const dropZoneRefs = useRef<Map<StatusType, HTMLDivElement>>(new Map());

  const boardRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Map<StatusType, HTMLDivElement>>(new Map());
  const draggedTaskIdRef = useRef<string | null>(null);
  const updatingTaskIdRef = useRef<string | null>(null);
  const tasksSignatureRef = useRef<string>("");
  const isSyncingRef = useRef(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newStartDate, setNewStartDate] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const getStatusLabel = useCallback(
    (status: string): string => {
      switch (status) {
        case "todo":
          return t("Cần làm", "To Do");
        case "processing":
          return t("Đang thực hiện", "In Progress");
        case "done":
          return t("Hoàn thành", "Completed");
        default:
          return status;
      }
    },
    [t],
  );

  const tabConfig: { status: StatusType; label: string; dotColor: string }[] = [
    { status: "todo", label: t("Cần làm", "To Do"), dotColor: "#64748b" },
    {
      status: "processing",
      label: t("Đang thực hiện", "In Progress"),
      dotColor: "#0284c7",
    },
    { status: "done", label: t("Hoàn thành", "Completed"), dotColor: "#10b981" },
  ];

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const loadTasks = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    try {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      const response = await fetchPersonalTasks(1, 100);
      const list = response.data || [];
      // Drop silent results if a drag/status update started while fetching
      if (silent && (draggedTaskIdRef.current || touchStateRef.current.isDragging || updatingTaskIdRef.current)) {
        return;
      }
      let sig = "";
      try { sig = JSON.stringify(list); } catch { sig = String(Date.now()); }
      if (sig !== tasksSignatureRef.current) {
        tasksSignatureRef.current = sig;
        setTasks(list);
      }
    } catch (err) {
      if (silent) return;
      setError(
        err instanceof Error
          ? err.message
          : t("Không thể tải danh sách công việc", "Unable to load tasks"),
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    draggedTaskIdRef.current = draggedTaskId;
  }, [draggedTaskId]);

  useEffect(() => {
    updatingTaskIdRef.current = updatingTaskId;
  }, [updatingTaskId]);

  /* ── Light realtime sync: visible-tab polling + `tms:realtime` events (skips active drags) ── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const runSilentSync = () => {
      if (document.hidden || isSyncingRef.current) return;
      if (draggedTaskIdRef.current || touchStateRef.current.isDragging || updatingTaskIdRef.current) return;
      isSyncingRef.current = true;
      void loadTasks({ silent: true }).finally(() => {
        isSyncingRef.current = false;
      });
    };
    const interval = setInterval(runSilentSync, 6000);
    const onVisibility = () => {
      if (!document.hidden) runSilentSync();
    };
    const onRealtime = (evt: Event) => {
      if (isBoardRealtimeType(getRealtimeEventType((evt as CustomEvent).detail))) {
        runSilentSync();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(TMS_REALTIME_EVENT, onRealtime);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(TMS_REALTIME_EVENT, onRealtime);
    };
  }, [loadTasks]);

  const handleStatusChange = useCallback(
    async (taskId: string, newStatus: StatusType) => {
      const task = tasks.find((tk) => tk.id === taskId);
      if (!task) return;

      if (!VALID_TRANSITIONS[task.executionStatus]?.includes(newStatus)) {
        setError(
          t(
            `Không thể chuyển từ "${getStatusLabel(task.executionStatus)}" sang "${getStatusLabel(newStatus)}"`,
            `Cannot move directly from "${getStatusLabel(task.executionStatus)}" to "${getStatusLabel(newStatus)}"`,
          ),
        );
        return;
      }

      const previousStatus = task.executionStatus;
      setTasks((prev) =>
        prev.map((tk) =>
          tk.id === taskId ? { ...tk, executionStatus: newStatus } : tk,
        ),
      );
      setUpdatingTaskId(taskId);
      setError(null);

      try {
        await updateTaskStatus(taskId, newStatus);
      } catch (err) {
        setTasks((prev) =>
          prev.map((tk) =>
            tk.id === taskId ? { ...tk, executionStatus: previousStatus } : tk,
          ),
        );
        setError(
          err instanceof Error
            ? err.message
            : t("Không thể cập nhật trạng thái", "Unable to update status"),
        );
      } finally {
        setUpdatingTaskId(null);
      }
    },
    [tasks, getStatusLabel, t],
  );

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", taskId);
    requestAnimationFrame(() => {
      const el = document.querySelector(
        `[data-task-id="${taskId}"]`,
      ) as HTMLElement;
      if (el && styles.dragging) el.classList.add(styles.dragging);
    });
  };

  const handleDragEnd = () => {
    if (draggedTaskId) {
      const el = document.querySelector(
        `[data-task-id="${draggedTaskId}"]`,
      ) as HTMLElement;
      if (el && styles.dragging) el.classList.remove(styles.dragging);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setIsDragValid(false);
  };

  const handleDragOver = (e: React.DragEvent, columnStatus: StatusType) => {
    e.preventDefault();
    if (!draggedTaskId) return;
    const task = tasks.find((tk) => tk.id === draggedTaskId);
    if (!task) return;
    const isValid =
      VALID_TRANSITIONS[task.executionStatus]?.includes(columnStatus) ?? false;
    e.dataTransfer.dropEffect = isValid ? "move" : "none";
    setDragOverColumn(columnStatus);
    setIsDragValid(isValid);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    const relatedTarget = e.relatedTarget as HTMLElement;
    const currentTarget = e.currentTarget as HTMLElement;
    if (!currentTarget.contains(relatedTarget)) {
      setDragOverColumn(null);
      setIsDragValid(false);
    }
  };

  const handleDrop = (e: React.DragEvent, columnStatus: StatusType) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;
    setDragOverColumn(null);
    setIsDragValid(false);
    void handleStatusChange(taskId, columnStatus);
  };

  const getDropZoneAtPoint = (x: number, y: number): StatusType | null => {
    if (isMobile) {
      const zones: StatusType[] = ["todo", "processing", "done"];
      for (const status of zones) {
        const zoneEl = dropZoneRefs.current.get(status);
        if (!zoneEl) continue;
        const rect = zoneEl.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          return status;
        }
      }
      return null;
    }
    const cols: StatusType[] = ["todo", "processing", "done"];
    for (const status of cols) {
      const colEl = columnRefs.current.get(status);
      if (!colEl) continue;
      const rect = colEl.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return status;
      }
    }
    return null;
  };

  const handleTouchStart = (e: React.TouchEvent, taskId: string) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStateRef.current = {
      taskId,
      startX: touch.clientX,
      startY: touch.clientY,
      isDragging: false,
      ghostEl: null,
      currentColumn: null,
    };
  };

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      const state = touchStateRef.current;
      if (!state.taskId) return;

      const dx = Math.abs(touch.clientX - state.startX);
      const dy = Math.abs(touch.clientY - state.startY);

      if (!state.isDragging && (dx > 10 || dy > 10)) {
        state.isDragging = true;
        e.preventDefault();
        const taskEl = document.querySelector(
          `[data-task-id="${state.taskId}"]`,
        ) as HTMLElement;
        if (taskEl) {
          taskEl.style.opacity = "0.4";
          taskEl.style.transform = "scale(0.95)";
          const ghost = document.createElement("div");
          ghost.style.cssText = `
            position: fixed; pointer-events: none; z-index: 9999;
            width: ${Math.min(taskEl.offsetWidth, 200)}px; opacity: 0.92;
            transform: rotate(3deg) scale(1.05); box-shadow: 0 20px 50px rgba(0,0,0,0.3);
            border-radius: 14px; overflow: hidden; background: var(--tms-surface);
          `;
          ghost.innerHTML = taskEl.innerHTML;
          document.body.appendChild(ghost);
          state.ghostEl = ghost;
        }
        setDraggedTaskId(state.taskId);
        if (isMobile) setShowDropZones(true);
      }

      if (state.isDragging) {
        e.preventDefault();
        if (state.ghostEl) {
          state.ghostEl.style.left = `${touch.clientX - 40}px`;
          state.ghostEl.style.top = `${touch.clientY - 30}px`;
        }
        const colStatus = getDropZoneAtPoint(touch.clientX, touch.clientY);
        if (colStatus !== state.currentColumn) {
          state.currentColumn = colStatus;
          setHoverDropZone(colStatus);
          if (colStatus && state.taskId) {
            const task = tasks.find((tk) => tk.id === state.taskId);
            if (task) {
              const isValid =
                VALID_TRANSITIONS[task.executionStatus]?.includes(colStatus) ?? false;
              setDragOverColumn(colStatus);
              setIsDragValid(isValid);
            }
          } else {
            setDragOverColumn(null);
            setIsDragValid(false);
          }
        }
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [tasks, isMobile],
  );

  const handleTouchEnd = useCallback(() => {
    const state = touchStateRef.current;
    if (state.ghostEl) {
      state.ghostEl.remove();
      state.ghostEl = null;
    }
    if (state.taskId) {
      const taskEl = document.querySelector(
        `[data-task-id="${state.taskId}"]`,
      ) as HTMLElement;
      if (taskEl) {
        taskEl.style.opacity = "";
        taskEl.style.transform = "";
      }
    }
    if (state.isDragging && state.taskId && state.currentColumn) {
      void handleStatusChange(state.taskId, state.currentColumn);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setIsDragValid(false);
    setShowDropZones(false);
    setHoverDropZone(null);
    touchStateRef.current = {
      taskId: null,
      startX: 0,
      startY: 0,
      isDragging: false,
      ghostEl: null,
      currentColumn: null,
    };
  }, [handleStatusChange]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (newStartDate && newDueDate && newDueDate < newStartDate) {
      setError(
        t(
          "Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu",
          "End date (deadline) cannot be earlier than start date",
        ),
      );
      return;
    }
    try {
      setIsCreating(true);
      setError(null);
      const created = await createTask({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        startDate: newStartDate
          ? new Date(`${newStartDate}T00:00:00`).toISOString()
          : undefined,
        dueDate: newDueDate
          ? new Date(`${newDueDate}T23:59:59`).toISOString()
          : undefined,
      });
      setTasks((prev) => [created, ...prev]);
      setNewTitle("");
      setNewDescription("");
      setNewStartDate("");
      setNewDueDate("");
      setShowCreateForm(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Không thể tạo công việc", "Unable to create task"),
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (taskId: string) => {
    try {
      setUpdatingTaskId(taskId);
      setError(null);
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((tk) => tk.id !== taskId));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Không thể xóa công việc", "Unable to delete task"),
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const todoTasks = tasks.filter((tk) => tk.executionStatus === "todo");
  const processingTasks = tasks.filter((tk) => tk.executionStatus === "processing");
  const doneTasks = tasks.filter((tk) => tk.executionStatus === "done");

  const tasksByStatus: Record<StatusType, Task[]> = {
    todo: todoTasks,
    processing: processingTasks,
    done: doneTasks,
  };

  const columns: {
    status: StatusType;
    label: string;
    dotColor: string;
    tasks: Task[];
  }[] = [
    { status: "todo", label: t("Cần làm", "To Do"), dotColor: "#64748b", tasks: todoTasks },
    {
      status: "processing",
      label: t("Đang thực hiện", "In Progress"),
      dotColor: "#0284c7",
      tasks: processingTasks,
    },
    { status: "done", label: t("Hoàn thành", "Completed"), dotColor: "#10b981", tasks: doneTasks },
  ];

  const renderTaskCard = (task: Task) => (
    <div
      key={task.id}
      data-task-id={task.id}
      draggable={!isMobile}
      onDragStart={(e) => handleDragStart(e, task.id)}
      onDragEnd={handleDragEnd}
      onTouchStart={(e) => handleTouchStart(e, task.id)}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={styles.draggableWrapper}
    >
      <TaskCard
        task={task}
        onStatusChange={handleStatusChange}
        onDelete={handleDelete}
        isLoading={updatingTaskId === task.id}
      />
    </div>
  );

  const renderEmptyState = (status: StatusType) => (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon} aria-hidden="true">
        {status === "todo" ? (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="12" y2="16" />
          </svg>
        ) : status === "processing" ? (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 15" />
          </svg>
        ) : (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        )}
      </span>
      <p>
        {status === "todo"
          ? t("Chưa có công việc cần làm", "No tasks to do yet")
          : status === "processing"
            ? t("Chưa có công việc đang thực hiện", "No tasks in progress")
            : t("Chưa có công việc hoàn thành", "No completed tasks yet")}
      </p>
      {status === "todo" && (
        <button
          type="button"
          className={styles.emptyAction}
          onClick={() => setShowCreateForm(true)}
        >
          {t("+ Tạo công việc đầu tiên", "+ Create first task")}
        </button>
      )}
    </div>
  );

  return (
    <div className={styles.board}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <div className={styles.titleRow}>
            <h1>{t("Công việc cá nhân", "Personal Tasks")}</h1>
            {!loading && tasks.length > 0 && (
              <span className={styles.headerCount}>{tasks.length}</span>
            )}
          </div>
          <p>
            {t(
              "Theo dõi tiến độ công việc hằng ngày theo từng trạng thái",
              "Track your daily tasks by execution status",
            )}
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            onClick={() => void loadTasks()}
            className={styles.refreshBtn}
            title={t("Làm mới danh sách", "Refresh list")}
            aria-label={t("Làm mới danh sách", "Refresh list")}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm(!showCreateForm)}
            className={styles.createBtn}
          >
            {t("+ Tạo công việc", "+ New Task")}
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.errorAlert}>
          <span>{error}</span>
          <button onClick={() => setError(null)} className={styles.dismissBtn}>
            ✕
          </button>
        </div>
      )}

      {showCreateForm && (
        <div
          className={styles.createFormOverlay}
          onClick={() => setShowCreateForm(false)}
        >
          <form
            className={styles.createForm}
            onSubmit={handleCreateTask}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>{t("Tạo công việc cá nhân", "Create Personal Task")}</h3>
            <input
              type="text"
              placeholder={t("Tiêu đề công việc *", "Task title *")}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={styles.input}
              autoFocus
              required
              maxLength={255}
            />
            <textarea
              placeholder={t("Mô tả chi tiết (tùy chọn)", "Description (optional)")}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className={styles.textarea}
              rows={3}
            />
            <div
              style={{
                padding: "12px",
                marginBottom: "14px",
                borderRadius: 10,
                background: "var(--tms-surface-subtle)",
                border: "1px solid var(--tms-border)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: "var(--tms-text)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--tms-primary)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  {t("Khung lịch trình (tùy chọn)", "Schedule (optional)")}
                </span>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date();
                      const end = new Date(today.getTime() + 3 * 86400000);
                      setNewStartDate(today.toISOString().slice(0, 10));
                      setNewDueDate(end.toISOString().slice(0, 10));
                    }}
                    style={{
                      padding: "2px 7px",
                      borderRadius: 6,
                      border: "1px solid var(--tms-border-strong)",
                      background: "var(--tms-surface)",
                      color: "var(--tms-text-body)",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {t("+3 ngày", "+3 days")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date();
                      const end = new Date(today.getTime() + 7 * 86400000);
                      setNewStartDate(today.toISOString().slice(0, 10));
                      setNewDueDate(end.toISOString().slice(0, 10));
                    }}
                    style={{
                      padding: "2px 7px",
                      borderRadius: 6,
                      border: "1px solid var(--tms-border-strong)",
                      background: "var(--tms-surface)",
                      color: "var(--tms-text-body)",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {t("+7 ngày", "+7 days")}
                  </button>
                  {(newStartDate || newDueDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewStartDate("");
                        setNewDueDate("");
                      }}
                      style={{
                        padding: "2px 7px",
                        borderRadius: 6,
                        border: "1px solid var(--tms-danger-border)",
                        background: "var(--tms-danger-soft)",
                        color: "var(--tms-danger-text)",
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {t("Xóa", "Clear")}
                    </button>
                  )}
                </div>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "var(--tms-text-secondary)",
                    }}
                  >
                    {t("Ngày bắt đầu", "Start Date")}
                  </label>
                  <input
                    type="date"
                    value={newStartDate}
                    max={newDueDate || undefined}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className={styles.input}
                    style={{ marginBottom: 0 }}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "var(--tms-text-secondary)",
                    }}
                  >
                    {t("Ngày kết thúc (Deadline)", "End Date (Deadline)")}
                  </label>
                  <input
                    type="date"
                    value={newDueDate}
                    min={newStartDate || undefined}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className={styles.input}
                    style={{ marginBottom: 0 }}
                  />
                </div>
              </div>
            </div>
            <div className={styles.formActions}>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className={styles.cancelBtn}
              >
                {t("Hủy", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={isCreating || !newTitle.trim()}
                className={styles.submitBtn}
              >
                {isCreating
                  ? t("Đang tạo...", "Creating...")
                  : t("Tạo công việc", "Create Task")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>{t("Đang tải danh sách công việc...", "Loading tasks...")}</p>
        </div>
      ) : isMobile ? (
        <>
          {showDropZones && draggedTaskId && (
            <div className={styles.dropZonesOverlay}>
              {tabConfig.map((tab) => {
                const draggedTask = tasks.find((tk) => tk.id === draggedTaskId);
                const isValid = draggedTask
                  ? VALID_TRANSITIONS[draggedTask.executionStatus]?.includes(
                      tab.status,
                    ) ?? false
                  : false;
                const isCurrentStatus =
                  draggedTask?.executionStatus === tab.status;
                const isHovered = hoverDropZone === tab.status;

                return (
                  <div
                    key={tab.status}
                    ref={(el) => {
                      if (el) dropZoneRefs.current.set(tab.status, el);
                    }}
                    className={`${styles.dropZone} ${
                      isCurrentStatus
                        ? styles.dropZoneCurrent
                        : isHovered && isValid
                          ? styles.dropZoneValid
                          : isHovered && !isValid
                            ? styles.dropZoneInvalid
                            : isValid
                              ? styles.dropZoneAvailable
                              : styles.dropZoneDisabled
                    }`}
                  >
                    <span
                      className={styles.dropZoneDot}
                      style={{ backgroundColor: tab.dotColor }}
                    />
                    <span className={styles.dropZoneLabel}>{tab.label}</span>
                    {isCurrentStatus && (
                      <span className={styles.dropZoneHint}>
                        {t("Hiện tại", "Current")}
                      </span>
                    )}
                    {isHovered && isValid && (
                      <span className={styles.dropZoneHint}>
                        {t("Thả vào đây", "Drop here")}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className={styles.tabBar}>
            {tabConfig.map((tab) => (
              <button
                key={tab.status}
                type="button"
                className={`${styles.tab} ${activeTab === tab.status ? styles.tabActive : ""}`}
                onClick={() => setActiveTab(tab.status)}
              >
                <span
                  className={styles.tabDot}
                  style={{
                    backgroundColor:
                      activeTab === tab.status ? "#ffffff" : tab.dotColor,
                  }}
                />
                <span className={styles.tabLabel}>{tab.label}</span>
                <span className={styles.tabBadge}>
                  {tasksByStatus[tab.status].length}
                </span>
              </button>
            ))}
          </div>

          <div className={styles.mobileContent}>
            {tasksByStatus[activeTab].length === 0
              ? renderEmptyState(activeTab)
              : tasksByStatus[activeTab].map(renderTaskCard)}
          </div>

          <button
            className={styles.fab}
            onClick={() => setShowCreateForm(true)}
            title={t("Tạo công việc mới", "Create new task")}
            aria-label={t("Tạo công việc mới", "Create new task")}
          >
            <span>+</span>
          </button>
        </>
      ) : (
        <div className={styles.boardContainer} ref={boardRef}>
          {columns.map((col) => (
            <div
              key={col.status}
              ref={(el) => {
                if (el) columnRefs.current.set(col.status, el);
              }}
              className={`${styles.column} ${
                dragOverColumn === col.status
                  ? isDragValid
                    ? styles.dropTargetValid
                    : styles.dropTargetInvalid
                  : ""
              }`}
              onDragOver={(e) => handleDragOver(e, col.status)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.status)}
            >
              <div
                className={`${styles.columnHeader} ${styles[`column_${col.status}`]}`}
              >
                <h2>
                  <span
                    className={styles.columnDot}
                    style={{ backgroundColor: col.dotColor }}
                  />
                  {col.label}
                </h2>
                <span className={styles.count}>{col.tasks.length}</span>
              </div>
              <div className={styles.cardsList}>
                {col.tasks.length === 0
                  ? renderEmptyState(col.status)
                  : col.tasks.map(renderTaskCard)}
                {draggedTaskId &&
                  dragOverColumn === col.status &&
                  isDragValid && (
                    <div className={styles.dropHint}>
                      {t(
                        `Thả vào đây để chuyển sang "${col.label}"`,
                        `Drop here to move to "${col.label}"`,
                      )}
                    </div>
                  )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
