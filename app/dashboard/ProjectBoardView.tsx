'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

/* ═══════════ types ═══════════ */
interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  executionStatus: string;
  approvalStatus?: string;
  requiresEvidence?: boolean;
  evidenceUrl?: string;
  assignedTo?: string;
  parentTaskId?: string;
}

interface SubtaskNode {
  id: string;
  title: string;
  description?: string;
  subtasks?: SubtaskNode[];
  individualTasks?: IndividualTask[];
  members?: { userId: string }[];
}

interface GroupTask {
  id: string;
  title: string;
  description?: string;
  subtasks?: SubtaskNode[];
}

interface GroupMember {
  id: string;
  userId: string;
  username?: string | null;
  role: 'owner' | 'staff';
  joinedAt: string;
}

interface SearchUser {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  displayName: string;
}

interface UserInfo {
  id: string;
  username: string;
  displayName: string;
}

/* ═══════════ constants ═══════════ */
const STATUS_COLS = [
  { key: 'TODO', apiKey: 'todo', label: 'CẦN LÀM', color: '#64748B', bg: '#F1F5F9', bgBadge: '#E2E8F0', textBadge: '#64748B' },
  { key: 'IN_PROGRESS', apiKey: 'processing', label: 'ĐANG LÀM', color: '#3B82F6', bg: '#EFF6FF', bgBadge: '#DBEAFE', textBadge: '#3B82F6' },
  { key: 'PENDING_APPROVAL', apiKey: 'pending', label: 'CHỜ DUYỆT', color: '#F59E0B', bg: '#FFFBEB', bgBadge: '#FEF3C7', textBadge: '#D97706' },
  { key: 'COMPLETED', apiKey: 'done', label: 'HOÀN THÀNH', color: '#10B981', bg: '#F0FDF4', bgBadge: '#D1FAE5', textBadge: '#059669' },
];

function mapTaskToColumn(task: IndividualTask): string {
  const s = task.executionStatus?.toLowerCase();
  if (s === 'done') return 'COMPLETED';
  if (s === 'processing') {
    if (task.approvalStatus === 'pending') return 'PENDING_APPROVAL';
    return 'IN_PROGRESS';
  }
  return 'TODO';
}

function mapColumnToApi(colKey: string): { executionStatus: string; submit?: boolean } {
  switch (colKey) {
    case 'IN_PROGRESS': return { executionStatus: 'processing' };
    case 'PENDING_APPROVAL': return { executionStatus: 'processing', submit: true };
    case 'COMPLETED': return { executionStatus: 'done' };
    default: return { executionStatus: 'todo' };
  }
}

/* ═══════════ simple SVG icons ═══════════ */
function IconChevronRight({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>;
}
function IconChevronDown({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>;
}
function IconArrowLeft({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5m0 0l7-7m-7 7l7 7"/></svg>;
}
function IconPlus({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14m-7-7h14"/></svg>;
}
function IconUsers({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
}
function IconUserPlus({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>;
}
function IconX({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>;
}
function IconSearch({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>;
}
function IconSettings({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>;
}
function IconLoader({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>;
}
function IconImage({ size = 14 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>;
}
function IconFolder({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>;
}

/* ═══════════ Avatar helper ═══════════ */
function Avatar({ name, size = 32, onClick, selected }: { name: string; size?: number; onClick?: () => void; selected?: boolean }) {
  const initials = name ? name.slice(0, 2).toUpperCase() : '??';
  const colors = ['#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#EF4444', '#14B8A6'];
  const colorIndex = name ? name.charCodeAt(0) % colors.length : 0;
  return (
    <div
      onClick={onClick}
      title={name}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: colors[colorIndex],
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: size * 0.38,
        fontWeight: 600,
        cursor: onClick ? 'pointer' : 'default',
        border: selected ? '3px solid #4F46E5' : '2px solid #fff',
        boxShadow: selected ? '0 0 0 2px #6366F1' : '0 1px 2px rgba(0,0,0,0.1)',
        transition: 'all 0.15s',
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
}

/* ═══════════ Main Component ═══════════ */
export default function ProjectBoardView({
  groupId, groupName, isOwner, currentUserId,
}: {
  groupId: string;
  groupName: string;
  isOwner: boolean;
  currentUserId: string;
}) {
  const router = useRouter();

  /* ── state ── */
  const [allGroupTasks, setAllGroupTasks] = useState<GroupTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Sidebar state
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [selectedHangMuc, setSelectedHangMuc] = useState<SubtaskNode | null>(null);
  const [selectedDuAn, setSelectedDuAn] = useState<SubtaskNode | null>(null);

  // Staff filter
  const [filterStaffId, setFilterStaffId] = useState<string | null>(null);

  // Group members
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [userMap, setUserMap] = useState<Record<string, UserInfo>>({});

  // Modals
  const [showAddGroupMember, setShowAddGroupMember] = useState(false);
  const [showAddProjectMember, setShowAddProjectMember] = useState(false);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showProjectSettings, setShowProjectSettings] = useState(false);

  // Search users
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);

  // Create task form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');

  // Drag state (HTML5 drag & drop)
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  /* ── helpers ── */
  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  /* ── fetch ALL group tasks and their trees ── */
  const fetchTree = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      // Get ALL group tasks for this group
      const tasksRes = await fetch(`/api/tasks/groups?groupId=${groupId}`);
      if (!tasksRes.ok) throw new Error('Không thể tải dữ liệu');
      const tasksData = await tasksRes.json();
      const groupTasks: GroupTask[] = tasksData.data || tasksData || [];

      if (groupTasks.length === 0) {
        setAllGroupTasks([]);
        setLoading(false);
        return;
      }

      // Fetch tree for EACH group task in parallel
      const treePromises = groupTasks.map(async (gt) => {
        try {
          const treeRes = await fetch(`/api/tasks/hierarchy/group-tasks/${gt.id}/tree`);
          if (treeRes.ok) {
            return await treeRes.json() as GroupTask;
          }
          return { id: gt.id, title: gt.title, description: gt.description, subtasks: [] } as GroupTask;
        } catch {
          return { id: gt.id, title: gt.title, description: gt.description, subtasks: [] } as GroupTask;
        }
      });

      const allTrees = await Promise.all(treePromises);
      setAllGroupTasks(allTrees);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi tải dữ liệu';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  /* ── fetch members ── */
  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`);
      if (res.ok) {
        const members = await res.json();
        setGroupMembers(members);

        // Fetch user info for all member IDs
        const userIds = members.map((m: GroupMember) => m.userId);
        if (userIds.length > 0) {
          try {
            const usersRes = await fetch('/api/users/by-ids', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ids: userIds }),
            });
            if (usersRes.ok) {
              const usersData = await usersRes.json();
              setUserMap(prev => ({ ...prev, ...usersData }));
            }
          } catch { /* ignore */ }
        }
      }
    } catch { /* ignore */ }
  }, [groupId]);

  useEffect(() => {
    fetchTree();
    fetchMembers();
  }, [fetchTree, fetchMembers]);

  /* ── collect ALL Dự án (level 1 subtasks) from all group tasks ── */
  const allDuAnList: SubtaskNode[] = allGroupTasks.flatMap(gt => gt.subtasks || []);

  /* ── auto-select first Hạng mục ── */
  useEffect(() => {
    if (allDuAnList.length === 0 || selectedHangMuc) return;
    const firstDuAn = allDuAnList[0];
    if (firstDuAn) {
      setExpandedProjects(prev => ({ ...prev, [firstDuAn.id]: true }));
      setSelectedDuAn(firstDuAn);
      const firstHm = (firstDuAn.subtasks || [])[0];
      if (firstHm) {
        setSelectedHangMuc(firstHm);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allGroupTasks]);

  /* ── search users ── */
  const searchUsersApi = useCallback(async (q: string) => {
    if (!q || q.length < 1) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`);
      if (res.ok) setSearchResults(await res.json());
    } catch { /* ignore */ }
    setSearching(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchUsersApi(searchQuery), 300);
    return () => clearTimeout(t);
  }, [searchQuery, searchUsersApi]);

  /* ── get tasks for selected Hạng mục ── */
  const getTasksForHangMuc = useCallback((): IndividualTask[] => {
    if (!selectedHangMuc) return [];
    const tasks = selectedHangMuc.individualTasks || [];
    if (filterStaffId) {
      return tasks.filter(t => t.assignedTo === filterStaffId);
    }
    return tasks;
  }, [selectedHangMuc, filterStaffId]);

  /* ── get staff for current Dự án (collect from members + tasks) ── */
  const getProjectStaff = useCallback((): string[] => {
    if (!selectedDuAn) return [];
    const memberSet = new Set<string>();
    // Collect members from the Dự án and all its Hạng mục
    (selectedDuAn.members || []).forEach(m => memberSet.add(m.userId));
    (selectedDuAn.subtasks || []).forEach(hm => {
      (hm.members || []).forEach(m => memberSet.add(m.userId));
      (hm.individualTasks || []).forEach(t => {
        if (t.assignedTo) memberSet.add(t.assignedTo);
      });
    });
    return Array.from(memberSet);
  }, [selectedDuAn]);

  /* ── get display name ── */
  const getDisplayName = useCallback((userId: string): string => {
    const user = userMap[userId];
    if (user) return user.displayName || user.username;
    const member = groupMembers.find(m => m.userId === userId);
    if (member?.username) return member.username;
    return userId.slice(0, 8);
  }, [userMap, groupMembers]);

  /* ── add member to group ── */
  const handleAddGroupMember = async (user: SearchUser) => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, username: user.username }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Không thể thêm thành viên');
      }
      showToast(`Đã thêm ${user.displayName || user.username} vào nhóm`);
      setShowAddGroupMember(false);
      setSearchQuery('');
      setSearchResults([]);
      fetchMembers();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi';
      showToast(message, 'error');
    }
  };

  /* ── add member to project (subtask) ── */
  const handleAddProjectMember = async (user: SearchUser) => {
    // Validate: must be a group member first
    const isGroupMember = groupMembers.some(m => m.userId === user.id);
    if (!isGroupMember) {
      showToast('Người này chưa là thành viên nhóm. Hãy thêm vào nhóm trước!', 'error');
      return;
    }
    if (!selectedDuAn) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${selectedDuAn.id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Không thể thêm thành viên vào dự án');
      }
      showToast(`Đã thêm ${user.displayName || user.username} vào dự án`);
      setShowAddProjectMember(false);
      setSearchQuery('');
      setSearchResults([]);
      fetchTree();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi';
      showToast(message, 'error');
    }
  };

  /* ── create individual task ── */
  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !selectedHangMuc) return;
    try {
      const res = await fetch('/api/tasks/hierarchy/individual-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtaskId: selectedHangMuc.id,
          title: newTaskTitle.trim(),
          description: newTaskDesc.trim() || undefined,
          assignedTo: newTaskAssignee || currentUserId,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Không thể tạo công việc');
      }
      showToast('Đã tạo công việc mới');
      setShowCreateTask(false);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskAssignee('');
      fetchTree();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi';
      showToast(message, 'error');
    }
  };

  /* ── drag & drop handlers ── */
  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDragTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e: React.DragEvent, targetCol: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || dragTaskId;
    if (!taskId) return;
    setDragTaskId(null);

    const tasks = getTasksForHangMuc();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const currentCol = mapTaskToColumn(task);
    if (currentCol === targetCol) return;

    const apiData = mapColumnToApi(targetCol);
    try {
      if (apiData.submit) {
        // Submit for approval
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/submit`, { method: 'POST' });
      } else if (targetCol === 'COMPLETED') {
        // Approve
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, { method: 'POST' });
      } else {
        // Update status
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: apiData.executionStatus }),
        });
      }
      showToast('Đã cập nhật trạng thái');
      fetchTree();
    } catch {
      showToast('Lỗi cập nhật trạng thái', 'error');
    }
  };

  /* ══════════════════════════════════ RENDER ══════════════════════════════════ */

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC' }}>
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
        <div style={{ textAlign: 'center' }}>
          <IconLoader size={40} />
          <p style={{ color: '#64748B', marginTop: 12 }}>Đang tải dự án...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F8FAFC' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#EF4444', fontSize: 18, marginBottom: 12 }}>{error}</p>
          <button onClick={fetchTree} style={{ background: '#6366F1', color: '#fff', padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer' }}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const tasks = getTasksForHangMuc();
  const projectStaff = getProjectStaff();

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC' }}>
      {/* ── GLOBAL STYLES ── */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>

      {/* ── HEADER ── */}
      <div style={{
        background: '#fff', borderBottom: '1px solid #E2E8F0', padding: '12px 24px',
        display: 'flex', alignItems: 'center', gap: 16,
      }}>
        <button
          onClick={() => router.push('/dashboard')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <IconArrowLeft size={20} />
          <span>Quay lại</span>
        </button>
        <div style={{ width: 1, height: 24, background: '#E2E8F0' }} />
        <h1 style={{ fontSize: 18, fontWeight: 700, color: '#1E293B', margin: 0 }}>{groupName}</h1>
        <div style={{ flex: 1 }} />

        {/* Members info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748B', fontSize: 13 }}>
          <IconUsers size={16} />
          <span>{groupMembers.length} thành viên</span>
        </div>

        {isOwner && (
          <button
            onClick={() => { setShowAddGroupMember(true); setSearchQuery(''); setSearchResults([]); }}
            style={{
              background: '#6366F1', color: '#fff', border: 'none', borderRadius: 8,
              padding: '8px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 13, fontWeight: 500,
            }}
          >
            <IconUserPlus size={16} />
            Thêm thành viên nhóm
          </button>
        )}
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ═══════════ SIDEBAR ═══════════ */}
        <div style={{
          width: 280, background: '#fff', borderRight: '1px solid #E2E8F0',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid #F1F5F9' }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Dự án
            </div>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
            {allDuAnList.length === 0 && (
              <div style={{ padding: '24px 16px', textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
                Chưa có dự án nào
              </div>
            )}
            {allDuAnList.map(duAn => {
              const isExpanded = expandedProjects[duAn.id] || false;
              const hangMucs = duAn.subtasks || [];
              return (
                <div key={duAn.id}>
                  {/* Dự án row */}
                  <div
                    onClick={() => {
                      setExpandedProjects(prev => ({ ...prev, [duAn.id]: !prev[duAn.id] }));
                      setSelectedDuAn(duAn);
                    }}
                    style={{
                      padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8,
                      cursor: 'pointer', transition: 'background 0.1s',
                      background: selectedDuAn?.id === duAn.id ? '#EEF2FF' : 'transparent',
                    }}
                    onMouseEnter={e => { if (selectedDuAn?.id !== duAn.id) e.currentTarget.style.background = '#F8FAFC'; }}
                    onMouseLeave={e => { if (selectedDuAn?.id !== duAn.id) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span style={{ color: '#94A3B8', flexShrink: 0 }}>
                      {isExpanded ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
                    </span>
                    <span style={{ color: '#6366F1', flexShrink: 0 }}><IconFolder size={16} /></span>
                    <span style={{
                      fontSize: 14, fontWeight: selectedDuAn?.id === duAn.id ? 600 : 400,
                      color: '#1E293B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      flex: 1,
                    }}>
                      {duAn.title}
                    </span>
                    {hangMucs.length > 0 && (
                      <span style={{ fontSize: 11, color: '#94A3B8', background: '#F1F5F9', padding: '1px 6px', borderRadius: 10, flexShrink: 0 }}>
                        {hangMucs.length}
                      </span>
                    )}
                  </div>
                  {/* Hạng mục children — NO "Thêm Hạng mục" button */}
                  {isExpanded && hangMucs.map(hm => (
                    <div
                      key={hm.id}
                      onClick={() => {
                        setSelectedHangMuc(hm);
                        setSelectedDuAn(duAn);
                        setFilterStaffId(null);
                      }}
                      style={{
                        padding: '8px 16px 8px 44px', display: 'flex', alignItems: 'center', gap: 8,
                        cursor: 'pointer', transition: 'background 0.1s',
                        background: selectedHangMuc?.id === hm.id ? '#EEF2FF' : 'transparent',
                        borderLeft: selectedHangMuc?.id === hm.id ? '3px solid #6366F1' : '3px solid transparent',
                      }}
                      onMouseEnter={e => { if (selectedHangMuc?.id !== hm.id) e.currentTarget.style.background = '#F8FAFC'; }}
                      onMouseLeave={e => { if (selectedHangMuc?.id !== hm.id) e.currentTarget.style.background = 'transparent'; }}
                    >
                      <span style={{ fontSize: 13, color: selectedHangMuc?.id === hm.id ? '#4F46E5' : '#475569', fontWeight: selectedHangMuc?.id === hm.id ? 600 : 400, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {hm.title}
                      </span>
                      {(hm.individualTasks || []).length > 0 && (
                        <span style={{ fontSize: 11, color: '#94A3B8', flexShrink: 0 }}>
                          {(hm.individualTasks || []).length}
                        </span>
                      )}
                    </div>
                  ))}
                  {isExpanded && hangMucs.length === 0 && (
                    <div style={{ padding: '8px 16px 8px 44px', fontSize: 12, color: '#CBD5E1', fontStyle: 'italic' }}>
                      Chưa có hạng mục
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ═══════════ MAIN AREA ═══════════ */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {!selectedHangMuc ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center', color: '#94A3B8' }}>
                <IconFolder size={48} />
                <p style={{ marginTop: 12, fontSize: 15 }}>Chọn một hạng mục để xem công việc</p>
              </div>
            </div>
          ) : (
            <>
              {/* ── Staff filter bar ── */}
              <div style={{
                padding: '12px 24px', background: '#fff', borderBottom: '1px solid #E2E8F0',
                display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: '#1E293B' }}>
                    {selectedHangMuc.title}
                  </span>
                  <span style={{ fontSize: 12, color: '#94A3B8' }}>
                    ({tasks.length} công việc)
                  </span>
                </div>
                <div style={{ width: 1, height: 24, background: '#E2E8F0' }} />

                {/* Staff avatars for filtering */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {/* "All" button */}
                  <div
                    onClick={() => setFilterStaffId(null)}
                    style={{
                      padding: '4px 12px', borderRadius: 16, fontSize: 12, fontWeight: 500,
                      cursor: 'pointer', transition: 'all 0.15s',
                      background: !filterStaffId ? '#6366F1' : '#F1F5F9',
                      color: !filterStaffId ? '#fff' : '#64748B',
                    }}
                  >
                    Tất cả
                  </div>
                  {projectStaff.map(uid => (
                    <Avatar
                      key={uid}
                      name={getDisplayName(uid)}
                      size={32}
                      selected={filterStaffId === uid}
                      onClick={() => setFilterStaffId(prev => prev === uid ? null : uid)}
                    />
                  ))}
                </div>

                <div style={{ flex: 1 }} />

                {/* Project settings ("..." button) — add staff to project */}
                {isOwner && selectedDuAn && (
                  <div style={{ position: 'relative' }}>
                    <button
                      onClick={() => setShowProjectSettings(!showProjectSettings)}
                      style={{
                        background: '#F1F5F9', border: 'none', borderRadius: 8, padding: '6px 10px',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#64748B',
                      }}
                    >
                      <IconSettings size={18} />
                    </button>
                    {showProjectSettings && (
                      <div style={{
                        position: 'absolute', right: 0, top: '100%', marginTop: 4,
                        background: '#fff', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        border: '1px solid #E2E8F0', zIndex: 50, minWidth: 200, padding: 4,
                      }}>
                        <button
                          onClick={() => {
                            setShowProjectSettings(false);
                            setShowAddProjectMember(true);
                            setSearchQuery('');
                            setSearchResults([]);
                          }}
                          style={{
                            width: '100%', padding: '8px 12px', background: 'none', border: 'none',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                            borderRadius: 6, fontSize: 13, color: '#1E293B', textAlign: 'left',
                          }}
                          onMouseEnter={e => e.currentTarget.style.background = '#F8FAFC'}
                          onMouseLeave={e => e.currentTarget.style.background = 'none'}
                        >
                          <IconUserPlus size={15} />
                          Thêm nhân viên vào dự án
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Add task button */}
                {isOwner && (
                  <button
                    onClick={() => setShowCreateTask(true)}
                    style={{
                      background: '#6366F1', color: '#fff', border: 'none', borderRadius: 8,
                      padding: '8px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                      fontSize: 13, fontWeight: 500,
                    }}
                  >
                    <IconPlus size={14} />
                    Thêm công việc
                  </button>
                )}
              </div>

              {/* ── Kanban Board ── */}
              <div style={{
                flex: 1, display: 'flex', gap: 16, padding: '16px 24px',
                overflowX: 'auto', overflowY: 'hidden',
              }}>
                {STATUS_COLS.map(col => {
                  const colTasks = tasks.filter(t => mapTaskToColumn(t) === col.key);
                  return (
                    <div
                      key={col.key}
                      onDragOver={handleDragOver}
                      onDrop={e => handleDrop(e, col.key)}
                      style={{
                        flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column',
                        background: col.bg, borderRadius: 12, overflow: 'hidden',
                      }}
                    >
                      {/* Column header */}
                      <div style={{
                        padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8,
                        borderBottom: `2px solid ${col.color}20`,
                      }}>
                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.color }} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: col.color, letterSpacing: '0.03em' }}>
                          {col.label}
                        </span>
                        <span style={{
                          background: col.bgBadge, color: col.textBadge,
                          fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 10, marginLeft: 'auto',
                        }}>
                          {colTasks.length}
                        </span>
                      </div>

                      {/* Task cards */}
                      <div style={{ flex: 1, padding: 8, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {colTasks.map(task => (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={e => handleDragStart(e, task.id)}
                            onDragEnd={() => setDragTaskId(null)}
                            style={{
                              background: '#fff', borderRadius: 10, padding: '12px 14px',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.08)', cursor: 'grab',
                              border: dragTaskId === task.id ? '2px solid #6366F1' : '1px solid #E2E8F0',
                              opacity: dragTaskId === task.id ? 0.5 : 1,
                              transition: 'all 0.15s',
                            }}
                          >
                            <div style={{ fontSize: 14, fontWeight: 500, color: '#1E293B', marginBottom: 4 }}>
                              {task.title}
                            </div>
                            {task.description && (
                              <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 8, lineHeight: 1.4 }}>
                                {task.description.length > 80 ? task.description.slice(0, 80) + '...' : task.description}
                              </div>
                            )}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'space-between' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                {task.requiresEvidence && (
                                  <span style={{
                                    display: 'flex', alignItems: 'center', gap: 3,
                                    fontSize: 11, color: task.evidenceUrl ? '#10B981' : '#F59E0B',
                                  }}>
                                    <IconImage size={12} />
                                    {task.evidenceUrl ? 'Đã nộp' : 'Cần MC'}
                                  </span>
                                )}
                              </div>
                              {task.assignedTo && (
                                <Avatar name={getDisplayName(task.assignedTo)} size={24} />
                              )}
                            </div>
                          </div>
                        ))}
                        {colTasks.length === 0 && (
                          <div style={{
                            padding: '24px 16px', textAlign: 'center', color: '#CBD5E1',
                            fontSize: 12, border: '2px dashed #E2E8F0', borderRadius: 8,
                          }}>
                            Kéo thả công việc vào đây
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ═══════════ MODALS ═══════════ */}

      {/* Add Group Member Modal */}
      {showAddGroupMember && (
        <ModalOverlay onClose={() => setShowAddGroupMember(false)}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#1E293B' }}>
            <IconUsers size={18} /> Thêm thành viên vào nhóm
          </h3>
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <IconSearch size={16} />
            <input
              type="text"
              placeholder="Tìm kiếm theo tên, email..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px 10px 36px', borderRadius: 8,
                border: '1px solid #E2E8F0', fontSize: 14, outline: 'none', boxSizing: 'border-box',
              }}
              autoFocus
            />
          </div>
          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {searching && <p style={{ color: '#94A3B8', fontSize: 13, padding: 8 }}>Đang tìm...</p>}
            {searchResults.map(user => {
              const alreadyMember = groupMembers.some(m => m.userId === user.id);
              return (
                <div key={user.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                  borderRadius: 8, cursor: alreadyMember ? 'default' : 'pointer',
                  opacity: alreadyMember ? 0.5 : 1,
                }}
                  onClick={() => !alreadyMember && handleAddGroupMember(user)}
                  onMouseEnter={e => { if (!alreadyMember) e.currentTarget.style.background = '#F8FAFC'; }}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <Avatar name={user.displayName || user.username} size={32} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 500, color: '#1E293B' }}>{user.displayName || user.username}</div>
                    <div style={{ fontSize: 12, color: '#94A3B8' }}>{user.email}</div>
                  </div>
                  {alreadyMember && <span style={{ marginLeft: 'auto', fontSize: 11, color: '#10B981' }}>Đã là thành viên</span>}
                </div>
              );
            })}
            {!searching && searchQuery && searchResults.length === 0 && (
              <p style={{ color: '#94A3B8', fontSize: 13, padding: 8 }}>Không tìm thấy</p>
            )}
          </div>
        </ModalOverlay>
      )}

      {/* Add Project Member Modal */}
      {showAddProjectMember && selectedDuAn && (
        <ModalOverlay onClose={() => setShowAddProjectMember(false)}>
          <h3 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600, color: '#1E293B' }}>
            Thêm nhân viên vào dự án
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748B' }}>
            Dự án: <strong>{selectedDuAn.title}</strong>
          </p>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#F59E0B', background: '#FEF3C7', padding: '6px 10px', borderRadius: 6 }}>
            ⚠ Chỉ có thể thêm người đã là thành viên nhóm
          </p>
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <input
              type="text"
              placeholder="Tìm kiếm thành viên..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', borderRadius: 8,
                border: '1px solid #E2E8F0', fontSize: 14, outline: 'none', boxSizing: 'border-box',
              }}
              autoFocus
            />
          </div>
          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {searching && <p style={{ color: '#94A3B8', fontSize: 13, padding: 8 }}>Đang tìm...</p>}
            {searchResults.map(user => {
              const isGroupMember = groupMembers.some(m => m.userId === user.id);
              const alreadyInProject = projectStaff.includes(user.id);
              return (
                <div key={user.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                  borderRadius: 8, cursor: (!isGroupMember || alreadyInProject) ? 'default' : 'pointer',
                  opacity: (!isGroupMember || alreadyInProject) ? 0.5 : 1,
                }}
                  onClick={() => isGroupMember && !alreadyInProject && handleAddProjectMember(user)}
                  onMouseEnter={e => { if (isGroupMember && !alreadyInProject) e.currentTarget.style.background = '#F8FAFC'; }}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                >
                  <Avatar name={user.displayName || user.username} size={32} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 500, color: '#1E293B' }}>{user.displayName || user.username}</div>
                    <div style={{ fontSize: 12, color: '#94A3B8' }}>{user.email}</div>
                  </div>
                  <span style={{ marginLeft: 'auto', fontSize: 11 }}>
                    {alreadyInProject ? <span style={{ color: '#10B981' }}>Đã trong dự án</span> :
                     !isGroupMember ? <span style={{ color: '#EF4444' }}>Chưa trong nhóm</span> : null}
                  </span>
                </div>
              );
            })}
          </div>
        </ModalOverlay>
      )}

      {/* Create Task Modal */}
      {showCreateTask && selectedHangMuc && (
        <ModalOverlay onClose={() => setShowCreateTask(false)}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#1E293B' }}>
            Tạo công việc mới
          </h3>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>Tiêu đề *</label>
            <input
              type="text"
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              placeholder="Nhập tiêu đề..."
              style={{
                width: '100%', padding: '10px 12px', borderRadius: 8,
                border: '1px solid #E2E8F0', fontSize: 14, outline: 'none', boxSizing: 'border-box',
              }}
              autoFocus
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>Mô tả</label>
            <textarea
              value={newTaskDesc}
              onChange={e => setNewTaskDesc(e.target.value)}
              placeholder="Nhập mô tả..."
              rows={3}
              style={{
                width: '100%', padding: '10px 12px', borderRadius: 8,
                border: '1px solid #E2E8F0', fontSize: 14, outline: 'none', resize: 'vertical', boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: '#475569', display: 'block', marginBottom: 4 }}>Giao cho</label>
            <select
              value={newTaskAssignee}
              onChange={e => setNewTaskAssignee(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', borderRadius: 8,
                border: '1px solid #E2E8F0', fontSize: 14, outline: 'none', boxSizing: 'border-box',
              }}
            >
              <option value="">Chọn nhân viên...</option>
              {groupMembers.map(m => (
                <option key={m.userId} value={m.userId}>
                  {getDisplayName(m.userId)}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button
              onClick={() => setShowCreateTask(false)}
              style={{
                padding: '8px 20px', borderRadius: 8, border: '1px solid #E2E8F0',
                background: '#fff', color: '#64748B', fontSize: 14, cursor: 'pointer',
              }}
            >
              Hủy
            </button>
            <button
              onClick={handleCreateTask}
              disabled={!newTaskTitle.trim()}
              style={{
                padding: '8px 20px', borderRadius: 8, border: 'none',
                background: newTaskTitle.trim() ? '#6366F1' : '#CBD5E1', color: '#fff',
                fontSize: 14, cursor: newTaskTitle.trim() ? 'pointer' : 'default',
              }}
            >
              Tạo
            </button>
          </div>
        </ModalOverlay>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 100,
          background: toast.type === 'error' ? '#FEF2F2' : '#F0FDF4',
          color: toast.type === 'error' ? '#DC2626' : '#16A34A',
          border: `1px solid ${toast.type === 'error' ? '#FECACA' : '#BBF7D0'}`,
          padding: '12px 20px', borderRadius: 10, fontSize: 14, fontWeight: 500,
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)', animation: 'slideUp 0.3s ease',
        }}>
          {toast.msg}
        </div>
      )}

      <style>{`@keyframes slideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}

/* ═══════════ Modal Overlay helper ═══════════ */
function ModalOverlay({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 12, padding: 24,
          width: 440, maxWidth: '90vw', maxHeight: '80vh', overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}>
            <IconX size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}