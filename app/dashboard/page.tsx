"use client";

import { useEffect, useState, useCallback } from "react";
import { logout } from "../../lib/auth";
import TasksBoard from "./TasksBoard";
import styles from "./DashboardLayout.module.css";

function getUserInfo(): { name: string; exp: number } {
  const cookies = document.cookie.split("; ");

  // Read display name from non-httpOnly cookie (set by callback route)
  const nameCookie = cookies.find((c) => c.startsWith("tms_user_name="));
  const name = nameCookie
    ? decodeURIComponent(nameCookie.split("=").slice(1).join("="))
    : "User";

  // Try to read token expiry from access_token (if readable)
  let exp = 0;
  const accessCookie = cookies.find((c) => c.startsWith("tms_access_token="));
  if (accessCookie) {
    try {
      const token = accessCookie.split("=").slice(1).join("=");
      const parts = token.split(".");
      if (parts[1]) {
        const payload = JSON.parse(atob(parts[1]));
        exp = payload.exp || 0;
      }
    } catch { /* token is httpOnly or unreadable, skip */ }
  }

  return { name, exp };
}

export default function Dashboard() {
  const [userName, setUserName] = useState("User");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Auto-logout when token expires
  const autoLogout = useCallback(async () => {
    try {
      await logout();
    } catch {
      document.cookie = "tms_access_token=; path=/; max-age=0";
      document.cookie = "tms_id_token=; path=/; max-age=0";
      document.cookie = "tms_refresh_token=; path=/; max-age=0";
      document.cookie = "tms_user_name=; path=/; max-age=0";
    }
    window.location.href = "/";
  }, []);

  useEffect(() => {
    const userInfo = getUserInfo();
    setUserName(userInfo.name);

    // Auto-logout timer if we can read token expiry
    if (userInfo.exp > 0) {
      const nowSec = Math.floor(Date.now() / 1000);
      const remainingSec = userInfo.exp - nowSec;

      if (remainingSec <= 0) {
        autoLogout();
        return;
      }

      const timer = setTimeout(() => autoLogout(), remainingSec * 1000);
      const interval = setInterval(() => {
        const now = Math.floor(Date.now() / 1000);
        if (now >= userInfo.exp) autoLogout();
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
