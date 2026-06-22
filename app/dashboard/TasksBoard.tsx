"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Task,
  fetchPersonalTasks,
  updateTaskStatus,
  createTask,
  deleteTask,
} from "@/lib/services/taskService";
import TaskCard from "./TaskCard";
import styles from "./TasksBoard.module.css";

type StatusType = "todo" | "processing" | "done";

// Valid state transitions (from spec)
const VALID_TRANSITIONS: Record<StatusType, StatusType[]> = {
  todo: ["processing"],
  processing: ["done", "todo"],
  done: ["processing"],
};

export default function TasksBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  // Drag state (desktop)
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<StatusType | null>(null);
  const [isDragValid, setIsDragValid] = useState(false);

  // Touch drag state (mobile)
  const touchStateRef = useRef<{
    taskId: string | null;
    startX: number;
    startY: number;
    isDragging: boolean;
    ghostEl: HTMLDivElement | null;
    currentColumn: StatusType | null;
  }>({ taskId: null, startX: 0, startY: 0, isDragging: false, ghostEl: null, currentColumn: null });

  const boardRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Map<StatusType, HTMLDivElement>>(new Map());

  // Create task form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetchPersonalTasks(1, 100);
      setTasks(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách task");
      console.error("Error loading tasks:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // ── Optimistic status change (instant UI update) ──
  const handleStatusChange = useCallback(async (taskId: string, newStatus: StatusType) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    // Validate transition
    if (!VALID_TRANSITIONS[task.executionStatus]?.includes(newStatus)) {
      setError(`Không thể chuyển từ "${getStatusLabel(task.executionStatus)}" sang "${getStatusLabel(newStatus)}"`);
      return;
    }

    const previousStatus = task.executionStatus;

    // ✅ OPTIMISTIC: update UI IMMEDIATELY
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, executionStatus: newStatus } : t))
    );
    setUpdatingTaskId(taskId);
    setError(null);

    try {
      // Call API in background
      await updateTaskStatus(taskId, newStatus);
    } catch (err) {
      // ❌ ROLLBACK on failure
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, executionStatus: previousStatus } : t))
      );
      setError(err instanceof Error ? err.message : "Không thể cập nhật trạng thái");
    } finally {
      setUpdatingTaskId(null);
    }
  }, [tasks]);

  // ── Desktop Drag & Drop handlers ──
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", taskId);

    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-task-id="${taskId}"]`) as HTMLElement;
      if (el && styles.dragging) el.classList.add(styles.dragging);
    });
  };

  const handleDragEnd = () => {
    if (draggedTaskId) {
      const el = document.querySelector(`[data-task-id="${draggedTaskId}"]`) as HTMLElement;
      if (el && styles.dragging) el.classList.remove(styles.dragging);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setIsDragValid(false);
  };

  const handleDragOver = (e: React.DragEvent, columnStatus: StatusType) => {
    e.preventDefault();
    if (!draggedTaskId) return;

    const task = tasks.find((t) => t.id === draggedTaskId);
    if (!task) return;

    const isValid = VALID_TRANSITIONS[task.executionStatus]?.includes(columnStatus) ?? false;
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
    handleStatusChange(taskId, columnStatus);
  };

  // ── Mobile Touch handlers ──
  const getColumnAtPoint = (x: number, y: number): StatusType | null => {
    const columns: StatusType[] = ["todo", "processing", "done"];
    for (const status of columns) {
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

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;

    const state = touchStateRef.current;
    if (!state.taskId) return;

    const dx = Math.abs(touch.clientX - state.startX);
    const dy = Math.abs(touch.clientY - state.startY);

    // Start dragging after 10px movement
    if (!state.isDragging && (dx > 10 || dy > 10)) {
      state.isDragging = true;

      // Prevent page scroll while dragging
      e.preventDefault();

      // Create ghost element
      const taskEl = document.querySelector(`[data-task-id="${state.taskId}"]`) as HTMLElement;
      if (taskEl) {
        taskEl.style.opacity = "0.4";
        taskEl.style.transform = "scale(0.95)";

        const ghost = document.createElement("div");
        ghost.style.cssText = `
          position: fixed;
          pointer-events: none;
          z-index: 9999;
          width: ${taskEl.offsetWidth}px;
          opacity: 0.9;
          transform: rotate(3deg) scale(1.05);
          transition: transform 0.1s;
          box-shadow: 0 20px 50px rgba(0,0,0,0.2);
          border-radius: 16px;
          overflow: hidden;
        `;
        ghost.innerHTML = taskEl.innerHTML;
        ghost.style.background = "#fff";
        document.body.appendChild(ghost);
        state.ghostEl = ghost;
      }

      setDraggedTaskId(state.taskId);
    }

    if (state.isDragging) {
      e.preventDefault();

      // Move ghost
      if (state.ghostEl) {
        state.ghostEl.style.left = `${touch.clientX - 40}px`;
        state.ghostEl.style.top = `${touch.clientY - 30}px`;
      }

      // Detect column under finger
      const colStatus = getColumnAtPoint(touch.clientX, touch.clientY);
      if (colStatus !== state.currentColumn) {
        state.currentColumn = colStatus;

        if (colStatus && state.taskId) {
          const task = tasks.find((t) => t.id === state.taskId);
          if (task) {
            const isValid = VALID_TRANSITIONS[task.executionStatus]?.includes(colStatus) ?? false;
            setDragOverColumn(colStatus);
            setIsDragValid(isValid);
          }
        } else {
          setDragOverColumn(null);
          setIsDragValid(false);
        }
      }
    }
  }, [tasks]);

  const handleTouchEnd = useCallback(() => {
    const state = touchStateRef.current;

    // Cleanup ghost
    if (state.ghostEl) {
      state.ghostEl.remove();
      state.ghostEl = null;
    }

    // Restore original card
    if (state.taskId) {
      const taskEl = document.querySelector(`[data-task-id="${state.taskId}"]`) as HTMLElement;
      if (taskEl) {
        taskEl.style.opacity = "";
        taskEl.style.transform = "";
      }
    }

    // Drop into column
    if (state.isDragging && state.taskId && state.currentColumn) {
      handleStatusChange(state.taskId, state.currentColumn);
    }

    // Reset
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setIsDragValid(false);
    touchStateRef.current = {
      taskId: null, startX: 0, startY: 0,
      isDragging: false, ghostEl: null, currentColumn: null,
    };
  }, [handleStatusChange]);

  // ── Create task ──
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      setIsCreating(true);
      setError(null);
      const created = await createTask({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
      });

      setTasks((prev) => [created, ...prev]);
      setNewTitle("");
      setNewDescription("");
      setShowCreateForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo task");
    } finally {
      setIsCreating(false);
    }
  };

  // ── Delete task ──
  const handleDelete = async (taskId: string) => {
    try {
      setUpdatingTaskId(taskId);
      setError(null);
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa task");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const todoTasks = tasks.filter((t) => t.executionStatus === "todo");
  const processingTasks = tasks.filter((t) => t.executionStatus === "processing");
  const doneTasks = tasks.filter((t) => t.executionStatus === "done");

  const columns: { status: StatusType; label: string; icon: string; tasks: Task[] }[] = [
    { status: "todo", label: "Cần làm", icon: "📋", tasks: todoTasks },
    { status: "processing", label: "Đang làm", icon: "⚙️", tasks: processingTasks },
    { status: "done", label: "Hoàn thành", icon: "✅", tasks: doneTasks },
  ];

  return (
    <div className={styles.board}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1>My Tasks</h1>
          <p>Kéo thả task giữa các cột để thay đổi trạng thái</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={loadTasks} className={styles.refreshBtn} title="Làm mới">
            ↻
          </button>
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className={styles.createBtn}
          >
            + Tạo task mới
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className={styles.errorAlert}>
          <span>{error}</span>
          <button onClick={() => setError(null)} className={styles.dismissBtn}>✕</button>
        </div>
      )}

      {/* Create form modal */}
      {showCreateForm && (
        <div className={styles.createFormOverlay} onClick={() => setShowCreateForm(false)}>
          <form
            className={styles.createForm}
            onSubmit={handleCreateTask}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Tạo task mới</h3>
            <input
              type="text"
              placeholder="Tiêu đề task *"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={styles.input}
              autoFocus
              required
              maxLength={255}
            />
            <textarea
              placeholder="Mô tả (tùy chọn)"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className={styles.textarea}
              rows={3}
            />
            <div className={styles.formActions}>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className={styles.cancelBtn}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isCreating || !newTitle.trim()}
                className={styles.submitBtn}
              >
                {isCreating ? "Đang tạo..." : "Tạo task"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Kanban board with drag & drop */}
      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>Đang tải tasks...</p>
        </div>
      ) : (
        <div className={styles.boardContainer} ref={boardRef}>
          {columns.map((col) => (
            <div
              key={col.status}
              ref={(el) => { if (el) columnRefs.current.set(col.status, el); }}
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
              <div className={`${styles.columnHeader} ${styles[`column_${col.status}`]}`}>
                <h2>{col.icon} {col.label}</h2>
                <span className={styles.count}>{col.tasks.length}</span>
              </div>

              <div className={styles.cardsList}>
                {col.tasks.length === 0 ? (
                  <div className={styles.emptyState}>
                    <span className={styles.emptyIcon}>
                      {col.status === "todo" ? "📝" : col.status === "processing" ? "🚀" : "🎯"}
                    </span>
                    <p>
                      {col.status === "todo"
                        ? "Chưa có task nào"
                        : col.status === "processing"
                        ? "Chưa có task đang xử lý"
                        : "Chưa có task hoàn thành"}
                    </p>
                    {col.status === "todo" && (
                      <button
                        className={styles.emptyAction}
                        onClick={() => setShowCreateForm(true)}
                      >
                        + Tạo task đầu tiên
                      </button>
                    )}
                  </div>
                ) : (
                  col.tasks.map((task) => (
                    <div
                      key={task.id}
                      data-task-id={task.id}
                      draggable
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
                  ))
                )}

                {/* Drop hint when dragging over empty area */}
                {draggedTaskId && dragOverColumn === col.status && isDragValid && (
                  <div className={styles.dropHint}>
                    Thả vào đây để chuyển sang &ldquo;{col.label}&rdquo;
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Stats footer */}
      {!loading && (
        <div className={styles.statsBar}>
          <span>Tổng: <strong>{tasks.length}</strong></span>
          <span>Cần làm: <strong>{todoTasks.length}</strong></span>
          <span>Đang làm: <strong>{processingTasks.length}</strong></span>
          <span>Hoàn thành: <strong>{doneTasks.length}</strong></span>
        </div>
      )}
    </div>
  );
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "todo": return "Cần làm";
    case "processing": return "Đang làm";
    case "done": return "Hoàn thành";
    default: return status;
  }
}
