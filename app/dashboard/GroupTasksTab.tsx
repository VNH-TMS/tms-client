"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  GroupTask,
  GroupMember,
  getGroupTasks,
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
  const router = useRouter();
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async (options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setLoading(true);
      const result = await getGroupTasks(groupId);
      setTasks(result.data);
    } catch {
      // ignore
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadTasks();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadTasks({ showLoading: false });
      }
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [loadTasks]);

  const getDisplayName = (userId: string): string => {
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

  // Navigate to full-page board
  const handleStaffClick = (staffUserId: string, staffName: string) => {
    router.push(
      `/dashboard/group-tasks?groupId=${groupId}&staffId=${staffUserId}&staffName=${encodeURIComponent(staffName)}`
    );
  };

  if (loading) {
    return <div className={styles.loading}>Đang tải...</div>;
  }

  return (
    <div className={styles.container}>
      {staffMembers.length === 0 ? (
        <div className={styles.empty}>
          Chưa có thành viên nào trong nhóm.
          {isOwner && ' Thêm thành viên ở tab "Thành viên" trước.'}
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
                onClick={() => handleStaffClick(member.userId, name)}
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
