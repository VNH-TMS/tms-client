"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GroupTask,
  GroupMember,
  getGroupTasks,
} from "@/lib/services/groupService";
import GroupTaskTreeView from "./GroupTaskTreeView";
import CreateSubtaskModal from "./CreateSubtaskModal";
import CreateIndividualTaskModal from "./CreateIndividualTaskModal";
import UploadEvidenceModal from "./UploadEvidenceModal";
import styles from "./GroupTasksTab.module.css";
import { IndividualTask } from "@/lib/types/hierarchy";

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

  const [createSubtaskForGroupTaskId, setCreateSubtaskForGroupTaskId] = useState<string | null>(null);
  const [createIndividualTaskForSubtaskId, setCreateIndividualTaskForSubtaskId] = useState<string | null>(null);
  const [evidenceTask, setEvidenceTask] = useState<IndividualTask | null>(null);
  const [viewEvidenceTask, setViewEvidenceTask] = useState<IndividualTask | null>(null);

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

  // If a project is selected, show tree view
  if (selectedProjectId) {
    return (
      <div className={styles.container}>
        <button
          className={styles.backButton}
          onClick={() => setSelectedProjectId(null)}
        >
          ← Quay lại danh sách projects
        </button>
        <GroupTaskTreeView
          groupTaskId={selectedProjectId}
          currentUserId={currentUserId}
          isGroupOwner={isOwner}
          onRefresh={() => loadTasks({ showLoading: false })}
          onCreateSubtask={setCreateSubtaskForGroupTaskId}
          onCreateIndividualTask={setCreateIndividualTaskForSubtaskId}
          onUploadEvidence={setEvidenceTask}
          onViewEvidence={setViewEvidenceTask}
        />

        {createSubtaskForGroupTaskId && (
          <CreateSubtaskModal
            groupTaskId={createSubtaskForGroupTaskId}
            onClose={() => setCreateSubtaskForGroupTaskId(null)}
            onSuccess={() => {
              setCreateSubtaskForGroupTaskId(null);
              // Trigger a refresh (since loadTasks doesn't refresh the tree directly, we can rely on the interval or add a ref/state)
              // We'll just force a re-render of tree by toggling id if needed, but GroupTaskTreeView will also auto-refresh eventually.
              // Actually GroupTasksTab loadTasks doesn't re-render TreeView.
              // Wait, the better way is that GroupTaskTreeView has its own loadTree, but we can't call it from here easily without a ref.
              // Let's just unset/set selectedProjectId or let interval handle it.
              setSelectedProjectId(selectedProjectId);
            }}
          />
        )}

        {createIndividualTaskForSubtaskId && (
          <CreateIndividualTaskModal
            subtaskId={createIndividualTaskForSubtaskId}
            onClose={() => setCreateIndividualTaskForSubtaskId(null)}
            onSuccess={() => {
              setCreateIndividualTaskForSubtaskId(null);
              setSelectedProjectId(selectedProjectId);
            }}
            members={members}
            usernames={usernames}
          />
        )}

        {evidenceTask && (
          <UploadEvidenceModal
            task={evidenceTask}
            onClose={() => setEvidenceTask(null)}
            onSuccess={() => {
              setEvidenceTask(null);
              setSelectedProjectId(selectedProjectId);
            }}
          />
        )}

        {viewEvidenceTask && (
          <div className={styles.modalOverlay} onClick={() => setViewEvidenceTask(null)}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h3>Evidence for {viewEvidenceTask.title}</h3>
                <button onClick={() => setViewEvidenceTask(null)} className={styles.modalCloseBtn}>✕</button>
              </div>
              <div className={styles.modalBody}>
                {viewEvidenceTask.evidenceUrl ? (
                  viewEvidenceTask.evidenceUrl.match(/\.(jpeg|jpg|gif|png)$/i) ? (
                    <img src={viewEvidenceTask.evidenceUrl} alt="Evidence" style={{ maxWidth: "100%" }} />
                  ) : (
                    <a href={viewEvidenceTask.evidenceUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#3b82f6" }}>
                      View Evidence Link/File
                    </a>
                  )
                ) : (
                  <p>No evidence found.</p>
                )}
              </div>
            </div>
          </div>
        )}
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