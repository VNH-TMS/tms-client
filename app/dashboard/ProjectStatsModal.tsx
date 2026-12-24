"use client";

import { useEffect, useState } from "react";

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
  const [stats, setStats] = useState<ProjectStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    void fetch(`/api/tasks/hierarchy/projects/${projectId}/stats`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Không thể tải dữ liệu thống kê dự án");
        return res.json() as Promise<ProjectStatsData>;
      })
      .then((data) => {
        if (mounted) setStats(data);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Lỗi tải thống kê");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [projectId]);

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
        background: "rgba(15, 23, 42, 0.45)",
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
        aria-label="Thống kê tiến độ dự án"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "88vh",
          background: "#FFFFFF",
          borderRadius: 16,
          border: "1px solid #E2E8F0",
          boxShadow: "0 20px 48px rgba(15, 23, 42, 0.18)",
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
              Thống kê &amp; Tiến độ Dự án
            </strong>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#94A3B8" }}>
              {projectTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thống kê"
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 18 }}>
          {loading ? (
            <div style={{ padding: 36, textAlign: "center", color: "#64748B", fontSize: 13.5 }}>
              Đang tổng hợp số liệu dự án...
            </div>
          ) : error || !stats ? (
            <div
              role="alert"
              style={{
                padding: 14,
                borderRadius: 10,
                background: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#B91C1C",
                fontSize: 13,
              }}
            >
              {error || "Không có dữ liệu thống kê"}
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
                <div style={{ padding: 13, borderRadius: 10, border: "1px solid #99F6E4", background: "#F0FDFA" }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "#0F766E" }}>Tỷ lệ hoàn thành</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: "#0F172A", marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                    {stats.completionRate}%
                  </div>
                  <div style={{ fontSize: 11, color: "#475569" }}>
                    {stats.byStatus.done}/{stats.totalTasks} việc đã duyệt
                  </div>
                </div>

                <div style={{ padding: 13, borderRadius: 10, border: "1px solid #E2E8F0", background: "#F8FAFC" }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "#475569" }}>Đang thực hiện &amp; Duyệt</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: "#0284C7", marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                    {stats.byStatus.processing + stats.byStatus.review}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748B" }}>
                    {stats.byStatus.processing} đang làm · {stats.byStatus.review} chờ duyệt
                  </div>
                </div>

                <div
                  style={{
                    padding: 13,
                    borderRadius: 10,
                    border: `1px solid ${stats.overdueCount > 0 ? "#FECACA" : "#E2E8F0"}`,
                    background: stats.overdueCount > 0 ? "#FEF2F2" : "#F8FAFC",
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: stats.overdueCount > 0 ? "#B91C1C" : "#475569" }}>
                    Quá hạn chót
                  </div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: stats.overdueCount > 0 ? "#DC2626" : "#0F172A",
                      marginTop: 2,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {stats.overdueCount}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748B" }}>
                    {stats.dueSoonCount} việc sắp đến hạn (48h)
                  </div>
                </div>

                <div style={{ padding: 13, borderRadius: 10, border: "1px solid #E2E8F0", background: "#F8FAFC" }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: "#475569" }}>Hạng mục &amp; Kho chờ</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: "#0F172A", marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                    {stats.totalSubtasks}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748B" }}>
                    {stats.unassignedCount} việc chưa phân công
                  </div>
                </div>
              </div>

              {/* Stacked Status Distribution Bar */}
              <div style={{ padding: 14, borderRadius: 10, border: "1px solid #E2E8F0", background: "#FFFFFF" }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>
                  Phân bổ trạng thái công việc
                </div>
                <div
                  style={{
                    height: 10,
                    borderRadius: 999,
                    background: "#F1F5F9",
                    overflow: "hidden",
                    display: "flex",
                  }}
                >
                  {stats.totalTasks > 0 && (
                    <>
                      <div
                        style={{
                          width: `${(stats.byStatus.done / stats.totalTasks) * 100}%`,
                          background: "#059669",
                        }}
                        title={`Hoàn thành: ${stats.byStatus.done}`}
                      />
                      <div
                        style={{
                          width: `${(stats.byStatus.review / stats.totalTasks) * 100}%`,
                          background: "#D97706",
                        }}
                        title={`Chờ duyệt: ${stats.byStatus.review}`}
                      />
                      <div
                        style={{
                          width: `${(stats.byStatus.processing / stats.totalTasks) * 100}%`,
                          background: "#0284C7",
                        }}
                        title={`Đang thực hiện: ${stats.byStatus.processing}`}
                      />
                      <div
                        style={{
                          width: `${(stats.byStatus.todo / stats.totalTasks) * 100}%`,
                          background: "#94A3B8",
                        }}
                        title={`Chờ xử lý: ${stats.byStatus.todo}`}
                      />
                    </>
                  )}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 10, fontSize: 12, color: "#475569" }}>
                  <span><strong style={{ color: "#059669" }}>●</strong> Hoàn thành: <strong>{stats.byStatus.done}</strong></span>
                  <span><strong style={{ color: "#D97706" }}>●</strong> Chờ duyệt: <strong>{stats.byStatus.review}</strong></span>
                  <span><strong style={{ color: "#0284C7" }}>●</strong> Đang làm: <strong>{stats.byStatus.processing}</strong></span>
                  <span><strong style={{ color: "#94A3B8" }}>●</strong> Chờ xử lý: <strong>{stats.byStatus.todo}</strong></span>
                </div>
              </div>

              {/* Progress by Subtask */}
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>
                  Tiến độ theo Hạng mục (Task chung)
                </div>
                {stats.bySubtask.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: "#64748B" }}>Chưa có hạng mục nào.</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {stats.bySubtask.map((st) => (
                      <div
                        key={st.id}
                        style={{
                          padding: "10px 12px",
                          borderRadius: 9,
                          border: "1px solid #E2E8F0",
                          background: "#F8FAFC",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: "#0F172A" }}>{st.title}</span>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}>
                            {st.overdue > 0 && (
                              <span
                                style={{
                                  padding: "1px 7px",
                                  borderRadius: 999,
                                  background: "#FEF2F2",
                                  color: "#DC2626",
                                  border: "1px solid #FECACA",
                                  fontWeight: 600,
                                }}
                              >
                                {st.overdue} quá hạn
                              </span>
                            )}
                            <span style={{ color: "#475569", fontWeight: 600 }}>
                              {st.done}/{st.total} ({st.completionRate}%)
                            </span>
                          </div>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: "#E2E8F0", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${st.completionRate}%`,
                              height: "100%",
                              background: "#0D9488",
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
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>
                  Khối lượng &amp; Hiệu suất theo Thành viên
                </div>
                {stats.byAssignee.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: "#64748B" }}>Chưa có công việc nào được phân công.</div>
                ) : (
                  <div style={{ border: "1px solid #E2E8F0", borderRadius: 10, overflow: "hidden" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ background: "#F8FAFC", borderBottom: "1px solid #E2E8F0", color: "#475569" }}>
                          <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 600 }}>Thành viên</th>
                          <th style={{ padding: "8px 10px", textAlign: "center", fontWeight: 600 }}>Tổng</th>
                          <th style={{ padding: "8px 10px", textAlign: "center", fontWeight: 600 }}>Đang làm</th>
                          <th style={{ padding: "8px 10px", textAlign: "center", fontWeight: 600 }}>Chờ duyệt</th>
                          <th style={{ padding: "8px 10px", textAlign: "center", fontWeight: 600 }}>Hoàn thành</th>
                          <th style={{ padding: "8px 12px", textAlign: "right", fontWeight: 600 }}>Quá hạn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.byAssignee.map((row) => (
                          <tr key={row.userId} style={{ borderBottom: "1px solid #F1F5F9" }}>
                            <td style={{ padding: "8px 12px", fontWeight: 600, color: "#0F172A" }}>
                              {getMemberName(row.userId)}
                            </td>
                            <td style={{ padding: "8px 10px", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                              {row.total}
                            </td>
                            <td style={{ padding: "8px 10px", textAlign: "center", color: "#0284C7", fontVariantNumeric: "tabular-nums" }}>
                              {row.processing}
                            </td>
                            <td style={{ padding: "8px 10px", textAlign: "center", color: "#D97706", fontVariantNumeric: "tabular-nums" }}>
                              {row.review}
                            </td>
                            <td style={{ padding: "8px 10px", textAlign: "center", color: "#059669", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                              {row.done}
                            </td>
                            <td
                              style={{
                                padding: "8px 12px",
                                textAlign: "right",
                                color: row.overdue > 0 ? "#DC2626" : "#94A3B8",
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
