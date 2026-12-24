"use client";

import { useState, useEffect } from "react";
import { GroupMember } from "@/lib/services/groupService";
import { createIndividualTask } from "@/lib/services/hierarchyService";
import styles from "./GroupDetailModal.module.css";

interface CreateIndividualTaskModalProps {
  subtaskId: string;
  members: GroupMember[];
  usernames: Record<string, string>;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateIndividualTaskModal({
  subtaskId,
  members,
  usernames,
  onClose,
  onSuccess,
}: CreateIndividualTaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [requiresEvidence, setRequiresEvidence] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !assignedTo) return;

    if (startDate && dueDate && dueDate < startDate) {
      setError("Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await createIndividualTask({
        subtaskId,
        title: title.trim(),
        description: description.trim() || undefined,
        assignedTo,
        requiresEvidence,
        startDate: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined,
        dueDate: dueDate ? new Date(`${dueDate}T23:59:59`).toISOString() : undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to create task");
    } finally {
      setLoading(false);
    }
  }

  const getDisplayName = (userId: string): string => {
    const member = members.find((m) => m.userId === userId);
    if (member?.username) return member.username;
    if (usernames[userId]) return usernames[userId];
    return userId.substring(0, 8);
  };

  // Mobile-aware input styles (font ≥ 16px prevents iOS zoom)
  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: isMobile ? "12px" : "10px",
    border: "1px solid #ddd",
    borderRadius: "6px",
    fontSize: isMobile ? "16px" : "14px",
    boxSizing: "border-box",
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "500px" }}
      >
        <div className={styles.modalHeader}>
          <div className={styles.modalTitle}>
            <h2>Tạo công việc cá nhân</h2>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          {error && <div className={styles.errorAlert}>⚠️ {error}</div>}

          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: "500",
              }}
            >
              Tiêu đề công việc *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Thiết kế thanh điều hướng"
              required
              maxLength={255}
              autoFocus
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: "500",
              }}
            >
              Mô tả
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Chi tiết công việc (tùy chọn)..."
              rows={3}
              style={{
                ...inputStyle,
                resize: "vertical" as const,
              }}
            />
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: "500",
              }}
            >
              Giao cho *
            </label>
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              required
              style={{
                ...inputStyle,
                cursor: "pointer",
                minHeight: isMobile ? "44px" : "auto",
              }}
            >
              <option value="">-- Chọn thành viên --</option>
              {members
                .filter((m) => m.role === "staff")
                .map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {getDisplayName(member.userId)}
                  </option>
                ))}
            </select>
            {members.filter((m) => m.role === "staff").length === 0 && (
              <p
                style={{
                  fontSize: isMobile ? "13px" : "12px",
                  color: "#ef4444",
                  marginTop: "4px",
                }}
              >
                Chưa có thành viên trong nhóm. Vui lòng mời thành viên trước.
              </p>
            )}
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? "12px" : "8px",
                cursor: "pointer",
                userSelect: "none",
                minHeight: isMobile ? "44px" : "auto",
              }}
            >
              <input
                type="checkbox"
                checked={requiresEvidence}
                onChange={(e) => setRequiresEvidence(e.target.checked)}
                style={{
                  width: isMobile ? "24px" : "16px",
                  height: isMobile ? "24px" : "16px",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: isMobile ? "15px" : "14px" }}>
                Yêu cầu bằng chứng/hình ảnh khi nộp duyệt
              </span>
            </label>
            <p
              style={{
                fontSize: isMobile ? "13px" : "12px",
                color: "#6b7280",
                marginTop: "4px",
                marginLeft: isMobile ? "36px" : "24px",
              }}
            >
              Staff phải upload evidence trước khi submit task này
            </p>
          </div>

          <div
            style={{
              marginBottom: "20px",
              padding: "12px",
              borderRadius: "10px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#0f172a", marginBottom: "8px" }}>
              Khung lịch trình thực hiện (tùy chọn)
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                gap: "10px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>
                  Ngày bắt đầu
                </label>
                <input
                  type="date"
                  value={startDate}
                  max={dueDate || undefined}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11.5px", fontWeight: 600, color: "#475569", marginBottom: "4px" }}>
                  Ngày kết thúc (Deadline)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  min={startDate || undefined}
                  onChange={(e) => setDueDate(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className={styles.editBtn}
              style={{ flex: "unset" }}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading || !title.trim() || !assignedTo}
              className={styles.addMemberBtn}
            >
              {loading ? "Đang tạo..." : "Tạo công việc"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}