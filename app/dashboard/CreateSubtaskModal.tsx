"use client";

import { useState, useEffect } from "react";
import { createSubtask } from "@/lib/services/hierarchyService";
import { useThemeLocale } from "../components/ThemeLocaleContext";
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
  const { t } = useThemeLocale();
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
      setError(
        t(
          "Ngày kết thúc (deadline) không được nhỏ hơn ngày bắt đầu",
          "End date (deadline) cannot be earlier than start date",
        ),
      );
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
        startDate: startDate
          ? new Date(`${startDate}T00:00:00`).toISOString()
          : undefined,
        dueDate: dueDate
          ? new Date(`${dueDate}T23:59:59`).toISOString()
          : undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(
        err.message || t("Không thể tạo Task chung", "Unable to create shared task"),
      );
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: isMobile ? "12px" : "10px 12px",
    border: "1px solid var(--tms-border-strong)",
    borderRadius: "8px",
    fontSize: isMobile ? "16px" : "14px",
    boxSizing: "border-box",
    color: "var(--tms-text)",
    background: "var(--tms-input-bg)",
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
            <h2>{t("Tạo Task chung mới", "Create Shared Task")}</h2>
            <p>
              {t(
                "Phân chia giai đoạn hoặc hạng mục lớn cho dự án",
                "Organize phases or major workstreams within the project",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={styles.closeBtn}
            aria-label={t("Đóng", "Close")}
          >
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
                color: "var(--tms-text-body)",
              }}
            >
              {t("Tiêu đề hạng mục *", "Shared Task Title *")}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(
                "VD: Thiết kế giao diện trang chủ",
                "e.g. Homepage UI Design",
              )}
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
                color: "var(--tms-text-body)",
              }}
            >
              {t("Mô tả chi tiết", "Description")}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                "Ghi chú yêu cầu, phạm vi hoặc tiêu chí nghiệm thu...",
                "Notes on requirements, scope, or acceptance criteria...",
              )}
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
              <span
                style={{
                  fontSize: isMobile ? "15px" : "13.5px",
                  fontWeight: 500,
                  color: "var(--tms-text)",
                }}
              >
                {t(
                  "Yêu cầu nộp minh chứng cho các công việc con",
                  "Require proof evidence for child tasks",
                )}
              </span>
            </label>
            <p
              style={{
                fontSize: "12px",
                color: "var(--tms-text-muted)",
                marginTop: "4px",
                marginLeft: isMobile ? "34px" : "27px",
              }}
            >
              {t(
                "Thành viên cần đính kèm hình ảnh kết quả trước khi gửi duyệt hoàn thành.",
                "Members must attach proof images before submitting tasks for approval.",
              )}
            </p>
          </div>

          <div
            style={{
              marginBottom: "20px",
              padding: "12px",
              borderRadius: "10px",
              background: "var(--tms-surface-subtle)",
              border: "1px solid var(--tms-border)",
            }}
          >
            <div
              style={{
                fontSize: "12.5px",
                fontWeight: 700,
                color: "var(--tms-text)",
                marginBottom: "8px",
              }}
            >
              {t(
                "Khung lịch trình hạng mục (tùy chọn)",
                "Shared Task Schedule (optional)",
              )}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr",
                gap: "10px",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    color: "var(--tms-text-secondary)",
                    marginBottom: "4px",
                  }}
                >
                  {t("Ngày bắt đầu", "Start Date")}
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
                <label
                  style={{
                    display: "block",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    color: "var(--tms-text-secondary)",
                    marginBottom: "4px",
                  }}
                >
                  {t("Ngày kết thúc (Deadline)", "End Date (Deadline)")}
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
              {t("Hủy", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={loading || !title.trim()}
              className={styles.addMemberBtn}
            >
              {loading
                ? t("Đang tạo...", "Creating...")
                : t("Tạo Task chung", "Create Shared Task")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
