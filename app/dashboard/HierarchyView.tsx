'use client';

import { useState, useEffect } from 'react';
import styles from './HierarchyView.module.css';

interface Staff {
  userId: string;
  name: string;
  taskCount: number;
  isOwner?: boolean;
}

interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  status: 'TODO' | 'IN_PROGRESS' | 'PENDING_APPROVAL' | 'COMPLETED';
  requiresEvidence: boolean;
  evidenceUrl?: string;
  assignedTo?: string;
}

interface Subtask {
  id: string;
  title: string;
  description?: string;
  staffCount: number;
  staff: Staff[];
  individualTasks: IndividualTask[];
}

interface GroupTask {
  id: string;
  title: string;
  description?: string;
  subtasks: Subtask[];
}

interface HierarchyViewProps {
  groupId: string;
  groupName: string;
  userRole: 'OWNER' | 'LEADER' | 'STAFF';
  userId: string;
  groupTasks: GroupTask[];
  onClose: () => void;
}

export default function HierarchyView({
  groupId,
  groupName,
  userRole,
  userId,
  groupTasks: initialGroupTasks,
  onClose,
}: HierarchyViewProps) {
  const [groupTasks, setGroupTasks] = useState<GroupTask[]>(initialGroupTasks);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [selectedSubtask, setSelectedSubtask] = useState<Subtask | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [selectedProject, setSelectedProject] = useState<GroupTask | null>(null);

  // Auto-expand first project and select first subtask on mount
  useEffect(() => {
    if (groupTasks.length > 0) {
      const firstProject = groupTasks[0];
      if (firstProject) {
        setExpandedProjects(new Set([firstProject.id]));
        setSelectedProject(firstProject);
        if (firstProject.subtasks && firstProject.subtasks.length > 0) {
          const firstSubtask = firstProject.subtasks[0];
          if (firstSubtask) {
            setSelectedSubtask(firstSubtask);
            if (firstSubtask.staff && firstSubtask.staff.length > 0) {
              const firstStaff = firstSubtask.staff[0];
              if (firstStaff) {
                setSelectedStaff(firstStaff);
              }
            }
          }
        }
      }
    }
  }, [groupTasks]);

  const toggleProject = (projectId: string) => {
    const newExpanded = new Set(expandedProjects);
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId);
    } else {
      newExpanded.add(projectId);
    }
    setExpandedProjects(newExpanded);
  };

  const selectSubtask = (project: GroupTask, subtask: Subtask) => {
    setSelectedProject(project);
    setSelectedSubtask(subtask);
    if (subtask.staff && subtask.staff.length > 0) {
      const firstStaff = subtask.staff[0];
      if (firstStaff) {
        setSelectedStaff(firstStaff);
      } else {
        setSelectedStaff(null);
      }
    } else {
      setSelectedStaff(null);
    }
  };

  const getFilteredTasks = () => {
    if (!selectedSubtask) return { todo: [], inProgress: [], pending: [], completed: [] };
    
    const tasks = selectedStaff
      ? selectedSubtask.individualTasks.filter(t => t.assignedTo === selectedStaff.userId)
      : selectedSubtask.individualTasks;

    return {
      todo: tasks.filter(t => t.status === 'TODO'),
      inProgress: tasks.filter(t => t.status === 'IN_PROGRESS'),
      pending: tasks.filter(t => t.status === 'PENDING_APPROVAL'),
      completed: tasks.filter(t => t.status === 'COMPLETED'),
    };
  };

  const filteredTasks = getFilteredTasks();
  const canApprove = userRole === 'OWNER' || userRole === 'LEADER';
  const isStaffView = userRole === 'STAFF';

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    // TODO: API call to update task status
    console.log('Updating task', taskId, 'to status', newStatus);
  };

  const handleApprove = async (taskId: string) => {
    // TODO: API call to approve task
    console.log('Approving task', taskId);
  };

  const handleReject = async (taskId: string) => {
    // TODO: API call to reject task
    console.log('Rejecting task', taskId);
  };

  return (
    <div className={styles.hierarchyContainer}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.headerIcon}>
            <i className="fas fa-layer-group"></i>
          </div>
          <div>
            <h1 className={styles.headerTitle}>Nhóm: {groupName}</h1>
            <p className={styles.headerSubtitle}>Quản lý dự án theo phân cấp</p>
          </div>
        </div>
        <div className={styles.headerRight}>
          <button className={styles.membersButton}>
            <i className="fas fa-users"></i> Thành viên nhóm
          </button>
          <button className={styles.closeButton} onClick={onClose}>
            Đóng
          </button>
        </div>
      </header>

      <div className={styles.mainContent}>
        {/* Sidebar: Projects & Subtasks */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>
            <h2>Dự án & Hạng mục</h2>
            {canApprove && (
              <button className={styles.addButton} title="Tạo Dự án mới">
                <i className="fas fa-plus"></i>
              </button>
            )}
          </div>

          <div className={styles.sidebarContent}>
            {groupTasks.map((project) => (
              <div key={project.id} className={styles.projectCard}>
                <div
                  className={styles.projectHeader}
                  onClick={() => toggleProject(project.id)}
                >
                  <div className={styles.projectTitle}>
                    <i className={`fas ${expandedProjects.has(project.id) ? 'fa-folder-open' : 'fa-folder'}`}></i>
                    <span>{project.title}</span>
                  </div>
                  <i className={`fas fa-chevron-${expandedProjects.has(project.id) ? 'down' : 'right'}`}></i>
                </div>

                {expandedProjects.has(project.id) && (
                  <div className={styles.subtasksList}>
                    {project.subtasks.map((subtask) => (
                      <button
                        key={subtask.id}
                        className={`${styles.subtaskButton} ${
                          selectedSubtask?.id === subtask.id ? styles.subtaskActive : ''
                        }`}
                        onClick={() => selectSubtask(project, subtask)}
                      >
                        <span className={styles.subtaskTitle}>
                          <i className="fas fa-tasks"></i>
                          {subtask.title}
                        </span>
                        <span className={styles.subtaskBadge}>
                          {subtask.staffCount} Staff
                        </span>
                      </button>
                    ))}
                    {canApprove && (
                      <button className={styles.addSubtaskButton}>
                        <i className="fas fa-plus"></i> Thêm Hạng mục
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* Main Area: Staff & Kanban */}
        <main className={styles.mainArea}>
          {selectedSubtask ? (
            <>
              {/* Context Header & Staff Selection */}
              <div className={styles.contextHeader}>
                <div className={styles.breadcrumb}>
                  {selectedProject?.title} <i className="fas fa-chevron-right"></i>{' '}
                  <span>{selectedSubtask.title}</span>
                </div>
                <div className={styles.contextTitle}>
                  <div>
                    <h2>Quản lý Task Cá Nhân</h2>
                    <p>Chọn nhân sự thuộc hạng mục này để xem hoặc giao task.</p>
                  </div>
                  {canApprove && (
                    <button className={styles.addStaffButton}>
                      <i className="fas fa-user-plus"></i> Thêm Staff vào {selectedSubtask.title}
                    </button>
                  )}
                </div>

                {/* Staff List */}
                <div className={styles.staffList}>
                  {selectedSubtask.staff.map((staff) => (
                    <div
                      key={staff.userId}
                      className={`${styles.staffCard} ${
                        selectedStaff?.userId === staff.userId ? styles.staffActive : ''
                      }`}
                      onClick={() => setSelectedStaff(staff)}
                    >
                      <div className={styles.staffAvatar}>
                        {staff.name.charAt(0).toUpperCase()}
                      </div>
                      <div className={styles.staffInfo}>
                        <p className={styles.staffName}>
                          {staff.name} {staff.isOwner && '(Owner)'}
                        </p>
                        <p className={styles.staffTasks}>{staff.taskCount} Tasks</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Kanban Board */}
              <div className={styles.kanbanContainer}>
                {/* Column 1: Cần làm */}
                <div className={styles.kanbanColumn}>
                  <div className={styles.columnHeader}>
                    <h3>
                      CẦN LÀM <span className={styles.columnBadge}>{filteredTasks.todo.length}</span>
                    </h3>
                    <button className={styles.columnMenu}>
                      <i className="fas fa-ellipsis-h"></i>
                    </button>
                  </div>
                  {canApprove && (
                    <button className={styles.addTaskButton}>
                      <i className="fas fa-plus"></i> Tạo Task riêng
                    </button>
                  )}
                  <div className={styles.tasksArea}>
                    {filteredTasks.todo.map((task) => (
                      <div key={task.id} className={styles.taskCard}>
                        {task.requiresEvidence && (
                          <span className={styles.evidenceBadge}>
                            <i className="fas fa-exclamation-circle"></i> Bắt buộc Bằng chứng
                          </span>
                        )}
                        <h4>{task.title}</h4>
                        {task.description && <p>{task.description}</p>}
                        {!isStaffView && (
                          <button
                            className={styles.moveButton}
                            onClick={() => handleStatusChange(task.id, 'IN_PROGRESS')}
                          >
                            Bắt đầu làm →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Column 2: Đang làm */}
                <div className={`${styles.kanbanColumn} ${styles.inProgress}`}>
                  <div className={styles.columnHeader}>
                    <h3>
                      ĐANG LÀM <span className={styles.columnBadge}>{filteredTasks.inProgress.length}</span>
                    </h3>
                  </div>
                  <div className={styles.tasksArea}>
                    {filteredTasks.inProgress.map((task) => (
                      <div key={task.id} className={`${styles.taskCard} ${styles.inProgressCard}`}>
                        {task.requiresEvidence && (
                          <span className={styles.evidenceBadgeNeutral}>
                            Cần Bằng chứng
                          </span>
                        )}
                        <h4>{task.title}</h4>
                        {task.description && <p>{task.description}</p>}
                        {task.evidenceUrl && (
                          <a href={task.evidenceUrl} target="_blank" rel="noopener noreferrer" className={styles.evidenceLink}>
                            <i className="fas fa-link"></i> Xem bằng chứng
                          </a>
                        )}
                        {!isStaffView && (
                          <button
                            className={styles.submitButton}
                            onClick={() => handleStatusChange(task.id, 'PENDING_APPROVAL')}
                          >
                            Nộp duyệt (Submit)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Column 3: Chờ duyệt */}
                <div className={`${styles.kanbanColumn} ${styles.pending}`}>
                  <div className={styles.columnHeader}>
                    <h3>
                      CHỜ DUYỆT <span className={styles.columnBadge}>{filteredTasks.pending.length}</span>
                    </h3>
                  </div>
                  <div className={styles.tasksArea}>
                    {filteredTasks.pending.map((task) => (
                      <div key={task.id} className={`${styles.taskCard} ${styles.pendingCard}`}>
                        <div className={styles.pendingLabel}>Chờ Owner Duyệt</div>
                        {task.evidenceUrl && (
                          <span className={styles.evidenceBadgeSuccess}>
                            <i className="fas fa-check-circle"></i> Đã nộp Bằng chứng
                          </span>
                        )}
                        <h4>{task.title}</h4>
                        {task.description && <p>{task.description}</p>}
                        {task.evidenceUrl && (
                          <a href={task.evidenceUrl} target="_blank" rel="noopener noreferrer" className={styles.evidenceLink}>
                            <i className="fas fa-link"></i> Xem bằng chứng
                          </a>
                        )}
                        {canApprove && (
                          <div className={styles.approvalButtons}>
                            <button
                              className={styles.approveButton}
                              onClick={() => handleApprove(task.id)}
                            >
                              Duyệt
                            </button>
                            <button
                              className={styles.rejectButton}
                              onClick={() => handleReject(task.id)}
                            >
                              Từ chối
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Column 4: Hoàn thành */}
                <div className={`${styles.kanbanColumn} ${styles.completed}`}>
                  <div className={styles.columnHeader}>
                    <h3>
                      HOÀN THÀNH <span className={styles.columnBadge}>{filteredTasks.completed.length}</span>
                    </h3>
                  </div>
                  <div className={styles.tasksArea}>
                    {filteredTasks.completed.length === 0 ? (
                      <div className={styles.emptyColumn}>Kéo task vào đây</div>
                    ) : (
                      filteredTasks.completed.map((task) => (
                        <div key={task.id} className={`${styles.taskCard} ${styles.completedCard}`}>
                          <h4>{task.title}</h4>
                          {task.description && <p>{task.description}</p>}
                          <span className={styles.completedBadge}>
                            <i className="fas fa-check"></i> Hoàn thành
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className={styles.emptyState}>
              <i className="fas fa-folder-open"></i>
              <p>Chọn một hạng mục để xem tasks</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}