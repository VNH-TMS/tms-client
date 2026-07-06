"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GroupTaskTree,
  SubtaskWithIndividualTasks,
  IndividualTask,
} from "../../lib/types/hierarchy";
import {
  getGroupTaskTree,
  calculateSubtaskStats,
  canCreateSubtask,
  submitIndividualTask,
  approveIndividualTask,
  rejectIndividualTask,
  updateIndividualTaskStatus,
  getSubtaskMembers,
  addStaffToSubtask,
  removeStaffFromSubtask,
} from "../../lib/services/hierarchyService";
import { getUsersByIds, getGroupMembers } from "@/lib/services/groupService";
import styles from "./GroupTaskTreeView.module.css";

/* ────────────────────────────────────────────
   Navigation levels:
   0 = Project Detail (list subtasks)
   1 = Subtask Detail (list staff + stats)
   2 = Staff Kanban Board (4 columns)
   ──────────────────────────────────────────── */

interface GroupTaskTreeViewProps {
  groupTaskId: string;
  currentUserId: string | null;
  isGroupOwner?: boolean;
  onCreateSubtask?: (groupTaskId: string) => void;
  onCreateIndividualTask?: (subtaskId: string) => void;
  onUploadEvidence?: (task: IndividualTask) => void;
  onViewEvidence?: (task: IndividualTask) => void;
  onBack?: () => void;
  onRefresh?: () => void;
}

export default function GroupTaskTreeView({
  groupTaskId,
  currentUserId,
  isGroupOwner = false,
  onCreateSubtask,
  onCreateIndividualTask,
  onUploadEvidence,
  onViewEvidence,
  onRefresh,
}: GroupTaskTreeViewProps) {
  const [tree, setTree] = useState<GroupTaskTree | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [usernames, setUsernames] = useState<Record<string, string>>({});
  const [subtaskMembers, setSubtaskMembers] = useState<Record<string, string[]>>({});
  const [groupMembersList, setGroupMembersList] = useState<Array<{ id: string; username: string }>>([]);

  // Navigation state
  const [selectedSubtask, setSelectedSubtask] = useState<SubtaskWithIndividualTasks | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  // Action state
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<{ task: IndividualTask; feedback: string } | null>(null);
  const [addStaffModal, setAddStaffModal] = useState<string | null>(null); // subtaskId

  const loadTree = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getGroupTaskTree(groupTaskId);
      setTree(data);

      const userIds = new Set<string>();
      userIds.add(data.ownerId);

      // Fetch subtask members
      const membersMap: Record<string, string[]> = {};
      if (data.subtasks) {
        await Promise.all(
          data.subtasks.map(async (subtask) => {
            try {
              const members = await getSubtaskMembers(subtask.id);
              const ids = members.map((m) => m.userId);
              membersMap[subtask.id] = ids;
              ids.forEach((id) => userIds.add(id));
            } catch {
              membersMap[subtask.id] = [];
            }
          })
        );
      }
      setSubtaskMembers(membersMap);

      // Collect userIds from individual tasks
      data.subtasks?.forEach((subtask) => {
        subtask.individualTasks?.forEach((task) => {
          if (task.assignedTo) userIds.add(task.assignedTo);
        });
      });

      // Fetch group members
      if (data.groupId) {
        try {
          const members = await getGroupMembers(data.groupId);
          const valid = members
            .filter((m) => m.username)
            .map((m) => ({ id: m.userId || m.id, username: m.username! }));
          setGroupMembersList(valid);
          valid.forEach((m) => userIds.add(m.id));
        } catch {
          // ignore
        }
      }

      // Fetch usernames
      if (userIds.size > 0) {
        const users = await getUsersByIds(Array.from(userIds));
        const names: Record<string, string> = {};
        for (const [id, info] of Object.entries(users)) {
          names[id] = info.displayName || info.username || id;
        }
        setUsernames(names);
      }

      // If we had a subtask selected, update it with fresh data
      if (selectedSubtask) {
        const updated = data.subtasks?.find((s) => s.id === selectedSubtask.id);
        if (updated) setSelectedSubtask(updated);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load task tree";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [groupTaskId, selectedSubtask]);

  useEffect(() => {
    loadTree();
  }, [groupTaskId]);

  const refreshAll = useCallback(async () => {
    await loadTree();
    if (onRefresh) onRefresh();
  }, [loadTree, onRefresh]);

  // ─── Action handlers ───

  async function handleStatusToggle(task: IndividualTask) {
    if (actionLoading) return;
    const newStatus = task.executionStatus === "todo" ? "processing" : "todo";
    try {
      setActionLoading(task.id);
      await updateIndividualTaskStatus(task.id, newStatus);
      await refreshAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleSubmit(task: IndividualTask) {
    if (actionLoading) return;
    try {
      setActionLoading(task.id);
      await submitIndividualTask(task.id);
      await refreshAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to submit task");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleApprove(task: IndividualTask) {
    if (actionLoading) return;
    try {
      setActionLoading(task.id);
      await approveIndividualTask(task.id);
      await refreshAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to approve task");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject() {
    if (!rejectModal || actionLoading) return;
    if (rejectModal.feedback.trim().length < 5) {
      alert("Feedback phải có ít nhất 5 ký tự");
      return;
    }
    try {
      setActionLoading(rejectModal.task.id);
      await rejectIndividualTask(rejectModal.task.id, rejectModal.feedback.trim());
      setRejectModal(null);
      await refreshAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to reject task");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleAddStaff(userId: string) {
    if (!addStaffModal || actionLoading) return;
    try {
      setActionLoading(`add-staff-${userId}`);
      await addStaffToSubtask(addStaffModal, userId);
      await refreshAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to add staff");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleRemoveStaff(subtaskId: string, userId: string) {
    if (actionLoading) return;
    if (!confirm("Xóa nhân viên này khỏi task chung?")) return;
    try {
      setActionLoading(`remove-${userId}`);
      await removeStaffFromSubtask(subtaskId, userId);
      await refreshAll();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to remove staff");
    } finally {
      setActionLoading(null);
    }
  }

  // ─── Helpers ───

  function getDisplayName(userId: string) {
    return usernames[userId] || userId.slice(0, 8);
  }

  const isOwner = isGroupOwner || (tree ? canCreateSubtask(tree.ownerId, currentUserId) : false);

  // ─── Loading / Error ───

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.emptyStateIcon}>❌</div>
        <p>{error}</p>
        <button onClick={loadTree} className={styles.retryBtn}>Thử lại</button>
      </div>
    );
  }

  if (!tree) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.emptyStateIcon}>🤔</div>
        <p>Không tìm thấy dự án</p>
      </div>
    );
  }

  // ═══════════════════════════════════════
  // LEVEL 2: Staff Kanban Board
  // ═══════════════════════════════════════
  if (selectedSubtask && selectedStaffId) {
    const allIndividualTasks = selectedSubtask.individualTasks ?? [];
    const staffTasks = allIndividualTasks.filter(
      (t) => t.assignedTo === selectedStaffId
    );

    const columns = [
      { key: "todo", label: "Cần làm", icon: "📝", color: "#64748b", tasks: [] as IndividualTask[] },
      { key: "processing", label: "Đang làm", icon: "🔄", color: "#3b82f6", tasks: [] as IndividualTask[] },
      { key: "pending", label: "Chờ duyệt", icon: "⏳", color: "#eab308", tasks: [] as IndividualTask[] },
      { key: "done", label: "Hoàn thành", icon: "✅", color: "#16a34a", tasks: [] as IndividualTask[] },
    ];

    const colTodo = columns[0]!;
    const colProcessing = columns[1]!;
    const colPending = columns[2]!;
    const colDone = columns[3]!;

    staffTasks.forEach((task) => {
      if (task.approvalStatus === "approved") {
        colDone.tasks.push(task);
      } else if (task.approvalStatus === "pending") {
        colPending.tasks.push(task);
      } else if (task.executionStatus === "processing") {
        colProcessing.tasks.push(task);
      } else {
        colTodo.tasks.push(task);
      }
    });

    return (
      <>
        {/* Breadcrumb */}
        <div className={styles.breadcrumb}>
          <button className={styles.breadcrumbBtn} onClick={() => { setSelectedSubtask(null); setSelectedStaffId(null); }}>
            🏠 {tree.title}
          </button>
          <span className={styles.breadcrumbSep}>›</span>
          <button className={styles.breadcrumbBtn} onClick={() => setSelectedStaffId(null)}>
            📋 {selectedSubtask.title}
          </button>
          <span className={styles.breadcrumbSep}>›</span>
          <span className={styles.breadcrumbCurrent}>
            👤 {getDisplayName(selectedStaffId)}
          </span>
        </div>

        {/* Staff Header */}
        <div className={styles.staffKanbanHeader}>
          <div>
            <h2 className={styles.staffKanbanTitle}>
              Board của {getDisplayName(selectedStaffId)}
            </h2>
            <p className={styles.staffKanbanSubtitle}>
              Task chung: {selectedSubtask.title} · {staffTasks.length} task riêng
            </p>
          </div>
          {isOwner && (
            <button
              className={styles.primaryBtn}
              onClick={() => onCreateIndividualTask?.(selectedSubtask.id)}
            >
              ➕ Tạo task riêng
            </button>
          )}
        </div>

        {/* Kanban Board */}
        <div className={styles.kanbanBoard}>
          {columns.map((col) => (
            <div key={col.key} className={styles.kanbanColumn}>
              <div className={styles.kanbanColumnHeader} style={{ borderTopColor: col.color }}>
                <span>{col.icon} {col.label}</span>
                <span className={styles.kanbanCount}>{col.tasks.length}</span>
              </div>
              <div className={styles.kanbanColumnBody}>
                {col.tasks.length === 0 ? (
                  <div className={styles.kanbanEmpty}>Trống</div>
                ) : (
                  col.tasks.map((task) => renderKanbanCard(task))
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Modals */}
        {renderRejectModal()}
      </>
    );
  }

  // ═══════════════════════════════════════
  // LEVEL 1: Subtask Detail — Staff List
  // ═══════════════════════════════════════
  if (selectedSubtask) {
    const members = subtaskMembers[selectedSubtask.id] || [];
    const stats = calculateSubtaskStats(selectedSubtask);

    return (
      <>
        {/* Breadcrumb */}
        <div className={styles.breadcrumb}>
          <button className={styles.breadcrumbBtn} onClick={() => setSelectedSubtask(null)}>
            🏠 {tree.title}
          </button>
          <span className={styles.breadcrumbSep}>›</span>
          <span className={styles.breadcrumbCurrent}>📋 {selectedSubtask.title}</span>
        </div>

        {/* Subtask Header */}
        <div className={styles.subtaskDetailHeader}>
          <div>
            <h2 className={styles.subtaskDetailTitle}>{selectedSubtask.title}</h2>
            {selectedSubtask.description && (
              <p className={styles.subtaskDetailDesc}>{selectedSubtask.description}</p>
            )}
          </div>
          <div className={styles.subtaskDetailStats}>
            <div className={styles.statChip}>📋 {stats.total} tasks</div>
            <div className={styles.statChip}>✅ {stats.approved || 0} hoàn thành</div>
            <div className={styles.statChip}>⏳ {stats.pendingApproval} chờ duyệt</div>
            <div className={styles.statChip}>👥 {members.length} staff</div>
          </div>
        </div>

        {/* Add Staff Button */}
        {isOwner && (
          <div className={styles.addStaffBar}>
            <button
              className={styles.primaryBtn}
              onClick={() => setAddStaffModal(selectedSubtask.id)}
            >
              👥 Thêm staff vào task chung
            </button>
          </div>
        )}

        {/* Staff List */}
        {members.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyStateIcon}>👥</div>
            <p>Chưa có staff nào trong task chung này.</p>
            {isOwner && <p style={{ fontSize: "13px", color: "#94a3b8" }}>Nhấn &ldquo;Thêm staff&rdquo; để bắt đầu.</p>}
          </div>
        ) : (
          <div className={styles.staffList}>
            {members.map((userId) => {
              const allTasks = selectedSubtask.individualTasks ?? [];
              const staffTasks = allTasks.filter((t) => t.assignedTo === userId);
              const doneTasks = staffTasks.filter((t) => t.approvalStatus === "approved").length;
              const pendingTasks = staffTasks.filter((t) => t.approvalStatus === "pending").length;
              const processingTasks = staffTasks.filter((t) => t.executionStatus === "processing" && t.approvalStatus !== "pending").length;
              const todoTasks = staffTasks.filter((t) => t.executionStatus === "todo").length;

              return (
                <div
                  key={userId}
                  className={styles.staffCard}
                  onClick={() => setSelectedStaffId(userId)}
                >
                  <div className={styles.staffCardMain}>
                    <div className={styles.staffAvatar}>
                      {getDisplayName(userId).charAt(0).toUpperCase()}
                    </div>
                    <div className={styles.staffInfo}>
                      <h4 className={styles.staffName}>{getDisplayName(userId)}</h4>
                      <p className={styles.staffTaskCount}>
                        {staffTasks.length} task riêng
                      </p>
                    </div>
                  </div>
                  <div className={styles.staffStatsRow}>
                    {todoTasks > 0 && <span className={styles.miniStat} data-type="todo">📝 {todoTasks}</span>}
                    {processingTasks > 0 && <span className={styles.miniStat} data-type="processing">🔄 {processingTasks}</span>}
                    {pendingTasks > 0 && <span className={styles.miniStat} data-type="pending">⏳ {pendingTasks}</span>}
                    {doneTasks > 0 && <span className={styles.miniStat} data-type="done">✅ {doneTasks}</span>}
                  </div>
                  <div className={styles.staffCardActions}>
                    {isOwner && (
                      <button
                        className={styles.removeStaffBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveStaff(selectedSubtask.id, userId);
                        }}
                        disabled={actionLoading === `remove-${userId}`}
                        title="Xóa staff"
                      >
                        {actionLoading === `remove-${userId}` ? "..." : "✕"}
                      </button>
                    )}
                    <span className={styles.staffCardArrow}>→</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Staff Modal */}
        {renderAddStaffModal()}
      </>
    );
  }

  // ═══════════════════════════════════════
  // LEVEL 0: Project Detail — List Subtasks
  // ═══════════════════════════════════════
  return (
    <>
      {/* Project Header */}
      <div className={styles.projectDetailHeader}>
        <div>
          <h2 className={styles.projectDetailTitle}>{tree.title}</h2>
          {tree.description && (
            <p className={styles.projectDetailDesc}>{tree.description}</p>
          )}
          <p className={styles.projectDetailMeta}>
            Chủ dự án: {getDisplayName(tree.ownerId)}
          </p>
        </div>
        {isOwner && (
          <button
            className={styles.primaryBtn}
            onClick={() => onCreateSubtask?.(tree.id)}
          >
            ➕ Tạo task chung
          </button>
        )}
      </div>

      {/* Subtasks List */}
      {tree.subtasks && tree.subtasks.length > 0 ? (
        <div className={styles.subtasksList}>
          <h3 className={styles.sectionTitle}>📋 Danh sách Task chung</h3>
          {tree.subtasks.map((subtask) => {
            const stats = calculateSubtaskStats(subtask);
            const memberCount = subtaskMembers[subtask.id]?.length || 0;
            const progressPercent = stats.total > 0 ? Math.round(((stats.approved || 0) / stats.total) * 100) : 0;

            return (
              <div
                key={subtask.id}
                className={styles.subtaskListCard}
                onClick={() => setSelectedSubtask(subtask)}
              >
                <div className={styles.subtaskListMain}>
                  <h4 className={styles.subtaskListTitle}>{subtask.title}</h4>
                  {subtask.description && (
                    <p className={styles.subtaskListDesc}>{subtask.description}</p>
                  )}
                  <div className={styles.subtaskListMeta}>
                    <span>👥 {memberCount} staff</span>
                    <span>📋 {stats.total} task riêng</span>
                    <span>✅ {stats.approved || 0} hoàn thành</span>
                    {stats.pendingApproval > 0 && <span>⏳ {stats.pendingApproval} chờ duyệt</span>}
                    {subtask.requiresEvidence && <span className={styles.evidenceTag}>📎 Evidence</span>}
                  </div>
                </div>
                <div className={styles.subtaskListRight}>
                  <div className={styles.progressRing}>
                    <svg viewBox="0 0 36 36" className={styles.progressSvg}>
                      <path
                        className={styles.progressBg}
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className={styles.progressFill}
                        strokeDasharray={`${progressPercent}, 100`}
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <span className={styles.progressText}>{progressPercent}%</span>
                  </div>
                  <span className={styles.subtaskListArrow}>→</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <div className={styles.emptyStateIcon}>📂</div>
          <p>Chưa có task chung nào.</p>
          {isOwner && <p style={{ fontSize: "13px", color: "#94a3b8" }}>Nhấn &ldquo;Tạo task chung&rdquo; để bắt đầu.</p>}
        </div>
      )}
    </>
  );

  // ═══════════════════════════════════════
  // Shared render functions
  // ═══════════════════════════════════════

  function renderKanbanCard(task: IndividualTask) {
    const isAssignedUser = currentUserId === task.assignedTo;
    const needsEvidence = task.requiresEvidence && !task.evidenceUrl;
    const hasEvidence = !!task.evidenceUrl;
    const isPending = task.approvalStatus === "pending";
    const isApproved = task.approvalStatus === "approved";
    const isRejected = task.approvalStatus === "rejected";
    const canToggle = isAssignedUser && !isPending && !isApproved;
    const canSubmitTask = isAssignedUser && task.executionStatus === "processing" && !isPending && !needsEvidence;
    const canApproveReject = isOwner && isPending;
    const isTaskLoading = actionLoading === task.id;

    return (
      <div key={task.id} className={styles.kanbanCard}>
        <h4 className={styles.kanbanCardTitle}>{task.title}</h4>
        {task.description && (
          <p className={styles.kanbanCardDesc}>{task.description}</p>
        )}

        {/* Badges */}
        <div className={styles.kanbanCardBadges}>
          {task.requiresEvidence && (
            <span className={styles.badgeEvidence}>📎 Evidence</span>
          )}
          {isRejected && (
            <span className={styles.badgeRejected}>❌ Từ chối</span>
          )}
        </div>

        {/* Rejection feedback */}
        {isRejected && task.approvalFeedback && (
          <div className={styles.feedbackBox}>
            <strong>Feedback:</strong> {task.approvalFeedback}
          </div>
        )}

        {/* Actions */}
        <div className={styles.kanbanCardActions}>
          {canToggle && (
            <button
              className={`${styles.actionBtn} ${styles.statusBtn}`}
              onClick={() => handleStatusToggle(task)}
              disabled={isTaskLoading}
            >
              {task.executionStatus === "todo" ? "▶️ Bắt đầu" : "⏸️ Dừng"}
            </button>
          )}

          {isAssignedUser && needsEvidence && task.executionStatus === "processing" && (
            <button
              className={`${styles.actionBtn} ${styles.uploadBtn}`}
              onClick={() => onUploadEvidence?.(task)}
              disabled={isTaskLoading}
            >
              📤 Upload
            </button>
          )}

          {hasEvidence && (
            <button
              className={`${styles.actionBtn} ${styles.viewEvidenceBtn}`}
              onClick={() => onViewEvidence?.(task)}
              disabled={isTaskLoading}
            >
              👁️ Evidence
            </button>
          )}

          {canSubmitTask && (
            <button
              className={`${styles.actionBtn} ${styles.submitBtn}`}
              onClick={() => handleSubmit(task)}
              disabled={isTaskLoading}
            >
              ✅ Nộp duyệt
            </button>
          )}

          {canApproveReject && (
            <>
              <button
                className={`${styles.actionBtn} ${styles.approveBtn}`}
                onClick={() => handleApprove(task)}
                disabled={isTaskLoading}
              >
                ✅ Duyệt
              </button>
              <button
                className={`${styles.actionBtn} ${styles.rejectBtn}`}
                onClick={() => setRejectModal({ task, feedback: "" })}
                disabled={isTaskLoading}
              >
                ❌ Từ chối
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  function renderRejectModal() {
    if (!rejectModal) return null;
    return (
      <div className={styles.modalOverlay} onClick={() => setRejectModal(null)}>
        <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
          <div className={styles.modalHeader}>
            <h3>Từ chối Task</h3>
            <button onClick={() => setRejectModal(null)} className={styles.modalCloseBtn}>✕</button>
          </div>
          <div className={styles.modalBody}>
            <p style={{ marginBottom: "12px", fontSize: "14px", color: "#64748b" }}>
              Task: <strong>{rejectModal.task.title}</strong>
            </p>
            <label style={{ display: "block", marginBottom: "8px", fontWeight: "500", fontSize: "14px" }}>
              Feedback (bắt buộc, tối thiểu 5 ký tự) *
            </label>
            <textarea
              value={rejectModal.feedback}
              onChange={(e) => setRejectModal({ ...rejectModal, feedback: e.target.value })}
              placeholder="Giải thích lý do từ chối..."
              rows={4}
              className={styles.modalTextarea}
              autoFocus
            />
            <div className={styles.modalActions}>
              <button
                onClick={() => setRejectModal(null)}
                disabled={!!actionLoading}
                className={styles.cancelBtn}
              >
                Hủy
              </button>
              <button
                onClick={handleReject}
                disabled={!!actionLoading || rejectModal.feedback.trim().length < 5}
                className={styles.dangerBtn}
              >
                {actionLoading ? "Đang xử lý..." : "Từ chối Task"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderAddStaffModal() {
    if (!addStaffModal) return null;
    const existingMembers = subtaskMembers[addStaffModal] || [];
    const availableMembers = groupMembersList.filter((m) => !existingMembers.includes(m.id));

    return (
      <div className={styles.modalOverlay} onClick={() => setAddStaffModal(null)}>
        <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
          <div className={styles.modalHeader}>
            <h3>Thêm Staff vào Task chung</h3>
            <button onClick={() => setAddStaffModal(null)} className={styles.modalCloseBtn}>✕</button>
          </div>
          <div className={styles.modalBody}>
            <p style={{ marginBottom: "16px", fontSize: "14px", color: "#64748b" }}>
              Chọn staff từ danh sách thành viên nhóm:
            </p>
            {availableMembers.length === 0 ? (
              <p style={{ color: "#94a3b8", fontStyle: "italic", textAlign: "center", padding: "20px" }}>
                Tất cả thành viên nhóm đã được thêm vào task chung này
              </p>
            ) : (
              <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                {availableMembers.map((member) => (
                  <div key={member.id} className={styles.addStaffRow}>
                    <div>
                      <div style={{ fontWeight: "500" }}>{getDisplayName(member.id)}</div>
                      <div style={{ fontSize: "12px", color: "#94a3b8" }}>{member.username}</div>
                    </div>
                    <button
                      onClick={() => handleAddStaff(member.id)}
                      disabled={actionLoading === `add-staff-${member.id}`}
                      className={styles.primaryBtnSmall}
                    >
                      {actionLoading === `add-staff-${member.id}` ? "..." : "+ Thêm"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
}