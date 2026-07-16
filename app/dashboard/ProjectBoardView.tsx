'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

/* ═══════════ Types ═══════════ */
interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  assignedTo?: string;
  executionStatus: 'todo' | 'processing' | 'done';
  approvalStatus: 'pending' | 'approved' | 'rejected' | null;
  requiresEvidence: boolean;
  evidenceUrl?: string;
  feedback?: string;
  createdAt: string;
}

interface Proposal {
  id: string;
  groupId: string;
  proposedBy: string;
  title: string;
  description?: string;
  proposalType: 'subtask' | 'individual';
  parentTaskId?: string;
  status: 'pending' | 'approved' | 'rejected';
  feedback?: string;
  createdAt: string;
}

interface SubtaskNode {
  id: string;
  title: string;
  description?: string;
  individualTasks?: IndividualTask[];
  members?: { userId: string }[];
  executionStatus?: string;
}

interface GroupTask {
  id: string;
  title: string;
  description?: string;
  subtasks?: SubtaskNode[];
  members?: { userId: string }[];
}

interface GroupMember {
  userId: string;
  username: string;
  role: string;
}

interface UserInfo {
  id: string;
  username: string;
  displayName?: string;
}

interface SearchUser {
  id: string;
  username: string;
  displayName?: string;
}

/* ═══════════ Helpers ═══════════ */
function mapTaskToColumn(task: IndividualTask): string {
  if (task.approvalStatus === 'approved') return 'COMPLETED';
  if (task.approvalStatus === 'pending') return 'PENDING_APPROVAL';
  if (task.executionStatus === 'processing') return 'IN_PROGRESS';
  return 'TODO';
}

function mapColumnToApi(col: string): { executionStatus?: string; submit?: boolean } {
  if (col === 'TODO') return { executionStatus: 'todo' };
  if (col === 'IN_PROGRESS') return { executionStatus: 'processing' };
  if (col === 'PENDING_APPROVAL') return { submit: true };
  if (col === 'COMPLETED') return {};
  return {};
}

/* ═══════════ Inline SVG Icons ═══════════ */
function IconChevronDown({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>;
}
function IconChevronRight({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>;
}
function IconArrowLeft({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>;
}
function IconPlus({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>;
}
function IconUsers({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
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
function IconEdit({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
}
function IconTrash({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>;
}
function IconUpload({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>;
}
function IconThumbsDown({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/></svg>;
}
function IconCheck({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>;
}
function IconLightbulb({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>;
}
function IconInbox({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>;
}
function IconLink({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>;
}
function IconCopy({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>;
}
function IconMoreVertical({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>;
}
function IconArrowRight({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>;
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

  // Sidebar state: Dự án = Group Tasks, Hạng mục = Subtasks
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});
  const [selectedDuAn, setSelectedDuAn] = useState<GroupTask | null>(null);
  const [selectedHangMuc, setSelectedHangMuc] = useState<SubtaskNode | null>(null);

  // Staff filter
  const [filterStaffId, setFilterStaffId] = useState<string | null>(null);

  // Group members
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [userMap, setUserMap] = useState<Record<string, UserInfo>>({});

  // Modals
  const [showAddGroupMember, setShowAddGroupMember] = useState(false);
  const [showAddProjectMember, setShowAddProjectMember] = useState(false);
  const [showCreateDuAn, setShowCreateDuAn] = useState(false);
  const [showCreateHangMuc, setShowCreateHangMuc] = useState(false);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showProjectSettings, setShowProjectSettings] = useState(false);

  // Search users
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);

  // Create Dự án form
  const [newDuAnTitle, setNewDuAnTitle] = useState('');
  const [newDuAnDesc, setNewDuAnDesc] = useState('');

  // Create Hạng mục form
  const [newHangMucTitle, setNewHangMucTitle] = useState('');
  const [newHangMucDesc, setNewHangMucDesc] = useState('');

  // Create task form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskRequiresEvidence, setNewTaskRequiresEvidence] = useState(false);

  // Drag state
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Proposals
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [showProposalModal, setShowProposalModal] = useState(false);
  const [showProposalQueue, setShowProposalQueue] = useState(false);
  const [newProposalTitle, setNewProposalTitle] = useState('');
  const [newProposalDesc, setNewProposalDesc] = useState('');
  const [newProposalType, setNewProposalType] = useState<'subtask' | 'individual'>('individual');

  // Reject with feedback
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectTaskId, setRejectTaskId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState('');

  // Evidence upload
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [evidenceTaskId, setEvidenceTaskId] = useState<string | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Status change menu
  const [openStatusMenu, setOpenStatusMenu] = useState<string | null>(null);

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
          return { ...gt, subtasks: [] } as GroupTask;
        } catch {
          return { ...gt, subtasks: [] } as GroupTask;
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

  /* ── auto-select first Hạng mục ── */
  useEffect(() => {
    if (allGroupTasks.length === 0 || selectedHangMuc) return;
    const firstDuAn = allGroupTasks[0];
    if (firstDuAn && firstDuAn.subtasks && firstDuAn.subtasks.length > 0) {
      const firstHangMuc = firstDuAn.subtasks[0];
      if (firstHangMuc) {
        setExpandedProjects({ [firstDuAn.id]: true });
        setSelectedDuAn(firstDuAn);
        setSelectedHangMuc(firstHangMuc);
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

  /* ── get staff for current Hạng mục ── */
  const getHangMucStaff = useCallback((): string[] => {
    if (!selectedHangMuc) return [];
    const memberSet = new Set<string>();
    // Collect assigned staff from all tasks in this Hạng mục
    (selectedHangMuc.individualTasks || []).forEach(t => {
      if (t.assignedTo) memberSet.add(t.assignedTo);
    });
    return Array.from(memberSet);
  }, [selectedHangMuc]);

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

  /* ── add member to Dự án (Group Task) ── */
  const handleAddProjectMember = async (user: SearchUser) => {
    // Validate: must be a group member first
    const isGroupMember = groupMembers.some(m => m.userId === user.id);
    if (!isGroupMember) {
      showToast('Người này chưa là thành viên nhóm. Hãy thêm vào nhóm trước!', 'error');
      return;
    }
    if (!selectedDuAn) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/group-tasks/${selectedDuAn.id}/members`, {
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

  /* ── create Dự án (Group Task) ── */
  const handleCreateDuAn = async () => {
    if (!newDuAnTitle.trim()) return;
    try {
      const res = await fetch('/api/tasks/hierarchy/group-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId,
          title: newDuAnTitle.trim(),
          description: newDuAnDesc.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Không thể tạo dự án');
      }
      showToast('Đã tạo dự án mới');
      setShowCreateDuAn(false);
      setNewDuAnTitle('');
      setNewDuAnDesc('');
      fetchTree();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi';
      showToast(message, 'error');
    }
  };

  /* ── create Hạng mục (Subtask) ── */
  const handleCreateHangMuc = async () => {
    if (!newHangMucTitle.trim() || !selectedDuAn) return;
    try {
      const res = await fetch('/api/tasks/hierarchy/subtasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupTaskId: selectedDuAn.id,
          title: newHangMucTitle.trim(),
          description: newHangMucDesc.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Không thể tạo hạng mục');
      }
      showToast('Đã tạo hạng mục mới');
      setShowCreateHangMuc(false);
      setNewHangMucTitle('');
      setNewHangMucDesc('');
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
          requiresEvidence: newTaskRequiresEvidence,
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
      setNewTaskRequiresEvidence(false);
      fetchTree();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Lỗi';
      showToast(message, 'error');
    }
  };

  /* ── status change handler ── */
  const handleStatusChange = async (taskId: string, targetCol: string) => {
    const tasks = getTasksForHangMuc();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const currentCol = mapTaskToColumn(task);
    if (currentCol === targetCol) {
      setOpenStatusMenu(null);
      return;
    }

    const apiData = mapColumnToApi(targetCol);
    try {
      if (apiData.submit) {
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/submit`, { method: 'POST' });
      } else if (targetCol === 'COMPLETED') {
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, { method: 'POST' });
      } else {
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: apiData.executionStatus }),
        });
      }
      showToast('Đã cập nhật trạng thái');
      setOpenStatusMenu(null);
      fetchTree();
    } catch {
      showToast('Lỗi cập nhật trạng thái', 'error');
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
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/submit`, { method: 'POST' });
      } else if (targetCol === 'COMPLETED') {
        await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, { method: 'POST' });
      } else {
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

  /* ── fetch proposals ── */
  const fetchProposals = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/proposals/group/${groupId}?status=pending`);
      if (res.ok) {
        const data = await res.json();
        setProposals(data);
      }
    } catch { /* ignore */ }
  }, [groupId]);

  useEffect(() => {
    if (isOwner) fetchProposals();
  }, [isOwner, fetchProposals]);

  /* ── close status menu on click outside ── */
  useEffect(() => {
    const handleClickOutside = () => setOpenStatusMenu(null);
    if (openStatusMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [openStatusMenu]);

  /* ── create proposal ── */
  const handleCreateProposal = async () => {
    if (!newProposalTitle.trim()) return;
    try {
      const res = await fetch('/api/tasks/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupId,
          proposedBy: currentUserId,
          title: newProposalTitle.trim(),
          description: newProposalDesc.trim() || undefined,
          proposalType: newProposalType,
          parentTaskId: newProposalType === 'individual' && selectedHangMuc ? selectedHangMuc.id : undefined,
        }),
      });
      if (!res.ok) throw new Error('Không thể tạo đề xuất');
      showToast('Đã gửi đề xuất công việc');
      setShowProposalModal(false);
      setNewProposalTitle('');
      setNewProposalDesc('');
      fetchProposals();
    } catch {
      showToast('Lỗi tạo đề xuất', 'error');
    }
  };

  /* ── review proposal ── */
  const handleReviewProposal = async (proposalId: string, decision: 'approved' | 'rejected', feedback?: string) => {
    try {
      const res = await fetch(`/api/tasks/proposals/${proposalId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewedBy: currentUserId,
          decision,
          feedback: feedback || undefined,
        }),
      });
      if (!res.ok) throw new Error('Không thể xử lý đề xuất');
      showToast(decision === 'approved' ? 'Đã duyệt đề xuất' : 'Đã từ chối đề xuất');
      fetchProposals();
      fetchTree();
    } catch {
      showToast('Lỗi xử lý đề xuất', 'error');
    }
  };

  /* ── reject task with feedback ── */
  const handleRejectTask = async () => {
    if (!rejectTaskId || !rejectFeedback.trim()) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${rejectTaskId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewerId: currentUserId,
          feedback: rejectFeedback.trim(),
        }),
      });
      if (!res.ok) throw new Error('Không thể từ chối công việc');
      showToast('Đã từ chối công việc');
      setShowRejectModal(false);
      setRejectTaskId(null);
      setRejectFeedback('');
      fetchTree();
    } catch {
      showToast('Lỗi từ chối công việc', 'error');
    }
  };

  /* ── upload evidence ── */
  const handleUploadEvidence = async () => {
    if (!evidenceTaskId || !evidenceFile) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', evidenceFile);
      formData.append('taskId', evidenceTaskId);
      formData.append('uploadedBy', currentUserId);

      const res = await fetch('/api/tasks/hierarchy/evidence', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Không thể tải lên bằng chứng');
      showToast('Đã tải lên bằng chứng');
      setShowEvidenceModal(false);
      setEvidenceTaskId(null);
      setEvidenceFile(null);
      fetchTree();
    } catch {
      showToast('Lỗi tải lên bằng chứng', 'error');
    } finally {
      setUploading(false);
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
  const hangMucStaff = getHangMucStaff();

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#F8FAFC' }}>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#64748B', fontSize: 13 }}>
          <IconUsers size={16} />
          <span>{groupMembers.length} thành viên</span>
        </div>

        {!isOwner && (
          <button
            onClick={() => { setShowProposalModal(true); setNewProposalTitle(''); setNewProposalDesc(''); }}
            style={{
              background: '#F59E0B', color: '#fff', border: 'none', borderRadius: 8,
              padding: '8px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 13, fontWeight: 500,
            }}
          >
            <IconLightbulb size={16} />
            Đề xuất công việc
          </button>
        )}

        {isOwner && proposals.length > 0 && (
          <button
            onClick={() => setShowProposalQueue(true)}
            style={{
              background: '#fff', color: '#F59E0B', border: '2px solid #F59E0B', borderRadius: 8,
              padding: '8px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 13, fontWeight: 500, position: 'relative',
            }}
          >
            <IconInbox size={16} />
            Đề xuất ({proposals.length})
          </button>
        )}

        {isOwner && (
          <>
            <button
              onClick={() => {
                const inviteLink = `${window.location.origin}/dashboard/groups/${groupId}/join`;
                navigator.clipboard.writeText(inviteLink);
                showToast('Đã sao chép link mời');
              }}
              style={{
                background: '#fff', color: '#10B981', border: '2px solid #10B981', borderRadius: 8,
                padding: '8px 16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                fontSize: 13, fontWeight: 500,
              }}
              title="Sao chép link mời"
            >
              <IconLink size={16} />
              Chia sẻ link
            </button>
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
          </>
        )}
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ═══════════ SIDEBAR ═══════════ */}
        <div style={{
          width: 280, background: '#fff', borderRight: '1px solid #E2E8F0',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Dự án & Hạng mục
            </div>
            {isOwner && (
              <button
                onClick={() => { setShowCreateDuAn(true); setNewDuAnTitle(''); setNewDuAnDesc(''); }}
                style={{
                  background: '#6366F1', color: '#fff', border: 'none', borderRadius: 6,
                  padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
                  fontSize: 12, fontWeight: 500,
                }}
                title="Thêm Dự án mới"
              >
                <IconPlus size={14} />
                Dự án
              </button>
            )}
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
            {allGroupTasks.length === 0 && (
              <div style={{ padding: '24px 16px', textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
                Chưa có dự án nào
              </div>
            )}
            {allGroupTasks.map(duAn => {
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
                      <span style={{
                        fontSize: 11, color: '#94A3B8', background: '#F1F5F9',
                        padding: '2px 6px', borderRadius: 10, fontWeight: 500,
                      }}>
                        {hangMucs.length}
                      </span>
                    )}
                  </div>

                  {/* Hạng mục list (when expanded) */}
                  {isExpanded && hangMucs.map(hm => (
                    <div
                      key={hm.id}
                      onClick={() => { setSelectedHangMuc(hm); setFilterStaffId(null); }}
                      style={{
                        padding: '8px 16px 8px 48px', display: 'flex', alignItems: 'center', gap: 8,
                        cursor: 'pointer', transition: 'background 0.1s',
                        background: selectedHangMuc?.id === hm.id ? '#EEF2FF' : 'transparent',
                      }}
                      onMouseEnter={e => { if (selectedHangMuc?.id !== hm.id) e.currentTarget.style.background = '#F8FAFC'; }}
                      onMouseLeave={e => { if (selectedHangMuc?.id !== hm.id) e.currentTarget.style.background = 'transparent'; }}
                    >
                      <span style={{
                        fontSize: 13, fontWeight: selectedHangMuc?.id === hm.id ? 600 : 400,
                        color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        flex: 1,
                      }}>
                        {hm.title}
                      </span>
                      <span style={{
                        fontSize: 11, color: '#94A3B8', background: '#F1F5F9',
                        padding: '2px 6px', borderRadius: 10, fontWeight: 500,
                      }}>
                        {(hm.individualTasks || []).length}
                      </span>
                    </div>
                  ))}

                  {/* Add Hạng mục button (when expanded and is owner) */}
                  {isExpanded && isOwner && selectedDuAn?.id === duAn.id && (
                    <div style={{ padding: '4px 16px 8px 48px' }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowCreateHangMuc(true);
                          setNewHangMucTitle('');
                          setNewHangMucDesc('');
                        }}
                        style={{
                          width: '100%', background: '#F8FAFC', border: '1px dashed #CBD5E1',
                          color: '#64748B', padding: '6px 12px', borderRadius: 6, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500,
                        }}
                      >
                        <IconPlus size={12} />
                        Thêm Hạng mục
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ═══════════ MAIN CONTENT ═══════════ */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selectedHangMuc ? (
            <>
              {/* Staff filter bar */}
              <div style={{
                background: '#fff', borderBottom: '1px solid #E2E8F0',
                padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h2 style={{ fontSize: 16, fontWeight: 600, color: '#1E293B', margin: 0 }}>
                    {selectedDuAn?.title} → {selectedHangMuc.title}
                  </h2>
                  {isOwner && selectedDuAn && (
                    <button
                      onClick={() => { setShowProjectSettings(true); setShowAddProjectMember(true); setSearchQuery(''); setSearchResults([]); }}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: '#94A3B8', padding: 4, display: 'flex', alignItems: 'center',
                      }}
                      title="Thêm staff vào dự án"
                    >
                      <IconSettings size={18} />
                    </button>
                  )}
                </div>
                <div style={{ flex: 1 }} />

                {/* Staff avatars */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    onClick={() => setFilterStaffId(null)}
                    style={{
                      background: filterStaffId === null ? '#6366F1' : '#F1F5F9',
                      color: filterStaffId === null ? '#fff' : '#64748B',
                      border: 'none', borderRadius: 6, padding: '6px 12px',
                      cursor: 'pointer', fontSize: 13, fontWeight: 500,
                    }}
                  >
                    Tất cả ({tasks.length})
                  </button>
                  {hangMucStaff.map(staffId => {
                    const name = getDisplayName(staffId);
                    const staffTasks = (selectedHangMuc.individualTasks || []).filter(t => t.assignedTo === staffId);
                    return (
                      <div
                        key={staffId}
                        onClick={() => setFilterStaffId(staffId === filterStaffId ? null : staffId)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          background: filterStaffId === staffId ? '#EEF2FF' : '#fff',
                          border: filterStaffId === staffId ? '2px solid #6366F1' : '1px solid #E2E8F0',
                          padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
                        }}
                      >
                        <Avatar name={name} size={24} selected={filterStaffId === staffId} />
                        <div>
                          <p style={{ fontSize: 13, fontWeight: 500, color: '#1E293B', margin: 0, lineHeight: 1.2 }}>{name}</p>
                          <p style={{ fontSize: 11, color: '#64748B', margin: 0, lineHeight: 1.2 }}>{staffTasks.length} tasks</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kanban Board */}
              <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden', padding: 24, display: 'flex', gap: 20 }}>
                {['TODO', 'IN_PROGRESS', 'PENDING_APPROVAL', 'COMPLETED'].map(col => {
                  const colTasks = tasks.filter(t => mapTaskToColumn(t) === col);
                  const colNames: Record<string, string> = {
                    TODO: 'CẦN LÀM',
                    IN_PROGRESS: 'ĐANG LÀM',
                    PENDING_APPROVAL: 'CHỜ DUYỆT',
                    COMPLETED: 'HOÀN THÀNH',
                  };
                  const colColors: Record<string, string> = {
                    TODO: '#64748B',
                    IN_PROGRESS: '#3B82F6',
                    PENDING_APPROVAL: '#F59E0B',
                    COMPLETED: '#10B981',
                  };
                  return (
                    <div
                      key={col}
                      onDragOver={handleDragOver}
                      onDrop={e => handleDrop(e, col)}
                      style={{
                        width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column',
                        background: '#F8FAFC', borderRadius: 12, maxHeight: '100%',
                      }}
                    >
                      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <h3 style={{ fontSize: 13, fontWeight: 700, color: colColors[col], margin: 0 }}>
                          {colNames[col]}{' '}
                          <span style={{
                            background: col === 'TODO' ? '#E2E8F0' : `${colColors[col]}20`,
                            color: colColors[col],
                            padding: '2px 8px', borderRadius: 10, fontSize: 12,
                          }}>
                            {colTasks.length}
                          </span>
                        </h3>
                      </div>

                      {col === 'TODO' && (
                        <button
                          onClick={() => {
                            setShowCreateTask(true);
                            setNewTaskTitle('');
                            setNewTaskDesc('');
                            setNewTaskAssignee('');
                            setNewTaskRequiresEvidence(false);
                          }}
                          style={{
                            margin: '0 12px 12px', background: '#fff', border: '1px dashed #CBD5E1',
                            color: '#64748B', padding: '8px 12px', borderRadius: 8, cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                            fontSize: 13, fontWeight: 500,
                          }}
                        >
                          <IconPlus size={14} />
                          Tạo công việc
                        </button>
                      )}

                      <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {colTasks.map(task => (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={e => handleDragStart(e, task.id)}
                            style={{
                              background: '#fff', borderRadius: 8, padding: 12,
                              border: col === 'PENDING_APPROVAL' ? '2px solid #F59E0B' : '1px solid #E2E8F0',
                              cursor: 'grab', boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
                            }}
                          >
                            {task.requiresEvidence && (
                              <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{
                                  fontSize: 11, fontWeight: 600,
                                  background: task.evidenceUrl ? '#D1FAE5' : '#FEE2E2',
                                  color: task.evidenceUrl ? '#059669' : '#DC2626',
                                  padding: '3px 8px', borderRadius: 4,
                                  border: task.evidenceUrl ? '1px solid #A7F3D0' : '1px solid #FECACA',
                                }}>
                                  {task.evidenceUrl ? '✓ Đã nộp bằng chứng' : 'Yêu cầu bằng chứng'}
                                </span>
                                {!task.evidenceUrl && (task.assignedTo === currentUserId || isOwner) && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); setEvidenceTaskId(task.id); setShowEvidenceModal(true); }}
                                    style={{
                                      background: 'none', border: 'none', cursor: 'pointer',
                                      color: '#6366F1', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 500
                                    }}
                                  >
                                    <IconUpload size={12} /> Tải lên
                                  </button>
                                )}
                              </div>
                            )}
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 }}>
                              <h4 style={{ fontSize: 14, fontWeight: 600, color: '#1E293B', margin: 0, flex: 1 }}>{task.title}</h4>
                              <div style={{ position: 'relative' }}>
                                <button
                                  onClick={(e) => { e.stopPropagation(); setOpenStatusMenu(openStatusMenu === task.id ? null : task.id); }}
                                  style={{
                                    background: 'none', border: 'none', cursor: 'pointer',
                                    color: '#94A3B8', padding: 4, display: 'flex', alignItems: 'center',
                                    borderRadius: 4,
                                  }}
                                  title="Chuyển trạng thái"
                                >
                                  <IconMoreVertical size={16} />
                                </button>
                                
                                {openStatusMenu === task.id && (
                                  <div
                                    style={{
                                      position: 'absolute', right: 0, top: '100%', marginTop: 4,
                                      background: '#fff', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                                      border: '1px solid #E2E8F0', padding: 4, minWidth: 160, zIndex: 10,
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {['TODO', 'IN_PROGRESS', 'PENDING_APPROVAL', 'COMPLETED']
                                      .filter(status => mapTaskToColumn(task) !== status)
                                      .map(status => {
                                        const statusNames: Record<string, string> = {
                                          TODO: 'Cần làm',
                                          IN_PROGRESS: 'Đang làm',
                                          PENDING_APPROVAL: 'Chờ duyệt',
                                          COMPLETED: 'Hoàn thành',
                                        };
                                        const statusColors: Record<string, string> = {
                                          TODO: '#64748B',
                                          IN_PROGRESS: '#3B82F6',
                                          PENDING_APPROVAL: '#F59E0B',
                                          COMPLETED: '#10B981',
                                        };
                                        return (
                                          <button
                                            key={status}
                                            onClick={() => handleStatusChange(task.id, status)}
                                            style={{
                                              width: '100%', background: 'none', border: 'none',
                                              padding: '8px 12px', cursor: 'pointer', textAlign: 'left',
                                              borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8,
                                              fontSize: 13, transition: 'background 0.1s',
                                            }}
                                            onMouseEnter={e => e.currentTarget.style.background = '#F8FAFC'}
                                            onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                          >
                                            <span style={{ color: statusColors[status], display: 'flex', alignItems: 'center' }}>
                                              <IconArrowRight size={14} />
                                            </span>
                                            <span style={{ color: '#1E293B' }}>{statusNames[status]}</span>
                                          </button>
                                        );
                                      })}
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {task.description && (
                              <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 8px', lineHeight: 1.4 }}>{task.description}</p>
                            )}
                            
                            {task.approvalStatus === 'rejected' && task.feedback && (
                              <div style={{ background: '#FEF2F2', padding: 8, borderRadius: 6, marginBottom: 8, border: '1px solid #FCA5A5' }}>
                                <div style={{ fontSize: 11, fontWeight: 600, color: '#DC2626', marginBottom: 2 }}>Phản hồi từ trưởng nhóm:</div>
                                <div style={{ fontSize: 12, color: '#991B1B' }}>{task.feedback}</div>
                              </div>
                            )}

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                              {task.assignedTo && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <Avatar name={getDisplayName(task.assignedTo)} size={20} />
                                  <span style={{ fontSize: 11, color: '#64748B' }}>{getDisplayName(task.assignedTo)}</span>
                                </div>
                              )}
                              
                              {col === 'PENDING_APPROVAL' && isOwner && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); setRejectTaskId(task.id); setShowRejectModal(true); }}
                                  style={{
                                    background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: 4,
                                    padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 500
                                  }}
                                >
                                  <IconThumbsDown size={12} /> Từ chối
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#94A3B8', fontSize: 15,
            }}>
              Chọn một hạng mục để xem công việc
            </div>
          )}
        </div>
      </div>

      {/* ═══════════ MODALS ═══════════ */}
      {showAddGroupMember && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }} onClick={() => setShowAddGroupMember(false)}>
          <div style={{
            background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0 }}>Thêm thành viên vào nhóm</h3>
              <button onClick={() => setShowAddGroupMember(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}>
                <IconX size={20} />
              </button>
            </div>
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Tìm user..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  width: '100%', padding: '10px 12px 10px 36px', border: '1px solid #E2E8F0',
                  borderRadius: 8, fontSize: 14, outline: 'none',
                }}
              />
              <div style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}>
                {searching ? <IconLoader size={16} /> : <IconSearch size={16} />}
              </div>
            </div>
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              {searchResults.map(user => (
                <div
                  key={user.id}
                  onClick={() => handleAddGroupMember(user)}
                  style={{
                    padding: 12, borderRadius: 8, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 12,
                    background: '#F8FAFC', marginBottom: 8,
                  }}
                >
                  <Avatar name={user.displayName || user.username} size={32} />
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 14, fontWeight: 500, color: '#1E293B', margin: 0 }}>{user.displayName || user.username}</p>
                    <p style={{ fontSize: 12, color: '#64748B', margin: 0 }}>@{user.username}</p>
                  </div>
                </div>
              ))}
              {searchQuery && !searching && searchResults.length === 0 && (
                <p style={{ textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>Không tìm thấy</p>
              )}
            </div>
          </div>
        </div>
      )}

      {showAddProjectMember && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }} onClick={() => setShowAddProjectMember(false)}>
          <div style={{
            background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0 }}>Thêm staff vào dự án</h3>
              <button onClick={() => setShowAddProjectMember(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}>
                <IconX size={20} />
              </button>
            </div>
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <input
                type="text"
                placeholder="Tìm user..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  width: '100%', padding: '10px 12px 10px 36px', border: '1px solid #E2E8F0',
                  borderRadius: 8, fontSize: 14, outline: 'none',
                }}
              />
              <div style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }}>
                {searching ? <IconLoader size={16} /> : <IconSearch size={16} />}
              </div>
            </div>
            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
              {searchResults.map(user => (
                <div
                  key={user.id}
                  onClick={() => handleAddProjectMember(user)}
                  style={{
                    padding: 12, borderRadius: 8, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 12,
                    background: '#F8FAFC', marginBottom: 8,
                  }}
                >
                  <Avatar name={user.displayName || user.username} size={32} />
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 14, fontWeight: 500, color: '#1E293B', margin: 0 }}>{user.displayName || user.username}</p>
                    <p style={{ fontSize: 12, color: '#64748B', margin: 0 }}>@{user.username}</p>
                  </div>
                </div>
              ))}
              {searchQuery && !searching && searchResults.length === 0 && (
                <p style={{ textAlign: 'center', color: '#94A3B8', fontSize: 14 }}>Không tìm thấy</p>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreateDuAn && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }} onClick={() => setShowCreateDuAn(false)}>
          <div style={{
            background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0 }}>Tạo Dự án mới</h3>
              <button onClick={() => setShowCreateDuAn(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}>
                <IconX size={20} />
              </button>
            </div>
            <input
              type="text"
              placeholder="Tên dự án"
              value={newDuAnTitle}
              onChange={e => setNewDuAnTitle(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 12,
              }}
            />
            <textarea
              placeholder="Mô tả (tùy chọn)"
              value={newDuAnDesc}
              onChange={e => setNewDuAnDesc(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 16,
                minHeight: 80, resize: 'vertical',
              }}
            />
            <button
              onClick={handleCreateDuAn}
              disabled={!newDuAnTitle.trim()}
              style={{
                width: '100%', background: newDuAnTitle.trim() ? '#6366F1' : '#CBD5E1',
                color: '#fff', border: 'none', borderRadius: 8, padding: '10px',
                cursor: newDuAnTitle.trim() ? 'pointer' : 'not-allowed',
                fontSize: 14, fontWeight: 500,
              }}
            >
              Tạo dự án
            </button>
          </div>
        </div>
      )}

      {showCreateHangMuc && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }} onClick={() => setShowCreateHangMuc(false)}>
          <div style={{
            background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0 }}>Tạo Hạng mục mới</h3>
              <button onClick={() => setShowCreateHangMuc(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}>
                <IconX size={20} />
              </button>
            </div>
            <input
              type="text"
              placeholder="Tên hạng mục"
              value={newHangMucTitle}
              onChange={e => setNewHangMucTitle(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 12,
              }}
            />
            <textarea
              placeholder="Mô tả (tùy chọn)"
              value={newHangMucDesc}
              onChange={e => setNewHangMucDesc(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 16,
                minHeight: 80, resize: 'vertical',
              }}
            />
            <button
              onClick={handleCreateHangMuc}
              disabled={!newHangMucTitle.trim()}
              style={{
                width: '100%', background: newHangMucTitle.trim() ? '#6366F1' : '#CBD5E1',
                color: '#fff', border: 'none', borderRadius: 8, padding: '10px',
                cursor: newHangMucTitle.trim() ? 'pointer' : 'not-allowed',
                fontSize: 14, fontWeight: 500,
              }}
            >
              Tạo hạng mục
            </button>
          </div>
        </div>
      )}

      {showCreateTask && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }} onClick={() => setShowCreateTask(false)}>
          <div style={{
            background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0 }}>Tạo công việc mới</h3>
              <button onClick={() => setShowCreateTask(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}>
                <IconX size={20} />
              </button>
            </div>
            <input
              type="text"
              placeholder="Tên công việc"
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 12,
              }}
            />
            <textarea
              placeholder="Mô tả (tùy chọn)"
              value={newTaskDesc}
              onChange={e => setNewTaskDesc(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 12,
                minHeight: 80, resize: 'vertical',
              }}
            />
            <select
              value={newTaskAssignee}
              onChange={e => setNewTaskAssignee(e.target.value)}
              style={{
                width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0',
                borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 12,
              }}
            >
              <option value="">Gán cho tôi ({getDisplayName(currentUserId)})</option>
              {hangMucStaff.filter(id => id !== currentUserId).map(staffId => (
                <option key={staffId} value={staffId}>{getDisplayName(staffId)}</option>
              ))}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={newTaskRequiresEvidence}
                onChange={e => setNewTaskRequiresEvidence(e.target.checked)}
                style={{ width: 16, height: 16, cursor: 'pointer' }}
              />
              <span style={{ fontSize: 14, color: '#475569' }}>Yêu cầu bằng chứng khi hoàn thành</span>
            </label>
            <button
              onClick={handleCreateTask}
              disabled={!newTaskTitle.trim()}
              style={{
                width: '100%', background: newTaskTitle.trim() ? '#6366F1' : '#CBD5E1',
                color: '#fff', border: 'none', borderRadius: 8, padding: '10px',
                cursor: newTaskTitle.trim() ? 'pointer' : 'not-allowed',
                fontSize: 14, fontWeight: 500,
              }}
            >
              Tạo công việc
            </button>
          </div>
        </div>
      )}

      {/* ── New Modals ── */}
      {showProposalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }} onClick={() => setShowProposalModal(false)}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconLightbulb size={20} /> Đề xuất công việc
              </h3>
              <button onClick={() => setShowProposalModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}><IconX size={20} /></button>
            </div>
            
            <label style={{ display: 'block', marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: '#475569', marginBottom: 4 }}>Loại đề xuất</div>
              <select value={newProposalType} onChange={e => setNewProposalType(e.target.value as 'subtask' | 'individual')} style={{ width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 14, outline: 'none' }}>
                <option value="individual">Công việc (trong Hạng mục hiện tại)</option>
                <option value="subtask">Hạng mục mới</option>
              </select>
            </label>

            <input type="text" placeholder="Tiêu đề đề xuất" value={newProposalTitle} onChange={e => setNewProposalTitle(e.target.value)} style={{ width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 12 }} />
            <textarea placeholder="Mô tả chi tiết / Lý do đề xuất..." value={newProposalDesc} onChange={e => setNewProposalDesc(e.target.value)} style={{ width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 16, minHeight: 100, resize: 'vertical' }} />
            
            <button onClick={handleCreateProposal} disabled={!newProposalTitle.trim()} style={{ width: '100%', background: newProposalTitle.trim() ? '#F59E0B' : '#CBD5E1', color: '#fff', border: 'none', borderRadius: 8, padding: '10px', cursor: newProposalTitle.trim() ? 'pointer' : 'not-allowed', fontSize: 14, fontWeight: 500 }}>
              Gửi đề xuất
            </button>
          </div>
        </div>
      )}

      {showProposalQueue && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }} onClick={() => setShowProposalQueue(false)}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 0, width: 600, maxWidth: '90%', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconInbox size={20} /> Hàng đợi đề xuất ({proposals.length})
              </h3>
              <button onClick={() => setShowProposalQueue(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}><IconX size={20} /></button>
            </div>
            
            <div style={{ padding: 24, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {proposals.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94A3B8', padding: 32 }}>Không có đề xuất nào đang chờ duyệt.</div>
              ) : (
                proposals.map(prop => (
                  <div key={prop.id} style={{ border: '1px solid #E2E8F0', borderRadius: 8, padding: 16, background: '#F8FAFC' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#6366F1', background: '#EEF2FF', padding: '2px 8px', borderRadius: 4 }}>
                        {prop.proposalType === 'subtask' ? 'Hạng mục mới' : 'Công việc mới'}
                      </span>
                      <span style={{ fontSize: 12, color: '#64748B' }}>
                        Người đề xuất: {getDisplayName(prop.proposedBy)}
                      </span>
                    </div>
                    <h4 style={{ fontSize: 15, fontWeight: 600, color: '#1E293B', margin: '0 0 8px' }}>{prop.title}</h4>
                    {prop.description && (
                      <p style={{ fontSize: 13, color: '#475569', margin: '0 0 16px', lineHeight: 1.5 }}>{prop.description}</p>
                    )}
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 16 }}>
                      <button onClick={() => handleReviewProposal(prop.id, 'approved')} style={{ flex: 1, background: '#10B981', color: '#fff', border: 'none', borderRadius: 6, padding: '8px', cursor: 'pointer', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <IconCheck size={14} /> Duyệt & Tạo
                      </button>
                      <button onClick={() => {
                        const feedback = window.prompt('Nhập lý do từ chối:');
                        if (feedback !== null) handleReviewProposal(prop.id, 'rejected', feedback);
                      }} style={{ flex: 1, background: '#fff', color: '#DC2626', border: '1px solid #DC2626', borderRadius: 6, padding: '8px', cursor: 'pointer', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <IconX size={14} /> Từ chối
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showRejectModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }} onClick={() => setShowRejectModal(false)}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#DC2626', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconThumbsDown size={20} /> Từ chối công việc
              </h3>
              <button onClick={() => setShowRejectModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}><IconX size={20} /></button>
            </div>
            
            <p style={{ fontSize: 14, color: '#475569', marginBottom: 16 }}>Vui lòng cung cấp phản hồi để thành viên biết cần sửa chữa những gì.</p>
            
            <textarea placeholder="Lý do từ chối / Phản hồi..." value={rejectFeedback} onChange={e => setRejectFeedback(e.target.value)} style={{ width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 16, minHeight: 100, resize: 'vertical' }} />
            
            <button onClick={handleRejectTask} disabled={!rejectFeedback.trim()} style={{ width: '100%', background: rejectFeedback.trim() ? '#DC2626' : '#FCA5A5', color: '#fff', border: 'none', borderRadius: 8, padding: '10px', cursor: rejectFeedback.trim() ? 'pointer' : 'not-allowed', fontSize: 14, fontWeight: 500 }}>
              Xác nhận từ chối
            </button>
          </div>
        </div>
      )}

      {showEvidenceModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }} onClick={() => setShowEvidenceModal(false)}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: 480, maxWidth: '90%' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: '#1E293B', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconUpload size={20} /> Tải lên bằng chứng
              </h3>
              <button onClick={() => setShowEvidenceModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}><IconX size={20} /></button>
            </div>
            
            <div style={{ border: '2px dashed #E2E8F0', borderRadius: 8, padding: 32, textAlign: 'center', marginBottom: 16 }}>
              <input type="file" id="evidence-file" onChange={e => setEvidenceFile(e.target.files?.[0] || null)} style={{ display: 'none' }} />
              
              {!evidenceFile ? (
                <label htmlFor="evidence-file" style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ background: '#EEF2FF', color: '#6366F1', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                    <IconUpload size={24} />
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 500, color: '#475569' }}>Click để chọn file</span>
                  <span style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>Hình ảnh, PDF, Tài liệu...</span>
                </label>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ background: '#D1FAE5', color: '#059669', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                    <IconCheck size={24} />
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 500, color: '#1E293B' }}>{evidenceFile.name}</span>
                  <span style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>{(evidenceFile.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button onClick={() => setEvidenceFile(null)} style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: 12, marginTop: 8, cursor: 'pointer', textDecoration: 'underline' }}>
                    Chọn file khác
                  </button>
                </div>
              )}
            </div>
            
            <button onClick={handleUploadEvidence} disabled={!evidenceFile || uploading} style={{ width: '100%', background: evidenceFile && !uploading ? '#6366F1' : '#CBD5E1', color: '#fff', border: 'none', borderRadius: 8, padding: '10px', cursor: evidenceFile && !uploading ? 'pointer' : 'not-allowed', fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              {uploading ? <><IconLoader size={16} /> Đang tải lên...</> : 'Tải lên & Lưu'}
            </button>
          </div>
        </div>
      )}

      {/* Toast notification */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 100,
          background: toast.type === 'error' ? '#FEE2E2' : '#D1FAE5',
          color: toast.type === 'error' ? '#DC2626' : '#059669',
          padding: '12px 20px', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          display: 'flex', alignItems: 'center', gap: 8,
          border: toast.type === 'error' ? '1px solid #FECACA' : '1px solid #A7F3D0',
        }}>
          <span style={{ fontWeight: 500, fontSize: 14 }}>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
