import { Task } from "@/lib/services/taskService";
import styles from "./TaskCard.module.css";

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, newStatus: "Todo" | "Processing" | "Done") => void;
  isLoading?: boolean;
}

export default function TaskCard({ task, onStatusChange, isLoading = false }: TaskCardProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "Todo":
        return "#6B7280";
      case "Processing":
        return "#F59E0B";
      case "Done":
        return "#10B981";
      default:
        return "#6B7280";
    }
  };

  const getPriorityColor = (priority?: string) => {
    switch (priority) {
      case "High":
        return "#EF4444";
      case "Medium":
        return "#F97316";
      case "Low":
        return "#10B981";
      default:
        return "#6B7280";
    }
  };

  const getNextStatus = (current: string): "Todo" | "Processing" | "Done" | null => {
    if (current === "Todo") return "Processing";
    if (current === "Processing") return "Done";
    return null;
  };

  const nextStatus = getNextStatus(task.executionStatus);

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.title}>{task.title}</h3>
        {task.priority && (
          <span
            className={styles.priorityBadge}
            style={{ backgroundColor: getPriorityColor(task.priority) }}
          >
            {task.priority}
          </span>
        )}
      </div>

      {task.description && <p className={styles.description}>{task.description}</p>}

      <div className={styles.meta}>
        {task.dueDate && (
          <span className={styles.dueDate}>
            📅 {new Date(task.dueDate).toLocaleDateString("vi-VN")}
          </span>
        )}
      </div>

      <div className={styles.footer}>
        <span
          className={styles.status}
          style={{ color: getStatusColor(task.executionStatus) }}
        >
          {task.executionStatus}
        </span>

        {nextStatus && (
          <button
            className={styles.actionBtn}
            onClick={() => onStatusChange(task.id, nextStatus)}
            disabled={isLoading}
            title={`Move to ${nextStatus}`}
          >
            {isLoading ? "..." : "→"}
          </button>
        )}
      </div>
    </div>
  );
}
