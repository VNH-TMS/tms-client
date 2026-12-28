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
      <div className={styles.ambientGlow} aria-hidden="true" />

      <div className={styles.topRightBar}>
        <ThemeLocaleControls />
      </div>

      <section className={styles.card}>
        <div className={styles.brandHeader}>
          <img src="/logo.svg" alt="VNH-TMS" className={styles.logoMark} />
          <h1 className={styles.brandTitle}>VNH-TMS</h1>
          <p className={styles.brandSubtitle}>
            {t("Quản lý công việc & đội nhóm", "Task & team workspace")}
          </p>
        </div>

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
                : t("Đăng nhập", "Sign in")}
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
              {t("Tạo tài khoản mới", "Create account")}
            </button>
          </div>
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
      </section>
    </main>
  );
}

export default function Home() {
  return <LoginPage />;
}
