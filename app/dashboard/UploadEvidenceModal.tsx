"use client";

import { useState, useEffect } from "react";
import { IndividualTask } from "@/lib/types/hierarchy";
import { uploadEvidence } from "@/lib/services/hierarchyService";
import styles from "./GroupDetailModal.module.css";

interface UploadEvidenceModalProps {
  task: IndividualTask;
  onClose: () => void;
  onSuccess: () => void;
}

export default function UploadEvidenceModal({
  task,
  onClose,
  onSuccess,
}: UploadEvidenceModalProps) {
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!evidenceUrl.trim()) return;

    try {
      setLoading(true);
      setError(null);
      await uploadEvidence({
        taskId: task.id,
        evidenceUrl: evidenceUrl.trim(),
        notes: notes.trim() || undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to upload evidence");
    } finally {
      setLoading(false);
    }
  }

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
          <h2>Upload Evidence</h2>
          <button onClick={onClose} className={styles.closeBtn}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalBody}>
          {error && <div className={styles.errorAlert}>⚠️ {error}</div>}

          <div
            style={{
              marginBottom: "16px",
              padding: isMobile ? "14px" : "12px",
              backgroundColor: "#f8fafc",
              borderRadius: "6px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontWeight: "500", marginBottom: "4px", fontSize: isMobile ? "15px" : "14px" }}>
              Task: {task.title}
            </div>
            <div style={{ fontSize: isMobile ? "13px" : "12px", color: "#64748b" }}>
              ID: {task.id.substring(0, 8)}...
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: "500",
              }}
            >
              Evidence URL *
            </label>
            <input
              type="url"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
              placeholder="https://drive.google.com/file/... or https://imgur.com/..."
              required
              autoFocus
              style={inputStyle}
            />
            <p
              style={{
                fontSize: isMobile ? "13px" : "12px",
                color: "#64748b",
                marginTop: "4px",
              }}
            >
              Provide a link to your screenshot, document, or proof of completion
            </p>
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                marginBottom: "8px",
                fontWeight: "500",
              }}
            >
              Notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any additional context or explanation..."
              rows={3}
              style={{
                ...inputStyle,
                resize: "vertical" as const,
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className={styles.editBtn}
              style={{ flex: "unset" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !evidenceUrl.trim()}
              className={styles.addMemberBtn}
            >
              {loading ? "Uploading..." : "Upload Evidence"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}