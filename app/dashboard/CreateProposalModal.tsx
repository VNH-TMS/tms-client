"use client";

import { useState } from "react";
import styles from "./GroupDetailModal.module.css";

type ProposalType = "new_subtask" | "new_individual";

interface Subtask {
  id: string;
  title: string;
}

interface CreateProposalModalProps {
  groupId: string;
  projectId: string;
  subtasks: Subtask[];
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateProposalModal({
  groupId,
  projectId,
  subtasks,
  onClose,
  onSuccess,
}: CreateProposalModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [proposalType, setProposalType] = useState<ProposalType>("new_subtask");
  const [targetParentId, setTargetParentId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    // Validate targetParentId for individual task proposal
    if (proposalType === "new_individual" && !targetParentId) {
      setError("Vui lòng chọn Task chung làm cha cho task cá nhân");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload = {
        groupId,
        title: title.trim(),
        description: description.trim() || undefined,
        proposalType,
        targetParentId: proposalType === "new_individual" ? targetParentId : projectId,
      };

      const res = await fetch("/api/tasks/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create proposal");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể gửi đề xuất");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "540px" }}
      >
        <div className={styles.modalHeader}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#1E293B" }}>
            📝 Đề xuất Task mới
          </h2>
          <button onClick={onClose} className={styles.closeBtn}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          {error && <div className={styles.errorAlert}>⚠️ {error}</div>}

          {/* Proposal Type */}
          <div style={{ marginBottom: "20px" }}>
            <label style={{ display: "block", marginBottom: "10px", fontWeight: 600, fontSize: 13, color: "#334155" }}>
              Loại đề xuất *
            </label>
            <div style={{ display: "flex", gap: 12 }}>
              <label style={{
                flex: 1, display: "flex", alignItems: "center", gap: 8, padding: "12px 14px",
                border: proposalType === "new_subtask" ? "2px solid #10B981" : "1px solid #E2E8F0",
                borderRadius: 8, background: proposalType === "new_subtask" ? "#ECFDF5" : "#fff",
                cursor: "pointer", transition: "all 0.15s",
              }}>
                <input type="radio" name="proposalType" value="new_subtask"
                  checked={proposalType === "new_subtask"}
                  onChange={(e) => setProposalType(e.target.value as ProposalType)}
                  style={{ width: 16, height: 16, cursor: "pointer" }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: "#1E293B" }}>Task chung</div>
                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>Hạng mục mới cho dự án</div>
                </div>
              </label>

              <label style={{
                flex: 1, display: "flex", alignItems: "center", gap: 8, padding: "12px 14px",
                border: proposalType === "new_individual" ? "2px solid #6366F1" : "1px solid #E2E8F0",
                borderRadius: 8, background: proposalType === "new_individual" ? "#EEF2FF" : "#fff",
                cursor: "pointer", transition: "all 0.15s",
              }}>
                <input type="radio" name="proposalType" value="new_individual"
                  checked={proposalType === "new_individual"}
                  onChange={(e) => setProposalType(e.target.value as ProposalType)}
                  style={{ width: 16, height: 16, cursor: "pointer" }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: "#1E293B" }}>Task cá nhân</div>
                  <div style={{ fontSize: 11, color: "#64748B", marginTop: 2 }}>Công việc riêng trong hạng mục</div>
                </div>
              </label>
            </div>
          </div>

          {/* Target Parent (only for individual) */}
          {proposalType === "new_individual" && (
            <div style={{ marginBottom: "16px" }}>
              <label style={{ display: "block", marginBottom: "8px", fontWeight: 600, fontSize: 13, color: "#334155" }}>
                Task chung (cha) *
              </label>
              <select value={targetParentId} onChange={(e) => setTargetParentId(e.target.value)}
                required={proposalType === "new_individual"}
                style={{ width: "100%", padding: "10px 12px", border: "1px solid #E2E8F0",
                  borderRadius: "8px", fontSize: "16px", background: "#fff", cursor: "pointer", minHeight: "44px" }}>
                <option value="">-- Chọn task chung --</option>
                {subtasks.map((st) => (
                  <option key={st.id} value={st.id}>{st.title}</option>
                ))}
              </select>
              <p style={{ fontSize: 11, color: "#64748B", marginTop: 4, marginBottom: 0 }}>
                Task cá nhân đề xuất sẽ nằm trong hạng mục này
              </p>
            </div>
          )}

          {/* Title */}
          <div style={{ marginBottom: "16px" }}>
            <label style={{ display: "block", marginBottom: "8px", fontWeight: 600, fontSize: 13, color: "#334155" }}>
              Tiêu đề *
            </label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Thiết kế giao diện trang chủ" required maxLength={255} autoFocus
              style={{ width: "100%", padding: "10px 12px", border: "1px solid #E2E8F0",
                borderRadius: "8px", fontSize: "16px", minHeight: "44px" }} />
          </div>

          {/* Description */}
          <div style={{ marginBottom: "24px" }}>
            <label style={{ display: "block", marginBottom: "8px", fontWeight: 600, fontSize: 13, color: "#334155" }}>
              Mô tả
            </label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Thêm chi tiết về đề xuất này (tùy chọn)..." rows={3}
              style={{ width: "100%", padding: "10px 12px", border: "1px solid #E2E8F0",
                borderRadius: "8px", fontSize: "16px", resize: "vertical", minHeight: "44px" }} />
          </div>

          {/* Info box */}
          <div style={{ background: "#FEF3C7", border: "1px solid #FDE68A", borderRadius: 8,
            padding: "12px 14px", marginBottom: 20 }}>
            <p style={{ margin: 0, fontSize: 12, color: "#92400E", lineHeight: 1.5 }}>
              <strong>📌 Lưu ý:</strong> Đề xuất của bạn sẽ được gửi đến Leader để xem xét. 
              Bạn sẽ nhận được thông báo khi đề xuất được phê duyệt hoặc từ chối.
            </p>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button type="button" onClick={onClose} disabled={loading}
              style={{ padding: "10px 20px", border: "1px solid #E2E8F0", borderRadius: "8px",
                background: "#fff", color: "#64748B", fontSize: "14px", fontWeight: 600,
                cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.5 : 1,
                minHeight: "44px" }}>
              Hủy
            </button>
            <button type="submit" disabled={!title.trim() || loading}
              style={{ padding: "10px 24px", border: "none", borderRadius: "8px",
                background: !title.trim() || loading ? "#E2E8F0" : "linear-gradient(135deg, #F59E0B, #D97706)",
                color: !title.trim() || loading ? "#94A3B8" : "#fff",
                fontSize: "14px", fontWeight: 700,
                cursor: !title.trim() || loading ? "not-allowed" : "pointer",
                minHeight: "44px" }}>
              {loading ? "Đang gửi..." : "📤 Gửi đề xuất"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
