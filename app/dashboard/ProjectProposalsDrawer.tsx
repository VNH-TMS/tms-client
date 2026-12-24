"use client";

import { useCallback, useEffect, useState } from "react";
import { useThemeLocale } from "../components/ThemeLocaleContext";

interface SubtaskOption {
  id: string;
  title: string;
}

interface MemberOption {
  userId: string;
  username?: string;
  role?: string;
}

export interface ProposalItem {
  id: string;
  groupId: string;
  proposedBy: string;
  title: string;
  description?: string | null;
  proposalType: "subtask" | "individual" | "new_subtask" | "new_individual";
  parentTaskId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  feedback?: string | null;
  resultTaskId?: string | null;
  createdAt: string;
}

interface ProjectProposalsDrawerProps {
  groupId: string;
  projectId: string;
  projectTitle: string;
  subtasks: SubtaskOption[];
  members: MemberOption[];
  isOwner: boolean;
  currentUserId?: string;
  isMobile?: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export default function ProjectProposalsDrawer({
  groupId,
  projectId,
  projectTitle,
  subtasks,
  members,
  isOwner,
  isMobile = false,
  onClose,
  onChanged,
}: ProjectProposalsDrawerProps) {
  const { locale, t } = useThemeLocale();
  const [proposals, setProposals] = useState<ProposalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved" | "rejected">(
    isOwner ? "pending" : "all",
  );
  const [showForm, setShowForm] = useState(!isOwner);
  const [proposalType, setProposalType] = useState<"subtask" | "individual">(
    subtasks.length > 0 ? "individual" : "subtask",
  );
  const [targetSubtaskId, setTargetSubtaskId] = useState<string>(subtasks[0]?.id || "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadProposals = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/tasks/proposals/group/${groupId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setProposals(Array.isArray(data) ? data : data.data || []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void loadProposals();
  }, [loadProposals]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const getUserLabel = (uid?: string | null) => {
    if (!uid) return "Thành viên";
    const found = members.find((m) => m.userId === uid);
    return found?.username || uid.slice(0, 8);
  };

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    if (proposalType === "individual" && !targetSubtaskId) {
      setError("Vui lòng chọn Task chung (hạng mục cha) cho công việc đề xuất.");
      return;
    }
    if (startDate && dueDate && dueDate < startDate) {
      setError("Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const res = await fetch("/api/tasks/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          title: title.trim(),
          description: description.trim() || undefined,
          proposalType,
          parentTaskId: proposalType === "individual" ? targetSubtaskId : projectId,
          startDate: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined,
          dueDate: dueDate ? new Date(`${dueDate}T23:59:59`).toISOString() : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Không thể gửi đề xuất công việc");
      }
      setTitle("");
      setDescription("");
      setStartDate("");
      setDueDate("");
      setShowForm(false);
      setFilterStatus("all");
      setNotice("Đã gửi đề xuất tới Trưởng nhóm xét duyệt.");
      await loadProposals();
      onChanged();
    } catch (err: any) {
      setError(err.message || "Không thể gửi đề xuất");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, decision: "approved" | "rejected", feedback?: string) => {
    try {
      setProcessingId(id);
      setError(null);
      const res = await fetch(`/api/tasks/proposals/${id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          feedback: feedback?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || "Không thể xử lý đề xuất");
      }
      setRejectingId(null);
      setRejectFeedback("");
      setNotice(
        decision === "approved"
          ? "Đã phê duyệt và tự động tạo công việc trên bảng dự án."
          : "Đã từ chối đề xuất và gửi phản hồi cho thành viên.",
      );
      await loadProposals();
      onChanged();
    } catch (err: any) {
      setError(err.message || "Không thể xử lý đề xuất");
    } finally {
      setProcessingId(null);
    }
  };

  const filtered = proposals.filter((p) =>
    filterStatus === "all" ? true : p.status === filterStatus,
  );
  const pendingCount = proposals.filter((p) => p.status === "pending").length;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.42)",
        backdropFilter: "blur(2px)",
        zIndex: 960,
        display: "flex",
        justifyContent: "flex-end",
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Đề xuất công việc"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 460,
          maxWidth: "100vw",
          height: "100%",
          background: "var(--tms-surface)",
          borderLeft: "1px solid var(--tms-border)",
          boxShadow: "var(--tms-shadow-lg)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "14px 18px",
            background: "#0F172A",
            color: "#F8FAFC",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <strong style={{ fontSize: 15, fontWeight: 700 }}>{t("Đề xuất công việc", "Task Proposals")}</strong>
              {pendingCount > 0 && (
                <span
                  style={{
                    background: "#0D9488",
                    color: "#FFFFFF",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: 999,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {pendingCount} {t("chờ duyệt", "pending")}
                </span>
              )}
            </div>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#94A3B8" }}>
              {t("Dự án:", "Project:")} {projectTitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn đề xuất"
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.14)",
              background: "rgba(255,255,255,0.08)",
              color: "#F8FAFC",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Sub-toolbar */}
        <div
          style={{
            padding: "10px 16px",
            borderBottom: "1px solid var(--tms-border)",
            background: "var(--tms-surface-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 4 }}>
            {(
              [
                { id: "all", label: t("Tất cả", "All") },
                { id: "pending", label: `${t("Chờ duyệt", "Pending")} (${pendingCount})` },
                { id: "approved", label: t("Đã duyệt", "Approved") },
                { id: "rejected", label: t("Từ chối", "Rejected") },
              ] as const
            ).map((tab) => {
              const active = filterStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  style={{
                    padding: "5px 9px",
                    borderRadius: 7,
                    fontSize: 11.5,
                    fontWeight: 600,
                    border: `1px solid ${active ? "var(--tms-primary)" : "var(--tms-border)"}`,
                    background: active ? "var(--tms-primary-soft)" : "var(--tms-surface)",
                    color: active ? "var(--tms-primary-text)" : "var(--tms-text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowForm((v) => !v);
              setError(null);
            }}
            style={{
              padding: "5px 11px",
              borderRadius: 7,
              fontSize: 12,
              fontWeight: 600,
              border: `1px solid ${showForm ? "var(--tms-border-strong)" : "#0D9488"}`,
              background: showForm ? "var(--tms-surface)" : "#0D9488",
              color: showForm ? "var(--tms-text-body)" : "#FFFFFF",
              cursor: "pointer",
            }}
          >
            {showForm ? t("Ẩn biểu mẫu", "Hide Form") : t("+ Đề xuất mới", "+ New Proposal")}
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          {error && (
            <div
              role="alert"
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#B91C1C",
                fontSize: 12.5,
              }}
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                background: "#F0FDFA",
                border: "1px solid #99F6E4",
                color: "#0F766E",
                fontSize: 12.5,
                fontWeight: 500,
              }}
            >
              {notice}
            </div>
          )}

          {/* Create Proposal Form */}
          {showForm && (
            <form
              onSubmit={handleCreateProposal}
              style={{
                padding: 14,
                borderRadius: 10,
                border: "1px solid var(--tms-primary-border)",
                background: "var(--tms-surface-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--tms-text)" }}>
                {t("Gửi đề xuất công việc cho dự án", "Submit task proposal for project")} &ldquo;{projectTitle}&rdquo;
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setProposalType("subtask")}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1.5px solid ${proposalType === "subtask" ? "var(--tms-primary)" : "var(--tms-border-strong)"}`,
                    background: proposalType === "subtask" ? "var(--tms-primary-soft)" : "var(--tms-surface)",
                    color: proposalType === "subtask" ? "var(--tms-primary-text)" : "var(--tms-text-body)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div>{t("Task chung mới", "New Shared Task")}</div>
                  <div style={{ fontSize: 10.5, fontWeight: 400, color: "var(--tms-text-muted)" }}>
                    {t("Thêm hạng mục vào dự án", "Add workstream to project")}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setProposalType("individual")}
                  disabled={subtasks.length === 0}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: `1.5px solid ${proposalType === "individual" ? "var(--tms-primary)" : "var(--tms-border-strong)"}`,
                    background: proposalType === "individual" ? "var(--tms-primary-soft)" : "var(--tms-surface)",
                    color: proposalType === "individual" ? "var(--tms-primary-text)" : "var(--tms-text-body)",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: subtasks.length === 0 ? "not-allowed" : "pointer",
                    opacity: subtasks.length === 0 ? 0.5 : 1,
                    textAlign: "left",
                  }}
                >
                  <div>{t("Task cá nhân mới", "New Individual Task")}</div>
                  <div style={{ fontSize: 10.5, fontWeight: 400, color: "var(--tms-text-muted)" }}>
                    {subtasks.length === 0 ? t("Cần có Task chung trước", "Requires a Shared Task first") : t("Bạn sẽ nhận thực hiện", "Assigned to you on approval")}
                  </div>
                </button>
              </div>

              {proposalType === "individual" && (
                <div>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--tms-text-body)", marginBottom: 4 }}>
                    {t("Thuộc Task chung *", "Parent Shared Task *")}
                  </label>
                  <select
                    value={targetSubtaskId}
                    onChange={(e) => setTargetSubtaskId(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "1px solid var(--tms-border-strong)",
                      background: "var(--tms-input-bg)",
                      color: "var(--tms-text)",
                      fontSize: isMobile ? 16 : 13,
                      minHeight: 38,
                    }}
                  >
                    <option value="">{t("-- Chọn Task chung --", "-- Select Shared Task --")}</option>
                    {subtasks.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--tms-text-body)", marginBottom: 4 }}>
                  {t("Tiêu đề công việc đề xuất *", "Proposed Task Title *")}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("Ví dụ: Tối ưu truy vấn báo cáo tháng", "e.g. Optimize monthly report queries")}
                  maxLength={255}
                  required
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--tms-border-strong)",
                    background: "var(--tms-input-bg)",
                    color: "var(--tms-text)",
                    fontSize: isMobile ? 16 : 13,
                    minHeight: 38,
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--tms-text-body)", marginBottom: 4 }}>
                  {t("Mô tả / Lý do đề xuất", "Description / Rationale")}
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("Nêu ngắn gọn phạm vi hoặc kết quả dự kiến...", "Briefly outline scope or expected deliverable...")}
                  rows={2}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--tms-border-strong)",
                    background: "var(--tms-input-bg)",
                    color: "var(--tms-text)",
                    fontSize: isMobile ? 16 : 13,
                    resize: "vertical",
                  }}
                />
              </div>

              <div
                style={{
                  padding: 10,
                  borderRadius: 8,
                  background: "var(--tms-surface)",
                  border: "1px solid var(--tms-border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tms-text)" }}>
                  {t("Khung lịch trình dự kiến (tùy chọn)", "Proposed Schedule (optional)")}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--tms-text-secondary)", marginBottom: 3 }}>
                      {t("Ngày bắt đầu", "Start Date")}
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      max={dueDate || undefined}
                      onChange={(e) => setStartDate(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "7px 9px",
                        borderRadius: 7,
                        border: "1px solid var(--tms-border-strong)",
                        background: "var(--tms-input-bg)",
                        color: "var(--tms-text)",
                        fontSize: isMobile ? 16 : 12.5,
                        minHeight: 36,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--tms-text-secondary)", marginBottom: 3 }}>
                      {t("Ngày kết thúc (Deadline)", "End Date (Deadline)")}
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      min={startDate || undefined}
                      onChange={(e) => setDueDate(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "7px 9px",
                        borderRadius: 7,
                        border: "1px solid var(--tms-border-strong)",
                        background: "var(--tms-input-bg)",
                        color: "var(--tms-text)",
                        fontSize: isMobile ? 16 : 12.5,
                        minHeight: 36,
                        boxSizing: "border-box",
                      }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--tms-border-strong)",
                    background: "var(--tms-surface)",
                    color: "var(--tms-text-secondary)",
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {t("Đóng", "Close")}
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || submitting}
                  style={{
                    padding: "7px 14px",
                    borderRadius: 8,
                    border: "1px solid #0D9488",
                    background: "#0D9488",
                    color: "#FFFFFF",
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: !title.trim() || submitting ? "not-allowed" : "pointer",
                    opacity: !title.trim() || submitting ? 0.6 : 1,
                  }}
                >
                  {submitting ? t("Đang gửi...", "Submitting...") : t("Gửi đề xuất", "Submit Proposal")}
                </button>
              </div>
            </form>
          )}

          {/* Proposals List */}
          {loading ? (
            <div style={{ padding: 28, textAlign: "center", color: "#64748B", fontSize: 13 }}>
              Đang tải danh sách đề xuất...
            </div>
          ) : filtered.length === 0 ? (
            <div
              style={{
                padding: "32px 16px",
                textAlign: "center",
                borderRadius: 10,
                border: "1px dashed #CBD5E1",
                color: "#64748B",
                fontSize: 13,
              }}
            >
              {filterStatus === "pending"
                ? "Hiện không có đề xuất nào đang chờ duyệt."
                : "Chưa có đề xuất công việc nào trong nhóm."}
            </div>
          ) : (
            filtered.map((item) => {
              const isSubtaskType =
                item.proposalType === "subtask" || item.proposalType === "new_subtask";
              const parentSubtask = !isSubtaskType
                ? subtasks.find((s) => s.id === item.parentTaskId)
                : null;
              const statusStyle =
                item.status === "approved"
                  ? { label: t("Đã duyệt", "Approved"), bg: "var(--tms-success-soft)", color: "var(--tms-success-text)", border: "var(--tms-success-border)" }
                  : item.status === "rejected"
                    ? { label: t("Từ chối", "Rejected"), bg: "var(--tms-danger-soft)", color: "var(--tms-danger-text)", border: "var(--tms-danger-border)" }
                    : { label: t("Chờ duyệt", "Pending"), bg: "var(--tms-warning-soft)", color: "var(--tms-warning-text)", border: "var(--tms-warning-border)" };

              return (
                <article
                  key={item.id}
                  style={{
                    padding: 13,
                    borderRadius: 10,
                    border: "1px solid var(--tms-border)",
                    background: "var(--tms-surface-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--tms-text)", lineHeight: 1.35 }}>
                      {item.title}
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: statusStyle.bg,
                        color: statusStyle.color,
                        border: `1px solid ${statusStyle.border}`,
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      {statusStyle.label}
                    </span>
                  </div>

                  {item.description && (
                    <p style={{ margin: 0, fontSize: 12.5, color: "var(--tms-text-secondary)", lineHeight: 1.5 }}>
                      {item.description}
                    </p>
                  )}

                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 11.5, color: "var(--tms-text-muted)" }}>
                    <span
                      style={{
                        padding: "1px 7px",
                        borderRadius: 6,
                        background: "var(--tms-surface-muted)",
                        color: "var(--tms-text-body)",
                        fontWeight: 600,
                      }}
                    >
                      {isSubtaskType ? t("Task chung", "Shared Task") : t("Task cá nhân", "Individual Task")}
                    </span>
                    {parentSubtask && <span>· {t("Hạng mục:", "Parent:")} {parentSubtask.title}</span>}
                    <span>· {t("Đề xuất bởi", "By")} <strong>{getUserLabel(item.proposedBy)}</strong></span>
                    <span>· {new Date(item.createdAt).toLocaleDateString(locale === "en" ? "en-GB" : "vi-VN")}</span>
                    {(item.startDate || item.dueDate) && (
                      <span
                        style={{
                          padding: "1px 7px",
                          borderRadius: 6,
                          background: "#F0FDFA",
                          color: "#0F766E",
                          border: "1px solid #99F6E4",
                          fontWeight: 600,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {item.startDate ? new Date(item.startDate).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) : "..."}
                        {" → "}
                        {item.dueDate ? new Date(item.dueDate).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) : "..."}
                      </span>
                    )}
                  </div>

                  {item.feedback && (
                    <div
                      style={{
                        padding: "7px 10px",
                        borderRadius: 7,
                        background: "#F8FAFC",
                        borderLeft: "3px solid #0D9488",
                        fontSize: 12,
                        color: "#334155",
                      }}
                    >
                      <strong>Phản hồi:</strong> {item.feedback}
                    </div>
                  )}

                  {isOwner && item.status === "pending" && (
                    <div style={{ marginTop: 4, paddingTop: 8, borderTop: "1px solid #F1F5F9" }}>
                      {rejectingId === item.id ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          <input
                            type="text"
                            value={rejectFeedback}
                            onChange={(e) => setRejectFeedback(e.target.value)}
                            placeholder="Nhập lý do từ chối (tùy chọn)..."
                            style={{
                              width: "100%",
                              padding: "7px 10px",
                              borderRadius: 7,
                              border: "1px solid #FECACA",
                              fontSize: isMobile ? 16 : 12.5,
                            }}
                          />
                          <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(null);
                                setRejectFeedback("");
                              }}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 6,
                                border: "1px solid #CBD5E1",
                                background: "#FFFFFF",
                                color: "#475569",
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => handleReview(item.id, "rejected", rejectFeedback)}
                              style={{
                                padding: "5px 12px",
                                borderRadius: 6,
                                border: "1px solid #DC2626",
                                background: "#DC2626",
                                color: "#FFFFFF",
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              {processingId === item.id ? "Đang xử lý..." : "Xác nhận từ chối"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => {
                              setRejectingId(item.id);
                              setRejectFeedback("");
                            }}
                            style={{
                              padding: "6px 11px",
                              borderRadius: 7,
                              border: "1px solid #FECACA",
                              background: "#FFFFFF",
                              color: "#DC2626",
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Từ chối
                          </button>
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleReview(item.id, "approved")}
                            style={{
                              padding: "6px 12px",
                              borderRadius: 7,
                              border: "1px solid #0D9488",
                              background: "#0D9488",
                              color: "#FFFFFF",
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {processingId === item.id ? "Đang duyệt..." : "Duyệt & Tạo task"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
