"use client";

import { useEffect, useState } from "react";
import { Task, fetchPersonalTasks, updateTaskStatus } from "@/lib/services/taskService";
import TaskCard from "./TaskCard";
import styles from "./TasksBoard.module.css";

export default function TasksBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetchPersonalTasks(1, 50);
      setTasks(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks");
      console.error("Error loading tasks:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: "Todo" | "Processing" | "Done") => {
    try {
      setUpdatingTaskId(taskId);
      await updateTaskStatus(taskId, newStatus);

      // Update local state
      setTasks((prevTasks) =>
        prevTasks.map((task) =>
          task.id === taskId ? { ...task, executionStatus: newStatus } : task
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
      console.error("Error updating task:", err);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const todoTasks = tasks.filter((t) => t.executionStatus === "Todo");
  const processingTasks = tasks.filter((t) => t.executionStatus === "Processing");
  const doneTasks = tasks.filter((t) => t.executionStatus === "Done");

  return (
    <div className={styles.board}>
      <div className={styles.header}>
        <h1>My Tasks</h1>
        <p>Personal task management dashboard</p>
      </div>

      {error && <div className={styles.errorAlert}>{error}</div>}

      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner} />
          <p>Loading tasks...</p>
        </div>
      ) : (
        <div className={styles.boardContainer}>
          {/* Todo Column */}
          <div className={styles.column}>
            <div className={styles.columnHeader}>
              <h2>📋 Todo</h2>
              <span className={styles.count}>{todoTasks.length}</span>
            </div>
            <div className={styles.cardsList}>
              {todoTasks.length === 0 ? (
                <div className={styles.emptyState}>No tasks yet</div>
              ) : (
                todoTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onStatusChange={handleStatusChange}
                    isLoading={updatingTaskId === task.id}
                  />
                ))
              )}
            </div>
          </div>

          {/* Processing Column */}
          <div className={styles.column}>
            <div className={styles.columnHeader}>
              <h2>⚙️ Processing</h2>
              <span className={styles.count}>{processingTasks.length}</span>
            </div>
            <div className={styles.cardsList}>
              {processingTasks.length === 0 ? (
                <div className={styles.emptyState}>No tasks in progress</div>
              ) : (
                processingTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onStatusChange={handleStatusChange}
                    isLoading={updatingTaskId === task.id}
                  />
                ))
              )}
            </div>
          </div>

          {/* Done Column */}
          <div className={styles.column}>
            <div className={styles.columnHeader}>
              <h2>✅ Done</h2>
              <span className={styles.count}>{doneTasks.length}</span>
            </div>
            <div className={styles.cardsList}>
              {doneTasks.length === 0 ? (
                <div className={styles.emptyState}>No completed tasks</div>
              ) : (
                doneTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onStatusChange={handleStatusChange}
                    isLoading={updatingTaskId === task.id}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <div className={styles.footer}>
        <button onClick={loadTasks} className={styles.refreshBtn}>
          🔄 Refresh
        </button>
      </div>
    </div>
  );
}
