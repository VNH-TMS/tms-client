"use client";

import { Task } from "@/lib/services/taskService";
import styles from "./TaskCard.module.css";

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, newStatus: "todo" | "processing" | "done") => void;
  onDelete: (taskId: string) => void;
  isLoading?: boolean;
}

export default function TaskCard({ task, onStatusChange, onDelete, isLoading = false }: TaskCardProps) {
  const getNextActions = (status: string): { label: string; status: "todo" | "processing" | "done"; kind: "start" | "done" | "back" | "reopen" }[] => {
    switch (status) {
      case "todo":
        return [{ label: "Bắt đầu", status: "processing", kind: "start" }];
      case "processing":
        return [
          { label: "Hoàn thành", status: "done", kind: "done" },
          { label: "Đưa về chờ", status: "todo", kind: "back" },
        ];
      case "done":
        return [{ label: "Mở lại", status: "processing", kind: "reopen" }];
      default:
        return [];
    }
  };

  const getStatusLabel = (status: string): string => {
    switch (status) {
      case "todo": return "Cần làm";
      case "processing": return "Đang thực hiện";
      case "done": return "Hoàn thành";
      default: return status;
    }
  };

  const renderActionIcon = (kind: "start" | "done" | "back" | "reopen") => {
    switch (kind) {
      case "start":
        return (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="6 4 20 12 6 20 6 4" />
          </svg>
        );
      case "done":
        return (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        );
      case "back":
        return (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        );
      case "reopen":
        return (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        );
    }
  };

  const actions = getNextActions(task.executionStatus);
  const timeAgo = getTimeAgo(task.createdAt);

  return (
    <div className={`${styles.card} ${styles[task.executionStatus]}`}>
      <div className={styles.cardContent}>
        <div className={styles.topMeta}>
          <span className={`${styles.statusBadge} ${styles[`badge_${task.executionStatus}`]}`}>
            <span className={styles.statusDot} />
            {getStatusLabel(task.executionStatus)}
          </span>
          <span className={styles.time} title={new Date(task.createdAt).toLocaleString("vi-VN")}>
            {timeAgo}
          </span>
        </div>

        <h3 className={styles.title}>{task.title}</h3>
        {task.description && <p className={styles.description}>{task.description}</p>}
      </div>

      <div className={styles.actions}>
        {actions.map((action) => (
          <button
            key={action.status}
            type="button"
            className={`${styles.actionBtn} ${styles[`action_${action.status}`]}`}
            onClick={() => onStatusChange(task.id, action.status)}
            disabled={isLoading}
            title={action.label}
          >
            <span className={styles.actionIcon}>{renderActionIcon(action.kind)}</span>
            <span className={styles.actionLabel}>{action.label}</span>
          </button>
        ))}
        <button
          type="button"
          className={styles.deleteBtn}
          onClick={() => {
            if (confirm(`Xóa công việc "${task.title}"?`)) {
              onDelete(task.id);
            }
          }}
          disabled={isLoading}
          title="Xóa công việc"
          aria-label="Xóa công việc"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function getTimeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Vừa xong";
  if (diffMins < 60) return `${diffMins} phút trước`;
  if (diffHours < 24) return `${diffHours} giờ trước`;
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return date.toLocaleDateString("vi-VN");
}
