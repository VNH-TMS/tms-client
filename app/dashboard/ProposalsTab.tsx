"use client";

import { useState, useEffect, useCallback } from "react";
import {
  TaskProposal,
  ProposalType,
  ProposalStatus,
} from "@/lib/types/hierarchy";
import {
  createProposal,
  getGroupProposals,
  reviewProposal,
} from "@/lib/services/hierarchyService";
import styles from "./GroupTasksTab.module.css";

interface ProposalsTabProps {
  groupId: string;
  isOwner: boolean;
  currentUserId: string | null;
  usernames: Record<string, string>;
}

const PROPOSAL_TYPE_LABELS: Record<ProposalType, string> = {
  new_subtask: "Tạo Subtask mới",
  new_individual: "Tạo Task cá nhân mới",
  modify_task: "Chỉnh sửa Task",
  general: "Đề xuất chung",
};

const STATUS_LABELS: Record<ProposalStatus, string> = {
  pending: "⏳ Chờ duyệt",
  approved: "✅ Đã duyệt",
  rejected: "❌ Bị từ chối",
};

export default function ProposalsTab({
  groupId,
  isOwner,
  currentUserId,
  usernames,
}: ProposalsTabProps) {
  const [proposals, setProposals] = useState<TaskProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Create form state
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newType, setNewType] = useState<ProposalType>("general");

  // Review state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);

  const loadProposals = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getGroupProposals(
        groupId,
        filterStatus || undefined
      );
      setProposals(Array.isArray(result) ? result : []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [groupId, filterStatus]);

  useEffect(() => {
    loadProposals();
  }, [loadProposals]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      setIsCreating(true);
      await createProposal({
        groupId,
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        proposalType: newType,
      });
      setNewTitle("");
      setNewDescription("");
      setNewType("general");
      setShowCreateForm(false);
      await loadProposals();
    } catch (error) {
      alert("Không thể tạo đề xuất: " + (error as Error).message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleReview = async (proposalId: string, action: "approved" | "rejected") => {
    try {
      setIsReviewing(true);
      await reviewProposal(proposalId, {
        action,
        feedback: reviewFeedback.trim() || undefined,
      });
      setReviewingId(null);
      setReviewFeedback("");
      await loadProposals();
    } catch (error) {
      alert("Không thể xử lý đề xuất: " + (error as Error).message);
    } finally {
      setIsReviewing(false);
    }
  };

  const getUserName = (userId: string) => usernames[userId] || userId.slice(0, 8);

  if (loading) {
    return <div className={styles.loading}>Đang tải đề xuất...</div>;
  }

  return (
    <div className={styles.container}>
      {/* Filter bar */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", alignItems: "center", flexWrap: "wrap" }}>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            border: "1px solid #333",
            background: "#1a1a2e",
            color: "#fff",
            fontSize: "13px",
          }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Bị từ chối</option>
        </select>

        {!isOwner && !showCreateForm && (
          <button className={styles.createToggleBtn} onClick={() => setShowCreateForm(true)}>
            💡 Tạo Đề xuất mới
          </button>
        )}
      </div>

      {/* Create form */}
      {showCreateForm && (
        <form className={styles.createForm} onSubmit={handleCreate}>
          <h3 className={styles.createTitle}>Tạo Đề Xuất Mới</h3>
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as ProposalType)}
            style={{
              padding: "8px 12px",
              borderRadius: "6px",
              border: "1px solid #333",
              background: "#1a1a2e",
              color: "#fff",
              fontSize: "14px",
              marginBottom: "8px",
            }}
          >
            {Object.entries(PROPOSAL_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className={styles.createInput}
            placeholder="Tiêu đề đề xuất"
            maxLength={255}
            required
            disabled={isCreating}
            autoFocus
          />
          <textarea
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            className={styles.createTextarea}
            placeholder="Mô tả chi tiết (tùy chọn)"
            rows={3}
            disabled={isCreating}
          />
          <div className={styles.createActions}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={() => {
                setShowCreateForm(false);
                setNewTitle("");
                setNewDescription("");
              }}
            >
              Hủy
            </button>
            <button
              type="submit"
              className={styles.createButton}
              disabled={isCreating || !newTitle.trim()}
            >
              {isCreating ? "Đang gửi..." : "Gửi Đề xuất"}
            </button>
          </div>
        </form>
      )}

      {/* Proposals list */}
      {proposals.length === 0 ? (
        <div className={styles.empty}>
          Chưa có đề xuất nào.
          {!isOwner && " Hãy tạo đề xuất đầu tiên!"}
        </div>
      ) : (
        <div className={styles.projectsList}>
          <h3 className={styles.listTitle}>
            💡 Đề xuất ({proposals.length})
          </h3>
          {proposals.map((proposal) => (
            <div key={proposal.id} className={styles.projectCard}>
              <div className={styles.projectHeader}>
                <h4 className={styles.projectName}>{proposal.title}</h4>
                <div className={styles.projectMeta}>
                  <span
                    style={{
                      fontSize: "11px",
                      padding: "2px 8px",
                      borderRadius: "10px",
                      background:
                        proposal.status === "approved"
                          ? "#1a3a1a"
                          : proposal.status === "rejected"
                          ? "#3a1a1a"
                          : "#2a2a1a",
                      color:
                        proposal.status === "approved"
                          ? "#4caf50"
                          : proposal.status === "rejected"
                          ? "#f44336"
                          : "#ff9800",
                    }}
                  >
                    {STATUS_LABELS[proposal.status]}
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      padding: "2px 8px",
                      borderRadius: "10px",
                      background: "#1a1a3e",
                      color: "#9090ff",
                    }}
                  >
                    {PROPOSAL_TYPE_LABELS[proposal.proposalType]}
                  </span>
                </div>
              </div>
              {proposal.description && (
                <p className={styles.projectDesc}>{proposal.description}</p>
              )}
              <div className={styles.projectFooter}>
                <span className={styles.projectDate}>
                  Đề xuất bởi: {getUserName(proposal.proposedBy)} |{" "}
                  {new Date(proposal.createdAt).toLocaleDateString("vi-VN")}
                </span>
              </div>

              {/* Feedback display */}
              {proposal.feedback && (
                <div
                  style={{
                    marginTop: "8px",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    background: "#1a1a2e",
                    fontSize: "13px",
                    color: "#aaa",
                    borderLeft: "3px solid #0D9488",
                  }}
                >
                  <strong>Phản hồi:</strong> {proposal.feedback}
                  {proposal.reviewedBy && (
                    <span style={{ marginLeft: "8px", fontSize: "11px", color: "#666" }}>
                      — {getUserName(proposal.reviewedBy)}
                    </span>
                  )}
                </div>
              )}

              {/* Review actions (owner only, pending only) */}
              {isOwner && proposal.status === "pending" && (
                <div style={{ marginTop: "10px" }}>
                  {reviewingId === proposal.id ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <textarea
                        value={reviewFeedback}
                        onChange={(e) => setReviewFeedback(e.target.value)}
                        placeholder="Phản hồi (tùy chọn)"
                        rows={2}
                        style={{
                          padding: "8px",
                          borderRadius: "6px",
                          border: "1px solid #333",
                          background: "#1a1a2e",
                          color: "#fff",
                          fontSize: "13px",
                          resize: "vertical",
                        }}
                      />
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          onClick={() => handleReview(proposal.id, "approved")}
                          disabled={isReviewing}
                          style={{
                            padding: "6px 16px",
                            borderRadius: "6px",
                            border: "none",
                            background: "#4caf50",
                            color: "#fff",
                            cursor: "pointer",
                            fontSize: "13px",
                          }}
                        >
                          ✅ Duyệt
                        </button>
                        <button
                          onClick={() => handleReview(proposal.id, "rejected")}
                          disabled={isReviewing}
                          style={{
                            padding: "6px 16px",
                            borderRadius: "6px",
                            border: "none",
                            background: "#f44336",
                            color: "#fff",
                            cursor: "pointer",
                            fontSize: "13px",
                          }}
                        >
                          ❌ Từ chối
                        </button>
                        <button
                          onClick={() => {
                            setReviewingId(null);
                            setReviewFeedback("");
                          }}
                          style={{
                            padding: "6px 16px",
                            borderRadius: "6px",
                            border: "1px solid #333",
                            background: "transparent",
                            color: "#aaa",
                            cursor: "pointer",
                            fontSize: "13px",
                          }}
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setReviewingId(proposal.id)}
                      style={{
                        padding: "6px 16px",
                        borderRadius: "6px",
                        border: "1px solid #0D9488",
                        background: "transparent",
                        color: "#0D9488",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      📝 Xét duyệt
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}