"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GroupTask,
  GroupMember,
  getGroupTasks,
  createGroupTask,
  updateGroupTaskStatus,
  approveGroupTask,
  assignGroupTask,
  deleteGroupTask,
  searchUsers,
  SearchUser,
} from "@/lib/services/groupService";
import styles from "./GroupTasksTab.module.css";

interface GroupTasksTabProps {
  groupId: string;
  isOwner: boolean;
  members: GroupMember[];
  currentUserId: string | null;
  usernames: Record<string, string>;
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

  // Create task form
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newAssignee, setNewAssignee] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Reject feedback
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

  // Create task
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      setIsCreating(true);
      setError(null);
      await createGroupTask({
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        groupId,
        assignedTo: newAssignee || undefined,
      });
      setNewTitle("");
      setNewDesc("");
      setNewAssignee("");
      setShowCreate(false);
      showMsg("Đã tạo task!");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Không thể tạo task", true);
    } finally {
      setIsCreating(false);
    }
  };

  // Update status
  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      setError(null);
      await updateGroupTaskStatus(taskId, newStatus);
      showMsg(`Đã chuyển sang ${statusLabel(newStatus)}`);
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Không thể cập nhật", true);
    }
  };

  // Approve
  const handleApprove = async (taskId: string) => {
    try {
      setError(null);
      await approveGroupTask(taskId, "approve");
      showMsg("Đã phê duyệt task! ✅");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Lỗi phê duyệt", true);
    }
  };

  // Reject
  const handleReject = async () => {
    if (!rejectTaskId || !rejectFeedback.trim()) return;
    try {
      setError(null);
      await approveGroupTask(rejectTaskId, "reject", rejectFeedback.trim());
      setRejectTaskId(null);
      setRejectFeedback("");
      showMsg("Đã từ chối task");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Lỗi từ chối", true);
    }
  };

  // Assign
  const handleAssign = async (taskId: string, userId: string) => {
    try {
      setError(null);
      await assignGroupTask(taskId, userId);
      showMsg("Đã gán task!");
      await loadTasks();
    } catch (err) {
      showMsg(err instanceof Error ? err.message : "Lỗi gán task", true);
    }
  };

  // Delete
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

  const getDisplayName = (userId: string | null): string => {
    if (!userId) return "Chưa gán";
    if (userId === currentUserId) return "Bạn";
    return usernames[userId] || userId.substring(0, 8) + "...";
  };

  const statusLabel = (s: string) => {
    switch (s) {
      case "todo": return "Cần làm";
      case "processing": return "Đang làm";
      case "done": return "Hoàn thành";
      default: return s;
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "todo": return "#6b7280";
      case "processing": return "#f59e0b";
      case "done": return "#10b981";
      default: return "#6b7280";
    }
  };

  const approvalBadge = (s: string | null) => {
    switch (s) {
      case "pending": return { label: "⏳ Chờ duyệt", color: "#f59e0b" };
      case "approved": return { label: "✅ Đã duyệt", color: "#10b981" };
      case "rejected": return { label: "❌ Từ chối", color: "#ef4444" };
      default: return null;
    }
  };

  if (loading) {
    return <div className={styles.loading}>Đang tải tasks...</div>;
  }

  return (
    <div className={styles.container}>
      {/* Alerts */}
      {error && <div className={styles.errorAlert}>⚠️ {error}</div>}
      {success && <div className={styles.successAlert}>✅ {success}</div>}

      {/* Header */}
      <div className={styles.header}>
        <span className={styles.taskCount}>
          📋 {tasks.length} task{tasks.length !== 1 ? "s" : ""}
        </span>
        {isOwner && (
          <button
            className={styles.createBtn}
            onClick={() => setShowCreate(!showCreate)}
          >
            {showCreate ? "✕ Hủy" : "+ Tạo task"}
          </button>
        )}
      </div>

      {/* Create form */}
      {showCreate && isOwner && (
        <form className={styles.createForm} onSubmit={handleCreate}>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Tiêu đề task..."
            className={styles.input}
            required
            autoFocus
          />
          <textarea
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Mô tả (tùy chọn)"
            className={styles.textarea}
            rows={2}
          />
          <select
            value={newAssignee}
            onChange={(e) => setNewAssignee(e.target.value)}
            className={styles.select}
          >
            <option value="">-- Chưa gán cho ai --</option>
            {members
              .filter((m) => m.role !== "owner")
              .map((m) => (
                <option key={m.userId} value={m.userId}>
                  {getDisplayName(m.userId)}
                </option>
              ))}
          </select>
          <button
            type="submit"
            disabled={isCreating || !newTitle.trim()}
            className={styles.submitBtn}
          >
            {isCreating ? "Đang tạo..." : "Tạo task"}
          </button>
        </form>
      )}

      {/* Reject modal */}
      {rejectTaskId && (
        <div className={styles.rejectModal}>
          <p>Lý do từ chối:</p>
          <textarea
            value={rejectFeedback}
            onChange={(e) => setRejectFeedback(e.target.value)}
            placeholder="Nhập feedback..."
            className={styles.textarea}
            rows={2}
            autoFocus
          />
          <div className={styles.rejectActions}>
            <button onClick={() => setRejectTaskId(null)} className={styles.cancelBtn}>
              Hủy
            </button>
            <button
              onClick={handleReject}
              disabled={!rejectFeedback.trim()}
              className={styles.rejectBtn}
            >
              Từ chối
            </button>
          </div>
        </div>
      )}

      {/* Task list */}
      {tasks.length === 0 ? (
        <div className={styles.empty}>
          {isOwner
            ? "Chưa có task nào. Nhấn \"+ Tạo task\" để bắt đầu!"
            : "Chưa có task nào trong nhóm."}
        </div>
      ) : (
        <div className={styles.taskList}>
          {tasks.map((task) => {
            const isAssignee = task.assignedTo === currentUserId;
            const canChangeStatus = isOwner || isAssignee;
            const approval = approvalBadge(task.approvalStatus);

            return (
              <div key={task.id} className={styles.taskCard}>
                <div className={styles.taskHeader}>
                  <h4 className={styles.taskTitle}>{task.title}</h4>
                  <div className={styles.badges}>
                    <span
                      className={styles.statusBadge}
                      style={{ background: statusColor(task.executionStatus) }}
                    >
                      {statusLabel(task.executionStatus)}
                    </span>
                    {approval && (
                      <span
                        className={styles.approvalBadge}
                        style={{ borderColor: approval.color, color: approval.color }}
                      >
                        {approval.label}
                      </span>
                    )}
                  </div>
                </div>

                {task.description && (
                  <p className={styles.taskDesc}>{task.description}</p>
                )}

                {task.approvalFeedback && task.approvalStatus === "rejected" && (
                  <div className={styles.feedbackBox}>
                    💬 Feedback: {task.approvalFeedback}
                  </div>
                )}

                <div className={styles.taskMeta}>
                  <span>👤 {getDisplayName(task.assignedTo)}</span>
                  <span>
                    {new Date(task.createdAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>

                {/* Actions */}
                <div className={styles.taskActions}>
                  {/* Status buttons */}
                  {canChangeStatus && task.executionStatus === "todo" && (
                    <button
                      className={styles.actionBtn}
                      onClick={() => handleStatusChange(task.id, "processing")}
                    >
                      ▶️ Bắt đầu
                    </button>
                  )}
                  {canChangeStatus && task.executionStatus === "processing" && (
                    <button
                      className={styles.actionBtnDone}
                      onClick={() => handleStatusChange(task.id, "done")}
                    >
                      ✅ Hoàn thành
                    </button>
                  )}

                  {/* Approve/Reject (leader only, when done + pending) */}
                  {isOwner &&
                    task.executionStatus === "done" &&
                    task.approvalStatus === "pending" && (
                      <>
                        <button
                          className={styles.approveBtn}
                          onClick={() => handleApprove(task.id)}
                        >
                          ✅ Duyệt
                        </button>
                        <button
                          className={styles.rejectBtnSmall}
                          onClick={() => setRejectTaskId(task.id)}
                        >
                          ❌ Từ chối
                        </button>
                      </>
                    )}

                  {/* Assign (leader only, unassigned) */}
                  {isOwner && !task.assignedTo && (
                    <select
                      className={styles.assignSelect}
                      onChange={(e) => {
                        if (e.target.value) handleAssign(task.id, e.target.value);
                      }}
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Gán cho...
                      </option>
                      {members
                        .filter((m) => m.role !== "owner")
                        .map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {getDisplayName(m.userId)}
                          </option>
                        ))}
                    </select>
                  )}

                  {/* Delete (leader only) */}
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
          })}
        </div>
      )}
    </div>
  );
}
