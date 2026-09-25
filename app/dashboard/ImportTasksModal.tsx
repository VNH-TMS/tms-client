"use client";

import { useState, useEffect } from "react";
import {
  downloadImportTemplate,
  previewImportGroupTasks,
  importGroupTasks,
  BulkImportResult,
} from "@/lib/services/hierarchyService";
import styles from "./GroupDetailModal.module.css";

interface ImportTasksModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function ImportTasksModal({
  onClose,
  onSuccess,
}: ImportTasksModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<BulkImportResult | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "importing">("upload");

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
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
      setError(err.message || "Failed to download template");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const maxSize = 5 * 1024 * 1024;
    if (selectedFile.size > maxSize) {
      setError(`File quá lớn (${(selectedFile.size / 1024 / 1024).toFixed(1)}MB). Tối đa 5MB.`);
      setFile(null);
      return;
    }

    const validTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
    ];
    if (!validTypes.includes(selectedFile.type) && !selectedFile.name.match(/\.(xlsx|xls)$/i)) {
      setError("Chỉ chấp nhận file Excel (.xlsx hoặc .xls)");
      setFile(null);
      return;
    }

    setFile(selectedFile);
    setError(null);
    setPreviewResult(null);
    setStep("upload");
  }

  async function handlePreview() {
    if (!file) return;
    try {
      setLoading(true);
      setError(null);
      const result = await previewImportGroupTasks(file);
      setPreviewResult(result);
      setStep("preview");
    } catch (err: any) {
      setError(err.message || "Failed to preview import");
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
      await importGroupTasks(file);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to import tasks");
      setStep("preview");
    } finally {
      setLoading(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: isMobile ? "12px" : "10px",
    border: "1px solid #ddd",
    borderRadius: "6px",
    fontSize: isMobile ? "16px" : "14px",
    boxSizing: "border-box",
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "600px" }}>
        <div className={styles.modalHeader}>
          <h2>Import Tasks từ Excel</h2>
          <button onClick={onClose} className={styles.closeBtn}>✕</button>
        </div>

        <div className={styles.modalBody}>
          {error && <div className={styles.errorAlert}>⚠️ {error}</div>}

          {step === "upload" && (
            <>
              <div style={{ marginBottom: "20px" }}>
                <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "12px" }}>
                  Tải xuống template Excel, điền thông tin tasks, sau đó upload lại để import hàng loạt.
                </p>
                <button type="button" onClick={handleDownloadTemplate} style={{
                  padding: "10px 16px", background: "#10b981", color: "#fff",
                  border: "none", borderRadius: "6px", fontSize: "14px", fontWeight: "600",
                  cursor: "pointer", minHeight: isMobile ? "44px" : "auto"
                }}>📥 Tải Template Excel</button>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label style={{ display: "block", marginBottom: "8px", fontWeight: "500", fontSize: "14px" }}>
                  Chọn file Excel để import *
                </label>
                <input type="file" accept=".xlsx,.xls" onChange={handleFileChange}
                  style={{ ...inputStyle, minHeight: isMobile ? "44px" : "auto" }} />
                {file && (
                  <p style={{ fontSize: "13px", color: "#10b981", marginTop: "6px" }}>
                    ✓ {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                <button type="button" onClick={onClose} style={{
                  padding: "10px 20px", background: "#f3f4f6", border: "none",
                  borderRadius: "6px", fontSize: "14px", fontWeight: "600",
                  cursor: "pointer", minHeight: isMobile ? "44px" : "auto"
                }}>Hủy</button>
                <button type="button" onClick={handlePreview} disabled={!file || loading} style={{
                  padding: "10px 20px", background: file && !loading ? "#3b82f6" : "#cbd5e1",
                  color: "#fff", border: "none", borderRadius: "6px", fontSize: "14px",
                  fontWeight: "600", cursor: file && !loading ? "pointer" : "not-allowed",
                  minHeight: isMobile ? "44px" : "auto"
                }}>
                  {loading ? "⏳ Đang kiểm tra..." : "Xem Preview"}
                </button>
              </div>
            </>
          )}

          {step === "preview" && previewResult && (
            <>
              <div style={{ marginBottom: "20px" }}>
                <h3 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "12px" }}>
                  Kết quả Preview
                </h3>
                <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "8px", fontSize: "14px" }}>
                  <p>📊 Tổng số dòng: <strong>{previewResult.totalRows}</strong></p>
                  <p style={{ color: "#10b981" }}>✅ Hợp lệ: <strong>{previewResult.successCount}</strong></p>
                  {previewResult.failureCount > 0 && (
                    <p style={{ color: "#ef4444" }}>❌ Lỗi: <strong>{previewResult.failureCount}</strong></p>
                  )}
                </div>
              </div>

              {previewResult.errors.length > 0 && (
                <div style={{ marginBottom: "20px" }}>
                  <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "8px", color: "#ef4444" }}>
                    Chi tiết lỗi:
                  </h4>
                  <div style={{
                    maxHeight: "200px", overflowY: "auto", border: "1px solid #fecaca",
                    borderRadius: "6px", padding: "8px", background: "#fef2f2"
                  }}>
                    {previewResult.errors.map((err, idx) => (
                      <p key={idx} style={{ fontSize: "13px", marginBottom: "6px", color: "#991b1b" }}>
                        <strong>Dòng {err.row}:</strong> {err.field} - {err.error}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {previewResult.created.length > 0 && (
                <div style={{ marginBottom: "20px" }}>
                  <h4 style={{ fontSize: "14px", fontWeight: "600", marginBottom: "8px", color: "#10b981" }}>
                    Tasks sẽ được tạo:
                  </h4>
                  <div style={{
                    maxHeight: "150px", overflowY: "auto", border: "1px solid #d1fae5",
                    borderRadius: "6px", padding: "8px", background: "#f0fdf4"
                  }}>
                    {previewResult.created.map((task, idx) => (
                      <p key={idx} style={{ fontSize: "13px", marginBottom: "4px" }}>
                        <strong>Dòng {task.row}:</strong> {task.title}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                <button type="button" onClick={() => setStep("upload")} style={{
                  padding: "10px 20px", background: "#f3f4f6", border: "none",
                  borderRadius: "6px", fontSize: "14px", fontWeight: "600",
                  cursor: "pointer", minHeight: isMobile ? "44px" : "auto"
                }}>← Quay lại</button>
                <button type="button" onClick={handleImport}
                  disabled={loading || previewResult.successCount === 0} style={{
                    padding: "10px 20px",
                    background: !loading && previewResult.successCount > 0 ? "#10b981" : "#cbd5e1",
                    color: "#fff", border: "none", borderRadius: "6px", fontSize: "14px",
                    fontWeight: "600",
                    cursor: !loading && previewResult.successCount > 0 ? "pointer" : "not-allowed",
                    minHeight: isMobile ? "44px" : "auto"
                  }}>
                  {loading ? "⏳ Đang import..." : `✅ Import ${previewResult.successCount} tasks`}
                </button>
              </div>
            </>
          )}

          {step === "importing" && (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <p style={{ fontSize: "16px", fontWeight: "600", marginBottom: "12px" }}>
                ⏳ Đang import tasks...
              </p>
              <p style={{ fontSize: "14px", color: "#64748b" }}>
                Vui lòng đợi, đang tạo tasks và gửi thông báo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
