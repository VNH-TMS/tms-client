"use client";

import { useEffect, useState } from "react";
import { useThemeLocale } from "../components/ThemeLocaleContext";

interface MemberOption {
  userId: string;
  username?: string;
  role?: string;
}

interface ProjectStatsData {
  projectId: string;
  projectTitle: string;
  totalSubtasks: number;
  totalTasks: number;
  completionRate: number;
  overdueCount: number;
  dueSoonCount: number;
  unassignedCount: number;
  byStatus: {
    todo: number;
    processing: number;
    review: number;
    done: number;
  };
  bySubtask: Array<{
    id: string;
    title: string;
    total: number;
    done: number;
    overdue: number;
    completionRate: number;
  }>;
  byAssignee: Array<{
    userId: string;
    total: number;
    done: number;
    review: number;
    processing: number;
    todo: number;
    overdue: number;
  }>;
}

interface ProjectStatsModalProps {
  projectId: string;
  projectTitle: string;
  members: MemberOption[];
  onClose: () => void;
}

export default function ProjectStatsModal({
  projectId,
  projectTitle,
  members,
  onClose,
}: ProjectStatsModalProps) {
  const { t } = useThemeLocale();
  const [stats, setStats] = useState<ProjectStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    void fetch(`/api/tasks/hierarchy/projects/${projectId}/stats`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok)
          throw new Error(
            t(
              "Không thể tải dữ liệu thống kê dự án",
              "Unable to load project analytics",
            ),
          );
        return res.json() as Promise<ProjectStatsData>;
      })
      .then((data) => {
        if (mounted) setStats(data);
      })
      .catch((err) => {
        if (mounted)
          setError(
            err instanceof Error
              ? err.message
              : t("Lỗi tải thống kê", "Failed to load analytics"),
          );
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [projectId, t]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const getMemberName = (uid: string) => {
    const found = members.find((m) => m.userId === uid);
    return found?.username || uid.slice(0, 8);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(2, 6, 23, 0.58)",
        backdropFilter: "blur(2px)",
        zIndex: 980,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Thống kê tiến độ dự án", "Project Progress & Analytics")}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "88vh",
          background: "var(--tms-surface)",
          borderRadius: 16,
          border: "1px solid var(--tms-border)",
          boxShadow: "var(--tms-shadow-lg)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "14px 20px",
            background: "#0F172A",
            color: "#F8FAFC",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <strong style={{ fontSize: 15.5, fontWeight: 700 }}>
              {t("Thống kê & Tiến độ Dự án", "Project Progress & Analytics")}
            </strong>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#94A3B8" }}>
              {projectTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Đóng bảng thống kê", "Close analytics")}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.14)",
              background: "rgba(255,255,255,0.08)",
              color: "#F8FAFC",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: 20,
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {loading ? (
            <div
              style={{
                padding: 36,
                textAlign: "center",
                color: "var(--tms-text-muted)",
                fontSize: 13.5,
              }}
            >
              {t(
                "Đang tổng hợp số liệu dự án...",
                "Compiling project analytics...",
              )}
            </div>
          ) : error || !stats ? (
            <div
              role="alert"
              style={{
                padding: 14,
                borderRadius: 10,
                background: "var(--tms-danger-soft)",
                border: "1px solid var(--tms-danger-border)",
                color: "var(--tms-danger-text)",
                fontSize: 13,
              }}
            >
              {error || t("Không có dữ liệu thống kê", "No analytics data")}
            </div>
          ) : (
            <>
              {/* 4 KPI Cards */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    padding: 13,
                    borderRadius: 10,
                    border: "1px solid var(--tms-primary-border)",
                    background: "var(--tms-primary-soft)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "var(--tms-primary-text)",
                    }}
                  >
                    {t("Tỷ lệ hoàn thành", "Completion Rate")}
                  </div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: "var(--tms-text)",
                      marginTop: 2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {stats.completionRate}%
                  </div>
                  <div style={{ fontSize: 11, color: "var(--tms-text-secondary)" }}>
                    {stats.byStatus.done}/{stats.totalTasks}{" "}
                    {t("việc đã duyệt", "approved tasks")}
                  </div>
                </div>

                <div
                  style={{
                    padding: 13,
                    borderRadius: 10,
                    border: "1px solid var(--tms-border)",
                    background: "var(--tms-surface-subtle)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "var(--tms-text-secondary)",
                    }}
                  >
                    {t("Đang thực hiện & Duyệt", "Active & Review")}
                  </div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: "var(--tms-info-text)",
                      marginTop: 2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {stats.byStatus.processing + stats.byStatus.review}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--tms-text-muted)" }}>
                    {stats.byStatus.processing} {t("đang làm", "active")} ·{" "}
                    {stats.byStatus.review} {t("chờ duyệt", "review")}
                  </div>
                </div>

                <div
                  style={{
                    padding: 13,
                    borderRadius: 10,
                    border: `1px solid ${
                      stats.overdueCount > 0
                        ? "var(--tms-danger-border)"
                        : "var(--tms-border)"
                    }`,
                    background:
                      stats.overdueCount > 0
                        ? "var(--tms-danger-soft)"
                        : "var(--tms-surface-subtle)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color:
                        stats.overdueCount > 0
                          ? "var(--tms-danger-text)"
                          : "var(--tms-text-secondary)",
                    }}
                  >
                    {t("Quá hạn chót", "Overdue")}
                  </div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color:
                        stats.overdueCount > 0
                          ? "var(--tms-danger-text)"
                          : "var(--tms-text)",
                      marginTop: 2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {stats.overdueCount}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--tms-text-muted)" }}>
                    {stats.dueSoonCount}{" "}
                    {t("việc sắp đến hạn (48h)", "due soon (48h)")}
                  </div>
                </div>

                <div
                  style={{
                    padding: 13,
                    borderRadius: 10,
                    border: "1px solid var(--tms-border)",
                    background: "var(--tms-surface-subtle)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "var(--tms-text-secondary)",
                    }}
                  >
                    {t("Hạng mục & Kho chờ", "Shared Tasks & Pool")}
                  </div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: "var(--tms-text)",
                      marginTop: 2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {stats.totalSubtasks}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--tms-text-muted)" }}>
                    {stats.unassignedCount}{" "}
                    {t("việc chưa phân công", "unassigned tasks")}
                  </div>
                </div>
              </div>

              {/* Stacked Status Distribution Bar */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: "1px solid var(--tms-border)",
                  background: "var(--tms-surface-subtle)",
                }}
              >
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "var(--tms-text)",
                    marginBottom: 8,
                  }}
                >
                  {t("Phân bổ trạng thái công việc", "Task Status Breakdown")}
                </div>
                <div
                  style={{
                    height: 10,
                    borderRadius: 999,
                    background: "var(--tms-surface-muted)",
                    overflow: "hidden",
                    display: "flex",
                  }}
                >
                  {stats.totalTasks > 0 && (
                    <>
                      <div
                        style={{
                          width: `${(stats.byStatus.done / stats.totalTasks) * 100}%`,
                          background: "#10B981",
                        }}
                      />
                      <div
                        style={{
                          width: `${(stats.byStatus.review / stats.totalTasks) * 100}%`,
                          background: "#F59E0B",
                        }}
                      />
                      <div
                        style={{
                          width: `${(stats.byStatus.processing / stats.totalTasks) * 100}%`,
                          background: "#0284C7",
                        }}
                      />
                      <div
                        style={{
                          width: `${(stats.byStatus.todo / stats.totalTasks) * 100}%`,
                          background: "#94A3B8",
                        }}
                      />
                    </>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 14,
                    marginTop: 10,
                    fontSize: 12,
                    color: "var(--tms-text-secondary)",
                  }}
                >
                  <span>
                    <strong style={{ color: "#10B981" }}>●</strong>{" "}
                    {t("Hoàn thành:", "Completed:")}{" "}
                    <strong style={{ color: "var(--tms-text)" }}>
                      {stats.byStatus.done}
                    </strong>
                  </span>
                  <span>
                    <strong style={{ color: "#F59E0B" }}>●</strong>{" "}
                    {t("Chờ duyệt:", "Review:")}{" "}
                    <strong style={{ color: "var(--tms-text)" }}>
                      {stats.byStatus.review}
                    </strong>
                  </span>
                  <span>
                    <strong style={{ color: "#0284C7" }}>●</strong>{" "}
                    {t("Đang làm:", "In Progress:")}{" "}
                    <strong style={{ color: "var(--tms-text)" }}>
                      {stats.byStatus.processing}
                    </strong>
                  </span>
                  <span>
                    <strong style={{ color: "#94A3B8" }}>●</strong>{" "}
                    {t("Chờ xử lý:", "To Do:")}{" "}
                    <strong style={{ color: "var(--tms-text)" }}>
                      {stats.byStatus.todo}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Progress by Subtask */}
              <div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "var(--tms-text)",
                    marginBottom: 8,
                  }}
                >
                  {t(
                    "Tiến độ theo Hạng mục (Task chung)",
                    "Progress by Shared Task",
                  )}
                </div>
                {stats.bySubtask.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: "var(--tms-text-muted)" }}>
                    {t("Chưa có hạng mục nào.", "No shared tasks yet.")}
                  </div>
                ) : (
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    {stats.bySubtask.map((st) => (
                      <div
                        key={st.id}
                        style={{
                          padding: "10px 12px",
                          borderRadius: 9,
                          border: "1px solid var(--tms-border)",
                          background: "var(--tms-surface-subtle)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 6,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: "var(--tms-text)",
                            }}
                          >
                            {st.title}
                          </span>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: 11.5,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            {st.overdue > 0 && (
                              <span
                                style={{
                                  padding: "1px 7px",
                                  borderRadius: 999,
                                  background: "var(--tms-danger-soft)",
                                  color: "var(--tms-danger-text)",
                                  border: "1px solid var(--tms-danger-border)",
                                  fontWeight: 600,
                                }}
                              >
                                {st.overdue} {t("quá hạn", "overdue")}
                              </span>
                            )}
                            <span
                              style={{
                                color: "var(--tms-text-secondary)",
                                fontWeight: 600,
                              }}
                            >
                              {st.done}/{st.total} ({st.completionRate}%)
                            </span>
                          </div>
                        </div>
                        <div
                          style={{
                            height: 6,
                            borderRadius: 999,
                            background: "var(--tms-surface-muted)",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${st.completionRate}%`,
                              height: "100%",
                              background: "var(--tms-primary)",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Workload by Member */}
              <div>
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: "var(--tms-text)",
                    marginBottom: 8,
                  }}
                >
                  {t(
                    "Khối lượng & Hiệu suất theo Thành viên",
                    "Member Workload & Completion",
                  )}
                </div>
                {stats.byAssignee.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: "var(--tms-text-muted)" }}>
                    {t(
                      "Chưa có công việc nào được phân công.",
                      "No tasks assigned yet.",
                    )}
                  </div>
                ) : (
                  <div
                    style={{
                      border: "1px solid var(--tms-border)",
                      borderRadius: 10,
                      overflow: "hidden",
                    }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 12.5,
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            background: "var(--tms-surface-subtle)",
                            borderBottom: "1px solid var(--tms-border)",
                            color: "var(--tms-text-secondary)",
                          }}
                        >
                          <th
                            style={{
                              padding: "8px 12px",
                              textAlign: "left",
                              fontWeight: 600,
                            }}
                          >
                            {t("Thành viên", "Member")}
                          </th>
                          <th
                            style={{
                              padding: "8px 10px",
                              textAlign: "center",
                              fontWeight: 600,
                            }}
                          >
                            {t("Tổng", "Total")}
                          </th>
                          <th
                            style={{
                              padding: "8px 10px",
                              textAlign: "center",
                              fontWeight: 600,
                            }}
                          >
                            {t("Đang làm", "Active")}
                          </th>
                          <th
                            style={{
                              padding: "8px 10px",
                              textAlign: "center",
                              fontWeight: 600,
                            }}
                          >
                            {t("Chờ duyệt", "Review")}
                          </th>
                          <th
                            style={{
                              padding: "8px 10px",
                              textAlign: "center",
                              fontWeight: 600,
                            }}
                          >
                            {t("Hoàn thành", "Done")}
                          </th>
                          <th
                            style={{
                              padding: "8px 12px",
                              textAlign: "right",
                              fontWeight: 600,
                            }}
                          >
                            {t("Quá hạn", "Overdue")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.byAssignee.map((row) => (
                          <tr
                            key={row.userId}
                            style={{
                              borderBottom: "1px solid var(--tms-border-subtle)",
                            }}
                          >
                            <td
                              style={{
                                padding: "8px 12px",
                                fontWeight: 600,
                                color: "var(--tms-text)",
                              }}
                            >
                              {getMemberName(row.userId)}
                            </td>
                            <td
                              style={{
                                padding: "8px 10px",
                                textAlign: "center",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {row.total}
                            </td>
                            <td
                              style={{
                                padding: "8px 10px",
                                textAlign: "center",
                                color: "var(--tms-info-text)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {row.processing}
                            </td>
                            <td
                              style={{
                                padding: "8px 10px",
                                textAlign: "center",
                                color: "var(--tms-warning-text)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {row.review}
                            </td>
                            <td
                              style={{
                                padding: "8px 10px",
                                textAlign: "center",
                                color: "var(--tms-success-text)",
                                fontWeight: 700,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {row.done}
                            </td>
                            <td
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                                color:
                                  row.overdue > 0
                                    ? "var(--tms-danger-text)"
                                    : "var(--tms-text-muted)",
                                fontWeight: row.overdue > 0 ? 700 : 400,
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {row.overdue}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
