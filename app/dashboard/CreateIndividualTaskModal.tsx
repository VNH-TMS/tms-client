"use client";

import { useState } from "react";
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !assignedTo) return;

    try {
      setLoading(true);
      setError(null);
      await createIndividualTask({
        subtaskId,
        title: title.trim(),
        description: description.trim() || undefined,
        assignedTo,
        requiresEvidence,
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

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "500px" }}
      >
        <div className={styles.modalHeader}>
          <h2>Create Individual Task</h2>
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
              placeholder="e.g., Create header component"
              required
              maxLength={255}
              autoFocus
              style={{
                width: "100%",
                padding: "10px",
                border: "1px solid #ddd",
                borderRadius: "6px",
                fontSize: "14px",
              }}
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
              placeholder="Optional task details..."
              rows={3}
              style={{
                width: "100%",
                padding: "10px",
                border: "1px solid #ddd",
                borderRadius: "6px",
                fontSize: "14px",
                resize: "vertical",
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
              Assign to *
            </label>
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              required
              style={{
                width: "100%",
                padding: "10px",
                border: "1px solid #ddd",
                borderRadius: "6px",
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              <option value="">-- Select a member --</option>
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
                  fontSize: "12px",
                  color: "#ef4444",
                  marginTop: "4px",
                }}
              >
                No staff members available. Add members to the group first.
              </p>
            )}
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <input
                type="checkbox"
                checked={requiresEvidence}
                onChange={(e) => setRequiresEvidence(e.target.checked)}
                style={{
                  width: "16px",
                  height: "16px",
                  cursor: "pointer",
                }}
              />
              <span style={{ fontSize: "14px" }}>
                Yêu cầu bằng chứng/hình ảnh khi nộp duyệt
              </span>
            </label>
            <p
              style={{
                fontSize: "12px",
                color: "#6b7280",
                marginTop: "4px",
                marginLeft: "24px",
              }}
            >
              Staff phải upload evidence trước khi submit task này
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
              disabled={loading || !title.trim() || !assignedTo}
              className={styles.addMemberBtn}
            >
              {loading ? "Creating..." : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}