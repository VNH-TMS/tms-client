"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Group,
  GroupMember,
  getGroupDetails,
  getGroupMembers,
  addGroupMember,
  removeGroupMember,
  updateGroup,
  deleteGroup,
  searchUsers,
  SearchUser,
  getUsersByIds,
} from "@/lib/services/groupService";
import GroupTasksTab from "./GroupTasksTab";
import ProposalsTab from "./ProposalsTab";
import styles from "./GroupDetailModal.module.css";

type ModalTab = "members" | "tasks" | "proposals";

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

/**
 * Extract username from JWT cookie
 */
function getUsernameFromCookie(): string | null {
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
        return payload.preferred_username || payload.name || null;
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

  // Search users for adding member
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  // Invite link
  const [inviteCopied, setInviteCopied] = useState(false);

  // Member username cache
  const [usernames, setUsernames] = useState<Record<string, string>>({});

  // Edit group
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Delete
  const [isDeleting, setIsDeleting] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState<ModalTab>("tasks");

  // Current user
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUsername, setCurrentUsername] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const uid = getUserIdFromCookie();
      const uname = getUsernameFromCookie();
      setCurrentUserId(uid);
      setCurrentUsername(uname);

      const [groupData, membersData] = await Promise.all([
        getGroupDetails(groupId),
        getGroupMembers(groupId),
      ]);
      setGroup(groupData);
      setMembers(membersData);
      setEditName(groupData.name);
      setEditDesc(groupData.description || "");

      const nameMap: Record<string, string> = {};
      const idsToFetch = new Set<string>();

      // Add owner's username if available
      if (groupData.ownerUsername) {
        nameMap[groupData.ownerId] = groupData.ownerUsername;
      } else {
        idsToFetch.add(groupData.ownerId);
      }

      // Add members' usernames
      for (const m of membersData) {
        if (m.username) {
          nameMap[m.userId] = m.username;
        } else {
          idsToFetch.add(m.userId);
        }
      }

      // Add current user's username if available
      if (uid && uname) {
        nameMap[uid] = uname;
      } else if (uid) {
        idsToFetch.add(uid);
      }

      // Fetch any remaining missing usernames
      if (idsToFetch.size > 0) {
        try {
          const usersMap = await getUsersByIds(Array.from(idsToFetch));
          for (const [id, info] of Object.entries(usersMap)) {
            nameMap[id] = info.displayName || info.username;
          }
        } catch (fetchErr) {
          console.error("Failed to fetch usernames for some IDs:", fetchErr);
        }
      }

      setUsernames(nameMap);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tải thông tin nhóm"
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Click outside dropdown to close
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const isOwner = group?.myRole === "owner";

  // ── Search users (debounced) ──
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    if (value.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    setIsSearching(true);
    searchTimeout.current = setTimeout(async () => {
      try {
        const results = await searchUsers(value);
        // Filter out existing members
        const existingIds = new Set(members.map((m) => m.userId));
        const filtered = results.filter((u) => !existingIds.has(u.id));
        setSearchResults(filtered);
        setShowDropdown(true);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  };

  // ── Add member by selecting from search ──
  const handleSelectUser = async (user: SearchUser) => {
    try {
      setIsAdding(true);
      setError(null);
      setSuccess(null);
      setShowDropdown(false);
      setSearchQuery("");
      setSearchResults([]);
      await addGroupMember(groupId, user.id, user.username || user.displayName);
      setSuccess(`Đã thêm ${user.displayName} vào nhóm!`);
      // Update username cache
      setUsernames((prev) => ({ ...prev, [user.id]: user.displayName || user.username }));
      // Refresh members
      const updatedMembers = await getGroupMembers(groupId);
      setMembers(updatedMembers);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể thêm thành viên");
    } finally {
      setIsAdding(false);
    }
  };

  // ── Remove member ──
  const handleRemoveMember = async (targetUserId: string, isSelf: boolean) => {
    const targetName = usernames[targetUserId] || "thành viên này";
    const confirmMsg = isSelf
      ? "Bạn có chắc chắn muốn rời nhóm?"
      : `Bạn có chắc chắn muốn xóa ${targetName}?`;

    if (!confirm(confirmMsg)) return;

    try {
      setError(null);
      setSuccess(null);
      await removeGroupMember(groupId, targetUserId);
      setSuccess(isSelf ? "Đã rời nhóm" : `Đã xóa ${targetName}`);

      if (isSelf) {
        setTimeout(() => onClose(), 1000);
      } else {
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

  // ── Copy invite link ──
  const handleCopyInviteLink = () => {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    const link = `${baseUrl}/dashboard?join=${groupId}`;
    navigator.clipboard.writeText(link).then(() => {
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    });
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const getDisplayName = (userId: string, member?: GroupMember): string => {
    const normalizedUsername = member?.username?.trim();
    if (normalizedUsername) return normalizedUsername;

    const cachedName = usernames[userId]?.trim();
    if (cachedName) return cachedName;

    if (userId === currentUserId && currentUsername?.trim()) {
      return currentUsername.trim();
    }

    return "Đang tải...";
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {loading ? (
          <div className={styles.loader}>
            <div className={styles.spinner} />
            <p>Đang tải...</p>
          </div>
        ) : !group ? (
          <div className={styles.errorState}>
            <p>{error || "Không tìm thấy nhóm"}</p>
            <button onClick={onClose} className={styles.editBtn}>
              Đóng
            </button>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className={styles.modalHeader}>
              <div className={styles.groupTitle}>
                <h2>{group.name}</h2>
                {group.description && (
                  <p className={styles.groupDesc}>{group.description}</p>
                )}
              </div>
              <div className={styles.headerRight}>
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

              {/* Info - no more UUID */}
              <div className={styles.infoSection}>
                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>Chủ nhóm</div>
                  <div className={styles.infoValue}>{getDisplayName(group.ownerId, members.find(m => m.userId === group.ownerId) ?? group?.members?.find(m => m.userId === group.ownerId))}</div>
                </div>
                <div className={styles.infoItem}>
                  <div className={styles.infoLabel}>Ngày tạo</div>
                  <div className={styles.infoValue}>{formatDate(group.createdAt)}</div>
                </div>
              </div>

              {/* Invite Link Section */}
              {isOwner && (
                <div className={styles.inviteSection}>
                  <div className={styles.sectionLabel}>🔗 Mời thành viên qua link</div>
                  <button
                    className={`${styles.inviteBtn} ${inviteCopied ? styles.inviteCopied : ""}`}
                    onClick={handleCopyInviteLink}
                  >
                    {inviteCopied ? "✅ Đã copy link!" : "📋 Copy link mời"}
                  </button>
                </div>
              )}

              {/* Tab Navigation */}
              <div className={styles.tabNav}>
                <button
                  className={`${styles.tab} ${activeTab === "tasks" ? styles.tabActive : ""}`}
                  onClick={() => setActiveTab("tasks")}
                >
                  📋 Tasks
                </button>
                <button
                  className={`${styles.tab} ${activeTab === "proposals" ? styles.tabActive : ""}`}
                  onClick={() => setActiveTab("proposals")}
                >
                  💡 Đề xuất
                </button>
                <button
                  className={`${styles.tab} ${activeTab === "members" ? styles.tabActive : ""}`}
                  onClick={() => setActiveTab("members")}
                >
                  👥 Thành viên ({members.length})
                </button>
              </div>

              {/* Tasks Tab */}
              {activeTab === "tasks" && (
                <GroupTasksTab
                  groupId={groupId}
                  isOwner={isOwner}
                  members={members}
                  currentUserId={currentUserId}
                  usernames={usernames}
                />
              )}

              {/* Proposals Tab */}
              {activeTab === "proposals" && (
                <ProposalsTab
                  groupId={groupId}
                  isOwner={isOwner}
                  currentUserId={currentUserId}
                  usernames={usernames}
                />
              )}

              {/* Members Tab */}
              {activeTab === "members" && (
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
                        <div className={styles.memberId}>
                          {getDisplayName(member.userId, member)}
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

                {/* Add member form (owner only) - search by username */}
                {isOwner && (
                  <div className={styles.addMemberForm} ref={searchRef}>
                    <div className={styles.searchWrapper}>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
                        className={styles.addMemberInput}
                        placeholder="🔍 Tìm username để thêm thành viên..."
                        disabled={isAdding}
                      />
                      {isSearching && (
                        <span className={styles.searchSpinner}>⏳</span>
                      )}

                      {/* Search dropdown */}
                      {showDropdown && searchResults.length > 0 && (
                        <div className={styles.searchDropdown}>
                          {searchResults.map((user) => (
                            <button
                              key={user.id}
                              className={styles.searchResultItem}
                              onClick={() => handleSelectUser(user)}
                              type="button"
                            >
                              <div className={styles.searchResultAvatar}>
                                {user.username.charAt(0).toUpperCase()}
                              </div>
                              <div className={styles.searchResultInfo}>
                                <div className={styles.searchResultName}>
                                  {user.displayName}
                                </div>
                                <div className={styles.searchResultUsername}>
                                  @{user.username}{user.email ? ` · ${user.email}` : ""}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* No results */}
                      {showDropdown && searchQuery.length >= 2 && !isSearching && searchResults.length === 0 && (
                        <div className={styles.searchDropdown}>
                          <div className={styles.noResults}>
                            Không tìm thấy người dùng &ldquo;{searchQuery}&rdquo;
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              )}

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
