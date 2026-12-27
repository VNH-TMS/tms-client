"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Group,
  fetchMyGroups,
  createGroup,
} from "@/lib/services/groupService";
import {
  getRealtimeEventType,
  isBoardRealtimeType,
  TMS_REALTIME_EVENT,
} from "@/lib/hooks/useNotificationSocket";
import { useThemeLocale } from "../components/ThemeLocaleContext";
import styles from "./GroupsBoard.module.css";

export default function GroupsBoard() {
  const { locale, t } = useThemeLocale();
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const groupsSignatureRef = useRef<string>("");
  const isSyncingRef = useRef(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const dateLocale = locale === "en" ? "en-GB" : "vi-VN";

  const loadGroups = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    try {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      const data = await fetchMyGroups();
      const list = Array.isArray(data) ? data : [];
      let sig = "";
      try { sig = JSON.stringify(list); } catch { sig = String(Date.now()); }
      if (sig !== groupsSignatureRef.current) {
        groupsSignatureRef.current = sig;
        setGroups(list);
      }
    } catch (err) {
      if (silent) return;
      setError(
        err instanceof Error
          ? err.message
          : t("Không thể tải danh sách nhóm", "Unable to load workgroups"),
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  /* ── Light realtime sync: visible-tab polling + `tms:realtime` events ── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const runSilentSync = () => {
      if (document.hidden || isSyncingRef.current) return;
      isSyncingRef.current = true;
      void loadGroups({ silent: true }).finally(() => {
        isSyncingRef.current = false;
      });
    };
    const interval = setInterval(runSilentSync, 6000);
    const onVisibility = () => {
      if (!document.hidden) runSilentSync();
    };
    const onRealtime = (evt: Event) => {
      if (isBoardRealtimeType(getRealtimeEventType((evt as CustomEvent).detail))) {
        runSilentSync();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(TMS_REALTIME_EVENT, onRealtime);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(TMS_REALTIME_EVENT, onRealtime);
    };
  }, [loadGroups]);

  const openHierarchyView = (groupId: string) => {
    router.push(`/dashboard/groups/${groupId}`);
  };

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
      void loadGroups();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Không thể tạo nhóm", "Unable to create group"),
      );
    } finally {
      setIsCreating(false);
    }
  };

  const ownedGroups = groups.filter((g) => g.myRole === "owner");
  const joinedGroups = groups.filter((g) => g.myRole === "staff");

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(dateLocale, {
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
        <div className={styles.groupTitleRow}>
          <span className={styles.groupAvatar} aria-hidden="true">
            {(group.name.trim().charAt(0) || "N").toUpperCase()}
          </span>
          <h3 className={styles.groupName}>{group.name}</h3>
        </div>
        <span
          className={`${styles.roleBadge} ${
            group.myRole === "owner" ? styles.roleOwner : styles.roleStaff
          }`}
        >
          {group.myRole === "owner"
            ? t("Trưởng nhóm", "Leader")
            : t("Thành viên", "Member")}
        </span>
      </div>

      {group.description ? (
        <p className={styles.groupDesc}>{group.description}</p>
      ) : (
        <p className={styles.groupDescPlaceholder}>
          {t(
            "Không gian phối hợp dự án & phân công công việc",
            "Project collaboration & task orchestration workspace",
          )}
        </p>
      )}

      <div className={styles.cardFooter}>
        <div className={styles.memberInfo}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>
            {group.memberCount} {t("thành viên", "members")}
          </span>
        </div>
        <span className={styles.dateInfo}>
          {t("Tạo", "Created")} {formatDate(group.createdAt)}
        </span>
      </div>
    </div>
  );

  return (
    <div className={styles.board}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <div className={styles.titleRow}>
            <h1>{t("Nhóm làm việc", "Workgroups")}</h1>
            {!loading && groups.length > 0 && (
              <span className={styles.headerCount}>{groups.length}</span>
            )}
          </div>
          <p>
            {t(
              "Không gian dự án bạn điều hành hoặc tham gia cộng tác",
              "Project workspaces you lead or collaborate in",
            )}
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            onClick={() => void loadGroups()}
            className={styles.refreshBtn}
            title={t("Làm mới danh sách", "Refresh list")}
            aria-label={t("Làm mới danh sách", "Refresh list")}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm(!showCreateForm)}
            className={styles.createBtn}
          >
            {t("+ Tạo nhóm mới", "+ New Group")}
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.errorAlert}>
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className={styles.dismissBtn}
          >
            ✕
          </button>
        </div>
      )}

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
            <h3>{t("Tạo nhóm làm việc mới", "Create New Workgroup")}</h3>
            <input
              type="text"
              placeholder={t(
                "Tên nhóm (VD: Đội Phát triển Sản phẩm) *",
                "Group name (e.g. Product Engineering) *",
              )}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className={styles.input}
              autoFocus
              required
              maxLength={255}
            />
            <textarea
              placeholder={t(
                "Mô tả mục tiêu hoặc phạm vi công việc của nhóm (tùy chọn)",
                "Describe goals or project scope (optional)",
              )}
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
                {t("Hủy", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={isCreating || !newName.trim()}
                className={styles.submitBtn}
              >
                {isCreating
                  ? t("Đang tạo...", "Creating...")
                  : t("Tạo nhóm", "Create Group")}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className={styles.boardBody}>
        {loading ? (
          <div className={styles.loadingContainer}>
            <div className={styles.spinner} />
            <p>{t("Đang tải danh sách nhóm...", "Loading workgroups...")}</p>
          </div>
        ) : groups.length === 0 ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon} aria-hidden="true">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
            <p>
              {t(
                "Bạn chưa tham gia nhóm làm việc nào",
                "You haven't joined any workgroups yet",
              )}
            </p>
            <button
              type="button"
              className={styles.emptyAction}
              onClick={() => setShowCreateForm(true)}
            >
              {t("+ Tạo nhóm đầu tiên", "+ Create first group")}
            </button>
          </div>
        ) : (
          <>
            {ownedGroups.length > 0 && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionTitle}>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--tms-primary)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                  </svg>
                  <span>{t("Nhóm tôi quản lý", "Groups I Lead")}</span>
                  <span className={styles.sectionBadge}>{ownedGroups.length}</span>
                </div>
                <div className={styles.groupsGrid}>
                  {ownedGroups.map(renderGroupCard)}
                </div>
              </section>
            )}

            {joinedGroups.length > 0 && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionTitle}>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--tms-text-muted)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                  </svg>
                  <span>{t("Nhóm tôi tham gia", "Groups I Joined")}</span>
                  <span className={styles.sectionBadgeMuted}>
                    {joinedGroups.length}
                  </span>
                </div>
                <div className={styles.groupsGrid}>
                  {joinedGroups.map(renderGroupCard)}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
