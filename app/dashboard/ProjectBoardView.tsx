"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CreateSubtaskModal from "./CreateSubtaskModal";
import ProjectProposalsDrawer from "./ProjectProposalsDrawer";
import ProjectStatsModal from "./ProjectStatsModal";
import { NotificationBell } from "../components/NotificationBell";
import { ChatPanel } from "../components/ChatPanel";
import { ThemeLocaleControls, useThemeLocale } from "../components/ThemeLocaleContext";
import InviteMemberModal from "./InviteMemberModal";
import ImportTasksModal from "./ImportTasksModal";
import {
  getRealtimeEventType,
  isBoardRealtimeType,
  TMS_REALTIME_EVENT,
} from "@/lib/hooks/useNotificationSocket";

/* ================================================================
   SHARED SUB-COMPONENTS (must be outside main component to avoid
   re-creation on every render, which causes input focus loss)
   ================================================================ */
const ModalBackdrop = ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
  <div onClick={onClose} style={{
    position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)",
    backdropFilter: "blur(4px)", display: "flex", alignItems: "center",
    justifyContent: "center", zIndex: 1000, padding: 16, animation: "pbv-fadeIn 0.2s ease",
  }}>
    <div onClick={(e) => e.stopPropagation()} style={{ animation: "pbv-scaleIn 0.2s ease", width: "100%", maxWidth: 480 }}>
      {children}
    </div>
  </div>
);

/* ================================================================
   TYPES
   ================================================================ */
interface Project {
  id: string;
  title: string;
  groupId: string;
  startDate?: string | null;
  dueDate?: string | null;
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
  status: string; // computed from executionStatus
  executionStatus?: string;
  priority?: string;
  requiresEvidence?: boolean;
  startDate?: string | null;
  dueDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  members?: SubtaskMember[];
  individualTasks?: IndividualTask[];
}
interface IndividualTask {
  id: string;
  title: string;
  description?: string;
  status: string; // computed: todo | processing | review | done
  executionStatus?: string;
  approvalStatus?: string;
  priority?: string;
  assigneeId?: string; // computed from assignedTo
  assignedTo?: string;
  assigneeName?: string;
  assignedToUsername?: string; // ✅ Add for badge tooltip
  subtaskId?: string; // computed from parentTaskId
  parentTaskId?: string;
  requiresEvidence?: boolean;
  hasEvidence?: boolean;
  evidenceUrl?: string;
  evidenceSubmittedAt?: string;
  startDate?: string | null;
  dueDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  badge?: { // ✅ Add badge field for pending_assignment & assignment_failed
    text: string;
    color: string;
    icon: string;
    tooltip: string;
  } | null;
  unassignedEntries?: Array<{
    id: string;
    reason: string;
    previousAssigneeId: string;
    createdAt: string;
  }>;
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
   DESIGN TOKENS
   ================================================================ */
const T = {
  bg: "var(--tms-bg)",
  surface: "var(--tms-surface)",
  surfaceHover: "var(--tms-surface-muted)",
  primary: "var(--tms-primary)",
  primaryLight: "var(--tms-primary-soft)",
  primaryDark: "var(--tms-primary-text)",
  accent: "var(--tms-primary-text)",
  success: "var(--tms-success)",
  successLight: "var(--tms-success-soft)",
  warning: "var(--tms-warning)",
  warningLight: "var(--tms-warning-soft)",
  danger: "var(--tms-danger)",
  dangerLight: "var(--tms-danger-soft)",
  info: "var(--tms-info)",
  infoLight: "var(--tms-info-soft)",
  text: "var(--tms-text)",
  textSecondary: "var(--tms-text-secondary)",
  textMuted: "var(--tms-text-muted)",
  border: "var(--tms-border)",
  borderLight: "var(--tms-border)",
  shadow: "var(--tms-shadow-sm)",
  shadowMd: "var(--tms-shadow-md)",
  shadowLg: "var(--tms-shadow-lg)",
  radius: 10,
  radiusSm: 8,
  radiusLg: 12,
  transition: "all 150ms cubic-bezier(0.4, 0, 0.2, 1)",
};

const STATUS_COLS: string[] = ["todo", "processing", "review", "done"];

const STATUS_CONFIG: Record<string, { label: string; labelEn: string; color: string; bg: string; icon: string; accent: string }> = {
  todo: { label: "Chờ xử lý", labelEn: "To Do", color: "var(--tms-text-secondary)", bg: "var(--tms-surface-muted)", icon: "○", accent: "#64748B" },
  processing: { label: "Đang thực hiện", labelEn: "In Progress", color: "var(--tms-info-text)", bg: "var(--tms-info-soft)", icon: "◐", accent: "#2563EB" },
  review: { label: "Chờ duyệt", labelEn: "Pending Review", color: "var(--tms-warning-text)", bg: "var(--tms-warning-soft)", icon: "◉", accent: "#D97706" },
  done: { label: "Hoàn thành", labelEn: "Completed", color: "var(--tms-success-text)", bg: "var(--tms-success-soft)", icon: "✓", accent: "#059669" },
  rejected: { label: "Từ chối", labelEn: "Rejected", color: "var(--tms-danger-text)", bg: "var(--tms-danger-soft)", icon: "✕", accent: "#E11D48" },
  CANCELLED: { label: "Đã hủy", labelEn: "Cancelled", color: "var(--tms-text-muted)", bg: "var(--tms-surface-muted)", icon: "—", accent: "#64748B" },
};

const PRIORITY_CONFIG: Record<string, { label: string; labelEn: string; color: string; bg: string }> = {
  LOW: { label: "Thấp", labelEn: "Low", color: "var(--tms-success-text)", bg: "var(--tms-success-soft)" },
  MEDIUM: { label: "Trung bình", labelEn: "Medium", color: "var(--tms-warning-text)", bg: "var(--tms-warning-soft)" },
  HIGH: { label: "Cao", labelEn: "High", color: "var(--tms-danger-text)", bg: "var(--tms-danger-soft)" },
  URGENT: { label: "Khẩn cấp", labelEn: "Urgent", color: "var(--tms-danger-text)", bg: "var(--tms-danger-soft)" },
};

/* ================================================================
   INLINE ICONS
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
  ChevronLeft: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>,
  ChevronRight: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>,
  Folder: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /></svg>,
  Search: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>,
  Settings: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" /></svg>,
  Image: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>,
  Sidebar: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></svg>,
  Play: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polygon points="6 4 20 12 6 20 6 4" /></svg>,
  Send: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13" /><path d="M22 2L15 22l-4-9-9-4 20-7z" /></svg>,
  Paperclip: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" /></svg>,
  AlertTriangle: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>,
  Chart: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>,
  Lightbulb: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" /></svg>,
  Calendar: () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>,
};

/* ================================================================
   GLOBAL CSS
   ================================================================ */
const GLOBAL_CSS = `
@keyframes pbv-fadeIn { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: translateY(0) } }
@keyframes pbv-scaleIn { from { opacity: 0; transform: scale(0.95) } to { opacity: 1; transform: scale(1) } }
@keyframes pbv-slideRight { from { opacity: 0; transform: translateX(100%) } to { opacity: 1; transform: translateX(0) } }
@keyframes pbv-shimmer { 0% { background-position: -200% 0 } 100% { background-position: 200% 0 } }
@keyframes pbv-toast { from { transform: translateY(100%); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
@keyframes pbv-cardMove { 
  0% { opacity: 0.7; transform: scale(0.98); }
  100% { opacity: 1; transform: scale(1); }
}

.pbv-card { 
  transition: border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
  content-visibility: auto;
  contain-intrinsic-size: auto 104px;
}
.pbv-board-dragging .pbv-card {
  content-visibility: visible;
}
.pbv-card:hover { border-color: var(--tms-border-strong) !important; box-shadow: var(--tms-shadow-md) !important; transform: translateY(-2px); }
.pbv-board-dragging .pbv-card:hover { transform: none; }
@media (hover: none) and (pointer: coarse) {
  .pbv-card:hover { border-color: ${T.borderLight} !important; box-shadow: ${T.shadow} !important; transform: none; }
  .pbv-project-item:hover { background: transparent; }
  .pbv-btn:active { transform: scale(0.98); }
}
.pbv-filter-strip { scrollbar-width: none; -ms-overflow-style: none; }
.pbv-filter-strip::-webkit-scrollbar { display: none; }
.pbv-outline-btn:hover { background: var(--tms-surface-subtle) !important; border-color: var(--tms-border-strong) !important; color: var(--tms-text) !important; }
.pbv-card-moving { animation: pbv-cardMove 0.3s ease; }
.pbv-btn { transition: ${T.transition}; cursor: pointer; border: none; outline: none; font-family: inherit; }
.pbv-btn:active { transform: scale(0.97); }
.pbv-input { transition: border-color 0.15s ease; }
.pbv-input:focus { border-color: ${T.primary} !important; box-shadow: 0 0 0 3px ${T.primaryLight} !important; }
.pbv-drag-over { background: ${T.primaryLight} !important; border-color: ${T.primary} !important; }
.pbv-skeleton { background: linear-gradient(90deg, var(--tms-surface-muted) 25%, var(--tms-border) 50%, var(--tms-surface-muted) 75%); background-size: 200% 100%; animation: pbv-shimmer 1.5s infinite; }

.pbv-scroll::-webkit-scrollbar { width: 4px; height: 4px; }
.pbv-scroll::-webkit-scrollbar-track { background: transparent; }
.pbv-scroll::-webkit-scrollbar-thumb { background: ${T.border}; border-radius: 4px; }
.pbv-scroll::-webkit-scrollbar-thumb:hover { background: ${T.textMuted}; }

.pbv-dragging { opacity: 0.7; transform: rotate(2deg) scale(1.02); z-index: 100; }

.pbv-project-item { cursor: pointer; transition: ${T.transition}; }
.pbv-project-item:hover { background: ${T.surfaceHover}; }
`;

/* ================================================================
   PROPS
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
  const { locale, t } = useThemeLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkProjectId = searchParams.get("projectId");
  const deepLinkSubtaskId = searchParams.get("subtaskId");
  const deepLinkTaskId = searchParams.get("taskId");
  const deepLinkNonce = searchParams.get("_dl");
  const deepLinkProjectIdRef = useRef<string | null>(deepLinkProjectId);
  deepLinkProjectIdRef.current = deepLinkProjectId;
  const projectsRef = useRef<Project[]>([]);
  const selectedProjectIdRef = useRef<string | null>(null);
  const handledDeepLinkRef = useRef<string | null>(null);
  const deepLinkRefreshRef = useRef<{ key: string; done: boolean } | null>(null);
  const loadedSubtasksProjectIdRef = useRef<string | null>(null);
  const [deepLinkSyncTick, setDeepLinkSyncTick] = useState(0);

  // ── Data ─────────────────────────────────────────────
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  projectsRef.current = projects;
  selectedProjectIdRef.current = selectedProject?.id ?? null;

  // ── UI ───────────────────────────────────────────────
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState("");
  const [newProjectStartDate, setNewProjectStartDate] = useState("");
  const [newProjectDueDate, setNewProjectDueDate] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [showCreateSubtask, setShowCreateSubtask] = useState(false);
  const [showProposalsDrawer, setShowProposalsDrawer] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [pendingProposalsCount, setPendingProposalsCount] = useState(0);
  const [showCreateIndividual, setShowCreateIndividual] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedSubtaskForIndividual, setSelectedSubtaskForIndividual] = useState<Subtask | null>(null);
  const [newIndividualTitle, setNewIndividualTitle] = useState("");
  const [newIndividualAssignee, setNewIndividualAssignee] = useState("");
  const [newIndividualStartDate, setNewIndividualStartDate] = useState("");
  const [newIndividualDueDate, setNewIndividualDueDate] = useState("");
  const [creatingIndividual, setCreatingIndividual] = useState(false);
  const [updatingDueDate, setUpdatingDueDate] = useState(false);
  const [filterSubtaskId, setFilterSubtaskId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [columnVisibleLimits, setColumnVisibleLimits] = useState<Record<string, number>>({});
  const [loadingEvidenceId, setLoadingEvidenceId] = useState<string | null>(null);
  const evidenceCacheRef = useRef<Map<string, string>>(new Map());
  const isFetchingSubtasksRef = useRef(false);
  const lastBoardSignatureRef = useRef<string>("");
  const lastMembersSignatureRef = useRef<string>("");
  const lastProjectsSignatureRef = useRef<string>("");
  const [showSidebar, setShowSidebar] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  // ── Detail panel (slide-in from right) ───────────────
  const [selectedIndividualTask, setSelectedIndividualTask] = useState<IndividualTask | null>(null);
  const [showDetailPanel, setShowDetailPanel] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);
  const [showReassignBox, setShowReassignBox] = useState(false);
  const [reassignTargetId, setReassignTargetId] = useState("");
  const [submittingReassign, setSubmittingReassign] = useState(false);

  // ── Evidence ─────────────────────────────────────────
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [evidenceTask, setEvidenceTask] = useState<IndividualTask | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // ── Invite ───────────────────────────────────────────
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteModalTab, setInviteModalTab] = useState<"members" | "username">("username");
  const [inviteLink, setInviteLink] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState<UserSearchResult[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  // ── Delete / Leave ───────────────────────────────────
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "group" | "project" | "task" | "leave"; id?: string; title?: string } | null>(null);
  const [editProject, setEditProject] = useState<{ id: string; title: string } | null>(null);

  // ── Toast ────────────────────────────────────────────
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [showGroupSettings, setShowGroupSettings] = useState(false);

  // ── Drag & Drop ──────────────────────────────────────
  // CRITICAL: dragItem must be a ref, NOT state. Using state would cause a re-render
  // on dragStart, which re-creates the TaskCard component (defined inside this component),
  // causing React to unmount/remount the DOM element and cancel the browser's native drag.
  const dragItemRef = useRef<{ taskId: string; fromStatus: string } | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);

  // ── Mobile Kanban Tab & Touch Drag ──────────────────
  const [activeMobileTab, setActiveMobileTab] = useState<string>("todo");
  const [hoverDropZone, setHoverDropZone] = useState<string | null>(null);
  const [touchDragging, setTouchDragging] = useState(false);
  const tabButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const columnRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const toastTimeout = useRef<NodeJS.Timeout>();

  /* ── Detect mobile & tablet (iPad Portrait/Landscape) ──*/
  useEffect(() => {
    let prevCompact: boolean | null = null;
    const check = () => {
      const w = window.innerWidth;
      const mobile = w <= 768;
      const tablet = w > 768 && w <= 1024;
      setIsMobile(mobile);
      setIsTablet(tablet);
      const isCompact = mobile || tablet;
      if (prevCompact === null) {
        setShowSidebar(!isCompact);
      } else if (isCompact && !prevCompact) {
        setShowSidebar(false);
      } else if (!isCompact && prevCompact) {
        setShowSidebar(true);
      }
      prevCompact = isCompact;
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  /* ── Inject CSS ───────────────────────────────────────*/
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

  /* ── Toast helper ─────────────────────────────────────*/
  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "info") => {
    if (toastTimeout.current) clearTimeout(toastTimeout.current);
    setToast({ message, type });
    toastTimeout.current = setTimeout(() => setToast(null), 3500);
  }, []);

  /* ================================================================
     DATA FETCHING
     ================================================================ */
  const fetchProjects = useCallback(async (): Promise<Project[]> => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`);
      if (res.ok) {
        const data = await res.json();
        const list: Project[] = Array.isArray(data) ? data : data.data || [];
        projectsRef.current = list;
        let projectsSig = "";
        try { projectsSig = JSON.stringify(list); } catch { projectsSig = String(Math.random()); }
        if (projectsSig !== lastProjectsSignatureRef.current) {
          lastProjectsSignatureRef.current = projectsSig;
          setProjects(list);
        }
        setSelectedProject((prev) => {
          if (list.length === 0) return null;
          const targetId = deepLinkProjectIdRef.current;
          if (targetId) {
            const matched = list.find((p) => p.id === targetId);
            if (matched) {
              return prev?.id === matched.id && prev?.title === matched.title ? prev : matched;
            }
          }
          if (prev) {
            const current = list.find((p) => p.id === prev.id);
            if (current) {
              return prev.title === current.title ? prev : current;
            }
          }
          return list[0] ?? null;
        });
        return list;
      }
    } catch { /* silent */ }
    return projectsRef.current;
  }, [groupId]);

  const normalizeSubtasksTree = useCallback((rawList: Subtask[]): Subtask[] => {
    return rawList.map((st) => {
      const normalizedSt = { ...st, status: st.executionStatus || st.status || "todo" };
      const rawTasks: IndividualTask[] = Array.isArray(st.individualTasks) ? st.individualTasks : [];
      const normalizedTasks = rawTasks.map((item) => {
        const execStatus = item.executionStatus || item.status || "todo";
        const approval = item.approvalStatus || null;
        let displayStatus = execStatus;
        let badge = null;

        if (execStatus === "pending_assignment") {
          displayStatus = "todo";
          badge = {
            text: "Chờ chấp nhận",
            color: "#F59E0B",
            icon: "⏳",
            tooltip: `Đang chờ ${item.assignedToUsername || "staff"} chấp nhận lời mời tham gia nhóm`,
          };
        } else if (execStatus === "assignment_failed") {
          displayStatus = "todo";
          badge = {
            text: "Giao thất bại",
            color: "#EF4444",
            icon: "×",
            tooltip: `Không thể giao cho ${item.assignedToUsername || "staff"} (từ chối lời mời hoặc lời mời hết hạn)`,
          };
        } else if (execStatus === "done" && approval === "pending") {
          displayStatus = "review";
        } else if (execStatus === "done" && approval === "approved") {
          displayStatus = "done";
        } else if (approval === "rejected") {
          displayStatus = "processing";
        }

        const cachedEvidence = evidenceCacheRef.current.get(item.id);
        const resolvedEvidenceUrl = item.evidenceUrl || cachedEvidence || undefined;
        const hasEv = Boolean(item.hasEvidence || resolvedEvidenceUrl);

        return {
          ...item,
          status: displayStatus,
          executionStatus: execStatus,
          approvalStatus: approval || undefined,
          badge,
          hasEvidence: hasEv,
          evidenceUrl: resolvedEvidenceUrl,
          assigneeId: item.assignedTo || item.assigneeId,
          subtaskId: item.parentTaskId || item.subtaskId || st.id,
        } as IndividualTask;
      });
      return { ...normalizedSt, individualTasks: normalizedTasks };
    });
  }, []);

  const computeBoardSignature = (list: Subtask[]): string => {
    const parts: string[] = [];
    for (const st of list) {
      parts.push(`S:${st.id}:${st.title}:${st.status}:${st.updatedAt || ""}`);
      const items = st.individualTasks || [];
      for (const it of items) {
        parts.push(
          `T:${it.id}:${it.title}:${it.status}:${it.executionStatus || ""}:${it.approvalStatus || ""}:${it.assigneeId || ""}:${it.startDate || ""}:${it.dueDate || ""}:${it.hasEvidence ? 1 : 0}:${it.unassignedEntries?.length || 0}:${it.updatedAt || ""}`,
        );
      }
    }
    return parts.join("|");
  };

  const fetchSubtasks = useCallback(async (projectId: string, opts?: { silentPoll?: boolean }): Promise<Subtask[]> => {
    if (opts?.silentPoll && isFetchingSubtasksRef.current) {
      return [];
    }
    isFetchingSubtasksRef.current = true;
    try {
      const treeRes = await fetch(`/api/tasks/hierarchy/group-tasks/${projectId}/tree?slim=1`, {
        cache: "no-store",
      });
      if (treeRes.ok) {
        const treeData = await treeRes.json();
        const rawSubtasks: Subtask[] = Array.isArray(treeData?.subtasks)
          ? treeData.subtasks
          : Array.isArray(treeData?.data?.subtasks)
            ? treeData.data.subtasks
            : [];
        const enriched = normalizeSubtasksTree(rawSubtasks);

        if (
          !selectedProjectIdRef.current ||
          selectedProjectIdRef.current === projectId ||
          deepLinkProjectIdRef.current === projectId
        ) {
          const nextSig = computeBoardSignature(enriched);
          const unchangedOnPoll =
            Boolean(opts?.silentPoll) &&
            loadedSubtasksProjectIdRef.current === projectId &&
            lastBoardSignatureRef.current === nextSig;

          if (!unchangedOnPoll) {
            lastBoardSignatureRef.current = nextSig;
            loadedSubtasksProjectIdRef.current = projectId;
            setSubtasks(enriched);
            setSelectedIndividualTask((prev) => {
              if (!prev) return null;
              for (const st of enriched) {
                const updated = (st.individualTasks || []).find((it) => it.id === prev.id);
                if (updated) {
                  return {
                    ...updated,
                    subtaskId: st.id,
                    evidenceUrl: updated.evidenceUrl || prev.evidenceUrl,
                    hasEvidence: Boolean(updated.hasEvidence || prev.hasEvidence || prev.evidenceUrl),
                  };
                }
              }
              return prev;
            });
          }
        }
        return enriched;
      }
    } catch { /* silent */ }
    finally {
      isFetchingSubtasksRef.current = false;
    }
    return [];
  }, [normalizeSubtasksTree]);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const list: Member[] = Array.isArray(data) ? data : data.data || data.members || [];
        // Signature compare: skip setState (and re-render) when members are unchanged
        let sig = "";
        try { sig = JSON.stringify(list); } catch { sig = String(Math.random()); }
        if (sig === lastMembersSignatureRef.current) return;
        lastMembersSignatureRef.current = sig;
        setMembers(list);
      }
    } catch { /* silent */ }
  }, [groupId]);

  const fetchPendingProposalsCount = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/proposals/group/${groupId}?status=pending`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.data || [];
        setPendingProposalsCount(list.length);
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
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchProjects(), fetchMembers(), fetchPendingProposalsCount()]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [groupId, fetchProjects, fetchMembers, fetchPendingProposalsCount]);

  const selectedProjectId = selectedProject?.id ?? null;

  useEffect(() => {
    if (selectedProjectId) {
      lastBoardSignatureRef.current = "";
      setColumnVisibleLimits({});
      setSearchQuery("");
      void fetchSubtasks(selectedProjectId);
    }
  }, [selectedProjectId, fetchSubtasks]);

  /* ── On-demand lazy loader for stripped base64 evidenceUrl in Detail Panel ── */
  const activeDetailTaskId = showDetailPanel ? selectedIndividualTask?.id ?? null : null;
  const activeDetailNeedsEvidence = Boolean(
    showDetailPanel &&
      selectedIndividualTask &&
      selectedIndividualTask.hasEvidence &&
      !selectedIndividualTask.evidenceUrl,
  );

  useEffect(() => {
    if (!activeDetailTaskId || !activeDetailNeedsEvidence) return;
    const cached = evidenceCacheRef.current.get(activeDetailTaskId);
    if (cached) {
      setSelectedIndividualTask((prev) =>
        prev && prev.id === activeDetailTaskId ? { ...prev, evidenceUrl: cached, hasEvidence: true } : prev,
      );
      return;
    }

    let cancelled = false;
    setLoadingEvidenceId(activeDetailTaskId);
    void (async () => {
      try {
        const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${activeDetailTaskId}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const url: string | undefined = data?.evidenceUrl || data?.data?.evidenceUrl;
        if (url && !cancelled) {
          evidenceCacheRef.current.set(activeDetailTaskId, url);
          setSelectedIndividualTask((prev) =>
            prev && prev.id === activeDetailTaskId ? { ...prev, evidenceUrl: url, hasEvidence: true } : prev,
          );
        }
      } catch {
        /* silent */
      } finally {
        if (!cancelled) {
          setLoadingEvidenceId((cur) => (cur === activeDetailTaskId ? null : cur));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeDetailTaskId, activeDetailNeedsEvidence]);

  useEffect(() => {
    if (!deepLinkProjectId && !deepLinkSubtaskId && !deepLinkTaskId) {
      handledDeepLinkRef.current = null;
      deepLinkRefreshRef.current = null;
      return;
    }
    if (loading) return;

    const deepLinkKey = `${deepLinkProjectId || ""}:${deepLinkSubtaskId || ""}:${deepLinkTaskId || ""}:${deepLinkNonce || ""}`;
    if (handledDeepLinkRef.current === deepLinkKey) return;

    // Silent background sync once per deep-link click (NO setLoading(true), no skeleton flash)
    if (deepLinkRefreshRef.current?.key !== deepLinkKey) {
      deepLinkRefreshRef.current = { key: deepLinkKey, done: false };
      void (async () => {
        let currentProjects = projectsRef.current;
        if (
          currentProjects.length === 0 ||
          (deepLinkProjectId && !currentProjects.some((p) => p.id === deepLinkProjectId))
        ) {
          currentProjects = await fetchProjects();
        }
        const targetProj = deepLinkProjectId
          ? currentProjects.find((p) => p.id === deepLinkProjectId) ?? null
          : null;
        if (targetProj) {
          selectedProjectIdRef.current = targetProj.id;
          setSelectedProject((prev) => (prev?.id === targetProj.id ? prev : targetProj));
        }
        const projIdToRefresh =
          targetProj?.id || selectedProjectIdRef.current || currentProjects[0]?.id || null;
        if (projIdToRefresh) {
          await fetchSubtasks(projIdToRefresh);
        }
        if (deepLinkRefreshRef.current?.key === deepLinkKey) {
          deepLinkRefreshRef.current = { key: deepLinkKey, done: true };
          setDeepLinkSyncTick((n) => n + 1);
        }
      })();
      return;
    }

    if (!deepLinkRefreshRef.current.done) return;

    if (deepLinkProjectId && projects.length > 0) {
      const targetProj = projects.find((p) => p.id === deepLinkProjectId);
      if (targetProj && selectedProject?.id !== targetProj.id) {
        setSelectedProject(targetProj);
        return;
      }
    }

    if (!selectedProject) {
      handledDeepLinkRef.current = deepLinkKey;
      router.replace(`/dashboard/groups/${groupId}`, { scroll: false });
      return;
    }

    if (loadedSubtasksProjectIdRef.current !== selectedProject.id) return;

    if (deepLinkSubtaskId && subtasks.some((st) => st.id === deepLinkSubtaskId)) {
      setFilterSubtaskId(deepLinkSubtaskId);
    }

    if (deepLinkTaskId) {
      const allTasks = subtasks.flatMap((st) =>
        (st.individualTasks || []).map((it) => ({ ...it, subtaskId: st.id })),
      );
      const found = allTasks.find((t) => t.id === deepLinkTaskId);
      if (found) {
        if (!deepLinkSubtaskId) {
          setFilterSubtaskId((prev) => (prev && prev !== found.subtaskId ? null : prev));
        }
        setShowRejectBox(false);
        setRejectReason("");
        setShowReassignBox(false);
        setReassignTargetId("");
        setSelectedIndividualTask(found);
        setShowDetailPanel(true);
        setActiveMobileTab(found.status);
        const sameStatusIdx = allTasks.filter((item) => item.status === found.status).findIndex((item) => item.id === found.id);
        if (sameStatusIdx >= 40) {
          setColumnVisibleLimits((prev) => ({
            ...prev,
            [found.status]: Math.max(prev[found.status] || 40, sameStatusIdx + 20),
          }));
        }
        setTimeout(
          () =>
            document
              .querySelector(`[data-task-id="${found.id}"]`)
              ?.scrollIntoView({ behavior: "smooth", block: "center" }),
          150,
        );
      }
    }

    handledDeepLinkRef.current = deepLinkKey;
    router.replace(`/dashboard/groups/${groupId}`, { scroll: false });
  }, [
    loading,
    deepLinkSyncTick,
    subtasks,
    projects,
    selectedProject,
    deepLinkProjectId,
    deepLinkSubtaskId,
    deepLinkTaskId,
    deepLinkNonce,
    groupId,
    router,
    fetchProjects,
    fetchSubtasks,
  ]);

  /* ── Smart real-time polling (skips hidden tabs, active drags, and unchanged boards) ── */
  useEffect(() => {
    if (!selectedProjectId) return;

    const runSilentSync = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (dragItemRef.current || touchDragRef.current?.isDragging) return;
      void fetchSubtasks(selectedProjectId, { silentPoll: true });
      void fetchMembers();
      void fetchPendingProposalsCount();
    };

    const interval = setInterval(runSilentSync, 3750);
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        runSilentSync();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [selectedProjectId, fetchSubtasks, fetchMembers, fetchPendingProposalsCount]);

  /* ── Instant refresh on realtime notifications (dispatched by NotificationBell) ── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onRealtime = (evt: Event) => {
      const type = getRealtimeEventType((evt as CustomEvent).detail);
      if (!isBoardRealtimeType(type)) return;
      // Never mutate the board while a card is being dragged
      if (dragItemRef.current || touchDragRef.current?.isDragging) return;
      void fetchMembers();
      void fetchProjects();
      const pid = selectedProjectIdRef.current;
      if (pid) void fetchSubtasks(pid, { silentPoll: true });
      void fetchPendingProposalsCount();
    };
    window.addEventListener(TMS_REALTIME_EVENT, onRealtime);
    return () => window.removeEventListener(TMS_REALTIME_EVENT, onRealtime);
  }, [fetchMembers, fetchProjects, fetchSubtasks, fetchPendingProposalsCount]);

  /* ================================================================
     HANDLERS
     ================================================================ */
  const handleCreateProject = async () => {
    if (!newProjectTitle.trim() || creatingProject) return;
    if (newProjectStartDate && newProjectDueDate && newProjectDueDate < newProjectStartDate) {
      showToast("Ngày kết thúc không được nhỏ hơn ngày bắt đầu", "error");
      return;
    }
    setCreatingProject(true);
    try {
      const payload: Record<string, unknown> = { title: newProjectTitle.trim(), groupId };
      if (newProjectStartDate) payload.startDate = new Date(`${newProjectStartDate}T00:00:00`).toISOString();
      if (newProjectDueDate) payload.dueDate = new Date(`${newProjectDueDate}T23:59:59`).toISOString();
      const res = await fetch(`/api/tasks/hierarchy/group/${groupId}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        showToast("Tạo dự án thành công!", "success");
        setNewProjectTitle("");
        setNewProjectStartDate("");
        setNewProjectDueDate("");
        setShowCreateProject(false);
        await fetchProjects();
      } else {
        const err = await res.json().catch(() => null);
        showToast(err?.message || "Không thể tạo dự án", "error");
      }
    } catch { showToast("Lỗi kết nối", "error"); }
    finally { setCreatingProject(false); }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/projects/${projectId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã xóa dự án", "success");
        if (selectedProject?.id === projectId) { setSelectedProject(null); setSubtasks([]); }
        await fetchProjects();
      } else showToast("Không thể xóa dự án", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
    setDeleteConfirm(null);
  };

  const handleEditProject = async () => {
    if (!editProject || !editProject.title.trim()) return;
    try {
      const res = await fetch(`/api/tasks/hierarchy/projects/${editProject.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: editProject.title.trim() }),
      });
      if (res.ok) {
        showToast("Đã cập nhật dự án", "success");
        setEditProject(null);
        await fetchProjects();
        if (selectedProject?.id === editProject.id)
          setSelectedProject((prev) => prev ? { ...prev, title: editProject.title.trim() } : prev);
      } else showToast("Không thể cập nhật", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
  };

  const handleDeleteGroup = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}`, { method: "DELETE" });
      if (res.ok) { showToast("Đã xóa nhóm", "success"); router.push("/dashboard"); }
      else showToast("Không thể xóa nhóm", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
    setDeleteConfirm(null);
  };

  const handleLeaveGroup = async () => {
    if (!currentUserId) return;
    try {
      const res = await fetch(`/api/groups/${groupId}/members/${currentUserId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã rời nhóm. Công việc chưa hoàn tất đã bàn giao lại cho nhóm.", "success");
        router.push("/dashboard?view=groups");
      } else {
        const err = await res.json().catch(() => null);
        showToast(err?.message || "Không thể rời nhóm", "error");
      }
    } catch { showToast("Lỗi kết nối", "error"); }
    setDeleteConfirm(null);
  };

  const handleReassignTask = async (taskId: string, nextAssigneeId: string | null) => {
    setSubmittingReassign(true);
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedTo: nextAssigneeId }),
      });
      if (res.ok) {
        showToast(
          nextAssigneeId
            ? "Đã bàn giao công việc cho thành viên mới"
            : "Đã thu hồi công việc về kho chờ phân công",
          "success",
        );
        setShowReassignBox(false);
        setReassignTargetId("");
        if (selectedIndividualTask?.id === taskId) {
          setSelectedIndividualTask((prev) =>
            prev
              ? {
                  ...prev,
                  assigneeId: nextAssigneeId || undefined,
                  assignedTo: nextAssigneeId || undefined,
                  status: !prev.assigneeId && nextAssigneeId ? "todo" : prev.status,
                  unassignedEntries: nextAssigneeId ? [] : prev.unassignedEntries,
                }
              : prev,
          );
        }
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || "Không thể bàn giao công việc", "error");
      }
    } catch { showToast("Lỗi kết nối", "error"); }
    finally { setSubmittingReassign(false); }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${taskId}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Đã xóa hạng mục", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else showToast("Không thể xóa", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
    setDeleteConfirm(null);
  };

  const handleCreateIndividualTask = async () => {
    if (!selectedSubtaskForIndividual || !newIndividualTitle.trim() || creatingIndividual) return;
    if (newIndividualStartDate && newIndividualDueDate && newIndividualDueDate < newIndividualStartDate) {
      showToast("Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu", "error");
      return;
    }
    setCreatingIndividual(true);
    try {
      const body: Record<string, unknown> = { title: newIndividualTitle.trim(), subtaskId: selectedSubtaskForIndividual.id };
      if (newIndividualAssignee) body.assignedTo = newIndividualAssignee;
      if (newIndividualStartDate) body.startDate = new Date(`${newIndividualStartDate}T00:00:00`).toISOString();
      if (newIndividualDueDate) body.dueDate = new Date(`${newIndividualDueDate}T23:59:59`).toISOString();
      const res = await fetch(`/api/tasks/hierarchy/subtasks/${selectedSubtaskForIndividual.id}/individual-tasks`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (res.ok) {
        showToast("Đã tạo task cá nhân", "success");
        setNewIndividualTitle(""); setNewIndividualAssignee(""); setNewIndividualStartDate(""); setNewIndividualDueDate("");
        setShowCreateIndividual(false); setSelectedSubtaskForIndividual(null);
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        const err = await res.json().catch(() => null);
        showToast(err?.message || "Không thể tạo task", "error");
      }
    } catch { showToast("Lỗi kết nối", "error"); }
    finally { setCreatingIndividual(false); }
  };

  const handleUpdateTaskSchedule = async (
    taskId: string,
    field: "startDate" | "dueDate",
    nextDateValue: string,
  ) => {
    setUpdatingDueDate(true);
    try {
      const nextIso = nextDateValue
        ? new Date(`${nextDateValue}${field === "startDate" ? "T00:00:00" : "T23:59:59"}`).toISOString()
        : null;
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextIso }),
      });
      if (res.ok) {
        showToast(
          field === "startDate"
            ? nextIso ? "Đã cập nhật ngày bắt đầu" : "Đã xóa ngày bắt đầu"
            : nextIso ? "Đã cập nhật hạn hoàn thành" : "Đã xóa hạn hoàn thành",
          "success",
        );
        setSelectedIndividualTask((prev) =>
          prev && prev.id === taskId ? { ...prev, [field]: nextIso } : prev,
        );
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        const err = await res.json().catch(() => null);
        showToast(err?.message || "Không thể cập nhật lịch trình", "error");
      }
    } catch {
      showToast("Lỗi kết nối", "error");
    } finally {
      setUpdatingDueDate(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/status`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        showToast("Đã cập nhật trạng thái", "success");
        if (selectedProject) await fetchSubtasks(selectedProject.id);
        if (selectedIndividualTask?.id === taskId)
          setSelectedIndividualTask((prev) => prev ? { ...prev, status: newStatus } : prev);
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || "Không thể cập nhật", "error");
      }
    } catch { showToast("Lỗi kết nối", "error"); }
  };

  const handleSubmitTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/submit`, { method: "POST" });
      if (res.ok) {
        showToast("Đã nộp bài", "success");
        if (selectedIndividualTask?.id === taskId) { setSelectedIndividualTask((prev) => prev ? { ...prev, status: "review" } : prev); setShowDetailPanel(false); }
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      }
      else showToast("Không thể nộp", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
  };

  const handleApproveTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/approve`, { method: "POST" });
      if (res.ok) {
        showToast("Đã duyệt", "success");
        if (selectedIndividualTask?.id === taskId) { setSelectedIndividualTask((prev) => prev ? { ...prev, status: "done" } : prev); setShowDetailPanel(false); }
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      }
      else showToast("Không thể duyệt", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
  };

  const handleRejectTask = async (taskId: string, reasonText?: string) => {
    const feedback = (reasonText ?? rejectReason).trim();
    if (!feedback) {
      showToast("Vui lòng nhập lý do cần chỉnh sửa", "error");
      return;
    }
    setSubmittingReject(true);
    try {
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${taskId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback }),
      });
      if (res.ok) {
        showToast("Đã gửi yêu cầu chỉnh sửa", "success");
        setShowRejectBox(false);
        setRejectReason("");
        if (selectedIndividualTask?.id === taskId) {
          setSelectedIndividualTask((prev) =>
            prev ? { ...prev, status: "processing", approvalStatus: "rejected" } : prev,
          );
          setShowDetailPanel(false);
        }
        if (selectedProject) await fetchSubtasks(selectedProject.id);
      } else {
        const errData = await res.json().catch(() => null);
        showToast(errData?.message || "Không thể từ chối", "error");
      }
    } catch { showToast("Lỗi kết nối", "error"); }
    finally { setSubmittingReject(false); }
  };

  const handleEvidenceUpload = async () => {
    if (!evidenceTask || !evidenceFile) return;
    setUploadingEvidence(true);
    try {
      const formData = new FormData();
      formData.append("file", evidenceFile);
      const res = await fetch(`/api/tasks/hierarchy/individual-tasks/${evidenceTask.id}/evidence`, { method: "POST", body: formData });
      if (res.ok) {
        showToast("Đã nộp minh chứng", "success");
        evidenceCacheRef.current.delete(evidenceTask.id);
        lastBoardSignatureRef.current = "";
        setShowEvidenceModal(false); setEvidenceFile(null); setEvidenceTask(null);
        if (selectedProject) await fetchSubtasks(selectedProject.id);
        if (selectedIndividualTask?.id === evidenceTask.id) {
          setSelectedIndividualTask((prev) =>
            prev ? { ...prev, hasEvidence: true, evidenceUrl: undefined } : prev,
          );
        }
      } else showToast("Không thể tải lên", "error");
    } catch { showToast("Lỗi kết nối", "error"); }
    finally { setUploadingEvidence(false); }
  };

  const searchUsers = useCallback(async (query: string) => {
    if (!query.trim()) { setUserSearchResults([]); return; }
    setSearchingUsers(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
      if (res.ok) { const data = await res.json(); setUserSearchResults(Array.isArray(data) ? data : data.data || []); }
    } catch { /* silent */ }
    finally { setSearchingUsers(false); }
  }, []);

  const handleAddMember = async (user: UserSearchResult) => {
    try {
      const res = await fetch(`/api/invitations/send`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          groupId, 
          inviteeId: user.id, 
          inviteeName: user.username || user.email || user.id 
        }),
      });
      if (res.ok) { showToast(`Đã gửi lời mời đến ${user.username}`, "success"); setUserSearchQuery(""); setUserSearchResults([]); }
      else { const data = await res.json().catch(() => null); showToast(data?.message || "Không thể gửi lời mời", "error"); }
    } catch { showToast("Lỗi khi gửi lời mời", "error"); }
  };

  const copyInviteLink = () => {
    if (!inviteLink) return;
    navigator.clipboard.writeText(inviteLink);
    showToast("Đã sao chép link", "success");
  };

  /* ── Drag & Drop ──────────────────────────────────────*/
  const handleDragStart = (taskId: string, fromStatus: string) => { dragItemRef.current = { taskId, fromStatus }; };
  const handleDragOver = (e: React.DragEvent, status: string) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverStatus(status); };
  const handleDragLeave = () => { setDragOverStatus(null); };
  const handleSmartStatusChange = async (taskId: string, fromStatus: string, toStatus: string) => {
    lastBoardSignatureRef.current = "";
    // Optimistic UI update: move task immediately before API call
    setSubtasks((prev) =>
      prev.map((st) => ({
        ...st,
        individualTasks: (st.individualTasks || []).map((task) =>
          task.id === taskId ? { ...task, status: toStatus } : task
        ),
      }))
    );

    try {
      // Route to correct API based on target status
      if (toStatus === "review") {
        await handleSubmitTask(taskId);
      } else if (toStatus === "done") {
        if (isOwner) {
          await handleApproveTask(taskId);
        } else {
          showToast("Chỉ chủ nhóm mới có thể duyệt task", "error");
          // Revert optimistic update on permission error
          setSubtasks((prev) =>
            prev.map((st) => ({
              ...st,
              individualTasks: (st.individualTasks || []).map((task) =>
                task.id === taskId ? { ...task, status: fromStatus } : task
              ),
            }))
          );
        }
      } else {
        await handleStatusChange(taskId, toStatus);
      }
    } catch (error) {
      // Revert optimistic update on API error
      setSubtasks((prev) =>
        prev.map((st) => ({
          ...st,
          individualTasks: (st.individualTasks || []).map((task) =>
            task.id === taskId ? { ...task, status: fromStatus } : task
          ),
        }))
      );
      showToast("Lỗi khi cập nhật", "error");
    }
  };

  const handleDrop = async (toStatus: string) => {
    setDragOverStatus(null);
    const item = dragItemRef.current;
    if (!item || item.fromStatus === toStatus) { dragItemRef.current = null; return; }
    dragItemRef.current = null;
    await handleSmartStatusChange(item.taskId, item.fromStatus, toStatus);
  };

  // Touch drag — ghost element + drop zone overlay approach (same as TasksBoard)
  const touchDragRef = useRef<{
    taskId: string; fromStatus: string; startX: number; startY: number;
    isDragging: boolean; ghostEl: HTMLDivElement | null; currentZone: string | null;
  } | null>(null);

  const handleTouchStart = (e: React.TouchEvent, taskId: string, fromStatus: string) => {
    const touch = e.touches[0]; if (!touch) return;
    touchDragRef.current = {
      taskId, fromStatus, startX: touch.clientX, startY: touch.clientY,
      isDragging: false, ghostEl: null, currentZone: null,
    };
  };

  const getDropZoneAtPoint = (x: number, y: number): string | null => {
    const refs = isMobile ? tabButtonRefs : columnRefs;
    for (const status of STATUS_COLS) {
      const el = refs.current.get(status);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return status;
    }
    return null;
  };

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const state = touchDragRef.current;
    if (!state) return;
    const touch = e.touches[0]; if (!touch) return;
    const dx = Math.abs(touch.clientX - state.startX);
    const dy = Math.abs(touch.clientY - state.startY);

    if (!state.isDragging && (dx > 10 || dy > 10)) {
      state.isDragging = true;
      e.preventDefault();
      const taskEl = document.querySelector(`[data-task-id="${state.taskId}"]`) as HTMLElement;
      if (taskEl) {
        taskEl.style.opacity = "0.4";
        taskEl.style.transform = "scale(0.95)";
        const ghost = document.createElement("div");
        ghost.style.cssText = `
          position:fixed; pointer-events:none; z-index:9999;
          width:${Math.min(taskEl.offsetWidth, 200)}px; opacity:0.9;
          transform:rotate(3deg) scale(1.05); box-shadow:0 20px 50px rgba(0,0,0,0.2);
          border-radius:14px; overflow:hidden; background:var(--tms-surface, #FFFFFF); padding:8px 12px;
          border:1px solid var(--tms-primary, #4F46E5); font-size:12px; font-weight:600; color:var(--tms-text, #0F172A);
        `;
        ghost.textContent = taskEl.querySelector("[data-task-title]")?.textContent || taskEl.textContent?.slice(0, 30) || "Task";
        document.body.appendChild(ghost);
        state.ghostEl = ghost;
      }
      setTouchDragging(true);
    }

    if (state.isDragging) {
      e.preventDefault();
      if (state.ghostEl) {
        state.ghostEl.style.left = `${touch.clientX - 40}px`;
        state.ghostEl.style.top = `${touch.clientY - 30}px`;
      }
      const zone = getDropZoneAtPoint(touch.clientX, touch.clientY);
      if (zone !== state.currentZone) {
        state.currentZone = zone;
        setHoverDropZone(zone);
        setDragOverStatus(zone);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  const resetTouchDrag = useCallback(() => {
    const state = touchDragRef.current;
    if (state?.ghostEl) state.ghostEl.remove();
    if (state) {
      const taskEl = document.querySelector(`[data-task-id="${state.taskId}"]`) as HTMLElement | null;
      if (taskEl) { taskEl.style.opacity = ""; taskEl.style.transform = ""; }
    }
    touchDragRef.current = null;
    setTouchDragging(false);
    setHoverDropZone(null);
    setDragOverStatus(null);
  }, []);

  useEffect(() => {
    const cleanup = () => resetTouchDrag();
    // Defer touchend/pointerup cleanup by 1 tick so React's onTouchEnd (handleTouchEnd)
    // ALWAYS reads touchDragRef.current and fires handleSmartStatusChange before clearing.
    const deferredCleanup = () => {
      window.setTimeout(() => {
        if (touchDragRef.current) resetTouchDrag();
      }, 60);
    };
    window.addEventListener("touchend", deferredCleanup);
    window.addEventListener("touchcancel", cleanup);
    window.addEventListener("pointerup", deferredCleanup);
    window.addEventListener("pointercancel", cleanup);
    window.addEventListener("dragend", cleanup);
    window.addEventListener("blur", cleanup);
    document.addEventListener("visibilitychange", cleanup);
    return () => {
      window.removeEventListener("touchend", deferredCleanup);
      window.removeEventListener("touchcancel", cleanup);
      window.removeEventListener("pointerup", deferredCleanup);
      window.removeEventListener("pointercancel", cleanup);
      window.removeEventListener("dragend", cleanup);
      window.removeEventListener("blur", cleanup);
      document.removeEventListener("visibilitychange", cleanup);
    };
  }, [resetTouchDrag]);

  const handleTouchEnd = useCallback(async () => {
    const state = touchDragRef.current;
    if (!state) return;
    const { taskId, fromStatus, currentZone, isDragging } = state;
    resetTouchDrag();
    if (isDragging && currentZone && currentZone !== fromStatus) {
      await handleSmartStatusChange(taskId, fromStatus, currentZone);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetTouchDrag]);

  /* ================================================================
     HELPERS
     ================================================================ */
  const getStatusInfo = (s: string) => {
    const raw = STATUS_CONFIG[s];
    if (!raw) return { label: s, color: "var(--tms-text-muted)", bg: "var(--tms-surface-muted)", icon: "□", accent: "#64748B" };
    return { ...raw, label: locale === "en" ? raw.labelEn : raw.label };
  };
  const getPriorityInfo = (p: string) => {
    const raw = PRIORITY_CONFIG[p];
    if (!raw) return { label: p, color: "var(--tms-text-muted)", bg: "var(--tms-surface-muted)" };
    return { ...raw, label: locale === "en" ? raw.labelEn : raw.label };
  };
  const canChangeStatus = (task: IndividualTask) => {
    // Owner can change all tasks, members can only change their own assigned tasks
    if (isOwner) return true;
    if (!currentUserId) return false;
    return task.assigneeId === currentUserId;
  };

  const memberByIdMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of members) {
      map.set(m.userId, m);
    }
    return map;
  }, [members]);

  const subtaskByIdMap = useMemo(() => {
    const map = new Map<string, Subtask>();
    for (const st of subtasks) {
      map.set(st.id, st);
    }
    return map;
  }, [subtasks]);

  const allIndividualTasks = useMemo<IndividualTask[]>(() => {
    return subtasks.flatMap((st) =>
      (st.individualTasks || []).map((it) => (it.subtaskId === st.id ? it : { ...it, subtaskId: st.id })),
    );
  }, [subtasks]);

  const isTaskUnassigned = useCallback(
    (item: IndividualTask): boolean =>
      item.executionStatus !== "pending_assignment" &&
      !(item.assigneeId && (memberByIdMap.size === 0 || memberByIdMap.has(item.assigneeId))),
    [memberByIdMap],
  );

  const isTaskOverdue = useCallback((item: IndividualTask): boolean => {
    if (!item.dueDate || item.status === "done") return false;
    const due = new Date(item.dueDate);
    return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
  }, []);

  const unassignedTasks = useMemo<IndividualTask[]>(
    () => allIndividualTasks.filter(isTaskUnassigned),
    [allIndividualTasks, isTaskUnassigned],
  );

  const overdueTasks = useMemo<IndividualTask[]>(
    () => allIndividualTasks.filter(isTaskOverdue),
    [allIndividualTasks, isTaskOverdue],
  );

  const filteredTasks = useMemo<IndividualTask[]>(() => {
    let base = allIndividualTasks;
    if (filterSubtaskId === "__UNASSIGNED__") {
      base = unassignedTasks;
    } else if (filterSubtaskId === "__OVERDUE__") {
      base = overdueTasks;
    } else if (filterSubtaskId) {
      base = base.filter((item) => item.subtaskId === filterSubtaskId);
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;

    return base.filter((item) => {
      if (item.title.toLowerCase().includes(q)) return true;
      if (item.description && item.description.toLowerCase().includes(q)) return true;
      const assigneeName = item.assigneeId ? memberByIdMap.get(item.assigneeId)?.username : undefined;
      if (assigneeName && assigneeName.toLowerCase().includes(q)) return true;
      const parentTitle = item.subtaskId ? subtaskByIdMap.get(item.subtaskId)?.title : undefined;
      if (parentTitle && parentTitle.toLowerCase().includes(q)) return true;
      return false;
    });
  }, [allIndividualTasks, unassignedTasks, overdueTasks, filterSubtaskId, searchQuery, memberByIdMap, subtaskByIdMap]);

  const tasksByStatusMap = useMemo<Record<string, IndividualTask[]>>(() => {
    const buckets: Record<string, IndividualTask[]> = {
      todo: [],
      processing: [],
      review: [],
      done: [],
    };
    for (const item of filteredTasks) {
      const targetBucket = buckets[item.status];
      if (targetBucket) {
        targetBucket.push(item);
      } else {
        buckets[item.status] = [item];
      }
    }
    return buckets;
  }, [filteredTasks]);

  const getAllIndividualTasks = (): IndividualTask[] => allIndividualTasks;
  const getUnassignedTasks = (): IndividualTask[] => unassignedTasks;
  const getOverdueTasks = (): IndividualTask[] => overdueTasks;
  const getTasksByStatus = (status: string): IndividualTask[] => tasksByStatusMap[status] || [];

  /* ================================================================
     SUB-COMPONENTS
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

  const StatusBadge = ({ status, size = "sm" }: { status: string; size?: "sm" | "md" }) => {
    const info = getStatusInfo(status);
    return (
      <span style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        padding: size === "sm" ? "4px 9px" : "5px 12px",
        borderRadius: 999, fontSize: size === "sm" ? 11 : 12, fontWeight: 600,
        color: info.color, background: info.bg, border: `1px solid ${T.border}`, whiteSpace: "nowrap",
      }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: info.color, flexShrink: 0 }} />
        {info.label}
      </span>
    );
  };

  const PriorityBadge = ({ priority }: { priority?: string }) => {
    if (!priority) return null;
    const info = getPriorityInfo(priority);
    return (
      <span style={{
        display: "inline-flex", alignItems: "center",
        padding: "2px 8px", borderRadius: 12, fontSize: 10, fontWeight: 600,
        color: info.color, background: info.bg,
      }}>
        {info.label}
      </span>
    );
  };

  /* ── Task Card (Kanban) — rendered as inline JSX function ── */
  const renderTaskCard = (task: IndividualTask) => {
    const assignee = task.assigneeId ? memberByIdMap.get(task.assigneeId) : undefined;
    const parentSubtask = task.subtaskId ? subtaskByIdMap.get(task.subtaskId) : undefined;
    const isDraggable = canChangeStatus(task);

    return (
      <div
        key={task.id}
        data-task-id={task.id}
        className="pbv-card"
        draggable={isDraggable}
        onDragStart={(e: React.DragEvent) => {
          e.dataTransfer.setData('text/plain', task.id);
          e.dataTransfer.effectAllowed = 'move';
          handleDragStart(task.id, task.status);
        }}
        onDragEnd={() => { dragItemRef.current = null; }}
        onTouchStart={(e) => isDraggable && handleTouchStart(e, task.id, task.status)}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => { setSelectedIndividualTask(task); setShowRejectBox(false); setRejectReason(""); setShowReassignBox(false); setReassignTargetId(""); setShowDetailPanel(true); }}
        style={{
          background: T.surface, borderRadius: T.radius, padding: "12px 14px",
          marginBottom: 8, cursor: isDraggable ? "grab" : "pointer",
          border: `1px solid ${T.borderLight}`, boxShadow: T.shadow,
          userSelect: 'none',
          WebkitUserDrag: isDraggable ? 'element' : 'none',
        } as React.CSSProperties}
      >
        {/* Parent subtask label */}
        {parentSubtask && (
          <div style={{ fontSize: 10, color: T.accent, fontWeight: 600, marginBottom: 6, display: "flex", alignItems: "center", gap: 4 }}>
            <Icons.Folder /> {parentSubtask.title}
          </div>
        )}

        {/* Title */}
        <div data-task-title style={{ fontSize: 13, fontWeight: 600, color: T.text, marginBottom: 8, lineHeight: 1.4 }}>
          {task.title}
        </div>

        {/* ✅ Badge for pending_assignment / assignment_failed */}
        {task.badge && (
          <div
            title={task.badge.tooltip}
            style={{
              display: 'inline-block',
              fontSize: 10,
              padding: '3px 8px',
              borderRadius: 6,
              background: task.badge.color + '20',
              color: task.badge.color,
              fontWeight: 600,
              marginBottom: 8,
              border: `1px solid ${task.badge.color}40`,
            }}
          >
            <span aria-hidden="true" style={{ display: 'inline-flex', verticalAlign: 'middle', marginRight: 3, color: task.badge.color }}>
              {task.badge.icon === "×" ? <Icons.Close /> : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>}
            </span>{task.badge.text}
          </div>
        )}

        {/* Meta */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
            <PriorityBadge priority={task.priority} />
            {task.requiresEvidence && (
              <span style={{ fontSize: 10, color: T.primaryDark, background: T.primaryLight, border: "1px solid var(--tms-primary-border)", padding: "2px 6px", borderRadius: 6, fontWeight: 600 }}>
                {t("Minh chứng", "Evidence")}
              </span>
            )}
            {(task.startDate || task.dueDate) && (() => {
              const start = task.startDate ? new Date(task.startDate) : null;
              const due = task.dueDate ? new Date(task.dueDate) : null;
              const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
              const validDue = due && !Number.isNaN(due.getTime()) ? due : null;
              if (!validStart && !validDue) return null;
              const now = Date.now();
              const isFinished = task.status === "done";
              const overdue = Boolean(validDue && !isFinished && validDue.getTime() < now);
              const soon = Boolean(
                validDue && !isFinished && !overdue && validDue.getTime() - now <= 48 * 3600 * 1000,
              );
              const startLabel = validStart
                ? validStart.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })
                : null;
              const dueLabel = validDue
                ? validDue.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })
                : null;
              const rangeText =
                startLabel && dueLabel
                  ? `${startLabel} → ${dueLabel}`
                  : dueLabel
                    ? dueLabel
                    : `BĐ ${startLabel}`;
              const titleTip = [
                validStart ? `Bắt đầu: ${validStart.toLocaleDateString("vi-VN")}` : null,
                validDue ? `Hạn chót: ${validDue.toLocaleDateString("vi-VN")}` : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <span
                  title={titleTip}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    fontSize: 10,
                    fontWeight: 600,
                    padding: "2px 6px",
                    borderRadius: 6,
                    background: overdue ? "var(--tms-danger-soft)" : soon ? "var(--tms-warning-soft)" : "var(--tms-surface-subtle)",
                    color: overdue ? "var(--tms-danger-text)" : soon ? "var(--tms-warning-text)" : "var(--tms-text-secondary)",
                    border: `1px solid ${overdue ? "var(--tms-danger-border)" : soon ? "var(--tms-warning-border)" : "var(--tms-border)"}`,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  <Icons.Calendar />
                  {overdue ? `${t("Quá hạn", "Overdue")} · ${rangeText}` : soon ? `${t("Sắp hạn", "Due soon")} · ${rangeText}` : rangeText}
                </span>
              );
            })()}
          </div>
          {assignee ? (
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <Avatar name={assignee.username} size={20} color={T.accent} />
              <span style={{ fontSize: 11, color: T.textSecondary, fontWeight: 500 }}>{assignee.username}</span>
            </div>
          ) : !task.badge ? (
            <span
              onClick={(e) => {
                if (isOwner) {
                  e.stopPropagation();
                  setSelectedIndividualTask(task);
                  setShowRejectBox(false);
                  setRejectReason("");
                  setReassignTargetId("");
                  setShowReassignBox(true);
                  setShowDetailPanel(true);
                }
              }}
              title={
                isOwner
                  ? "Hiện đang không có người làm — bấm để đổi/giao người nhận mới"
                  : "Hiện đang không có người thực hiện"
              }
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                padding: "2px 8px",
                borderRadius: 999,
                background: "var(--tms-warning-soft)",
                color: "var(--tms-warning-text)",
                border: "1px solid var(--tms-warning-border)",
                whiteSpace: "nowrap",
                cursor: isOwner ? "pointer" : "default",
              }}
            >
              {(task.unassignedEntries && task.unassignedEntries.length > 0) || task.assigneeId
                ? isOwner
                  ? t("Trống người làm · Đổi người nhận", "Unassigned · Reassign")
                  : t("Hiện không có người làm", "No active assignee")
                : isOwner
                  ? t("Chưa phân công · Giao ngay", "Unassigned · Assign")
                  : t("Chưa phân công", "Unassigned")}
            </span>
          ) : null}
        </div>

        {(task.hasEvidence || task.evidenceUrl) && (
          <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: T.success, fontWeight: 500 }}>
            <Icons.Check /> {t("Đã nộp MC", "Evidence submitted")}
          </div>
        )}
      </div>
    );
  };

  /* ── Kanban Column — rendered as inline JSX function ── */
  const renderKanbanColumn = (status: string, tasks: IndividualTask[]) => {
    const info = getStatusInfo(status);
    const isDragOver = dragOverStatus === status;

    return (
      <div
        key={status}
        data-status-zone={status}
        onDragOver={(e) => handleDragOver(e, status)}
        onDragLeave={handleDragLeave}
        onDrop={() => handleDrop(status)}
        className={isDragOver ? "pbv-drag-over" : ""}
        style={{
          flex: 1,
          background: isDragOver ? T.primaryLight : "var(--tms-kanban-col-bg)",
          borderRadius: T.radiusLg, padding: 10,
          border: isDragOver ? `1.5px dashed ${T.primary}` : `1px solid ${T.border}`,
          borderTop: `3px solid ${info.accent}`,
          transition: T.transition,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
        }}
      >
        {/* Column header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 10, padding: "8px 10px", borderRadius: T.radiusSm,
          background: T.surface, border: `1px solid ${T.border}`,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: info.accent, flexShrink: 0 }} />
            <span style={{ fontSize: 12.5, fontWeight: 600, color: T.text }}>{info.label}</span>
          </div>
          <span style={{
            background: "var(--tms-surface-subtle)", color: T.textSecondary, fontSize: 11, fontWeight: 700,
            padding: "2px 8px", borderRadius: 999, border: `1px solid ${T.border}`,
            fontVariantNumeric: "tabular-nums",
          }}>{tasks.length}</span>
        </div>

        {/* Cards (windowed at 40 items/column by default for smooth 60fps large-board scrolling) */}
        <div
          className="pbv-scroll"
          style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingRight: 2 }}
        >
          {tasks.length === 0 ? (
            <div style={{ padding: 20, textAlign: "center", color: T.textMuted, fontSize: 11, fontStyle: "italic" }}>
              {searchQuery.trim()
                ? t("Không khớp từ khóa tìm kiếm", "No matching tasks")
                : t("Kéo thả task vào đây", "Drag & drop tasks here")}
            </div>
          ) : (
            (() => {
              const limit = columnVisibleLimits[status] || 40;
              const visibleTasks = tasks.length > limit ? tasks.slice(0, limit) : tasks;
              const remaining = tasks.length - visibleTasks.length;
              return (
                <>
                  {visibleTasks.map((task) => renderTaskCard(task))}
                  {remaining > 0 && (
                    <button
                      type="button"
                      className="pbv-btn pbv-outline-btn"
                      onClick={() =>
                        setColumnVisibleLimits((prev) => ({
                          ...prev,
                          [status]: (prev[status] || 40) + 40,
                        }))
                      }
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        marginTop: 2,
                        marginBottom: 4,
                        borderRadius: T.radiusSm,
                        background: T.surface,
                        border: `1px dashed ${T.border}`,
                        color: T.textSecondary,
                        fontSize: 11.5,
                        fontWeight: 600,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {t(
                        `Xem thêm ${Math.min(remaining, 40)} / ${remaining} công việc`,
                        `Show ${Math.min(remaining, 40)} of ${remaining} more`,
                      )}
                    </button>
                  )}
                </>
              );
            })()
          )}
        </div>
      </div>
    );
  };

  /* ================================================================
     LOADING
     ================================================================ */
  if (loading) {
    return (
      <div style={{ padding: 32, maxWidth: 1400, margin: "0 auto" }}>
        <div className="pbv-skeleton" style={{ height: 28, width: 200, borderRadius: 8, marginBottom: 24 }} />
        <div style={{ display: "flex", gap: 16 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} style={{ flex: 1 }}>
              <div className="pbv-skeleton" style={{ height: 40, borderRadius: 8, marginBottom: 12 }} />
              <div className="pbv-skeleton" style={{ height: 80, borderRadius: 8, marginBottom: 8 }} />
              <div className="pbv-skeleton" style={{ height: 80, borderRadius: 8 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ================================================================
     MAIN RENDER — Single screen layout
     ┌──────────────────────────────────────────────────────┐
     │  Header: Group Name  |  Members  |  Actions         │
     ├──────────┬───────────────────────────────────────────┤
     │ Projects │ Subtask filter chips                      │
     │ sidebar  │ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐     │
     │          │ │Pending│ │Progr │ │Review│ │Done  │     │
     │ Proj 1 ← │ │ Card │ │ Card │ │ Card │ │ Card │     │
     │ Proj 2   │ │ Card │ │      │ │      │ │      │     │
     │ + New    │ └──────┘ └──────┘ └──────┘ └──────┘     │
     └──────────┴───────────────────────────────────────────┘
     ================================================================ */
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden", background: T.bg, fontFamily: "var(--tms-font-sans, 'Be Vietnam Pro', -apple-system, system-ui, sans-serif)" }}>

      {/* ═══════ HEADER ═══════ */}
      <div style={{
        background: T.surface, borderBottom: `1px solid ${T.border}`,
        padding: isMobile ? "10px 12px" : "12px 20px", 
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "nowrap", gap: isMobile ? 6 : 12,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 6 : 12, minWidth: 0, flex: isMobile ? "1 1 auto" : "0 1 auto" }}>
          {/* Back button */}
          <button className="pbv-btn" onClick={() => router.push("/dashboard")} style={{
            padding: isMobile ? "6px 8px" : "8px 10px", 
            borderRadius: T.radiusSm, background: T.surfaceHover,
            color: T.textSecondary, fontSize: 13, fontWeight: 600, 
            display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
            border: `1px solid ${T.borderLight}`,
            flexShrink: 0,
            ...(isMobile ? { minWidth: 44, minHeight: 44 } : {}),
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            {!isMobile && <span>{t("Nhóm", "Groups")}</span>}
          </button>
          
          <div style={{
            width: isMobile ? 32 : 34, 
            height: isMobile ? 32 : 34, 
            borderRadius: T.radiusSm,
            background: T.primary,
            display: "flex", alignItems: "center", justifyContent: "center", 
            color: "#fff", fontWeight: 700, fontSize: isMobile ? 14 : 15,
            flexShrink: 0,
          }}>
            {groupName.charAt(0).toUpperCase()}
          </div>
          <div style={{ minWidth: 0, overflow: "hidden" }}>
            <h1 style={{ 
              margin: 0, 
              fontSize: isMobile ? 15 : 18, 
              fontWeight: 700, 
              color: T.text,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}>{groupName}</h1>
            {!isMobile && (
              <span style={{ fontSize: 12, color: T.textMuted }}>
                {members.length} {t("thành viên", "members")} · {projects.length} {t("dự án", "projects")}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 4 : 8, flexShrink: 0 }}>
          {/* Member avatars - Clickable to inspect/manage members */}
          {!isMobile && (
            <button
              type="button"
              className="pbv-btn"
              title="Xem danh sách thành viên nhóm"
              onClick={() => { setInviteModalTab("members"); setShowInviteModal(true); }}
              style={{ display: "flex", alignItems: "center", marginRight: 4, background: "transparent", padding: "2px 4px", borderRadius: 999 }}
            >
              {members.slice(0, 4).map((m, i) => (
                <div key={m.id} style={{ marginLeft: i > 0 ? -8 : 0, zIndex: 4 - i, border: "2px solid var(--tms-surface)", borderRadius: "50%" }}>
                  <Avatar name={m.username} size={26} color={["#0D9488", "#0284C7", "#475569", "#059669"][i % 4]} />
                </div>
              ))}
              {members.length > 4 && (
                <div title={members.slice(4).map((m) => m.username || t("Thành viên", "Member")).join(", ")} style={{
                  marginLeft: -8, width: 28, height: 28, borderRadius: "50%", border: "2px solid var(--tms-surface)", background: T.border,
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: T.textSecondary,
                }}>+{members.length - 4}</div>
              )}
            </button>
          )}

          <ThemeLocaleControls compact={isMobile} />
          <NotificationBell />
          <ChatPanel userName={members.find((m) => m.userId === currentUserId)?.username || t("Thành viên", "Member")} />

          {isOwner ? (
            <button className="pbv-btn" onClick={() => { resetTouchDrag(); setInviteModalTab("username"); setShowInviteModal(true); fetchInviteLink(); }} style={{
              padding: isMobile ? "6px 10px" : "6px 14px", 
              borderRadius: T.radiusSm, background: T.primaryLight,
              color: T.primaryDark, fontSize: 12, fontWeight: 600, 
              display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
              border: "1px solid var(--tms-primary-border)",
              ...(isMobile ? { minWidth: 44, minHeight: 44 } : {}),
            }}>
              <Icons.Users /> {!isMobile && t("Thành viên", "Members")}
            </button>
          ) : (
            <button
              className="pbv-btn pbv-outline-btn"
              onClick={() => setDeleteConfirm({ type: "leave", title: groupName })}
              title={t("Rời khỏi nhóm làm việc này", "Leave this workgroup")}
              style={{
                padding: isMobile ? "6px 10px" : "6px 12px",
                borderRadius: T.radiusSm,
                background: T.surface,
                color: T.textSecondary,
                border: `1px solid ${T.border}`,
                fontSize: 12,
                fontWeight: 600,
                ...(isMobile ? { minHeight: 40 } : {}),
              }}
            >
              {t("Rời nhóm", "Leave")}
            </button>
          )}

          {isOwner && (
            <div style={{ position: "relative" }}>
              <button className="pbv-btn" onClick={() => setShowGroupSettings(!showGroupSettings)} style={{
                padding: "6px 10px", borderRadius: T.radiusSm, background: T.surfaceHover,
                color: T.textSecondary, fontSize: 12, fontWeight: 600,
                border: `1px solid ${T.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                ...(isMobile ? { minWidth: 44, minHeight: 44 } : {}),
              }}>
                <Icons.Settings />
              </button>
              
              {showGroupSettings && (
                <>
                  <div onClick={() => setShowGroupSettings(false)} style={{
                    position: "fixed", inset: 0, zIndex: 999,
                  }} />
                  <div style={{
                    position: "absolute", right: 0, top: "calc(100% + 4px)", zIndex: 1000,
                    background: T.surface, borderRadius: T.radiusSm, boxShadow: T.shadowLg,
                    border: `1px solid ${T.border}`, minWidth: 176, overflow: "hidden",
                  }}>
                    {selectedProject && (
                      <button className="pbv-btn" onClick={() => { setShowGroupSettings(false); setEditProject({ id: selectedProject.id, title: selectedProject.title }); }} style={{
                        width: "100%", padding: isMobile ? "14px 14px" : "10px 14px", textAlign: "left", background: "none",
                        color: T.text, fontSize: 13, fontWeight: 500, display: "flex", alignItems: "center", gap: 8,
                        borderBottom: `1px solid ${T.borderLight}`,
                        ...(isMobile ? { minHeight: 48 } : {}),
                      }}>
                        <Icons.Edit /> {t("Đổi tên dự án", "Rename Project")}
                      </button>
                    )}
                    <button className="pbv-btn" onClick={() => { setShowGroupSettings(false); setDeleteConfirm({ type: "group", title: groupName }); }} style={{
                      width: "100%", padding: isMobile ? "14px 14px" : "10px 14px", textAlign: "left", background: "none",
                      color: T.danger, fontSize: 13, fontWeight: 500, display: "flex", alignItems: "center", gap: 8,
                      ...(isMobile ? { minHeight: 48 } : {}),
                    }}>
                      <Icons.Trash /> {t("Xóa nhóm", "Delete Group")}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══════ BODY: Sidebar + Main ═══════ */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden", position: "relative", minHeight: 0 }}>

        {/* ─── Backdrop for mobile/tablet overlay sidebar ─── */}
        {showSidebar && (isMobile || isTablet) && (
          <div
            onClick={() => setShowSidebar(false)}
            style={{
              position: "absolute", inset: 0, background: "rgba(15, 23, 42, 0.3)",
              zIndex: 790,
            }}
          />
        )}

        {/* ─── LEFT SIDEBAR: Projects ─── */}
        {showSidebar && (
          <div style={{
            width: 232, minWidth: 232, background: T.surface, borderRight: `1px solid ${T.border}`,
            display: "flex", flexDirection: "column", overflow: "hidden",
            position: (isMobile || isTablet) ? "absolute" : "relative",
            left: 0, top: 0, bottom: 0, zIndex: 800,
            boxShadow: (isMobile || isTablet) ? T.shadowLg : "none",
          }}>
            <div style={{
              padding: "10px 12px", borderBottom: `1px solid ${T.borderLight}`,
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6,
            }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: T.textSecondary, textTransform: "uppercase", letterSpacing: 0.5 }}>
                {t("Dự án", "Projects")} ({projects.length})
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <button className="pbv-btn" onClick={() => setShowCreateProject(true)} title="Tạo dự án mới" style={{
                  width: isMobile ? 40 : 26, height: isMobile ? 40 : 26, borderRadius: 6, background: T.primary, color: "#fff",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <Icons.Plus />
                </button>
                <button className="pbv-btn" onClick={() => setShowSidebar(false)} title="Thu gọn danh sách dự án" style={{
                  width: isMobile ? 40 : 26, height: isMobile ? 40 : 26, borderRadius: 6, background: T.surfaceHover, color: T.textSecondary,
                  display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${T.border}`,
                }}>
                  <Icons.ChevronLeft />
                </button>
              </div>
            </div>

            <div className="pbv-scroll" style={{ flex: 1, overflowY: "auto", padding: 6 }}>
              {projects.length === 0 ? (
                <div style={{ padding: 20, textAlign: "center", color: T.textMuted, fontSize: 12 }}>
                  {t("Chưa có dự án", "No projects yet")}
                </div>
              ) : (
                projects.map((p) => {
                  const isActive = selectedProject?.id === p.id;
                  const projectSubtasks = subtasks.filter(() => isActive); // only show subtask count for active
                  return (
                    <div
                      key={p.id}
                      className="pbv-project-item"
                      onClick={() => { setSelectedProject(p); setFilterSubtaskId(null); if (isMobile || isTablet) setShowSidebar(false); }}
                      style={{
                        padding: "10px 12px", borderRadius: T.radiusSm, marginBottom: 2,
                        background: isActive ? T.primaryLight : "transparent",
                        borderLeft: isActive ? `3px solid ${T.primary}` : "3px solid transparent",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }}>
                          <span style={{ color: isActive ? T.primary : T.textMuted }}><Icons.Folder /></span>
                          <span style={{
                            fontSize: 13, fontWeight: isActive ? 600 : 500,
                            color: isActive ? T.primary : T.text,
                            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                          }}>{p.title}</span>
                        </div>
                        {isOwner && isActive && (
                          <div style={{ display: "flex", gap: 2 }}>
                            <button className="pbv-btn" onClick={(e) => { e.stopPropagation(); setEditProject({ id: p.id, title: p.title }); }}
                              style={{ padding: isMobile ? 10 : 4, borderRadius: isMobile ? 8 : 4, color: T.textMuted, background: "none", ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
                              <Icons.Edit />
                            </button>
                            <button className="pbv-btn" onClick={(e) => { e.stopPropagation(); setDeleteConfirm({ type: "project", id: p.id, title: p.title }); }}
                              style={{ padding: isMobile ? 10 : 4, borderRadius: isMobile ? 8 : 4, color: T.danger, background: "none", ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
                              <Icons.Trash />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Show subtask names under active project */}
                      {isActive && subtasks.length > 0 && (
                        <div style={{ marginTop: 8, paddingLeft: 24 }}>
                          {subtasks.map((st) => (
                            <div key={st.id} style={{
                              fontSize: 11, color: T.textSecondary, padding: "3px 0",
                              display: "flex", alignItems: "center", gap: 4,
                            }}>
                              <span style={{ width: 4, height: 4, borderRadius: "50%", background: getStatusInfo(st.status).color, flexShrink: 0 }} />
                              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st.title}</span>
                              <span style={{ fontSize: 10, color: T.textMuted, flexShrink: 0 }}>({(st.individualTasks || []).length})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ─── MAIN AREA: Kanban ─── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0, height: "100%" }}>

          {selectedProject ? (
            <>
              {/* ── Toolbar: sidebar toggle + single-row filter strip + unified CTA hierarchy ── */}
              <div style={{
                padding: isMobile ? "8px 12px" : "8px 16px",
                borderBottom: `1px solid ${T.border}`,
                display: "flex", alignItems: "center", justifyContent: "space-between",
                flexWrap: isMobile ? "wrap" : "nowrap", gap: 10,
                background: T.surface,
              }}>
                {/* Left: Sidebar button (when collapsed or mobile/tablet) + Horizontal scrollable subtask filter pills */}
                <div className="pbv-filter-strip" style={{
                  display: "flex", alignItems: "center", gap: 6,
                  flexWrap: "nowrap", overflowX: "auto",
                  flex: "1 1 0", minWidth: isMobile ? "100%" : 0,
                }}>
                  {(!showSidebar || isMobile || isTablet) && (
                    <button
                      className="pbv-btn pbv-outline-btn"
                      onClick={() => setShowSidebar(!showSidebar)}
                      title={showSidebar ? "Thu gọn danh sách dự án" : "Mở danh sách dự án"}
                      style={{
                        padding: isMobile ? "8px 10px" : "5px 9px",
                        borderRadius: T.radiusSm, fontSize: 12, fontWeight: 600,
                        background: T.surface, color: T.textSecondary,
                        border: `1px solid ${T.border}`,
                        display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0,
                        ...(isMobile ? { minHeight: 38 } : {}),
                      }}
                    >
                      <Icons.Sidebar />
                      <span style={{ maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {selectedProject.title}
                      </span>
                    </button>
                  )}

                  <button className="pbv-btn" onClick={() => setFilterSubtaskId(null)} style={{
                    padding: isMobile ? "7px 12px" : "5px 11px", borderRadius: 999, fontSize: 11.5, fontWeight: 600,
                    background: !filterSubtaskId ? "#0D9488" : "var(--tms-surface-subtle)",
                    color: !filterSubtaskId ? "#FFFFFF" : T.textSecondary,
                    border: `1px solid ${!filterSubtaskId ? "#0D9488" : T.border}`,
                    whiteSpace: "nowrap", flexShrink: 0, fontVariantNumeric: "tabular-nums",
                    ...(isMobile ? { minHeight: 36 } : {}),
                  }}>
                    {t("Tất cả", "All")} · {getAllIndividualTasks().length}
                  </button>

                  {getUnassignedTasks().length > 0 && (
                    <button
                      className="pbv-btn"
                      onClick={() => setFilterSubtaskId(filterSubtaskId === "__UNASSIGNED__" ? null : "__UNASSIGNED__")}
                      title={t("Các công việc chưa có người nhận hoặc vừa thu hồi từ thành viên rời nhóm", "Unassigned or reclaimed tasks")}
                      style={{
                        padding: isMobile ? "7px 12px" : "5px 11px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 600,
                        background: filterSubtaskId === "__UNASSIGNED__" ? "#D97706" : "var(--tms-warning-soft)",
                        color: filterSubtaskId === "__UNASSIGNED__" ? "#FFFFFF" : "var(--tms-warning-text)",
                        border: `1px solid ${filterSubtaskId === "__UNASSIGNED__" ? "#D97706" : "var(--tms-warning-border)"}`,
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                        fontVariantNumeric: "tabular-nums",
                        ...(isMobile ? { minHeight: 36 } : {}),
                      }}
                    >
                      {t("Chưa phân công", "Unassigned")} · {getUnassignedTasks().length}
                    </button>
                  )}

                  {getOverdueTasks().length > 0 && (
                    <button
                      className="pbv-btn"
                      onClick={() => setFilterSubtaskId(filterSubtaskId === "__OVERDUE__" ? null : "__OVERDUE__")}
                      title={t("Các công việc đã quá hạn hoàn thành", "Overdue tasks")}
                      style={{
                        padding: isMobile ? "7px 12px" : "5px 11px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 600,
                        background: filterSubtaskId === "__OVERDUE__" ? "#DC2626" : "var(--tms-danger-soft)",
                        color: filterSubtaskId === "__OVERDUE__" ? "#FFFFFF" : "var(--tms-danger-text)",
                        border: `1px solid ${filterSubtaskId === "__OVERDUE__" ? "#DC2626" : "var(--tms-danger-border)"}`,
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                        fontVariantNumeric: "tabular-nums",
                        ...(isMobile ? { minHeight: 36 } : {}),
                      }}
                    >
                      {t("Quá hạn", "Overdue")} · {getOverdueTasks().length}
                    </button>
                  )}

                  {subtasks.map((st) => {
                    const active = filterSubtaskId === st.id;
                    return (
                      <button key={st.id} className="pbv-btn" onClick={() => setFilterSubtaskId(st.id)} style={{
                        padding: isMobile ? "7px 12px" : "5px 11px", borderRadius: 999, fontSize: 11.5, fontWeight: 600,
                        background: active ? T.primaryLight : T.surface,
                        color: active ? T.primaryDark : T.textSecondary,
                        border: `1px solid ${active ? "var(--tms-primary-border)" : T.border}`,
                        maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flexShrink: 0,
                        fontVariantNumeric: "tabular-nums",
                        ...(isMobile ? { minHeight: 36 } : {}),
                      }}>
                        {st.title} · {(st.individualTasks || []).length}
                      </button>
                    );
                  })}
                </div>

                {/* Right: Instant Search + Action buttons — Stats + Proposals (for both Owner & Staff) + Owner management CTAs */}
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, ...(isMobile ? { width: "100%", justifyContent: "flex-end", overflowX: "auto" } : {}) }}>
                  {allIndividualTasks.length > 0 && (
                    <div style={{ position: "relative", display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
                      <span style={{ position: "absolute", left: 8, color: T.textMuted, display: "inline-flex", pointerEvents: "none" }}>
                        <Icons.Search />
                      </span>
                      <input
                        type="text"
                        className="pbv-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t("Tìm task, người nhận...", "Filter tasks, assignee...")}
                        style={{
                          width: isMobile ? 132 : 168,
                          padding: isMobile ? "7px 24px 7px 28px" : "5px 24px 5px 28px",
                          borderRadius: T.radiusSm,
                          border: "1px solid var(--tms-border-strong)",
                          background: "var(--tms-input-bg)",
                          color: T.text,
                          fontSize: 12,
                          outline: "none",
                          ...(isMobile ? { minHeight: 38 } : {}),
                        }}
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          className="pbv-btn"
                          onClick={() => setSearchQuery("")}
                          title={t("Xóa bộ lọc tìm kiếm", "Clear search")}
                          style={{
                            position: "absolute",
                            right: 4,
                            padding: "2px 5px",
                            borderRadius: 4,
                            background: "transparent",
                            color: T.textMuted,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    className="pbv-btn pbv-outline-btn"
                    onClick={() => setShowStatsModal(true)}
                    title={t("Thống kê tiến độ & khối lượng công việc dự án", "Project progress & workload analytics")}
                    style={{
                      padding: isMobile ? "8px 10px" : "6px 11px",
                      borderRadius: T.radiusSm,
                      fontSize: 12,
                      fontWeight: 600,
                      background: T.surface,
                      color: "var(--tms-text-body)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      border: "1px solid var(--tms-border-strong)",
                      whiteSpace: "nowrap",
                      ...(isMobile ? { minHeight: 38 } : {}),
                    }}
                  >
                    <Icons.Chart /> {isMobile ? t("Tiến độ", "Stats") : t("Thống kê", "Analytics")}
                  </button>

                  <button
                    className={`pbv-btn ${!isOwner ? "" : "pbv-outline-btn"}`}
                    onClick={() => setShowProposalsDrawer(true)}
                    title={isOwner ? t("Xem và phê duyệt đề xuất công việc từ thành viên", "Review task proposals") : t("Đề xuất thêm công việc mới cho dự án", "Propose a new task")}
                    style={{
                      padding: isMobile ? "8px 11px" : "6px 11px",
                      borderRadius: T.radiusSm,
                      fontSize: 12,
                      fontWeight: 600,
                      background: !isOwner ? "#0D9488" : pendingProposalsCount > 0 ? T.primaryLight : T.surface,
                      color: !isOwner ? "#FFFFFF" : pendingProposalsCount > 0 ? T.primaryDark : "var(--tms-text-body)",
                      border: !isOwner
                        ? "1px solid #0D9488"
                        : pendingProposalsCount > 0
                          ? "1px solid var(--tms-primary-border)"
                          : "1px solid var(--tms-border-strong)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      whiteSpace: "nowrap",
                      ...(isMobile ? { minHeight: 38 } : {}),
                    }}
                  >
                    <Icons.Lightbulb />
                    <span>{!isOwner ? t("Đề xuất việc", "Propose Task") : t("Đề xuất", "Proposals")}</span>
                    {pendingProposalsCount > 0 && (
                      <span
                        style={{
                          padding: "1px 6px",
                          borderRadius: 999,
                          fontSize: 10.5,
                          fontWeight: 700,
                          background: !isOwner ? "rgba(255,255,255,0.22)" : "#0D9488",
                          color: "#FFFFFF",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {pendingProposalsCount}
                      </span>
                    )}
                  </button>

                  {isOwner && (
                    <>
                      <button className="pbv-btn pbv-outline-btn" onClick={() => setShowImportModal(true)} title={t("Nhập danh sách công việc từ Excel", "Import tasks from Excel")} style={{
                        padding: isMobile ? "8px 11px" : "6px 11px", borderRadius: T.radiusSm, fontSize: 12, fontWeight: 600,
                        background: T.surface, color: "var(--tms-text-body)", display: "inline-flex", alignItems: "center", gap: 5,
                        border: "1px solid var(--tms-border-strong)", whiteSpace: "nowrap",
                        ...(isMobile ? { minHeight: 38 } : {}),
                      }}>
                        <Icons.Upload /> {isMobile ? "Excel" : t("Nhập Excel", "Import Excel")}
                      </button>

                      <button
                        className={`pbv-btn ${subtasks.length > 0 ? "pbv-outline-btn" : ""}`}
                        onClick={() => setShowCreateSubtask(true)}
                        style={{
                          padding: isMobile ? "8px 11px" : "6px 12px", borderRadius: T.radiusSm, fontSize: 12, fontWeight: 600,
                          background: subtasks.length === 0 ? "#0D9488" : T.surface,
                          color: subtasks.length === 0 ? "#FFFFFF" : "var(--tms-text-body)",
                          border: subtasks.length === 0 ? "1px solid #0D9488" : "1px solid var(--tms-border-strong)",
                          display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap",
                          ...(isMobile ? { minHeight: 38 } : {}),
                        }}
                      >
                        <Icons.Plus /> {t("Task chung", "Shared Task")}
                      </button>

                      {subtasks.length > 0 && (
                        <button className="pbv-btn" onClick={() => {
                          const preselected = subtasks.find((s) => s.id === filterSubtaskId) || subtasks[0];
                          if (preselected) setSelectedSubtaskForIndividual(preselected);
                          setShowCreateIndividual(true);
                        }} style={{
                          padding: isMobile ? "8px 12px" : "6px 13px", borderRadius: T.radiusSm, fontSize: 12, fontWeight: 600,
                          background: "#0D9488", color: "#FFFFFF", border: "1px solid #0D9488",
                          display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap",
                          ...(isMobile ? { minHeight: 38 } : {}),
                        }}>
                          <Icons.Plus /> {t("Giao việc", "Assign Task")}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* ── Kanban Board ── */}
              {isMobile ? (
                <>
                  {/* Mobile tab bar */}
                  <div style={{
                    display: "flex", gap: 4, padding: "8px 12px", background: "var(--tms-surface-subtle)",
                    borderBottom: `1px solid ${T.border}`, overflowX: "auto",
                  }}>
                    {STATUS_COLS.map((status) => {
                      const info = getStatusInfo(status);
                      const count = getTasksByStatus(status).length;
                      const isActive = activeMobileTab === status;
                      const isHovered = touchDragging && hoverDropZone === status;
                      const isCurrent = touchDragRef.current?.fromStatus === status;
                      return (
                        <button
                          key={status}
                          ref={(el) => { if (el) tabButtonRefs.current.set(status, el); }}
                          onClick={() => { resetTouchDrag(); setActiveMobileTab(status); }}
                          style={{
                            flex: "1 1 0", minWidth: 0, minHeight: 48, display: "flex", flexDirection: "column", 
                            alignItems: "center", justifyContent: "center",
                            gap: 4, padding: "7px 4px", borderRadius: 9, fontWeight: 600,
                            background: isHovered && !isCurrent ? info.color : isActive ? T.surface : "transparent",
                            color: isHovered && !isCurrent ? "#fff" : isActive ? T.text : T.textSecondary,
                            border: `1px solid ${isHovered && !isCurrent ? info.color : isActive ? T.border : "transparent"}`,
                            transition: T.transition,
                            transform: isHovered && !isCurrent ? "scale(1.04)" : "scale(1)",
                            boxShadow: isHovered && !isCurrent ? `0 4px 12px ${info.color}40` : isActive ? T.shadow : "none",
                            opacity: isCurrent ? 0.5 : 1,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 4, maxWidth: "100%" }}>
                            <span style={{
                              width: 6, height: 6, borderRadius: "50%",
                              background: isHovered && !isCurrent ? "#fff" : info.color, flexShrink: 0,
                            }} />
                            <span style={{ 
                              fontSize: 11, textAlign: "center", lineHeight: 1.2,
                              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                            }}>{info.label}</span>
                          </div>
                          <span style={{
                            background: isHovered && !isCurrent ? "#fff" : isActive ? info.bg : "var(--tms-surface-muted)",
                            color: isHovered && !isCurrent ? info.color : isActive ? info.color : "var(--tms-text-secondary)",
                            fontSize: 10.5, fontWeight: 700, padding: "1px 7px", borderRadius: 999,
                            fontVariantNumeric: "tabular-nums",
                          }}>{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Mobile single column content */}
                  <div className={touchDragging ? "pbv-board-dragging" : ""} style={{ flex: 1, overflowY: "auto", padding: 12 }}>
                    {getTasksByStatus(activeMobileTab).length === 0 ? (
                      <div style={{ padding: "36px 20px", textAlign: "center", color: T.textMuted, fontSize: 13 }}>
                        {searchQuery.trim()
                          ? t("Không tìm thấy công việc phù hợp", "No matching tasks found")
                          : t("Chưa có công việc ở trạng thái này", "No tasks in this status")}
                      </div>
                    ) : (
                      (() => {
                        const mobileList = getTasksByStatus(activeMobileTab);
                        const limit = columnVisibleLimits[activeMobileTab] || 40;
                        const visible = mobileList.length > limit ? mobileList.slice(0, limit) : mobileList;
                        const remaining = mobileList.length - visible.length;
                        return (
                          <>
                            {visible.map((task) => renderTaskCard(task))}
                            {remaining > 0 && (
                              <button
                                type="button"
                                className="pbv-btn pbv-outline-btn"
                                onClick={() =>
                                  setColumnVisibleLimits((prev) => ({
                                    ...prev,
                                    [activeMobileTab]: (prev[activeMobileTab] || 40) + 40,
                                  }))
                                }
                                style={{
                                  width: "100%",
                                  padding: "10px 12px",
                                  marginTop: 4,
                                  borderRadius: T.radiusSm,
                                  background: T.surface,
                                  border: `1px dashed ${T.border}`,
                                  color: T.textSecondary,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  minHeight: 42,
                                }}
                              >
                                {t(
                                  `Xem thêm ${Math.min(remaining, 40)} / ${remaining} công việc`,
                                  `Show ${Math.min(remaining, 40)} of ${remaining} more`,
                                )}
                              </button>
                            )}
                          </>
                        );
                      })()
                    )}
                  </div>
                </>
              ) : isTablet ? (
                /* ── Tablet / iPad (769px – 1024px): 2x2 Grid so all 4 Drag & Drop columns are spacious & simultaneously visible ── */
                <div className={dragOverStatus || touchDragging ? "pbv-board-dragging" : ""} style={{
                  flex: 1, height: "100%", display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gridAutoRows: "minmax(260px, 1fr)",
                  gap: 12, padding: 14, boxSizing: "border-box",
                  overflowY: "auto", overflowX: "hidden", minHeight: 0,
                }}>
                  {STATUS_COLS.map((status) => (
                    <div key={status} ref={(el) => { if (el) columnRefs.current.set(status, el); }} style={{ minWidth: 0, minHeight: 260, display: "flex", flexDirection: "column" as const }}>
                      {renderKanbanColumn(status, getTasksByStatus(status))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className={dragOverStatus || touchDragging ? "pbv-board-dragging" : ""} style={{
                  flex: 1, height: "100%", display: "flex", gap: 12, padding: 16, boxSizing: "border-box",
                  overflowX: "auto", overflowY: "hidden", minHeight: 0,
                }}>
                  {STATUS_COLS.map((status) => (
                    <div key={status} ref={(el) => { if (el) columnRefs.current.set(status, el); }} style={{ flex: "1 1 0", minWidth: 240, height: "100%", display: "flex", flexDirection: "column" as const }}>
                      {renderKanbanColumn(status, getTasksByStatus(status))}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* No project selected */
            <div style={{
              flex: 1, display: "flex", alignItems: "center", justifyContent: "center",
              flexDirection: "column", gap: 14, color: T.textMuted, position: "relative",
            }}>
              {!showSidebar && (
                <button
                  className="pbv-btn pbv-outline-btn"
                  onClick={() => setShowSidebar(true)}
                  style={{
                    position: "absolute", top: 12, left: 16,
                    padding: "6px 11px", borderRadius: T.radiusSm, fontSize: 12, fontWeight: 600,
                    background: T.surface, color: T.textSecondary, border: `1px solid ${T.border}`,
                    display: "inline-flex", alignItems: "center", gap: 6,
                  }}
                >
                  <Icons.Sidebar /> {t("Mở danh sách dự án", "Open Projects")}
                </button>
              )}
              <div style={{
                width: 52, height: 52, borderRadius: 12, background: T.surface,
                border: `1px solid ${T.border}`, display: "flex", alignItems: "center",
                justifyContent: "center", color: T.textMuted,
              }}>
                <Icons.Folder />
              </div>
              <div style={{ fontSize: 15, fontWeight: 500, color: T.textSecondary }}>
                {t("Chọn một dự án để xem bảng công việc", "Select a project to view the Kanban board")}
              </div>
              {projects.length === 0 && isOwner && (
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                  <button className="pbv-btn" onClick={() => { resetTouchDrag(); setShowCreateProject(true); }} style={{
                    padding: "10px 20px", borderRadius: T.radiusSm, background: "#0D9488",
                    color: "#fff", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6,
                  }}>
                    <Icons.Plus /> {t("Tạo dự án đầu tiên", "Create First Project")}
                  </button>
                  <button className="pbv-btn pbv-outline-btn" onClick={() => { resetTouchDrag(); setShowImportModal(true); }} style={{ padding: "10px 16px", borderRadius: T.radiusSm, background: T.surface, color: T.text, border: `1px solid ${T.border}`, fontSize: 13.5, fontWeight: 600 }}>
                    {t("Nhập Excel", "Import Excel")}
                  </button>
                  <button className="pbv-btn" onClick={() => { resetTouchDrag(); setInviteModalTab("username"); setShowInviteModal(true); fetchInviteLink(); }} style={{ padding: "10px 16px", borderRadius: T.radiusSm, background: T.primaryLight, color: T.primaryDark, border: "1px solid var(--tms-primary-border)", fontSize: 13.5, fontWeight: 600 }}>
                    {t("Mời thành viên", "Invite Members")}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══════ DETAIL PANEL (slide in from right) ═══════ */}
      {showDetailPanel && selectedIndividualTask && (
        <div style={{
          position: "fixed", top: 0, right: 0, bottom: 0, width: 400, maxWidth: "90vw",
          background: T.surface, borderLeft: `1px solid ${T.border}`, boxShadow: T.shadowLg,
          zIndex: 900, animation: "pbv-slideRight 0.25s ease",
          display: "flex", flexDirection: "column", overflow: "hidden",
        }}>
          {/* Panel header */}
          <div style={{
            padding: "14px 18px", borderBottom: `1px solid ${T.border}`,
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: T.text }}>{t("Chi tiết công việc", "Task Details")}</h3>
            <button className="pbv-btn" onClick={() => setShowDetailPanel(false)} style={{
              padding: isMobile ? 10 : 6, borderRadius: isMobile ? 8 : 6, background: T.surfaceHover, color: T.textSecondary,
              ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}),
            }}>
              <Icons.Close />
            </button>
          </div>

          {/* Panel body */}
          <div className="pbv-scroll" style={{ flex: 1, overflowY: "auto", padding: 18 }}>
            <h2 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 700, color: T.text }}>
              {selectedIndividualTask.title}
            </h2>

            {/* Status */}
            <div style={{ marginBottom: 16 }}>
              <StatusBadge status={selectedIndividualTask.status} size="md" />
            </div>

            {/* Parent subtask */}
            {(() => {
              const parent = subtasks.find((st) => st.id === selectedIndividualTask.subtaskId);
              return parent ? (
                <div style={{
                  padding: "10px 14px", background: T.surfaceHover, borderRadius: T.radiusSm,
                  marginBottom: 16, fontSize: 12, color: T.textSecondary,
                }}>
                  <span style={{ fontWeight: 600 }}>{t("Task chung:", "Shared Task:")}</span> {parent.title}
                </div>
              ) : null;
            })()}

            {/* Description */}
            {selectedIndividualTask.description && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.textMuted, marginBottom: 4, textTransform: "uppercase" }}>Mô tả</div>
                <div style={{ fontSize: 13, color: T.textSecondary, lineHeight: 1.5 }}>{selectedIndividualTask.description}</div>
              </div>
            )}

            {/* Assignee & Reassignment Pool */}
            {(() => {
              const assignee = members.find((m) => m.userId === selectedIndividualTask.assigneeId);
              const isFormerMemberOrReclaimed = Boolean(
                !assignee &&
                  ((selectedIndividualTask.unassignedEntries &&
                    selectedIndividualTask.unassignedEntries.length > 0) ||
                    Boolean(selectedIndividualTask.assigneeId)),
              );
              const isUnassigned =
                !assignee && selectedIndividualTask.executionStatus !== "pending_assignment";

              return (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: T.textMuted, textTransform: "uppercase" }}>
                      {t("Người thực hiện", "Assignee")}
                    </div>
                    {isOwner && (!showReassignBox || !assignee) && (selectedIndividualTask.status !== "done" || !assignee) && (
                      <button
                        type="button"
                        className="pbv-btn"
                        onClick={() => {
                          setReassignTargetId(assignee ? assignee.userId : "");
                          setShowReassignBox(true);
                          setTimeout(() => {
                            document.getElementById("pbv-reassign-select")?.focus();
                          }, 40);
                        }}
                        style={{
                          padding: "3px 9px",
                          borderRadius: 6,
                          background: !assignee ? T.primaryLight : "var(--tms-surface-subtle)",
                          border: `1px solid ${!assignee ? "var(--tms-primary-border)" : T.border}`,
                          color: T.primaryDark,
                          fontSize: 11.5,
                          fontWeight: 600,
                        }}
                      >
                        {t("Đổi người nhận", "Reassign")}
                      </button>
                    )}
                  </div>

                  {assignee ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Avatar name={assignee.username} size={30} color={T.accent} />
                      <span style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{assignee.username}</span>
                    </div>
                  ) : (
                    <div
                      onClick={() => {
                        if (isOwner) {
                          setShowReassignBox(true);
                          setTimeout(() => {
                            document.getElementById("pbv-reassign-select")?.focus();
                          }, 40);
                        }
                      }}
                      style={{
                        padding: "10px 12px",
                        borderRadius: T.radiusSm,
                        background: "var(--tms-warning-soft)",
                        border: "1px solid var(--tms-warning-border)",
                        color: "var(--tms-warning-text)",
                        fontSize: 12.5,
                        lineHeight: 1.45,
                        cursor: isOwner ? "pointer" : "default",
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>
                        {t("Hiện đang không có người thực hiện", "Currently unassigned")}
                      </div>
                      <div style={{ fontSize: 11.5, opacity: 0.9 }}>
                        {isFormerMemberOrReclaimed
                          ? isOwner
                            ? t("Thành viên cũ đã rời hoặc bị xóa khỏi nhóm. Chọn thành viên mới bên dưới (hoặc bấm Đổi người nhận) để bàn giao tiếp tục nộp minh chứng.", "Previous member left the group. Select a new member below to reassign.")
                            : t("Thành viên cũ đã rời khỏi nhóm. Đang chờ Trưởng nhóm phân công người nhận mới.", "Previous member left. Waiting for Group Leader to reassign.")
                          : isOwner
                            ? t("Công việc này chưa gắn với ai. Hãy chọn thành viên bên dưới để giao việc.", "Unassigned task. Select a member below to assign.")
                            : t("Công việc này hiện chưa gắn với thành viên nào trong nhóm.", "This task is not yet assigned to any member.")}
                      </div>
                    </div>
                  )}

                  {isOwner && (isUnassigned || showReassignBox) && (
                    <div style={{
                      marginTop: 10,
                      padding: 12,
                      borderRadius: T.radiusSm,
                      background: "var(--tms-surface-subtle)",
                      border: `1px solid ${T.border}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}>
                      <label htmlFor="pbv-reassign-select" style={{ fontSize: 12, fontWeight: 600, color: T.textSecondary }}>
                        {isUnassigned ? t("Đổi / Giao người nhận công việc:", "Assign / Reassign task to:") : t("Chuyển bàn giao công việc cho:", "Reassign task to:")}
                      </label>
                      <select
                        id="pbv-reassign-select"
                        value={reassignTargetId}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: 6,
                          border: "1px solid var(--tms-border-strong)",
                          background: "var(--tms-input-bg)",
                          color: T.text,
                          fontSize: isMobile ? 16 : 13,
                          outline: "none",
                          minHeight: isMobile ? 42 : 36,
                        }}
                      >
                        <option value="">{t("-- Chọn thành viên nhận việc --", "-- Select a member --")}</option>
                        {members.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.username || m.userId} {m.role === "owner" ? `(${t("Trưởng nhóm", "Leader")})` : ""}
                          </option>
                        ))}
                      </select>
                      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                        {showReassignBox && assignee && (
                          <>
                            <button
                              type="button"
                              className="pbv-btn"
                              onClick={() => { setShowReassignBox(false); setReassignTargetId(""); }}
                              style={{
                                padding: "6px 11px", borderRadius: 6, background: T.surface,
                                border: "1px solid var(--tms-border-strong)", color: T.textSecondary, fontSize: 12, fontWeight: 600, minHeight: 34,
                              }}
                            >
                              {t("Hủy", "Cancel")}
                            </button>
                            <button
                              type="button"
                              className="pbv-btn"
                              disabled={submittingReassign}
                              onClick={() => handleReassignTask(selectedIndividualTask.id, null)}
                              style={{
                                padding: "6px 11px", borderRadius: 6, background: "var(--tms-warning-soft)",
                                border: "1px solid var(--tms-warning-border)", color: "var(--tms-warning-text)", fontSize: 12, fontWeight: 600, minHeight: 34,
                              }}
                            >
                              {t("Thu hồi về kho chờ", "Unassign to pool")}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="pbv-btn"
                          disabled={
                            submittingReassign ||
                            !reassignTargetId ||
                            Boolean(assignee && reassignTargetId === assignee.userId)
                          }
                          onClick={() => handleReassignTask(selectedIndividualTask.id, reassignTargetId)}
                          style={{
                            padding: "6px 13px",
                            borderRadius: 6,
                            background: "#0D9488",
                            color: "#FFFFFF",
                            fontSize: 12,
                            fontWeight: 600,
                            minHeight: 34,
                            opacity:
                              submittingReassign ||
                              !reassignTargetId ||
                              Boolean(assignee && reassignTargetId === assignee.userId)
                                ? 0.55
                                : 1,
                          }}
                        >
                          {submittingReassign ? t("Đang lưu...", "Saving...") : t("Lưu người nhận", "Save Assignee")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Schedule: Start Date & Deadline / Due Date */}
            <div style={{
              marginBottom: 16,
              padding: 12,
              borderRadius: T.radiusSm,
              background: "var(--tms-surface-subtle)",
              border: `1px solid ${T.border}`,
            }}>
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 8,
              }}>
                <div style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: T.textSecondary,
                  textTransform: "uppercase",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}>
                  <Icons.Calendar /> {t("Lịch trình thực hiện", "Schedule")}
                </div>
                {(selectedIndividualTask.startDate || selectedIndividualTask.dueDate) && isOwner && (
                  <button
                    type="button"
                    className="pbv-btn"
                    disabled={updatingDueDate}
                    onClick={async () => {
                      if (selectedIndividualTask.startDate) {
                        await handleUpdateTaskSchedule(selectedIndividualTask.id, "startDate", "");
                      }
                      if (selectedIndividualTask.dueDate) {
                        await handleUpdateTaskSchedule(selectedIndividualTask.id, "dueDate", "");
                      }
                    }}
                    style={{
                      padding: "2px 8px",
                      borderRadius: 6,
                      border: "1px solid var(--tms-danger-border)",
                      background: "var(--tms-danger-soft)",
                      color: "var(--tms-danger-text)",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {t("Xóa lịch", "Clear")}
                  </button>
                )}
              </div>

              {isOwner ? (
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: T.textMuted, marginBottom: 4 }}>
                      {t("Ngày bắt đầu", "Start Date")}
                    </label>
                    <input
                      type="date"
                      disabled={updatingDueDate}
                      max={
                        selectedIndividualTask.dueDate
                          ? new Date(selectedIndividualTask.dueDate).toISOString().slice(0, 10)
                          : undefined
                      }
                      value={
                        selectedIndividualTask.startDate
                          ? new Date(selectedIndividualTask.startDate).toISOString().slice(0, 10)
                          : ""
                      }
                      onChange={(e) => handleUpdateTaskSchedule(selectedIndividualTask.id, "startDate", e.target.value)}
                      style={{
                        width: "100%",
                        padding: "7px 9px",
                        borderRadius: 7,
                        border: `1px solid ${T.border}`,
                        fontSize: isMobile ? 16 : 12.5,
                        color: T.text,
                        background: "var(--tms-input-bg)",
                        minHeight: 36,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: T.textMuted, marginBottom: 4 }}>
                      {t("Ngày kết thúc (Deadline)", "End Date (Deadline)")}
                    </label>
                    <input
                      type="date"
                      disabled={updatingDueDate}
                      min={
                        selectedIndividualTask.startDate
                          ? new Date(selectedIndividualTask.startDate).toISOString().slice(0, 10)
                          : undefined
                      }
                      value={
                        selectedIndividualTask.dueDate
                          ? new Date(selectedIndividualTask.dueDate).toISOString().slice(0, 10)
                          : ""
                      }
                      onChange={(e) => handleUpdateTaskSchedule(selectedIndividualTask.id, "dueDate", e.target.value)}
                      style={{
                        width: "100%",
                        padding: "7px 9px",
                        borderRadius: 7,
                        border: `1px solid ${T.border}`,
                        fontSize: isMobile ? 16 : 12.5,
                        color: T.text,
                        background: "var(--tms-input-bg)",
                        minHeight: 36,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12.5 }}>
                  <div>
                    <div style={{ fontSize: 11, color: T.textMuted, marginBottom: 2 }}>{t("Ngày bắt đầu", "Start Date")}</div>
                    <div style={{ fontWeight: 600, color: selectedIndividualTask.startDate ? T.text : T.textMuted }}>
                      {selectedIndividualTask.startDate
                        ? new Date(selectedIndividualTask.startDate).toLocaleDateString(locale === "en" ? "en-GB" : "vi-VN")
                        : t("Chưa đặt", "Not set")}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: T.textMuted, marginBottom: 2 }}>{t("Hạn kết thúc", "Deadline")}</div>
                    <div style={{ fontWeight: 600, color: selectedIndividualTask.dueDate ? T.text : T.textMuted }}>
                      {selectedIndividualTask.dueDate
                        ? new Date(selectedIndividualTask.dueDate).toLocaleDateString(locale === "en" ? "en-GB" : "vi-VN")
                        : t("Chưa đặt", "Not set")}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Priority */}
            {selectedIndividualTask.priority && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.textMuted, marginBottom: 4, textTransform: "uppercase" }}>Độ ưu tiên</div>
                <PriorityBadge priority={selectedIndividualTask.priority} />
              </div>
            )}

            {/* Evidence (lazy-loaded on demand when stripped from slim Kanban tree) */}
            {(selectedIndividualTask.hasEvidence || selectedIndividualTask.evidenceUrl) && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: T.textMuted, marginBottom: 6, textTransform: "uppercase" }}>
                  {t("Minh chứng", "Evidence")}
                </div>
                {selectedIndividualTask.evidenceUrl ? (
                  <img
                    src={selectedIndividualTask.evidenceUrl}
                    alt="Evidence"
                    loading="lazy"
                    decoding="async"
                    onClick={() => setLightboxImage(selectedIndividualTask.evidenceUrl!)}
                    style={{
                      width: "100%", borderRadius: T.radiusSm, cursor: "pointer",
                      border: `1px solid ${T.border}`,
                    }}
                  />
                ) : (
                  <div
                    className="pbv-skeleton"
                    style={{
                      height: 150,
                      borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontWeight: 500,
                      color: T.textSecondary,
                    }}
                  >
                    {loadingEvidenceId === selectedIndividualTask.id
                      ? t("Đang tải ảnh minh chứng...", "Loading evidence image...")
                      : t("Đã đính kèm minh chứng", "Evidence attached")}
                  </div>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              {canChangeStatus(selectedIndividualTask) && selectedIndividualTask.status === "todo" && (
                <button className="pbv-btn" onClick={() => handleStatusChange(selectedIndividualTask.id, "processing")}
                  style={{ padding: "10px 16px", borderRadius: T.radiusSm, background: "#0D9488", color: "#fff", fontSize: 13, fontWeight: 600, minHeight: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
                  <Icons.Play /> {t("Bắt đầu thực hiện", "Start Working")}
                </button>
              )}
              {canChangeStatus(selectedIndividualTask) && (selectedIndividualTask.status === "processing" || (selectedIndividualTask.status === "todo" && Boolean(selectedIndividualTask.hasEvidence || selectedIndividualTask.evidenceUrl))) && (
                <button className="pbv-btn" onClick={() => handleSubmitTask(selectedIndividualTask.id)}
                  style={{ padding: "10px 16px", borderRadius: T.radiusSm, background: "#0D9488", color: "#fff", fontSize: 13, fontWeight: 600, minHeight: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
                  <Icons.Send /> {t("Nộp bài chờ duyệt", "Submit for Review")}
                </button>
              )}
              {selectedIndividualTask.requiresEvidence && selectedIndividualTask.status !== "done" && canChangeStatus(selectedIndividualTask) && (
                <button className="pbv-btn pbv-outline-btn" onClick={() => { setEvidenceTask(selectedIndividualTask); setShowEvidenceModal(true); }}
                  style={{ padding: "10px 16px", borderRadius: T.radiusSm, background: T.surface, border: "1px solid var(--tms-border-strong)", color: "var(--tms-text-body)", fontSize: 13, fontWeight: 600, minHeight: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
                  <Icons.Paperclip /> {(selectedIndividualTask.hasEvidence || selectedIndividualTask.evidenceUrl) ? t("Cập nhật minh chứng", "Update Evidence") : t("Đính kèm minh chứng", "Attach Evidence")}
                </button>
              )}
              {isOwner && selectedIndividualTask.status === "review" && (
                <>
                  {!showRejectBox ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="pbv-btn" onClick={() => handleApproveTask(selectedIndividualTask.id)}
                        style={{ flex: 1, padding: "10px 14px", borderRadius: T.radiusSm, background: "#059669", color: "#fff", fontSize: 13, fontWeight: 600, minHeight: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                        <Icons.Check /> {t("Phê duyệt", "Approve")}
                      </button>
                      <button className="pbv-btn" onClick={() => { setRejectReason(t("Cần kiểm tra và chỉnh sửa lại", "Needs review and revision")); setShowRejectBox(true); }}
                        style={{ flex: 1, padding: "10px 14px", borderRadius: T.radiusSm, background: "var(--tms-danger-soft)", border: "1px solid var(--tms-danger-border)", color: "var(--tms-danger-text)", fontSize: 13, fontWeight: 600, minHeight: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                        {t("Yêu cầu sửa", "Request Changes")}
                      </button>
                    </div>
                  ) : (
                    <div style={{
                      padding: 12, borderRadius: T.radiusSm, background: "var(--tms-danger-soft)",
                      border: "1px solid var(--tms-danger-border)", display: "flex", flexDirection: "column", gap: 8,
                    }}>
                      <label style={{ fontSize: 12, fontWeight: 600, color: "var(--tms-danger-text)" }}>
                        {t("Lý do yêu cầu chỉnh sửa", "Revision Feedback")}
                      </label>
                      <textarea
                        className="pbv-input"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        rows={3}
                        placeholder={t("Nhập nội dung cần thành viên chỉnh sửa...", "Describe what needs to be updated...")}
                        autoFocus
                        style={{
                          width: "100%", padding: "8px 10px", borderRadius: 6,
                          border: "1px solid var(--tms-danger-border)", background: "var(--tms-input-bg)", color: T.text,
                          fontSize: isMobile ? 16 : 13, fontFamily: "inherit", resize: "vertical", outline: "none",
                        }}
                      />
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="pbv-btn"
                          onClick={() => { setShowRejectBox(false); setRejectReason(""); }}
                          style={{
                            padding: "7px 12px", borderRadius: 6, background: T.surface,
                            border: "1px solid var(--tms-border-strong)", color: T.textSecondary, fontSize: 12.5, fontWeight: 600, minHeight: 36,
                          }}
                        >
                          {t("Hủy", "Cancel")}
                        </button>
                        <button
                          type="button"
                          className="pbv-btn"
                          disabled={submittingReject || !rejectReason.trim()}
                          onClick={() => handleRejectTask(selectedIndividualTask.id, rejectReason)}
                          style={{
                            padding: "7px 14px", borderRadius: 6, background: "#DC2626",
                            color: "#FFFFFF", fontSize: 12.5, fontWeight: 600, minHeight: 36,
                            opacity: submittingReject || !rejectReason.trim() ? 0.55 : 1,
                          }}
                        >
                          {submittingReject ? t("Đang gửi...", "Sending...") : t("Xác nhận trả về", "Confirm Return")}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Click-away overlay for detail panel */}
      {showDetailPanel && (
        <div onClick={() => setShowDetailPanel(false)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.2)", zIndex: 899,
        }} />
      )}

      {/* ═══════ MODALS ═══════ */}

      {/* Create Project */}
      {showCreateProject && (
        <ModalBackdrop onClose={() => setShowCreateProject(false)}>
          <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radiusLg, padding: 24, boxShadow: T.shadowLg }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: T.text }}>{t("Tạo dự án mới", "Create New Project")}</h3>
              <button className="pbv-btn" onClick={() => setShowCreateProject(false)} style={{ padding: isMobile ? 10 : 4, background: "none", color: T.textMuted, ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
                <Icons.Close />
              </button>
            </div>
            <input
              className="pbv-input"
              value={newProjectTitle}
              onChange={(e) => setNewProjectTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
              placeholder={t("Tên dự án...", "Project title...")}
              autoFocus
              style={{
                width: "100%", padding: "10px 14px", borderRadius: T.radiusSm,
                border: `1px solid ${T.border}`, background: "var(--tms-input-bg)", color: T.text, fontSize: isMobile ? 16 : 14, outline: "none", boxSizing: "border-box",
              }}
            />
            <div style={{
              marginTop: 12, padding: 12, borderRadius: T.radiusSm,
              background: "var(--tms-surface-subtle)", border: `1px solid ${T.border}`,
            }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.text, marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
                <Icons.Calendar /> {t("Khung lịch trình dự án (tùy chọn)", "Project Schedule (optional)")}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>
                    {t("Ngày bắt đầu", "Start Date")}
                  </label>
                  <input
                    type="date"
                    className="pbv-input"
                    value={newProjectStartDate}
                    max={newProjectDueDate || undefined}
                    onChange={(e) => setNewProjectStartDate(e.target.value)}
                    style={{
                      width: "100%", padding: "8px 10px", borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                      background: "var(--tms-input-bg)", color: T.text,
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>
                    {t("Ngày kết thúc (Deadline)", "End Date (Deadline)")}
                  </label>
                  <input
                    type="date"
                    className="pbv-input"
                    value={newProjectDueDate}
                    min={newProjectStartDate || undefined}
                    onChange={(e) => setNewProjectDueDate(e.target.value)}
                    style={{
                      width: "100%", padding: "8px 10px", borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                      background: "var(--tms-input-bg)", color: T.text,
                    }}
                  />
                </div>
              </div>
            </div>
            <button className="pbv-btn" onClick={handleCreateProject} disabled={creatingProject || !newProjectTitle.trim()}
              style={{
                width: "100%", marginTop: 12, padding: "10px 16px", borderRadius: T.radiusSm,
                background: newProjectTitle.trim() ? "#0D9488" : T.border, color: "#fff",
                fontSize: 14, fontWeight: 600, opacity: creatingProject ? 0.6 : 1,
                minHeight: 44,
              }}>
              {creatingProject ? t("Đang tạo...", "Creating...") : t("Tạo dự án", "Create Project")}
            </button>
          </div>
        </ModalBackdrop>
      )}

      {/* Edit Project */}
      {editProject && (
        <ModalBackdrop onClose={() => setEditProject(null)}>
          <div style={{ background: T.surface, borderRadius: T.radiusLg, padding: 24, boxShadow: T.shadowLg }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: T.text }}>Sửa tên dự án</h3>
              <button className="pbv-btn" onClick={() => setEditProject(null)}
                style={{ padding: isMobile ? 10 : 4, background: "none", color: T.textMuted, ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
                <Icons.Close />
              </button>
            </div>
            <input
              className="pbv-input"
              value={editProject.title}
              onChange={(e) => setEditProject({ ...editProject, title: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleEditProject()}
              autoFocus
              style={{
                width: "100%", padding: "10px 14px", borderRadius: T.radiusSm,
                border: `1px solid ${T.border}`, fontSize: isMobile ? 16 : 14, outline: "none", boxSizing: "border-box",
              }}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="pbv-btn" onClick={() => setEditProject(null)} style={{
                flex: 1, padding: "10px", borderRadius: T.radiusSm, background: T.surfaceHover,
                color: T.textSecondary, fontSize: 13, fontWeight: 600, minHeight: 44,
              }}>Hủy</button>
              <button className="pbv-btn" onClick={handleEditProject} style={{
                flex: 1, padding: "10px", borderRadius: T.radiusSm, background: T.primary,
                color: "#fff", fontSize: 13, fontWeight: 600, minHeight: 44,
              }}>Lưu</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* Create Subtask (shared task) */}
      {showCreateSubtask && selectedProject && (
        <CreateSubtaskModal
          groupTaskId={selectedProject.id}
          onClose={() => setShowCreateSubtask(false)}
          onSuccess={() => { setShowCreateSubtask(false); fetchSubtasks(selectedProject.id); showToast("Đã tạo task chung", "success"); }}
        />
      )}

      {/* Proposals Drawer (Staff propose & Owner review) */}
      {showProposalsDrawer && selectedProject && (
        <ProjectProposalsDrawer
          groupId={groupId}
          projectId={selectedProject.id}
          projectTitle={selectedProject.title}
          subtasks={subtasks}
          members={members}
          isOwner={isOwner}
          currentUserId={currentUserId}
          isMobile={isMobile}
          onClose={() => setShowProposalsDrawer(false)}
          onChanged={() => {
            void fetchPendingProposalsCount();
            void fetchSubtasks(selectedProject.id);
          }}
        />
      )}

      {/* Project Statistics & Deadline Modal */}
      {showStatsModal && selectedProject && (
        <ProjectStatsModal
          projectId={selectedProject.id}
          projectTitle={selectedProject.title}
          members={members}
          onClose={() => setShowStatsModal(false)}
        />
      )}

      {/* Create Individual Task */}
      {showCreateIndividual && selectedSubtaskForIndividual && (
        <ModalBackdrop onClose={() => { setShowCreateIndividual(false); setSelectedSubtaskForIndividual(null); }}>
          <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radiusLg, padding: 24, boxShadow: T.shadowLg }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: T.text }}>{t("Giao công việc cá nhân", "Assign Individual Task")}</h3>
              <button className="pbv-btn" onClick={() => { setShowCreateIndividual(false); setSelectedSubtaskForIndividual(null); }}
                style={{ padding: isMobile ? 10 : 4, background: "none", color: T.textMuted, ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
                <Icons.Close />
              </button>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>{t("Task chung", "Shared Task")}</label>
              <select
                value={selectedSubtaskForIndividual.id}
                onChange={(e) => {
                  const st = subtasks.find((s) => s.id === e.target.value);
                  if (st) setSelectedSubtaskForIndividual(st);
                }}
                style={{
                  width: "100%", padding: "8px 12px", borderRadius: T.radiusSm,
                  border: `1px solid ${T.border}`, background: "var(--tms-input-bg)", color: T.text, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                  minHeight: isMobile ? 44 : "auto",
                }}
              >
                {subtasks.map((st) => (
                  <option key={st.id} value={st.id}>{st.title}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>{t("Tiêu đề", "Title")}</label>
              <input
                className="pbv-input"
                value={newIndividualTitle}
                onChange={(e) => setNewIndividualTitle(e.target.value)}
                placeholder={t("Tên công việc...", "Task title...")}
                autoFocus
                style={{
                  width: "100%", padding: "8px 12px", borderRadius: T.radiusSm,
                  border: `1px solid ${T.border}`, background: "var(--tms-input-bg)", color: T.text, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                  minHeight: isMobile ? 44 : "auto",
                }}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>{t("Giao cho", "Assign to")}</label>
              <select
                value={newIndividualAssignee}
                onChange={(e) => setNewIndividualAssignee(e.target.value)}
                style={{
                  width: "100%", padding: "8px 12px", borderRadius: T.radiusSm,
                  border: `1px solid ${T.border}`, background: "var(--tms-input-bg)", color: T.text, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                  minHeight: isMobile ? 44 : "auto",
                }}
              >
                <option value="">{t("-- Chọn thành viên --", "-- Select member --")}</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>{m.username || m.userId}</option>
                ))}
              </select>
            </div>

            <div style={{
              marginBottom: 16,
              padding: 12,
              borderRadius: T.radiusSm,
              background: "var(--tms-surface-subtle)",
              border: `1px solid ${T.border}`,
            }}>
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                marginBottom: 8,
                flexWrap: "wrap",
              }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: T.text, display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Icons.Calendar /> {t("Khung lịch trình thực hiện", "Task Schedule")}
                </span>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className="pbv-btn"
                    onClick={() => {
                      const today = new Date();
                      const end = new Date(today.getTime() + 3 * 86400000);
                      setNewIndividualStartDate(today.toISOString().slice(0, 10));
                      setNewIndividualDueDate(end.toISOString().slice(0, 10));
                    }}
                    style={{
                      padding: "2px 7px", borderRadius: 6, border: "1px solid var(--tms-border-strong)",
                      background: T.surface, color: "var(--tms-text-body)", fontSize: 11, fontWeight: 600,
                    }}
                  >
                    {t("+3 ngày", "+3 days")}
                  </button>
                  <button
                    type="button"
                    className="pbv-btn"
                    onClick={() => {
                      const today = new Date();
                      const end = new Date(today.getTime() + 7 * 86400000);
                      setNewIndividualStartDate(today.toISOString().slice(0, 10));
                      setNewIndividualDueDate(end.toISOString().slice(0, 10));
                    }}
                    style={{
                      padding: "2px 7px", borderRadius: 6, border: "1px solid var(--tms-border-strong)",
                      background: T.surface, color: "var(--tms-text-body)", fontSize: 11, fontWeight: 600,
                    }}
                  >
                    {t("+7 ngày", "+7 days")}
                  </button>
                  {(newIndividualStartDate || newIndividualDueDate) && (
                    <button
                      type="button"
                      className="pbv-btn"
                      onClick={() => { setNewIndividualStartDate(""); setNewIndividualDueDate(""); }}
                      style={{
                        padding: "2px 7px", borderRadius: 6, border: "1px solid var(--tms-danger-border)",
                        background: "var(--tms-danger-soft)", color: "var(--tms-danger-text)", fontSize: 11, fontWeight: 600,
                      }}
                    >
                      {t("Xóa", "Clear")}
                    </button>
                  )}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>
                    {t("Ngày bắt đầu", "Start Date")}
                  </label>
                  <input
                    type="date"
                    className="pbv-input"
                    value={newIndividualStartDate}
                    max={newIndividualDueDate || undefined}
                    onChange={(e) => setNewIndividualStartDate(e.target.value)}
                    style={{
                      width: "100%", padding: "8px 10px", borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                      background: "var(--tms-input-bg)", color: T.text, minHeight: isMobile ? 44 : "auto",
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, color: T.textSecondary, display: "block", marginBottom: 4 }}>
                    {t("Ngày kết thúc (Deadline)", "End Date (Deadline)")}
                  </label>
                  <input
                    type="date"
                    className="pbv-input"
                    value={newIndividualDueDate}
                    min={newIndividualStartDate || undefined}
                    onChange={(e) => setNewIndividualDueDate(e.target.value)}
                    style={{
                      width: "100%", padding: "8px 10px", borderRadius: T.radiusSm,
                      border: `1px solid ${T.border}`, fontSize: isMobile ? 16 : 13, outline: "none", boxSizing: "border-box",
                      background: "var(--tms-input-bg)", color: T.text, minHeight: isMobile ? 44 : "auto",
                    }}
                  />
                </div>
              </div>
            </div>

            <button className="pbv-btn" onClick={handleCreateIndividualTask} disabled={creatingIndividual || !newIndividualTitle.trim()}
              style={{
                width: "100%", padding: "10px 16px", borderRadius: T.radiusSm,
                background: newIndividualTitle.trim() ? "#0D9488" : T.border, color: "#fff",
                fontSize: 14, fontWeight: 600, opacity: creatingIndividual ? 0.6 : 1,
                minHeight: 44,
              }}>
              {creatingIndividual ? t("Đang tạo...", "Creating...") : t("Tạo công việc", "Create Task")}
            </button>
          </div>
        </ModalBackdrop>
      )}

      {/* Evidence Upload */}
      {showEvidenceModal && evidenceTask && (
        <ModalBackdrop onClose={() => { setShowEvidenceModal(false); setEvidenceFile(null); }}>
          <div style={{ background: T.surface, borderRadius: T.radiusLg, padding: 24, boxShadow: T.shadowLg }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: T.text }}>Nộp minh chứng</h3>
              <button className="pbv-btn" onClick={() => { setShowEvidenceModal(false); setEvidenceFile(null); }}
                style={{ padding: isMobile ? 10 : 4, background: "none", color: T.textMuted, ...(isMobile ? { minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" } : {}) }}>
                <Icons.Close />
              </button>
            </div>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: T.textSecondary }}>
              Task: <strong>{evidenceTask.title}</strong>
            </p>

            <label style={{
              display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
              padding: 24, borderRadius: T.radius, border: `2px dashed ${T.border}`,
              cursor: "pointer", background: T.surfaceHover, textAlign: "center",
            }}>
              <Icons.Upload />
              <span style={{ fontSize: 13, color: T.textSecondary }}>
                {evidenceFile ? evidenceFile.name : "Chọn hoặc kéo thả file"}
              </span>
              <input type="file" accept="image/*" hidden onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)} />
            </label>

            <button className="pbv-btn" onClick={handleEvidenceUpload} disabled={!evidenceFile || uploadingEvidence}
              style={{
                width: "100%", marginTop: 16, padding: "10px 16px", borderRadius: T.radiusSm,
                background: evidenceFile ? T.primary : T.border, color: "#fff",
                fontSize: 14, fontWeight: 600, opacity: uploadingEvidence ? 0.6 : 1,
                minHeight: 44,
              }}>
              {uploadingEvidence ? "Đang tải..." : "Nộp minh chứng"}
            </button>
          </div>
        </ModalBackdrop>
      )}

      {/* Invite & Members Modal */}
      {showInviteModal && (
        <InviteMemberModal
          groupId={groupId}
          isOwner={isOwner}
          initialTab={inviteModalTab}
          currentUserId={currentUserId}
          onMembersChanged={() => {
            fetchMembers();
            if (selectedProject) {
              setTimeout(() => fetchSubtasks(selectedProject.id), 450);
            }
          }}
          onClose={() => setShowInviteModal(false)}
          theme={T}
        />
      )}

      {/* Delete / Leave Confirmation */}
      {deleteConfirm && (
        <ModalBackdrop onClose={() => setDeleteConfirm(null)}>
          <div style={{ background: T.surface, borderRadius: T.radiusLg, padding: 24, boxShadow: T.shadowLg, textAlign: "center" }}>
            <div style={{
              width: 48, height: 48, borderRadius: 12, background: T.dangerLight, color: T.danger,
              border: "1px solid #FECACA", display: "inline-flex", alignItems: "center", justifyContent: "center",
              marginBottom: 14,
            }}>
              <Icons.AlertTriangle />
            </div>
            <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700, color: T.text }}>
              {deleteConfirm.type === "leave" ? "Rời khỏi nhóm" : "Xác nhận xóa"}
            </h3>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: T.textSecondary, lineHeight: 1.5 }}>
              {deleteConfirm.type === "leave" ? (
                <>
                  Bạn có chắc muốn rời khỏi nhóm <strong>{deleteConfirm.title}</strong>? Các công việc chưa hoàn tất của bạn sẽ tự động chuyển về cột <strong>Chờ xử lý</strong> để trưởng nhóm bàn giao cho người khác.
                </>
              ) : (
                <>
                  Bạn có chắc muốn xóa <strong>{deleteConfirm.title}</strong>? Hành động này không thể hoàn tác.
                </>
              )}
            </p>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="pbv-btn" onClick={() => setDeleteConfirm(null)} style={{
                flex: 1, padding: "10px", borderRadius: T.radiusSm, background: T.surfaceHover,
                color: T.textSecondary, fontSize: 13, fontWeight: 600, minHeight: 44,
              }}>Hủy</button>
              <button className="pbv-btn" onClick={() => {
                if (deleteConfirm.type === "leave") handleLeaveGroup();
                else if (deleteConfirm.type === "group") handleDeleteGroup();
                else if (deleteConfirm.type === "project" && deleteConfirm.id) handleDeleteProject(deleteConfirm.id);
                else if (deleteConfirm.type === "task" && deleteConfirm.id) handleDeleteTask(deleteConfirm.id);
              }} style={{
                flex: 1, padding: "10px", borderRadius: T.radiusSm, background: T.danger,
                color: "#fff", fontSize: 13, fontWeight: 600, minHeight: 44,
              }}>{deleteConfirm.type === "leave" ? "Rời nhóm" : "Xóa"}</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* Import Tasks Modal */}
      {showImportModal && (
        <ImportTasksModal
          onClose={() => setShowImportModal(false)}
          onSuccess={() => {
            setShowImportModal(false);
            // Refetch projects (to show newly created projects from import)
            fetchProjects();
            // Refetch subtasks of current project (if any)
            if (selectedProject) fetchSubtasks(selectedProject.id);
            showToast("Import tasks thành công!", "success");
          }}
          currentGroupId={groupId}
          currentGroupName={groupName}
        />
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div onClick={() => setLightboxImage(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 1100, cursor: "zoom-out", padding: 20,
        }}>
          <img src={lightboxImage} alt="Evidence" style={{ maxWidth: "90vw", maxHeight: "90vh", borderRadius: T.radius }} />
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", bottom: isMobile ? 80 : 24, right: isMobile ? 16 : 24, left: isMobile ? 16 : "auto", zIndex: 1200,
          padding: "12px 20px", borderRadius: T.radius, boxShadow: T.shadowLg,
          animation: "pbv-toast 0.3s ease",
          background: toast.type === "success" ? T.success : toast.type === "error" ? T.danger : T.info,
          color: "#fff", fontSize: 13, fontWeight: 600, maxWidth: isMobile ? "none" : 320,
          textAlign: isMobile ? "center" : "left",
        }}>
          {toast.message}
        </div>
      )}
    </div>
  );
}