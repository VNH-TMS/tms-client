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
  bg: "var(--tms-surface-subtle)", surface: "var(--tms-surface)", primary: "var(--tms-primary, #4F46E5)",
  primaryLight: "var(--tms-primary-soft)", primaryDark: "var(--tms-primary-hover, #4338CA)",
  success: "var(--tms-success)", successLight: "var(--tms-success-soft)",
  warning: "var(--tms-warning)", warningLight: "var(--tms-warning-soft)",
  danger: "var(--tms-danger)", dangerLight: "var(--tms-danger-soft)",
  text: "var(--tms-text)", textSecondary: "var(--tms-text-secondary)", textMuted: "var(--tms-text-muted)",
  border: "var(--tms-border)", borderLight: "var(--tms-border-subtle)",
  shadowLg: "var(--tms-shadow-lg)",
  radius: 12, radiusSm: 8,
};

function ModalIcon({ name, size = 16 }: { name: "file" | "close" | "upload" | "check" | "alert" | "folder" | "clip" | "list" | "plus" | "clock" | "ban"; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    close: <path d="m18 6-12 12M6 6l12 12"/>,
    upload: <><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M4 16v4h16v-4"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    alert: <><path d="M12 3 2.8 19h18.4L12 3Z"/><path d="M12 9v4m0 3h.01"/></>,
    folder: <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/>,
    clip: <path d="M21.4 11.1 12.2 20.3a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.5 3.5 0 0 1 5 5l-9.2 9.2a1.5 1.5 0 0 1-2.1-2.1l8.5-8.5"/>,
    list: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9h6M9 13h6M9 17h4"/></>,
    plus: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    ban: <><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, display: "inline-block", verticalAlign: "middle" }}>{paths[name]}</svg>;
}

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
  const [showInstructions, setShowInstructions] = useState(false);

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
          <button onClick={onClose} aria-label="Đóng" style={{
            background: "none", border: "none", cursor: "pointer",
            padding: 6, borderRadius: "50%", color: T.textMuted, display: "inline-flex", alignItems: "center", justifyContent: "center",
          }}><ModalIcon name="close" size={18} /></button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: isMobile ? "16px" : "20px 24px" }}>
          <details style={{ background: T.bg, border: `1px solid ${T.border}`, borderRadius: T.radiusSm, marginBottom: 16 }}>
            <summary onClick={(event) => { event.preventDefault(); setShowInstructions(!showInstructions); }} style={{ cursor: "pointer", padding: "12px 14px", color: T.text, fontSize: 13, fontWeight: 650, listStyle: "none" }}>
              {showInstructions ? "\u1ea8n h\u01b0\u1edbng d\u1eabn \u0111\u1ecbnh d\u1ea1ng 7 c\u1ed9t" : "Xem h\u01b0\u1edbng d\u1eabn \u0111\u1ecbnh d\u1ea1ng 7 c\u1ed9t"}
            </summary>
            {showInstructions && <div style={{ padding: "0 14px 14px", color: T.textSecondary, fontSize: 12, lineHeight: 1.6 }}>
              <p style={{ margin: "0 0 8px" }}>D\u1ef1 \u00e1n | Task chung | Task c\u00e1 nh\u00e2n | Staff (username) | Ng\u00e0y b\u1eaft \u0111\u1ea7u (YYYY-MM-DD) | H\u1ea1n ch\u00f3t (YYYY-MM-DD) | C\u1ea7n minh ch\u1ee9ng (C\u00f3/Kh\u00f4ng)</p>
              <p style={{ margin: "0 0 10px" }}>C\u00f3 th\u1ec3 \u0111i\u1ec1n c\u1ea3 <strong>Task chung</strong> v\u00e0 <strong>Task c\u00e1 nh\u00e2n</strong> tr\u00ean c\u00f9ng m\u1ed9t d\u00f2ng. B\u1ea3ng ph\u1eb3ng gi\u00fap s\u1eafp x\u1ebfp/l\u1ecdc an to\u00e0n trong Excel m\u00e0 kh\u00f4ng l\u00e0m h\u1ecfng c\u1ea5u tr\u00fac. File 5 c\u1ed9t c\u0169 v\u1eabn \u0111\u01b0\u1ee3c h\u1ed7 tr\u1ee3 t\u1ef1 \u0111\u1ed9ng.</p>
              <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 690 }}><thead><tr>{["D\u1ef1 \u00e1n", "Task chung", "Task c\u00e1 nh\u00e2n", "Staff", "Ng\u00e0y b\u1eaft \u0111\u1ea7u", "H\u1ea1n ch\u00f3t", "C\u1ea7n minh ch\u1ee9ng"].map(h => <th key={h} style={hCell}>{h}</th>)}</tr></thead><tbody>
                <tr>{["Thi\u1ebft k\u1ebf", "Landing page", "Wireframe", "linh", "2025-04-01", "2025-04-10", "C\u00f3"].map((v,i) => <td key={i} style={eCell}>{v}</td>)}</tr><tr>{["Thi\u1ebft k\u1ebf", "Landing page", "Giao di\u1ec7n", "minh", "2025-04-02", "2025-04-12", "Kh\u00f4ng"].map((v,i) => <td key={i} style={eCell}>{v}</td>)}</tr>
              </tbody></table></div>
            </div>}
          </details>

          {step === "upload" && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
                <button onClick={handleDownloadTemplate} style={{
                  padding: "8px 16px", background: T.primaryLight, color: T.primary,
                  border: `1px solid ${T.primary}30`, borderRadius: T.radiusSm,
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                  display: "inline-flex", alignItems: "center", gap: 6,
                  minHeight: isMobile ? 44 : "auto",
                }}><ModalIcon name="file" size={15} />{"Tải file mẫu (.xlsx)"}</button>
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
                      <span style={{ color: T.success, display: "inline-flex" }}><ModalIcon name="check" size={28} /></span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: T.success }}>{file.name}</span>
                      <span style={{ fontSize: 11, color: T.textMuted }}>
                        {`(${(file.size / 1024).toFixed(0)} KB) — Bấm để chọn file khác`}
                      </span>
                    </>
                  ) : (
                    <>
                      <span style={{ color: T.textMuted, display: "inline-flex" }}><ModalIcon name="upload" size={28} /></span>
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
                  fontSize: 13, color: "#991B1B", display: "flex", alignItems: "center", gap: 6,
                }}><ModalIcon name="close" size={14} /><span>{error}</span></div>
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
                }}>{loading ? "Đang kiểm tra..." : "Xem trước & Kiểm tra"}</button>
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
                  <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: T.danger, display: "flex", alignItems: "center", gap: 6 }}><ModalIcon name="close" size={14} />{"Chi tiết lỗi:"}</h4>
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
                type SubtaskEntry = { taskChungTitle: string; row: number; individuals: Array<{ row: number; taskCaNhanTitle: string; staffUsername?: string; requiresEvidence: boolean; isMember: boolean; startDate?: string; dueDate?: string }> };
                type ProjectEntry = { projectName: string; groupName: string; subtasks: Map<string, SubtaskEntry> };
                const buildProjectMap = (tasks: typeof previewResult.validTasks) => {
                  const pm = new Map<string, ProjectEntry>();
                  (tasks ?? []).forEach(task => {
                    const key = `${task.projectName}|||${task.groupName}`;
                    if (!pm.has(key)) pm.set(key, { projectName: task.projectName, groupName: task.groupName, subtasks: new Map() });
                    const proj = pm.get(key)!;
                    if (task.taskChungTitle) {
                      if (!proj.subtasks.has(task.taskChungTitle)) proj.subtasks.set(task.taskChungTitle, { taskChungTitle: task.taskChungTitle, row: task.row, individuals: [] });
                      if (task.taskCaNhanTitle) proj.subtasks.get(task.taskChungTitle)!.individuals.push({ row: task.row, taskCaNhanTitle: task.taskCaNhanTitle, staffUsername: task.staffUsername, requiresEvidence: task.requiresEvidence, isMember: task.isMember, startDate: task.startDate, dueDate: task.dueDate });
                    } else if (task.taskCaNhanTitle) {
                      const lastKey = Array.from(proj.subtasks.keys()).pop();
                      if (lastKey) proj.subtasks.get(lastKey)!.individuals.push({ row: task.row, taskCaNhanTitle: task.taskCaNhanTitle, staffUsername: task.staffUsername, requiresEvidence: task.requiresEvidence, isMember: task.isMember, startDate: task.startDate, dueDate: task.dueDate });
                    }
                  });
                  return pm;
                };

                // Render a project tree block
                const renderTree = (pm: Map<string, ProjectEntry>, isCrossGroup: boolean, isNewProject: boolean = false) =>
                  Array.from(pm.values()).map((project, pIdx) => (
                    <div key={pIdx} style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: isNewProject ? "#2563EB" : isCrossGroup ? T.warning : T.primary, marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                        <ModalIcon name={isNewProject ? "plus" : "folder"} size={14} />
                        <span>{project.projectName}</span>
                        <span style={{ fontSize: 11, fontWeight: 500, color: isNewProject ? "#3B82F6" : isCrossGroup ? "#92400E" : T.textSecondary }}>({isNewProject ? "dự án mới" : project.groupName})</span>
                      </div>
                      {Array.from(project.subtasks.values()).map((subtask, sIdx) => (
                        <div key={sIdx} style={{ marginLeft: 12, marginBottom: 6 }}>
                          <div style={{ fontSize: 11, color: T.text, marginBottom: 2, display: "flex", alignItems: "center", gap: 5 }}>
                            <strong style={{ color: T.primary }}>Dòng {subtask.row}:</strong>
                            <ModalIcon name="list" size={12} />
                            <span>{subtask.taskChungTitle}</span>
                          </div>
                          {subtask.individuals.map((ind, iIdx) => (
                            <div key={iIdx} style={{ marginLeft: 24, fontSize: 11, color: T.textSecondary, marginBottom: 2, display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><strong style={{ color: T.success }}>Dòng {ind.row}:</strong><ModalIcon name="check" size={12} />{ind.taskCaNhanTitle}</span>
                              {ind.startDate && <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, background: "var(--tms-primary-soft, #EEF2FF)", color: T.primary }}>{ind.startDate}</span>}
                              {ind.dueDate && <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 4, background: T.bg, color: T.textSecondary }}>{ind.dueDate}</span>}
                              {ind.staffUsername && (
                                <span style={{ fontSize: 10, padding: "1px 4px", borderRadius: 3, background: ind.isMember ? "#DBEAFE" : "#FEF3C7", color: ind.isMember ? "#1E40AF" : "#92400E", fontWeight: 600 }}>
                                  {ind.staffUsername} {!ind.isMember && "(cần mời)"}
                                </span>
                              )}
                              {ind.requiresEvidence && (
                                <span style={{ fontSize: 10, padding: "1px 5px", borderRadius: 3, background: "#FCE7F3", color: "#BE185D", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 3 }}>
                                  <ModalIcon name="clip" size={11} /> Cần BC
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
                        <div style={{ background: "var(--tms-primary-soft, var(--tms-surface))", border: "1px solid var(--tms-primary-border)", borderRadius: 6, padding: "10px 14px", marginBottom: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                            <span style={{ color: "var(--tms-primary)", display: "inline-flex" }}><ModalIcon name="plus" size={16} /></span>
                            <strong style={{ fontSize: 13, color: "var(--tms-text)" }}>
                              {newProjectTasks.length} task(s) thuộc dự án mới
                              {currentGroupName && <> (sẽ tạo trong &quot;{currentGroupName}&quot;)</>}
                            </strong>
                          </div>
                          <p style={{ fontSize: 12, color: "var(--tms-text-secondary)", marginBottom: 10, lineHeight: 1.5 }}>
                            {"Các dự án dưới đây chưa tồn tại và sẽ được tạo mới tự động khi import."}
                          </p>
                          <div style={{ maxHeight: 150, overflowY: "auto", border: "1px solid #BFDBFE", borderRadius: 6, padding: 10, background: "var(--tms-primary-soft, var(--tms-surface))" }}>
                            {renderTree(newProjectMap, false, true)}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Same-group tasks (green) */}
                    {sameGroupTasks.length > 0 && (
                      <>
                        <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: T.success, display: "flex", alignItems: "center", gap: 6 }}><ModalIcon name="check" size={14} />{"Tasks thuộc dự án đã có (cùng nhóm):"}</h4>
                        <div style={{ maxHeight: 200, overflowY: "auto", border: "1px solid var(--tms-success-border)", borderRadius: 6, padding: 10, background: "var(--tms-success-soft, var(--tms-surface))" }}>
                          {renderTree(sameGroupMap, false)}
                        </div>
                      </>
                    )}

                    {/* Cross-group warning */}
                    {crossGroupTasks.length > 0 && (
                      <div style={{ marginTop: 12, background: "var(--tms-warning-soft, var(--tms-surface))", border: "1px solid var(--tms-warning-border)", borderRadius: T.radiusSm, padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                          <span style={{ color: "var(--tms-warning-text)", display: "inline-flex" }}><ModalIcon name="alert" size={16} /></span>
                          <strong style={{ fontSize: 13, color: "var(--tms-warning-text)" }}>
                            {crossGroupTasks.length} task(s) thuộc nhóm khác
                            {currentGroupName && <> (không phải &quot;{currentGroupName}&quot;)</>}
                          </strong>
                        </div>
                        <p style={{ fontSize: 12, color: "var(--tms-warning-text)", marginBottom: 10, lineHeight: 1.5 }}>
                          {"Các task dưới đây sẽ được tạo ở dự án thuộc nhóm khác, không phải nhóm bạn đang mở. Bật toggle bên dưới nếu bạn muốn import chúng."}
                        </p>
                        <div style={{ maxHeight: 150, overflowY: "auto", border: "1px solid var(--tms-warning-border)", borderRadius: 6, padding: 10, background: "var(--tms-surface)", marginBottom: 10 }}>
                          {renderTree(crossGroupMap, true)}
                        </div>
                        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, color: "var(--tms-warning-text)" }}>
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
                      <p style={{ fontSize: 12, color: "#991B1B", fontWeight: 600, marginTop: 8, display: "flex", alignItems: "center", gap: 5 }}>
                        <ModalIcon name="ban" size={14} />
                        <span>{"Không có task nào thuộc nhóm hiện tại. Bật toggle ở trên để cho phép import."}</span>
                      </p>
                    )}
                  </div>
                );
              })()}
              {error && (
                <div style={{ background: T.dangerLight, border: "1px solid #FECACA", borderRadius: 6, padding: "10px 12px", marginBottom: 16, fontSize: 13, color: "#991B1B", display: "flex", alignItems: "center", gap: 6 }}><ModalIcon name="close" size={14} /><span>{error}</span></div>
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
                  display: "inline-flex", alignItems: "center", gap: 6,
                  minHeight: isMobile ? 44 : "auto",
                }}>{loading ? <><ModalIcon name="clock" size={14} />{"Đang import..."}</> : <><ModalIcon name="check" size={14} />{`Import ${effectiveCount} tasks`}</>}</button>
              </div>
            </>
          )}

          {step === "importing" && (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <p style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: T.text, display: "inline-flex", alignItems: "center", gap: 8 }}><ModalIcon name="clock" size={18} />{"Đang import tasks..."}</p>
              <p style={{ fontSize: 13, color: T.textSecondary }}>{"Vui lòng đợi, đang tạo tasks và gửi thông báo."}</p>
            </div>
          )}

          {step === "result" && importResult && (
            <>
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <div style={{ width: 52, height: 52, borderRadius: "50%", background: T.successLight, color: T.success, display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}><ModalIcon name="check" size={28} /></div>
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
                <div style={{ background: "var(--tms-warning-soft, var(--tms-surface))", border: "1px solid var(--tms-warning-border)", borderRadius: 6, padding: "12px 14px", marginBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span style={{ color: "var(--tms-warning-text)", display: "inline-flex" }}><ModalIcon name="alert" size={16} /></span>
                    <strong style={{ fontSize: 13, color: "var(--tms-warning-text)" }}>{"Cảnh báo: Dự án trống"}</strong>
                  </div>
                  <p style={{ fontSize: 12, color: "var(--tms-warning-text)", marginBottom: 8, lineHeight: 1.5 }}>
                    {"Các dự án sau đã được tạo nhưng không có task con nào được thêm vào do lỗi. Vui lòng kiểm tra lại hoặc xóa dự án này:"}
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12, color: "var(--tms-warning-text)", fontWeight: 600 }}>
                    {importResult.emptyProjects.map((proj, idx) => (
                      <li key={idx} style={{ marginBottom: 4 }}>{proj}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Show errors if any */}
              {importResult.errors.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: T.danger, display: "flex", alignItems: "center", gap: 6 }}><ModalIcon name="close" size={14} />{"Một số task bị lỗi:"}</h4>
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
