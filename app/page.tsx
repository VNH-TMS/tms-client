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
    description:
      "Secure authentication through Keycloak's OAuth 2.0 Authorization Code Flow with PKCE.",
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
          Sign in to your account or create a new one. Your session will be secured with httpOnly
          cookies after authentication.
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
            you&apos;ll be redirected to Keycloak for secure authentication, then back to this app
            with session tokens.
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

/* ── Welcome Loading Screen ── */
function WelcomeScreen({ userName }: { userName: string }) {
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      background: "linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)",
      color: "#ffffff", fontFamily: "'Plus Jakarta Sans', 'Outfit', sans-serif",
    }}>
      <div style={{
        width: 80, height: 80, borderRadius: 20,
        background: "linear-gradient(135deg, #990ffa 0%, #e60076 100%)",
        display: "grid", placeItems: "center",
        fontSize: "1.5rem", fontWeight: 900, color: "#fff",
        boxShadow: "0 20px 60px rgba(153, 15, 250, 0.4)",
        marginBottom: "2rem",
        animation: "welcomePulse 1.5s ease infinite",
      }}>TMS</div>

      <h1 style={{
        fontSize: "clamp(1.5rem, 4vw, 2.5rem)", fontWeight: 800,
        background: "linear-gradient(135deg, #c7d2fe, #e0e7ff, #f0abfc)",
        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        marginBottom: "0.5rem", textAlign: "center",
      }}>
        Xin chào, {userName}! 👋
      </h1>

      <p style={{
        fontSize: "1rem", color: "rgba(255,255,255,0.6)",
        marginBottom: "2.5rem", textAlign: "center",
      }}>
        Đang chuẩn bị bảng điều khiển của bạn...
      </p>

      <div style={{
        width: 200, height: 4, borderRadius: 4,
        background: "rgba(255,255,255,0.1)", overflow: "hidden",
      }}>
        <div style={{
          width: "60%", height: "100%", borderRadius: 4,
          background: "linear-gradient(90deg, #6366f1, #d946ef, #6366f1)",
          backgroundSize: "200% 100%",
          animation: "welcomeBar 1.2s ease infinite",
        }} />
      </div>

      <style>{`
        @keyframes welcomePulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes welcomeBar {
          0% { background-position: 200% 0; width: 30%; }
          50% { width: 70%; }
          100% { background-position: -200% 0; width: 30%; }
        }
      `}</style>
    </div>
  );
}

export default function Home() {
  const [authState, setAuthState] = useState<"loading" | "authenticated" | "unauthenticated">("loading");
  const [welcomeName, setWelcomeName] = useState("User");

  useEffect(() => {
    const auth = isAuthenticated();

    if (auth) {
      // Parse user name for welcome screen
      const cookies = document.cookie.split("; ");
      const idTokenCookie = cookies.find((c) => c.startsWith("tms_id_token="));
      if (idTokenCookie) {
        try {
          const token = idTokenCookie.split("=")[1];
          const parts = token?.split(".");
          if (parts && parts[1]) {
            const payload = JSON.parse(atob(parts[1]));
            const firstName = payload.given_name || "";
            const lastName = payload.family_name || "";
            setWelcomeName(`${firstName} ${lastName}`.trim() || payload.name || "User");
          }
        } catch { /* ignore */ }
      }
      setAuthState("authenticated");
    } else {
      // Check if we're returning from Keycloak with ?success= param
      const params = new URLSearchParams(window.location.search);
      if (params.has("success")) {
        // Show welcome loading while cookies are being set
        setAuthState("loading");
        // Re-check auth after a short delay (cookies may take a moment)
        const timer = setTimeout(() => {
          if (isAuthenticated()) {
            setAuthState("authenticated");
          } else {
            setAuthState("unauthenticated");
          }
        }, 500);
        return () => clearTimeout(timer);
      }
      setAuthState("unauthenticated");
    }
  }, []);

  if (authState === "loading") {
    return <WelcomeScreen userName={welcomeName} />;
  }

  if (authState === "authenticated") {
    return <Dashboard />;
  }

  return <LoginPage />;
}

