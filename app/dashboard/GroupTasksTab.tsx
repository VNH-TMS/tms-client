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
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDesc, setNewProjectDesc] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const [createSubtaskForGroupTaskId, setCreateSubtaskForGroupTaskId] = useState<string | null>(null);
  const [createIndividualTaskForSubtaskId, setCreateIndividualTaskForSubtaskId] = useState<string | null>(null);
  const [evidenceTask, setEvidenceTask] = useState<IndividualTask | null>(null);
  const [viewEvidenceTask, setViewEvidenceTask] = useState<IndividualTask | null>(null);
  const [treeKey, setTreeKey] = useState(0);

  const loadTasks = useCallback(async (options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setLoading(true);
      const result = await getGroupTasks(groupId);
      const allTasks = Array.isArray(result) ? result : (result as { data: GroupTask[] }).data;
      const projects = allTasks.filter(
        (task: GroupTask) => task.taskType === "group" && task.context === "group"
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
      if (!response.ok) throw new Error("Failed to create project");
      setNewProjectName("");
      setNewProjectDesc("");
      setShowCreateForm(false);
      await loadTasks();
    } catch (error) {
      alert("Không thể tạo project: " + (error as Error).message);
    } finally {
      setIsCreating(false);
    }
  };

  if (selectedProjectId) {
    return (
      <div className={styles.container}>
        <button className={styles.backButton} onClick={() => setSelectedProjectId(null)}>
          ← Quay lại danh sách projects
        </button>
        <GroupTaskTreeView
          key={treeKey}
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
              setTreeKey((k) => k + 1);
            }}
          />
        )}

        {createIndividualTaskForSubtaskId && (
          <CreateIndividualTaskModal
            subtaskId={createIndividualTaskForSubtaskId}
            onClose={() => setCreateIndividualTaskForSubtaskId(null)}
            onSuccess={() => {
              setCreateIndividualTaskForSubtaskId(null);
              setTreeKey((k) => k + 1);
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
              setTreeKey((k) => k + 1);
            }}
          />
        )}

        {viewEvidenceTask && (
          <div className={styles.modalOverlay} onClick={() => setViewEvidenceTask(null)}>
            <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h3>Evidence: {viewEvidenceTask.title}</h3>
                <button onClick={() => setViewEvidenceTask(null)} className={styles.modalCloseBtn}>✕</button>
              </div>
              <div className={styles.modalBody}>
                {viewEvidenceTask.evidenceUrl ? (
                  viewEvidenceTask.evidenceUrl.match(/\.(jpeg|jpg|gif|png)$/i) ? (
                    <img src={viewEvidenceTask.evidenceUrl} alt="Evidence" style={{ maxWidth: "100%" }} />
                  ) : (
                    <a href={viewEvidenceTask.evidenceUrl} target="_blank" rel="noopener noreferrer" style={{ color: "#0D9488" }}>
                      Xem Evidence
                    </a>
                  )
                ) : (
                  <p>Không có evidence.</p>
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
      {isOwner && !showCreateForm && (
        <button className={styles.createToggleBtn} onClick={() => setShowCreateForm(true)}>
          ➕ Tạo Project mới
        </button>
      )}

      {isOwner && showCreateForm && (
        <form className={styles.createForm} onSubmit={handleCreateProject}>
          <h3 className={styles.createTitle}>Tạo Project Mới</h3>
          <input
            type="text"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            className={styles.createInput}
            placeholder="Tên project"
            maxLength={255}
            required
            disabled={isCreating}
            autoFocus
          />
          <textarea
            value={newProjectDesc}
            onChange={(e) => setNewProjectDesc(e.target.value)}
            className={styles.createTextarea}
            placeholder="Mô tả (tùy chọn)"
            rows={2}
            disabled={isCreating}
          />
          <div className={styles.createActions}>
            <button type="button" className={styles.cancelBtn} onClick={() => { setShowCreateForm(false); setNewProjectName(""); setNewProjectDesc(""); }}>
              Hủy
            </button>
            <button type="submit" className={styles.createButton} disabled={isCreating || !newProjectName.trim()}>
              {isCreating ? "Đang tạo..." : "Tạo Project"}
            </button>
          </div>
        </form>
      )}

      {tasks.length === 0 ? (
        <div className={styles.empty}>
          {isOwner ? "Chưa có project nào. Tạo project đầu tiên!" : "Chưa có project nào trong nhóm này."}
        </div>
      ) : (
        <div className={styles.projectsList}>
          <h3 className={styles.listTitle}>📋 Danh sách Projects ({tasks.length})</h3>
          {tasks.map((project) => (
            <div key={project.id} className={styles.projectCard} onClick={() => setSelectedProjectId(project.id)}>
              <div className={styles.projectHeader}>
                <h4 className={styles.projectName}>{project.title}</h4>
                <div className={styles.projectMeta}>
                  {project.executionStatus === "done" && <span className={styles.statusBadge}>✅ Hoàn thành</span>}
                  {project.executionStatus === "processing" && <span className={styles.statusBadgeProcessing}>🔄 Đang thực hiện</span>}
                  {project.executionStatus === "todo" && <span className={styles.statusBadgeTodo}>📝 Cần làm</span>}
                </div>
              </div>
              {project.description && <p className={styles.projectDesc}>{project.description}</p>}
              <div className={styles.projectFooter}>
                <span className={styles.projectDate}>Tạo: {new Date(project.createdAt).toLocaleDateString("vi-VN")}</span>
                <span className={styles.projectArrow}>→ Xem chi tiết</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}