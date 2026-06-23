"use client";

import { useEffect, useState, useCallback } from "react";
import { logout } from "../../lib/auth";
import TasksBoard from "./TasksBoard";
import styles from "./DashboardLayout.module.css";

function parseIdToken(): { name: string; exp: number } | null {
  const cookies = document.cookie.split("; ");
  const idTokenCookie = cookies.find((c) => c.startsWith("tms_id_token="));
  if (!idTokenCookie) return null;
  try {
    const token = idTokenCookie.split("=")[1];
    const parts = token?.split(".");
    if (parts && parts[1]) {
      const payload = JSON.parse(atob(parts[1]));
      // Keycloak: given_name = first name, family_name = last name
      const firstName = payload.given_name || "";
      const lastName = payload.family_name || "";
      const fullName = `${firstName} ${lastName}`.trim() || payload.name || payload.preferred_username || "User";
      return { name: fullName, exp: payload.exp || 0 };
    }
  } catch (error) {
    console.error("Failed to parse token:", error);
  }
  return null;
}

export default function Dashboard() {
  const [userName, setUserName] = useState("User");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // 1. Parse name + 2. Auto-logout on token expiry
  const autoLogout = useCallback(async () => {
    try {
      await logout();
    } catch {
      // Force clear cookies and redirect
      document.cookie = "tms_access_token=; path=/; max-age=0";
      document.cookie = "tms_id_token=; path=/; max-age=0";
      document.cookie = "tms_refresh_token=; path=/; max-age=0";
    }
    window.location.href = "/";
  }, []);

  useEffect(() => {
    const tokenInfo = parseIdToken();
    if (!tokenInfo) return;

    setUserName(tokenInfo.name);

    // Auto-logout timer: check token expiry
    if (tokenInfo.exp > 0) {
      const nowSec = Math.floor(Date.now() / 1000);
      const remainingSec = tokenInfo.exp - nowSec;

      if (remainingSec <= 0) {
        // Token already expired
        autoLogout();
        return;
      }

      // Set timer to auto-logout when token expires
      const timer = setTimeout(() => {
        autoLogout();
      }, remainingSec * 1000);

      // Also check every 30s in case system clock drifted
      const interval = setInterval(() => {
        const now = Math.floor(Date.now() / 1000);
        if (now >= tokenInfo.exp) {
          autoLogout();
        }
      }, 30000);

      return () => {
        clearTimeout(timer);
        clearInterval(interval);
      };
    }
  }, [autoLogout]);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      window.location.href = "/";
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Failed to logout");
      setIsLoggingOut(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.headerLeft}>
            <div className={styles.logo}>TMS</div>
            <div>
              <h1>Welcome, {userName}</h1>
              <p className={styles.subtitle}>Manage your tasks</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={styles.logoutBtn}
            title="Sign Out"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </button>
        </div>
      </header>

      {/* Body - Tasks Board */}
      <main className={styles.body}>
        <TasksBoard />
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <p>© 2026 Task Management System. All rights reserved.</p>
          <div className={styles.footerLinks}>
            <a href="#" target="_blank" rel="noopener noreferrer">
              Documentation
            </a>
            <a href="#" target="_blank" rel="noopener noreferrer">
              Support
            </a>
            <a href="#" target="_blank" rel="noopener noreferrer">
              Settings
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
