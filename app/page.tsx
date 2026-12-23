"use client";

import { useEffect, useState } from "react";
import RegisterForm from "./components/RegisterForm";
import styles from "./page.module.css";

type Banner = {
  kind: "idle" | "success" | "error";
  message: string;
};

type LoginMode = "oauth" | "register";

const features = [
  {
    title: "Bảng Kanban trực quan",
    description: "Theo dõi tiến độ từng đầu việc theo trạng thái, kéo thả linh hoạt giữa các cột.",
  },
  {
    title: "Quy trình duyệt & minh chứng",
    description: "Nộp kết quả kèm minh chứng, trưởng nhóm phê duyệt hoặc yêu cầu chỉnh sửa rõ ràng.",
  },
  {
    title: "Nhập liệu Excel hàng loạt",
    description: "Tạo nhanh hàng loạt công việc từ tệp Excel, tiết kiệm thời gian lập kế hoạch.",
  },
];

const stats = [
  { value: "3 tầng", label: "Phân cấp dự án rõ ràng" },
  { value: "Realtime", label: "Thông báo & trò chuyện tức thì" },
  { value: "SSO", label: "Đăng nhập bảo mật tập trung" },
];

async function startAuthFlow(action: "login" | "register") {
  try {
    console.log(`Starting auth flow with action: ${action}`);

    const response = await fetch(`/api/auth/start?action=${action}`);
    console.log(`Auth start response status: ${response.status}`);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Auth start failed with status ${response.status}: ${errorText}`);
      throw new Error(`Failed to start auth flow: ${response.status}`);
    }

    const data = await response.json();
    console.log("Auth start response:", data);

    if (!data.authUrl) {
      console.error("No authUrl in response", data);
      throw new Error("Invalid response from auth start endpoint");
    }

    console.log(`Redirecting to: ${data.authUrl}`);
    window.location.href = data.authUrl;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication error";
    console.error("Auth flow error:", error);
    alert(`Lỗi: ${message}`);
  }
}

function isAuthenticated(): boolean {
  if (typeof document === "undefined") return false;
  const cookies = document.cookie.split("; ");
  const hasAccessToken = cookies.some((cookie) => cookie.startsWith("tms_access_token="));
  const hasIdToken = cookies.some((cookie) => cookie.startsWith("tms_id_token="));
  return hasAccessToken && hasIdToken;
}

function LoginPage() {
  const [banner, setBanner] = useState<Banner>({ kind: "idle", message: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<LoginMode>("oauth");

  useEffect(() => {
    // Check for error/success from callback
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const success = params.get("success");

    if (error) {
      setBanner({ kind: "error", message: decodeURIComponent(error) });
    } else if (success) {
      setBanner({ kind: "success", message: decodeURIComponent(success) });
      // Redirect to dashboard after success
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 1500);
    }
  }, []);

  const bannerClassName =
    banner.kind === "success"
      ? styles.successBanner
      : banner.kind === "error"
        ? styles.errorBanner
        : styles.idleBanner;

  return (
    <main className={styles.shell}>
      <section className={styles.heroPanel}>
        <div className={styles.heroTop}>
          <div className={styles.brandRow}>
            <div className={styles.brandMark}>VNH</div>
            <span className={styles.brandName}>VNH-TMS</span>
          </div>

          <div className={styles.heroIntro}>
            <p className={styles.eyebrow}>NỀN TẢNG QUẢN TRỊ CÔNG VIỆC</p>
            <h1 className={styles.heroTitle}>
              Điều phối dự án &amp; cộng tác đội nhóm chuẩn doanh nghiệp
            </h1>
            <p className={styles.heroCopy}>
              Lập kế hoạch, phân công và theo dõi tiến độ công việc trên một không gian làm việc
              thống nhất — minh bạch cho lãnh đạo, gọn gàng cho từng thành viên.
            </p>
          </div>

          <div className={styles.statGrid}>
            {stats.map((stat) => (
              <article className={styles.statCard} key={stat.label}>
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
        <div className={styles.formShell}>
          {banner.kind !== "idle" ? (
            <div className={bannerClassName} role="status" aria-live="polite">
              {banner.message}
            </div>
          ) : null}

          {mode === "oauth" ? (
            <>
              <div className={styles.formHeader}>
                <p className={styles.formKicker}>TRUY CẬP HỆ THỐNG</p>
                <h2>Đăng nhập tài khoản</h2>
                <p>Sử dụng tài khoản doanh nghiệp để truy cập không gian làm việc của bạn.</p>
              </div>

              <div className={styles.actionStack}>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(true);
                    startAuthFlow("login");
                  }}
                  className={styles.primaryButton}
                  disabled={isLoading}
                >
                  {isLoading ? "Đang chuyển hướng..." : "Đăng nhập qua SSO"}
                </button>

                <div className={styles.divider} aria-hidden="true">
                  <span>hoặc</span>
                </div>

                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className={styles.secondaryButton}
                  disabled={isLoading}
                >
                  Tạo tài khoản mới
                </button>
              </div>

              <p className={styles.formHint}>
                Cần hỗ trợ truy cập? Vui lòng liên hệ quản trị viên hệ thống của đơn vị.
              </p>
            </>
          ) : (
            <RegisterForm
              onSuccess={() => {
                setMode("oauth");
              }}
              onError={(msg) => {
                setBanner({ kind: "error", message: msg });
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

/* ── Welcome Loading Screen ── */
function WelcomeScreen({ userName }: { userName: string }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#0F172A",
        color: "#FFFFFF",
        fontFamily: "var(--tms-font-sans)",
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 14,
          background: "#0D9488",
          display: "grid",
          placeItems: "center",
          fontSize: "1.1rem",
          fontWeight: 700,
          color: "#FFFFFF",
          letterSpacing: "0.04em",
          marginBottom: "1.75rem",
          animation: "welcomePulse 1.6s ease infinite",
        }}
      >
        TMS
      </div>

      <h1
        style={{
          fontSize: "clamp(1.4rem, 3.5vw, 2rem)",
          fontWeight: 700,
          color: "#F8FAFC",
          marginBottom: "0.5rem",
          textAlign: "center",
          letterSpacing: "-0.01em",
        }}
      >
        Xin chào, {userName}
      </h1>

      <p style={{ fontSize: "0.95rem", color: "#94A3B8", marginBottom: "2rem", textAlign: "center" }}>
        Đang chuẩn bị không gian làm việc của bạn...
      </p>

      <div
        style={{
          width: 200,
          height: 4,
          borderRadius: 4,
          background: "rgba(255,255,255,0.08)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: "60%",
            height: "100%",
            borderRadius: 4,
            background: "#0D9488",
            animation: "welcomeBar 1.2s ease infinite",
          }}
        />
      </div>

      <style>{`
        @keyframes welcomePulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.04); }
        }
        @keyframes welcomeBar {
          0% { width: 25%; }
          50% { width: 75%; }
          100% { width: 25%; }
        }
      `}</style>
    </div>
  );
}

export default function Home() {
  // Middleware redirects authenticated users to /dashboard
  // So if we're here, user is NOT authenticated → show login
  return <LoginPage />;
}
