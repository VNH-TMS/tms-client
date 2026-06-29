"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GroupTask,
  GroupMember,
  getGroupTasks,
  createGroupTask,
  updateGroupTaskStatus,
  approveGroupTask,
  deleteGroupTask,
} from "@/lib/services/groupService";
import styles from "./GroupTasksTab.module.css";

interface GroupTasksTabProps {
  groupId: string;
  isOwner: boolean;
  members: GroupMember[];
  currentUserId: string | null;
  usernames: Record<string, string>;
}

type StatusType = "todo" | "processing" | "done";

// Valid state transitions
const VALID_TRANSITIONS: Record<StatusType, StatusType[]> = {
  todo: ["processing"],
  processing: ["done", "todo"],
  done: ["processing"],
};

function getStatusLabel(status: string): string {
  switch (status) {
    case "todo": return "Cần làm";
    case "processing": return "Đang làm";
    case "done": return "Hoàn thành";
    default: return status;
  }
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

export default function GroupTasksTab({
  groupId,
  isOwner,
  members,
  currentUserId,
  usernames,
}: GroupTasksTabProps) {
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Selected staff view
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  // Create task form
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Reject dialog
  const [rejectTaskId, setRejectTaskId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState("");

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getGroupTasks(groupId);
      setTasks(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải tasks");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const showMsg = (msg: string, isError = false) => {
    if (isError) {
      setError(msg);
      setTimeout(() => setError(null), 4000);
    } else {
      setSuccess(msg);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const getDisplayName = (userId: string | null): string => {
    if (!userId) return "Chưa gán";
    if (userId === currentUserId) return "Bạn";
    return usernames[userId] || userId.substring(0, 8) + "...";
  };

  // Staff list (exclude owner)
  const staffMembers = members.filter((m) => m.role !== "owner");

  // Stats per staff
  const getStaffStats = (staffUserId: string) => {
    const staffTasks = tasks.filter((t) => t.assignedTo === staffUserId);
    return {
      total: staffTasks.length,
      todo: staffTasks.filter((t) => t.executionStatus === "todo").length,
      processing: staffTasks.filter((t) => t.executionStatus === "processing").length,
      done: staffTasks.filter(
        (t) => t.executionStatus === "done" && t.approvalStatus === "approved"
      ).length,
      pending: staffTasks.filter(
        (t) => t.executionStatus === "done" && t.approvalStatus === "pending"
      ).length,
    };
  };

  // Tasks for selected staff
  const selectedStaffTasks = selectedStaffId
    ? tasks.filter((t) => t.assignedTo === selectedStaffId)
    : [];

  const tasksByStatus = {
    todo: selectedStaffTasks.filter((t) => t.executionStatus === "todo"),
    processing: selectedStaffTasks.filter((t) => t.executionStatus === "processing"),
    done: selectedStaffTasks.filter((t) => t.executionStatus === "done"),
  };

  // Actions
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !selectedStaffId) return;
    try {
      setIsCreating(true);
      setError(null);
      await createGroupTask({
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        groupId,
        assignedTo: selectedStaffId,
      });
      setNewTitle("");
      setNewDesc("");
      setShowCreate(false);
      showMsg("Đã tạo task!");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Không thể tạo task", true);
    } finally {
      setIsCreating(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: StatusType) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const currentStatus = task.executionStatus as StatusType;
    if (!VALID_TRANSITIONS[currentStatus]?.includes(newStatus)) {
      showMsg(
        `Không thể chuyển từ "${getStatusLabel(currentStatus)}" sang "${getStatusLabel(newStatus)}"`,
        true
      );
      return;
    }
    try {
      setError(null);
      await updateGroupTaskStatus(taskId, newStatus);
      showMsg(`Đã chuyển sang ${getStatusLabel(newStatus)}`);
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Không thể cập nhật", true);
    }
  };

  const handleApprove = async (taskId: string) => {
    try {
      setError(null);
      await approveGroupTask(taskId, "approve");
      showMsg("Đã duyệt task! ✅");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Lỗi phê duyệt", true);
    }
  };

  const handleReject = async () => {
    if (!rejectTaskId || !rejectFeedback.trim()) return;
    try {
      setError(null);
      await approveGroupTask(rejectTaskId, "reject", rejectFeedback.trim());
      setRejectTaskId(null);
      setRejectFeedback("");
      showMsg("Đã từ chối task — quay về Đang làm");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Lỗi từ chối", true);
    }
  };

  const handleDelete = async (taskId: string) => {
    if (!confirm("Xóa task này?")) return;
    try {
      setError(null);
      await deleteGroupTask(taskId);
      showMsg("Đã xóa task");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Không thể xóa", true);
    }
  };

  if (loading) {
    return <div className={styles.loading}>Đang tải tasks...</div>;
  }

  // ═══════════════════════════════════════════════════
  // STAFF TASK DETAIL VIEW (when a staff is selected)
  // ═══════════════════════════════════════════════════
  if (selectedStaffId) {
    const staffName = getDisplayName(selectedStaffId);
    const stats = getStaffStats(selectedStaffId);
    const isViewingSelf = selectedStaffId === currentUserId;

    return (
      <div className={styles.container}>
        {/* Alerts */}
        {error && <div className={styles.errorAlert}>⚠️ {error}</div>}
        {success && <div className={styles.successAlert}>✅ {success}</div>}

        {/* Back button + staff name */}
        <div className={styles.detailHeader}>
          <button className={styles.backBtn} onClick={() => setSelectedStaffId(null)}>
            ← Quay lại
          </button>
          <h3 className={styles.staffDetailName}>📋 Tasks của {staffName}</h3>
          {isOwner && (
            <button
              className={styles.createBtn}
              onClick={() => setShowCreate(!showCreate)}
            >
              {showCreate ? "✕ Hủy" : "+ Tạo task"}
            </button>
          )}
        </div>

        {/* Stats bar */}
        <div className={styles.statsBar}>
          <span>Tổng: <strong>{stats.total}</strong></span>
          <span>Cần làm: <strong>{stats.todo}</strong></span>
          <span>Đang làm: <strong>{stats.processing}</strong></span>
          <span>Chờ duyệt: <strong className={styles.pendingCount}>{stats.pending}</strong></span>
          <span>Hoàn thành: <strong className={styles.doneCount}>{stats.done}</strong></span>
        </div>

        {/* Create form */}
        {showCreate && isOwner && (
          <form className={styles.createForm} onSubmit={handleCreate}>
            <h4>Tạo task mới cho {staffName}</h4>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tiêu đề task *"
              className={styles.input}
              required
              autoFocus
              maxLength={255}
            />
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Mô tả (tùy chọn)"
              className={styles.textarea}
              rows={2}
            />
            <div className={styles.formActions}>
              <button type="button" onClick={() => setShowCreate(false)} className={styles.cancelBtn}>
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
        )}

        {/* Reject dialog */}
        {rejectTaskId && (
          <div className={styles.rejectModal}>
            <p><strong>Lý do từ chối:</strong></p>
            <textarea
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              placeholder="Nhập feedback cho staff..."
              className={styles.textarea}
              rows={2}
              autoFocus
            />
            <div className={styles.formActions}>
              <button onClick={() => setRejectTaskId(null)} className={styles.cancelBtn}>
                Hủy
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectFeedback.trim()}
                className={styles.rejectConfirmBtn}
              >
                Từ chối & trả về
              </button>
            </div>
          </div>
        )}

        {/* Task columns */}
        {selectedStaffTasks.length === 0 ? (
          <div className={styles.empty}>
            {isOwner
              ? `Chưa có task nào cho ${staffName}. Nhấn "+ Tạo task" để giao việc!`
              : "Bạn chưa được giao task nào trong nhóm này."}
          </div>
        ) : (
          <div className={styles.columns}>
            {(["todo", "processing", "done"] as StatusType[]).map((status) => (
              <div key={status} className={styles.column}>
                <div className={`${styles.columnHeader} ${styles[`col_${status}`]}`}>
                  <span>{status === "todo" ? "📋" : status === "processing" ? "⚙️" : "✅"} {getStatusLabel(status)}</span>
                  <span className={styles.colCount}>{tasksByStatus[status].length}</span>
                </div>
                <div className={styles.cardsList}>
                  {tasksByStatus[status].length === 0 ? (
                    <div className={styles.emptyCol}>Trống</div>
                  ) : (
                    tasksByStatus[status].map((task) => {
                      const canAct = isOwner || isViewingSelf;
                      const isPending =
                        task.executionStatus === "done" && task.approvalStatus === "pending";
                      const isApproved =
                        task.executionStatus === "done" && task.approvalStatus === "approved";
                      const isRejected = task.approvalStatus === "rejected";

                      return (
                        <div
                          key={task.id}
                          className={`${styles.taskCard} ${styles[task.executionStatus]}`}
                        >
                          <h4 className={styles.taskTitle}>{task.title}</h4>
                          {task.description && (
                            <p className={styles.taskDesc}>{task.description}</p>
                          )}

                          {/* Approval badge */}
                          <div className={styles.taskMeta}>
                            {isPending && (
                              <span className={styles.badgePending}>⏳ Chờ duyệt</span>
                            )}
                            {isApproved && (
                              <span className={styles.badgeApproved}>✅ Đã duyệt</span>
                            )}
                            {isRejected && (
                              <span className={styles.badgeRejected}>❌ Từ chối</span>
                            )}
                            <span className={styles.taskTime}>{getTimeAgo(task.createdAt)}</span>
                          </div>

                          {/* Rejected feedback */}
                          {task.approvalFeedback && isRejected && (
                            <div className={styles.feedbackBox}>
                              💬 {task.approvalFeedback}
                            </div>
                          )}

                          {/* Actions */}
                          <div className={styles.taskActions}>
                            {/* Status transition buttons — staff & owner */}
                            {canAct && task.executionStatus === "todo" && (
                              <button
                                className={`${styles.actionBtn} ${styles.action_processing}`}
                                onClick={() => handleStatusChange(task.id, "processing")}
                              >
                                ▶ Bắt đầu
                              </button>
                            )}
                            {canAct &&
                              task.executionStatus === "processing" && (
                                <>
                                  <button
                                    className={`${styles.actionBtn} ${styles.action_done}`}
                                    onClick={() => handleStatusChange(task.id, "done")}
                                  >
                                    ✓ Hoàn thành
                                  </button>
                                  <button
                                    className={`${styles.actionBtn} ${styles.action_todo}`}
                                    onClick={() => handleStatusChange(task.id, "todo")}
                                  >
                                    ↩ Quay lại
                                  </button>
                                </>
                              )}

                            {/* Owner ONLY: Approve/Reject when task is done + pending */}
                            {isOwner && isPending && (
                              <>
                                <button
                                  className={styles.approveBtn}
                                  onClick={() => handleApprove(task.id)}
                                >
                                  ✅ Duyệt
                                </button>
                                <button
                                  className={styles.rejectBtn}
                                  onClick={() => setRejectTaskId(task.id)}
                                >
                                  ✕ Không duyệt
                                </button>
                              </>
                            )}

                            {/* Owner: delete */}
                            {isOwner && (
                              <button
                                className={styles.deleteBtn}
                                onClick={() => handleDelete(task.id)}
                                title="Xóa task"
                              >
                                🗑️
                              </button>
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
      </div>
    );
  }

  // ═══════════════════════════════════════════════════
  // STAFF LIST VIEW (default)
  // ═══════════════════════════════════════════════════
  return (
    <div className={styles.container}>
      {error && <div className={styles.errorAlert}>⚠️ {error}</div>}
      {success && <div className={styles.successAlert}>✅ {success}</div>}

      {staffMembers.length === 0 ? (
        <div className={styles.empty}>
          Chưa có thành viên nào trong nhóm.
          {isOwner && " Thêm thành viên ở tab \"Thành viên\" trước."}
        </div>
      ) : (
        <div className={styles.staffList}>
          {staffMembers.map((member) => {
            const stats = getStaffStats(member.userId);
            const name = getDisplayName(member.userId);

            return (
              <div
                key={member.id}
                className={styles.staffCard}
                onClick={() => setSelectedStaffId(member.userId)}
              >
                <div className={styles.staffInfo}>
                  <div className={styles.staffAvatar}>
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className={styles.staffName}>{name}</div>
                    <div className={styles.staffRole}>Staff</div>
                  </div>
                </div>
                <div className={styles.staffStats}>
                  <span className={styles.statItem}>
                    Tổng: <strong>{stats.total}</strong>
                  </span>
                  <span className={styles.statTodo}>
                    Cần làm: <strong>{stats.todo}</strong>
                  </span>
                  <span className={styles.statProcessing}>
                    Đang làm: <strong>{stats.processing}</strong>
                  </span>
                  <span className={styles.statPending}>
                    Chờ duyệt: <strong>{stats.pending}</strong>
                  </span>
                  <span className={styles.statDone}>
                    Hoàn thành: <strong>{stats.done}</strong>
                  </span>
                </div>
                <div className={styles.staffArrow}>→</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
