"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  GroupTask,
  getGroupTasks,
  createGroupTask,
  updateGroupTaskStatus,
  approveGroupTask,
  deleteGroupTask,
  getGroupDetails,
  getUsersByIds,
} from "@/lib/services/groupService";
import { ChatPanel } from "@/app/components/ChatPanel";
import { NotificationBell } from "@/app/components/NotificationBell";
import styles from "./GroupTasksBoard.module.css";

type ColumnType = "todo" | "processing" | "pending" | "done";

// Valid drag transitions: which columns can a card move to?
const VALID_TRANSITIONS: Record<ColumnType, ColumnType[]> = {
  todo: ["processing"],
  processing: ["todo", "pending"],
  pending: ["processing", "done"],
  done: ["processing"],
};

function getUserIdFromCookie(): string | null {
  const cookies = document.cookie.split(";");
  for (const name of ["tms_id_token", "tms_access_token"]) {
    const cookie = cookies.find((c) => c.trim().startsWith(`${name}=`));
    if (!cookie) continue;
    try {
      const token = cookie.split("=").slice(1).join("=");
      const parts = token.split(".");
      if (parts.length >= 2) {
        const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(atob(base64));
        if (payload.sub) return payload.sub;
      }
    } catch { /* ignore */ }
  }
  return null;
}

function getTimeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return "Vừa xong";
  if (diffMins < 60) return `${diffMins} phút trước`;
  if (diffHours < 24) return `${diffHours} giờ trước`;
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}

const COLUMNS: { key: ColumnType; label: string; icon: string }[] = [
  { key: "todo", label: "Cần làm", icon: "📋" },
  { key: "processing", label: "Đang làm", icon: "⚙️" },
  { key: "pending", label: "Chờ duyệt", icon: "⏳" },
  { key: "done", label: "Hoàn thành", icon: "✅" },
];

export default function GroupTasksBoard() {
  const searchParams = useSearchParams();
  const groupId = searchParams.get("groupId") || "";
  const staffId = searchParams.get("staffId") || "";
  const staffNameParam = searchParams.get("staffName") || "";

  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  const [staffName, setStaffName] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);

  // Create form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Reject dialog
  const [rejectTaskId, setRejectTaskId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState("");

  // Mobile tab state
  const [activeTab, setActiveTab] = useState<ColumnType>("todo");
  const [isMobile, setIsMobile] = useState(false);

  // Drag state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ColumnType | null>(null);
  const [isDragValid, setIsDragValid] = useState(false);
  const columnRefs = useRef<Map<ColumnType, HTMLDivElement>>(new Map());
  const tabButtonRefs = useRef<Map<ColumnType, HTMLButtonElement>>(new Map());
  
  // Mobile drag state
  const [touchDraggingTaskId, setTouchDraggingTaskId] = useState<string | null>(null);
  const [touchDragStartPos, setTouchDragStartPos] = useState<{ x: number; y: number } | null>(null);
  const [touchDragCurrentPos, setTouchDragCurrentPos] = useState<{ x: number; y: number } | null>(null);
  const [touchDragOffset, setTouchDragOffset] = useState<{ x: number; y: number } | null>(null);
  const touchDragCardRef = useRef<HTMLDivElement | null>(null);
  
  // Refs for stale closure avoidance in touch handlers
  const touchDraggingTaskIdRef = useRef<string | null>(null);
  const touchDragOffsetRef = useRef<{ x: number; y: number } | null>(null);
  const activeTabRef = useRef<ColumnType>("todo");
  const isOwnerRef = useRef(false);
  const tasksRef = useRef<GroupTask[]>([]);
  const isDragValidRef = useRef(false); // New ref for isDragValid
  
  // Keep refs in sync with state
  useEffect(() => { touchDraggingTaskIdRef.current = touchDraggingTaskId; }, [touchDraggingTaskId]);
  useEffect(() => { touchDragOffsetRef.current = touchDragOffset; }, [touchDragOffset]);
  useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);
  useEffect(() => { isOwnerRef.current = isOwner; }, [isOwner]);
  useEffect(() => { tasksRef.current = tasks; }, [tasks]);
  useEffect(() => { isDragValidRef.current = isDragValid; }, [isDragValid]); // Keep isDragValidRef in sync

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768); // Adjust breakpoint for tablets
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const loadData = useCallback(async (options?: { showLoading?: boolean }) => {
    if (!groupId || !staffId) return;
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setLoading(true);
      setError(null);
      const uid = getUserIdFromCookie();
      setCurrentUserId(uid);

      const [tasksRes, groupRes] = await Promise.all([
        getGroupTasks(groupId),
        getGroupDetails(groupId),
      ]);

      setTasks(tasksRes.data.filter((t: GroupTask) => t.assignedTo === staffId));
      setGroupName(groupRes.name);
      // Prefer server-resolved role because auth cookies are HttpOnly in production
      // and cannot always be decoded from document.cookie on the client.
      setIsOwner(groupRes.myRole === "owner" || groupRes.ownerId === uid);

      // Resolve staff username without Keycloak admin API when possible
      if (staffId === uid) {
        setStaffName("Bạn");
      } else if (staffNameParam) {
        setStaffName(staffNameParam);
      } else {
        // Try to find in group members
        const member = groupRes.members?.find((m) => m.userId === staffId);
        if (member && member.username) {
          setStaffName(member.username);
        } else {
          // Fallback to Keycloak for old users with NULL username in DB
          try {
            const usersMap = await getUsersByIds([staffId]);
            const info = usersMap[staffId];
            setStaffName(info?.displayName || info?.username || staffId.substring(0, 8) + "...");
          } catch {
            setStaffName(staffId.substring(0, 8) + "...");
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải dữ liệu");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [groupId, staffId, staffNameParam]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      // Don't refresh while user is dragging — it would reset the DOM and cancel the drag
      if (document.visibilityState === "visible" && !draggedTaskId) {
        loadData({ showLoading: false });
      }
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [loadData, draggedTaskId]);

  // ── Task column mapping ──
  const getTaskColumn = (task: GroupTask): ColumnType => {
    if (task.executionStatus === "todo") return "todo";
    if (task.executionStatus === "processing") {
      // Rejected tasks are shown in processing column but can be re-submitted
      return "processing";
    }
    if (task.executionStatus === "done" && task.approvalStatus === "pending") return "pending";
    if (task.executionStatus === "done" && task.approvalStatus === "approved") return "done";
    return "processing";
  };

  const tasksByColumn: Record<ColumnType, GroupTask[]> = {
    todo: tasks.filter((t) => getTaskColumn(t) === "todo"),
    processing: tasks.filter((t) => getTaskColumn(t) === "processing"),
    pending: tasks.filter((t) => getTaskColumn(t) === "pending"),
    done: tasks.filter((t) => getTaskColumn(t) === "done"),
  };

  // ── Drag & Drop (Desktop) ──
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

  const handleDragOver = (e: React.DragEvent, colKey: ColumnType) => {
    e.preventDefault();
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    if (!task) return;
    const fromCol = getTaskColumn(task);
    const valid =
      (VALID_TRANSITIONS[fromCol]?.includes(colKey) ?? false) &&
      !((fromCol === "pending" && colKey === "done") && !isOwner) &&
      !((fromCol === "pending" && colKey === "processing") && !isOwner);
    e.dataTransfer.dropEffect = valid ? "move" : "none";
    setDragOverColumn(colKey);
    setIsDragValid(valid);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    const relatedTarget = e.relatedTarget as HTMLElement;
    const currentTarget = e.currentTarget as HTMLElement;
    if (!currentTarget.contains(relatedTarget)) {
      setDragOverColumn(null);
      setIsDragValid(false);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetCol: ColumnType) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/plain");
    setDragOverColumn(null);
    setIsDragValid(false);
    setDraggedTaskId(null);
    if (!taskId) return;
    await handleColumnChange(taskId, targetCol);
  };

  // ── Touch Drag & Drop (Mobile) ──
  const handleTouchStart = (e: React.TouchEvent, taskId: string) => {
    if (!isMobile) return;
    const touch = e.touches[0];
    if (!touch) return;
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    setTouchDraggingTaskId(taskId);
    setTouchDragStartPos({ x: touch.clientX, y: touch.clientY });
    setTouchDragCurrentPos({ x: touch.clientX, y: touch.clientY });
    setTouchDragOffset({ x: touch.clientX - rect.left, y: touch.clientY - rect.top });

    if (target && styles.dragging) target.classList.add(styles.dragging);

    const clone = target.cloneNode(true) as HTMLDivElement;
    clone.style.position = 'fixed';
    clone.style.width = `${rect.width}px`;
    clone.style.height = `${rect.height}px`;
    clone.style.pointerEvents = 'none';
    clone.style.zIndex = '1000';
    clone.style.left = `${rect.left}px`;
    clone.style.top = `${rect.top}px`;
    if (styles.touchDraggingClone) clone.classList.add(styles.touchDraggingClone);
    document.body.appendChild(clone);
    touchDragCardRef.current = clone;

    // Add global listeners
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: false });

    e.preventDefault();
    e.stopPropagation(); // Prevent event bubbling
  };

  // ── Column change logic ──
  const handleColumnChange = useCallback(async (taskId: string, targetCol: ColumnType) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const fromCol = getTaskColumn(task);
    if (fromCol === targetCol) return;

    if (fromCol === "pending" && (targetCol === "done" || targetCol === "processing") && !isOwner) {
      setError("Task đang chờ duyệt. Chỉ leader mới được duyệt hoặc trả task về, vui lòng đợi leader duyệt.");
      await loadData({ showLoading: false });
      return;
    }

    try {
      setError(null);

      // Map column transition to API calls
      if (targetCol === "processing" && fromCol === "todo") {
        await updateGroupTaskStatus(taskId, "processing");
      } else if (targetCol === "todo" && fromCol === "processing") {
        await updateGroupTaskStatus(taskId, "todo");
      } else if (targetCol === "pending" && fromCol === "processing") {
        // Staff marks as done → auto goes to pending
        await updateGroupTaskStatus(taskId, "done");
      } else if (targetCol === "done" && fromCol === "pending") {
        // Owner approves
        await approveGroupTask(taskId, "approve");
      } else if (targetCol === "processing" && fromCol === "pending") {
        // Owner rejects (no feedback when dragging)
        await approveGroupTask(taskId, "reject", "Từ chối qua kéo thả");
      } else if (targetCol === "processing" && fromCol === "done") {
        // Reopen
        await updateGroupTaskStatus(taskId, "processing");
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật");
    }
  }, [isOwner, loadData, tasks]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isMobile || !touchDraggingTaskIdRef.current || !touchDragStartPos || !touchDragCardRef.current) return;
    e.preventDefault(); // Prevent scrolling
    const touch = e.touches[0];
    if (!touch) return;
    setTouchDragCurrentPos({ x: touch.clientX, y: touch.clientY });

    if (touchDragCardRef.current && touchDragOffsetRef.current) {
      touchDragCardRef.current.style.left = `${touch.clientX - touchDragOffsetRef.current.x}px`;
      touchDragCardRef.current.style.top = `${touch.clientY - touchDragOffsetRef.current.y}px`;
    }

    let newDragOverColumn: ColumnType | null = null;
    let newIsDragValid = false;

    // Iterate over all column refs to find the one being hovered over
    for (const [colKey, colElement] of columnRefs.current.entries()) {
      const rect = colElement.getBoundingClientRect();
      if (
        touch.clientX >= rect.left &&
        touch.clientX <= rect.right &&
        touch.clientY >= rect.top &&
        touch.clientY <= rect.bottom
      ) {
        newDragOverColumn = colKey;
        const task = tasksRef.current.find((t) => t.id === touchDraggingTaskIdRef.current);
        if (task) {
          const fromCol = getTaskColumn(task);
          newIsDragValid =
            (VALID_TRANSITIONS[fromCol]?.includes(colKey) ?? false) &&
            !((fromCol === "pending" && colKey === "done") && !isOwnerRef.current) &&
            !((fromCol === "pending" && colKey === "processing") && !isOwnerRef.current);
        }
        break; // Found the column, no need to check others
      }
    }
    setDragOverColumn(newDragOverColumn);
    setIsDragValid(newIsDragValid);
    isDragValidRef.current = newIsDragValid; // Update ref
  }, [isMobile, touchDragStartPos, tasksRef, isOwnerRef]); // Add tasksRef and isOwnerRef to dependencies

  const handleTouchEnd = useCallback(async (e: TouchEvent) => {
    if (!isMobile || !touchDraggingTaskIdRef.current) return;
    e.preventDefault(); // Prevent default touch behavior

    const taskId: string = touchDraggingTaskIdRef.current;

    if (touchDragCardRef.current) {
      document.body.removeChild(touchDragCardRef.current);
      touchDragCardRef.current = null;
    }

    const originalCard = document.querySelector(`[data-task-id="${taskId}"]`) as HTMLElement;
    if (originalCard && styles.dragging) originalCard.classList.remove(styles.dragging);

    // Determine final drop target based on current touch position
    let finalDropColumn: ColumnType | null = null;
    const touch = e.changedTouches[0];
    if (touch) {
      for (const [colKey, colElement] of columnRefs.current.entries()) {
        const rect = colElement.getBoundingClientRect();
        if (
          touch.clientX >= rect.left &&
          touch.clientX <= rect.right &&
          touch.clientY >= rect.top &&
          touch.clientY <= rect.bottom
        ) {
          finalDropColumn = colKey;
          break;
        }
      }
    }
 
     if (finalDropColumn && isDragValidRef.current) { // Use isDragValidRef.current
       await handleColumnChange(taskId, finalDropColumn);
     }
 
     setTouchDraggingTaskId(null);
    setTouchDragStartPos(null);
    setTouchDragCurrentPos(null);
    setTouchDragOffset(null);
    setDragOverColumn(null);
    setIsDragValid(false);

    // Remove global listeners
    window.removeEventListener('touchmove', handleTouchMove);
    window.removeEventListener('touchend', handleTouchEnd);
  }, [isMobile, isDragValid, handleColumnChange, handleTouchMove]);

  // ── Button actions ──
  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      setError(null);
      await updateGroupTaskStatus(taskId, newStatus);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật");
    }
  };

  const handleApprove = async (taskId: string) => {
    try {
      setError(null);
      await approveGroupTask(taskId, "approve");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi phê duyệt");
    }
  };

  const handleReject = async () => {
    if (!rejectTaskId || !rejectFeedback.trim()) return;
    try {
      setError(null);
      await approveGroupTask(rejectTaskId, "reject", rejectFeedback.trim());
      setRejectTaskId(null);
      setRejectFeedback("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi từ chối");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      setIsCreating(true);
      setError(null);
      await createGroupTask({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        groupId,
        assignedTo: staffId,
      });
      setNewTitle("");
      setNewDescription("");
      setShowCreateForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo task");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (taskId: string) => {
    if (!confirm("Xóa task này?")) return;
    try {
      setError(null);
      await deleteGroupTask(taskId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa");
    }
  };

  const getNextActions = (task: GroupTask) => {
    const actions: { label: string; targetCol: ColumnType; icon: string }[] = [];
    const col = getTaskColumn(task);

    // Staff actions
    if (task.assignedTo === currentUserId) {
      if (col === "todo") {
        actions.push({ label: "Bắt đầu", targetCol: "processing", icon: "▶" });
      } else if (col === "processing") {
        actions.push({ label: "Hoàn thành", targetCol: "pending", icon: "✓" });
        actions.push({ label: "Quay lại", targetCol: "todo", icon: "↩" });
      } else if (col === "done") {
        actions.push({ label: "Mở lại", targetCol: "processing", icon: "↻" });
      }
    }

    // Owner actions
    if (isOwner) {
      if (col === "pending") {
        actions.push({ label: "Duyệt", targetCol: "done", icon: "✅" });
        actions.push({ label: "Trả về", targetCol: "processing", icon: "↩" });
      }
      // Owner can also reopen a done task
      if (col === "done") {
        actions.push({ label: "Mở lại", targetCol: "processing", icon: "↻" });
      }
    }
    return actions;
  };

  // ── Render task card (with drag support) ──
  const renderTaskCard = (task: GroupTask) => {
    const actions = getNextActions(task);
    const col = getTaskColumn(task);
    const isPending = col === "pending";
    const isRejected = task.approvalStatus === "rejected";
    const canAct = isOwner || task.assignedTo === currentUserId;

    return (
      <div
        key={task.id}
        data-task-id={task.id}
        draggable={!isMobile} // Only draggable on desktop
        onDragStart={(e) => handleDragStart(e, task.id)}
        onDragEnd={handleDragEnd}
        onTouchStart={(e) => handleTouchStart(e, task.id)} // Add touch start for mobile
        className={styles.draggableWrapper}
        style={isMobile ? { touchAction: 'none' } : undefined} // Only prevent browser gestures on mobile
      >
        <div className={`${styles.card} ${styles[col]} ${touchDraggingTaskId === task.id ? styles.dragging : ''}`}>
          <div className={styles.cardContent}>
            <h3 className={styles.title}>{task.title}</h3>
            {task.description && <p className={styles.description}>{task.description}</p>}

            <div className={styles.meta}>
              <span className={`${styles.statusBadge} ${styles[`badge_${col}`]}`}>
                {col === "todo" ? "CẦN LÀM"
                  : col === "processing" ? "ĐANG LÀM"
                  : col === "pending" ? "CHỜ DUYỆT"
                  : "HOÀN THÀNH"}
              </span>
              {isRejected && (
                <span className={styles.badgeRejected}>TỪ CHỐI</span>
              )}
              <span className={styles.time}>{getTimeAgo(task.createdAt)}</span>
            </div>

            {/* Rejected feedback */}
            {task.approvalFeedback && isRejected && (
              <div className={styles.feedbackBox}>
                💬 {task.approvalFeedback}
              </div>
            )}

            {/* Action Buttons */}
            <div className={styles.actionButtons}>
              {canAct && actions.map((action) => (
                <button
                  key={action.targetCol}
                  className={`${styles.actionBtn} ${styles[`action_${action.targetCol}`]}`}
                  onClick={() => handleColumnChange(task.id, action.targetCol)}
                >
                  <span className={styles.actionIcon}>{action.icon}</span>
                  <span className={styles.actionLabel}>{action.label}</span>
                </button>
              ))}

              {/* Owner: Approve/Reject in pending column */}
              {isOwner && isPending && (
                <button className={styles.rejectBtn} onClick={() => setRejectTaskId(task.id)}>
                  <span className={styles.actionIcon}>✕</span>
                  <span className={styles.actionLabel}>Không duyệt có lý do</span>
                </button>
              )}

              {/* Delete */}
              {isOwner && (
                <button
                  className={styles.deleteBtn}
                  onClick={() => handleDelete(task.id)}
                  title="Xóa"
                >✕</button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderEmptyState = (colKey: ColumnType) => (
    <div className={styles.emptyState}>
      <span className={styles.emptyIcon}>
        {colKey === "todo" ? "📝" : colKey === "processing" ? "🚀" : colKey === "pending" ? "👀" : "🎯"}
      </span>
      <p>
        {colKey === "todo" ? "Chưa có task nào"
          : colKey === "processing" ? "Chưa có task đang xử lý"
          : colKey === "pending" ? "Không có task chờ duyệt"
          : "Chưa có task hoàn thành"}
      </p>
      {colKey === "todo" && (
        <button className={styles.emptyAction} onClick={() => setShowCreateForm(true)}>
          + Tạo task đầu tiên
        </button>
      )}
    </div>
  );

  return (
    <div className={styles.board}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1>Tasks của {staffName}</h1>
          <p>Nhóm: {groupName || "..."} • {isMobile ? "Chọn tab để xem task" : "Kéo thả task giữa các cột để thay đổi trạng thái"}</p>
        </div>
        <div className={styles.headerActions}>
          <ChatPanel userName={staffName || "User"} />
          <NotificationBell />
          <button onClick={() => loadData()} className={styles.refreshBtn} title="Làm mới">↻</button>
          <button onClick={() => setShowCreateForm(!showCreateForm)} className={styles.createBtn}>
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
          <form className={styles.createForm} onSubmit={handleCreate} onClick={(e) => e.stopPropagation()}>
            <h3>Tạo task mới</h3>
            <input
              type="text" placeholder="Tiêu đề task *" value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className={styles.input} autoFocus required maxLength={255}
            />
            <textarea
              placeholder="Mô tả (tùy chọn)" value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className={styles.textarea} rows={3}
            />
            <div className={styles.formActions}>
              <button type="button" onClick={() => setShowCreateForm(false)} className={styles.cancelBtn}>Hủy</button>
              <button type="submit" disabled={isCreating || !newTitle.trim()} className={styles.submitBtn}>
                {isCreating ? "Đang tạo..." : "Tạo task"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject dialog */}
      {rejectTaskId && (
        <div className={styles.createFormOverlay} onClick={() => setRejectTaskId(null)}>
          <div className={styles.rejectForm} onClick={(e) => e.stopPropagation()}>
            <h3>Từ chối task</h3>
            <p className={styles.rejectHint}>Task sẽ quay về &ldquo;Đang làm&rdquo; để staff sửa lại</p>
            <textarea
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              placeholder="Nhập lý do / feedback..."
              className={styles.textarea}
              rows={3}
              autoFocus
            />
            <div className={styles.formActions}>
              <button onClick={() => setRejectTaskId(null)} className={styles.cancelBtn}>Hủy</button>
              <button
                onClick={handleReject}
                disabled={!rejectFeedback.trim()}
                className={styles.rejectConfirmBtn}
              >
                Từ chối & trả về
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>Đang tải tasks...</p>
        </div>
      ) : isMobile ? (
        /* ═══ MOBILE: Tab Layout ═══ */
        <div
          className={styles.mobileBoard}
        >
          {/* Tab bar */}
          <div className={styles.tabBar}>
            {COLUMNS.map((col) => (
              <button
                key={col.key}
                ref={(el) => { if (el) tabButtonRefs.current.set(col.key, el); }}
                className={`${styles.tab} ${activeTab === col.key ? styles.tabActive : ""}`}
                onClick={() => setActiveTab(col.key)}
              >
                <span className={styles.tabIcon}>{col.icon}</span>
                <span className={styles.tabLabel}>{col.label}</span>
                <span className={styles.tabBadge}>{tasksByColumn[col.key].length}</span>
              </button>
            ))}
          </div>

          {/* Active tab content */}
          <div
            className={styles.mobileContent}
            ref={(el) => { if (el) columnRefs.current.set(activeTab, el); }}
            onDragOver={(e) => handleDragOver(e, activeTab)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, activeTab)}
          >
            {tasksByColumn[activeTab].length === 0
              ? renderEmptyState(activeTab)
              : tasksByColumn[activeTab].map(renderTaskCard)
            }
            {touchDraggingTaskId && dragOverColumn === activeTab && isDragValid && (
              <div className={styles.dropHint}>
                Thả vào đây để chuyển sang &ldquo;{COLUMNS.find(c => c.key === activeTab)?.label}&rdquo;
              </div>
            )}
          </div>

          {/* Mobile stats */}
          <div className={styles.mobileStats}>
            <span>Tổng: <strong>{tasks.length}</strong></span>
            <span>•</span>
            <span>{COLUMNS.find(c => c.key === activeTab)?.label}: <strong>{tasksByColumn[activeTab].length}</strong></span>
          </div>

          {/* FAB */}
          <button className={styles.fab} onClick={() => setShowCreateForm(true)} title="Tạo task mới">
            <span>+</span>
          </button>
        </div>
      ) : (
        /* ═══ DESKTOP: 4-Column Grid ═══ */
        <div className={styles.boardContainer}>
          {COLUMNS.map((col) => (
            <div
              key={col.key}
              ref={(el) => { if (el) columnRefs.current.set(col.key, el); }}
              className={`${styles.column} ${
                dragOverColumn === col.key
                  ? isDragValid ? styles.dropTargetValid : styles.dropTargetInvalid
                  : ""
              }`}
              onDragOver={(e) => handleDragOver(e, col.key)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, col.key)}
            >
              <div className={`${styles.columnHeader} ${styles[`column_${col.key}`]}`}>
                <h2>{col.icon} {col.label}</h2>
                <span className={styles.count}>{tasksByColumn[col.key].length}</span>
              </div>
              <div className={styles.cardsList}>
                {tasksByColumn[col.key].length === 0
                  ? renderEmptyState(col.key)
                  : tasksByColumn[col.key].map(renderTaskCard)
                }
                {draggedTaskId && dragOverColumn === col.key && isDragValid && (
                  <div className={styles.dropHint}>
                    Thả vào đây để chuyển sang &ldquo;{col.label}&rdquo;
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Desktop stats footer */}
      {!loading && !isMobile && (
        <div className={styles.statsBar}>
          <span>Tổng: <strong>{tasks.length}</strong></span>
          <span>Cần làm: <strong>{tasksByColumn.todo.length}</strong></span>
          <span>Đang làm: <strong>{tasksByColumn.processing.length}</strong></span>
          <span>Chờ duyệt: <strong>{tasksByColumn.pending.length}</strong></span>
          <span>Hoàn thành: <strong>{tasksByColumn.done.length}</strong></span>
        </div>
      )}
    </div>
  );
}