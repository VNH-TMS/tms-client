"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Group,
  fetchMyGroups,
  createGroup,
} from "@/lib/services/groupService";
import styles from "./GroupsBoard.module.css";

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
    } catch {
      /* ignore */
    }
  }
  return null;
}

export default function GroupsBoard() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const currentUserId = getUserIdFromCookie() || "";

  const loadGroups = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchMyGroups();
      setGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tải danh sách nhóm"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  // Navigate to group hierarchy page
  const openHierarchyView = (groupId: string) => {
    router.push(`/dashboard/groups/${groupId}`);
  };

  // Create group
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      setIsCreating(true);
      setError(null);
      await createGroup({
        name: newName.trim(),
        description: newDescription.trim() || undefined,
      });
      setNewName("");
      setNewDescription("");
      setShowCreateForm(false);
      loadGroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo nhóm");
    } finally {
      setIsCreating(false);
    }
  };

  // Separate groups by role
  const ownedGroups = groups.filter((g) => g.myRole === "owner");
  const joinedGroups = groups.filter((g) => g.myRole === "staff");

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const renderGroupCard = (group: Group) => (
    <div
      key={group.id}
      className={styles.groupCard}
      onClick={() => openHierarchyView(group.id)}
    >
      <div className={styles.cardHeader}>
        <h3 className={styles.groupName}>{group.name}</h3>
        <span
          className={`${styles.roleBadge} ${group.myRole === "owner" ? styles.roleOwner : styles.roleStaff
            }`}
        >
          {group.myRole === "owner" ? "👑 Owner" : "👤 Staff"}
        </span>
      </div>

      {group.description && (
        <p className={styles.groupDesc}>{group.description}</p>
      )}

      <div className={styles.cardFooter}>
        <div className={styles.memberInfo}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          {group.memberCount} thành viên
        </div>
        <span className={styles.dateInfo}>
          Tạo: {formatDate(group.createdAt)}
        </span>
      </div>
    </div>
  );

  return (
    <div className={styles.board}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1>My Groups</h1>
          <p>Quản lý các nhóm bạn sở hữu hoặc tham gia</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={loadGroups} className={styles.refreshBtn} title="Làm mới">
            ↻
          </button>
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className={styles.createBtn}
          >
            + Tạo nhóm mới
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className={styles.errorAlert}>
          <span>{error}</span>
          <button onClick={() => setError(null)} className={styles.dismissBtn}>
            ✕
          </button>
        </div>
      )}

      {/* Create form modal */}
      {showCreateForm && (
        <div
          className={styles.createFormOverlay}
          onClick={() => setShowCreateForm(false)}
        >
          <form
            className={styles.createForm}
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Tạo nhóm mới</h3>
            <input
              type="text"
              placeholder="Tên nhóm *"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className={styles.input}
              autoFocus
              required
              maxLength={255}
            />
            <textarea
              placeholder="Mô tả nhóm (tùy chọn)"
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
                disabled={isCreating || !newName.trim()}
                className={styles.submitBtn}
              >
                {isCreating ? "Đang tạo..." : "Tạo nhóm"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>Đang tải danh sách nhóm...</p>
        </div>
      ) : groups.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon}>👥</span>
          <p>Bạn chưa tham gia nhóm nào</p>
          <button
            className={styles.emptyAction}
            onClick={() => setShowCreateForm(true)}
          >
            + Tạo nhóm đầu tiên
          </button>
        </div>
      ) : (
        <>
          {/* Owned groups */}
          {ownedGroups.length > 0 && (
            <>
              <div className={styles.sectionTitle}>
                <span>👑</span> Nhóm tôi quản lý
                <span className={styles.sectionBadge}>{ownedGroups.length}</span>
              </div>
              <div className={styles.groupsGrid}>
                {ownedGroups.map(renderGroupCard)}
              </div>
            </>
          )}

          {/* Joined groups */}
          {joinedGroups.length > 0 && (
            <>
              <div className={styles.sectionTitle}>
                <span>👤</span> Nhóm tôi tham gia
                <span className={styles.sectionBadge}>{joinedGroups.length}</span>
              </div>
              <div className={styles.groupsGrid}>
                {joinedGroups.map(renderGroupCard)}
              </div>
            </>
          )}

          {/* Stats */}
          <div className={styles.statsBar}>
            <span>
              Tổng nhóm: <strong>{groups.length}</strong>
            </span>
            <span>
              Quản lý: <strong>{ownedGroups.length}</strong>
            </span>
            <span>
              Tham gia: <strong>{joinedGroups.length}</strong>
            </span>
          </div>
        </>
      )}
    </div>
  );
}