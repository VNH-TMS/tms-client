"use client";

import { useEffect, useState } from "react";
import RegisterForm from "./components/RegisterForm";
import {
  ThemeLocaleControls,
  useThemeLocale,
} from "./components/ThemeLocaleContext";
import styles from "./page.module.css";

type Banner = {
  kind: "idle" | "success" | "error";
  message: string;
};

type LoginMode = "oauth" | "register";

async function startAuthFlow(action: "login" | "register") {
  try {
    const response = await fetch(`/api/auth/start?action=${action}`);
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Auth start failed with status ${response.status}: ${errorText}`);
      throw new Error(`Failed to start auth flow: ${response.status}`);
    }

    const data = await response.json();
    if (!data.authUrl) {
      throw new Error("Invalid response from auth start endpoint");
    }

    window.location.href = data.authUrl;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication error";
    console.error("Auth flow error:", error);
    alert(`Lỗi: ${message}`);
  }
}

function LoginPage() {
  const { t } = useThemeLocale();
  const [banner, setBanner] = useState<Banner>({ kind: "idle", message: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<LoginMode>("oauth");

  const features = [
    {
      title: t("Bảng Kanban trực quan", "Visual Kanban Workspace"),
      description: t(
        "Theo dõi tiến độ từng đầu việc theo trạng thái, kéo thả linh hoạt giữa các cột.",
        "Track every deliverable by status with smooth drag-and-drop across columns.",
      ),
    },
    {
      title: t("Quy trình duyệt & minh chứng", "Approval & Evidence Workflow"),
      description: t(
        "Nộp kết quả kèm minh chứng, trưởng nhóm phê duyệt hoặc yêu cầu chỉnh sửa rõ ràng.",
        "Submit deliverables with proof images; group leaders approve or request structured revisions.",
      ),
    },
    {
      title: t("Nhập liệu Excel hàng loạt", "Bulk Excel Task Import"),
      description: t(
        "Tạo nhanh hàng loạt công việc từ tệp Excel, tiết kiệm thời gian lập kế hoạch.",
        "Rapidly create projects and tasks in bulk from Excel spreadsheets.",
      ),
    },
  ];

  const stats = [
    {
      value: t("3 tầng", "3-Tier"),
      label: t("Phân cấp dự án rõ ràng", "Structured Project Hierarchy"),
    },
    {
      value: "Realtime",
      label: t("Thông báo & trò chuyện tức thì", "Live Alerts & Team Chat"),
    },
    {
      value: "SSO",
      label: t("Đăng nhập bảo mật tập trung", "Centralized Secure Login"),
    },
  ];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const success = params.get("success");

    if (error) {
      setBanner({ kind: "error", message: decodeURIComponent(error) });
    } else if (success) {
      setBanner({ kind: "success", message: decodeURIComponent(success) });
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 1500);
    }
  }, []);

  const isSuccessText =
    banner.kind === "success" ||
    /registration successful|đăng ký thành công/i.test(banner.message);

  const bannerClassName =
    banner.kind === "idle"
      ? styles.idleBanner
      : isSuccessText
        ? styles.successBanner
        : styles.errorBanner;

  return (
    <main className={styles.shell}>
      <section className={styles.heroPanel}>
        <div className={styles.heroTop}>
          <div className={styles.brandRow}>
            <div className={styles.brandMark}>
              <img
                src="/logo.png"
                alt="VNH-TMS"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <span className={styles.brandName}>VNH-TMS</span>
          </div>

          <div className={styles.heroIntro}>
            <p className={styles.eyebrow}>
              {t("NỀN TẢNG QUẢN TRỊ CÔNG VIỆC", "ENTERPRISE TASK MANAGEMENT")}
            </p>
            <h1 className={styles.heroTitle}>
              {t(
                "Điều phối dự án & cộng tác đội nhóm chuẩn doanh nghiệp",
                "Enterprise project orchestration & seamless team collaboration",
              )}
            </h1>
            <p className={styles.heroCopy}>
              {t(
                "Lập kế hoạch, phân công và theo dõi tiến độ công việc trên một không gian làm việc thống nhất — minh bạch cho lãnh đạo, gọn gàng cho từng thành viên.",
                "Plan, assign, and track deliverables in one unified workspace — transparent for leaders, streamlined for every team member.",
              )}
            </p>
          </div>

          <div className={styles.statGrid}>
            {stats.map((stat) => (
              <article className={styles.statCard} key={stat.value}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </article>
            ))}
          </div>
        </div>

        <div className={styles.featureList}>
          {features.map((feature) => (
            <article className={styles.featureCard} key={feature.title}>
              <span className={styles.featureIcon} aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <div>
                <h2>{feature.title}</h2>
                <p>{feature.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.topRightBar}>
          <ThemeLocaleControls />
        </div>

        <div className={styles.formShell}>
          {mode === "oauth" && banner.kind !== "idle" ? (
            <div className={bannerClassName} role="status" aria-live="polite">
              {isSuccessText ? (
                <span className={styles.bannerIcon} aria-hidden="true">
                  ✓
                </span>
              ) : null}
              <span>{banner.message}</span>
            </div>
          ) : null}

          {mode === "oauth" ? (
            <>
              <div className={styles.formHeader}>
                <p className={styles.formKicker}>
                  {t("TRUY CẬP HỆ THỐNG", "WORKSPACE ACCESS")}
                </p>
                <h2>{t("Đăng nhập tài khoản", "Sign in to your account")}</h2>
                <p>
                  {t(
                    "Sử dụng tài khoản doanh nghiệp để truy cập không gian làm việc của bạn.",
                    "Use your enterprise SSO account to access your workspace.",
                  )}
                </p>
              </div>

              <div className={styles.actionStack}>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(true);
                    void startAuthFlow("login");
                  }}
                  className={styles.primaryButton}
                  disabled={isLoading}
                >
                  {isLoading
                    ? t("Đang chuyển hướng...", "Redirecting...")
                    : t("Đăng nhập qua SSO", "Sign in with SSO")}
                </button>

                <div className={styles.divider} aria-hidden="true">
                  <span>{t("hoặc", "or")}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBanner({ kind: "idle", message: "" });
                    setMode("register");
                  }}
                  className={styles.secondaryButton}
                  disabled={isLoading}
                >
                  {t("Tạo tài khoản mới", "Create a new account")}
                </button>
              </div>

              <p className={styles.formHint}>
                {t(
                  "Cần hỗ trợ truy cập? Vui lòng liên hệ quản trị viên hệ thống của đơn vị.",
                  "Need access support? Please contact your organization's system administrator.",
                )}
              </p>
            </>
          ) : (
            <RegisterForm
              onSuccess={() => {
                setMode("oauth");
              }}
              onRegisteredNotice={(msg) => {
                setBanner({ kind: "success", message: msg });
              }}
              onSwitchToLogin={() => {
                setMode("oauth");
                setBanner({ kind: "idle", message: "" });
              }}
            />
          )}
        </div>
      </section>
    </main>
  );
}

export default function Home() {
  return <LoginPage />;
}
