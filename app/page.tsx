"use client";

import { useEffect, useState } from "react";
import Dashboard from "./dashboard";
import RegisterForm from "./components/RegisterForm";
import styles from "./page.module.css";

type Banner = {
  kind: "idle" | "success" | "error";
  message: string;
};

type LoginMode = "oauth" | "register";

const features = [
  {
    title: "Keycloak-powered auth",
    description: "Secure authentication through Keycloak's OAuth 2.0 Authorization Code Flow with PKCE.",
  },
  {
    title: "Seamless redirect",
    description: "You'll be redirected to Keycloak for secure login or registration.",
  },
  {
    title: "Session management",
    description: "Tokens are securely stored in httpOnly cookies after authentication.",
  },
];

const stats = [
  { value: "01", label: "Secure OAuth 2.0" },
  { value: "02", label: "Authorization Code Flow" },
  { value: "03", label: "PKCE protection" },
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
    alert(`Error: ${message}`);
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
      <div className={styles.ambientOne} aria-hidden="true" />
      <div className={styles.ambientTwo} aria-hidden="true" />

      <section className={styles.heroPanel}>
        <div className={styles.brandRow}>
          <div className={styles.brandMark}>TMS</div>
          <div>
            <p className={styles.eyebrow}>Client access</p>
            <h1 className={styles.heroTitle}>Secure access to TMS through Keycloak</h1>
          </div>
        </div>

        <p className={styles.heroCopy}>
          Sign in to your account or create a new one. Your session will be secured with
          httpOnly cookies after authentication.
        </p>

        <div className={styles.statGrid}>
          {stats.map((stat) => (
            <article className={styles.statCard} key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </article>
          ))}
        </div>

        <div className={styles.featureList}>
          {features.map((feature) => (
            <article className={styles.featureCard} key={feature.title}>
              <h2>{feature.title}</h2>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>

        <div className={styles.noteCard}>
          <p className={styles.noteLabel}>Authentication flow</p>
          <p>
            This app uses OAuth 2.0 Authorization Code Flow with PKCE. When you sign in or register,
            you&apos;ll be redirected to Keycloak for secure authentication, then back to this app with session
            tokens.
          </p>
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
                <p className={styles.formKicker}>Secure access</p>
                <h2>Sign in or create account</h2>
                <p>Choose to sign in or create a new account using Keycloak.</p>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "1rem",
                  justifyContent: "center",
                  flexDirection: "column",
                  margin: "2rem 0",
                }}
              >
                <button
                  onClick={() => {
                    setIsLoading(true);
                    startAuthFlow("login");
                  }}
                  className={styles.primaryButton}
                  disabled={isLoading}
                  style={{
                    cursor: isLoading ? "not-allowed" : "pointer",
                    opacity: isLoading ? 0.6 : 1,
                  }}
                >
                  {isLoading ? "Redirecting..." : "Sign in with Keycloak"}
                </button>

                <button
                  onClick={() => setMode("register")}
                  className={styles.secondaryButton}
                  disabled={isLoading}
                  style={{
                    cursor: isLoading ? "not-allowed" : "pointer",
                    opacity: isLoading ? 0.6 : 1,
                  }}
                >
                  Create new account
                </button>
              </div>

              <p className={styles.formHint}>
                Your session will be secured with httpOnly cookies after authentication.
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

export default function Home() {
  const [authenticated, setAuthenticated] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    setAuthenticated(isAuthenticated());
    setIsInitialized(true);
  }, []);

  if (!isInitialized) {
    return null; // Don't render anything while checking auth
  }

  return authenticated ? <Dashboard /> : <LoginPage />;
}
