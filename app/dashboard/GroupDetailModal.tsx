"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Group,
  GroupMember,
  getGroupDetails,
  getGroupMembers,
  addGroupMember,
  removeGroupMember,
  updateGroup,
  deleteGroup,
} from "@/lib/services/groupService";
import styles from "./GroupDetailModal.module.css";

/**
 * Extract userId from JWT cookie (client-side)
 */
function getUserIdFromCookie(): string | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split("; ");
  const tokenNames = ["tms_id_token", "tms_access_token"];
  for (const name of tokenNames) {
    const cookie = cookies.find((c) => c.startsWith(`${name}=`));
    if (!cookie) continue;
    const token = cookie.split("=").slice(1).join("=");
    try {
      const parts = token.split(".");
      if (parts.length >= 2) {
        const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(atob(base64));
        const userId = payload.sub || payload.user_id;
        if (userId) return userId;
      }
    } catch { /* ignore */ }
  }
  return null;
}

interface GroupDetailModalProps {
  groupId: string;
  onClose: () => void;
}

export default function GroupDetailModal({
  groupId,
  onClose,
}: GroupDetailModalProps) {
  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Add member
  const [newMemberUserId, setNewMemberUserId] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Edit group
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Delete
  const [isDeleting, setIsDeleting] = useState(false);

  // Current user ID (from JWT cookie)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setCurrentUserId(getUserIdFromCookie());
      const [groupData, membersData] = await Promise.all([
        getGroupDetails(groupId),
        getGroupMembers(groupId),
      ]);
      setGroup(groupData);
      setMembers(membersData);
      setEditName(groupData.name);
      setEditDesc(groupData.description || "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tải thông tin nhóm"
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Close on escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const isOwner = group?.myRole === "owner";

  // ── Add member ──
  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberUserId.trim()) return;

    try {
      setIsAdding(true);
      setError(null);
      setSuccess(null);
      await addGroupMember(groupId, newMemberUserId.trim());
      setNewMemberUserId("");
      setSuccess("Thêm thành viên thành công!");
      // Refresh members
      const updatedMembers = await getGroupMembers(groupId);
      setMembers(updatedMembers);
      // Auto-hide success
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể thêm thành viên");
    } finally {
      setIsAdding(false);
    }
  };

  // ── Remove member ──
  const handleRemoveMember = async (targetUserId: string, isSelf: boolean) => {
    const confirmMsg = isSelf
      ? "Bạn có chắc chắn muốn rời nhóm?"
      : "Bạn có chắc chắn muốn xóa thành viên này?";

    if (!confirm(confirmMsg)) return;

    try {
      setError(null);
      setSuccess(null);
      await removeGroupMember(groupId, targetUserId);
      setSuccess(isSelf ? "Đã rời nhóm" : "Đã xóa thành viên");

      if (isSelf) {
        // Staff left → close modal
        setTimeout(() => onClose(), 1000);
      } else {
        // Refresh members
        const updatedMembers = await getGroupMembers(groupId);
        setMembers(updatedMembers);
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể thực hiện"
      );
    }
  };

  // ── Update group ──
  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    try {
      setIsSaving(true);
      setError(null);
      const updated = await updateGroup(groupId, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
      });
      setGroup((prev) =>
        prev ? { ...prev, name: updated.name, description: updated.description } : prev
      );
      setIsEditing(false);
      setSuccess("Cập nhật nhóm thành công!");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật");
    } finally {
      setIsSaving(false);
    }
  };

  // ── Delete group ──
  const handleDelete = async () => {
    if (!confirm("Bạn có chắc chắn muốn XÓA nhóm này? Thao tác không thể hoàn tác!")) return;
    try {
      setIsDeleting(true);
      setError(null);
      await deleteGroup(groupId);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa nhóm");
      setIsDeleting(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const shortId = (id: string) =>
    id.length > 16 ? `${id.slice(0, 8)}...${id.slice(-4)}` : id;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {loading ? (
          <div className={styles.loadingContainer}>
            <div className={styles.spinner} />
            <p>Đang tải...</p>
          </div>
        ) : !group ? (
          <div className={styles.loadingContainer}>
            <p>Không tìm thấy nhóm</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className={styles.modalHeader}>
              <div className={styles.modalTitle}>
                <h2>{group.name}</h2>
                {group.description && <p>{group.description}</p>}
              </div>
              <div className={styles.headerActions}>
                <span
                  className={`${styles.roleBadge} ${
                    isOwner ? styles.roleOwner : styles.roleStaff
                  }`}
                >
                  {isOwner ? "👑 Owner" : "👤 Staff"}
                </span>
                <button onClick={onClose} className={styles.closeBtn}>
                  ✕
                </button>
              </div>
            </div>

            {/* Body */}
            <div className={styles.modalBody}>
              {/* Alerts */}
              {error && (
                <div className={styles.errorAlert}>
                  ⚠️ {error}
                </div>
              )}
              {success && (
                <div className={styles.successAlert}>
                  ✅ {success}
                </div>
              )}

              {/* Edit Form (inline) */}
              {isEditing && (
                <form className={styles.editForm} onSubmit={handleUpdate}>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className={styles.editInput}
                    placeholder="Tên nhóm"
                    required
                    maxLength={255}
                    autoFocus
                  />
                  <textarea
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className={styles.editTextarea}
                    placeholder="Mô tả"
                    rows={2}
                  />
                  <div className={styles.editActions}>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className={styles.editBtn}
                      style={{ flex: "unset" }}
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving || !editName.trim()}
                      className={styles.addMemberBtn}
                    >
                      {isSaving ? "Đang lưu..." : "Lưu"}
                    </button>
                  </div>
                </form>
              )}

              {/* Info */}
              <div className={styles.infoSection}>
                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>Owner ID</div>
                  <div className={styles.infoValue}>{shortId(group.ownerId)}</div>
                </div>
                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>Ngày tạo</div>
                  <div className={styles.infoValue}>{formatDate(group.createdAt)}</div>
                </div>
              </div>

              {/* Members */}
              <div className={styles.membersSection}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionLabel}>
                    👥 Thành viên
                    <span className={styles.memberCount}>{members.length}</span>
                  </div>
                </div>

                <div className={styles.memberList}>
                  {members.map((member) => (
                    <div key={member.id} className={styles.memberItem}>
                      <div
                        className={`${styles.memberAvatar} ${
                          member.role === "owner"
                            ? styles.avatarOwner
                            : styles.avatarStaff
                        }`}
                      >
                        {member.role === "owner" ? "👑" : "👤"}
                      </div>
                      <div className={styles.memberInfo}>
                        <div className={styles.memberId} title={member.userId}>
                          {shortId(member.userId)}
                        </div>
                        <div className={styles.memberRole}>
                          {member.role === "owner" ? "Chủ nhóm" : "Thành viên"} ·{" "}
                          {formatDate(member.joinedAt)}
                        </div>
                      </div>
                      {/* Owner can remove staff */}
                      {isOwner && member.role !== "owner" && (
                        <button
                          className={styles.removeMemberBtn}
                          onClick={() => handleRemoveMember(member.userId, false)}
                          title="Xóa thành viên"
                        >
                          🗑️
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add member form (owner only) */}
                {isOwner && (
                  <form className={styles.addMemberForm} onSubmit={handleAddMember}>
                    <input
                      type="text"
                      value={newMemberUserId}
                      onChange={(e) => setNewMemberUserId(e.target.value)}
                      className={styles.addMemberInput}
                      placeholder="Nhập User UUID để thêm thành viên..."
                    />
                    <button
                      type="submit"
                      disabled={isAdding || !newMemberUserId.trim()}
                      className={styles.addMemberBtn}
                    >
                      {isAdding ? "Đang thêm..." : "+ Thêm"}
                    </button>
                  </form>
                )}
              </div>

              {/* Owner actions */}
              {isOwner && !isEditing && (
                <div className={styles.ownerActions}>
                  <button
                    className={styles.editBtn}
                    onClick={() => setIsEditing(true)}
                  >
                    ✏️ Sửa nhóm
                  </button>
                  <button
                    className={styles.deleteBtn}
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    {isDeleting ? "Đang xóa..." : "🗑️ Xóa nhóm"}
                  </button>
                </div>
              )}

              {/* Staff: leave group */}
              {!isOwner && currentUserId && (
                <button
                  className={styles.leaveBtn}
                  onClick={() => handleRemoveMember(currentUserId, true)}
                >
                  🚪 Rời nhóm
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
