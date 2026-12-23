"use client";

import { useState } from "react";
import styles from "./BottomNav.module.css";

interface BottomNavProps {
  activeView: "tasks" | "groups";
  onViewChange: (view: "tasks" | "groups") => void;
  userName: string;
  onLogout: () => void;
  isLoggingOut: boolean;
  notificationBellComponent: React.ReactNode;
  chatPanelComponent: React.ReactNode;
  onNotificationPress?: () => void;
  onChatPress?: () => void;
}

export function BottomNav({
  activeView,
  onViewChange,
  userName,
  onLogout,
  isLoggingOut,
  notificationBellComponent,
  chatPanelComponent,
  onNotificationPress,
  onChatPress,
}: BottomNavProps) {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <>
      <nav className={styles.bottomNav} aria-label="Điều hướng di động">
        <button
          type="button"
          className={`${styles.navItem} ${activeView === "tasks" ? styles.active : ""}`}
          onClick={() => onViewChange("tasks")}
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
          <span>Cá nhân</span>
        </button>

        <button
          type="button"
          className={`${styles.navItem} ${activeView === "groups" ? styles.active : ""}`}
          onClick={() => onViewChange("groups")}
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>Nhóm</span>
        </button>

        <button
          type="button"
          className={styles.navItem}
          onClick={onNotificationPress}
        >
          <span style={{ pointerEvents: "none", display: "inline-flex", transform: "scale(0.86)" }}>{notificationBellComponent}</span>
          <span className={styles.label}>Thông báo</span>
        </button>

        <button
          type="button"
          className={styles.navItem}
          onClick={onChatPress}
        >
          <span style={{ pointerEvents: "none", display: "inline-flex", transform: "scale(0.86)" }}>{chatPanelComponent}</span>
          <span className={styles.label}>Trò chuyện</span>
        </button>

        <button
          type="button"
          className={`${styles.navItem} ${showMenu ? styles.active : ""}`}
          onClick={() => setShowMenu(!showMenu)}
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>Tài khoản</span>
        </button>
      </nav>

      {showMenu && (
        <>
          <div className={styles.menuBackdrop} onClick={() => setShowMenu(false)} />
          <div className={styles.menuDropdown}>
            <div className={styles.menuUserHeader}>
              <span className={styles.menuUserLabel}>Đang đăng nhập</span>
              <strong className={styles.menuUserName}>{userName}</strong>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onLogout();
              }}
              disabled={isLoggingOut}
              className={styles.menuItem}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>{isLoggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
            </button>
          </div>
        </>
      )}
    </>
  );
}
