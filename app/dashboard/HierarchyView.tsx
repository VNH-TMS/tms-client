'use client';

import React, { useState, useCallback, useRef, useMemo } from 'react';

/* ─── Types ─── */
interface StaffInfo {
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

interface SubtaskView {
  id: string;
  title: string;
  staffCount: number;
  staff: StaffInfo[];
  individualTasks: IndividualTask[];
}

interface GroupTaskView {
  id: string;
  title: string;
  subtasks: SubtaskView[];
}

interface HierarchyViewProps {
  groupId: string;
  groupName: string;
  userRole: 'OWNER' | 'STAFF';
  userId: string;
  groupTasks: GroupTaskView[];
  onClose: () => void;
  onRefresh: () => void;
}

/* ─── Color constants (Gradient design system) ─── */
const C = {
  primary: '#990FFA',
  primaryLight: '#EDE0FF',
  primaryDark: '#7B0ACC',
  secondary: '#E60076',
  secondaryLight: '#FFE0F0',
  success: '#16A34A',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  surface: '#FFFFFF',
  bg: '#F8FAFC',
  text: '#111827',
  textMuted: '#6B7280',
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
};

const AVATAR_COLORS = ['#990FFA', '#E60076', '#16A34A', '#D97706', '#DC2626', '#0EA5E9', '#8B5CF6', '#EC4899'];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? '#990FFA';
}

function getInitial(name: string): string {
  const s = name || '?';
  return s.charAt(0).toUpperCase();
}

/* ─── STATUS columns config ─── */
const COLUMNS: { key: IndividualTask['status']; label: string; color: string; lightBg: string; borderColor: string }[] = [
  { key: 'TODO', label: 'CẦN LÀM', color: '#64748B', lightBg: '#F1F5F9', borderColor: '#CBD5E1' },
  { key: 'IN_PROGRESS', label: 'ĐANG LÀM', color: '#0EA5E9', lightBg: '#F0F9FF', borderColor: '#BAE6FD' },
  { key: 'PENDING_APPROVAL', label: 'CHỜ DUYỆT', color: '#D97706', lightBg: '#FFFBEB', borderColor: '#FDE68A' },
  { key: 'COMPLETED', label: 'HOÀN THÀNH', color: '#16A34A', lightBg: '#F0FDF4', borderColor: '#BBF7D0' },
];

export default function HierarchyView({
  groupId, groupName, userRole, userId, groupTasks, onClose, onRefresh,
}: HierarchyViewProps) {
  const isOwner = userRole === 'OWNER';

  // Selection state
  const [selectedProjectIdx, setSelectedProjectIdx] = useState(0);
  const [selectedSubtaskIdx, setSelectedSubtaskIdx] = useState(0);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [expandedProjects, setExpandedProjects] = useState<Record<number, boolean>>({ 0: true });

  // Modal states
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showCreateSubtask, setShowCreateSubtask] = useState(false);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [showSettings, setShowSettings] = useState<string | null>(null); // subtaskId for settings popup
  const [showAddStaff, setShowAddStaff] = useState(false);

  // Form states
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskEvidence, setNewTaskEvidence] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newProjectTitle, setNewProjectTitle] = useState('');

  // Drag state
  const dragTaskRef = useRef<{ taskId: string; fromStatus: string } | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  // Loading/action states
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Local tasks state (for optimistic updates)
  const [localTasks, setLocalTasks] = useState<GroupTaskView[]>(groupTasks);
  React.useEffect(() => { setLocalTasks(groupTasks); }, [groupTasks]);

  // Derived data
  const currentProject = localTasks[selectedProjectIdx] || null;
  const currentSubtask = currentProject?.subtasks[selectedSubtaskIdx] || null;

  // Filter tasks for selected staff
  const displayTasks = useMemo(() => {
    if (!currentSubtask) return [];
    if (!selectedStaffId) return currentSubtask.individualTasks;
    return currentSubtask.individualTasks.filter(t => t.assignedTo === selectedStaffId);
  }, [currentSubtask, selectedStaffId]);

  const tasksByStatus = useMemo(() => {
    const map: Record<string, IndividualTask[]> = { TODO: [], IN_PROGRESS: [], PENDING_APPROVAL: [], COMPLETED: [] };
    displayTasks.forEach(t => { const arr = map[t.status]; if (arr) arr.push(t); });
    return map;
  }, [displayTasks]);

  /* ─── API Helpers ─── */
  const apiCall = useCallback(async (url: string, method: string, body?: any) => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
      const err = await res.text().catch(() => 'Request failed');
      throw new Error(err);
    }
    return res.json().catch(() => ({}));
  }, []);

  /* ─── Actions ─── */
  const handleCreateTask = useCallback(async () => {
    if (!newTaskTitle.trim() || !currentSubtask) return;
    setActionLoading('create-task');
    try {
      await apiCall('/api/tasks/hierarchy/individual-tasks', 'POST', {
        title: newTaskTitle.trim(),
        description: newTaskDesc.trim() || undefined,
        subtaskId: currentSubtask.id,
        assignedTo: selectedStaffId || userId,
        requiresEvidence: newTaskEvidence,
      });
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskEvidence(false);
      setShowCreateTask(false);
      onRefresh();
    } catch (err: any) {
      alert('Lỗi tạo task: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  }, [newTaskTitle, newTaskDesc, newTaskEvidence, currentSubtask, selectedStaffId, userId, apiCall, onRefresh]);

  const handleCreateSubtask = useCallback(async () => {
    if (!newSubtaskTitle.trim() || !currentProject) return;
    setActionLoading('create-subtask');
    try {
      await apiCall('/api/tasks/hierarchy/subtasks', 'POST', {
        title: newSubtaskTitle.trim(),
        groupTaskId: currentProject.id,
      });
      setNewSubtaskTitle('');
      setShowCreateSubtask(false);
      onRefresh();
    } catch (err: any) {
      alert('Lỗi tạo hạng mục: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  }, [newSubtaskTitle, currentProject, apiCall, onRefresh]);

  const handleCreateProject = useCallback(async () => {
    if (!newProjectTitle.trim()) return;
    setActionLoading('create-project');
    try {
      await apiCall('/api/tasks/hierarchy/group-tasks', 'POST', {
        title: newProjectTitle.trim(),
        groupId,
      });
      setNewProjectTitle('');
      setShowCreateProject(false);
      onRefresh();
    } catch (err: any) {
      alert('Lỗi tạo dự án: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  }, [newProjectTitle, groupId, apiCall, onRefresh]);

  const handleStatusChange = useCallback(async (taskId: string, newStatus: string) => {
    setActionLoading(taskId);
    try {
      if (newStatus === 'PENDING_APPROVAL') {
        await apiCall(`/api/tasks/hierarchy/individual-tasks/${taskId}/submit`, 'POST', {});
      } else if (newStatus === 'IN_PROGRESS') {
        await apiCall(`/api/tasks/hierarchy/individual-tasks/${taskId}/status`, 'PATCH', { status: 'IN_PROGRESS' });
      } else if (newStatus === 'TODO') {
        await apiCall(`/api/tasks/hierarchy/individual-tasks/${taskId}/status`, 'PATCH', { status: 'TODO' });
      }
      // Optimistic update
      setLocalTasks(prev => prev.map(gt => ({
        ...gt,
        subtasks: gt.subtasks.map(st => ({
          ...st,
          individualTasks: st.individualTasks.map(t =>
            t.id === taskId ? { ...t, status: newStatus as IndividualTask['status'] } : t
          ),
        })),
      })));
    } catch (err: any) {
      alert('Lỗi cập nhật: ' + err.message);
      onRefresh();
    } finally {
      setActionLoading(null);
    }
  }, [apiCall, onRefresh]);

  const handleApprove = useCallback(async (taskId: string) => {
    setActionLoading(taskId);
    try {
      await apiCall(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, 'POST', {});
      setLocalTasks(prev => prev.map(gt => ({
        ...gt,
        subtasks: gt.subtasks.map(st => ({
          ...st,
          individualTasks: st.individualTasks.map(t =>
            t.id === taskId ? { ...t, status: 'COMPLETED' as const } : t
          ),
        })),
      })));
    } catch (err: any) {
      alert('Lỗi duyệt: ' + err.message);
      onRefresh();
    } finally {
      setActionLoading(null);
    }
  }, [apiCall, onRefresh]);

  const handleReject = useCallback(async (taskId: string) => {
    const reason = prompt('Lý do từ chối:');
    if (!reason) return;
    setActionLoading(taskId);
    try {
      await apiCall(`/api/tasks/hierarchy/individual-tasks/${taskId}/reject`, 'POST', { reason });
      setLocalTasks(prev => prev.map(gt => ({
        ...gt,
        subtasks: gt.subtasks.map(st => ({
          ...st,
          individualTasks: st.individualTasks.map(t =>
            t.id === taskId ? { ...t, status: 'TODO' as const } : t
          ),
        })),
      })));
    } catch (err: any) {
      alert('Lỗi từ chối: ' + err.message);
      onRefresh();
    } finally {
      setActionLoading(null);
    }
  }, [apiCall, onRefresh]);

  /* ─── Drag & Drop ─── */
  const handleDragStart = (taskId: string, fromStatus: string) => {
    dragTaskRef.current = { taskId, fromStatus };
  };

  const handleDragOver = (e: React.DragEvent, colKey: string) => {
    e.preventDefault();
    setDragOverCol(colKey);
  };

  const handleDragLeave = () => { setDragOverCol(null); };

  const handleDrop = async (e: React.DragEvent, toStatus: string) => {
    e.preventDefault();
    setDragOverCol(null);
    if (!dragTaskRef.current) return;
    const { taskId, fromStatus } = dragTaskRef.current;
    dragTaskRef.current = null;
    if (fromStatus === toStatus) return;

    // Staff can only move their own tasks: TODO -> IN_PROGRESS -> PENDING_APPROVAL
    if (!isOwner) {
      const task = displayTasks.find(t => t.id === taskId);
      if (task && task.assignedTo !== userId) return;
      const allowedFlow = ['TODO', 'IN_PROGRESS', 'PENDING_APPROVAL'];
      const fromIdx = allowedFlow.indexOf(fromStatus);
      const toIdx = allowedFlow.indexOf(toStatus);
      if (toIdx < 0 || fromIdx < 0 || toIdx !== fromIdx + 1) return;
    }

    await handleStatusChange(taskId, toStatus);
  };

  /* ─── Pending approval count per staff ─── */
  const pendingCountByStaff = useMemo(() => {
    const map: Record<string, number> = {};
    if (!currentSubtask) return map;
    currentSubtask.individualTasks
      .filter(t => t.status === 'PENDING_APPROVAL')
      .forEach(t => { if (t.assignedTo) map[t.assignedTo] = (map[t.assignedTo] || 0) + 1; });
    return map;
  }, [currentSubtask]);

  /* ─── RENDER ─── */
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', fontFamily: "'Montserrat', 'Inter', sans-serif", background: C.bg, overflow: 'hidden' }}>

      {/* ═══ HEADER ═══ */}
      <header style={{
        background: `linear-gradient(135deg, ${C.primary} 0%, ${C.secondary} 100%)`,
        color: '#fff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '12px 24px',
        flexShrink: 0,
        boxShadow: '0 2px 8px rgba(153,15,250,0.2)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ background: 'rgba(255,255,255,0.2)', padding: '10px 12px', borderRadius: 12 }}>
            <i className="fas fa-layer-group" style={{ fontSize: 18 }}></i>
          </div>
          <div>
            <h1 style={{ fontWeight: 700, fontSize: 18, lineHeight: 1.2, margin: 0 }}>Nhóm: {groupName}</h1>
            <p style={{ fontSize: 12, opacity: 0.7, margin: 0 }}>Quản lý Task theo Dự án</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{
            background: isOwner ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.15)',
            padding: '4px 12px',
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 600,
          }}>
            {isOwner ? '👑 Owner' : '👤 Staff'}
          </span>
          <button onClick={onClose} style={{
            background: '#fff',
            color: C.primary,
            border: 'none',
            padding: '8px 20px',
            borderRadius: 8,
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}>
            ← Quay lại
          </button>
        </div>
      </header>

      {/* ═══ BODY ═══ */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ═══ SIDEBAR ═══ */}
        <aside style={{
          width: 300,
          background: '#fff',
          borderRight: `1px solid ${C.border}`,
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
        }}>
          {/* Sidebar Header */}
          <div style={{
            padding: '16px',
            borderBottom: `1px solid ${C.borderLight}`,
            background: C.bg,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <h2 style={{ fontWeight: 700, fontSize: 14, color: C.text, margin: 0 }}>Dự án & Hạng mục</h2>
            {isOwner && (
              <button
                onClick={() => setShowCreateProject(true)}
                style={{ background: 'none', border: 'none', color: C.primary, cursor: 'pointer', fontSize: 16, padding: 4 }}
                title="Tạo Dự án mới"
              >
                <i className="fas fa-plus"></i>
              </button>
            )}
          </div>

          {/* Projects List */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {localTasks.length === 0 && (
              <div style={{ textAlign: 'center', padding: 32, color: C.textMuted, fontSize: 13 }}>
                <i className="fas fa-folder-open" style={{ fontSize: 32, marginBottom: 8, display: 'block', opacity: 0.3 }}></i>
                Chưa có dự án nào
              </div>
            )}

            {localTasks.map((project, pIdx) => {
              const isExpanded = expandedProjects[pIdx] ?? false;
              const isSelected = pIdx === selectedProjectIdx;

              return (
                <div key={project.id} style={{
                  background: isExpanded ? C.bg : '#fff',
                  border: `1px solid ${isSelected ? C.primary + '40' : C.border}`,
                  borderRadius: 10,
                  marginBottom: 8,
                  overflow: 'hidden',
                  transition: 'all 0.2s',
                }}>
                  {/* Project Header */}
                  <div
                    onClick={() => {
                      setExpandedProjects(prev => ({ ...prev, [pIdx]: !prev[pIdx] }));
                      setSelectedProjectIdx(pIdx);
                      setSelectedSubtaskIdx(0);
                      setSelectedStaffId(null);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      cursor: 'pointer',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = C.borderLight)}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13, color: C.text }}>
                      <i className={`fas ${isExpanded ? 'fa-folder-open' : 'fa-folder'}`} style={{ color: isExpanded ? '#D97706' : '#94A3B8' }}></i>
                      {project.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {isOwner && (
                        <button
                          onClick={(e) => { e.stopPropagation(); setShowSettings(showSettings === project.id ? null : project.id); }}
                          style={{ background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', fontSize: 12, padding: 2 }}
                          title="Cài đặt"
                        >
                          <i className="fas fa-cog"></i>
                        </button>
                      )}
                      <i className={`fas ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'}`} style={{ color: '#94A3B8', fontSize: 10 }}></i>
                    </div>
                  </div>

                  {/* Settings Popup (inline) */}
                  {showSettings === project.id && isOwner && (
                    <div style={{ padding: '0 12px 12px', borderTop: `1px solid ${C.borderLight}` }}>
                      <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, marginTop: 8, fontSize: 12 }}>
                        <p style={{ fontWeight: 600, marginBottom: 8, color: C.text }}>⚙️ Cài đặt dự án</p>
                        <button
                          onClick={() => { const title = prompt('Tên dự án mới:', project.title); if (title) alert('Chức năng đổi tên đang phát triển'); }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 8px', marginBottom: 4, background: 'none', border: 'none', cursor: 'pointer', borderRadius: 4, color: C.text, fontSize: 12 }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.bg)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                        >
                          <i className="fas fa-edit" style={{ marginRight: 8, color: C.primary }}></i> Sửa tên dự án
                        </button>
                        <button
                          onClick={() => { if (confirm('Xoá dự án này?')) { apiCall(`/api/tasks/hierarchy/${project.id}/soft-delete`, 'POST', {}).then(onRefresh).catch(() => alert('Lỗi xoá')); } }}
                          style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 8px', marginBottom: 8, background: 'none', border: 'none', cursor: 'pointer', borderRadius: 4, color: C.danger, fontSize: 12 }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.dangerLight)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                        >
                          <i className="fas fa-trash" style={{ marginRight: 8 }}></i> Xoá dự án
                        </button>
                        <div style={{ borderTop: `1px solid ${C.borderLight}`, paddingTop: 8, marginTop: 4 }}>
                          <p style={{ fontWeight: 600, marginBottom: 6, color: C.text, fontSize: 11 }}>Yêu cầu bằng chứng cho:</p>
                          {project.subtasks.map(st => (
                            <label key={st.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, cursor: 'pointer', fontSize: 11, color: C.textMuted }}>
                              <input type="checkbox" defaultChecked={st.individualTasks.some(t => t.requiresEvidence)} style={{ accentColor: C.primary }} />
                              {st.title}
                            </label>
                          ))}
                        </div>
                        <button onClick={() => setShowSettings(null)} style={{ marginTop: 8, fontSize: 11, color: C.textMuted, background: 'none', border: 'none', cursor: 'pointer' }}>Đóng</button>
                      </div>
                    </div>
                  )}

                  {/* Subtasks List */}
                  {isExpanded && (
                    <div style={{ padding: '0 8px 8px' }}>
                      {project.subtasks.map((subtask, sIdx) => {
                        const isActive = isSelected && sIdx === selectedSubtaskIdx;
                        return (
                          <button
                            key={subtask.id}
                            onClick={() => { setSelectedProjectIdx(pIdx); setSelectedSubtaskIdx(sIdx); setSelectedStaffId(null); }}
                            style={{
                              width: '100%',
                              background: isActive ? C.primaryLight : 'transparent',
                              color: isActive ? C.primary : '#475569',
                              borderLeft: `4px solid ${isActive ? C.primary : 'transparent'}`,
                              border: 'none',
                              borderRadius: 6,
                              padding: '8px 10px',
                              marginBottom: 4,
                              textAlign: 'left',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              cursor: 'pointer',
                              fontSize: 13,
                              fontWeight: isActive ? 600 : 400,
                              transition: 'all 0.15s',
                              borderLeftWidth: 4,
                              borderLeftStyle: 'solid',
                              borderLeftColor: isActive ? C.primary : 'transparent',
                            }}
                            onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = C.borderLight; }}
                            onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                          >
                            <span>
                              <i className="fas fa-tasks" style={{ marginRight: 8, fontSize: 11, color: isActive ? C.primary : '#94A3B8' }}></i>
                              {subtask.title}
                            </span>
                            <span style={{
                              fontSize: 11,
                              background: isActive ? C.primary + '20' : '#E2E8F0',
                              padding: '2px 8px',
                              borderRadius: 10,
                              color: isActive ? C.primary : '#64748B',
                            }}>
                              {subtask.staffCount} Staff
                            </span>
                          </button>
                        );
                      })}

                      {isOwner && (
                        <button
                          onClick={() => { setSelectedProjectIdx(pIdx); setShowCreateSubtask(true); }}
                          style={{
                            width: '100%',
                            marginTop: 4,
                            padding: '8px',
                            fontSize: 12,
                            color: C.primary,
                            background: 'none',
                            border: `1px dashed ${C.primary}40`,
                            borderRadius: 6,
                            cursor: 'pointer',
                            transition: 'background 0.15s',
                          }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.primaryLight)}
                          onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                        >
                          <i className="fas fa-plus" style={{ marginRight: 4 }}></i> Thêm Hạng mục
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* ═══ MAIN AREA ═══ */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: C.bg, overflow: 'hidden' }}>

          {/* Context Header */}
          {currentSubtask ? (
            <>
              <div style={{
                background: '#fff',
                borderBottom: `1px solid ${C.border}`,
                padding: '16px 24px',
                flexShrink: 0,
              }}>
                {/* Breadcrumb */}
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>
                  {currentProject?.title}
                  <i className="fas fa-chevron-right" style={{ margin: '0 6px', fontSize: 9 }}></i>
                  <span style={{ fontWeight: 600, color: C.text }}>{currentSubtask.title}</span>
                </div>

                {/* Title Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <div>
                    <h2 style={{ fontSize: 20, fontWeight: 700, color: C.text, margin: 0 }}>Quản lý Task Cá Nhân</h2>
                    <p style={{ fontSize: 13, color: C.textMuted, marginTop: 4 }}>
                      {isOwner ? 'Chọn nhân sự để xem hoặc giao task.' : 'Xem và quản lý task được giao cho bạn.'}
                    </p>
                  </div>
                  {isOwner && (
                    <button
                      onClick={() => setShowAddStaff(true)}
                      style={{
                        fontSize: 13,
                        background: '#fff',
                        border: `1px solid ${C.border}`,
                        color: C.text,
                        padding: '8px 16px',
                        borderRadius: 8,
                        cursor: 'pointer',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      }}
                    >
                      <i className="fas fa-user-plus" style={{ marginRight: 6, color: C.primary }}></i>
                      Thêm Staff
                    </button>
                  )}
                </div>

                {/* Staff Chips */}
                <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
                  {/* "All" chip */}
                  <div
                    onClick={() => setSelectedStaffId(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 14px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      border: `1.5px solid ${!selectedStaffId ? C.primary : C.border}`,
                      background: !selectedStaffId ? C.primaryLight : '#fff',
                      transition: 'all 0.15s',
                    }}
                  >
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: `linear-gradient(135deg, ${C.primary}, ${C.secondary})`,
                      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, fontSize: 13,
                    }}>∀</div>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: !selectedStaffId ? C.primary : C.text, lineHeight: 1.2, margin: 0 }}>Tất cả</p>
                      <p style={{ fontSize: 11, color: C.textMuted, margin: 0 }}>{currentSubtask.individualTasks.length} Tasks</p>
                    </div>
                  </div>

                  {currentSubtask.staff.map(staff => {
                    const isActive = selectedStaffId === staff.userId;
                    const pendingCount = pendingCountByStaff[staff.userId] || 0;
                    const avatarColor = getAvatarColor(staff.name);

                    return (
                      <div
                        key={staff.userId}
                        onClick={() => setSelectedStaffId(isActive ? null : staff.userId)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '8px 14px',
                          borderRadius: 10,
                          cursor: 'pointer',
                          border: `1.5px solid ${pendingCount > 0 ? C.primary : (isActive ? C.primary : C.border)}`,
                          background: isActive ? C.primaryLight : '#fff',
                          transition: 'all 0.15s',
                          position: 'relative',
                          boxShadow: pendingCount > 0 ? `0 0 0 2px ${C.primary}30` : 'none',
                        }}
                      >
                        {/* Pending badge */}
                        {pendingCount > 0 && (
                          <div style={{
                            position: 'absolute', top: -8, right: -8,
                            background: C.primary, color: '#fff',
                            width: 20, height: 20, borderRadius: '50%',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 10, fontWeight: 700,
                            boxShadow: `0 2px 6px ${C.primary}50`,
                          }}>
                            {pendingCount}
                          </div>
                        )}

                        <div style={{
                          width: 32, height: 32, borderRadius: '50%',
                          background: avatarColor, color: '#fff',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: 14,
                        }}>
                          {getInitial(staff.name)}
                        </div>
                        <div>
                          <p style={{ fontSize: 13, fontWeight: isActive ? 700 : 600, color: isActive ? C.primary : C.text, lineHeight: 1.2, margin: 0 }}>
                            {staff.name}{staff.isOwner ? ' 👑' : ''}
                          </p>
                          <p style={{ fontSize: 11, color: isActive ? C.primary : C.textMuted, margin: 0 }}>{staff.taskCount} Tasks</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ═══ KANBAN BOARD ═══ */}
              <div style={{
                flex: 1,
                overflowX: 'auto',
                overflowY: 'hidden',
                padding: 24,
                display: 'flex',
                gap: 20,
              }}>
                {COLUMNS.map(col => {
                  const tasks = tasksByStatus[col.key] || [];
                  const isDragOver = dragOverCol === col.key;

                  return (
                    <div
                      key={col.key}
                      onDragOver={(e) => handleDragOver(e, col.key)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, col.key)}
                      style={{
                        width: 280,
                        flexShrink: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        background: isDragOver ? col.lightBg : '#F1F5F9',
                        borderRadius: 14,
                        maxHeight: '100%',
                        transition: 'background 0.2s, box-shadow 0.2s',
                        boxShadow: isDragOver ? `0 0 0 2px ${col.color}40` : 'none',
                      }}
                    >
                      {/* Column Header */}
                      <div style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <h3 style={{ fontWeight: 700, fontSize: 13, color: col.color, margin: 0 }}>
                          {col.label}
                          <span style={{
                            background: col.lightBg,
                            color: col.color,
                            padding: '2px 8px',
                            borderRadius: 10,
                            fontSize: 11,
                            marginLeft: 8,
                            border: `1px solid ${col.borderColor}`,
                          }}>{tasks.length}</span>
                        </h3>
                      </div>

                      {/* Create Task Button (TODO column only, Owner only) */}
                      {col.key === 'TODO' && isOwner && (
                        <button
                          onClick={() => setShowCreateTask(true)}
                          style={{
                            margin: '0 10px 10px',
                            padding: '10px',
                            background: '#fff',
                            border: `1.5px dashed ${C.border}`,
                            borderRadius: 8,
                            color: C.textMuted,
                            fontSize: 13,
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            transition: 'all 0.15s',
                          }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.color = C.primary; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.color = C.textMuted; }}
                        >
                          <i className="fas fa-plus"></i> Tạo Task mới
                        </button>
                      )}

                      {/* Task Cards */}
                      <div style={{ flex: 1, overflowY: 'auto', padding: '0 10px 12px', minHeight: 100 }}>
                        {tasks.length === 0 && (
                          <div style={{
                            border: `2px dashed ${C.border}`,
                            borderRadius: 10,
                            padding: 24,
                            textAlign: 'center',
                            color: '#94A3B8',
                            fontSize: 13,
                          }}>
                            {col.key === 'COMPLETED' ? 'Kéo task vào đây' : 'Chưa có task'}
                          </div>
                        )}

                        {tasks.map(task => {
                          const canDrag = isOwner || task.assignedTo === userId;
                          const isLoading = actionLoading === task.id;

                          return (
                            <div
                              key={task.id}
                              draggable={canDrag && !isLoading}
                              onDragStart={() => handleDragStart(task.id, task.status)}
                              style={{
                                background: task.status === 'PENDING_APPROVAL' ? C.warningLight : '#fff',
                                padding: 14,
                                borderRadius: 10,
                                marginBottom: 10,
                                border: `1px solid ${task.status === 'IN_PROGRESS' ? '#BAE6FD' : (task.status === 'PENDING_APPROVAL' ? '#FDE68A' : C.border)}`,
                                borderLeft: task.status === 'IN_PROGRESS' ? `4px solid #0EA5E9` : undefined,
                                cursor: canDrag ? 'grab' : 'default',
                                opacity: isLoading ? 0.5 : 1,
                                transition: 'all 0.15s',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                                position: 'relative',
                              }}
                              onMouseEnter={e => { if (canDrag) e.currentTarget.style.boxShadow = `0 4px 12px ${C.primary}15`; }}
                              onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)'; }}
                            >
                              {/* Pending label */}
                              {task.status === 'PENDING_APPROVAL' && (
                                <div style={{
                                  position: 'absolute', top: -8, right: -4,
                                  background: C.warning, color: '#fff',
                                  fontSize: 9, fontWeight: 700,
                                  padding: '3px 8px', borderRadius: 6,
                                  boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                                }}>
                                  Chờ Owner Duyệt
                                </div>
                              )}

                              {/* Evidence badge */}
                              <div style={{ marginBottom: 8, marginTop: task.status === 'PENDING_APPROVAL' ? 8 : 0 }}>
                                {task.requiresEvidence ? (
                                  task.evidenceUrl ? (
                                    <span style={{ fontSize: 11, fontWeight: 600, background: C.successLight, color: C.success, padding: '3px 8px', borderRadius: 4, border: `1px solid ${C.success}30` }}>
                                      <i className="fas fa-check-circle" style={{ marginRight: 4 }}></i>Đã nộp Bằng chứng
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: 11, fontWeight: 600, background: C.dangerLight, color: C.danger, padding: '3px 8px', borderRadius: 4, border: `1px solid ${C.danger}30` }}>
                                      Bắt buộc Bằng chứng
                                    </span>
                                  )
                                ) : (
                                  <span style={{ fontSize: 11, fontWeight: 600, background: '#F1F5F9', color: '#64748B', padding: '3px 8px', borderRadius: 4 }}>
                                    Không yc Bằng chứng
                                  </span>
                                )}
                              </div>

                              {/* Title */}
                              <h4 style={{ fontSize: 14, fontWeight: 700, color: C.text, margin: '0 0 4px' }}>{task.title}</h4>
                              {task.description && (
                                <p style={{ fontSize: 12, color: C.textMuted, margin: 0, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                  {task.description}
                                </p>
                              )}

                              {/* Evidence link */}
                              {task.evidenceUrl && (
                                <a href={task.evidenceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: '#0EA5E9', marginTop: 4, display: 'block' }}>
                                  <i className="fas fa-link" style={{ marginRight: 4 }}></i>Xem bằng chứng
                                </a>
                              )}

                              {/* Action Buttons */}
                              {task.status === 'IN_PROGRESS' && (task.assignedTo === userId || isOwner) && (
                                <div style={{ marginTop: 10 }}>
                                  <button
                                    onClick={() => handleStatusChange(task.id, 'PENDING_APPROVAL')}
                                    disabled={isLoading}
                                    style={{
                                      width: '100%',
                                      background: '#EFF6FF',
                                      color: '#0EA5E9',
                                      border: `1px solid #BAE6FD`,
                                      padding: '7px',
                                      borderRadius: 6,
                                      fontSize: 12,
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {isLoading ? '...' : 'Nộp duyệt (Submit)'}
                                  </button>
                                </div>
                              )}

                              {/* Approve/Reject for Owner */}
                              {task.status === 'PENDING_APPROVAL' && isOwner && (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.warning}30` }}>
                                  <button
                                    onClick={() => handleApprove(task.id)}
                                    disabled={isLoading}
                                    style={{
                                      background: C.success, color: '#fff',
                                      border: 'none', padding: '7px',
                                      borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                                      boxShadow: `0 2px 6px ${C.success}40`,
                                    }}
                                  >
                                    {isLoading ? '...' : '✓ Duyệt'}
                                  </button>
                                  <button
                                    onClick={() => handleReject(task.id)}
                                    disabled={isLoading}
                                    style={{
                                      background: C.dangerLight, color: C.danger,
                                      border: `1px solid ${C.danger}30`, padding: '7px',
                                      borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                                    }}
                                  >
                                    {isLoading ? '...' : 'Từ chối'}
                                  </button>
                                </div>
                              )}

                              {/* Status buttons for staff on TODO tasks */}
                              {task.status === 'TODO' && (task.assignedTo === userId || isOwner) && (
                                <div style={{ marginTop: 10 }}>
                                  <button
                                    onClick={() => handleStatusChange(task.id, 'IN_PROGRESS')}
                                    disabled={isLoading}
                                    style={{
                                      width: '100%',
                                      background: `linear-gradient(135deg, ${C.primary}, ${C.secondary})`,
                                      color: '#fff',
                                      border: 'none',
                                      padding: '7px',
                                      borderRadius: 6,
                                      fontSize: 12,
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      boxShadow: `0 2px 8px ${C.primary}30`,
                                    }}
                                  >
                                    {isLoading ? '...' : '▶ Bắt đầu làm'}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* No subtask selected placeholder */
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: C.textMuted }}>
              <i className="fas fa-tasks" style={{ fontSize: 48, marginBottom: 16, opacity: 0.2 }}></i>
              <p style={{ fontSize: 16, fontWeight: 600 }}>Chọn một hạng mục từ sidebar</p>
              <p style={{ fontSize: 13 }}>để xem và quản lý task</p>
            </div>
          )}
        </main>
      </div>

      {/* ═══ MODALS ═══ */}

      {/* Create Task Modal */}
      {showCreateTask && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={() => setShowCreateTask(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 420, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20, color: C.text }}>
              <i className="fas fa-plus-circle" style={{ color: C.primary, marginRight: 8 }}></i>Tạo Task Cá Nhân
            </h3>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Tiêu đề *</label>
              <input
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                placeholder="Nhập tiêu đề task..."
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)}
                onBlur={e => (e.currentTarget.style.borderColor = C.border)}
                autoFocus
              />
            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Mô tả</label>
              <textarea
                value={newTaskDesc}
                onChange={e => setNewTaskDesc(e.target.value)}
                placeholder="Mô tả task..."
                rows={3}
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', resize: 'vertical', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)}
                onBlur={e => (e.currentTarget.style.borderColor = C.border)}
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, cursor: 'pointer', fontSize: 13, color: C.text }}>
              <input type="checkbox" checked={newTaskEvidence} onChange={e => setNewTaskEvidence(e.target.checked)} style={{ accentColor: C.primary, width: 16, height: 16 }} />
              Yêu cầu bằng chứng khi nộp
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCreateTask(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>
                Huỷ
              </button>
              <button
                onClick={handleCreateTask}
                disabled={!newTaskTitle.trim() || actionLoading === 'create-task'}
                style={{
                  padding: '10px 24px',
                  background: !newTaskTitle.trim() ? '#E2E8F0' : `linear-gradient(135deg, ${C.primary}, ${C.secondary})`,
                  color: !newTaskTitle.trim() ? '#94A3B8' : '#fff',
                  border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: newTaskTitle.trim() ? 'pointer' : 'not-allowed',
                  boxShadow: newTaskTitle.trim() ? `0 4px 12px ${C.primary}30` : 'none',
                }}
              >
                {actionLoading === 'create-task' ? 'Đang tạo...' : 'Tạo Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Subtask Modal */}
      {showCreateSubtask && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={() => setShowCreateSubtask(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 400, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20, color: C.text }}>
              <i className="fas fa-tasks" style={{ color: C.primary, marginRight: 8 }}></i>Thêm Hạng mục
            </h3>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Tên hạng mục *</label>
              <input
                value={newSubtaskTitle}
                onChange={e => setNewSubtaskTitle(e.target.value)}
                placeholder="Ví dụ: Frontend, Backend..."
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)}
                onBlur={e => (e.currentTarget.style.borderColor = C.border)}
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCreateSubtask(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>Huỷ</button>
              <button
                onClick={handleCreateSubtask}
                disabled={!newSubtaskTitle.trim() || actionLoading === 'create-subtask'}
                style={{
                  padding: '10px 24px',
                  background: !newSubtaskTitle.trim() ? '#E2E8F0' : `linear-gradient(135deg, ${C.primary}, ${C.secondary})`,
                  color: !newSubtaskTitle.trim() ? '#94A3B8' : '#fff',
                  border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: newSubtaskTitle.trim() ? 'pointer' : 'not-allowed',
                }}
              >
                {actionLoading === 'create-subtask' ? 'Đang tạo...' : 'Tạo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateProject && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={() => setShowCreateProject(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 400, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20, color: C.text }}>
              <i className="fas fa-folder-plus" style={{ color: C.primary, marginRight: 8 }}></i>Tạo Dự án mới
            </h3>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Tên dự án *</label>
              <input
                value={newProjectTitle}
                onChange={e => setNewProjectTitle(e.target.value)}
                placeholder="Ví dụ: Web Bán Hàng, Mobile App..."
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)}
                onBlur={e => (e.currentTarget.style.borderColor = C.border)}
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCreateProject(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>Huỷ</button>
              <button
                onClick={handleCreateProject}
                disabled={!newProjectTitle.trim() || actionLoading === 'create-project'}
                style={{
                  padding: '10px 24px',
                  background: !newProjectTitle.trim() ? '#E2E8F0' : `linear-gradient(135deg, ${C.primary}, ${C.secondary})`,
                  color: !newProjectTitle.trim() ? '#94A3B8' : '#fff',
                  border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: newProjectTitle.trim() ? 'pointer' : 'not-allowed',
                }}
              >
                {actionLoading === 'create-project' ? 'Đang tạo...' : 'Tạo Dự án'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal (placeholder) */}
      {showAddStaff && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={() => setShowAddStaff(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 400, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: C.text }}>
              <i className="fas fa-user-plus" style={{ color: C.primary, marginRight: 8 }}></i>Thêm Staff vào {currentSubtask?.title}
            </h3>
            <p style={{ fontSize: 13, color: C.textMuted, marginBottom: 16 }}>
              Chức năng thêm nhân viên vào hạng mục. Chọn từ danh sách thành viên nhóm.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowAddStaff(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>Đóng</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
