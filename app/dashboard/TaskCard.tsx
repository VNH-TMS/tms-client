"use client";

import { useState, useEffect } from "react";
import { Task } from "@/lib/services/taskService";
import { useThemeLocale } from "../components/ThemeLocaleContext";
import styles from "./TaskCard.module.css";

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, newStatus: "todo" | "processing" | "done") => void;
  onDelete: (taskId: string) => void;
  isLoading?: boolean;
}

export default function TaskCard({
  task,
  onStatusChange,
  onDelete,
  isLoading = false,
}: TaskCardProps) {
  const { locale, t } = useThemeLocale();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!confirmingDelete) return;
    const timer = setTimeout(() => setConfirmingDelete(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmingDelete]);

  const dateLocale = locale === "en" ? "en-GB" : "vi-VN";

  const getNextActions = (
    status: string,
  ): {
    label: string;
    status: "todo" | "processing" | "done";
    kind: "start" | "done" | "back" | "reopen";
  }[] => {
    switch (status) {
      case "todo":
        return [
          {
            label: t("Bắt đầu", "Start"),
            status: "processing",
            kind: "start",
          },
        ];
      case "processing":
        return [
          {
            label: t("Hoàn thành", "Done"),
            status: "done",
            kind: "done",
          },
          {
            label: t("Chờ xử lý", "To Do"),
            status: "todo",
            kind: "back",
          },
        ];
      case "done":
        return [
          {
            label: t("Mở lại", "Reopen"),
            status: "processing",
            kind: "reopen",
          },
        ];
      default:
        return [];
    }
  };

  const renderActionIcon = (kind: "start" | "done" | "back" | "reopen") => {
    switch (kind) {
      case "start":
        return (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="6 4 20 12 6 20 6 4" />
          </svg>
        );
      case "done":
        return (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        );
      case "back":
        return (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        );
      case "reopen":
        return (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        );
    }
  };

  const getTimeAgo = (dateString: string): string => {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t("Vừa xong", "Just now");
    if (diffMins < 60) return `${diffMins}${t("p", "m")}`;
    if (diffHours < 24) return `${diffHours}${t("g", "h")}`;
    if (diffDays < 7) return `${diffDays} ${t("ngày", "d")}`;
    return date.toLocaleDateString(dateLocale, {
      day: "2-digit",
      month: "2-digit",
    });
  };

  const actions = getNextActions(task.executionStatus);
  const timeAgo = getTimeAgo(task.createdAt);

  return (
    <div className={`${styles.card} ${styles[task.executionStatus]}`}>
      <div className={styles.cardContent}>
        <div className={styles.headerRow}>
          <h3 className={styles.title}>{task.title}</h3>
          <span
            className={styles.time}
            title={new Date(task.createdAt).toLocaleString(dateLocale)}
          >
            {timeAgo}
          </span>
        </div>
        {task.description && (
          <p className={styles.description}>{task.description}</p>
        )}
        {(task.startDate || task.dueDate) &&
          (() => {
            const start = task.startDate ? new Date(task.startDate) : null;
            const due = task.dueDate ? new Date(task.dueDate) : null;
            const validStart =
              start && !Number.isNaN(start.getTime()) ? start : null;
            const validDue = due && !Number.isNaN(due.getTime()) ? due : null;
            if (!validStart && !validDue) return null;
            const now = new Date();
            const isFinished = task.executionStatus === "done";
            const isOverdue = Boolean(validDue && !isFinished && validDue < now);
            const isSoon = Boolean(
              validDue &&
                !isFinished &&
                !isOverdue &&
                validDue.getTime() - now.getTime() <= 48 * 3600 * 1000,
            );
            const startLabel = validStart
              ? validStart.toLocaleDateString(dateLocale, {
                  day: "2-digit",
                  month: "2-digit",
                })
              : null;
            const dueLabel = validDue
              ? validDue.toLocaleDateString(dateLocale, {
                  day: "2-digit",
                  month: "2-digit",
                })
              : null;
            const bg = isOverdue
              ? "var(--tms-danger-soft)"
              : isSoon
                ? "var(--tms-warning-soft)"
                : "var(--tms-surface-subtle)";
            const color = isOverdue
              ? "var(--tms-danger-text)"
              : isSoon
                ? "var(--tms-warning-text)"
                : "var(--tms-text-secondary)";
            const border = isOverdue
              ? "var(--tms-danger-border)"
              : isSoon
                ? "var(--tms-warning-border)"
                : "var(--tms-border)";
            const rangeText =
              startLabel && dueLabel
                ? `${startLabel} → ${dueLabel}`
                : dueLabel
                  ? `${t("Hạn", "Due")} ${dueLabel}`
                  : `${t("Bắt đầu", "Start")} ${startLabel}`;
            const prefix = isOverdue
              ? t("Quá hạn · ", "Overdue · ")
              : isSoon
                ? t("Sắp hạn · ", "Due soon · ")
                : "";
            return (
              <div style={{ marginTop: 6 }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "2px 8px",
                    borderRadius: 999,
                    fontSize: 10.5,
                    fontWeight: 600,
                    background: bg,
                    color,
                    border: `1px solid ${border}`,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {prefix}
                  {rangeText}
                </span>
              </div>
            );
          })()}
      </div>

      <div className={styles.actions}>
        <div className={styles.actionGroup}>
          {actions.map((action) => (
            <button
              key={action.status}
              type="button"
              className={`${styles.actionBtn} ${styles[`action_${action.status}`]}`}
              onClick={() => onStatusChange(task.id, action.status)}
              disabled={isLoading}
              title={action.label}
            >
              <span className={styles.actionIcon}>
                {renderActionIcon(action.kind)}
              </span>
              <span className={styles.actionLabel}>{action.label}</span>
            </button>
          ))}
        </div>

        {confirmingDelete ? (
          <button
            type="button"
            className={styles.deleteConfirmBtn}
            onClick={() => {
              setConfirmingDelete(false);
              onDelete(task.id);
            }}
            disabled={isLoading}
            title={t("Bấm lần nữa để xóa vĩnh viễn", "Click again to delete")}
          >
            {t("Xóa?", "Delete?")}
          </button>
        ) : (
          <button
            type="button"
            className={styles.deleteBtn}
            onClick={() => setConfirmingDelete(true)}
            disabled={isLoading}
            title={t("Xóa công việc", "Delete task")}
            aria-label={t("Xóa công việc", "Delete task")}
          >
            <svg
              width="13.5"
              height="13.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
