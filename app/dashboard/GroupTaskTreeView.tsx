"use client";

import { useState, useEffect } from "react";
import {
  GroupTaskTree,
  SubtaskWithIndividualTasks,
  IndividualTask,
} from "../../lib/types/hierarchy";
import {
  getGroupTaskTree,
  calculateSubtaskStats,
  canCreateSubtask,
  canCreateIndividualTask,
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
  const [expandedSubtasks, setExpandedSubtasks] = useState<Set<string>>(new Set());
  const [usernames, setUsernames] = useState<Record<string, string>>({});
  const [rejectModal, setRejectModal] = useState<{
    task: IndividualTask;
    feedback: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [subtaskMembers, setSubtaskMembers] = useState<Record<string, string[]>>({});
  const [addStaffModal, setAddStaffModal] = useState<{
    subtaskId: string;
    groupId: string;
  } | null>(null);
  const [groupMembers, setGroupMembers] = useState<Array<{ id: string; username: string; displayName?: string }>>([]);

  useEffect(() => {
    loadTree();
  }, [groupTaskId]);

  async function loadTree() {
    try {
      setLoading(true);
      setError(null);
      const data = await getGroupTaskTree(groupTaskId);
      setTree(data);

      // Collect all user IDs to fetch usernames
      const userIds = new Set<string>();
      userIds.add(data.ownerId);
      
      // Fetch subtask members for each subtask
      const membersMap: Record<string, string[]> = {};
      if (data.subtasks) {
        await Promise.all(
          data.subtasks.map(async (subtask) => {
            try {
              const members = await getSubtaskMembers(subtask.id);
              const memberUserIds = members.map((m) => m.userId);
              membersMap[subtask.id] = memberUserIds;
              memberUserIds.forEach((userId) => userIds.add(userId));
            } catch (err) {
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

      // Fetch group members for Add Staff modal
      if (data.groupId) {
        try {
          const members = await getGroupMembers(data.groupId);
          const validMembers = members
            .filter((m) => m.username)
            .map((m) => ({
              id: m.id,
              username: m.username!,
              displayName: undefined,
            }));
          setGroupMembers(validMembers);
          validMembers.forEach((member) => userIds.add(member.id));
        } catch (err) {
          console.error("Failed to fetch group members:", err);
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

      // Auto-expand all subtasks by default
      if (data.subtasks) {
        setExpandedSubtasks(new Set(data.subtasks.map((s) => s.id)));
      }
    } catch (err: any) {
      setError(err.message || "Failed to load task tree");
    } finally {
      setLoading(false);
    }
  }

  function toggleSubtask(subtaskId: string) {
    setExpandedSubtasks((prev) => {
      const next = new Set(prev);
      if (next.has(subtaskId)) {
        next.delete(subtaskId);
      } else {
        next.add(subtaskId);
      }
      return next;
    });
  }

  async function handleStatusToggle(task: IndividualTask) {
    if (actionLoading) return;
    const newStatus = task.executionStatus === "todo" ? "processing" : "todo";
    
    try {
      setActionLoading(task.id);
      await updateIndividualTaskStatus(task.id, newStatus);
      await loadTree();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed to update status");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleSubmit(task: IndividualTask) {
    if (actionLoading) return;
    
    try {
      setActionLoading(task.id);
      await submitIndividualTask(task.id);
      await loadTree();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed to submit task");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleApprove(task: IndividualTask) {
    if (actionLoading) return;
    
    try {
      setActionLoading(task.id);
      await approveIndividualTask(task.id);
      await loadTree();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed to approve task");
    } finally {
      setActionLoading(null);
    }
  }

  function openRejectModal(task: IndividualTask) {
    setRejectModal({ task, feedback: "" });
  }

  async function handleReject() {
    if (!rejectModal || actionLoading) return;
    if (rejectModal.feedback.trim().length < 5) {
      alert("Feedback must be at least 5 characters");
      return;
    }

    try {
      setActionLoading(rejectModal.task.id);
      await rejectIndividualTask(rejectModal.task.id, rejectModal.feedback.trim());
      setRejectModal(null);
      await loadTree();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed to reject task");
    } finally {
      setActionLoading(null);
    }
  }

  function openAddStaffModal(subtaskId: string) {
    if (!tree || !tree.groupId) return;
    setAddStaffModal({ subtaskId, groupId: tree.groupId });
  }

  async function handleAddStaff(userId: string) {
    if (!addStaffModal || actionLoading) return;

    try {
      setActionLoading(`add-staff-${userId}`);
      await addStaffToSubtask(addStaffModal.subtaskId, userId);
      await loadTree();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed to add staff");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleRemoveStaff(subtaskId: string, userId: string) {
    if (actionLoading) return;
    if (!confirm("Remove this staff member from the subtask?")) return;

    try {
      setActionLoading(`remove-${userId}`);
      await removeStaffFromSubtask(subtaskId, userId);
      await loadTree();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || "Failed to remove staff");
    } finally {
      setActionLoading(null);
    }
  }

  function getStatusClass(status: string) {
    switch (status) {
      case "todo":
        return styles.statusTodo;
      case "processing":
        return styles.statusProcessing;
      case "done":
        return styles.statusDone;
      default:
        return styles.statusTodo;
    }
  }

  function getApprovalClass(status: string) {
    switch (status) {
      case "pending":
        return styles.approvalPending;
      case "approved":
        return styles.approvalApproved;
      case "rejected":
        return styles.approvalRejected;
      default:
        return "";
    }
  }

  function renderIndividualTask(task: IndividualTask) {
    const isAssignedUser = currentUserId === task.assignedTo;
    const isOwner = isGroupOwner || (tree && tree.ownerId === currentUserId);
    const needsEvidence = task.requiresEvidence && !task.evidenceUrl;
    const hasEvidence = task.evidenceUrl;
    const isPending = task.approvalStatus === "pending";
    const isApproved = task.approvalStatus === "approved";
    const isRejected = task.approvalStatus === "rejected";
    const canToggleStatus = isAssignedUser && !isPending && !isApproved;
    const canSubmit = isAssignedUser && task.executionStatus === "processing" && !isPending && !needsEvidence;
    const canApproveReject = isOwner && isPending;
    const isLoading = actionLoading === task.id;

    return (
      <div key={task.id} className={styles.individualTaskCard}>
        <div className={styles.taskInfo}>
          <div className={styles.taskTitleRow}>
            <h4 className={styles.taskTitle}>{task.title}</h4>
            {task.requiresEvidence && (
              <span className={styles.evidenceBadge}>📎 Evidence Required</span>
            )}
          </div>
          {task.description && (
            <p style={{ fontSize: "13px", color: "#64748b", marginTop: "4px" }}>
              {task.description}
            </p>
          )}
          <div className={styles.taskMeta}>
            <span className={styles.assignedTo}>
              👤 {usernames[task.assignedTo] || task.assignedTo.slice(0, 8)}
            </span>
            <span className={`${styles.statusBadge} ${getStatusClass(task.executionStatus)}`}>
              {task.executionStatus}
            </span>
            {task.approvalStatus && (
              <span className={`${styles.approvalBadge} ${getApprovalClass(task.approvalStatus)}`}>
                {task.approvalStatus}
              </span>
            )}
          </div>
          {isRejected && task.approvalFeedback && (
            <div style={{ marginTop: "8px", padding: "8px", background: "#fef2f2", borderRadius: "4px", border: "1px solid #fecaca" }}>
              <strong style={{ fontSize: "12px", color: "#dc2626" }}>Feedback:</strong>
              <p style={{ fontSize: "12px", color: "#991b1b", marginTop: "4px" }}>{task.approvalFeedback}</p>
            </div>
          )}
        </div>

        <div className={styles.taskActions}>
          {/* Staff: Status Toggle */}
          {canToggleStatus && (
            <button
              className={`${styles.actionBtn} ${styles.statusBtn}`}
              onClick={() => handleStatusToggle(task)}
              disabled={isLoading}
            >
              {task.executionStatus === "todo" ? "▶️ Start" : "⏸️ Pause"}
            </button>
          )}

          {/* Staff: Upload Evidence */}
          {isAssignedUser && needsEvidence && task.executionStatus === "processing" && (
            <button
              className={`${styles.actionBtn} ${styles.uploadBtn}`}
              onClick={() => onUploadEvidence?.(task)}
              disabled={isLoading}
            >
              📤 Upload Evidence
            </button>
          )}

          {/* Anyone: View Evidence */}
          {hasEvidence && (
            <button
              className={`${styles.actionBtn} ${styles.viewEvidenceBtn}`}
              onClick={() => onViewEvidence?.(task)}
              disabled={isLoading}
            >
              👁️ View Evidence
            </button>
          )}

          {/* Staff: Submit for Approval */}
          {canSubmit && (
            <button
              className={`${styles.actionBtn} ${styles.submitBtn}`}
              onClick={() => handleSubmit(task)}
              disabled={isLoading}
            >
              ✅ Submit for Approval
            </button>
          )}

          {/* Owner: Approve */}
          {canApproveReject && (
            <>
              <button
                className={`${styles.actionBtn} ${styles.approveBtn}`}
                onClick={() => handleApprove(task)}
                disabled={isLoading}
              >
                ✅ Approve
              </button>
              <button
                className={`${styles.actionBtn} ${styles.rejectBtn}`}
                onClick={() => openRejectModal(task)}
                disabled={isLoading}
              >
                ❌ Reject
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  function renderSubtask(subtask: SubtaskWithIndividualTasks) {
    const isExpanded = expandedSubtasks.has(subtask.id);
    const stats = calculateSubtaskStats(subtask);
    const isOwner = isGroupOwner || (tree && canCreateIndividualTask(tree.ownerId, currentUserId));

    return (
      <div key={subtask.id} className={styles.subtaskCard}>
        <div className={styles.subtaskHeader}>
          <div className={styles.subtaskTitleRow}>
            <button
              className={`${styles.expandBtn} ${isExpanded ? styles.expanded : ""}`}
              onClick={() => toggleSubtask(subtask.id)}
            >
              ▶
            </button>
            <h3 className={styles.subtaskTitle}>{subtask.title}</h3>
            {subtask.requiresEvidence && (
              <span className={styles.evidenceBadge}>📎 Requires Evidence</span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div className={styles.subtaskStats}>
              <span className={styles.statItem}>
                📋 {stats.total} tasks
              </span>
              <span className={styles.statItem}>
                ✅ {stats.done}/{stats.total}
              </span>
              <span className={styles.statItem}>
                ⏳ {stats.pendingApproval} pending
              </span>
              <span className={styles.statItem}>
                👥 {subtaskMembers[subtask.id]?.length || 0} staff
              </span>
            </div>

            {isOwner && (
              <>
                <button
                  className={styles.addIndividualBtn}
                  onClick={() => openAddStaffModal(subtask.id)}
                  style={{ marginRight: "8px" }}
                >
                  👥 Add Staff
                </button>
                <button
                  className={styles.addIndividualBtn}
                  onClick={() => onCreateIndividualTask?.(subtask.id)}
                >
                  ➕ Add Task
                </button>
              </>
            )}
          </div>
        </div>

        {subtask.description && (
          <p style={{ fontSize: "14px", color: "#64748b", margin: "8px 0 0 36px" }}>
            {subtask.description}
          </p>
        )}

        {isExpanded && (
          <div style={{ marginLeft: "36px", marginTop: "16px" }}>
            {/* Staff Members Section */}
            {(() => {
              const members = subtaskMembers[subtask.id];
              return members && members.length > 0 && (
                <div style={{ marginBottom: "20px" }}>
                  <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "#475569" }}>
                    👥 Staff Members ({members.length})
                  </h4>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {members.map((userId) => {
                    const staffTasks = subtask.individualTasks?.filter((t) => t.assignedTo === userId) || [];
                    const doneTasks = staffTasks.filter((t) => t.approvalStatus === "approved").length;
                    
                    return (
                      <div
                        key={userId}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "8px 12px",
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "6px",
                          fontSize: "13px",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: "500" }}>
                            {usernames[userId] || userId.slice(0, 8)}
                          </div>
                          <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                            {staffTasks.length} task{staffTasks.length !== 1 ? "s" : ""} · {doneTasks} done
                          </div>
                        </div>
                        {isOwner && (
                          <button
                            onClick={() => handleRemoveStaff(subtask.id, userId)}
                            disabled={actionLoading === `remove-${userId}`}
                            style={{
                              padding: "4px 8px",
                              border: "none",
                              borderRadius: "4px",
                              background: "#fee2e2",
                              color: "#dc2626",
                              cursor: "pointer",
                              fontSize: "11px",
                              fontWeight: "500",
                              opacity: actionLoading === `remove-${userId}` ? 0.5 : 1,
                            }}
                            title="Remove staff"
                          >
                            {actionLoading === `remove-${userId}` ? "..." : "✕"}
                          </button>
                        )}
                      </div>
                    );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Individual Tasks Section */}
            <div>
              <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "12px", color: "#475569" }}>
                📋 Individual Tasks
              </h4>
              <div className={styles.individualTasksContainer}>
                {subtask.individualTasks && subtask.individualTasks.length > 0 ? (
                  subtask.individualTasks.map((task) => renderIndividualTask(task))
                ) : (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyStateIcon}>📝</div>
                    <p>No individual tasks yet. Click &ldquo;Add Task&rdquo; to create one.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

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
        <button onClick={loadTree} style={{ marginTop: "12px" }}>
          Retry
        </button>
      </div>
    );
  }

  if (!tree) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.emptyStateIcon}>🤔</div>
        <p>Group task not found</p>
      </div>
    );
  }

  const isOwner = isGroupOwner || canCreateSubtask(tree.ownerId, currentUserId);

  return (
    <>
      {/* Add Staff Modal */}
      {addStaffModal && (
        <div className={styles.modalOverlay} onClick={() => setAddStaffModal(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Add Staff to Subtask</h3>
              <button onClick={() => setAddStaffModal(null)} className={styles.modalCloseBtn}>
                ✕
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ marginBottom: "16px", fontSize: "14px", color: "#64748b" }}>
                Select staff members from the group to add to this subtask:
              </p>
              {groupMembers.length === 0 ? (
                <p style={{ color: "#94a3b8", fontStyle: "italic" }}>No group members available</p>
              ) : (
                <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                  {groupMembers
                    .filter((member) => !subtaskMembers[addStaffModal.subtaskId]?.includes(member.id))
                    .map((member) => (
                      <div
                        key={member.id}
                        style={{
                          padding: "12px",
                          border: "1px solid #e2e8f0",
                          borderRadius: "6px",
                          marginBottom: "8px",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          background: "white",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: "500" }}>
                            {usernames[member.id] || member.username}
                          </div>
                          <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                            {member.username}
                          </div>
                        </div>
                        <button
                          onClick={() => handleAddStaff(member.id)}
                          disabled={actionLoading === `add-staff-${member.id}`}
                          style={{
                            padding: "6px 12px",
                            border: "none",
                            borderRadius: "4px",
                            background: "#3b82f6",
                            color: "white",
                            cursor: "pointer",
                            fontSize: "13px",
                            opacity: actionLoading === `add-staff-${member.id}` ? 0.5 : 1,
                          }}
                        >
                          {actionLoading === `add-staff-${member.id}` ? "Adding..." : "+ Add"}
                        </button>
                      </div>
                    ))}
                  {groupMembers.every((m) => subtaskMembers[addStaffModal.subtaskId]?.includes(m.id)) && (
                    <p style={{ color: "#94a3b8", fontStyle: "italic", textAlign: "center", padding: "20px" }}>
                      All group members have already been added to this subtask
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModal && (
        <div className={styles.modalOverlay} onClick={() => setRejectModal(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Reject Task</h3>
              <button onClick={() => setRejectModal(null)} className={styles.modalCloseBtn}>
                ✕
              </button>
            </div>
            <div className={styles.modalBody}>
              <p style={{ marginBottom: "12px", fontSize: "14px", color: "#64748b" }}>
                Task: <strong>{rejectModal.task.title}</strong>
              </p>
              <label style={{ display: "block", marginBottom: "8px", fontWeight: "500" }}>
                Feedback (required, min 5 characters) *
              </label>
              <textarea
                value={rejectModal.feedback}
                onChange={(e) => setRejectModal({ ...rejectModal, feedback: e.target.value })}
                placeholder="Explain what needs to be improved..."
                rows={4}
                style={{
                  width: "100%",
                  padding: "10px",
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                  fontSize: "14px",
                  resize: "vertical",
                }}
                autoFocus
              />
              <div style={{ display: "flex", gap: "12px", marginTop: "16px", justifyContent: "flex-end" }}>
                <button
                  onClick={() => setRejectModal(null)}
                  disabled={!!actionLoading}
                  style={{
                    padding: "8px 16px",
                    border: "1px solid #ddd",
                    borderRadius: "6px",
                    background: "white",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleReject}
                  disabled={!!actionLoading || rejectModal.feedback.trim().length < 5}
                  style={{
                    padding: "8px 16px",
                    border: "none",
                    borderRadius: "6px",
                    background: "#dc2626",
                    color: "white",
                    cursor: "pointer",
                    opacity: actionLoading || rejectModal.feedback.trim().length < 5 ? 0.5 : 1,
                  }}
                >
                  {actionLoading ? "Rejecting..." : "Reject Task"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={styles.treeContainer}>
      {/* Level 1: Group Task */}
      <div className={styles.groupTaskCard}>
        <div className={styles.groupTaskHeader}>
          <div>
            <h2 className={styles.groupTaskTitle}>{tree.title}</h2>
            {tree.description && (
              <p className={styles.groupTaskDesc}>{tree.description}</p>
            )}
          </div>
          <div className={styles.groupTaskActions}>
            {isOwner && (
              <button
                className={styles.addSubtaskBtn}
                onClick={() => onCreateSubtask?.(tree.id)}
              >
                ➕ Add Subtask
              </button>
            )}
          </div>
        </div>

        {/* Level 2: Subtasks */}
        {tree.subtasks && tree.subtasks.length > 0 ? (
          <div className={styles.subtasksContainer}>
            {tree.subtasks.map((subtask) => renderSubtask(subtask))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <div className={styles.emptyStateIcon}>📂</div>
            <p>
              No subtasks yet.
              {isOwner && " Click 'Add Subtask' to create phases or milestones for this project."}
            </p>
          </div>
        )}
      </div>
      </div>
    </>
  );
}
