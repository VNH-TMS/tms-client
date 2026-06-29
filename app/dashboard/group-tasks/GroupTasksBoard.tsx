"use client";

import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  GroupTask,
  getGroupTasks,
  createGroupTask,
  updateGroupTaskStatus,
  approveGroupTask,
  deleteGroupTask,
  getGroupDetails,
  searchUsers,
} from "@/lib/services/groupService";
import styles from "./GroupTasksBoard.module.css";

type ColumnType = "todo" | "processing" | "pending" | "done";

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
  const router = useRouter();
  const groupId = searchParams.get("groupId") || "";
  const staffId = searchParams.get("staffId") || "";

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

  const loadData = useCallback(async () => {
    if (!groupId || !staffId) return;
    try {
      setLoading(true);
      setError(null);
      const uid = getUserIdFromCookie();
      setCurrentUserId(uid);

      const [tasksRes, groupRes] = await Promise.all([
        getGroupTasks(groupId),
        getGroupDetails(groupId),
      ]);

      setTasks(tasksRes.data.filter((t: GroupTask) => t.assignedTo === staffId));
      setGroupName(groupRes.name);
      setIsOwner(groupRes.ownerId === uid);

      // Resolve staff username
      if (staffId === uid) {
        setStaffName("Bạn");
      } else {
        try {
          const users = await searchUsers(staffId.substring(0, 8));
          const found = users.find((u) => u.id === staffId);
          setStaffName(found?.username || staffId.substring(0, 8) + "...");
        } catch {
          setStaffName(staffId.substring(0, 8) + "...");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }, [groupId, staffId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Categorize tasks into 4 columns
  const tasksByColumn: Record<ColumnType, GroupTask[]> = {
    todo: tasks.filter((t) => t.executionStatus === "todo"),
    processing: tasks.filter(
      (t) => t.executionStatus === "processing"
    ),
    pending: tasks.filter(
      (t) => t.executionStatus === "done" && t.approvalStatus === "pending"
    ),
    done: tasks.filter(
      (t) => t.executionStatus === "done" && t.approvalStatus === "approved"
    ),
  };

  // Also include rejected tasks back in processing
  const rejectedTasks = tasks.filter(
    (t) => t.approvalStatus === "rejected" && t.executionStatus === "processing"
  );
  // They're already in processing column via executionStatus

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
    const actions: { label: string; status: string; icon: string }[] = [];
    const s = task.executionStatus;

    if (s === "todo") {
      actions.push({ label: "Bắt đầu", status: "processing", icon: "▶" });
    }
    if (s === "processing") {
      actions.push({ label: "Hoàn thành", status: "done", icon: "✓" });
      actions.push({ label: "Quay lại", status: "todo", icon: "↩" });
    }
    // Staff: done+pending → no status buttons (waiting for owner)
    // Owner can reject → goes back to processing (handled by reject button)
    if (s === "done" && task.approvalStatus === "approved") {
      actions.push({ label: "Mở lại", status: "processing", icon: "↻" });
    }
    return actions;
  };

  return (
    <div className={styles.board}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <button className={styles.backBtn} onClick={() => router.back()}>
            ← Quay lại
          </button>
          <h1>Tasks của {staffName}</h1>
          <p>Nhóm: {groupName || "..."}</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={loadData} className={styles.refreshBtn} title="Làm mới">↻</button>
          {isOwner && (
            <button onClick={() => setShowCreateForm(!showCreateForm)} className={styles.createBtn}>
              + Tạo task mới
            </button>
          )}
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
            <h3>Tạo task cho {staffName}</h3>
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
      ) : (
        <div className={styles.boardContainer}>
          {COLUMNS.map((col) => (
            <div key={col.key} className={styles.column}>
              <div className={`${styles.columnHeader} ${styles[`column_${col.key}`]}`}>
                <h2>{col.icon} {col.label}</h2>
                <span className={styles.count}>{tasksByColumn[col.key].length}</span>
              </div>
              <div className={styles.cardsList}>
                {tasksByColumn[col.key].length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                      {col.key === "todo" ? "📝" : col.key === "processing" ? "⏱" : col.key === "pending" ? "👀" : "🎉"}
                    </div>
                    <span>Trống</span>
                  </div>
                ) : (
                  tasksByColumn[col.key].map((task) => {
                    const actions = getNextActions(task);
                    const isPending = col.key === "pending";
                    const canAct = isOwner || task.assignedTo === currentUserId;

                    return (
                      <div key={task.id} className={`${styles.card} ${styles[col.key]}`}>
                        <div className={styles.cardContent}>
                          <h3 className={styles.title}>{task.title}</h3>
                          {task.description && <p className={styles.description}>{task.description}</p>}

                          <div className={styles.meta}>
                            <span className={`${styles.statusBadge} ${styles[`badge_${task.executionStatus}`]}`}>
                              {task.executionStatus === "todo" ? "CẦN LÀM"
                                : task.executionStatus === "processing" ? "ĐANG LÀM"
                                : "HOÀN THÀNH"}
                            </span>
                            {task.approvalStatus === "rejected" && (
                              <span className={styles.badgeRejected}>TỪ CHỐI</span>
                            )}
                            {task.approvalStatus === "approved" && (
                              <span className={styles.badgeApproved}>ĐÃ DUYỆT</span>
                            )}
                            {isPending && (
                              <span className={styles.badgePending}>CHỜ DUYỆT</span>
                            )}
                            <span className={styles.time}>{getTimeAgo(task.createdAt)}</span>
                          </div>

                          {/* Rejected feedback */}
                          {task.approvalFeedback && task.approvalStatus === "rejected" && (
                            <div className={styles.feedbackBox}>
                              💬 {task.approvalFeedback}
                            </div>
                          )}
                        </div>

                        <div className={styles.actions}>
                          {/* Status buttons */}
                          {canAct && actions.map((action) => (
                            <button
                              key={action.status}
                              className={`${styles.actionBtn} ${styles[`action_${action.status}`]}`}
                              onClick={() => handleStatusChange(task.id, action.status)}
                            >
                              <span className={styles.actionIcon}>{action.icon}</span>
                              <span className={styles.actionLabel}>{action.label}</span>
                            </button>
                          ))}

                          {/* Owner: Approve/Reject in pending column */}
                          {isOwner && isPending && (
                            <>
                              <button className={styles.approveBtn} onClick={() => handleApprove(task.id)}>
                                <span className={styles.actionIcon}>✅</span>
                                <span className={styles.actionLabel}>Duyệt</span>
                              </button>
                              <button className={styles.rejectBtn} onClick={() => setRejectTaskId(task.id)}>
                                <span className={styles.actionIcon}>✕</span>
                                <span className={styles.actionLabel}>Không duyệt</span>
                              </button>
                            </>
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
                    );
                  })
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
          <span>Cần làm: <strong>{tasksByColumn.todo.length}</strong></span>
          <span>Đang làm: <strong>{tasksByColumn.processing.length}</strong></span>
          <span>Chờ duyệt: <strong>{tasksByColumn.pending.length}</strong></span>
          <span>Hoàn thành: <strong>{tasksByColumn.done.length}</strong></span>
        </div>
      )}
    </div>
  );
}
