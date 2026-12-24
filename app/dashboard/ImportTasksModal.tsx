"use client";

import { useState, useEffect } from "react";
import {
  downloadImportTemplate,
  previewImportGroupTasks,
  importGroupTasks,
  BulkImportResult,
} from "@/lib/services/hierarchyService";
import { useThemeLocale } from "../components/ThemeLocaleContext";

interface ImportTasksModalProps {
  onClose: () => void;
  onSuccess: () => void;
  currentGroupId?: string;
  currentGroupName?: string;
}

const T = {
  bg: "var(--tms-surface-subtle)", surface: "var(--tms-surface)", primary: "#0D9488",
  primaryLight: "var(--tms-primary-soft)", primaryDark: "#0F766E",
  success: "var(--tms-success)", successLight: "var(--tms-success-soft)",
  warning: "var(--tms-warning)", warningLight: "var(--tms-warning-soft)",
  danger: "var(--tms-danger)", dangerLight: "var(--tms-danger-soft)",
  text: "var(--tms-text)", textSecondary: "var(--tms-text-secondary)", textMuted: "var(--tms-text-muted)",
  border: "var(--tms-border)", borderLight: "var(--tms-border-subtle)",
  shadowLg: "var(--tms-shadow-lg)",
  radius: 12, radiusSm: 8,
};

export default function ImportTasksModal({ onClose, onSuccess, currentGroupId, currentGroupName }: ImportTasksModalProps) {
  const { t } = useThemeLocale();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<BulkImportResult | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "importing" | "result">("upload");
  const [allowCrossGroup, setAllowCrossGroup] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);

  // Compute effective importable count based on cross-group filter
  const effectiveCount = (() => {
    if (!previewResult?.validTasks) return previewResult?.successCount ?? 0;
    if (!currentGroupId) return previewResult.successCount;
    // New project tasks always count (they'll be created in currentGroup)
    const newCount = previewResult.validTasks.filter(t => t.isNewProject).length;
    const existingTasks = previewResult.validTasks.filter(t => !t.isNewProject);
    const sameCount = existingTasks.filter(t => t.groupId === currentGroupId).length;
    const crossCount = existingTasks.filter(t => t.groupId !== currentGroupId).length;
    return newCount + sameCount + (allowCrossGroup ? crossCount : 0);
  })();

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  async function handleDownloadTemplate() {
    try {
      setError(null);
      const blob = await downloadImportTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "import-tasks-template.xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || "Không thể tải file mẫu");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      setError(`File quá lớn (${(f.size / 1024 / 1024).toFixed(1)}MB). Tối đa 5MB.`);
      setFile(null);
      return;
    }
    const ok = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
    ];
    if (!ok.includes(f.type) && !f.name.match(/\.(xlsx|xls)$/i)) {
      setError("Chỉ chấp nhận file Excel (.xlsx hoặc .xls)");
      setFile(null);
      return;
    }
    setFile(f);
    setError(null);
    setPreviewResult(null);
    setStep("upload");
  }

  async function handlePreview() {
    if (!file) return;
    try {
      setLoading(true);
      setError(null);
      const result = await previewImportGroupTasks(file, currentGroupId);
      setPreviewResult(result);
      setStep("preview");
    } catch (err: any) {
      setError(err.message || "Preview failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!file) return;
    try {
      setLoading(true);
      setError(null);
      setStep("importing");
      const result = await importGroupTasks(file, currentGroupId, allowCrossGroup);
      setImportResult(result);
      setStep("result");
      onSuccess();
    } catch (err: any) {
      setError(err.message || "Import failed");
      setStep("preview");
    } finally {
      setLoading(false);
    }
  }

  const cell: React.CSSProperties = {
    padding: "6px 10px", fontSize: 12,
    border: `1px solid ${T.border}`, textAlign: "left", whiteSpace: "nowrap",
  };
  const hCell: React.CSSProperties = {
    ...cell, background: T.primaryDark, color: "#fff", fontWeight: 700, fontSize: 11,
  };
  const eCell: React.CSSProperties = {
    ...cell, background: T.primaryLight, color: T.textSecondary,
    fontStyle: "italic", fontSize: 11,
  };

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)",
      backdropFilter: "blur(4px)", display: "flex", alignItems: "center",
      justifyContent: "center", zIndex: 1000, padding: isMobile ? 8 : 16,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, boxShadow: T.shadowLg,
        width: "100%", maxWidth: isMobile ? "100%" : 720,
        maxHeight: isMobile ? "95vh" : "85vh",
        display: "flex", flexDirection: "column", overflow: "hidden",
      }}>
        <div style={{
          padding: "16px 20px", borderBottom: `1px solid ${T.border}`,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: T.bg, flexShrink: 0,
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: T.text }}>
              {t("Nhập công việc từ Excel", "Import Tasks from Excel")}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: T.textSecondary }}>
              {t("Tạo hàng loạt Task chung & Task cá nhân từ file Excel", "Bulk create Shared Tasks & Individual Tasks from an Excel spreadsheet")}
            </p>
          </div>
          <button onClick={onClose} style={{
            background: "none", border: "none", cursor: "pointer",
            padding: 6, borderRadius: "50%", color: T.textMuted, fontSize: 18,
          }}>{"✕"}</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: isMobile ? "16px" : "20px 24px" }}>
          <div style={{
            background: T.bg, border: `1px solid ${T.border}`,
            borderRadius: T.radiusSm, padding: isMobile ? 12 : 16, marginBottom: 20,
          }}>
            <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 700, color: T.text }}>
              {"📋 Cấu trúc file Excel (5 cột)"}
            </h3>
            <div style={{ overflowX: "auto", marginBottom: 14 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, minWidth: 520 }}>
                <thead><tr>
                  <th style={{ ...cell, background: T.borderLight, fontWeight: 700, width: 30 }}>{"Cột"}</th>
                  <th style={{ ...cell, background: T.borderLight, fontWeight: 700 }}>{"Tên cột"}</th>
                  <th style={{ ...cell, background: T.borderLight, fontWeight: 700, width: 65 }}>{"Bắt buộc"}</th>
                  <th style={{ ...cell, background: T.borderLight, fontWeight: 700 }}>{"Mô tả"}</th>
                </tr></thead>
                <tbody>
                  <tr><td style={cell}><strong>A</strong></td><td style={cell}>{"Tên dự án"}</td>
                    <td style={{ ...cell, textAlign: "center" }}>{"✅ Có"}</td>
                    <td style={cell}>{"Tên dự án đã có hoặc dự án mới (tự động tạo mới nếu chưa có). Hỗ trợ \"TênNhóm::TênDựÁn\" nếu trùng tên"}</td></tr>
                  <tr><td style={cell}><strong>B</strong></td><td style={cell}>{"Task chung"}</td>
                    <td style={{ ...cell, textAlign: "center", color: T.warning }}>{"⚡ 1 trong 2"}</td>
                    <td style={cell}>{"Tiêu đề Task chung (Subtask) - sẽ là cha của các Task cá nhân bên dưới"}</td></tr>
                  <tr><td style={cell}><strong>C</strong></td><td style={cell}>{"Task cá nhân"}</td>
                    <td style={{ ...cell, textAlign: "center", color: T.warning }}>{"⚡ 1 trong 2"}</td>
                    <td style={cell}>{"Tiêu đề Task cá nhân (Individual) - thuộc Task chung gần nhất phía trên"}</td></tr>
                  <tr><td style={cell}><strong>D</strong></td><td style={cell}>{"Staff"}</td>
                    <td style={{ ...cell, textAlign: "center" }}>{"🔗 Nếu C"}</td>
                    <td style={cell}>{"Username staff (bắt buộc khi điền cột C)"}</td></tr>
                  <tr><td style={cell}><strong>E</strong></td><td style={cell}>{"Bằng chứng"}</td>
                    <td style={{ ...cell, textAlign: "center" }}>{"❌ Không"}</td>
                    <td style={cell}>{"\u0110iền \"x\" nếu yêu cầu nộp bằng chứng"}</td></tr>
                </tbody>
              </table>
            </div>
            <div style={{
              background: T.warningLight, border: "1px solid #FDE68A",
              borderRadius: 6, padding: "10px 12px", marginBottom: 14,
              fontSize: 12, color: "#92400E", lineHeight: 1.6,
            }}>
              <strong>{"⚠️ Quy tắc quan trọng:"}</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                <li>{"Mỗi dòng chỉ điền "}<strong>{"1 trong 2"}</strong>{" cột B hoặc C"}</li>
                <li>{"Dự án (cột A): nếu chưa tồn tại sẽ "}<strong>{"tự động tạo dự án mới"}</strong>{" trong nhóm hiện tại"}</li>
                <li>{"Task cá nhân (cột C) thuộc về "}<strong>{"Task chung gần nhất phía trên"}</strong>{" cùng dự án"}</li>
                <li>{"Cột D (Staff) "}<strong>{"bắt buộc"}</strong>{" khi điền cột C"}</li>
                <li>{"Tối đa "}<strong>{"100 dòng"}</strong>{" dữ liệu, file ≤ "}<strong>{"5MB"}</strong></li>
              </ul>
            </div>
            <h4 style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 600, color: T.textSecondary }}>
              {"📝 Ví dụ minh họa:"}
            </h4>
            <div style={{ overflowX: "auto", marginBottom: 12 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11, minWidth: 520 }}>
                <thead><tr>
                  <th style={hCell}>{"A. Tên dự án"}</th>
                  <th style={hCell}>{"B. Task chung"}</th>
                  <th style={hCell}>{"C. Task cá nhân"}</th>
                  <th style={hCell}>{"D. Staff"}</th>
                  <th style={hCell}>{"E. Bằng chứng"}</th>
                </tr></thead>
                <tbody>
                  <tr>
                    <td style={eCell}>{"[Tên dự án của bạn]"}</td>
                    <td style={{ ...eCell, fontWeight: 600, color: T.primary }}>{"Thiết kế giao diện"}</td>
                    <td style={eCell}></td><td style={eCell}></td><td style={eCell}></td>
                  </tr>
                  <tr>
                    <td style={eCell}>{"[Tên dự án của bạn]"}</td><td style={eCell}></td>
                    <td style={{ ...eCell, fontWeight: 600, color: T.success }}>{"Thiết kế banner"}</td>
                    <td style={eCell}>{"[username staff]"}</td><td style={eCell}>{"x"}</td>
                  </tr>
                  <tr>
                    <td style={eCell}>{"[Tên dự án của bạn]"}</td><td style={eCell}></td>
                    <td style={{ ...eCell, fontWeight: 600, color: T.success }}>{"Viết content"}</td>
                    <td style={eCell}>{"[username staff]"}</td><td style={eCell}></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 12, fontWeight: 600, color: T.primaryDark }}>
              {"💡 Lưu ý: Thay [Tên dự án của bạn] và [username staff] bằng dữ liệu thật (dự án chưa có sẽ tự động tạo mới)"}
            </p>
            <p style={{ margin: 0, fontSize: 11, color: T.textMuted, fontStyle: "italic" }}>
              {"→ Kết quả: tạo 1 Task chung + 2 Task cá nhân bên dưới (cấu trúc 3 tầng: Dự án → Task chung → Task cá nhân)"}
            </p>
          </div>

          {step === "upload" && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
                <button onClick={handleDownloadTemplate} style={{
                  padding: "8px 16px", background: T.primaryLight, color: T.primary,
                  border: `1px solid ${T.primary}30`, borderRadius: T.radiusSm,
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                  minHeight: isMobile ? 44 : "auto",
                }}>{"📄 Tải file mẫu (.xlsx)"}</button>
                <span style={{ fontSize: 11, color: T.textMuted }}>
                  {"File mẫu có sẵn dữ liệu ví dụ — xóa trước khi nhập"}
                </span>
              </div>
              <div style={{
                border: `2px dashed ${file ? T.success : T.border}`,
                borderRadius: T.radiusSm, padding: "20px", textAlign: "center",
                background: file ? T.successLight : T.bg,
                transition: "all 0.2s ease", marginBottom: 16,
              }}>
                <input type="file" accept=".xlsx,.xls" onChange={handleFileChange}
                  id="import-file-input" style={{ display: "none" }} />
                <label htmlFor="import-file-input" style={{
                  cursor: "pointer", display: "flex", flexDirection: "column",
                  alignItems: "center", gap: 8,
                }}>
                  {file ? (
                    <>
                      <span style={{ fontSize: 28 }}>{"✅"}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: T.success }}>{file.name}</span>
                      <span style={{ fontSize: 11, color: T.textMuted }}>
                        {`(${(file.size / 1024).toFixed(0)} KB) — Bấm để chọn file khác`}
                      </span>
                    </>
                  ) : (
                    <>
                      <span style={{ fontSize: 28 }}>{"📂"}</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: T.textSecondary }}>
                        {"Bấm để chọn file Excel"}
                      </span>
                      <span style={{ fontSize: 11, color: T.textMuted }}>
                        {".xlsx hoặc .xls • Tối đa 5MB • Tối đa 100 dòng"}
                      </span>
                    </>
                  )}
                </label>
              </div>
              {error && (
                <div style={{
                  background: T.dangerLight, border: "1px solid #FECACA",
                  borderRadius: 6, padding: "10px 12px", marginBottom: 16,
                  fontSize: 13, color: "#991B1B",
                }}>{"❌ "}{error}</div>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button onClick={onClose} style={{
                  padding: "8px 20px", background: T.bg, border: `1px solid ${T.border}`,
                  borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                  cursor: "pointer", color: T.textSecondary, minHeight: isMobile ? 44 : "auto",
                }}>{"\u0110óng"}</button>
                <button onClick={handlePreview} disabled={!file || loading} style={{
                  padding: "8px 20px",
                  background: file && !loading ? T.primary : "#CBD5E1",
                  color: "#fff", border: "none", borderRadius: T.radiusSm,
                  fontSize: 13, fontWeight: 600,
                  cursor: file && !loading ? "pointer" : "not-allowed",
                  minHeight: isMobile ? 44 : "auto",
                }}>{loading ? "⏳ \u0110ang kiểm tra..." : "🔍 Xem trước & Kiểm tra"}</button>
              </div>
            </>
          )}

          {step === "preview" && previewResult && (
            <>
              <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 100, background: T.bg, border: `1px solid ${T.border}`, borderRadius: T.radiusSm, padding: "10px 14px", textAlign: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: T.text }}>{previewResult.totalRows}</div>
                  <div style={{ fontSize: 11, color: T.textMuted }}>{"Tổng dòng"}</div>
                </div>
                <div style={{ flex: 1, minWidth: 100, background: T.successLight, border: "1px solid #A7F3D0", borderRadius: T.radiusSm, padding: "10px 14px", textAlign: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 700, color: T.success }}>{effectiveCount}</div>
                  <div style={{ fontSize: 11, color: T.success }}>{"Hợp lệ"}</div>
                </div>
                {(previewResult.failedCount ?? 0) > 0 && (
                  <div style={{ flex: 1, minWidth: 100, background: T.dangerLight, border: "1px solid #FECACA", borderRadius: T.radiusSm, padding: "10px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: 20, fontWeight: 700, color: T.danger }}>{previewResult.failedCount}</div>
                    <div style={{ fontSize: 11, color: T.danger }}>{"Lỗi"}</div>
                  </div>
                )}
              </div>
              {previewResult.errors.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: T.danger }}>{"❌ Chi tiết lỗi:"}</h4>
                  <div style={{ maxHeight: 160, overflowY: "auto", border: "1px solid #FECACA", borderRadius: 6, padding: 10, background: T.dangerLight }}>
                    {previewResult.errors.map((err, idx) => (
                      <p key={idx} style={{ fontSize: 12, marginBottom: 5, color: "#991B1B", lineHeight: 1.4 }}>
                        <strong>{"Dòng "}{err.row}:</strong>{" "}
                        {err.message || `${err.field} - ${err.error}`}
                      </p>
                    ))}
                  </div>
                </div>
              )}
              {(previewResult.validTasks?.length ?? 0) > 0 && (() => {
                // Separate tasks into 3 categories
                const hasCrossGroupContext = !!(currentGroupId && currentGroupName);
                const newProjectTasks = previewResult.validTasks!.filter(t => t.isNewProject);
                const existingTasks = previewResult.validTasks!.filter(t => !t.isNewProject);
                const sameGroupTasks = hasCrossGroupContext
                  ? existingTasks.filter(t => t.groupId === currentGroupId)
                  : existingTasks;
                const crossGroupTasks = hasCrossGroupContext
                  ? existingTasks.filter(t => t.groupId !== currentGroupId)
                  : [];

                // Helper: build project hierarchy tree from a list of tasks
                type SubtaskEntry = { taskChungTitle: string; row: number; individuals: Array<{ row: number; taskCaNhanTitle: string; staffUsername?: string; requiresEvidence: boolean; isMember: boolean }> };
                type ProjectEntry = { projectName: string; groupName: string; subtasks: Map<string, SubtaskEntry> };
                const buildProjectMap = (tasks: typeof previewResult.validTasks) => {
                  const pm = new Map<string, ProjectEntry>();
                  (tasks ?? []).forEach(task => {
                    const key = `${task.projectName}|||${task.groupName}`;
                    if (!pm.has(key)) pm.set(key, { projectName: task.projectName, groupName: task.groupName, subtasks: new Map() });
                    const proj = pm.get(key)!;
                    if (task.taskChungTitle) {
                      proj.subtasks.set(task.taskChungTitle, { taskChungTitle: task.taskChungTitle, row: task.row, individuals: [] });
                    } else if (task.taskCaNhanTitle) {
                      const lastKey = Array.from(proj.subtasks.keys()).pop();
                      if (lastKey) proj.subtasks.get(lastKey)!.individuals.push({ row: task.row, taskCaNhanTitle: task.taskCaNhanTitle, staffUsername: task.staffUsername, requiresEvidence: task.requiresEvidence, isMember: task.isMember });
                    }
                  });
                  return pm;
                };

                // Render a project tree block
                const renderTree = (pm: Map<string, ProjectEntry>, isCrossGroup: boolean, isNewProject: boolean = false) =>
                  Array.from(pm.values()).map((project, pIdx) => (
                    <div key={pIdx} style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: isNewProject ? "#2563EB" : isCrossGroup ? T.warning : T.primary, marginBottom: 4 }}>
                        {isNewProject ? "🆕" : "📂"} {project.projectName} <span style={{ fontSize: 11, fontWeight: 500, color: isNewProject ? "#3B82F6" : isCrossGroup ? "#92400E" : T.textSecondary }}>({isNewProject ? "dự án mới" : project.groupName})</span>
                      </div>
                      {Array.from(project.subtasks.values()).map((subtask, sIdx) => (
                        <div key={sIdx} style={{ marginLeft: 12, marginBottom: 6 }}>
                          <div style={{ fontSize: 11, color: T.text, marginBottom: 2 }}>
                            <strong style={{ color: T.primary }}>Dòng {subtask.row}:</strong> 📋 {subtask.taskChungTitle}
                          </div>
                          {subtask.individuals.map((ind, iIdx) => (
                            <div key={iIdx} style={{ marginLeft: 24, fontSize: 11, color: T.textSecondary, marginBottom: 1, display: "flex", alignItems: "center", gap: 4 }}>
                              <span><strong style={{ color: T.success }}>Dòng {ind.row}:</strong> ✅ {ind.taskCaNhanTitle}</span>
                              {ind.staffUsername && (
                                <span style={{ fontSize: 10, padding: "1px 4px", borderRadius: 3, background: ind.isMember ? "#DBEAFE" : "#FEF3C7", color: ind.isMember ? "#1E40AF" : "#92400E", fontWeight: 600 }}>
                                  {ind.staffUsername} {!ind.isMember && "(cần mời)"}
                                </span>
                              )}
                              {ind.requiresEvidence && (
                                <span style={{ fontSize: 10, padding: "1px 4px", borderRadius: 3, background: "#FCE7F3", color: "#BE185D", fontWeight: 600 }}>
                                  📎 Cần BC
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ));

                const sameGroupMap = buildProjectMap(sameGroupTasks);
                const crossGroupMap = buildProjectMap(crossGroupTasks);
                const newProjectMap = buildProjectMap(newProjectTasks);

                return (
                  <div style={{ marginBottom: 16 }}>
                    {/* New projects (blue) */}
                    {newProjectTasks.length > 0 && (
                      <>
                        <div style={{ background: "#EFF6FF", border: "1px solid #93C5FD", borderRadius: 6, padding: "10px 14px", marginBottom: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                            <span style={{ fontSize: 16 }}>{"🆕"}</span>
                            <strong style={{ fontSize: 13, color: "#1E40AF" }}>
                              {newProjectTasks.length} task(s) thuộc dự án mới
                              {currentGroupName && <> (sẽ tạo trong &quot;{currentGroupName}&quot;)</>}
                            </strong>
                          </div>
                          <p style={{ fontSize: 12, color: "#1E3A5F", marginBottom: 10, lineHeight: 1.5 }}>
                            {"Các dự án dưới đây chưa tồn tại và sẽ được tạo mới tự động khi import."}
                          </p>
                          <div style={{ maxHeight: 150, overflowY: "auto", border: "1px solid #BFDBFE", borderRadius: 6, padding: 10, background: "#F0F7FF" }}>
                            {renderTree(newProjectMap, false, true)}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Same-group tasks (green) */}
                    {sameGroupTasks.length > 0 && (
                      <>
                        <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: T.success }}>{"✅ Tasks thuộc dự án đã có (cùng nhóm):"}</h4>
                        <div style={{ maxHeight: 200, overflowY: "auto", border: "1px solid #A7F3D0", borderRadius: 6, padding: 10, background: T.successLight }}>
                          {renderTree(sameGroupMap, false)}
                        </div>
                      </>
                    )}

                    {/* Cross-group warning */}
                    {crossGroupTasks.length > 0 && (
                      <div style={{ marginTop: 12, background: T.warningLight, border: "1px solid #FDE68A", borderRadius: T.radiusSm, padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                          <span style={{ fontSize: 16 }}>⚠️</span>
                          <strong style={{ fontSize: 13, color: "#92400E" }}>
                            {crossGroupTasks.length} task(s) thuộc nhóm khác
                            {currentGroupName && <> (không phải &quot;{currentGroupName}&quot;)</>}
                          </strong>
                        </div>
                        <p style={{ fontSize: 12, color: "#78350F", marginBottom: 10, lineHeight: 1.5 }}>
                          {"Các task dưới đây sẽ được tạo ở dự án thuộc nhóm khác, không phải nhóm bạn đang mở. Bật toggle bên dưới nếu bạn muốn import chúng."}
                        </p>
                        <div style={{ maxHeight: 150, overflowY: "auto", border: "1px solid #FDE68A", borderRadius: 6, padding: 10, background: "#FFFDF5", marginBottom: 10 }}>
                          {renderTree(crossGroupMap, true)}
                        </div>
                        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#92400E" }}>
                          <input
                            type="checkbox"
                            checked={allowCrossGroup}
                            onChange={(e) => setAllowCrossGroup(e.target.checked)}
                            style={{ width: 16, height: 16, cursor: "pointer", accentColor: T.warning }}
                          />
                          {"Cho phép import vào dự án thuộc nhóm khác"}
                        </label>
                      </div>
                    )}

                    {/* Edge case: all tasks are cross-group and toggle is OFF */}
                    {sameGroupTasks.length === 0 && crossGroupTasks.length > 0 && !allowCrossGroup && (
                      <p style={{ fontSize: 12, color: "#991B1B", fontWeight: 600, marginTop: 8 }}>
                        {"⛔ Không có task nào thuộc nhóm hiện tại. Bật toggle ở trên để cho phép import."}
                      </p>
                    )}
                  </div>
                );
              })()}
              {error && (
                <div style={{ background: T.dangerLight, border: "1px solid #FECACA", borderRadius: 6, padding: "10px 12px", marginBottom: 16, fontSize: 13, color: "#991B1B" }}>{"❌ "}{error}</div>
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button onClick={() => setStep("upload")} style={{
                  padding: "8px 20px", background: T.bg, border: `1px solid ${T.border}`,
                  borderRadius: T.radiusSm, fontSize: 13, fontWeight: 600,
                  cursor: "pointer", color: T.textSecondary, minHeight: isMobile ? 44 : "auto",
                }}>{"← Quay lại"}</button>
                <button onClick={handleImport}
                  disabled={loading || effectiveCount === 0} style={{
                  padding: "8px 20px",
                  background: !loading && effectiveCount > 0 ? T.success : "#CBD5E1",
                  color: "#fff", border: "none", borderRadius: T.radiusSm,
                  fontSize: 13, fontWeight: 600,
                  cursor: !loading && effectiveCount > 0 ? "pointer" : "not-allowed",
                  minHeight: isMobile ? 44 : "auto",
                }}>{loading ? "⏳ \u0110ang import..." : `✅ Import ${effectiveCount} tasks`}</button>
              </div>
            </>
          )}

          {step === "importing" && (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <p style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: T.text }}>{"⏳ \u0110ang import tasks..."}</p>
              <p style={{ fontSize: 13, color: T.textSecondary }}>{"Vui lòng đợi, đang tạo tasks và gửi thông báo."}</p>
            </div>
          )}

          {step === "result" && importResult && (
            <>
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>{"✅"}</div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: T.success, marginBottom: 8 }}>{"Import thành công!"}</h3>
                <p style={{ fontSize: 13, color: T.textSecondary }}>
                  {"Đã tạo "}<strong>{importResult.successCount}</strong>{" tasks"}
                  {(importResult.newProjectsCreated ?? 0) > 0 && (
                    <> {" và "}<strong style={{ color: "#2563EB" }}>{importResult.newProjectsCreated}</strong>{" dự án mới"}</>
                  )}
                </p>
              </div>

              {/* Empty projects warning */}
              {importResult.emptyProjects && importResult.emptyProjects.length > 0 && (
                <div style={{ background: "#FEF3C7", border: "1px solid #FDE68A", borderRadius: 6, padding: "12px 14px", marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 18 }}>{"⚠️"}</span>
                    <strong style={{ fontSize: 13, color: "#92400E" }}>{"Cảnh báo: Dự án trống"}</strong>
                  </div>
                  <p style={{ fontSize: 12, color: "#78350F", marginBottom: 8, lineHeight: 1.5 }}>
                    {"Các dự án sau đã được tạo nhưng không có task con nào được thêm vào do lỗi. Vui lòng kiểm tra lại hoặc xóa dự án này:"}
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12, color: "#92400E", fontWeight: 600 }}>
                    {importResult.emptyProjects.map((proj, idx) => (
                      <li key={idx} style={{ marginBottom: 4 }}>{proj}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Show errors if any */}
              {importResult.errors.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: T.danger }}>{"❌ Một số task bị lỗi:"}</h4>
                  <div style={{ maxHeight: 160, overflowY: "auto", border: "1px solid #FECACA", borderRadius: 6, padding: 10, background: T.dangerLight }}>
                    {importResult.errors.map((err, idx) => (
                      <p key={idx} style={{ fontSize: 12, marginBottom: 5, color: "#991B1B", lineHeight: 1.4 }}>
                        <strong>{"Dòng "}{err.row}:</strong>{" "}
                        {err.message || `${err.field} - ${err.error}`}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button onClick={onClose} style={{
                  padding: "8px 20px",
                  background: T.primary,
                  color: "#fff",
                  border: "none",
                  borderRadius: T.radiusSm,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  minHeight: isMobile ? 44 : "auto",
                }}>{"Đóng"}</button>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
