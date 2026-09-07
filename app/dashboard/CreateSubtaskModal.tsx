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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setLoading(true);
      setError(null);
      await createSubtask({
        groupTaskId,
        title: title.trim(),
        description: description.trim() || undefined,
        requiresEvidence,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to create subtask");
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
          <h2>Create Subtask</h2>
          <button onClick={onClose} className={styles.closeBtn}>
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
              Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Design Homepage"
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
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details about this phase..."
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
                display: "flex",
                alignItems: "center",
                gap: isMobile ? "12px" : "8px",
                cursor: "pointer",
                minHeight: isMobile ? "44px" : "auto",
              }}
            >
              <input
                type="checkbox"
                checked={requiresEvidence}
                onChange={(e) => setRequiresEvidence(e.target.checked)}
                style={{
                  width: isMobile ? "24px" : "18px",
                  height: isMobile ? "24px" : "18px",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: isMobile ? "15px" : "14px" }}>
                Require evidence for individual tasks
              </span>
            </label>
            <p
              style={{
                fontSize: isMobile ? "13px" : "12px",
                color: "#64748b",
                marginTop: "4px",
                marginLeft: isMobile ? "36px" : "26px",
              }}
            >
              If enabled, staff must upload proof when completing tasks
            </p>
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
              disabled={loading || !title.trim()}
              className={styles.addMemberBtn}
            >
              {loading ? "Creating..." : "Create Subtask"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}