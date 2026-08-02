"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import CreateSubtaskModal from "./CreateSubtaskModal";

/* ================================================================
   TYPES
   ================================================================ */
interface Project {
  id: string;
  title: string;
  groupId: string;
  createdAt?: string;
}
interface SubtaskMember {
  id: string;
  userId: string;
  username?: string;
  role?: string;
}
interface Subtask {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  requiresEvidence?: boolean;
  createdAt?: string;
  updatedAt?: string;
  members?: SubtaskMember[];
  individualTasks?: IndividualTask[];
}
interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  assigneeId?: string;
  assigneeName?: string;
  subtaskId?: string;
  requiresEvidence?: boolean;
  evidenceUrl?: string;
  evidenceSubmittedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}
interface Member {
  id: string;
  userId: string;
  username?: string;
  role?: string;
  joinedAt?: string;
}
interface UserSearchResult {
  id: string;
  username: string;
  email?: string;
}

/* ================================================================
   DESIGN TOKENS — Modern soft palette
   ================================================================ */
const T = {
  // Colors
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceHover: "#F1F5F9",
  primary: "#6366F1",
  primaryLight: "#EEF2FF",
  primaryDark: "#4F46E5",
  accent: "#8B5CF6",
  success: "#10B981",
  successLight: "#ECFDF5",
  warning: "#F59E0B",
  warningLight: "#FFFBEB",
  danger: "#EF4444",
  dangerLight: "#FEF2F2",
  info: "#3B82F6",
  infoLight: "#EFF6FF",
  text: "#1E293B",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
  border: "#E2E8F0",
  borderLight: "#F1F5F9",
  shadow: "0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)",
  shadowMd: "0 4px 12px rgba(0,0,0,0.08)",
  shadowLg: "0 12px 40px rgba(0,0,0,0.12)",
  shadowXl: "0 20px 60px rgba(0,0,0,0.15)",
  radius: 12,
  radiusSm: 8,
  radiusLg: 16,
  radiusXl: 20,
  transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  PENDING: { label: "Chờ xử lý", color: "#F59E0B", bg: "#FFFBEB", icon: "⏳" },
  IN_PROGRESS: { label: "Đang thực hiện", color: "#3B82F6", bg: "#EFF6FF", icon: "🔄" },
  REVIEW: { label: "Chờ duyệt", color: "#8B5CF6", bg: "#F5F3FF", icon: "👁" },
  COMPLETED: { label: "Hoàn thành", color: "#10B981", bg: "#ECFDF5", icon: "✅" },
  REJECTED: { label: "Từ chối", color: "#EF4444", bg: "#FEF2F2", icon: "❌" },
  CANCELLED: { label: "Đã hủy", color: "#6B7280", bg: "#F3F4F6", icon: "🚫" },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  LOW: { label: "Thấp", color: "#10B981", bg: "#ECFDF5" },
  MEDIUM: { label: "Trung bình", color: "#F59E0B", bg: "#FFFBEB" },
  HIGH: { label: "Cao", color: "#EF4444", bg: "#FEF2F2" },
  URGENT: { label: "Khẩn cấp", color: "#DC2626", bg: "#FEE2E2" },
};

/* ================================================================
   SVG ICONS (inline for zero deps)
   ================================================================ */
const Icons = {
  Plus: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
  Close: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>,
  Trash: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>,
  Edit: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>,
  Users: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></svg>,
  Copy: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>,
  Upload: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>,
  Check: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 6L9 17l-5-5" /></svg>,
  ChevronDown: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>,
  ChevronRight: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>,
  Folder: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /></svg>,
  ArrowLeft: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>,
  Grip: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" opacity="0.3"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>,
  Image: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>,
  Search: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>,
  Settings: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>,
};

/* ================================================================
   GLOBAL STYLES (injected once)
   ================================================================ */
const GLOBAL_CSS = `
@keyframes pbv-fadeIn { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }
@keyframes pbv-slideUp { from { opacity: 0; transform: translateY(24px) } to { opacity: 1; transform: translateY(0) } }
@keyframes pbv-scaleIn { from { opacity: 0; transform: scale(0.95) } to { opacity: 1; transform: scale(1) } }
@keyframes pbv-pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.5 } }
@keyframes pbv-toast { from { transform: translateY(100%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes pbv-shimmer { 0% { background-position: -200% 0 } 100% { background-position: 200% 0 } }
@keyframes pbv-spin { to { transform: rotate(360deg) } }

.pbv-card { transition: ${T.transition}; }
.pbv-card:hover { transform: translateY(-1px); box-shadow: ${T.shadowMd}; }
.pbv-btn { transition: ${T.transition}; cursor: pointer; border: none; outline: none; font-family: inherit; }
.pbv-btn:active { transform: scale(0.97); }
.pbv-input { transition: border-color 0.15s ease; }
.pbv-input:focus { border-color: ${T.primary} !important; box-shadow: 0 0 0 3px ${T.primaryLight} !important; }
.pbv-drag-over { background: ${T.primaryLight} !important; border-color: ${T.primary} !important; }
.pbv-skeleton { background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%); background-size: 200% 100%; animation: pbv-shimmer 1.5s infinite; }
.pbv-spinner { animation: pbv-spin 0.8s linear infinite; border: 2px solid ${T.borderLight}; border-top-color: ${T.primary}; border-radius: 50%; width: 20px; height: 20px; }

/* Scrollbar */
.pbv-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
.pbv-scroll::-webkit-scrollbar-track { background: transparent; }
.pbv-scroll::-webkit-scrollbar-thumb { background: ${T.border}; border-radius: 4px; }
.pbv-scroll::-webkit-scrollbar-thumb:hover { background: ${T.textMuted}; }

/* Mobile drag touch */
.pbv-dragging { opacity: 0.7; transform: rotate(2deg) scale(1.02); z-index: 100; }
`;

/* ================================================================
   COMPONENT PROPS
   ================================================================ */
interface Props {
  groupId: string;
  groupName: string;
  isOwner?: boolean;
  currentUserId?: string;
}

/* ================================================================
   MAIN COMPONENT
   ================================================================ */
export default function ProjectBoardView({ groupId, groupName, isOwner = false, currentUserId }: Props) {
  const router = useRouter();

  // ── Data state ────────────────────────────────────────
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  // ── UI state ──────────────────────────────────────────
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [showCreateSubtask, setShowCreateSubtask] = useState(false);
  const [showCreateIndividual, setShowCreateIndividual] = useState(false);
  const [selectedSubtaskForIndividual, setSelectedSubtaskForIndividual] = useState<Subtask | null>(null);
  const [newIndividualTitle, setNewIndividualTitle] = useState("");
  const [newIndividualAssignee, setNewIndividualAssignee] = useState("");
  const [creatingIndividual, setCreatingIndividual] = useState(false);

  // ── Detail panel ──────────────────────────────────────
  const [selectedIndividualTask, setSelectedIndividualTask] = useState<IndividualTask | null>(null);
  const [showDetailPanel, setShowDetailPanel] = useState(false);

  // ── Evidence ──────────────────────────────────────────
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [evidenceTask, setEvidenceTask] = useState<IndividualTask | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // ── Invite ────────────────────────────────────────────
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteLink, setInviteLink] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState<UserSearchResult[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  // ── Delete confirmations ──────────────────────────────
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "group" | "project" | "task"; id?: string; title?: string } | null>(null);

  // ── Edit project ──────────────────────────────────────
  const [editProject, setEditProject] = useState<{ id: string; title: string } | null>(null);

  // ── Expanded subtasks (accordion) ─────────────────────
  const [expandedSubtasks, setExpandedSubtasks] = useState<Set<string>>(new Set());

  // ── Toast ─────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  // ── Drag & Drop (touch + mouse) ───────────────────────
  const [dragItem, setDragItem] = useState<{ taskId: string; fromStatus: string } | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);

  const toastTimeout = useRef<NodeJS.Timeout>();

  /* ── Inject CSS ──────────────────────────────────────── */
  useEffect(() => {
    if (typeof document === "undefined") return;
    const id = "pbv-global-css";
    if (!document.getElementById(id)) {
      const s = document.createElement("style");
      s.id = id;
      s.textContent = GLOBAL_CSS;
      document.head.appendChild(s);
    }
  }, []);

  /* ── Toast helper ────────────────────────────────────── */
  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "info") => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    setToast({ message, type });
    toastTimeout.current = setTimeout(() => setToast(null), 3500);
  }, []);

  /* ================================================================
     DATA FETCHING
     ================================================================ */
  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`);
      if (res.ok) {
        const data = await res.json();
        setProjects(Array.isArray(data) ? data : data.data || []);
      }
    } catch { /* silent */ }
  }, [groupId]);

  const fetchSubtasks = useCallback(async (projectId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/projects/${projectId}/shared-tasks`);
      if (res.ok) {
        const data = await res.json();
        const list: Subtask[] = Array.isArray(data) ? data : data.data || [];
        // Fetch individual tasks for each subtask
        const enriched = await Promise.all(
          list.map(async (st) => {
            try {
              const itRes = await fetch(`/api/tasks/hierarchy/subtasks/${st.id}/individual-tasks`);
              if (itRes.ok) {
                const itData = await itRes.json();
                return { ...st, individualTasks: Array.isArray(itData) ? itData : itData.data || [] };
              }
            } catch { /* silent */ }
            return { ...st, individualTasks: [] };
          })
        );
        setSubtasks(enriched);
      }
    } catch { /* silent */ }
  }, []);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`);
      if (res.ok) {
        const data = await res.json();
        setMembers(Array.isArray(data) ? data : data.data || data.members || []);
      }
    } catch { /* silent */ }
  }, [groupId]);

  const fetchInviteLink = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/invite`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setInviteLink(data.inviteLink || data.link || "");
      }
    } catch { /* silent */ }
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchProjects(), fetchMembers()]).finally(() => setLoading(false));
  }, [fetchProjects, fetchMembers]);

  useEffect(() => {
    if (selectedProject) {
      fetchSubtasks(selectedProject.id);
    }
  }, [selectedProject, fetchSubtasks]);

  /* ================================================================
     HANDLERS
     ================================================================ */
  const handleCreateProject = async () => {
    if (!newProjectTitle.trim() || creatingProject) return;
    setCreatingProject(true);
    try {
      const res = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newProjectTitle.trim(), groupId }),
      });
      if (res.ok) {
        showToast("Tạo dự án thành công!", "success");
        setNewProjectTitle("");
        setShowCreateProject(false);
        await fetchProjects();
      } else {
        showToast("Không thể tạo dự án", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setCreatingProject(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/projects/${projectId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã xóa dự án", "success");
        if (selectedProject?.id === projectId) {
          setSelectedProject(null);
          setSubtasks([]);
        }
        await fetchProjects();
      } else {
        showToast("Không thể xóa dự án", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
    setDeleteConfirm(null);
  };

  const handleEditProject = async () => {
    if (!editProject || !editProject.title.trim()) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/projects/${editProject.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editProject.title.trim() }),
      });
      if (res.ok) {
        showToast("Đã cập nhật dự án", "success");
        setEditProject(null);
        await fetchProjects();
        if (selectedProject?.id === editProject.id) {
          setSelectedProject((prev) => prev ? { ...prev, title: editProject.title.trim() } : prev);
        }
      } else {
        showToast("Không thể cập nhật", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  const handleDeleteGroup = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã xóa nhóm", "success");
        router.push("/dashboard");
      } else {
        showToast("Không thể xóa nhóm", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
    setDeleteConfirm(null);
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${taskId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã xóa hạng mục", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        showToast("Không thể xóa", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
    setDeleteConfirm(null);
  };

  const handleCreateIndividualTask = async () => {
    if (!selectedSubtaskForIndividual || !newIndividualTitle.trim() || creatingIndividual) return;
    setCreatingIndividual(true);
    try {
      const body: Record<string, unknown> = {
        title: newIndividualTitle.trim(),
        subtaskId: selectedSubtaskForIndividual.id,
      };
      if (newIndividualAssignee) body.assigneeId = newIndividualAssignee;

      const res = await fetch(`/api/tasks/hierarchy/subtasks/${selectedSubtaskForIndividual.id}/individual-tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        showToast("Đã tạo task cá nhân", "success");
        setNewIndividualTitle("");
        setNewIndividualAssignee("");
        setShowCreateIndividual(false);
        setSelectedSubtaskForIndividual(null);
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        showToast("Không thể tạo task", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setCreatingIndividual(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        showToast("Đã cập nhật trạng thái", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
        if (selectedIndividualTask?.id === taskId) {
          setSelectedIndividualTask((prev) => prev ? { ...prev, status: newStatus } : prev);
        }
      } else {
        showToast("Không thể cập nhật", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  const handleSubmitTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/submit`, { method: "POST" });
      if (res.ok) {
        showToast("Đã nộp bài", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        showToast("Không thể nộp", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  const handleApproveTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, { method: "POST" });
      if (res.ok) {
        showToast("Đã duyệt", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        showToast("Không thể duyệt", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  const handleRejectTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/reject`, { method: "POST" });
      if (res.ok) {
        showToast("Đã từ chối", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        showToast("Không thể từ chối", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    }
  };

  const handleEvidenceUpload = async () => {
    if (!evidenceTask || !evidenceFile) return;
    setUploadingEvidence(true);
    try {
      const formData = new FormData();
      formData.append("file", evidenceFile);
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${evidenceTask.id}/evidence`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        showToast("Đã nộp minh chứng", "success");
        setShowEvidenceModal(false);
        setEvidenceFile(null);
        setEvidenceTask(null);
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        showToast("Không thể tải lên", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setUploadingEvidence(false);
    }
  };

  const searchUsers = useCallback(async (query: string) => {
    if (!query.trim()) { setUserSearchResults([]); return; }
    setSearchingUsers(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setUserSearchResults(Array.isArray(data) ? data : data.data || []);
      }
    } catch { /* silent */ } finally {
      setSearchingUsers(false);
    }
  }, []);

  const handleAddMember = async (user: UserSearchResult) => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      if (res.ok) {
        showToast(`Đã thêm ${user.username}`, "success");
        setUserSearchQuery("");
        setUserSearchResults([]);
        fetchMembers();
      } else {
        const err = await res.text();
        showToast(err || "Không thể thêm thành viên", "error");
      }
    } catch {
      showToast("Lỗi khi thêm thành viên", "error");
    }
  };

  const copyInviteLink = () => {
    if (!inviteLink) return;
    navigator.clipboard.writeText(inviteLink);
    showToast("Đã sao chép link", "success");
  };

  const toggleSubtask = (id: string) => {
    setExpandedSubtasks((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  /* ── Drag & Drop handlers ──────────────────────────── */
  const handleDragStart = (taskId: string, fromStatus: string) => {
    setDragItem({ taskId, fromStatus });
  };

  const handleDragOver = (e: React.DragEvent, status: string) => {
    e.preventDefault();
    setDragOverStatus(status);
  };

  const handleDragLeave = () => {
    setDragOverStatus(null);
  };

  const handleDrop = async (toStatus: string) => {
    setDragOverStatus(null);
    if (!dragItem || dragItem.fromStatus === toStatus) {
      setDragItem(null);
      return;
    }
    await handleStatusChange(dragItem.taskId, toStatus);
    setDragItem(null);
  };

  /* ── Touch Drag (mobile) ───────────────────────────── */
  const touchDragRef = useRef<{ taskId: string; fromStatus: string; el: HTMLElement; startX: number; startY: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent, taskId: string, fromStatus: string) => {
    const touch = e.touches[0];
    if (!touch) return;
    const el = e.currentTarget as HTMLElement;
    touchDragRef.current = { taskId, fromStatus, el, startX: touch.clientX, startY: touch.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchDragRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchDragRef.current.startX;
    const dy = touch.clientY - touchDragRef.current.startY;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      touchDragRef.current.el.classList.add("pbv-dragging");
    }
  };

  const handleTouchEnd = async (e: React.TouchEvent) => {
    if (!touchDragRef.current) return;
    touchDragRef.current.el.classList.remove("pbv-dragging");
    const touch = e.changedTouches[0];
    if (!touch) { touchDragRef.current = null; return; }
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const dropZone = el?.closest("[data-status-zone]") as HTMLElement | null;
    if (dropZone) {
      const toStatus = dropZone.dataset.statusZone!;
      if (toStatus !== touchDragRef.current.fromStatus) {
        await handleStatusChange(touchDragRef.current.taskId, toStatus);
      }
    }
    touchDragRef.current = null;
  };

  /* ================================================================
     RENDER HELPERS
     ================================================================ */
  const getStatusInfo = (status: string) => STATUS_CONFIG[status] ?? { label: status, color: "#6B7280", bg: "#F3F4F6", icon: "📋" };
  const getPriorityInfo = (priority: string) => PRIORITY_CONFIG[priority] ?? { label: priority, color: "#6B7280", bg: "#F3F4F6" };

  const getAllIndividualTasks = (): IndividualTask[] => {
    return subtasks.flatMap((st) => (st.individualTasks || []).map((it) => ({ ...it, subtaskId: st.id })));
  };

  const getTasksByStatus = (status: string): IndividualTask[] => {
    return getAllIndividualTasks().filter((t) => t.status === status);
  };

  const canChangeStatus = (task: IndividualTask) => {
    return isOwner || task.assigneeId === currentUserId;
  };

  /* ================================================================
     SKELETON LOADER
     ================================================================ */
  const SkeletonCard = () => (
    <div style={{ padding: 16, borderRadius: T.radius, marginBottom: 8 }}>
      <div className="pbv-skeleton" style={{ height: 14, width: "80%", borderRadius: 4, marginBottom: 8 }} />
      <div className="pbv-skeleton" style={{ height: 10, width: "50%", borderRadius: 4 }} />
    </div>
  );

  /* ================================================================
     STATUS BADGE
     ================================================================ */
  const StatusBadge = ({ status, size = "sm" }: { status: string; size?: "sm" | "md" }) => {
    const info = getStatusInfo(status);
    const px = size === "sm" ? "6px 10px" : "8px 14px";
    const fs = size === "sm" ? 11 : 12;
    return (
      <span style={{
        display: "inline-flex", alignItems: "center", gap: 4,
        padding: px, borderRadius: 20, fontSize: fs, fontWeight: 600,
        color: info.color, background: info.bg, whiteSpace: "nowrap",
      }}>
        <span style={{ fontSize: fs }}>{info.icon}</span> {info.label}
      </span>
    );
  };

  /* ================================================================
     PRIORITY BADGE
     ================================================================ */
  const PriorityBadge = ({ priority }: { priority?: string }) => {
    if (!priority) return null;
    const info = getPriorityInfo(priority);
    return (
      <span style={{
        display: "inline-flex", alignItems: "center",
        padding: "3px 8px", borderRadius: 12, fontSize: 10, fontWeight: 600,
        color: info.color, background: info.bg,
      }}>
        {info.label}
      </span>
    );
  };

  /* ================================================================
     AVATAR
     ================================================================ */
  const Avatar = ({ name, size = 28, color }: { name?: string; size?: number; color?: string }) => (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: color || T.primary, color: "#fff",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.4, fontWeight: 700, flexShrink: 0,
    }}>
      {(name || "U").charAt(0).toUpperCase()}
    </div>
  );

  /* ================================================================
     MODAL BACKDROP
     ================================================================ */
  const ModalBackdrop = ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)",
        backdropFilter: "blur(4px)", display: "flex", alignItems: "center",
        justifyContent: "center", zIndex: 1000, padding: 16,
        animation: "pbv-fadeIn 0.2s ease",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "pbv-scaleIn 0.2s ease", width: "100%", maxWidth: 480 }}
      >
        {children}
      </div>
    </div>
  );

  /* ================================================================
     TASK CARD (Kanban)
     ================================================================ */
  const TaskCard = ({ task }: { task: IndividualTask }) => {
    const assignee = members.find((m) => m.userId === task.assigneeId);
    const parentSubtask = subtasks.find((st) => st.id === task.subtaskId);

    return (
      <div
        className="pbv-card"
        draggable={canChangeStatus(task)}
        onDragStart={() => handleDragStart(task.id, task.status)}
        onTouchStart={(e) => canChangeStatus(task) && handleTouchStart(e, task.id, task.status)}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => { setSelectedIndividualTask(task); setShowDetailPanel(true); }}
        style={{
          background: T.surface, borderRadius: T.radius, padding: "14px 16px",
          marginBottom: 8, cursor: canChangeStatus(task) ? "grab" : "pointer",
          border: `1px solid ${T.borderLight}`, boxShadow: T.shadow,
          animation: "pbv-fadeIn 0.3s ease",
        }}
      >
        {/* Parent subtask label */}
        {parentSubtask && (
          <div style={{
            fontSize: 10, color: T.textMuted, fontWeight: 500, marginBottom: 6,
            display: "flex", alignItems: "center", gap: 4,
          }}>
            <Icons.Folder /> {parentSubtask.title}
          </div>
        )}

        {/* Title */}
        <div style={{ fontSize: 13, fontWeight: 600, color: T.text, marginBottom: 8, lineHeight: 1.4 }}>
          {task.title}
        </div>

        {/* Meta row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <PriorityBadge priority={task.priority} />
            {task.requiresEvidence && (
              <span style={{
                fontSize: 10, color: T.accent, background: "#F5F3FF",
                padding: "2px 6px", borderRadius: 8, fontWeight: 500,
              }}>
                📎 Cần MC
              </span>
            )}
          </div>

          {assignee && (
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Avatar name={assignee.username} size={22} color={T.accent} />
              <span style={{ fontSize: 11, color: T.textSecondary, fontWeight: 500 }}>
                {assignee.username}
              </span>
            </div>
          )}
        </div>

        {/* Evidence indicator */}
        {task.evidenceUrl && (
          <div style={{
            marginTop: 8, display: "flex", alignItems: "center", gap: 4,
            fontSize: 10, color: T.success, fontWeight: 500,
          }}>
            <Icons.Check /> Đã nộp minh chứng
          </div>
        )}
      </div>
    );
  };

  /* ================================================================
     KANBAN COLUMN
     ================================================================ */
  const KanbanColumn = ({ status, tasks }: { status: string; tasks: IndividualTask[] }) => {
    const info = getStatusInfo(status);
    const isDragOver = dragOverStatus === status;

    return (
      <div
        data-status-zone={status}
        onDragOver={(e) => handleDragOver(e, status)}
        onDragLeave={handleDragLeave}
        onDrop={() => handleDrop(status)}
        className={isDragOver ? "pbv-drag-over" : ""}
        style={{
          flex: "1 1 280px", minWidth: 260, maxWidth: 360,
          background: isDragOver ? T.primaryLight : "#F8FAFC",
          borderRadius: T.radiusLg, padding: 12,
          border: `2px dashed ${isDragOver ? T.primary : "transparent"}`,
          transition: T.transition,
        }}
      >
        {/* Column header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 12, padding: "8px 12px", borderRadius: T.radiusSm,
          background: info.bg,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 14 }}>{info.icon}</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: info.color }}>{info.label}</span>
          </div>
          <span style={{
            background: info.color, color: "#fff", fontSize: 11, fontWeight: 700,
            padding: "2px 8px", borderRadius: 10, minWidth: 20, textAlign: "center",
          }}>
            {tasks.length}
          </span>
        </div>

        {/* Task cards */}
        <div className="pbv-scroll" style={{ maxHeight: "calc(100vh - 320px)", overflowY: "auto", paddingRight: 2 }}>
          {tasks.length === 0 ? (
            <div style={{
              padding: 24, textAlign: "center", color: T.textMuted,
              fontSize: 12, fontStyle: "italic",
            }}>
              Kéo thả task vào đây
            </div>
          ) : (
            tasks.map((task) => <TaskCard key={task.id} task={task} />)
          )}
        </div>
      </div>
    );
  };

  /* ================================================================
     LOADING STATE
     ================================================================ */
  if (loading) {
    return (
      <div style={{ padding: 32, maxWidth: 1200, margin: "0 auto" }}>
        <div className="pbv-skeleton" style={{ height: 28, width: 200, borderRadius: 8, marginBottom: 24 }} />
        <div style={{ display: "flex", gap: 16 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ flex: 1 }}>
              <SkeletonCard /><SkeletonCard /><SkeletonCard />
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ================================================================
     PROJECT LIST VIEW (no project selected)
     ================================================================ */
  if (!selectedProject) {
    return (
      <div style={{ padding: "24px 24px 80px", maxWidth: 960, margin: "0 auto", animation: "pbv-fadeIn 0.3s ease" }}>
        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 28, flexWrap: "wrap", gap: 12,
        }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: T.text, margin: 0, letterSpacing: -0.5 }}>
              {groupName}
            </h1>
            <p style={{ fontSize: 13, color: T.textMuted, margin: "4px 0 0", fontWeight: 500 }}>
              {projects.length} dự án · {members.length} thành viên
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {isOwner && (
              <>
                <button className="pbv-btn" onClick={() => { setShowInviteModal(true); fetchInviteLink(); }}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: T.radiusSm, background: T.surface, color: T.text, fontSize: 13, fontWeight: 600, border: `1px solid ${T.border}` }}>
                  <Icons.Users /> Mời
                </button>
                <button className="pbv-btn" onClick={() => setDeleteConfirm({ type: "group", title: groupName })}
                  style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: T.radiusSm, background: T.dangerLight, color: T.danger, fontSize: 13, fontWeight: 600, border: "none" }}>
                  <Icons.Trash /> Xóa nhóm
                </button>
              </>
            )}
          </div>
        </div>

        {/* Members bar */}
        <div style={{
          display: "flex", alignItems: "center", gap: 8, marginBottom: 24,
          padding: "12px 16px", background: T.surface, borderRadius: T.radius,
          border: `1px solid ${T.borderLight}`, overflowX: "auto",
        }}>
          <span style={{ fontSize: 12, color: T.textMuted, fontWeight: 600, whiteSpace: "nowrap" }}>Thành viên:</span>
          <div style={{ display: "flex", gap: -4 }}>
            {members.slice(0, 8).map((m, i) => (
              <div key={m.id} title={m.username || "User"} style={{ marginLeft: i > 0 ? -6 : 0 }}>
                <Avatar name={m.username} size={30} color={["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981"][i % 5]} />
              </div>
            ))}
            {members.length > 8 && (
              <div style={{
                width: 30, height: 30, borderRadius: "50%", background: T.borderLight,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 700, color: T.textSecondary, marginLeft: -6,
              }}>
                +{members.length - 8}
              </div>
            )}
          </div>
        </div>

        {/* Projects grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
          {projects.map((project, idx) => (
            <div
              key={project.id}
              className="pbv-card"
              onClick={() => setSelectedProject(project)}
              style={{
                background: T.surface, borderRadius: T.radiusLg, padding: 20,
                cursor: "pointer", border: `1px solid ${T.borderLight}`,
                boxShadow: T.shadow, animation: `pbv-fadeIn 0.3s ease ${idx * 0.05}s both`,
                position: "relative",
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: T.radius, marginBottom: 14,
                background: `linear-gradient(135deg, ${["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#3B82F6"][idx % 6]}20, ${["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#3B82F6"][idx % 6]}40)`,
                display: "flex", alignItems: "center", justifyContent: "center",
                color: ["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#3B82F6"][idx % 6],
              }}>
                <Icons.Folder />
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: T.text, margin: "0 0 6px", lineHeight: 1.3 }}>
                {project.title}
              </h3>
              <p style={{ fontSize: 12, color: T.textMuted, margin: 0 }}>
                {project.createdAt ? new Date(project.createdAt).toLocaleDateString("vi-VN") : ""}
              </p>

              {/* Action buttons */}
              {isOwner && (
                <div style={{ position: "absolute", top: 12, right: 12, display: "flex", gap: 4 }}
                  onClick={(e) => e.stopPropagation()}>
                  <button className="pbv-btn" onClick={() => setEditProject({ id: project.id, title: project.title })}
                    style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textSecondary }}>
                    <Icons.Edit />
                  </button>
                  <button className="pbv-btn" onClick={() => setDeleteConfirm({ type: "project", id: project.id, title: project.title })}
                    style={{ padding: 6, borderRadius: 6, background: T.dangerLight, color: T.danger }}>
                    <Icons.Trash />
                  </button>
                </div>
              )}
            </div>
          ))}

          {/* Create project card */}
          {isOwner && (
            <div
              className="pbv-card"
              onClick={() => setShowCreateProject(true)}
              style={{
                background: T.primaryLight, borderRadius: T.radiusLg, padding: 20,
                cursor: "pointer", border: `2px dashed ${T.primary}40`,
                display: "flex", flexDirection: "column", alignItems: "center",
                justifyContent: "center", minHeight: 140, gap: 8,
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: "50%", background: `${T.primary}20`,
                display: "flex", alignItems: "center", justifyContent: "center", color: T.primary,
              }}>
                <Icons.Plus />
              </div>
              <span style={{ fontSize: 13, fontWeight: 600, color: T.primary }}>Tạo dự án mới</span>
            </div>
          )}
        </div>

        {projects.length === 0 && !isOwner && (
          <div style={{
            textAlign: "center", padding: 48, color: T.textMuted,
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📂</div>
            <p style={{ fontSize: 15, fontWeight: 600 }}>Chưa có dự án nào</p>
            <p style={{ fontSize: 13 }}>Nhóm này chưa có dự án. Liên hệ trưởng nhóm để tạo.</p>
          </div>
        )}

        {/* Modals rendered at end */}
        {renderModals()}
      </div>
    );
  }

  /* ================================================================
     KANBAN BOARD VIEW (project selected)
     ================================================================ */
  const statusColumns: string[] = ["PENDING", "IN_PROGRESS", "REVIEW", "COMPLETED"];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: T.bg, animation: "pbv-fadeIn 0.3s ease" }}>
      {/* Top bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "16px 24px", background: T.surface,
        borderBottom: `1px solid ${T.borderLight}`, flexWrap: "wrap", gap: 8,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="pbv-btn" onClick={() => { setSelectedProject(null); setSubtasks([]); }}
            style={{ padding: 8, borderRadius: T.radiusSm, background: T.surfaceHover, color: T.textSecondary }}>
            <Icons.ArrowLeft />
          </button>
          <div>
            <div style={{ fontSize: 11, color: T.textMuted, fontWeight: 500 }}>{groupName}</div>
            <h2 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: 0, letterSpacing: -0.3 }}>
              {selectedProject.title}
            </h2>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {isOwner && (
            <>
              <button className="pbv-btn" onClick={() => setShowCreateSubtask(true)}
                style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "8px 16px",
                  borderRadius: T.radiusSm, background: T.primary, color: "#fff",
                  fontSize: 13, fontWeight: 600,
                }}>
                <Icons.Plus /> Hạng mục
              </button>
              <button className="pbv-btn" onClick={() => { setShowInviteModal(true); fetchInviteLink(); }}
                style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "8px 16px",
                  borderRadius: T.radiusSm, background: T.surface, color: T.text,
                  fontSize: 13, fontWeight: 600, border: `1px solid ${T.border}`,
                }}>
                <Icons.Users /> Mời
              </button>
            </>
          )}
        </div>
      </div>

      {/* Subtask accordion + Kanban area */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Left sidebar: Subtasks list */}
        <div className="pbv-scroll" style={{
          width: 280, minWidth: 240, borderRight: `1px solid ${T.borderLight}`,
          background: T.surface, overflowY: "auto", padding: "16px 12px",
          flexShrink: 0,
        }}>
          <div style={{
            fontSize: 11, fontWeight: 700, color: T.textMuted, textTransform: "uppercase",
            letterSpacing: 1, marginBottom: 12, padding: "0 8px",
          }}>
            Hạng mục ({subtasks.length})
          </div>

          {subtasks.length === 0 ? (
            <div style={{ padding: 16, textAlign: "center", color: T.textMuted, fontSize: 12 }}>
              Chưa có hạng mục nào
            </div>
          ) : (
            subtasks.map((st) => {
              const isExpanded = expandedSubtasks.has(st.id);
              const taskCount = st.individualTasks?.length || 0;
              const completedCount = st.individualTasks?.filter((t) => t.status === "COMPLETED").length || 0;

              return (
                <div key={st.id} style={{ marginBottom: 4 }}>
                  {/* Subtask header */}
                  <div
                    onClick={() => toggleSubtask(st.id)}
                    style={{
                      display: "flex", alignItems: "center", gap: 8,
                      padding: "10px 8px", borderRadius: T.radiusSm, cursor: "pointer",
                      background: isExpanded ? T.primaryLight : "transparent",
                      transition: T.transition,
                    }}
                  >
                    <span style={{ transition: "transform 0.2s", transform: isExpanded ? "rotate(90deg)" : "none", color: T.textMuted }}>
                      <Icons.ChevronRight />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 13, fontWeight: 600, color: T.text,
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      }}>
                        {st.title}
                      </div>
                      <div style={{ fontSize: 11, color: T.textMuted, marginTop: 2 }}>
                        {completedCount}/{taskCount} hoàn thành
                      </div>
                    </div>

                    {/* Progress dot */}
                    {taskCount > 0 && (
                      <div style={{
                        width: 8, height: 8, borderRadius: "50%",
                        background: completedCount === taskCount ? T.success : completedCount > 0 ? T.warning : T.border,
                      }} />
                    )}
                  </div>

                  {/* Expanded: subtask actions */}
                  {isExpanded && (
                    <div style={{ padding: "4px 8px 8px 28px", animation: "pbv-fadeIn 0.2s ease" }}>
                      {isOwner && (
                        <div style={{ display: "flex", gap: 4, marginBottom: 4 }}>
                          <button className="pbv-btn" onClick={() => {
                            setSelectedSubtaskForIndividual(st);
                            setShowCreateIndividual(true);
                          }}
                            style={{ fontSize: 11, color: T.primary, background: "none", padding: "4px 0", fontWeight: 600 }}>
                            + Thêm task cá nhân
                          </button>
                          <span style={{ flex: 1 }} />
                          <button className="pbv-btn" onClick={() => setDeleteConfirm({ type: "task", id: st.id, title: st.title })}
                            style={{ padding: 4, background: "none", color: T.danger }}>
                            <Icons.Trash />
                          </button>
                        </div>
                      )}
                      {/* Individual task list under subtask */}
                      {(st.individualTasks || []).map((it) => (
                        <div
                          key={it.id}
                          onClick={() => { setSelectedIndividualTask(it); setShowDetailPanel(true); }}
                          style={{
                            padding: "6px 8px", marginBottom: 2, borderRadius: 6,
                            fontSize: 12, color: T.textSecondary, cursor: "pointer",
                            display: "flex", alignItems: "center", gap: 6,
                            background: selectedIndividualTask?.id === it.id ? T.primaryLight : "transparent",
                            transition: T.transition,
                          }}
                        >
                          <span style={{
                            width: 6, height: 6, borderRadius: "50%",
                            background: getStatusInfo(it.status).color, flexShrink: 0,
                          }} />
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                            {it.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right: Kanban board */}
        <div className="pbv-scroll" style={{
          flex: 1, overflowX: "auto", overflowY: "auto", padding: 20,
        }}>
          <div style={{
            display: "flex", gap: 16, minWidth: statusColumns.length * 290,
          }}>
            {statusColumns.map((status) => (
              <KanbanColumn key={status} status={status} tasks={getTasksByStatus(status)} />
            ))}
          </div>
        </div>
      </div>

      {/* Detail side panel */}
      {showDetailPanel && selectedIndividualTask && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 900,
          display: "flex", justifyContent: "flex-end",
        }}>
          <div onClick={() => setShowDetailPanel(false)}
            style={{ flex: 1, background: "rgba(15,23,42,0.3)", backdropFilter: "blur(2px)" }} />
          <div className="pbv-scroll" style={{
            width: 420, maxWidth: "90vw", background: T.surface,
            boxShadow: T.shadowXl, overflowY: "auto",
            animation: "pbv-slideUp 0.25s ease",
            padding: 24, display: "flex", flexDirection: "column", gap: 20,
          }}>
            {/* Panel header */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
              <div style={{ flex: 1 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: "0 0 8px", lineHeight: 1.3 }}>
                  {selectedIndividualTask.title}
                </h3>
                <StatusBadge status={selectedIndividualTask.status} size="md" />
              </div>
              <button className="pbv-btn" onClick={() => setShowDetailPanel(false)}
                style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textMuted }}>
                <Icons.Close />
              </button>
            </div>

            {/* Description */}
            {selectedIndividualTask.description && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, textTransform: "uppercase", marginBottom: 6 }}>
                  Mô tả
                </div>
                <p style={{ fontSize: 13, color: T.textSecondary, lineHeight: 1.6, margin: 0 }}>
                  {selectedIndividualTask.description}
                </p>
              </div>
            )}

            {/* Assignee */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, textTransform: "uppercase", marginBottom: 6 }}>
                Người thực hiện
              </div>
              {(() => {
                const assignee = members.find((m) => m.userId === selectedIndividualTask.assigneeId);
                return assignee ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Avatar name={assignee.username} size={32} color={T.accent} />
                    <span style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{assignee.username}</span>
                  </div>
                ) : (
                  <span style={{ fontSize: 13, color: T.textMuted, fontStyle: "italic" }}>Chưa phân công</span>
                );
              })()}
            </div>

            {/* Priority */}
            {selectedIndividualTask.priority && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, textTransform: "uppercase", marginBottom: 6 }}>
                  Mức ưu tiên
                </div>
                <PriorityBadge priority={selectedIndividualTask.priority} />
              </div>
            )}

            {/* Evidence section */}
            {selectedIndividualTask.requiresEvidence && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, textTransform: "uppercase", marginBottom: 6 }}>
                  Minh chứng
                </div>
                {selectedIndividualTask.evidenceUrl ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <img
                      src={selectedIndividualTask.evidenceUrl}
                      alt="Evidence"
                      onClick={() => setLightboxImage(selectedIndividualTask.evidenceUrl!)}
                      style={{
                        width: "100%", maxHeight: 200, objectFit: "cover",
                        borderRadius: T.radiusSm, cursor: "zoom-in",
                        border: `1px solid ${T.borderLight}`,
                      }}
                    />
                    <span style={{ fontSize: 11, color: T.success, fontWeight: 500 }}>✅ Đã nộp minh chứng</span>
                  </div>
                ) : (
                  <button className="pbv-btn" onClick={() => {
                    setEvidenceTask(selectedIndividualTask);
                    setShowEvidenceModal(true);
                  }}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "8px 16px", borderRadius: T.radiusSm,
                      background: T.primaryLight, color: T.primary,
                      fontSize: 13, fontWeight: 600,
                    }}>
                    <Icons.Upload /> Nộp minh chứng
                  </button>
                )}
              </div>
            )}

            {/* Status change actions */}
            {canChangeStatus(selectedIndividualTask) && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, textTransform: "uppercase", marginBottom: 8 }}>
                  Thao tác
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {selectedIndividualTask.status === "PENDING" && (
                    <button className="pbv-btn" onClick={() => handleStatusChange(selectedIndividualTask.id, "IN_PROGRESS")}
                      style={{ padding: "8px 14px", borderRadius: T.radiusSm, background: T.info, color: "#fff", fontSize: 12, fontWeight: 600 }}>
                      🔄 Bắt đầu
                    </button>
                  )}
                  {selectedIndividualTask.status === "IN_PROGRESS" && (
                    <button className="pbv-btn" onClick={() => handleSubmitTask(selectedIndividualTask.id)}
                      style={{ padding: "8px 14px", borderRadius: T.radiusSm, background: T.accent, color: "#fff", fontSize: 12, fontWeight: 600 }}>
                      📤 Nộp bài
                    </button>
                  )}
                  {selectedIndividualTask.status === "REVIEW" && isOwner && (
                    <>
                      <button className="pbv-btn" onClick={() => handleApproveTask(selectedIndividualTask.id)}
                        style={{ padding: "8px 14px", borderRadius: T.radiusSm, background: T.success, color: "#fff", fontSize: 12, fontWeight: 600 }}>
                        ✅ Duyệt
                      </button>
                      <button className="pbv-btn" onClick={() => handleRejectTask(selectedIndividualTask.id)}
                        style={{ padding: "8px 14px", borderRadius: T.radiusSm, background: T.danger, color: "#fff", fontSize: 12, fontWeight: 600 }}>
                        ❌ Từ chối
                      </button>
                    </>
                  )}
                  {selectedIndividualTask.status === "REJECTED" && (
                    <button className="pbv-btn" onClick={() => handleStatusChange(selectedIndividualTask.id, "IN_PROGRESS")}
                      style={{ padding: "8px 14px", borderRadius: T.radiusSm, background: T.info, color: "#fff", fontSize: 12, fontWeight: 600 }}>
                      🔄 Làm lại
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Dates */}
            <div style={{ borderTop: `1px solid ${T.borderLight}`, paddingTop: 16 }}>
              <div style={{ fontSize: 11, color: T.textMuted }}>
                Tạo: {selectedIndividualTask.createdAt ? new Date(selectedIndividualTask.createdAt).toLocaleString("vi-VN") : "N/A"}
              </div>
              {selectedIndividualTask.updatedAt && (
                <div style={{ fontSize: 11, color: T.textMuted, marginTop: 4 }}>
                  Cập nhật: {new Date(selectedIndividualTask.updatedAt).toLocaleString("vi-VN")}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {renderModals()}
    </div>
  );

  /* ================================================================
     SHARED MODALS
     ================================================================ */
  function renderModals() {
    return (
      <>
        {/* Create Project Modal */}
        {showCreateProject && (
          <ModalBackdrop onClose={() => setShowCreateProject(false)}>
            <div style={{
              background: T.surface, borderRadius: T.radiusXl, padding: 28,
              boxShadow: T.shadowXl,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: 0 }}>Tạo dự án mới</h3>
                <button className="pbv-btn" onClick={() => setShowCreateProject(false)}
                  style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textMuted }}>
                  <Icons.Close />
                </button>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: T.textSecondary, marginBottom: 6 }}>
                  Tên dự án
                </label>
                <input
                  className="pbv-input"
                  type="text"
                  placeholder="Nhập tên dự án..."
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
                  autoFocus
                  style={{
                    width: "100%", padding: "12px 16px", border: `1px solid ${T.border}`,
                    borderRadius: T.radiusSm, fontSize: 14, outline: "none",
                    boxSizing: "border-box", background: T.bg,
                  }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button className="pbv-btn" onClick={() => setShowCreateProject(false)}
                  style={{ padding: "10px 18px", borderRadius: T.radiusSm, background: T.surfaceHover, color: T.textSecondary, fontSize: 13, fontWeight: 600 }}>
                  Hủy
                </button>
                <button className="pbv-btn" onClick={handleCreateProject}
                  disabled={!newProjectTitle.trim() || creatingProject}
                  style={{
                    padding: "10px 18px", borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                    background: newProjectTitle.trim() ? T.primary : T.border,
                    color: "#fff", opacity: creatingProject ? 0.7 : 1,
                  }}>
                  {creatingProject ? "Đang tạo..." : "Tạo dự án"}
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* Create Subtask Modal */}
        {showCreateSubtask && selectedProject && (
          <CreateSubtaskModal
            groupTaskId={selectedProject.id}
            onClose={() => setShowCreateSubtask(false)}
            onSuccess={() => {
              showToast("Đã tạo hạng mục mới", "success");
              if (selectedProject) fetchSubtasks(selectedProject.id);
            }}
          />
        )}

        {/* Create Individual Task Modal */}
        {showCreateIndividual && selectedSubtaskForIndividual && (
          <ModalBackdrop onClose={() => { setShowCreateIndividual(false); setSelectedSubtaskForIndividual(null); }}>
            <div style={{
              background: T.surface, borderRadius: T.radiusXl, padding: 28,
              boxShadow: T.shadowXl,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: 0 }}>Tạo task cá nhân</h3>
                  <p style={{ fontSize: 12, color: T.textMuted, margin: "4px 0 0" }}>
                    Trong: {selectedSubtaskForIndividual.title}
                  </p>
                </div>
                <button className="pbv-btn" onClick={() => { setShowCreateIndividual(false); setSelectedSubtaskForIndividual(null); }}
                  style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textMuted }}>
                  <Icons.Close />
                </button>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: T.textSecondary, marginBottom: 6 }}>
                  Tiêu đề
                </label>
                <input
                  className="pbv-input"
                  type="text"
                  placeholder="Nhập tiêu đề task..."
                  value={newIndividualTitle}
                  onChange={(e) => setNewIndividualTitle(e.target.value)}
                  autoFocus
                  style={{
                    width: "100%", padding: "12px 16px", border: `1px solid ${T.border}`,
                    borderRadius: T.radiusSm, fontSize: 14, outline: "none",
                    boxSizing: "border-box", background: T.bg,
                  }}
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: T.textSecondary, marginBottom: 6 }}>
                  Giao cho
                </label>
                <select
                  value={newIndividualAssignee}
                  onChange={(e) => setNewIndividualAssignee(e.target.value)}
                  style={{
                    width: "100%", padding: "12px 16px", border: `1px solid ${T.border}`,
                    borderRadius: T.radiusSm, fontSize: 14, outline: "none",
                    boxSizing: "border-box", background: T.bg, cursor: "pointer",
                  }}
                >
                  <option value="">-- Chọn thành viên --</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>{m.username || m.userId}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button className="pbv-btn" onClick={() => { setShowCreateIndividual(false); setSelectedSubtaskForIndividual(null); }}
                  style={{ padding: "10px 18px", borderRadius: T.radiusSm, background: T.surfaceHover, color: T.textSecondary, fontSize: 13, fontWeight: 600 }}>
                  Hủy
                </button>
                <button className="pbv-btn" onClick={handleCreateIndividualTask}
                  disabled={!newIndividualTitle.trim() || creatingIndividual}
                  style={{
                    padding: "10px 18px", borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                    background: newIndividualTitle.trim() ? T.primary : T.border,
                    color: "#fff", opacity: creatingIndividual ? 0.7 : 1,
                  }}>
                  {creatingIndividual ? "Đang tạo..." : "Tạo task"}
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* Evidence Upload Modal */}
        {showEvidenceModal && evidenceTask && (
          <ModalBackdrop onClose={() => { setShowEvidenceModal(false); setEvidenceFile(null); }}>
            <div style={{
              background: T.surface, borderRadius: T.radiusXl, padding: 28,
              boxShadow: T.shadowXl,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: 0 }}>Nộp minh chứng</h3>
                <button className="pbv-btn" onClick={() => { setShowEvidenceModal(false); setEvidenceFile(null); }}
                  style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textMuted }}>
                  <Icons.Close />
                </button>
              </div>

              <p style={{ fontSize: 13, color: T.textSecondary, marginBottom: 16 }}>
                Task: <strong>{evidenceTask.title}</strong>
              </p>

              {/* File drop zone */}
              <label style={{
                display: "flex", flexDirection: "column", alignItems: "center",
                justifyContent: "center", padding: 32, borderRadius: T.radius,
                border: `2px dashed ${evidenceFile ? T.success : T.border}`,
                background: evidenceFile ? T.successLight : T.bg,
                cursor: "pointer", transition: T.transition, marginBottom: 20,
              }}>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                  style={{ display: "none" }}
                />
                {evidenceFile ? (
                  <>
                    <Icons.Check />
                    <span style={{ fontSize: 13, color: T.success, fontWeight: 600, marginTop: 8 }}>
                      {evidenceFile.name}
                    </span>
                    <span style={{ fontSize: 11, color: T.textMuted, marginTop: 4 }}>
                      {(evidenceFile.size / 1024).toFixed(1)} KB
                    </span>
                  </>
                ) : (
                  <>
                    <Icons.Upload />
                    <span style={{ fontSize: 13, color: T.textSecondary, fontWeight: 500, marginTop: 8 }}>
                      Chọn hoặc kéo thả file
                    </span>
                    <span style={{ fontSize: 11, color: T.textMuted, marginTop: 4 }}>
                      Hỗ trợ: Hình ảnh, PDF
                    </span>
                  </>
                )}
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button className="pbv-btn" onClick={() => { setShowEvidenceModal(false); setEvidenceFile(null); }}
                  style={{ padding: "10px 18px", borderRadius: T.radiusSm, background: T.surfaceHover, color: T.textSecondary, fontSize: 13, fontWeight: 600 }}>
                  Hủy
                </button>
                <button className="pbv-btn" onClick={handleEvidenceUpload}
                  disabled={!evidenceFile || uploadingEvidence}
                  style={{
                    padding: "10px 18px", borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                    background: evidenceFile ? T.primary : T.border,
                    color: "#fff", opacity: uploadingEvidence ? 0.7 : 1,
                  }}>
                  {uploadingEvidence ? "Đang tải..." : "Nộp minh chứng"}
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* Invite Modal */}
        {showInviteModal && (
          <ModalBackdrop onClose={() => setShowInviteModal(false)}>
            <div style={{
              background: T.surface, borderRadius: T.radiusXl, padding: 28,
              boxShadow: T.shadowXl, maxWidth: 520,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: 0 }}>Mời thành viên</h3>
                <button className="pbv-btn" onClick={() => setShowInviteModal(false)}
                  style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textMuted }}>
                  <Icons.Close />
                </button>
              </div>

              {/* Search */}
              <div style={{ marginBottom: 24, paddingBottom: 24, borderBottom: `1px solid ${T.borderLight}` }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: T.textSecondary, marginBottom: 8 }}>
                  Tìm theo username
                </label>
                <div style={{ position: "relative" }}>
                  <div style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: T.textMuted }}>
                    <Icons.Search />
                  </div>
                  <input
                    className="pbv-input"
                    type="text"
                    placeholder="Nhập username..."
                    value={userSearchQuery}
                    onChange={(e) => {
                      setUserSearchQuery(e.target.value);
                      if (e.target.value.trim()) searchUsers(e.target.value);
                      else setUserSearchResults([]);
                    }}
                    style={{
                      width: "100%", padding: "10px 14px 10px 38px",
                      border: `1px solid ${T.border}`, borderRadius: T.radiusSm,
                      fontSize: 13, outline: "none", boxSizing: "border-box", background: T.bg,
                    }}
                  />
                  {searchingUsers && (
                    <div style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)" }}>
                      <div className="pbv-spinner" style={{ width: 16, height: 16 }} />
                    </div>
                  )}
                </div>

                {userSearchResults.length > 0 && (
                  <div className="pbv-scroll" style={{
                    marginTop: 8, maxHeight: 180, overflowY: "auto",
                    border: `1px solid ${T.borderLight}`, borderRadius: T.radiusSm,
                  }}>
                    {userSearchResults.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => handleAddMember(user)}
                        style={{
                          padding: "10px 12px", cursor: "pointer",
                          borderBottom: `1px solid ${T.borderLight}`,
                          display: "flex", alignItems: "center", gap: 10,
                          transition: T.transition,
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceHover)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = T.surface)}
                      >
                        <Avatar name={user.username} size={32} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{user.username}</div>
                          {user.email && <div style={{ fontSize: 11, color: T.textMuted }}>{user.email}</div>}
                        </div>
                        <span style={{
                          padding: "4px 12px", background: T.primary, color: "#fff",
                          borderRadius: 6, fontSize: 11, fontWeight: 600,
                        }}>
                          Thêm
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Invite link */}
              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: T.textSecondary, marginBottom: 8 }}>
                  Hoặc chia sẻ link mời
                </label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    readOnly
                    value={inviteLink}
                    style={{
                      flex: 1, padding: "10px 14px", border: `1px solid ${T.border}`,
                      borderRadius: T.radiusSm, fontSize: 13, outline: "none",
                      background: T.bg, color: T.textSecondary,
                    }}
                  />
                  <button className="pbv-btn" onClick={copyInviteLink}
                    style={{
                      display: "flex", alignItems: "center", gap: 6,
                      padding: "10px 16px", background: T.primary, color: "#fff",
                      borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                    }}>
                    <Icons.Copy /> Copy
                  </button>
                </div>
                <p style={{ fontSize: 11, color: T.textMuted, margin: "8px 0 0" }}>
                  Link có hiệu lực trong 7 ngày
                </p>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* Delete Confirmation */}
        {deleteConfirm && (
          <ModalBackdrop onClose={() => setDeleteConfirm(null)}>
            <div style={{
              background: T.surface, borderRadius: T.radiusXl, padding: 28,
              boxShadow: T.shadowXl, maxWidth: 400,
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: "50%", background: T.dangerLight,
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 16px", color: T.danger, fontSize: 20,
              }}>
                <Icons.Trash />
              </div>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: "0 0 8px", textAlign: "center" }}>
                Xác nhận xóa
              </h3>
              <p style={{ fontSize: 13, color: T.textSecondary, textAlign: "center", lineHeight: 1.6, margin: "0 0 24px" }}>
                Bạn có chắc muốn xóa {deleteConfirm.type === "group" ? "nhóm" : deleteConfirm.type === "project" ? "dự án" : "hạng mục"}{" "}
                <strong style={{ color: T.text }}>{deleteConfirm.title}</strong>?
                {deleteConfirm.type === "group" && " Tất cả dự án và công việc sẽ bị xóa."}
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="pbv-btn" onClick={() => setDeleteConfirm(null)}
                  style={{ flex: 1, padding: "10px 18px", borderRadius: T.radiusSm, background: T.surfaceHover, color: T.textSecondary, fontSize: 13, fontWeight: 600 }}>
                  Hủy
                </button>
                <button className="pbv-btn" onClick={() => {
                  if (deleteConfirm.type === "group") handleDeleteGroup();
                  else if (deleteConfirm.type === "project" && deleteConfirm.id) handleDeleteProject(deleteConfirm.id);
                  else if (deleteConfirm.type === "task" && deleteConfirm.id) handleDeleteTask(deleteConfirm.id);
                }}
                  style={{
                    flex: 1, padding: "10px 18px", borderRadius: T.radiusSm,
                    background: T.danger, color: "#fff", fontSize: 13, fontWeight: 600,
                  }}>
                  Xóa
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* Edit Project Modal */}
        {editProject && (
          <ModalBackdrop onClose={() => setEditProject(null)}>
            <div style={{
              background: T.surface, borderRadius: T.radiusXl, padding: 28,
              boxShadow: T.shadowXl,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <h3 style={{ fontSize: 17, fontWeight: 800, color: T.text, margin: 0 }}>Đổi tên dự án</h3>
                <button className="pbv-btn" onClick={() => setEditProject(null)}
                  style={{ padding: 6, borderRadius: 6, background: T.surfaceHover, color: T.textMuted }}>
                  <Icons.Close />
                </button>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: T.textSecondary, marginBottom: 6 }}>
                  Tên dự án
                </label>
                <input
                  className="pbv-input"
                  type="text"
                  value={editProject.title}
                  onChange={(e) => setEditProject({ ...editProject, title: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && handleEditProject()}
                  autoFocus
                  style={{
                    width: "100%", padding: "12px 16px", border: `1px solid ${T.border}`,
                    borderRadius: T.radiusSm, fontSize: 14, outline: "none",
                    boxSizing: "border-box", background: T.bg,
                  }}
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button className="pbv-btn" onClick={() => setEditProject(null)}
                  style={{ padding: "10px 18px", borderRadius: T.radiusSm, background: T.surfaceHover, color: T.textSecondary, fontSize: 13, fontWeight: 600 }}>
                  Hủy
                </button>
                <button className="pbv-btn" onClick={handleEditProject}
                  disabled={!editProject.title.trim()}
                  style={{
                    padding: "10px 18px", borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                    background: editProject.title.trim() ? T.primary : T.border,
                    color: "#fff",
                  }}>
                  Lưu
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* Toast */}
        {toast && (
          <div style={{
            position: "fixed", bottom: 24, right: 24, zIndex: 2000,
            padding: "12px 20px", borderRadius: T.radius,
            background: toast.type === "success" ? T.success : toast.type === "error" ? T.danger : T.primary,
            color: "#fff", fontSize: 13, fontWeight: 600,
            boxShadow: T.shadowMd, animation: "pbv-toast 0.3s ease",
            display: "flex", alignItems: "center", gap: 8,
          }}>
            {toast.type === "success" ? "✅" : toast.type === "error" ? "❌" : "ℹ️"} {toast.message}
          </div>
        )}

        {/* Image Lightbox */}
        {lightboxImage && (
          <div
            onClick={() => setLightboxImage(null)}
            style={{
              position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
              display: "flex", alignItems: "center", justifyContent: "center",
              zIndex: 3000, cursor: "zoom-out", animation: "pbv-fadeIn 0.2s ease",
            }}
          >
            <button className="pbv-btn" onClick={() => setLightboxImage(null)}
              style={{
                position: "absolute", top: 16, right: 16,
                background: "rgba(255,255,255,0.15)", borderRadius: "50%",
                width: 40, height: 40, display: "flex", alignItems: "center",
                justifyContent: "center", color: "#fff",
              }}>
              <Icons.Close />
            </button>
            <img
              src={lightboxImage}
              alt="Evidence"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: "90vw", maxHeight: "90vh", objectFit: "contain",
                borderRadius: T.radius, boxShadow: T.shadowXl, cursor: "default",
              }}
            />
          </div>
        )}
      </>
    );
  }
}