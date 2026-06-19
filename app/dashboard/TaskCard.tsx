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
  const getNextActions = (status: string): { label: string; status: "todo" | "processing" | "done"; icon: string }[] => {
    switch (status) {
      case "todo":
        return [{ label: "Bắt đầu", status: "processing", icon: "▶" }];
      case "processing":
        return [
          { label: "Hoàn thành", status: "done", icon: "✓" },
          { label: "Quay lại", status: "todo", icon: "↩" },
        ];
      case "done":
        return [{ label: "Mở lại", status: "processing", icon: "↻" }];
      default:
        return [];
    }
  };

  const getStatusLabel = (status: string): string => {
    switch (status) {
      case "todo": return "Cần làm";
      case "processing": return "Đang làm";
      case "done": return "Hoàn thành";
      default: return status;
    }
  };

  const actions = getNextActions(task.executionStatus);
  const timeAgo = getTimeAgo(task.createdAt);

  return (
    <div className={`${styles.card} ${styles[task.executionStatus]}`}>
      <div className={styles.cardContent}>
        <h3 className={styles.title}>{task.title}</h3>
        {task.description && <p className={styles.description}>{task.description}</p>}

        <div className={styles.meta}>
          <span className={`${styles.statusBadge} ${styles[`badge_${task.executionStatus}`]}`}>
            {getStatusLabel(task.executionStatus)}
          </span>
          <span className={styles.time} title={new Date(task.createdAt).toLocaleString("vi-VN")}>
            {timeAgo}
          </span>
        </div>
      </div>

      <div className={styles.actions}>
        {actions.map((action) => (
          <button
            key={action.status}
            className={`${styles.actionBtn} ${styles[`action_${action.status}`]}`}
            onClick={() => onStatusChange(task.id, action.status)}
            disabled={isLoading}
            title={action.label}
          >
            <span className={styles.actionIcon}>{action.icon}</span>
            <span className={styles.actionLabel}>{action.label}</span>
          </button>
        ))}
        <button
          className={styles.deleteBtn}
          onClick={() => {
            if (confirm(`Xóa task "${task.title}"?`)) {
              onDelete(task.id);
            }
          }}
          disabled={isLoading}
          title="Xóa"
        >
          ✕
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
