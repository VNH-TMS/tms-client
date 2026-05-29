"use client";

import { useEffect, useState } from "react";
import { logout } from "../../lib/auth";
import TasksBoard from "./TasksBoard";
import styles from "./DashboardLayout.module.css";

export default function Dashboard() {
  const [userName, setUserName] = useState("User");
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    // Parse JWT to get user info
    const cookies = document.cookie.split("; ");
    const idTokenCookie = cookies.find((c) => c.startsWith("tms_id_token="));

    if (idTokenCookie) {
      try {
        const token = idTokenCookie.split("=")[1];
        const parts = token?.split(".");
        if (parts && parts[1]) {
          const payload = JSON.parse(atob(parts[1]));
          setUserName(payload.name || payload.preferred_username || "User");
        }
      } catch (error) {
        console.error("Failed to parse token:", error);
      }
    }
  }, []);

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
