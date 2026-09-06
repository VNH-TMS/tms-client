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
      {/* Bottom Navigation Bar - Mobile Only */}
      <nav className={styles.bottomNav}>
        {/* Tasks */}
        <button
          className={`${styles.navItem} ${activeView === "tasks" ? styles.active : ""}`}
          onClick={() => onViewChange("tasks")}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="9" y1="9" x2="15" y2="9"></line>
            <line x1="9" y1="13" x2="15" y2="13"></line>
            <line x1="9" y1="17" x2="13" y2="17"></line>
          </svg>
          <span>Tasks</span>
        </button>

        {/* Groups */}
        <button
          className={`${styles.navItem} ${activeView === "groups" ? styles.active : ""}`}
          onClick={() => onViewChange("groups")}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          <span>Groups</span>
        </button>

        {/* Notifications */}
        <button
          className={styles.navItem}
          onClick={onNotificationPress}
        >
          <span style={{ pointerEvents: 'none' }}>{notificationBellComponent}</span>
          <span className={styles.label}>Alerts</span>
        </button>

        {/* Chat */}
        <button
          className={styles.navItem}
          onClick={onChatPress}
        >
          <span style={{ pointerEvents: 'none' }}>{chatPanelComponent}</span>
          <span className={styles.label}>Chat</span>
        </button>

        {/* More Menu */}
        <button
          className={`${styles.navItem} ${showMenu ? styles.active : ""}`}
          onClick={() => setShowMenu(!showMenu)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="1"></circle>
            <circle cx="12" cy="5" r="1"></circle>
            <circle cx="12" cy="19" r="1"></circle>
          </svg>
          <span>More</span>
        </button>
      </nav>

      {/* More Menu Dropdown */}
      {showMenu && (
        <>
          <div className={styles.menuBackdrop} onClick={() => setShowMenu(false)} />
          <div className={styles.menuDropdown}>
            <button
              onClick={() => {
                setShowMenu(false);
                onLogout();
              }}
              disabled={isLoggingOut}
              className={styles.menuItem}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
            </button>
          </div>
        </>
      )}
    </>
  );
}
