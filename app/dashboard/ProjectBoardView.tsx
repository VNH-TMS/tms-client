'use client';
import { useState, useEffect, useCallback } from 'react';

/* ───────── types ───────── */
interface IndividualTask { id: string; title: string; description?: string; status: string; evidenceRequired?: boolean; evidenceUrl?: string; assignedToId?: string; }
interface Subtask { id: string; title: string; subtasks?: Subtask[]; individualTasks?: IndividualTask[]; members?: { userId: string }[]; }
interface GroupTask { id: string; title: string; description?: string; subtasks?: Subtask[]; }
interface TreeData { groupTask: GroupTask; }

/* ───────── constants ───────── */
const C = {
  primary: '#6366F1', // indigo-500
  primaryDark: '#4F46E5', // indigo-600
  primaryLight: '#EEF2FF', // indigo-50
  secondary: '#818CF8', // indigo-400
  bg: '#F8FAFC', // slate-50
  bgCard: '#FFFFFF',
  sidebar: '#FFFFFF',
  sidebarBorder: '#E2E8F0', // slate-200
  text: '#1E293B', // slate-800
  textMuted: '#64748B', // slate-500
  textLight: '#94A3B8', // slate-400
  border: '#E2E8F0', // slate-200
  borderLight: '#F1F5F9', // slate-100
  amber: '#F59E0B',
  amberLight: '#FEF3C7',
  emerald: '#10B981',
  emeraldLight: '#D1FAE5',
  rose: '#F43F5E',
  roseLight: '#FFF1F2',
  blue: '#3B82F6',
  blueLight: '#DBEAFE',
};

const STATUS_COLS = [
  { key: 'TODO', label: 'CẦN LÀM', color: '#64748B', bgBadge: '#E2E8F0', textBadge: '#64748B' },
  { key: 'IN_PROGRESS', label: 'ĐANG LÀM', color: '#3B82F6', bgBadge: '#DBEAFE', textBadge: '#3B82F6' },
  { key: 'PENDING_APPROVAL', label: 'CHỜ DUYỆT', color: '#F59E0B', bgBadge: '#FEF3C7', textBadge: '#D97706' },
  { key: 'COMPLETED', label: 'HOÀN THÀNH', color: '#10B981', bgBadge: '#D1FAE5', textBadge: '#059669' },
];

/* ───────── component ───────── */
export default function ProjectBoardView({ groupId, groupName, isOwner, currentUserId }: {
  groupId: string; groupName: string; isOwner: boolean; currentUserId: string;
}) {
  /* ── state ── */
  const [tree, setTree] = useState<TreeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [selectedSubtask, setSelectedSubtask] = useState<Subtask | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [draggedTask, setDraggedTask] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string>('');

  // Modals
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [showCreateSubtask, setShowCreateSubtask] = useState(false);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskEvidence, setNewTaskEvidence] = useState(false);
  const [createSubtaskForProject, setCreateSubtaskForProject] = useState<string>('');

  // Settings dropdown
  const [settingsOpen, setSettingsOpen] = useState<string>('');

  // Staff names cache
  const [staffNames, setStaffNames] = useState<Record<string, string>>({});

  /* ── fetch tree ── */
  const fetchTree = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      // Step 1: Fetch group tasks for this group
      const tasksRes = await fetch(`/api/tasks/groups?groupId=${groupId}`);
      if (!tasksRes.ok) throw new Error('Không thể tải danh sách group tasks');
      const tasksData = await tasksRes.json();
      let groupTaskList = tasksData?.data || tasksData || [];
      if (!Array.isArray(groupTaskList)) groupTaskList = [];

      if (groupTaskList.length === 0) {
        // No group tasks yet - show empty state
        setTree({ groupTask: { id: '', title: groupName, subtasks: [] } });
        setLoading(false);
        return;
      }

      // Step 2: Fetch tree for each group task and merge subtasks
      const allSubtasks: Subtask[] = [];
      let mainGroupTaskId = groupTaskList[0].id;
      let mainGroupTaskTitle = groupTaskList[0].title || groupName;

      for (const gt of groupTaskList) {
        try {
          const treeRes = await fetch(`/api/tasks/hierarchy/group-tasks/${gt.id}/tree`);
          if (treeRes.ok) {
            const treeData = await treeRes.json();
            const groupTask = treeData?.groupTask || treeData;
            if (groupTask?.subtasks) {
              allSubtasks.push(...groupTask.subtasks);
            }
            if (!mainGroupTaskId) {
              mainGroupTaskId = groupTask.id || gt.id;
              mainGroupTaskTitle = groupTask.title || gt.title;
            }
          }
        } catch (err) {
          console.error(`Failed to fetch tree for group task ${gt.id}:`, err);
        }
      }

      const d: TreeData = {
        groupTask: {
          id: mainGroupTaskId,
          title: mainGroupTaskTitle,
          subtasks: allSubtasks,
        }
      };

      setTree(d);
      // auto expand first project
      const firstSubtask = allSubtasks[0];
      if (firstSubtask) {
        setExpandedProjects(prev => {
          const next = { ...prev };
          if (Object.keys(next).length === 0) next[firstSubtask.id] = true;
          return next;
        });
      }
    } catch { setError('Không thể tải dữ liệu'); } finally { setLoading(false); }
  }, [groupId, groupName]);

  useEffect(() => { fetchTree(); }, [fetchTree]);

  /* ── fetch staff names ── */
  useEffect(() => {
    if (!tree) return;
    const ids = new Set<string>();
    tree.groupTask.subtasks?.forEach(p => p.subtasks?.forEach(s => {
      s.members?.forEach(m => ids.add(m.userId));
      s.individualTasks?.forEach(t => { if (t.assignedToId) ids.add(t.assignedToId); });
    }));
    if (ids.size === 0) return;
    fetch('/api/users/by-ids', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [...ids] }) })
      .then(r => r.json())
      .then(users => {
        const map: Record<string, string> = {};
        (users || []).forEach((u: { id: string; fullName?: string; email?: string }) => { map[u.id] = u.fullName || u.email || u.id.slice(0, 8); });
        setStaffNames(map);
      })
      .catch(() => {});
  }, [tree]);

  /* ── handlers ── */
  const handleCreateProject = async () => {
    if (!newProjectTitle.trim()) return;
    setActionLoading('create-project');
    try {
      const r = await fetch('/api/tasks/hierarchy/subtasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: newProjectTitle, groupTaskId: tree?.groupTask.id }) });
      if (!r.ok) throw new Error();
      setNewProjectTitle(''); setShowCreateProject(false); fetchTree();
    } catch { alert('Lỗi tạo dự án'); } finally { setActionLoading(''); }
  };

  const handleCreateSubtask = async () => {
    if (!newSubtaskTitle.trim() || !createSubtaskForProject) return;
    setActionLoading('create-subtask');
    try {
      const r = await fetch('/api/tasks/hierarchy/subtasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: newSubtaskTitle, parentSubtaskId: createSubtaskForProject }) });
      if (!r.ok) throw new Error();
      setNewSubtaskTitle(''); setShowCreateSubtask(false); fetchTree();
    } catch { alert('Lỗi tạo hạng mục'); } finally { setActionLoading(''); }
  };

  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !selectedSubtask) return;
    setActionLoading('create-task');
    try {
      const r = await fetch('/api/tasks/hierarchy/individual-tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: newTaskTitle, description: newTaskDesc, subtaskId: selectedSubtask.id, evidenceRequired: newTaskEvidence }) });
      if (!r.ok) throw new Error();
      setNewTaskTitle(''); setNewTaskDesc(''); setNewTaskEvidence(false); setShowCreateTask(false); fetchTree();
    } catch { alert('Lỗi tạo task'); } finally { setActionLoading(''); }
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    setActionLoading(`status-${taskId}`);
    try {
      const endpoint = newStatus === 'PENDING_APPROVAL' ? `/api/tasks/hierarchy/individual-tasks/${taskId}/submit` : `/api/tasks/hierarchy/individual-tasks/${taskId}/status`;
      const r = await fetch(endpoint, { method: newStatus === 'PENDING_APPROVAL' ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newStatus === 'PENDING_APPROVAL' ? {} : { status: newStatus }) });
      if (!r.ok) throw new Error();
      fetchTree();
    } catch { alert('Lỗi cập nhật'); } finally { setActionLoading(''); }
  };

  const handleApprove = async (taskId: string) => {
    setActionLoading(`approve-${taskId}`);
    try {
      const r = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, { method: 'POST' });
      if (!r.ok) throw new Error();
      fetchTree();
    } catch { alert('Lỗi duyệt'); } finally { setActionLoading(''); }
  };

  const handleReject = async (taskId: string) => {
    const reason = prompt('Lý do từ chối:');
    if (!reason) return;
    setActionLoading(`reject-${taskId}`);
    try {
      const r = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/reject`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });
      if (!r.ok) throw new Error();
      fetchTree();
    } catch { alert('Lỗi từ chối'); } finally { setActionLoading(''); }
  };

  /* ── drag & drop ── */
  const handleDragStart = (taskId: string) => setDraggedTask(taskId);
  const handleDrop = (newStatus: string) => {
    if (!draggedTask) return;
    // Find the task to check permissions
    const task = findTask(draggedTask);
    if (!task) return;
    if (!isOwner && task.assignedToId !== currentUserId) return;
    // Staff can only move forward: TODO → IN_PROGRESS → PENDING_APPROVAL
    if (!isOwner) {
      const allowed: Record<string, string[]> = { 'TODO': ['IN_PROGRESS'], 'IN_PROGRESS': ['PENDING_APPROVAL'] };
      if (!allowed[task.status]?.includes(newStatus)) { setDraggedTask(null); return; }
    }
    handleStatusChange(draggedTask, newStatus);
    setDraggedTask(null);
  };

  const findTask = (taskId: string): IndividualTask | null => {
    if (!tree) return null;
    for (const p of tree.groupTask.subtasks || []) {
      for (const s of p.subtasks || []) {
        const t = s.individualTasks?.find(t => t.id === taskId);
        if (t) return t;
      }
    }
    return null;
  };

  /* ── derived data ── */
  const projects = tree?.groupTask?.subtasks || [];
  const currentProject = projects.find(p => p.subtasks?.some(s => s.id === selectedSubtask?.id));
  const subtasks = currentProject?.subtasks || [];
  const currentSubtask = selectedSubtask ? subtasks.find(s => s.id === selectedSubtask.id) || selectedSubtask : null;
  const tasks = currentSubtask?.individualTasks || [];
  const staffMembers = currentSubtask?.members || [];

  const getTasksByStatus = (status: string) => tasks.filter(t => t.status === status);

  // Count pending tasks per staff
  const getPendingCount = (userId: string) => tasks.filter(t => t.assignedToId === userId && t.status === 'PENDING_APPROVAL').length;
  const getTaskCount = (userId: string) => tasks.filter(t => t.assignedToId === userId).length;

  // Staff avatar colors
  const avatarColors = ['#6366F1', '#10B981', '#EC4899', '#F59E0B', '#3B82F6', '#8B5CF6', '#EF4444', '#14B8A6'];
  const getAvatarColor = (idx: number) => avatarColors[idx % avatarColors.length];
  const getInitial = (name: string) => (name || '?').charAt(0).toUpperCase();

  /* ── loading / error ── */
  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', background: C.bg }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 40, height: 40, border: `3px solid ${C.border}`, borderTopColor: C.primary, borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ color: C.textMuted, fontSize: 14 }}>Đang tải dữ liệu...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    </div>
  );

  if (error) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', background: C.bg }}>
      <div style={{ textAlign: 'center', color: C.rose }}>
        <p style={{ fontSize: 16, fontWeight: 600 }}>{error}</p>
        <button onClick={fetchTree} style={{ marginTop: 12, padding: '8px 20px', background: C.primary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' }}>Thử lại</button>
      </div>
    </div>
  );

  /* ═══════════════════ RENDER ═══════════════════ */
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: C.bg, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', overflow: 'hidden' }}>

      {/* ── TOP HEADER ── */}
      <header style={{ background: C.primaryDark, color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 24px', flexShrink: 0, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ background: 'rgba(255,255,255,0.2)', padding: '8px 10px', borderRadius: 8 }}>
            <i className="fas fa-layer-group" />
          </div>
          <div>
            <h1 style={{ fontWeight: 700, fontSize: 17, lineHeight: 1.2, margin: 0 }}>Nhóm: {groupName}</h1>
            <p style={{ color: '#A5B4FC', fontSize: 12, margin: 0 }}>Tab: Tasks (Quản lý dự án)</p>
          </div>
        </div>
      </header>

      {/* ── MAIN SPLIT ── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ════════ SIDEBAR ════════ */}
        <aside style={{ width: 320, background: C.sidebar, borderRight: `1px solid ${C.sidebarBorder}`, display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
          {/* Sidebar Header */}
          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${C.borderLight}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F8FAFC' }}>
            <h2 style={{ fontWeight: 700, fontSize: 14, color: '#334155', margin: 0 }}>Dự án & Hạng mục</h2>
            {isOwner && (
              <button onClick={() => setShowCreateProject(true)} title="Tạo Dự án mới" style={{ color: C.primary, background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px 6px', borderRadius: 4, fontSize: 14 }}
                onMouseEnter={e => (e.currentTarget.style.background = C.primaryLight)} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                <i className="fas fa-plus" />
              </button>
            )}
          </div>

          {/* Project Tree */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {projects.map(project => {
              const isExpanded = expandedProjects[project.id] !== false;
              const projectSubtasks = project.subtasks || [];
              return (
                <div key={project.id} style={{ background: isExpanded ? '#F8FAFC' : C.bgCard, border: `1px solid ${C.sidebarBorder}`, borderRadius: 8, overflow: 'hidden' }}>
                  {/* Project Header */}
                  <div
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', cursor: 'pointer', transition: 'background 0.15s' }}
                    onClick={() => setExpandedProjects(prev => ({ ...prev, [project.id]: !prev[project.id] }))}
                    onMouseEnter={e => (e.currentTarget.style.background = '#F1F5F9')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
                      <i className={`fas fa-folder${isExpanded ? '-open' : ''}`} style={{ color: isExpanded ? '#F59E0B' : '#94A3B8', fontSize: 13 }} />
                      {project.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {isOwner && (
                        <button
                          onClick={e => { e.stopPropagation(); setSettingsOpen(settingsOpen === project.id ? '' : project.id); }}
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94A3B8', fontSize: 11, padding: '2px 4px', borderRadius: 4, position: 'relative' }}
                          onMouseEnter={e => (e.currentTarget.style.color = C.primary)} onMouseLeave={e => (e.currentTarget.style.color = '#94A3B8')}
                        >
                          <i className="fas fa-cog" />
                        </button>
                      )}
                      <i className={`fas fa-chevron-${isExpanded ? 'down' : 'right'}`} style={{ color: '#94A3B8', fontSize: 10 }} />
                    </div>
                  </div>

                  {/* Settings Dropdown */}
                  {settingsOpen === project.id && isOwner && (
                    <div style={{ position: 'relative' }}>
                      <div style={{ position: 'absolute', right: 8, top: 0, background: '#fff', border: `1px solid ${C.border}`, borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 20, minWidth: 180, padding: '4px 0' }}
                        onClick={e => e.stopPropagation()}>
                        <button onClick={() => { /* edit project */ setSettingsOpen(''); }} style={{ width: '100%', textAlign: 'left', padding: '8px 14px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 12, color: '#334155', display: 'flex', alignItems: 'center', gap: 8 }}
                          onMouseEnter={e => (e.currentTarget.style.background = '#F1F5F9')} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                          <i className="fas fa-edit" style={{ color: C.primary }} /> Sửa dự án
                        </button>
                        <button onClick={() => { if (confirm('Xoá dự án này?')) { /* delete project */ } setSettingsOpen(''); }} style={{ width: '100%', textAlign: 'left', padding: '8px 14px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 12, color: '#EF4444', display: 'flex', alignItems: 'center', gap: 8 }}
                          onMouseEnter={e => (e.currentTarget.style.background = '#FEF2F2')} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                          <i className="fas fa-trash" /> Xoá dự án
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Subtasks List */}
                  {isExpanded && (
                    <div style={{ padding: '0 8px 8px' }}>
                      {projectSubtasks.map(sub => {
                        const isActive = selectedSubtask?.id === sub.id;
                        const memberCount = sub.members?.length || 0;
                        return (
                          <button
                            key={sub.id}
                            onClick={() => { setSelectedSubtask(sub); setSelectedProjectId(project.id); }}
                            style={{
                              width: '100%', textAlign: 'left', padding: '8px 10px', marginBottom: 3, borderRadius: 4,
                              border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                              borderLeft: isActive ? `4px solid ${C.primary}` : '4px solid transparent',
                              background: isActive ? C.primaryLight : 'transparent',
                              color: isActive ? '#4338CA' : '#475569',
                              fontWeight: isActive ? 600 : 400, fontSize: 13, transition: 'all 0.15s',
                            }}
                            onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = '#F1F5F9'; }}
                            onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                          >
                            <span><i className="fas fa-tasks" style={{ marginRight: 8, color: isActive ? '#818CF8' : '#94A3B8', fontSize: 12 }} />{sub.title}</span>
                            <span style={{ fontSize: 11, background: isActive ? '#C7D2FE' : '#E2E8F0', padding: '1px 6px', borderRadius: 4, color: isActive ? '#4338CA' : '#64748B' }}>{memberCount} Staff</span>
                          </button>
                        );
                      })}
                      {isOwner && (
                        <button
                          onClick={() => { setCreateSubtaskForProject(project.id); setShowCreateSubtask(true); }}
                          style={{ width: '100%', marginTop: 6, fontSize: 12, color: C.primary, textAlign: 'center', padding: '6px 0', border: `1px dashed #C7D2FE`, borderRadius: 4, background: 'transparent', cursor: 'pointer' }}
                          onMouseEnter={e => (e.currentTarget.style.background = C.primaryLight)} onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                        >
                          <i className="fas fa-plus" style={{ marginRight: 4 }} /> Thêm Hạng mục
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {projects.length === 0 && (
              <div style={{ textAlign: 'center', padding: 30, color: C.textLight, fontSize: 13 }}>
                <i className="fas fa-folder-open" style={{ fontSize: 28, marginBottom: 10, display: 'block' }} />
                Chưa có dự án nào
              </div>
            )}
          </div>
        </aside>

        {/* ════════ MAIN AREA ════════ */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: '#F1F5F9', overflow: 'hidden' }}>

          {!selectedSubtask ? (
            /* ── Empty State ── */
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.textLight }}>
              <div style={{ textAlign: 'center' }}>
                <i className="fas fa-hand-pointer" style={{ fontSize: 40, marginBottom: 12, color: '#CBD5E1' }} />
                <p style={{ fontSize: 15, fontWeight: 600, color: '#64748B' }}>Chọn một hạng mục từ sidebar</p>
                <p style={{ fontSize: 13, color: '#94A3B8' }}>để xem và quản lý task cá nhân</p>
              </div>
            </div>
          ) : (
            <>
              {/* ── Context Header + Staff ── */}
              <div style={{ background: '#fff', borderBottom: `1px solid ${C.border}`, padding: '16px 24px', flexShrink: 0 }}>
                {/* Breadcrumb */}
                <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 4 }}>
                  {currentProject?.title} <i className="fas fa-chevron-right" style={{ margin: '0 6px', fontSize: 9 }} /> <span style={{ fontWeight: 600, color: '#334155' }}>{currentSubtask?.title}</span>
                </div>
                {/* Title row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <div>
                    <h2 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Quản lý Task Cá Nhân</h2>
                    <p style={{ fontSize: 13, color: C.textMuted, margin: '4px 0 0' }}>Chọn nhân sự thuộc hạng mục này để xem hoặc giao task.</p>
                  </div>
                  {isOwner && (
                    <button onClick={() => setShowAddStaff(true)} style={{ fontSize: 13, background: '#fff', border: `1px solid ${C.border}`, color: '#334155', padding: '6px 12px', borderRadius: 6, cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.08)', whiteSpace: 'nowrap' }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#F8FAFC')} onMouseLeave={e => (e.currentTarget.style.background = '#fff')}>
                      <i className="fas fa-user-plus" style={{ color: C.primary, marginRight: 6 }} /> Thêm Staff vào {currentSubtask?.title}
                    </button>
                  )}
                </div>

                {/* Staff Row */}
                <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
                  {staffMembers.map((m, idx) => {
                    const name = staffNames[m.userId] || m.userId.slice(0, 8);
                    const pending = getPendingCount(m.userId);
                    const taskCount = getTaskCount(m.userId);
                    const hasPending = pending > 0;
                    return (
                      <div key={m.userId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, cursor: 'pointer', position: 'relative', transition: 'all 0.15s',
                        background: hasPending ? C.primaryLight : '#fff',
                        border: hasPending ? `2px solid ${C.primary}` : `1px solid ${C.border}`,
                      }}
                        onMouseEnter={e => { if (!hasPending) e.currentTarget.style.borderColor = '#CBD5E1'; }}
                        onMouseLeave={e => { if (!hasPending) e.currentTarget.style.borderColor = C.border; }}
                      >
                        {/* Pending badge */}
                        {hasPending && (
                          <span style={{ position: 'absolute', top: -6, right: -6, background: '#7C3AED', color: '#fff', fontSize: 10, fontWeight: 700, minWidth: 18, height: 18, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px', boxShadow: '0 2px 4px rgba(124,58,237,0.3)' }}>
                          {pending}
                          </span>
                        )}
                        {/* Avatar */}
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: getAvatarColor(idx), color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, flexShrink: 0 }}>
                          {getInitial(name)}
                        </div>
                        <div>
                          <p style={{ fontSize: 13, fontWeight: hasPending ? 700 : 600, color: hasPending ? '#312E81' : '#334155', margin: 0, lineHeight: 1.2 }}>{name}</p>
                          <p style={{ fontSize: 11, color: hasPending ? '#6366F1' : C.textMuted, margin: 0 }}>{taskCount} Task{taskCount !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                    );
                  })}
                  {staffMembers.length === 0 && (
                    <p style={{ fontSize: 13, color: C.textLight, fontStyle: 'italic' }}>Chưa có staff nào trong hạng mục này</p>
                  )}
                </div>
              </div>

              {/* ── Kanban Board ── */}
              <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden', padding: 24, display: 'flex', gap: 24 }}>
                {STATUS_COLS.map(col => {
                  const colTasks = getTasksByStatus(col.key);
                  return (
                    <div
                      key={col.key}
                      style={{ width: 288, flexShrink: 0, display: 'flex', flexDirection: 'column', background: '#F1F5F9', borderRadius: 12, maxHeight: '100%' }}
                      onDragOver={e => e.preventDefault()}
                      onDrop={() => handleDrop(col.key)}
                    >
                      {/* Column Header */}
                      <div style={{ padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <h3 style={{ fontWeight: 700, color: col.color, fontSize: 13, margin: 0 }}>
                          {col.label} <span style={{ background: col.bgBadge, color: col.textBadge, padding: '2px 6px', borderRadius: 4, fontSize: 11, marginLeft: 4 }}>{colTasks.length}</span>
                        </h3>
                      </div>

                      {/* Add Task button (only in TODO column, only owner) */}
                      {col.key === 'TODO' && isOwner && (
                        <button onClick={() => setShowCreateTask(true)} style={{ margin: '0 8px 10px', background: '#fff', border: `1px dashed ${C.border}`, color: C.textMuted, padding: '8px 0', borderRadius: 6, cursor: 'pointer', fontSize: 13, fontWeight: 500, boxShadow: '0 1px 2px rgba(0,0,0,0.04)', transition: 'all 0.15s' }}
                          onMouseEnter={e => { e.currentTarget.style.color = C.primary; e.currentTarget.style.borderColor = '#C7D2FE'; }}
                          onMouseLeave={e => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = C.border; }}
                        >
                          <i className="fas fa-plus" style={{ marginRight: 6 }} /> Tạo Task riêng
                        </button>
                      )}

                      {/* Task Cards */}
                      <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px 16px', display: 'flex', flexDirection: 'column', gap: 10, minHeight: 200 }}>
                        {colTasks.length === 0 && (
                          <div style={{ border: `2px dashed ${C.border}`, borderRadius: 8, padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.textLight, fontSize: 13, flex: 1 }}>
                            {col.key === 'COMPLETED' ? 'Kéo task vào đây' : 'Chưa có task'}
                          </div>
                        )}
                        {colTasks.map(task => {
                          const canModify = isOwner || task.assignedToId === currentUserId;
                          const assigneeName = task.assignedToId ? (staffNames[task.assignedToId] || task.assignedToId.slice(0, 8)) : 'Chưa gán';
                          return (
                            <div
                              key={task.id}
                              draggable={canModify}
                              onDragStart={() => handleDragStart(task.id)}
                              style={{
                                background: col.key === 'PENDING_APPROVAL' ? '#FFFBEB' : '#fff',
                                padding: 12, borderRadius: 8,
                                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                                border: `1px solid ${col.key === 'PENDING_APPROVAL' ? '#FDE68A' : col.key === 'IN_PROGRESS' ? '#BFDBFE' : C.border}`,
                                borderLeft: col.key === 'IN_PROGRESS' ? `4px solid ${C.blue}` : col.key === 'COMPLETED' ? `4px solid ${C.emerald}` : undefined,
                                cursor: canModify ? 'grab' : 'default', position: 'relative', transition: 'border-color 0.15s',
                              }}
                              onMouseEnter={e => (e.currentTarget.style.borderColor = '#A5B4FC')}
                              onMouseLeave={e => (e.currentTarget.style.borderColor = col.key === 'PENDING_APPROVAL' ? '#FDE68A' : col.key === 'IN_PROGRESS' ? '#BFDBFE' : C.border)}
                            >
                              {/* Pending badge */}
                              {col.key === 'PENDING_APPROVAL' && (
                                <div style={{ position: 'absolute', top: -8, right: -8, background: '#F59E0B', color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 4, boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}>
                                  Chờ Owner Duyệt
                                </div>
                              )}

                              {/* Evidence Badge */}
                              <div style={{ marginBottom: 6, marginTop: col.key === 'PENDING_APPROVAL' ? 8 : 0 }}>
                                {task.evidenceUrl ? (
                                  <span style={{ fontSize: 11, fontWeight: 600, background: '#D1FAE5', color: '#047857', padding: '2px 8px', borderRadius: 4 }}>
                                    <i className="fas fa-check-circle" style={{ marginRight: 4 }} />Đã nộp Bằng chứng
                                  </span>
                                ) : task.evidenceRequired ? (
                                  <span style={{ fontSize: 11, fontWeight: 600, background: '#FEF2F2', color: '#DC2626', padding: '2px 8px', borderRadius: 4, border: '1px solid #FECACA' }}>
                                    Bắt buộc Bằng chứng
                                  </span>
                                ) : (
                                  <span style={{ fontSize: 11, fontWeight: 600, background: '#F1F5F9', color: '#64748B', padding: '2px 8px', borderRadius: 4 }}>
                                    Không yc Bằng chứng
                                  </span>
                                )}
                              </div>

                              {/* Title + Desc */}
                              <h4 style={{ fontSize: 13, fontWeight: 700, color: '#1E293B', margin: '0 0 4px', lineHeight: 1.3 }}>{task.title}</h4>
                              {task.description && <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 6px', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{task.description}</p>}

                              {/* Assignee */}
                              <p style={{ fontSize: 11, color: C.textLight, margin: '4px 0 0' }}>
                                <i className="fas fa-user" style={{ marginRight: 4 }} />{assigneeName}
                              </p>

                              {/* Evidence link */}
                              {task.evidenceUrl && (
                                <a href={task.evidenceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: '#3B82F6', textDecoration: 'none', display: 'block', marginTop: 4 }}
                                  onMouseEnter={e => (e.currentTarget.style.textDecoration = 'underline')} onMouseLeave={e => (e.currentTarget.style.textDecoration = 'none')}>
                                  <i className="fas fa-link" style={{ marginRight: 4 }} />Xem bằng chứng
                                </a>
                              )}

                              {/* Action Buttons */}
                              {canModify && (
                                <div style={{ marginTop: 10 }}>
                                  {col.key === 'TODO' && (
                                    <button onClick={() => handleStatusChange(task.id, 'IN_PROGRESS')} disabled={actionLoading === `status-${task.id}`}
                                      style={{ width: '100%', background: '#EFF6FF', color: '#2563EB', fontSize: 12, fontWeight: 700, padding: '6px 0', borderRadius: 4, border: '1px solid #BFDBFE', cursor: 'pointer' }}
                                      onMouseEnter={e => (e.currentTarget.style.background = '#DBEAFE')} onMouseLeave={e => (e.currentTarget.style.background = '#EFF6FF')}>
                                      {actionLoading === `status-${task.id}` ? '...' : '▶ Bắt đầu làm'}
                                    </button>
                                  )}
                                  {col.key === 'IN_PROGRESS' && (
                                    <button onClick={() => handleStatusChange(task.id, 'PENDING_APPROVAL')} disabled={actionLoading === `status-${task.id}`}
                                      style={{ width: '100%', background: '#EFF6FF', color: '#2563EB', fontSize: 12, fontWeight: 700, padding: '6px 0', borderRadius: 4, border: '1px solid #BFDBFE', cursor: 'pointer' }}
                                      onMouseEnter={e => (e.currentTarget.style.background = '#DBEAFE')} onMouseLeave={e => (e.currentTarget.style.background = '#EFF6FF')}>
                                      {actionLoading === `status-${task.id}` ? '...' : 'Nộp duyệt (Submit)'}
                                    </button>
                                  )}
                                  {col.key === 'PENDING_APPROVAL' && isOwner && (
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(245,158,11,0.2)' }}>
                                      <button onClick={() => handleApprove(task.id)} disabled={actionLoading === `approve-${task.id}`}
                                        style={{ background: '#10B981', color: '#fff', fontSize: 12, fontWeight: 700, padding: '6px 0', borderRadius: 4, border: 'none', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}
                                        onMouseEnter={e => (e.currentTarget.style.background = '#059669')} onMouseLeave={e => (e.currentTarget.style.background = '#10B981')}>
                                        {actionLoading === `approve-${task.id}` ? '...' : '✓ Duyệt'}
                                      </button>
                                      <button onClick={() => handleReject(task.id)} disabled={actionLoading === `reject-${task.id}`}
                                        style={{ background: '#FFF1F2', color: '#E11D48', fontSize: 12, fontWeight: 700, padding: '6px 0', borderRadius: 4, border: '1px solid #FECDD3', cursor: 'pointer' }}
                                        onMouseEnter={e => (e.currentTarget.style.background = '#FFE4E6')} onMouseLeave={e => (e.currentTarget.style.background = '#FFF1F2')}>
                                        {actionLoading === `reject-${task.id}` ? '...' : 'Từ chối'}
                                      </button>
                                    </div>
                                  )}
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
          )}
        </main>
      </div>

      {/* ═══════════ MODALS ═══════════ */}

      {/* Create Task Modal */}
      {showCreateTask && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={() => setShowCreateTask(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 440, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20, color: C.text }}>
              <i className="fas fa-plus-circle" style={{ color: C.primary, marginRight: 8 }} />Tạo Task mới
            </h3>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Tên task *</label>
              <input value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} placeholder="Ví dụ: Thiết kế Responsive..."
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)} onBlur={e => (e.currentTarget.style.borderColor = C.border)} autoFocus />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Mô tả</label>
              <textarea value={newTaskDesc} onChange={e => setNewTaskDesc(e.target.value)} placeholder="Mô tả task..." rows={3}
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', resize: 'vertical', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)} onBlur={e => (e.currentTarget.style.borderColor = C.border)} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, cursor: 'pointer', fontSize: 13, color: C.text }}>
              <input type="checkbox" checked={newTaskEvidence} onChange={e => setNewTaskEvidence(e.target.checked)} style={{ accentColor: C.primary, width: 16, height: 16 }} />
              Yêu cầu bằng chứng khi nộp
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCreateTask(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>Huỷ</button>
              <button onClick={handleCreateTask} disabled={!newTaskTitle.trim() || actionLoading === 'create-task'}
                style={{ padding: '10px 24px', background: !newTaskTitle.trim() ? '#E2E8F0' : `linear-gradient(135deg, ${C.primary}, ${C.primaryDark})`, color: !newTaskTitle.trim() ? '#94A3B8' : '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: newTaskTitle.trim() ? 'pointer' : 'not-allowed' }}>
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
              <i className="fas fa-tasks" style={{ color: C.primary, marginRight: 8 }} />Thêm Hạng mục
            </h3>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Tên hạng mục *</label>
              <input value={newSubtaskTitle} onChange={e => setNewSubtaskTitle(e.target.value)} placeholder="Ví dụ: Frontend, Backend..."
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)} onBlur={e => (e.currentTarget.style.borderColor = C.border)} autoFocus />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCreateSubtask(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>Huỷ</button>
              <button onClick={handleCreateSubtask} disabled={!newSubtaskTitle.trim() || actionLoading === 'create-subtask'}
                style={{ padding: '10px 24px', background: !newSubtaskTitle.trim() ? '#E2E8F0' : `linear-gradient(135deg, ${C.primary}, ${C.primaryDark})`, color: !newSubtaskTitle.trim() ? '#94A3B8' : '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: newSubtaskTitle.trim() ? 'pointer' : 'not-allowed' }}>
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
              <i className="fas fa-folder-plus" style={{ color: C.primary, marginRight: 8 }} />Tạo Dự án mới
            </h3>
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.textMuted, display: 'block', marginBottom: 6 }}>Tên dự án *</label>
              <input value={newProjectTitle} onChange={e => setNewProjectTitle(e.target.value)} placeholder="Ví dụ: Web Bán Hàng, Mobile App..."
                style={{ width: '100%', padding: '10px 14px', border: `1.5px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = C.primary)} onBlur={e => (e.currentTarget.style.borderColor = C.border)} autoFocus />
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCreateProject(false)} style={{ padding: '10px 20px', border: `1px solid ${C.border}`, borderRadius: 8, background: '#fff', color: C.textMuted, fontSize: 13, cursor: 'pointer' }}>Huỷ</button>
              <button onClick={handleCreateProject} disabled={!newProjectTitle.trim() || actionLoading === 'create-project'}
                style={{ padding: '10px 24px', background: !newProjectTitle.trim() ? '#E2E8F0' : `linear-gradient(135deg, ${C.primary}, ${C.primaryDark})`, color: !newProjectTitle.trim() ? '#94A3B8' : '#fff', border: 'none', borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: newProjectTitle.trim() ? 'pointer' : 'not-allowed' }}>
                {actionLoading === 'create-project' ? 'Đang tạo...' : 'Tạo Dự án'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddStaff && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={() => setShowAddStaff(false)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 400, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: C.text }}>
              <i className="fas fa-user-plus" style={{ color: C.primary, marginRight: 8 }} />Thêm Staff vào {currentSubtask?.title}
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

      {/* Click outside to close settings */}
      {settingsOpen && <div style={{ position: 'fixed', inset: 0, zIndex: 15 }} onClick={() => setSettingsOpen('')} />}
    </div>
  );
}