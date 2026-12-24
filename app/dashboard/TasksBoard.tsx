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

const TAB_CONFIG: { status: StatusType; label: string; dotColor: string }[] = [
  { status: "todo", label: "Cần làm", dotColor: "#64748b" },
  { status: "processing", label: "Đang thực hiện", dotColor: "#0284c7" },
  { status: "done", label: "Hoàn thành", dotColor: "#059669" },
];

export default function TasksBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  // Mobile tab state
  const [activeTab, setActiveTab] = useState<StatusType>("todo");
  const [isMobile, setIsMobile] = useState(false);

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

  // Mobile drop zone state
  const [showDropZones, setShowDropZones] = useState(false);
  const [hoverDropZone, setHoverDropZone] = useState<StatusType | null>(null);
  const dropZoneRefs = useRef<Map<StatusType, HTMLDivElement>>(new Map());

  const boardRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Map<StatusType, HTMLDivElement>>(new Map());

  // Create task form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newStartDate, setNewStartDate] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Detect mobile (aligned with 768px BottomNav & App Shell breakpoint)
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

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

  // ── Optimistic status change ──
  const handleStatusChange = useCallback(async (taskId: string, newStatus: StatusType) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (!VALID_TRANSITIONS[task.executionStatus]?.includes(newStatus)) {
      setError(`Không thể chuyển từ "${getStatusLabel(task.executionStatus)}" sang "${getStatusLabel(newStatus)}"`);
      return;
    }

    const previousStatus = task.executionStatus;

    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, executionStatus: newStatus } : t))
    );
    setUpdatingTaskId(taskId);
    setError(null);

    try {
      await updateTaskStatus(taskId, newStatus);
    } catch (err) {
      // Rollback
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, executionStatus: previousStatus } : t))
      );
      setError(err instanceof Error ? err.message : "Không thể cập nhật trạng thái");
    } finally {
      setUpdatingTaskId(null);
    }
  }, [tasks]);

  // ── Desktop Drag & Drop ──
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

  // ── Mobile Touch ──
  const getDropZoneAtPoint = (x: number, y: number): StatusType | null => {
    // Check mobile drop zones first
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
    // Desktop: check columns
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
      taskId, startX: touch.clientX, startY: touch.clientY,
      isDragging: false, ghostEl: null, currentColumn: null,
    };
  };

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    const state = touchStateRef.current;
    if (!state.taskId) return;

    const dx = Math.abs(touch.clientX - state.startX);
    const dy = Math.abs(touch.clientY - state.startY);

    if (!state.isDragging && (dx > 10 || dy > 10)) {
      state.isDragging = true;
      e.preventDefault();
      const taskEl = document.querySelector(`[data-task-id="${state.taskId}"]`) as HTMLElement;
      if (taskEl) {
        taskEl.style.opacity = "0.4";
        taskEl.style.transform = "scale(0.95)";
        const ghost = document.createElement("div");
        ghost.style.cssText = `
          position: fixed; pointer-events: none; z-index: 9999;
          width: ${Math.min(taskEl.offsetWidth, 200)}px; opacity: 0.9;
          transform: rotate(3deg) scale(1.05); box-shadow: 0 20px 50px rgba(0,0,0,0.2);
          border-radius: 14px; overflow: hidden; background: #fff;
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, isMobile]);

  const handleTouchEnd = useCallback(() => {
    const state = touchStateRef.current;
    if (state.ghostEl) { state.ghostEl.remove(); state.ghostEl = null; }
    if (state.taskId) {
      const taskEl = document.querySelector(`[data-task-id="${state.taskId}"]`) as HTMLElement;
      if (taskEl) { taskEl.style.opacity = ""; taskEl.style.transform = ""; }
    }
    if (state.isDragging && state.taskId && state.currentColumn) {
      handleStatusChange(state.taskId, state.currentColumn);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setIsDragValid(false);
    setShowDropZones(false);
    setHoverDropZone(null);
    touchStateRef.current = { taskId: null, startX: 0, startY: 0, isDragging: false, ghostEl: null, currentColumn: null };
  }, [handleStatusChange]);

  // ── Create task ──
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    if (newStartDate && newDueDate && newDueDate < newStartDate) {
      setError("Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu");
      return;
    }
    try {
      setIsCreating(true);
      setError(null);
      const created = await createTask({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        startDate: newStartDate ? new Date(`${newStartDate}T00:00:00`).toISOString() : undefined,
        dueDate: newDueDate ? new Date(`${newDueDate}T23:59:59`).toISOString() : undefined,
      });
      setTasks((prev) => [created, ...prev]);
      setNewTitle("");
      setNewDescription("");
      setNewStartDate("");
      setNewDueDate("");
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

  const tasksByStatus: Record<StatusType, Task[]> = {
    todo: todoTasks,
    processing: processingTasks,
    done: doneTasks,
  };

  const columns: { status: StatusType; label: string; dotColor: string; tasks: Task[] }[] = [
    { status: "todo", label: "Cần làm", dotColor: "#64748b", tasks: todoTasks },
    { status: "processing", label: "Đang thực hiện", dotColor: "#0284c7", tasks: processingTasks },
    { status: "done", label: "Hoàn thành", dotColor: "#059669", tasks: doneTasks },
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
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <line x1="8" y1="8" x2="16" y2="8" />
            <line x1="8" y1="12" x2="16" y2="12" />
            <line x1="8" y1="16" x2="12" y2="16" />
          </svg>
        ) : status === "processing" ? (
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 15" />
          </svg>
        ) : (
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        )}
      </span>
      <p>
        {status === "todo"
          ? "Chưa có công việc cần làm"
          : status === "processing"
          ? "Chưa có công việc đang thực hiện"
          : "Chưa có công việc hoàn thành"}
      </p>
      {status === "todo" && (
        <button type="button" className={styles.emptyAction} onClick={() => setShowCreateForm(true)}>
          + Tạo công việc đầu tiên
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
            <h1>Công việc cá nhân</h1>
            {!loading && tasks.length > 0 && (
              <span className={styles.headerCount}>{tasks.length}</span>
            )}
          </div>
          <p>Theo dõi tiến độ công việc hằng ngày theo từng trạng thái</p>
        </div>
        {/* Desktop & Tablet: header buttons */}
        <div className={styles.headerActions}>
          <button type="button" onClick={loadTasks} className={styles.refreshBtn} title="Làm mới danh sách" aria-label="Làm mới danh sách">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
          </button>
          <button type="button" onClick={() => setShowCreateForm(!showCreateForm)} className={styles.createBtn}>
            + Tạo công việc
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
          <form className={styles.createForm} onSubmit={handleCreateTask} onClick={(e) => e.stopPropagation()}>
            <h3>Tạo công việc cá nhân</h3>
            <input
              type="text" placeholder="Tiêu đề công việc *" value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={styles.input} autoFocus required maxLength={255}
            />
            <textarea
              placeholder="Mô tả chi tiết (tùy chọn)" value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className={styles.textarea} rows={3}
            />
            <div
              style={{
                padding: "12px",
                borderRadius: 10,
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#0F172A", display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0D9488" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  Khung lịch trình (tùy chọn)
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
                      border: "1px solid #CBD5E1",
                      background: "#FFFFFF",
                      color: "#334155",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    +3 ngày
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
                      border: "1px solid #CBD5E1",
                      background: "#FFFFFF",
                      color: "#334155",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    +7 ngày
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
                        border: "1px solid #FECACA",
                        background: "#FEF2F2",
                        color: "#DC2626",
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Xóa
                    </button>
                  )}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: "#475569" }}>
                    Ngày bắt đầu
                  </label>
                  <input
                    type="date"
                    value={newStartDate}
                    max={newDueDate || undefined}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className={styles.input}
                  />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: "#475569" }}>
                    Ngày kết thúc (Deadline)
                  </label>
                  <input
                    type="date"
                    value={newDueDate}
                    min={newStartDate || undefined}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className={styles.input}
                  />
                </div>
              </div>
            </div>
            <div className={styles.formActions}>
              <button type="button" onClick={() => setShowCreateForm(false)} className={styles.cancelBtn}>Hủy</button>
              <button type="submit" disabled={isCreating || !newTitle.trim()} className={styles.submitBtn}>
                {isCreating ? "Đang tạo..." : "Tạo công việc"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>Đang tải danh sách công việc...</p>
        </div>
      ) : isMobile ? (
        /* ═══ MOBILE: Tab Layout ═══ */
        <>
          {/* Drop zones overlay (visible when dragging) */}
          {showDropZones && draggedTaskId && (
            <div className={styles.dropZonesOverlay}>
              {TAB_CONFIG.map((tab) => {
                const draggedTask = tasks.find((t) => t.id === draggedTaskId);
                const isValid = draggedTask
                  ? VALID_TRANSITIONS[draggedTask.executionStatus]?.includes(tab.status) ?? false
                  : false;
                const isCurrentStatus = draggedTask?.executionStatus === tab.status;
                const isHovered = hoverDropZone === tab.status;

                return (
                  <div
                    key={tab.status}
                    ref={(el) => { if (el) dropZoneRefs.current.set(tab.status, el); }}
                    className={`${styles.dropZone} ${
                      isCurrentStatus ? styles.dropZoneCurrent
                        : isHovered && isValid ? styles.dropZoneValid
                        : isHovered && !isValid ? styles.dropZoneInvalid
                        : isValid ? styles.dropZoneAvailable
                        : styles.dropZoneDisabled
                    }`}
                  >
                    <span className={styles.dropZoneDot} style={{ backgroundColor: tab.dotColor }} />
                    <span className={styles.dropZoneLabel}>{tab.label}</span>
                    {isCurrentStatus && <span className={styles.dropZoneHint}>Hiện tại</span>}
                    {isHovered && isValid && <span className={styles.dropZoneHint}>Thả vào đây</span>}
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab bar */}
          <div className={styles.tabBar}>
            {TAB_CONFIG.map((tab) => (
              <button
                key={tab.status}
                type="button"
                className={`${styles.tab} ${activeTab === tab.status ? styles.tabActive : ""}`}
                onClick={() => setActiveTab(tab.status)}
              >
                <span className={styles.tabDot} style={{ backgroundColor: activeTab === tab.status ? "#ffffff" : tab.dotColor }} />
                <span className={styles.tabLabel}>{tab.label}</span>
                <span className={styles.tabBadge}>{tasksByStatus[tab.status].length}</span>
              </button>
            ))}
          </div>

          {/* Active tab content */}
          <div className={styles.mobileContent}>
            {tasksByStatus[activeTab].length === 0
              ? renderEmptyState(activeTab)
              : tasksByStatus[activeTab].map(renderTaskCard)
            }
          </div>

          {/* FAB */}
          <button className={styles.fab} onClick={() => setShowCreateForm(true)} title="Tạo công việc mới" aria-label="Tạo công việc mới">
            <span>+</span>
          </button>
        </>
      ) : (
        /* ═══ DESKTOP: 3-Column Grid ═══ */
        <div className={styles.boardContainer} ref={boardRef}>
          {columns.map((col) => (
            <div
              key={col.status}
              ref={(el) => { if (el) columnRefs.current.set(col.status, el); }}
              className={`${styles.column} ${
                dragOverColumn === col.status
                  ? isDragValid ? styles.dropTargetValid : styles.dropTargetInvalid
                  : ""
              }`}
              onDragOver={(e) => handleDragOver(e, col.status)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.status)}
            >
              <div className={`${styles.columnHeader} ${styles[`column_${col.status}`]}`}>
                <h2>
                  <span className={styles.columnDot} style={{ backgroundColor: col.dotColor }} />
                  {col.label}
                </h2>
                <span className={styles.count}>{col.tasks.length}</span>
              </div>
              <div className={styles.cardsList}>
                {col.tasks.length === 0
                  ? renderEmptyState(col.status)
                  : col.tasks.map(renderTaskCard)
                }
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
    </div>
  );
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "todo": return "Cần làm";
    case "processing": return "Đang thực hiện";
    case "done": return "Hoàn thành";
    default: return status;
  }
}
