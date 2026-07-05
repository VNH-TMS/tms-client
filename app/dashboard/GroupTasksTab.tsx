"use client";

import { useState, useEffect, useCallback } from "react";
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
  const [tasks, setTasks] = useState<GroupTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDesc, setNewProjectDesc] = useState("");

  const loadTasks = useCallback(async (options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setLoading(true);
      const result = await getGroupTasks(groupId);
      // Filter for projects only (taskType='group' means it's a project/Level 1)
      const projects = result.data.filter(
        (task) => task.taskType === 'group' && task.context === 'group'
      );
      setTasks(projects);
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
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loadTasks]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    try {
      setIsCreating(true);
      const response = await fetch("/api/tasks/hierarchy/group-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          title: newProjectName.trim(),
          description: newProjectDesc.trim() || null,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create project");
      }

      setNewProjectName("");
      setNewProjectDesc("");
      await loadTasks();
    } catch (error) {
      alert("Không thể tạo project: " + (error as Error).message);
    } finally {
      setIsCreating(false);
    }
  };

  // If a project is selected, show placeholder (full tree view integration coming soon)
  if (selectedProjectId) {
    const selectedProject = tasks.find(t => t.id === selectedProjectId);
    return (
      <div className={styles.container}>
        <button
          className={styles.backButton}
          onClick={() => setSelectedProjectId(null)}
        >
          ← Quay lại danh sách projects
        </button>
        <div className={styles.placeholder}>
          <h3>📋 Project: {selectedProject?.title}</h3>
          <p>{selectedProject?.description}</p>
          <div className={styles.comingSoon}>
            <p>🚧 Tree view hierarchy đang được tích hợp...</p>
            <p>Bạn có thể:</p>
            <ul>
              <li>Tạo subtasks qua API</li>
              <li>Tạo individual tasks qua API</li>
              <li>View full tree sẽ có trong phiên bản tiếp theo</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className={styles.loading}>Đang tải...</div>;
  }

  return (
    <div className={styles.container}>
      {/* Create project form (owner only) */}
      {isOwner && (
        <form className={styles.createForm} onSubmit={handleCreateProject}>
          <h3 className={styles.createTitle}>➕ Tạo Project / Group Task Mới</h3>
          <input
            type="text"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            className={styles.createInput}
            placeholder="Tên project (vd: Dự án 1, Website bán hàng, ...)"
            maxLength={255}
            required
            disabled={isCreating}
          />
          <textarea
            value={newProjectDesc}
            onChange={(e) => setNewProjectDesc(e.target.value)}
            className={styles.createTextarea}
            placeholder="Mô tả project (optional)"
            rows={2}
            disabled={isCreating}
          />
          <button
            type="submit"
            className={styles.createButton}
            disabled={isCreating || !newProjectName.trim()}
          >
            {isCreating ? "Đang tạo..." : "Tạo Project"}
          </button>
        </form>
      )}

      {/* Projects list */}
      {tasks.length === 0 ? (
        <div className={styles.empty}>
          {isOwner 
            ? "Chưa có project nào. Tạo project đầu tiên ở trên!" 
            : "Chưa có project nào trong nhóm này."}
        </div>
      ) : (
        <div className={styles.projectsList}>
          <h3 className={styles.listTitle}>📋 Danh sách Projects</h3>
          {tasks.map((project) => (
            <div
              key={project.id}
              className={styles.projectCard}
              onClick={() => setSelectedProjectId(project.id)}
            >
              <div className={styles.projectHeader}>
                <h4 className={styles.projectName}>{project.title}</h4>
                <div className={styles.projectMeta}>
                  {project.executionStatus === 'done' && (
                    <span className={styles.statusBadge}>✅ Hoàn thành</span>
                  )}
                  {project.executionStatus === 'processing' && (
                    <span className={styles.statusBadgeProcessing}>🔄 Đang thực hiện</span>
                  )}
                  {project.executionStatus === 'todo' && (
                    <span className={styles.statusBadgeTodo}>📝 Cần làm</span>
                  )}
                </div>
              </div>
              {project.description && (
                <p className={styles.projectDesc}>{project.description}</p>
              )}
              <div className={styles.projectFooter}>
                <span className={styles.projectDate}>
                  Tạo: {new Date(project.createdAt).toLocaleDateString('vi-VN')}
                </span>
                <span className={styles.projectArrow}>→ Xem chi tiết</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}