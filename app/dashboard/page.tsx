"use client";

import { Suspense, useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { logout } from "../../lib/auth";
import { joinGroup } from "../../lib/services/groupService";
import TasksBoard from "./TasksBoard";
import GroupsBoard from "./GroupsBoard";
import { NotificationBell } from "../components/NotificationBell";
import { ChatPanel } from "../components/ChatPanel";
import { BottomNav } from "../components/BottomNav";
import styles from "./DashboardLayout.module.css";

type ViewType = "tasks" | "groups";

// How many seconds before expiry should we attempt a refresh
const REFRESH_BEFORE_EXPIRY_SEC = 30;
// How many seconds of inactivity before we consider user "idle"
const IDLE_THRESHOLD_SEC = 120;

function getTokenExp(): number {
  const cookies = document.cookie.split("; ");
  const expCookie = cookies.find((c) => c.startsWith("tms_token_exp="));
  if (expCookie) {
    return parseInt(expCookie.split("=")[1] ?? "0", 10) || 0;
  }
  return 0;
}

function getUserName(): string {
  const cookies = document.cookie.split("; ");
  const nameCookie = cookies.find((c) => c.startsWith("tms_user_name="));
  return nameCookie
    ? decodeURIComponent(nameCookie.split("=").slice(1).join("="))
    : "User";
}

export default function Dashboard() {
  return (
    <Suspense fallback={<div className={styles.wrapper}><div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",color:"#475569"}}>Đang tải...</div></div>}>
      <DashboardInner />
    </Suspense>
  );
}

function DashboardInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [userName, setUserName] = useState("User");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [activeView, setActiveView] = useState<ViewType>("tasks");
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const tokenExpRef = useRef<number>(0);
  const refreshingRef = useRef<boolean>(false);
  const loggedOutRef = useRef<boolean>(false);
  const joinHandledRef = useRef<boolean>(false);

  // Track user activity
  const updateActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  // Auto-logout (force redirect)
  const autoLogout = useCallback(async () => {
    // Prevent double-logout using ref only
    if (loggedOutRef.current) return;
    loggedOutRef.current = true;

    console.log("[Auth] Executing auto-logout...");

    try {
      await logout();
    } catch {
      // Fallback: clear cookies manually
      document.cookie = "tms_access_token=; path=/; max-age=0";
      document.cookie = "tms_id_token=; path=/; max-age=0";
      document.cookie = "tms_refresh_token=; path=/; max-age=0";
      document.cookie = "tms_user_name=; path=/; max-age=0";
      document.cookie = "tms_token_exp=; path=/; max-age=0";
      window.location.href = "/";
    }
  }, []);

  // Attempt to refresh the token via server-side API
  const attemptRefresh = useCallback(async (): Promise<boolean> => {
    if (refreshingRef.current) return false;
    refreshingRef.current = true;

    try {
      const res = await fetch("/api/auth/refresh", { method: "POST" });
      if (!res.ok) {
        console.warn("[Auth] Token refresh failed, status:", res.status);
        return false;
      }

      const data = await res.json();
      if (data.ok && data.tokenExp) {
        // Update our ref with the new expiry
        tokenExpRef.current = data.tokenExp;
        console.log("[Auth] Token refreshed successfully, new expiry:", new Date(data.tokenExp * 1000).toLocaleTimeString());
        return true;
      }
      return false;
    } catch (err) {
      console.error("[Auth] Refresh error:", err);
      return false;
    } finally {
      refreshingRef.current = false;
    }
  }, []);

  // Main token lifecycle manager
  useEffect(() => {
    // Reset logout guard on every mount (fixes bug where second login
    // in same tab session would never auto-logout)
    loggedOutRef.current = false;

    setUserName(getUserName());
    tokenExpRef.current = getTokenExp();

    console.log("[Auth] Dashboard mounted, token exp:", tokenExpRef.current > 0
      ? new Date(tokenExpRef.current * 1000).toLocaleTimeString()
      : "none");

    // If no token expiry info, try to refresh on mount (maybe access_token cookie expired
    // but refresh_token still valid)
    if (tokenExpRef.current <= 0) {
      attemptRefresh().then((success) => {
        if (!success) {
          console.log("[Auth] No token and refresh failed → logout");
          autoLogout();
        }
      });
      return;
    }

    // Check if already expired on mount
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec >= tokenExpRef.current) {
      // Token expired but maybe we can refresh
      attemptRefresh().then((success) => {
        if (!success) {
          console.log("[Auth] Token expired on mount, refresh failed → logout");
          autoLogout();
        }
      });
      return;
    }

    // Activity listeners for tracking user engagement
    const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"];
    events.forEach((event) => window.addEventListener(event, updateActivity, { passive: true }));

    // Check token status every 5 seconds
    const intervalId = setInterval(async () => {
      if (loggedOutRef.current) return;

      const now = Math.floor(Date.now() / 1000);
      const exp = tokenExpRef.current;
      const remaining = exp - now;

      // Token already expired → try refresh, then force logout
      if (remaining <= 0) {
        console.log("[Auth] Token expired → attempting refresh before logout...");
        const success = await attemptRefresh();
        if (!success) {
          console.log("[Auth] Refresh failed → auto-logout NOW");
          autoLogout();
        }
        return;
      }

      // Token about to expire → decide based on user activity
      if (remaining <= REFRESH_BEFORE_EXPIRY_SEC) {
        const idleSec = (Date.now() - lastActivityRef.current) / 1000;

        if (idleSec < IDLE_THRESHOLD_SEC) {
          // User is active → try to refresh
          console.log("[Auth] Token expiring soon, user active → refreshing...");
          const success = await attemptRefresh();
          if (!success) {
            // Refresh failed (refresh token also expired) → logout
            console.log("[Auth] Refresh failed → auto-logout");
            autoLogout();
          }
        } else {
          // User is idle → don't refresh, let token expire naturally
          console.log(`[Auth] Token expiring in ${remaining}s, user idle for ${Math.round(idleSec)}s → will logout when expired`);
        }
      }
    }, 5000);

    // Also check when tab becomes visible again (user switches back)
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && !loggedOutRef.current) {
        const now = Math.floor(Date.now() / 1000);
        const exp = tokenExpRef.current;
        if (now >= exp) {
          console.log("[Auth] Tab visible, token expired → refresh or logout");
          attemptRefresh().then((success) => {
            if (!success) autoLogout();
          });
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    // Cleanup
    return () => {
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      events.forEach((event) => window.removeEventListener(event, updateActivity));
    };
  }, [autoLogout, updateActivity, attemptRefresh]);

  // Listen for 401 errors from any API call → auto-logout
  useEffect(() => {
    const handler = () => {
      console.log("[Auth] Received auth:unauthorized event → logout");
      autoLogout();
    };
    window.addEventListener("auth:unauthorized", handler);
    return () => window.removeEventListener("auth:unauthorized", handler);
  }, [autoLogout]);

  // Support ?view=groups deep link
  useEffect(() => {
    if (searchParams.get("view") === "groups") {
      setActiveView("groups");
    }
  }, [searchParams]);

  // Handle invite link: ?join=GROUP_ID
  useEffect(() => {
    const joinGroupId = searchParams.get("join");
    if (!joinGroupId || joinHandledRef.current) return;
    joinHandledRef.current = true;

    // Switch to groups tab and join
    setActiveView("groups");
    (async () => {
      try {
        const result = await joinGroup(joinGroupId, getUserName());
        setJoinMessage(`✅ ${result.message}${result.groupName ? ` — ${result.groupName}` : ""}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Không thể tham gia nhóm";
        setJoinMessage(`⚠️ ${msg}`);
      }
      // Clear URL param without reload
      window.history.replaceState({}, "", "/dashboard");
      setTimeout(() => setJoinMessage(null), 5000);
    })();
  }, [searchParams]);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      window.location.href = "/";
    } catch (error) {
      console.error("Logout failed:", error);
      setJoinMessage("Không thể đăng xuất, vui lòng thử lại.");
      setTimeout(() => setJoinMessage(null), 4000);
      setIsLoggingOut(false);
    }
  };

  const viewTitle = activeView === "tasks" ? "Công việc cá nhân" : "Nhóm làm việc";
  const userInitial = (userName.trim().charAt(0) || "U").toUpperCase();

  return (
    <div className={styles.wrapper}>
      {/* Header - Desktop / Tablet */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.headerLeft}>
            <div className={styles.brand}>
              <div className={styles.logo}>TMS</div>
              <span className={styles.brandTitle}>VNH-TMS</span>
            </div>

            <span className={styles.headerDivider} aria-hidden="true" />

            {/* Navigation Tabs */}
            <nav className={styles.navTabs} aria-label="Điều hướng chính">
              <button
                type="button"
                className={`${styles.navTab} ${activeView === "tasks" ? styles.navTabActive : ""}`}
                onClick={() => setActiveView("tasks")}
                aria-current={activeView === "tasks" ? "page" : undefined}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
                <span>Công việc cá nhân</span>
              </button>
              <button
                type="button"
                className={`${styles.navTab} ${activeView === "groups" ? styles.navTabActive : ""}`}
                onClick={() => setActiveView("groups")}
                aria-current={activeView === "groups" ? "page" : undefined}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Nhóm làm việc</span>
              </button>
            </nav>
          </div>

          {/* Right actions */}
          <div className={styles.desktopActions}>
            <span className={styles.userPill} title={userName}>
              <span className={styles.userAvatar} aria-hidden="true">
                {userInitial}
              </span>
              <span className={styles.userGreeting}>{userName}</span>
            </span>
            <NotificationBell />
            <ChatPanel userName={userName} />
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={styles.logoutBtn}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Top Bar */}
      <div className={styles.mobileTopBar}>
        <div className={styles.logo}>TMS</div>
        <span className={styles.mobileTitle}>{viewTitle}</span>
        <span className={styles.mobileAvatar} title={userName} aria-label={userName}>
          {userInitial}
        </span>
      </div>

      {/* Join message */}
      {joinMessage && (
        <div style={{
          padding: "12px 20px",
          margin: "0 auto",
          maxWidth: 600,
          background: joinMessage.startsWith("✅") ? "#ecfdf5" : "#fef2f2",
          border: `1px solid ${joinMessage.startsWith("✅") ? "#a7f3d0" : "#fecaca"}`,
          borderRadius: 10,
          textAlign: "center",
          fontWeight: 500,
          marginTop: 12,
        }}>
          {joinMessage}
        </div>
      )}

      {/* Body - Dynamic View */}
      <main className={styles.body}>
        {activeView === "tasks" ? <TasksBoard /> : <GroupsBoard />}
      </main>

      {/* Bottom Navigation - Mobile only */}
      <BottomNav
        activeView={activeView}
        onViewChange={setActiveView}
        userName={userName}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        notificationBellComponent={<NotificationBell />}
        chatPanelComponent={<ChatPanel userName={userName} />}
        onNotificationPress={() => router.push("/notifications")}
        onChatPress={() => router.push("/chat")}
      />
    </div>
  );
}
