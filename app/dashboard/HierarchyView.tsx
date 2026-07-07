"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import styles from "./HierarchyView.module.css";
import {
  GroupTaskTree,
  SubtaskWithIndividualTasks,
  IndividualTask,
} from "../../lib/types/hierarchy";
import {
  getGroupTaskTree,
  createSubtask,
  createIndividualTask,
  addStaffToSubtask,
  removeStaffFromSubtask,
  getSubtaskMembers,
  submitIndividualTask,
  approveIndividualTask,
  rejectIndividualTask,
  updateIndividualTaskStatus,
  softDeleteTask,
  uploadEvidence,
} from "../../lib/services/hierarchyService";

/* ── Types ── */
interface GroupInfo {
  id: string;
  name: string;
  ownerId: string;
  members?: Array<{ userId: string; role: string }>;
}

interface GroupTaskBasic {
  id: string;
  title: string;
  description?: string;
  groupId: string;
}

interface UserInfo {
  id: string;
  username?: string;
  email?: string;
  fullName?: string;
}

interface Props {
  group: GroupInfo;
  groupTasks: GroupTaskBasic[];
  currentUserId: string;
  onClose: () => void;
  onCreateGroupTask?: (title: string, desc: string) => Promise<void>;
}

/* ── Avatar colors ── */
const COLORS = [
  "#4f46e5", "#059669", "#d97706", "#dc2626", "#7c3aed",
  "#0891b2", "#be185d", "#ca8a04", "#16a34a", "#9333ea",
];
function avatarColor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = id.charCodeAt(i) + ((h << 5) - h);
  return COLORS[Math.abs(h) % COLORS.length];
}
function initials(name: string) {
  if (!name) return "?";
  return name.split(" ").filter(Boolean).map((w) => w[0] || "").join("").toUpperCase().slice(0, 2) || "?";
}

/* ═══════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════ */
export default function HierarchyView({
  group,
  groupTasks,
  currentUserId,
  onClose,
  onCreateGroupTask,
}: Props) {
  const isOwner = currentUserId === group.ownerId;

  /* ── State ── */
  const [trees, setTrees] = useState<Record<string, GroupTaskTree>>({});
  const [selectedGT, setSelectedGT] = useState<string | null>(null);
  const [expandedGTs, setExpandedGTs] = useState<Set<string>>(new Set());
  const [selectedSubtask, setSelectedSubtask] = useState<string | null>(null);
  const [filterStaff, setFilterStaff] = useState<string | null>(null);
  const [users, setUsers] = useState<Record<string, UserInfo>>({});
  const [subtaskMembers, setSubtaskMembers] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Popup state
  const [popup, setPopup] = useState<string | null>(null);
  const [popupData, setPopupData] = useState<Record<string, string>>({});
  const [settingsOpen, setSettingsOpen] = useState<string | null>(null);
  const [rejectTaskId, setRejectTaskId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState("");

  /* ── Load tree for a group task ── */
  const loadTree = useCallback(async (gtId: string) => {
    try {
      const tree = await getGroupTaskTree(gtId);
      setTrees((p) => ({ ...p, [gtId]: tree }));
      // Load members for each subtask
      if (tree.subtasks) {
        for (const st of tree.subtasks) {
          try {
            const members = await getSubtaskMembers(st.id);
            setSubtaskMembers((p) => ({
              ...p,
              [st.id]: members.map((m) => m.userId),
            }));
          } catch { /* ignore */ }
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to load";
      setError(msg);
    }
  }, []);

  /* ── Bulk load user info ── */
  const loadUsers = useCallback(async (ids: string[]) => {
    const missing = ids.filter((id) => !users[id]);
    if (!missing.length) return;
    try {
      const res = await fetch("/api/users/by-ids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: missing }),
      });
      if (res.ok) {
        const data: UserInfo[] = await res.json();
        const map: Record<string, UserInfo> = {};
        data.forEach((u) => (map[u.id] = u));
        setUsers((p) => ({ ...p, ...map }));
      }
    } catch { /* ignore */ }
  }, [users]);

  /* ── Initial load ── */
  useEffect(() => {
    if (groupTasks.length > 0) {
      setLoading(true);
      Promise.all(groupTasks.map((gt) => loadTree(gt.id))).finally(() =>
        setLoading(false)
      );
      // Auto-select first
      if (!selectedGT && groupTasks.length > 0) {
        setSelectedGT(groupTasks[0]!.id);
        setExpandedGTs(new Set([groupTasks[0]!.id]));
      }
    }
    // Load group member info
    if (group.members) {
      loadUsers(group.members.map((m) => m.userId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupTasks.length]);

  /* ── Load user info when trees change ── */
  useEffect(() => {
    const ids = new Set<string>();
    Object.values(trees).forEach((tree) => {
      tree.subtasks?.forEach((st) => {
        st.individualTasks?.forEach((it) => {
          if (it.assignedTo) ids.add(it.assignedTo);
        });
      });
    });
    Object.values(subtaskMembers).forEach((mems) =>
      mems.forEach((id) => ids.add(id))
    );
    if (ids.size) loadUsers(Array.from(ids));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trees, subtaskMembers]);

  /* ── Derived data ── */
  const currentTree = selectedGT ? trees[selectedGT] : null;
  const currentSubtask: SubtaskWithIndividualTasks | null = useMemo(() => {
    if (!currentTree || !selectedSubtask) return null;
    return currentTree.subtasks?.find((s) => s.id === selectedSubtask) || null;
  }, [currentTree, selectedSubtask]);

  // All individual tasks for the current subtask
  const allTasks: IndividualTask[] = currentSubtask?.individualTasks || [];

  // Filter by staff
  const filteredTasks = filterStaff
    ? allTasks.filter((t) => t.assignedTo === filterStaff)
    : allTasks;

  // Kanban columns
  const todoTasks = filteredTasks.filter((t) => t.executionStatus === "todo");
  const processingTasks = filteredTasks.filter((t) => t.executionStatus === "processing");
  const pendingTasks = filteredTasks.filter(
    (t) => t.approvalStatus === "pending" && t.executionStatus === "done"
  );
  const doneTasks = filteredTasks.filter(
    (t) => t.approvalStatus === "approved" && t.executionStatus === "done"
  );

  // Staff list for current subtask
  const currentStaffIds: string[] = selectedSubtask
    ? subtaskMembers[selectedSubtask] || []
    : [];

  // Staff with pending counts
  const staffPendingCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allTasks.forEach((t) => {
      if (t.approvalStatus === "pending" && t.executionStatus === "done") {
        counts[t.assignedTo] = (counts[t.assignedTo] || 0) + 1;
      }
    });
    return counts;
  }, [allTasks]);

  // Staff task counts
  const staffTaskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allTasks.forEach((t) => {
      counts[t.assignedTo] = (counts[t.assignedTo] || 0) + 1;
    });
    return counts;
  }, [allTasks]);

  const userName = (id: string) =>
    users[id]?.fullName || users[id]?.username || id.slice(0, 8);

  /* ── Handlers ── */
  const toggleGT = (gtId: string) => {
    setExpandedGTs((p) => {
      const n = new Set(p);
      n.has(gtId) ? n.delete(gtId) : n.add(gtId);
      return n;
    });
    setSelectedGT(gtId);
    if (!trees[gtId]) loadTree(gtId);
    // Auto-select first subtask
    const tree = trees[gtId];
    if (tree?.subtasks?.length) {
      setSelectedSubtask(tree.subtasks[0]!.id);
    } else {
      setSelectedSubtask(null);
    }
    setFilterStaff(null);
  };

  const selectSubtask = (stId: string) => {
    setSelectedSubtask(stId);
    setFilterStaff(null);
  };

  const refreshCurrent = async () => {
    if (selectedGT) await loadTree(selectedGT);
  };

  // Create group task
  const handleCreateGT = async () => {
    const title = popupData.title?.trim();
    if (!title || !onCreateGroupTask) return;
    try {
      await onCreateGroupTask(title, popupData.desc || "");
      setPopup(null);
      setPopupData({});
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Create subtask
  const handleCreateSubtask = async () => {
    const title = popupData.title?.trim();
    if (!title || !selectedGT) return;
    try {
      await createSubtask({ groupTaskId: selectedGT, title, description: popupData.desc });
      await refreshCurrent();
      setPopup(null);
      setPopupData({});
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Create individual task
  const handleCreateIndividual = async () => {
    const title = popupData.title?.trim();
    const assignedTo = popupData.assignedTo;
    if (!title || !assignedTo || !selectedSubtask) return;
    try {
      await createIndividualTask({
        subtaskId: selectedSubtask,
        title,
        description: popupData.desc,
        assignedTo,
        requiresEvidence: popupData.requiresEvidence === "true",
      });
      await refreshCurrent();
      setPopup(null);
      setPopupData({});
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Add staff to subtask
  const handleAddStaff = async () => {
    const userId = popupData.staffId;
    if (!userId || !selectedSubtask) return;
    try {
      await addStaffToSubtask(selectedSubtask, userId);
      setSubtaskMembers((p) => ({
        ...p,
        [selectedSubtask]: [...(p[selectedSubtask] || []), userId],
      }));
      setPopup(null);
      setPopupData({});
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Remove staff
  const handleRemoveStaff = async (userId: string) => {
    if (!selectedSubtask) return;
    try {
      await removeStaffFromSubtask(selectedSubtask, userId);
      setSubtaskMembers((p) => ({
        ...p,
        [selectedSubtask]: (p[selectedSubtask] || []).filter((id) => id !== userId),
      }));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Status transitions (staff)
  const handleStatusChange = async (task: IndividualTask, newStatus: "todo" | "processing") => {
    try {
      await updateIndividualTaskStatus(task.id, newStatus);
      await refreshCurrent();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Submit for approval
  const handleSubmit = async (taskId: string) => {
    try {
      await submitIndividualTask(taskId);
      await refreshCurrent();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Approve
  const handleApprove = async (taskId: string) => {
    try {
      await approveIndividualTask(taskId);
      await refreshCurrent();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Reject
  const handleReject = async () => {
    if (!rejectTaskId) return;
    try {
      await rejectIndividualTask(rejectTaskId, rejectFeedback);
      setRejectTaskId(null);
      setRejectFeedback("");
      await refreshCurrent();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Delete subtask/group task
  const handleDelete = async (taskId: string) => {
    if (!confirm("Bạn có chắc muốn xóa?")) return;
    try {
      await softDeleteTask(taskId);
      await refreshCurrent();
      if (selectedSubtask === taskId) setSelectedSubtask(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Upload evidence
  const handleUploadEvidence = async (taskId: string) => {
    const url = prompt("Nhập URL bằng chứng (hình ảnh/link):");
    if (!url) return;
    try {
      await uploadEvidence({ taskId, evidenceUrl: url });
      await refreshCurrent();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  // Drag & drop for staff
  const handleDragStart = (e: React.DragEvent, task: IndividualTask) => {
    if (!isOwner && task.assignedTo !== currentUserId) return;
    e.dataTransfer.setData("taskId", task.id);
    e.dataTransfer.setData("currentStatus", task.executionStatus);
    e.dataTransfer.setData("assignedTo", task.assignedTo);
  };

  const handleDrop = async (e: React.DragEvent, targetStatus: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("taskId");
    const currentStatus = e.dataTransfer.getData("currentStatus");
    const assignedTo = e.dataTransfer.getData("assignedTo");
    if (!taskId || currentStatus === targetStatus) return;

    // Staff can only move their own tasks: todo <-> processing
    if (!isOwner && assignedTo !== currentUserId) return;

    if (targetStatus === "todo" || targetStatus === "processing") {
      await handleStatusChange({ id: taskId, assignedTo } as IndividualTask, targetStatus);
    } else if (targetStatus === "pending") {
      await handleSubmit(taskId);
    }
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  /* ── Group members not yet in subtask ── */
  const availableMembers = useMemo(() => {
    if (!group.members) return [];
    return group.members.filter(
      (m) => !currentStaffIds.includes(m.userId) && m.userId !== group.ownerId
    );
  }, [group.members, currentStaffIds, group.ownerId]);

  /* ═══════════════════ RENDER ═══════════════════ */

  // Task card render
  const renderTaskCard = (task: IndividualTask) => {
    const isMyTask = task.assignedTo === currentUserId;
    const isPending = task.approvalStatus === "pending" && task.executionStatus === "done";
    const isDone = task.approvalStatus === "approved";
    const cardClass = [
      styles.taskCard,
      task.executionStatus === "processing" ? styles.taskCardProcessing : "",
      isPending ? styles.taskCardPending : "",
      isDone ? styles.taskCardDone : "",
    ].join(" ");

    return (
      <div
        key={task.id}
        className={cardClass}
        draggable={isOwner || isMyTask}
        onDragStart={(e) => handleDragStart(e, task)}
      >
        {isPending && <span className={styles.pendingTag}>Chờ duyệt</span>}
        {task.requiresEvidence && (
          <span
            className={`${styles.taskCardBadge} ${task.evidenceUrl ? styles.badgeEvidenceUploaded : styles.badgeEvidence
              }`}
          >
            {task.evidenceUrl ? "✓ Đã có bằng chứng" : "⚠ Cần bằng chứng"}
          </span>
        )}
        <div className={styles.taskTitle}>{task.title}</div>
        {task.description && <div className={styles.taskDesc}>{task.description}</div>}
        <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>
          👤 {userName(task.assignedTo)}
        </div>
        {task.evidenceUrl && (
          <a
            href={task.evidenceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.evidenceLink}
          >
            📎 Xem bằng chứng
          </a>
        )}
        {/* Action buttons */}
        <div className={styles.taskActions}>
          {/* Staff: move to processing */}
          {isMyTask && task.executionStatus === "todo" && (
            <button
              className={styles.statusBtn}
              onClick={() => handleStatusChange(task, "processing")}
            >
              ▶ Bắt đầu
            </button>
          )}
          {/* Staff: submit for approval */}
          {isMyTask && task.executionStatus === "processing" && !task.approvalStatus && (
            <>
              {task.requiresEvidence && !task.evidenceUrl && (
                <button
                  className={styles.submitBtn}
                  onClick={() => handleUploadEvidence(task.id)}
                >
                  📤 Upload
                </button>
              )}
              <button className={styles.submitBtn} onClick={() => handleSubmit(task.id)}>
                📋 Nộp duyệt
              </button>
            </>
          )}
          {/* Owner: approve/reject */}
          {isOwner && isPending && (
            <>
              <button className={styles.approveBtn} onClick={() => handleApprove(task.id)}>
                ✓ Duyệt
              </button>
              <button
                className={styles.rejectBtn}
                onClick={() => {
                  setRejectTaskId(task.id);
                  setRejectFeedback("");
                }}
              >
                ✗ Từ chối
              </button>
            </>
          )}
          {/* Owner: delete */}
          {isOwner && (
            <button
              className={styles.rejectBtn}
              onClick={() => handleDelete(task.id)}
              title="Xóa task"
            >
              🗑
            </button>
          )}
        </div>
        {task.approvalStatus === "rejected" && task.approvalFeedback && (
          <div style={{ marginTop: 6, fontSize: 11, color: "#dc2626", background: "#fef2f2", padding: "4px 8px", borderRadius: 4 }}>
            Lý do từ chối: {task.approvalFeedback}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <span>Đang tải dữ liệu...</span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* ══ TOP HEADER ══ */}
      <div className={styles.topHeader}>
        <div className={styles.topHeaderLeft}>
          <span className={styles.topHeaderIcon}>📁</span>
          <div className={styles.topHeaderInfo}>
            <h1>Quản lý Task - {group.name}</h1>
            <p>
              {isOwner ? "👑 Owner/Leader" : "👤 Staff"} • {groupTasks.length} dự án •{" "}
              {group.members?.length || 0} thành viên
            </p>
          </div>
        </div>
        <div className={styles.topHeaderActions}>
          {isOwner && (
            <button
              className={styles.topHeaderBtn}
              onClick={() => {
                setPopup("createGT");
                setPopupData({});
              }}
            >
              + Tạo dự án mới
            </button>
          )}
          <button className={styles.closeBtn} onClick={onClose}>
            ✕ Đóng
          </button>
        </div>
      </div>

      {/* ══ ERROR ══ */}
      {error && (
        <div className={styles.errorAlert}>
          {error}
          <button className={styles.dismissBtn} onClick={() => setError(null)}>✕</button>
        </div>
      )}

      {/* ══ SPLIT LAYOUT ══ */}
      <div className={styles.splitLayout}>
        {/* ── SIDEBAR ── */}
        <div className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <h2>📂 Danh sách dự án</h2>
            {isOwner && (
              <button
                className={styles.addProjectBtn}
                onClick={() => {
                  setPopup("createGT");
                  setPopupData({});
                }}
                title="Tạo dự án mới"
              >
                +
              </button>
            )}
          </div>
          <div className={styles.sidebarContent}>
            {groupTasks.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>📋</div>
                <div>Chưa có dự án nào</div>
              </div>
            ) : (
              groupTasks.map((gt) => {
                const isOpen = expandedGTs.has(gt.id);
                const tree = trees[gt.id];
                const isActive = selectedGT === gt.id;
                return (
                  <div
                    key={gt.id}
                    className={`${styles.projectItem} ${isActive ? styles.projectItemActive : ""}`}
                  >
                    <div className={styles.projectHeaderWrapper}>
                      <div
                        className={`${styles.projectHeader} ${styles.projectHeaderClickable}`}
                        onClick={() => toggleGT(gt.id)}
                      >
                        <div className={styles.projectHeaderLeft}>
                          <span className={`${styles.folderIcon} ${isOpen ? styles.folderIconOpen : styles.folderIconClosed}`}>
                            {isOpen ? "📂" : "📁"}
                          </span>
                          <span>{gt.title}</span>
                        </div>
                        <span className={styles.chevronIcon}>
                          {isOpen ? "▼" : "▶"}
                        </span>
                      </div>
                      {isOwner && (
                        <div style={{ position: "relative" }}>
                          <button
                            className={styles.projectSettingsBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSettingsOpen(settingsOpen === gt.id ? null : gt.id);
                            }}
                          >
                            ⚙
                          </button>
                          {settingsOpen === gt.id && (
                            <div className={styles.settingsPopup}>
                              <button
                                className={styles.settingsItem}
                                onClick={() => {
                                  setSettingsOpen(null);
                                  setSelectedGT(gt.id);
                                  setPopup("createSubtask");
                                  setPopupData({});
                                }}
                              >
                                ➕ Thêm nhóm task
                              </button>
                              <button
                                className={`${styles.settingsItem} ${styles.settingsDanger}`}
                                onClick={() => {
                                  setSettingsOpen(null);
                                  handleDelete(gt.id);
                                }}
                              >
                                🗑 Xóa dự án
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {/* Subtask list */}
                    {isOpen && (
                      <div className={styles.subtaskList}>
                        {tree?.subtasks?.map((st) => {
                          const isStActive = selectedSubtask === st.id;
                          const taskCount = st.individualTasks?.length || 0;
                          return (
                            <button
                              key={st.id}
                              className={`${styles.subtaskItem} ${isStActive ? styles.subtaskItemActive : ""}`}
                              onClick={() => selectSubtask(st.id)}
                            >
                              <div className={styles.subtaskItemLeft}>
                                <span className={`${styles.subtaskIcon} ${isStActive ? styles.subtaskItemActiveIcon : ""}`}>
                                  ◆
                                </span>
                                <span>{st.title}</span>
                              </div>
                              <span className={`${styles.staffCount} ${isStActive ? styles.staffCountActive : styles.staffCountInactive}`}>
                                {taskCount}
                              </span>
                            </button>
                          );
                        })}
                        {isOwner && (
                          <button
                            className={styles.addSubtaskBtn}
                            onClick={() => {
                              setSelectedGT(gt.id);
                              setPopup("createSubtask");
                              setPopupData({});
                            }}
                          >
                            + Thêm nhóm task
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ── MAIN AREA ── */}
        <div className={styles.mainArea}>
          {!selectedSubtask || !currentSubtask ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>👈</div>
              <div style={{ fontSize: 16, fontWeight: 600 }}>Chọn nhóm task từ sidebar</div>
              <div>Chọn một dự án và nhóm task để xem kanban board</div>
            </div>
          ) : (
            <>
              {/* Context Header */}
              <div className={styles.contextHeader}>
                <div className={styles.breadcrumb}>
                  {currentTree?.title} {">"}{" "}
                  <span className={styles.breadcrumbActive}>{currentSubtask.title}</span>
                </div>
                <div className={styles.contextTitleRow}>
                  <div>
                    <h2>{currentSubtask.title}</h2>
                    <p>
                      {allTasks.length} task • {currentStaffIds.length} staff
                    </p>
                  </div>
                  {isOwner && (
                    <button
                      className={styles.addStaffBtn}
                      onClick={() => {
                        setPopup("addStaff");
                        setPopupData({});
                      }}
                    >
                      <span className={styles.addStaffBtnIcon}>+</span> Thêm Staff
                    </button>
                  )}
                </div>

                {/* Staff bar */}
                <div className={styles.staffBar}>
                  <button
                    className={`${styles.allStaffBtn} ${!filterStaff ? styles.allStaffBtnActive : ""}`}
                    onClick={() => setFilterStaff(null)}
                  >
                    👥 Tất cả ({allTasks.length})
                  </button>
                  {currentStaffIds.map((uid) => {
                    const pending = staffPendingCounts[uid] || 0;
                    const taskCount = staffTaskCounts[uid] || 0;
                    const isActive = filterStaff === uid;
                    return (
                      <div
                        key={uid}
                        className={`${styles.staffCard} ${isActive ? styles.staffCardActive : ""} ${pending > 0 ? styles.staffCardPending : ""}`}
                        onClick={() => setFilterStaff(isActive ? null : uid)}
                      >
                        {isOwner && (
                          <button
                            className={styles.staffRemoveBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveStaff(uid);
                            }}
                            title="Xóa staff"
                          >
                            ✕
                          </button>
                        )}
                        <div
                          className={styles.staffAvatar}
                          style={{ background: avatarColor(uid) }}
                        >
                          {initials(userName(uid))}
                        </div>
                        <div className={styles.staffInfo}>
                          <div className={styles.staffName}>{userName(uid)}</div>
                          <div className={styles.staffTaskCount}>{taskCount} task</div>
                        </div>
                        {pending > 0 && (
                          <span className={styles.pendingBadge}>{pending}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kanban Board */}
              <div className={styles.kanbanBoard}>
                {/* CẦN LÀM */}
                <div className={`${styles.kanbanColumn} ${styles.kanbanColumnTodo}`}>
                  <div className={styles.kanbanColumnHeader}>
                    <span>
                      <span className={styles.kanbanColumnTitle}>📋 Cần làm</span>
                      <span className={styles.kanbanCount}>{todoTasks.length}</span>
                    </span>
                  </div>
                  {isOwner && (
                    <button
                      className={styles.addTaskBtn}
                      onClick={() => {
                        setPopup("createIndividual");
                        setPopupData({});
                      }}
                    >
                      + Thêm task
                    </button>
                  )}
                  <div
                    className={styles.kanbanCards}
                    onDrop={(e) => handleDrop(e, "todo")}
                    onDragOver={handleDragOver}
                  >
                    {todoTasks.length === 0 ? (
                      <div className={styles.kanbanEmpty}>Kéo thả task vào đây</div>
                    ) : (
                      todoTasks.map(renderTaskCard)
                    )}
                  </div>
                </div>

                {/* ĐANG LÀM */}
                <div className={`${styles.kanbanColumn} ${styles.kanbanColumnProcessing}`}>
                  <div className={styles.kanbanColumnHeader}>
                    <span>
                      <span className={styles.kanbanColumnTitle}>⚡ Đang làm</span>
                      <span className={styles.kanbanCount}>{processingTasks.length}</span>
                    </span>
                  </div>
                  <div
                    className={styles.kanbanCards}
                    onDrop={(e) => handleDrop(e, "processing")}
                    onDragOver={handleDragOver}
                  >
                    {processingTasks.length === 0 ? (
                      <div className={styles.kanbanEmpty}>Kéo thả task vào đây</div>
                    ) : (
                      processingTasks.map(renderTaskCard)
                    )}
                  </div>
                </div>

                {/* CHỜ DUYỆT */}
                <div className={`${styles.kanbanColumn} ${styles.kanbanColumnPending}`}>
                  <div className={styles.kanbanColumnHeader}>
                    <span>
                      <span className={styles.kanbanColumnTitle}>⏳ Chờ duyệt</span>
                      <span className={styles.kanbanCount}>{pendingTasks.length}</span>
                    </span>
                  </div>
                  <div
                    className={styles.kanbanCards}
                    onDrop={(e) => handleDrop(e, "pending")}
                    onDragOver={handleDragOver}
                  >
                    {pendingTasks.length === 0 ? (
                      <div className={styles.kanbanEmpty}>Chưa có task chờ duyệt</div>
                    ) : (
                      pendingTasks.map(renderTaskCard)
                    )}
                  </div>
                </div>

                {/* HOÀN THÀNH */}
                <div className={`${styles.kanbanColumn} ${styles.kanbanColumnDone}`}>
                  <div className={styles.kanbanColumnHeader}>
                    <span>
                      <span className={styles.kanbanColumnTitle}>✅ Hoàn thành</span>
                      <span className={styles.kanbanCount}>{doneTasks.length}</span>
                    </span>
                  </div>
                  <div className={styles.kanbanCards}>
                    {doneTasks.length === 0 ? (
                      <div className={styles.kanbanEmpty}>Chưa có task hoàn thành</div>
                    ) : (
                      doneTasks.map(renderTaskCard)
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ═══ POPUPS ═══ */}

      {/* Create Group Task */}
      {popup === "createGT" && (
        <div className={styles.popupOverlay} onClick={() => setPopup(null)}>
          <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
            <h3>Tạo dự án mới</h3>
            <input
              className={styles.popupInput}
              placeholder="Tên dự án"
              value={popupData.title || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, title: e.target.value }))}
              autoFocus
            />
            <textarea
              className={styles.popupTextarea}
              placeholder="Mô tả (tùy chọn)"
              value={popupData.desc || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, desc: e.target.value }))}
            />
            <div className={styles.popupActions}>
              <button className={styles.popupCancelBtn} onClick={() => setPopup(null)}>
                Hủy
              </button>
              <button
                className={styles.popupSubmitBtn}
                onClick={handleCreateGT}
                disabled={!popupData.title?.trim()}
              >
                Tạo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Subtask */}
      {popup === "createSubtask" && (
        <div className={styles.popupOverlay} onClick={() => setPopup(null)}>
          <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
            <h3>Thêm nhóm task</h3>
            <input
              className={styles.popupInput}
              placeholder="Tên nhóm task"
              value={popupData.title || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, title: e.target.value }))}
              autoFocus
            />
            <textarea
              className={styles.popupTextarea}
              placeholder="Mô tả (tùy chọn)"
              value={popupData.desc || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, desc: e.target.value }))}
            />
            <div className={styles.popupActions}>
              <button className={styles.popupCancelBtn} onClick={() => setPopup(null)}>
                Hủy
              </button>
              <button
                className={styles.popupSubmitBtn}
                onClick={handleCreateSubtask}
                disabled={!popupData.title?.trim()}
              >
                Tạo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Individual Task */}
      {popup === "createIndividual" && (
        <div className={styles.popupOverlay} onClick={() => setPopup(null)}>
          <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
            <h3>Thêm task cá nhân</h3>
            <input
              className={styles.popupInput}
              placeholder="Tên task"
              value={popupData.title || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, title: e.target.value }))}
              autoFocus
            />
            <textarea
              className={styles.popupTextarea}
              placeholder="Mô tả (tùy chọn)"
              value={popupData.desc || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, desc: e.target.value }))}
            />
            <select
              className={styles.popupSelect}
              value={popupData.assignedTo || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, assignedTo: e.target.value }))}
            >
              <option value="">-- Chọn staff --</option>
              {currentStaffIds.map((uid) => (
                <option key={uid} value={uid}>
                  {userName(uid)}
                </option>
              ))}
            </select>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={popupData.requiresEvidence === "true"}
                onChange={(e) =>
                  setPopupData((p) => ({
                    ...p,
                    requiresEvidence: e.target.checked ? "true" : "false",
                  }))
                }
              />
              Yêu cầu bằng chứng
            </label>
            <div className={styles.popupActions}>
              <button className={styles.popupCancelBtn} onClick={() => setPopup(null)}>
                Hủy
              </button>
              <button
                className={styles.popupSubmitBtn}
                onClick={handleCreateIndividual}
                disabled={!popupData.title?.trim() || !popupData.assignedTo}
              >
                Tạo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff */}
      {popup === "addStaff" && (
        <div className={styles.popupOverlay} onClick={() => setPopup(null)}>
          <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
            <h3>Thêm Staff vào nhóm task</h3>
            <select
              className={styles.popupSelect}
              value={popupData.staffId || ""}
              onChange={(e) => setPopupData((p) => ({ ...p, staffId: e.target.value }))}
            >
              <option value="">-- Chọn thành viên --</option>
              {availableMembers.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {userName(m.userId)}
                </option>
              ))}
            </select>
            <div className={styles.popupActions}>
              <button className={styles.popupCancelBtn} onClick={() => setPopup(null)}>
                Hủy
              </button>
              <button
                className={styles.popupSubmitBtn}
                onClick={handleAddStaff}
                disabled={!popupData.staffId}
              >
                Thêm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Feedback */}
      {rejectTaskId && (
        <div className={styles.popupOverlay} onClick={() => setRejectTaskId(null)}>
          <div className={styles.popup} onClick={(e) => e.stopPropagation()}>
            <h3>Từ chối task</h3>
            <textarea
              className={styles.popupTextarea}
              placeholder="Lý do từ chối..."
              value={rejectFeedback}
              onChange={(e) => setRejectFeedback(e.target.value)}
              autoFocus
            />
            <div className={styles.popupActions}>
              <button className={styles.popupCancelBtn} onClick={() => setRejectTaskId(null)}>
                Hủy
              </button>
              <button className={styles.popupSubmitBtn} onClick={handleReject}>
                Từ chối
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close settings on outside click */}
      {settingsOpen && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 40 }}
          onClick={() => setSettingsOpen(null)}
        />
      )}
    </div>
  );
}