'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

// ── Icon components ──────────────────────────────────────────────────────────
const FolderIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
);

const ListIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

const PlusIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const UserIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
  </svg>
);

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const AlertIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const LinkIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const UploadIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const BackIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
  </svg>
);

const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const SettingsIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const MoreIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" />
  </svg>
);

const EditIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

// ── Types ────────────────────────────────────────────────────────────────────
interface Project {
  id: string;
  title: string;
  subtasks?: HangMuc[];
}

interface HangMuc {
  id: string;
  title: string;
  parentId: string;
}

interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  assigneeId?: string;
  assigneeName?: string;
  subtaskId: string;
  dueDate?: string;
  requiresEvidence?: boolean;
  evidenceUrl?: string;
}

interface GroupMember {
  userId: string;
  username: string;
  role: string;
}

interface ProjectBoardViewProps {
  groupId: string;
  groupName: string;
  isOwner: boolean;
  currentUserId: string;
}

// ── Color constants (Gradient Design System) ─────────────────────────────────
const COLORS = {
  primary: '#990FFA',
  primaryLight: '#F3E8FF',
  primaryBorder: '#990FFA30',
  secondary: '#E60076',
  gradient: 'linear-gradient(135deg, #990FFA, #E60076)',
  surface: '#FFFFFF',
  background: '#F8F9FA',
  text: '#111827',
  textMuted: '#6B7280',
  border: '#E5E7EB',
  borderLight: '#F3F4F6',
};

// ── Status / Priority helpers ────────────────────────────────────────────────
const STATUS_COLUMNS = ['CẦN LÀM', 'ĐANG LÀM', 'CHỜ DUYỆT', 'HOÀN THÀNH'];

/* ── Backend ↔ Frontend status mapping ──────────────────── */
const backendToFrontendStatus = (task: Record<string, unknown>): string => {
  const exec = (task.executionStatus as string) || (task.status as string) || 'todo';
  const approval = task.approvalStatus as string | undefined;
  if (exec === 'done' && approval === 'pending') return 'CHỜ DUYỆT';
  if (exec === 'done' && approval === 'approved') return 'HOÀN THÀNH';
  if (exec === 'done') return 'HOÀN THÀNH';
  if (exec === 'processing' || exec === 'in_progress') return 'ĐANG LÀM';
  return 'CẦN LÀM'; // 'todo' or any unknown
};

const frontendToBackendStatus: Record<string, string> = {
  'CẦN LÀM': 'todo',
  'ĐANG LÀM': 'processing',
  'CHỜ DUYỆT': 'done', // handled via submit endpoint
  'HOÀN THÀNH': 'done', // handled via approve endpoint
};

const normalizeTask = (task: Record<string, unknown>): IndividualTask => ({
  ...(task as unknown as IndividualTask),
  status: typeof task.status === 'string' && STATUS_COLUMNS.includes(task.status)
    ? task.status
    : backendToFrontendStatus(task),
});

const statusMeta: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  'CẦN LÀM': { label: 'Cần làm', color: '#6B7280', bg: '#F3F4F6', dot: '#9CA3AF' },
  'ĐANG LÀM': { label: 'Đang làm', color: '#2563EB', bg: '#EFF6FF', dot: '#3B82F6' },
  'CHỜ DUYỆT': { label: 'Chờ duyệt', color: '#D97706', bg: '#FFFBEB', dot: '#F59E0B' },
  'HOÀN THÀNH': { label: 'Hoàn thành', color: '#059669', bg: '#ECFDF5', dot: '#10B981' },
};

const priorityMeta: Record<string, { label: string; color: string; bg: string }> = {
  URGENT: { label: 'Khẩn cấp', color: '#DC2626', bg: '#FEF2F2' },
  HIGH: { label: 'Cao', color: '#EA580C', bg: '#FFF7ED' },
  MEDIUM: { label: 'Trung bình', color: '#2563EB', bg: '#EFF6FF' },
  LOW: { label: 'Thấp', color: '#16A34A', bg: '#F0FDF4' },
};

// ── Status transition logic ──────────────────────────────────────────────────
interface StatusAction {
  label: string;
  targetStatus: string;
  color: string;
  bg: string;
}

const getNextStatusActions = (currentStatus: string, isOwner: boolean): StatusAction[] => {
  switch (currentStatus) {
    case 'CẦN LÀM':
      return [{ label: 'Chuyển sang Đang làm', targetStatus: 'ĐANG LÀM', color: '#2563EB', bg: '#EFF6FF' }];
    case 'ĐANG LÀM':
      return [{ label: 'Chuyển sang Chờ duyệt', targetStatus: 'CHỜ DUYỆT', color: '#D97706', bg: '#FFFBEB' }];
    case 'CHỜ DUYỆT':
      if (isOwner) {
        return [
          { label: 'Duyệt', targetStatus: 'HOÀN THÀNH', color: '#059669', bg: '#ECFDF5' },
          { label: 'Từ chối', targetStatus: 'CẦN LÀM', color: '#DC2626', bg: '#FEF2F2' },
        ];
      }
      return [];
    case 'HOÀN THÀNH':
      return [];
    default:
      return [];
  }
};

// ── Main Component ──────────────────────────────────────────────────────────
export default function ProjectBoardView({ groupId, groupName, isOwner, currentUserId }: ProjectBoardViewProps) {
  const router = useRouter();

  /* ── state ────────────────────────────────────────────────── */
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [selectedHangMuc, setSelectedHangMuc] = useState<HangMuc | null>(null);
  const [tasks, setTasks] = useState<IndividualTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<IndividualTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // toast
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('info');
  const [showToast, setShowToast] = useState(false);

  // modals
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);
  const [showCreateHangMucModal, setShowCreateHangMucModal] = useState(false);
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);

  // delete task
  const [showDeleteTaskModal, setShowDeleteTaskModal] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);

  // group settings
  const [showGroupSettingsMenu, setShowGroupSettingsMenu] = useState(false);
  const [showDeleteGroupModal, setShowDeleteGroupModal] = useState(false);

  // project settings
  const [showProjectMenu, setShowProjectMenu] = useState<string | null>(null);
  const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);
  const [showEditProjectModal, setShowEditProjectModal] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<Project | null>(null);
  const [editProjectTitle, setEditProjectTitle] = useState('');

  // form fields
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newHangMucTitle, setNewHangMucTitle] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('MEDIUM');
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskRequiresEvidence, setNewTaskRequiresEvidence] = useState(false);

  // evidence
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceTaskId, setEvidenceTaskId] = useState<string | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // pointer drag
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const dragRef = useRef<{ taskId: string; ghost: HTMLDivElement; offsetX: number; offsetY: number; overCol: string | null } | null>(null);

  // invite
  const [inviteLink, setInviteLink] = useState('');

  // user search
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<any[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  // sidebar
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const groupSettingsRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);

  /* ── toast helper ────────────────────────────────────────── */
  const showToastMessage = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMessage(message);
    setToastType(type);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  }, []);

  /* ── fetch projects ──────────────────────────────────────── */
  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`);
      if (!res.ok) throw new Error('Failed to fetch projects');
      const data = await res.json();
      setProjects(data);
      // Auto-select first project only if none is currently selected
      setSelectedProject(prev => {
        if (!prev && data.length > 0) {
          setExpandedProjects(new Set([data[0].id]));
          return data[0];
        }
        return prev;
      });
    } catch {
      showToastMessage('Lỗi tải dữ liệu dự án', 'error');
    } finally {
      setLoading(false);
    }
  }, [groupId, showToastMessage]);

  /* ── fetch tasks for a hạng mục ────────────────────────── */
  const fetchTasks = useCallback(async (hangMucId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${hangMucId}/individual-tasks`);
      if (!res.ok) throw new Error('Failed to fetch tasks');
      const data = await res.json();
      // Normalize backend executionStatus → Vietnamese status used by Kanban
      setTasks(Array.isArray(data) ? data.map(normalizeTask) : []);
    } catch {
      showToastMessage('Lỗi tải danh sách công việc', 'error');
    }
  }, [showToastMessage]);

  /* ── fetch members ──────────────────────────────────────── */
  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`);
      if (!res.ok) throw new Error('Failed to fetch members');
      const data = await res.json();
      setMembers(data);
    } catch {
      console.error('Failed to fetch members');
    }
  }, [groupId]);

  /* ── search users ───────────────────────────────────────── */
  const searchUsers = useCallback(async (query: string) => {
    if (!query.trim()) {
      setUserSearchResults([]);
      return;
    }
    try {
      setSearchingUsers(true);
      const res = await fetch(`/api/users/search?username=${encodeURIComponent(query.trim())}`);
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      setUserSearchResults(data);
    } catch (err) {
      console.error('User search error:', err);
      setUserSearchResults([]);
    } finally {
      setSearchingUsers(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);
  useEffect(() => { fetchMembers(); }, [fetchMembers]);
  useEffect(() => { if (selectedHangMuc) fetchTasks(selectedHangMuc.id); }, [selectedHangMuc, fetchTasks]);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (groupSettingsRef.current && !groupSettingsRef.current.contains(e.target as Node)) {
        setShowGroupSettingsMenu(false);
      }
      if (projectMenuRef.current && !projectMenuRef.current.contains(e.target as Node)) {
        setShowProjectMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  /* ── create project ─────────────────────────────────────── */
  const handleCreateProject = async () => {
    if (!newProjectTitle.trim()) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newProjectTitle.trim() }),
      });
      if (!res.ok) throw new Error('Failed');
      const created = await res.json();
      setProjects(prev => [...prev, created]);
      setNewProjectTitle('');
      setShowCreateProjectModal(false);
      showToastMessage('Tạo dự án thành công!', 'success');
    } catch {
      showToastMessage('Lỗi khi tạo dự án', 'error');
    }
  };

  /* ── create hạng mục (child subtask) ───────────────────── */
  const handleCreateHangMuc = async () => {
    if (!newHangMucTitle.trim() || !selectedProject) return;
    try {
      const res = await fetch('/api/tasks/hierarchy/subtasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newHangMucTitle.trim(), groupTaskId: selectedProject.id }),
      });
      if (!res.ok) throw new Error('Failed');
      const created = await res.json();
      setProjects(prev =>
        prev.map(p =>
          p.id === selectedProject.id
            ? { ...p, subtasks: [...(p.subtasks || []), created] }
            : p,
        ),
      );
      setNewHangMucTitle('');
      setShowCreateHangMucModal(false);
      showToastMessage('Tạo hạng mục thành công!', 'success');
    } catch {
      showToastMessage('Lỗi khi tạo hạng mục', 'error');
    }
  };

  /* ── create individual task ─────────────────────────────── */
  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !selectedHangMuc) return;
    try {
      const res = await fetch('/api/tasks/hierarchy/individual-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTaskTitle.trim(),
          description: newTaskDescription.trim() || undefined,
          subtaskId: selectedHangMuc.id,
          priority: newTaskPriority,
          assigneeId: newTaskAssigneeId || undefined,
          dueDate: newTaskDueDate || undefined,
          requiresEvidence: newTaskRequiresEvidence,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      const created = await res.json();
      // Normalize the newly created task before adding to state
      setTasks(prev => [...prev, normalizeTask(created)]);
      setNewTaskTitle('');
      setNewTaskDescription('');
      setNewTaskPriority('MEDIUM');
      setNewTaskAssigneeId('');
      setNewTaskDueDate('');
      setNewTaskRequiresEvidence(false);
      setShowCreateTaskModal(false);
      showToastMessage('Tạo công việc thành công!', 'success');
    } catch {
      showToastMessage('Lỗi khi tạo công việc', 'error');
    }
  };

  /* ── update task status ─────────────────────────────────── */
  const updateTaskStatus = async (taskId: string, newStatus: string) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      let url = '';
      let method = 'PATCH';
      let body: Record<string, unknown> = {};

      if (newStatus === 'ĐANG LÀM') {
        // todo → processing via status endpoint
        url = `/api/tasks/hierarchy/individual-tasks/${taskId}/status`;
        body = { status: 'processing' };
      } else if (newStatus === 'CHỜ DUYỆT') {
        // Submit for approval (sets executionStatus=done, approvalStatus=pending)
        url = `/api/tasks/hierarchy/individual-tasks/${taskId}/submit`;
        method = 'POST';
        body = {};
      } else if (newStatus === 'HOÀN THÀNH') {
        // Owner approves submission
        url = `/api/tasks/hierarchy/individual-tasks/${taskId}/approve`;
        method = 'POST';
        body = { feedback: 'Approved' };
      } else if (newStatus === 'CẦN LÀM' && task?.status === 'CHỜ DUYỆT') {
        // Owner rejects submission → back to todo
        url = `/api/tasks/hierarchy/individual-tasks/${taskId}/reject`;
        method = 'POST';
        body = { feedback: 'Rejected' };
      } else {
        // Fallback: plain status update with English value
        url = `/api/tasks/hierarchy/individual-tasks/${taskId}/status`;
        body = { status: frontendToBackendStatus[newStatus] || 'todo' };
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Failed');
      setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: newStatus } : t)));
      if (selectedTask?.id === taskId) setSelectedTask(prev => prev ? { ...prev, status: newStatus } : null);
      showToastMessage('Cập nhật trạng thái thành công!', 'success');
    } catch {
      showToastMessage('Lỗi cập nhật trạng thái', 'error');
    }
  };

  /* ── delete individual task ─────────────────────────────── */
  const handleDeleteTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete task');
      setTasks(prev => prev.filter(t => t.id !== taskId));
      setShowDeleteTaskModal(false);
      setTaskToDelete(null);
      if (selectedTask?.id === taskId) setSelectedTask(null);
      showToastMessage('Đã xóa công việc', 'success');
    } catch {
      showToastMessage('Lỗi khi xóa công việc', 'error');
    }
  };

  /* ── delete group ───────────────────────────────────────── */
  const handleDeleteGroup = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete group');
      showToastMessage('Đã xóa nhóm', 'success');
      router.push('/dashboard');
    } catch {
      showToastMessage('Lỗi khi xóa nhóm', 'error');
    }
  };

  /* ── delete project ─────────────────────────────────────── */
  const handleDeleteProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${projectId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete project');
      setProjects(prev => prev.filter(p => p.id !== projectId));
      if (selectedProject?.id === projectId) {
        setSelectedProject(null);
        setSelectedHangMuc(null);
      }
      setShowDeleteProjectModal(false);
      setProjectToDelete(null);
      showToastMessage('Đã xóa dự án', 'success');
    } catch {
      showToastMessage('Lỗi khi xóa dự án', 'error');
    }
  };

  /* ── edit project title ─────────────────────────────────── */
  const handleEditProject = async () => {
    if (!projectToEdit || !editProjectTitle.trim()) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${projectToEdit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editProjectTitle.trim() }),
      });
      if (!res.ok) throw new Error('Failed to edit project');
      setProjects(prev =>
        prev.map(p =>
          p.id === projectToEdit.id ? { ...p, title: editProjectTitle.trim() } : p,
        ),
      );
      if (selectedProject?.id === projectToEdit.id) {
        setSelectedProject(prev => prev ? { ...prev, title: editProjectTitle.trim() } : null);
      }
      setShowEditProjectModal(false);
      setProjectToEdit(null);
      setEditProjectTitle('');
      showToastMessage('Đã cập nhật dự án', 'success');
    } catch {
      showToastMessage('Lỗi khi cập nhật dự án', 'error');
    }
  };

  /* ── shared transition logic (used by both drag-drop and quick buttons) ── */
  const performTransition = async (task: IndividualTask, targetStatus: string) => {
    const validTransitions: Record<string, string[]> = {
      'CẦN LÀM': ['ĐANG LÀM'],
      'ĐANG LÀM': ['CHỜ DUYỆT'],
      'CHỜ DUYỆT': ['HOÀN THÀNH', 'CẦN LÀM'],
      'HOÀN THÀNH': [],
    };
    if (!validTransitions[task.status]?.includes(targetStatus)) {
      showToastMessage(`Không thể chuyển từ "${statusMeta[task.status]?.label}" sang "${statusMeta[targetStatus]?.label}"`, 'error');
      return;
    }
    if (task.status === 'CHỜ DUYỆT' && !isOwner) {
      showToastMessage('Chỉ chủ nhóm mới có thể duyệt hoặc từ chối', 'error');
      return;
    }
    if (targetStatus === 'CHỜ DUYỆT' && task.requiresEvidence) {
      setEvidenceTaskId(task.id);
      setShowEvidenceModal(true);
      return;
    }
    await updateTaskStatus(task.id, targetStatus);
  };

  /* ── pointer drag handlers (works on mouse + touch + DevTools responsive) ── */
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, task: IndividualTask) => {
    if ((e.target as HTMLElement).closest('button')) return; // don't drag when clicking buttons
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.setAttribute('style', [
      'position:fixed',
      `left:${rect.left}px`,
      `top:${rect.top}px`,
      `width:${rect.width}px`,
      'background:#fff',
      'border:2px solid #6366F1',
      'border-radius:8px',
      'padding:12px',
      'pointer-events:none',
      'z-index:9999',
      'opacity:0.9',
      'box-shadow:0 8px 24px rgba(0,0,0,0.2)',
      "font-family:'Montserrat','Inter',sans-serif",
      'font-size:13px',
      'font-weight:500',
      'color:#111827',
      'transform:rotate(2deg)',
      'transition:transform 0.1s',
    ].join(';'));
    ghost.textContent = task.title;
    document.body.appendChild(ghost);
    dragRef.current = { taskId: task.id, ghost, offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top, overCol: null };
    setDraggingId(task.id);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, taskId: string) => {
    const d = dragRef.current;
    if (!d || d.taskId !== taskId) return;
    d.ghost.style.left = `${e.clientX - d.offsetX}px`;
    d.ghost.style.top = `${e.clientY - d.offsetY}px`;
    // hit-test under ghost to find target column
    d.ghost.style.visibility = 'hidden';
    const el = document.elementFromPoint(e.clientX, e.clientY);
    d.ghost.style.visibility = '';
    const col = el?.closest('[data-col]')?.getAttribute('data-col') ?? null;
    if (col !== d.overCol) {
      d.overCol = col;
      setDropTarget(col);
    }
  };

  const handlePointerUp = async (e: React.PointerEvent<HTMLDivElement>, task: IndividualTask) => {
    const d = dragRef.current;
    if (!d || d.taskId !== task.id) return;
    d.ghost.remove();
    dragRef.current = null;
    setDraggingId(null);
    setDropTarget(null);
    if (d.overCol && d.overCol !== task.status) {
      await performTransition(task, d.overCol);
    }
  };

  const handlePointerCancel = (taskId: string) => {
    const d = dragRef.current;
    if (!d || d.taskId !== taskId) return;
    d.ghost.remove();
    dragRef.current = null;
    setDraggingId(null);
    setDropTarget(null);
  };

  /* ── evidence upload ────────────────────────────────────── */
  const handleEvidenceUpload = async () => {
    if (!evidenceFile || !evidenceTaskId) return;
    setUploadingEvidence(true);
    try {
      const formData = new FormData();
      formData.append('file', evidenceFile);
      formData.append('taskId', evidenceTaskId);

      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${evidenceTaskId}/evidence`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');

      await updateTaskStatus(evidenceTaskId, 'CHỜ DUYỆT');
      setShowEvidenceModal(false);
      setEvidenceFile(null);
      setEvidenceTaskId(null);
      showToastMessage('Nộp minh chứng thành công!', 'success');
    } catch {
      showToastMessage('Lỗi khi nộp minh chứng', 'error');
    } finally {
      setUploadingEvidence(false);
    }
  };

  /* ── invite link ────────────────────────────────────────── */
  const generateInviteLink = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/invite`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed');
      const data = await res.json();
      setInviteLink(`${window.location.origin}/dashboard/groups/${groupId}/join?token=${data.token}`);
      setShowInviteModal(true);
    } catch {
      showToastMessage('Lỗi tạo link mời', 'error');
    }
  };

  const copyInviteLink = () => {
    navigator.clipboard.writeText(inviteLink);
    showToastMessage('Đã copy link mời!', 'success');
  };

  /* ── sidebar toggle ─────────────────────────────────────── */
  const toggleProject = (projectId: string) => {
    setExpandedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  /* ── filter tasks by search ─────────────────────────────── */
  const filteredTasks = tasks.filter(t =>
    t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.assigneeName?.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  /* ── render helpers ─────────────────────────────────────── */
  const getTasksByStatus = (status: string) => filteredTasks.filter(t => t.status === status);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('vi-VN');
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('vi-VN') + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  const getNextStatuses = (status: string): string[] => {
    const map: Record<string, string[]> = {
      'CẦN LÀM': ['ĐANG LÀM'],
      'ĐANG LÀM': ['CHỜ DUYỆT'],
      'CHỜ DUYỆT': isOwner ? ['HOÀN THÀNH', 'CẦN LÀM'] : [],
      'HOÀN THÀNH': [],
    };
    return map[status] ?? [];
  };

  const nextStatusLabel: Record<string, string> = {
    'ĐANG LÀM': '▶ Bắt đầu',
    'CHỜ DUYỆT': '↑ Nộp',
    'HOÀN THÀNH': '✓ Duyệt',
    'CẦN LÀM': '✕ Từ chối',
  };

  /* ── RENDER ─────────────────────────────────────────────── */
  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: "'Montserrat', 'Inter', -apple-system, sans-serif", background: COLORS.background }}>

      {/* ── Sidebar ──────────────────────────────────────── */}
      <aside
        style={{
          width: sidebarCollapsed ? 60 : 280,
          background: COLORS.surface,
          borderRight: `1px solid ${COLORS.border}`,
          display: 'flex',
          flexDirection: 'column',
          transition: 'width 0.2s ease',
          overflow: 'hidden',
        }}
      >
        {/* Sidebar header */}
        <div
          style={{
            padding: '16px',
            borderBottom: `1px solid ${COLORS.border}`,
            background: COLORS.gradient,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            minHeight: 64,
          }}
        >
          <button
            onClick={() => router.push('/dashboard')}
            style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#fff', display: 'flex' }}
            title="Quay lại"
          >
            <BackIcon />
          </button>
          {!sidebarCollapsed && (
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {groupName}
              </div>
              <div style={{ fontSize: 11, opacity: 0.85 }}>Quản lý dự án</div>
            </div>
          )}
          {/* Group settings gear (owner only) */}
          {!sidebarCollapsed && isOwner && (
            <div ref={groupSettingsRef} style={{ position: 'relative' }}>
              <button
                onClick={() => setShowGroupSettingsMenu(!showGroupSettingsMenu)}
                style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#fff', display: 'flex' }}
                title="Cài đặt nhóm"
              >
                <SettingsIcon />
              </button>
              {showGroupSettingsMenu && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: 4,
                  background: COLORS.surface,
                  borderRadius: 8,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                  border: `1px solid ${COLORS.border}`,
                  zIndex: 100,
                  minWidth: 160,
                  overflow: 'hidden',
                }}>
                  <button
                    onClick={() => {
                      setShowGroupSettingsMenu(false);
                      setShowDeleteGroupModal(true);
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 13,
                      color: '#DC2626',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      textAlign: 'left',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#FEF2F2')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                  >
                    <TrashIcon /> Xóa nhóm
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar body */}
        {!sidebarCollapsed && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 8px' }}>
            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 12, padding: '0 4px' }}>
              {isOwner && (
                <button
                  onClick={() => setShowCreateProjectModal(true)}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    background: COLORS.primary,
                    color: '#fff',
                    border: 'none',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                  }}
                >
                  <PlusIcon /> Dự án
                </button>
              )}
              {isOwner && (
                <button
                  onClick={generateInviteLink}
                  style={{
                    padding: '8px 12px',
                    background: COLORS.borderLight,
                    color: '#374151',
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <LinkIcon /> Mời
                </button>
              )}
            </div>

            {/* Project list */}
            <div style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5, padding: '8px 12px 4px' }}>
              Dự án ({projects.length})
            </div>

            {projects.map(project => (
              <div key={project.id}>
                <div
                  onClick={() => {
                    setSelectedProject(project);
                    toggleProject(project.id);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 12px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: selectedProject?.id === project.id ? COLORS.primaryLight : 'transparent',
                    color: selectedProject?.id === project.id ? COLORS.primary : '#374151',
                    fontWeight: selectedProject?.id === project.id ? 600 : 400,
                    fontSize: 13,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span style={{ transform: expandedProjects.has(project.id) ? 'rotate(90deg)' : 'rotate(0)', transition: 'transform 0.2s' }}>
                    <ChevronRightIcon />
                  </span>
                  <FolderIcon />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {project.title}
                  </span>
                  {isOwner && (
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProject(project);
                          setShowCreateHangMucModal(true);
                        }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 2, borderRadius: 4 }}
                        title="Thêm hạng mục"
                      >
                        <PlusIcon />
                      </button>
                      <div ref={showProjectMenu === project.id ? projectMenuRef : undefined} style={{ position: 'relative' }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowProjectMenu(showProjectMenu === project.id ? null : project.id);
                          }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 2, borderRadius: 4 }}
                          title="Tùy chọn"
                        >
                          <MoreIcon />
                        </button>
                        {showProjectMenu === project.id && (
                          <div style={{
                            position: 'absolute',
                            top: '100%',
                            right: 0,
                            marginTop: 4,
                            background: COLORS.surface,
                            borderRadius: 8,
                            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                            border: `1px solid ${COLORS.border}`,
                            zIndex: 100,
                            minWidth: 140,
                            overflow: 'hidden',
                          }}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowProjectMenu(null);
                                setProjectToEdit(project);
                                setEditProjectTitle(project.title);
                                setShowEditProjectModal(true);
                              }}
                              style={{
                                width: '100%',
                                padding: '8px 14px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: 12,
                                color: '#374151',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                textAlign: 'left',
                              }}
                              onMouseEnter={e => (e.currentTarget.style.background = COLORS.borderLight)}
                              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                            >
                              <EditIcon /> Đổi tên
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowProjectMenu(null);
                                setProjectToDelete(project.id);
                                setShowDeleteProjectModal(true);
                              }}
                              style={{
                                width: '100%',
                                padding: '8px 14px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: 12,
                                color: '#DC2626',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                textAlign: 'left',
                              }}
                              onMouseEnter={e => (e.currentTarget.style.background = '#FEF2F2')}
                              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                            >
                              <TrashIcon /> Xóa
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Hạng mục list */}
                {expandedProjects.has(project.id) && project.subtasks?.map(hm => (
                  <div
                    key={hm.id}
                    onClick={() => {
                      setSelectedHangMuc(hm);
                      setSelectedProject(project);
                      setSelectedTask(null);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 12px 6px 44px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      background: selectedHangMuc?.id === hm.id ? `${COLORS.primary}15` : 'transparent',
                      color: selectedHangMuc?.id === hm.id ? COLORS.primary : COLORS.textMuted,
                      fontSize: 12,
                      fontWeight: selectedHangMuc?.id === hm.id ? 600 : 400,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <ListIcon />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {hm.title}
                    </span>
                  </div>
                ))}
              </div>
            ))}

            {projects.length === 0 && !loading && (
              <div style={{ textAlign: 'center', padding: 24, color: '#9CA3AF', fontSize: 13 }}>
                Chưa có dự án nào
              </div>
            )}
          </div>
        )}

        {/* Collapse toggle */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          style={{
            padding: 12,
            background: 'none',
            border: 'none',
            borderTop: `1px solid ${COLORS.border}`,
            cursor: 'pointer',
            color: '#9CA3AF',
            fontSize: 12,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {sidebarCollapsed ? '→' : '← Thu gọn'}
        </button>
      </aside>

      {/* ── Main content ────────────────────────────────────── */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Header */}
        <header
          style={{
            padding: '12px 24px',
            background: COLORS.surface,
            borderBottom: `1px solid ${COLORS.border}`,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            minHeight: 64,
          }}
        >
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 18, fontWeight: 700, color: COLORS.text, margin: 0 }}>
              {selectedHangMuc ? selectedHangMuc.title : selectedProject ? selectedProject.title : groupName}
            </h1>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>
              {selectedHangMuc
                ? `${selectedProject?.title} • ${tasks.length} công việc`
                : selectedProject
                  ? `${(selectedProject.subtasks || []).length} hạng mục`
                  : `${projects.length} dự án`}
            </div>
          </div>

          {/* Search */}
          {selectedHangMuc && (
            <div style={{ position: 'relative' }}>
              <SearchIcon />
              <input
                type="text"
                placeholder="Tìm công việc..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{
                  padding: '8px 12px 8px 32px',
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 13,
                  outline: 'none',
                  width: 220,
                  position: 'relative',
                }}
              />
              <div style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }}>
              </div>
            </div>
          )}

          {/* Create task button */}
          {selectedHangMuc && (
            <button
              onClick={() => setShowCreateTaskModal(true)}
              style={{
                padding: '8px 16px',
                background: COLORS.gradient,
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <PlusIcon /> Tạo công việc
            </button>
          )}

          {/* Members */}
          <div style={{ display: 'flex', alignItems: 'center', gap: -8 }}>
            {members.slice(0, 5).map((m, i) => (
              <div
                key={m.userId}
                title={m.username}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: i === 0 ? COLORS.primary : i === 1 ? COLORS.secondary : `hsl(${i * 60 + 120}, 70%, 50%)`,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 600,
                  border: '2px solid #fff',
                  marginLeft: i > 0 ? -8 : 0,
                  zIndex: 5 - i,
                }}
              >
                {m.username?.[0]?.toUpperCase() || '?'}
              </div>
            ))}
            {members.length > 5 && (
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#E5E7EB',
                  color: COLORS.textMuted,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 600,
                  border: '2px solid #fff',
                  marginLeft: -8,
                }}
              >
                +{members.length - 5}
              </div>
            )}
          </div>
        </header>

        {/* Board content */}
        <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden', padding: 24 }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
              <div style={{ textAlign: 'center', color: '#9CA3AF' }}>
                <div style={{ width: 40, height: 40, border: `3px solid ${COLORS.border}`, borderTopColor: COLORS.primary, borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
                Đang tải...
              </div>
            </div>
          ) : !selectedHangMuc ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
              <div style={{ textAlign: 'center', maxWidth: 400 }}>
                <div style={{ width: 64, height: 64, borderRadius: 16, background: COLORS.primaryLight, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                  <FolderIcon />
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 600, color: '#374151', marginBottom: 8 }}>
                  Chọn hạng mục để xem công việc
                </h3>
                <p style={{ fontSize: 13, color: '#9CA3AF', lineHeight: 1.5 }}>
                  Chọn một hạng mục từ thanh bên trái để xem và quản lý các công việc trên bảng Kanban.
                </p>
              </div>
            </div>
          ) : (
            /* Kanban board */
            <div style={{ display: 'flex', gap: 16, height: '100%', minWidth: 'fit-content' }}>
              {STATUS_COLUMNS.map(status => {
                const meta = statusMeta[status] || { label: status, color: '#6B7280', bg: '#F3F4F6', dot: '#9CA3AF' };
                const columnTasks = getTasksByStatus(status);
                return (
                  <div
                    key={status}
                    data-col={status}
                    style={{
                      flex: 1,
                      minWidth: 280,
                      maxWidth: 340,
                      background: dropTarget === status ? `${meta.bg}cc` : COLORS.surface,
                      borderRadius: 12,
                      border: `2px solid ${dropTarget === status ? meta.color : COLORS.border}`,
                      display: 'flex',
                      flexDirection: 'column',
                      overflow: 'hidden',
                      transition: 'border-color 0.15s, background 0.15s',
                    }}
                  >
                    {/* Column header */}
                    <div style={{
                      padding: '12px 16px',
                      borderBottom: `1px solid ${COLORS.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      background: meta.bg,
                    }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: meta.dot }} />
                      <span style={{ fontSize: 13, fontWeight: 600, color: meta.color }}>{meta.label}</span>
                      <span style={{
                        marginLeft: 'auto',
                        background: COLORS.surface,
                        color: meta.color,
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: 10,
                        border: `1px solid ${meta.color}20`,
                      }}>
                        {columnTasks.length}
                      </span>
                    </div>

                    {/* Task cards */}
                    <div style={{ flex: 1, overflowY: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {columnTasks.map(task => {
                        const pMeta = priorityMeta[task.priority] || { label: 'Trung bình', color: '#2563EB', bg: '#EFF6FF' };
                        return (
                          <div
                            key={task.id}
                            onPointerDown={e => handlePointerDown(e, task)}
                            onPointerMove={e => handlePointerMove(e, task.id)}
                            onPointerUp={e => handlePointerUp(e, task)}
                            onPointerCancel={() => handlePointerCancel(task.id)}
                            onClick={() => setSelectedTask(task)}
                            style={{
                              padding: 12,
                              background: draggingId === task.id ? COLORS.borderLight : COLORS.surface,
                              border: `1px solid ${selectedTask?.id === task.id ? COLORS.primary : COLORS.border}`,
                              borderRadius: 8,
                              cursor: draggingId === task.id ? 'grabbing' : 'grab',
                              transition: 'all 0.15s ease',
                              opacity: draggingId === task.id ? 0.4 : 1,
                              userSelect: 'none',
                              touchAction: 'none',
                            }}
                          >
                            {/* Title */}
                            <div style={{ fontSize: 13, fontWeight: 500, color: COLORS.text, marginBottom: 6, lineHeight: 1.4 }}>
                              {task.title}
                            </div>

                            {/* Created at */}
                            {(task as any).createdAt && (
                              <div style={{ fontSize: 10, color: '#C4B5FD', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 3 }}>
                                <span>🕐</span> {formatDateTime((task as any).createdAt)}
                              </div>
                            )}

                            {/* Badges row */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                              <span style={{
                                fontSize: 10,
                                fontWeight: 600,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: pMeta.bg,
                                color: pMeta.color,
                              }}>
                                {pMeta.label}
                              </span>
                              {task.dueDate && (
                                <span style={{ fontSize: 10, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 2 }}>
                                  <CalendarIcon /> {formatDate(task.dueDate)}
                                </span>
                              )}
                              {task.assigneeName && (
                                <span style={{ fontSize: 10, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 2, marginLeft: 'auto' }}>
                                  <UserIcon /> {task.assigneeName}
                                </span>
                              )}
                            </div>

                            {/* Evidence mini thumbnail on card */}
                            {task.evidenceUrl && (
                              <div
                                onClick={(e) => { e.stopPropagation(); setLightboxImage(task.evidenceUrl!); }}
                                style={{
                                  marginBottom: 8,
                                  cursor: 'pointer',
                                  borderRadius: 6,
                                  overflow: 'hidden',
                                  border: `1px solid ${COLORS.border}`,
                                  display: 'inline-block',
                                  transition: 'border-color 0.2s',
                                }}
                                onMouseEnter={e => (e.currentTarget.style.borderColor = COLORS.primary)}
                                onMouseLeave={e => (e.currentTarget.style.borderColor = COLORS.border)}
                                title="Bấm để xem minh chứng"
                              >
                                <img
                                  src={task.evidenceUrl}
                                  alt="Minh chứng"
                                  style={{ width: 60, height: 40, objectFit: 'cover', display: 'block' }}
                                />
                              </div>
                            )}

                            {/* Quick status buttons */}
                            {getNextStatuses(task.status).length > 0 && (
                              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                {getNextStatuses(task.status).map(nextStatus => {
                                  const nm = statusMeta[nextStatus] || { color: '#6B7280', bg: '#F3F4F6' };
                                  return (
                                    <button
                                      key={nextStatus}
                                      onClick={async e => { e.stopPropagation(); await performTransition(task, nextStatus); }}
                                      style={{
                                        fontSize: 10,
                                        fontWeight: 600,
                                        padding: '3px 8px',
                                        borderRadius: 4,
                                        border: `1px solid ${nm.color}40`,
                                        background: nm.bg,
                                        color: nm.color,
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                      }}
                                      title={`Chuyển sang ${(nm as any).label ?? nextStatus}`}
                                    >
                                      {nextStatusLabel[nextStatus] ?? nextStatus}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {columnTasks.length === 0 && (
                        <div style={{ textAlign: 'center', padding: '24px 12px', color: '#D1D5DB', fontSize: 12 }}>
                          Kéo thả công việc vào đây
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* ── Task detail panel ────────────────────────────────── */}
      {selectedTask && (
        <aside
          style={{
            width: 380,
            background: COLORS.surface,
            borderLeft: `1px solid ${COLORS.border}`,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Detail header */}
          <div style={{
            padding: '16px 20px',
            borderBottom: `1px solid ${COLORS.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: COLORS.text, margin: 0 }}>Chi tiết công việc</h3>
            <div style={{ display: 'flex', gap: 4 }}>
              {/* Delete task button */}
              <button
                onClick={() => {
                  setTaskToDelete(selectedTask.id);
                  setShowDeleteTaskModal(true);
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#DC2626', padding: 4, borderRadius: 4 }}
                title="Xóa công việc"
              >
                <TrashIcon />
              </button>
              <button
                onClick={() => setSelectedTask(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 4 }}
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          {/* Detail body */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: COLORS.text, marginBottom: 16, lineHeight: 1.4 }}>
              {selectedTask.title}
            </h2>

            {/* Status - current status badge */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Trạng thái</label>
              <span style={{
                display: 'inline-block',
                padding: '4px 12px',
                borderRadius: 6,
                background: statusMeta[selectedTask.status]?.bg || '#F3F4F6',
                color: statusMeta[selectedTask.status]?.color || COLORS.textMuted,
                fontSize: 12,
                fontWeight: 600,
              }}>
                {statusMeta[selectedTask.status]?.label || selectedTask.status}
              </span>
            </div>

            {/* Next status action buttons */}
            {(() => {
              const actions = getNextStatusActions(selectedTask.status, isOwner);
              if (actions.length === 0) return null;
              return (
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Hành động</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {actions.map(action => (
                      <button
                        key={action.targetStatus}
                        onClick={() => {
                          // Check evidence requirement for CHỜ DUYỆT
                          if (action.targetStatus === 'CHỜ DUYỆT' && selectedTask.requiresEvidence) {
                            setEvidenceTaskId(selectedTask.id);
                            setShowEvidenceModal(true);
                            return;
                          }
                          updateTaskStatus(selectedTask.id, action.targetStatus);
                        }}
                        style={{
                          padding: '6px 14px',
                          borderRadius: 6,
                          border: `1px solid ${action.color}`,
                          background: action.bg,
                          color: action.color,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Priority */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Độ ưu tiên</label>
              <span style={{
                padding: '4px 10px',
                borderRadius: 6,
                background: (priorityMeta[selectedTask.priority] || { label: 'Trung bình', color: '#2563EB', bg: '#EFF6FF' }).bg,
                color: (priorityMeta[selectedTask.priority] || { label: 'Trung bình', color: '#2563EB', bg: '#EFF6FF' }).color,
                fontSize: 12,
                fontWeight: 500,
              }}>
                {(priorityMeta[selectedTask.priority] || { label: 'Trung bình', color: '#2563EB', bg: '#EFF6FF' }).label}
              </span>
            </div>

            {/* Description */}
            {selectedTask.description && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Mô tả</label>
                <p style={{ fontSize: 13, color: '#374151', lineHeight: 1.6, margin: 0 }}>{selectedTask.description}</p>
              </div>
            )}

            {/* Assignee */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Người thực hiện</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: COLORS.primary,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 600,
                }}>
                  {selectedTask.assigneeName?.[0]?.toUpperCase() || '?'}
                </div>
                <span style={{ fontSize: 13, color: '#374151' }}>
                  {selectedTask.assigneeName || 'Chưa gán'}
                </span>
              </div>
            </div>

            {/* Due date */}
            {selectedTask.dueDate && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Hạn hoàn thành</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#374151' }}>
                  <CalendarIcon /> {formatDate(selectedTask.dueDate)}
                </div>
              </div>
            )}

            {/* Evidence */}
            {selectedTask.requiresEvidence && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, marginBottom: 6, display: 'block' }}>Minh chứng</label>
                {selectedTask.evidenceUrl ? (
                  <div
                    onClick={() => setLightboxImage(selectedTask.evidenceUrl!)}
                    style={{ cursor: 'pointer', display: 'inline-block', borderRadius: 8, overflow: 'hidden', border: `2px solid ${COLORS.border}`, transition: 'border-color 0.2s' }}
                    onMouseEnter={e => (e.currentTarget.style.borderColor = COLORS.primary)}
                    onMouseLeave={e => (e.currentTarget.style.borderColor = COLORS.border)}
                  >
                    <img
                      src={selectedTask.evidenceUrl}
                      alt="Minh chứng"
                      style={{ width: 120, height: 80, objectFit: 'cover', display: 'block' }}
                    />
                    <div style={{ fontSize: 11, color: COLORS.primary, textAlign: 'center', padding: '4px 0', fontWeight: 600, background: COLORS.primaryLight }}>
                      Bấm để xem
                    </div>
                  </div>
                ) : (
                  <span style={{ fontSize: 13, color: '#D97706', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <AlertIcon /> Chưa nộp minh chứng
                  </span>
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ── Modals ───────────────────────────────────────────── */}

      {/* Create Project Modal */}
      {showCreateProjectModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 440,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: `3px solid ${COLORS.primary}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Tạo dự án mới</h3>
              <button onClick={() => setShowCreateProjectModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Tên dự án</label>
              <input
                type="text"
                value={newProjectTitle}
                onChange={e => setNewProjectTitle(e.target.value)}
                placeholder="Nhập tên dự án..."
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 14,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
                onFocus={e => (e.target.style.borderColor = COLORS.primary)}
                onBlur={e => (e.target.style.borderColor = COLORS.border)}
                autoFocus
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => setShowCreateProjectModal(false)}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={handleCreateProject}
                disabled={!newProjectTitle.trim()}
                style={{
                  padding: '8px 16px',
                  background: newProjectTitle.trim() ? COLORS.primary : '#D1D5DB',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: newProjectTitle.trim() ? 'pointer' : 'default',
                }}
              >
                Tạo dự án
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Hạng Mục Modal */}
      {showCreateHangMucModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 440,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: `3px solid ${COLORS.primary}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Tạo hạng mục mới</h3>
              <button onClick={() => setShowCreateHangMucModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>

            <div style={{ marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: '#9CA3AF' }}>Dự án: <strong style={{ color: '#374151' }}>{selectedProject?.title}</strong></span>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Tên hạng mục</label>
              <input
                type="text"
                value={newHangMucTitle}
                onChange={e => setNewHangMucTitle(e.target.value)}
                placeholder="Nhập tên hạng mục..."
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 14,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
                onFocus={e => (e.target.style.borderColor = COLORS.primary)}
                onBlur={e => (e.target.style.borderColor = COLORS.border)}
                autoFocus
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => setShowCreateHangMucModal(false)}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={handleCreateHangMuc}
                disabled={!newHangMucTitle.trim()}
                style={{
                  padding: '8px 16px',
                  background: newHangMucTitle.trim() ? COLORS.primary : '#D1D5DB',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: newHangMucTitle.trim() ? 'pointer' : 'default',
                }}
              >
                Tạo hạng mục
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreateTaskModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 500,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)', maxHeight: '80vh', overflowY: 'auto',
            borderTop: `3px solid ${COLORS.primary}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Tạo công việc mới</h3>
              <button onClick={() => setShowCreateTaskModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>

            <div style={{ marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: '#9CA3AF' }}>
                Hạng mục: <strong style={{ color: '#374151' }}>{selectedHangMuc?.title}</strong>
              </span>
            </div>

            {/* Title */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Tiêu đề *</label>
              <input
                type="text"
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                placeholder="Nhập tiêu đề..."
                style={{
                  width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box',
                }}
                onFocus={e => (e.target.style.borderColor = COLORS.primary)}
                onBlur={e => (e.target.style.borderColor = COLORS.border)}
                autoFocus
              />
            </div>

            {/* Description */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Mô tả</label>
              <textarea
                value={newTaskDescription}
                onChange={e => setNewTaskDescription(e.target.value)}
                placeholder="Mô tả công việc..."
                rows={3}
                style={{
                  width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14, outline: 'none', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit',
                }}
                onFocus={e => (e.target.style.borderColor = COLORS.primary)}
                onBlur={e => (e.target.style.borderColor = COLORS.border)}
              />
            </div>

            {/* Priority & Assignee row */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Độ ưu tiên</label>
                <select
                  value={newTaskPriority}
                  onChange={e => setNewTaskPriority(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff',
                  }}
                >
                  <option value="LOW">Thấp</option>
                  <option value="MEDIUM">Trung bình</option>
                  <option value="HIGH">Cao</option>
                  <option value="URGENT">Khẩn cấp</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Người thực hiện</label>
                <select
                  value={newTaskAssigneeId}
                  onChange={e => setNewTaskAssigneeId(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', background: '#fff',
                  }}
                >
                  <option value="">-- Chọn --</option>
                  {members.map(m => (
                    <option key={m.userId} value={m.userId}>{m.username}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Due date & evidence */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Hạn hoàn thành</label>
                <input
                  type="date"
                  value={newTaskDueDate}
                  onChange={e => setNewTaskDueDate(e.target.value)}
                  style={{
                    width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box',
                  }}
                />
              </div>
              <div style={{ flex: 1, display: 'flex', alignItems: 'end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: '#374151' }}>
                  <input
                    type="checkbox"
                    checked={newTaskRequiresEvidence}
                    onChange={e => setNewTaskRequiresEvidence(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: COLORS.primary }}
                  />
                  Yêu cầu minh chứng
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => setShowCreateTaskModal(false)}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={handleCreateTask}
                disabled={!newTaskTitle.trim()}
                style={{
                  padding: '8px 16px',
                  background: newTaskTitle.trim() ? COLORS.primary : '#D1D5DB',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: newTaskTitle.trim() ? 'pointer' : 'default',
                }}
              >
                Tạo công việc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Upload Modal */}
      {showEvidenceModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 440,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: `3px solid ${COLORS.secondary}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Nộp minh chứng</h3>
              <button
                onClick={() => { setShowEvidenceModal(false); setEvidenceFile(null); setEvidenceTaskId(null); }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}
              >
                <CloseIcon />
              </button>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: `2px dashed ${COLORS.border}`,
                borderRadius: 12,
                padding: 32,
                textAlign: 'center',
                cursor: 'pointer',
                marginBottom: 16,
                background: '#FAFAFA',
              }}
            >
              <UploadIcon />
              <p style={{ fontSize: 13, color: COLORS.textMuted, margin: '8px 0 0' }}>
                {evidenceFile ? evidenceFile.name : 'Nhấn để chọn file hoặc kéo thả vào đây'}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                onChange={e => setEvidenceFile(e.target.files?.[0] || null)}
                style={{ display: 'none' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => { setShowEvidenceModal(false); setEvidenceFile(null); setEvidenceTaskId(null); }}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={handleEvidenceUpload}
                disabled={!evidenceFile || uploadingEvidence}
                style={{
                  padding: '8px 16px',
                  background: evidenceFile ? COLORS.primary : '#D1D5DB',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: evidenceFile ? 'pointer' : 'default',
                }}
              >
                {uploadingEvidence ? 'Đang tải...' : 'Nộp minh chứng'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 520,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: `3px solid ${COLORS.primary}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Mời thành viên</h3>
              <button onClick={() => setShowInviteModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>

            {/* User Search Section */}
            <div style={{ marginBottom: 24, paddingBottom: 24, borderBottom: `1px solid ${COLORS.borderLight}` }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: COLORS.text, marginBottom: 8 }}>
                Tìm kiếm theo username
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  placeholder="Nhập username để tìm..."
                  value={userSearchQuery}
                  onChange={(e) => {
                    setUserSearchQuery(e.target.value);
                    if (e.target.value.trim()) {
                      searchUsers(e.target.value);
                    } else {
                      setUserSearchResults([]);
                    }
                  }}
                  style={{
                    width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 13, outline: 'none',
                  }}
                />
                {searchingUsers && (
                  <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)' }}>
                    <i className="fas fa-spinner fa-spin" style={{ color: '#9CA3AF', fontSize: 14 }}></i>
                  </div>
                )}
              </div>
              
              {/* Search Results */}
              {userSearchResults.length > 0 && (
                <div style={{
                  marginTop: 8, maxHeight: 200, overflowY: 'auto', border: `1px solid ${COLORS.borderLight}`, borderRadius: 8, background: '#fff',
                }}>
                  {userSearchResults.map(user => (
                    <div
                      key={user.id}
                      onClick={async () => {
                        try {
                          const res = await fetch(`/api/groups/${groupId}/members`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ userId: user.id }),
                          });
                          if (res.ok) {
                            showToastMessage(`Đã thêm ${user.username} vào nhóm`, 'success');
                            setUserSearchQuery('');
                            setUserSearchResults([]);
                            fetchMembers();
                          } else {
                            const error = await res.text();
                            showToastMessage(error || 'Không thể thêm thành viên', 'error');
                          }
                        } catch (err) {
                          showToastMessage('Lỗi khi thêm thành viên', 'error');
                        }
                      }}
                      style={{
                        padding: '10px 12px', cursor: 'pointer', borderBottom: `1px solid ${COLORS.borderLight}`,
                        display: 'flex', alignItems: 'center', gap: 10, transition: 'background 0.15s',
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#F9FAFB'}
                      onMouseLeave={(e) => e.currentTarget.style.background = '#fff'}
                    >
                      <div style={{
                        width: 32, height: 32, borderRadius: '50%', background: COLORS.primary, color: '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600,
                      }}>
                        {user.username?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: COLORS.text }}>{user.username}</div>
                        {user.email && (
                          <div style={{ fontSize: 11, color: COLORS.textMuted }}>{user.email}</div>
                        )}
                      </div>
                      <button style={{
                        padding: '4px 12px', background: COLORS.primary, color: '#fff', border: 'none',
                        borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                      }}>
                        Thêm
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Invite Link Section */}
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: COLORS.text, marginBottom: 8 }}>
                Hoặc chia sẻ link mời
              </label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input
                  type="text"
                  readOnly
                  value={inviteLink}
                  style={{
                    flex: 1, padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 13, outline: 'none', background: '#F9FAFB', color: '#374151',
                  }}
                />
                <button
                  onClick={copyInviteLink}
                  style={{
                    padding: '10px 16px', background: COLORS.primary, color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}
                >
                  <CopyIcon /> Copy
                </button>
              </div>
              <p style={{ fontSize: 12, color: '#9CA3AF', margin: 0 }}>
                Link có hiệu lực trong 7 ngày.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Delete Task Confirmation Modal */}
      {showDeleteTaskModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 400,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: '3px solid #DC2626',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Xóa công việc</h3>
              <button onClick={() => { setShowDeleteTaskModal(false); setTaskToDelete(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>
            <p style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 20, lineHeight: 1.5 }}>
              Bạn có chắc chắn muốn xóa công việc này? Hành động này không thể hoàn tác.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => { setShowDeleteTaskModal(false); setTaskToDelete(null); }}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={() => taskToDelete && handleDeleteTask(taskToDelete)}
                style={{
                  padding: '8px 16px', background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Group Confirmation Modal */}
      {showDeleteGroupModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 440,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: '3px solid #DC2626',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Xóa nhóm</h3>
              <button onClick={() => setShowDeleteGroupModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>
            <p style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 20, lineHeight: 1.5 }}>
              Bạn có chắc chắn muốn xóa nhóm <strong style={{ color: COLORS.text }}>{groupName}</strong>? Tất cả dự án và công việc trong nhóm sẽ bị xóa. Hành động này không thể hoàn tác.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => setShowDeleteGroupModal(false)}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={handleDeleteGroup}
                style={{
                  padding: '8px 16px', background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Xóa nhóm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Project Confirmation Modal */}
      {showDeleteProjectModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 400,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: '3px solid #DC2626',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Xóa dự án</h3>
              <button onClick={() => { setShowDeleteProjectModal(false); setProjectToDelete(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>
            <p style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 20, lineHeight: 1.5 }}>
              Bạn có chắc chắn muốn xóa dự án này? Tất cả hạng mục và công việc bên trong sẽ bị xóa.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => { setShowDeleteProjectModal(false); setProjectToDelete(null); }}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={() => projectToDelete && handleDeleteProject(projectToDelete)}
                style={{
                  padding: '8px 16px', background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Project Modal */}
      {showEditProjectModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: 440,
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            borderTop: `3px solid ${COLORS.primary}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: COLORS.text, margin: 0 }}>Đổi tên dự án</h3>
              <button onClick={() => { setShowEditProjectModal(false); setProjectToEdit(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF' }}>
                <CloseIcon />
              </button>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Tên dự án</label>
              <input
                type="text"
                value={editProjectTitle}
                onChange={e => setEditProjectTitle(e.target.value)}
                placeholder="Nhập tên dự án..."
                style={{
                  width: '100%', padding: '10px 14px', border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box',
                }}
                onFocus={e => (e.target.style.borderColor = COLORS.primary)}
                onBlur={e => (e.target.style.borderColor = COLORS.border)}
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                onClick={() => { setShowEditProjectModal(false); setProjectToEdit(null); }}
                style={{ padding: '8px 16px', background: COLORS.borderLight, color: '#374151', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
              >
                Hủy
              </button>
              <button
                onClick={handleEditProject}
                disabled={!editProjectTitle.trim()}
                style={{
                  padding: '8px 16px',
                  background: editProjectTitle.trim() ? COLORS.primary : '#D1D5DB',
                  color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  cursor: editProjectTitle.trim() ? 'pointer' : 'default',
                }}
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ─────────────────────────────────────────────── */}
      {showToast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            padding: '12px 20px',
            borderRadius: 10,
            background: toastType === 'success' ? '#059669' : toastType === 'error' ? '#DC2626' : COLORS.primary,
            color: '#fff',
            fontSize: 13,
            fontWeight: 500,
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
            zIndex: 2000,
            animation: 'slideIn 0.3s ease',
          }}
        >
          <style>{`@keyframes slideIn { from { transform: translateY(20px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }`}</style>
          {toastMessage}
        </div>
      )}

      {/* ── Image Lightbox Modal ──────────────────────────────── */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 3000,
            cursor: 'zoom-out',
            animation: 'fadeIn 0.2s ease',
          }}
        >
          <style>{`@keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }`}</style>
          <button
            onClick={() => setLightboxImage(null)}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              background: 'rgba(255,255,255,0.15)',
              border: 'none',
              borderRadius: '50%',
              width: 40,
              height: 40,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#fff',
              fontSize: 20,
              zIndex: 3001,
            }}
            title="Đóng"
          >
            <CloseIcon />
          </button>
          <img
            src={lightboxImage}
            alt="Minh chứng"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              objectFit: 'contain',
              borderRadius: 12,
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
              cursor: 'default',
            }}
          />
        </div>
      )}
    </div>
  );
}
