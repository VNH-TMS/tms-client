"use client";

import { useState, useEffect } from "react";
import { createSubtask } from "@/lib/services/hierarchyService";
import styles from "./GroupDetailModal.module.css";

interface CreateSubtaskModalProps {
  groupTaskId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateSubtaskModal({
  groupTaskId,
  onClose,
  onSuccess,
}: CreateSubtaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requiresEvidence, setRequiresEvidence] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    if (startDate && dueDate && dueDate < startDate) {
      setError("Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await createSubtask({
        groupTaskId,
        title: title.trim(),
        description: description.trim() || undefined,
        requiresEvidence,
        startDate: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined,
        dueDate: dueDate ? new Date(`${dueDate}T23:59:59`).toISOString() : undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể tạo Task chung");
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: isMobile ? "12px" : "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    fontSize: isMobile ? "16px" : "14px",
    boxSizing: "border-box",
    color: "#0f172a",
    background: "#ffffff",
    outline: "none",
    fontFamily: "inherit",
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "480px" }}
      >
        <div className={styles.modalHeader}>
          <div className={styles.modalTitle}>
            <h2>Tạo Task chung mới</h2>
            <p>Phân chia giai đoạn hoặc hạng mục lớn cho dự án</p>
          </div>
          <button type="button" onClick={onClose} className={styles.closeBtn} aria-label="Đóng">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          {error && <div className={styles.errorAlert}>{error}</div>}

          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "6px",
                fontWeight: 600,
                fontSize: "13px",
                color: "#334155",
              }}
            >
              Tiêu đề hạng mục *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Thiết kế giao diện trang chủ"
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
                marginBottom: "6px",
                fontWeight: 600,
                fontSize: "13px",
                color: "#334155",
              }}
            >
              Mô tả chi tiết
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú yêu cầu, phạm vi hoặc tiêu chí nghiệm thu..."
              rows={3}
              style={{
                ...inputStyle,
                resize: "vertical" as const,
              }}
            />
          </div>

          <div style={{ marginBottom: "22px" }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? "12px" : "10px",
                cursor: "pointer",
                minHeight: isMobile ? "44px" : "auto",
              }}
            >
              <input
                type="checkbox"
                checked={requiresEvidence}
                onChange={(e) => setRequiresEvidence(e.target.checked)}
                style={{
                  width: isMobile ? "22px" : "17px",
                  height: isMobile ? "22px" : "17px",
                  cursor: "pointer",
                  flexShrink: 0,
                  accentColor: "#0d9488",
                }}
              />
              <span style={{ fontSize: isMobile ? "15px" : "13.5px", fontWeight: 500, color: "#0f172a" }}>
                Yêu cầu nộp minh chứng cho các công việc con
              </span>
            </label>
            <p
              style={{
                fontSize: "12px",
                color: "#64748b",
                marginTop: "4px",
                marginLeft: isMobile ? "34px" : "27px",
              }}
            >
              Thành viên cần đính kèm hình ảnh kết quả trước khi gửi duyệt hoàn thành.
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
              Khung lịch trình hạng mục (tùy chọn)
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

          <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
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
              disabled={loading || !title.trim()}
              className={styles.addMemberBtn}
            >
              {loading ? "Đang tạo..." : "Tạo Task chung"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
