"use client";

import { useState } from "react";
import { useThemeLocale } from "./ThemeLocaleContext";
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
  const { theme, locale, toggleTheme, toggleLocale, t } = useThemeLocale();
  const [showMenu, setShowMenu] = useState(false);

  return (
    <>
      <nav
        className={styles.bottomNav}
        aria-label={t("Điều hướng di động", "Mobile navigation")}
      >
        <button
          type="button"
          className={`${styles.navItem} ${activeView === "tasks" ? styles.active : ""}`}
          onClick={() => onViewChange("tasks")}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
          <span>{t("Cá nhân", "Personal")}</span>
        </button>

        <button
          type="button"
          className={`${styles.navItem} ${activeView === "groups" ? styles.active : ""}`}
          onClick={() => onViewChange("groups")}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>{t("Nhóm", "Groups")}</span>
        </button>

        <button
          type="button"
          className={styles.navItem}
          onClick={onNotificationPress}
        >
          <span
            style={{
              pointerEvents: "none",
              display: "inline-flex",
              transform: "scale(0.86)",
            }}
          >
            {notificationBellComponent}
          </span>
          <span className={styles.label}>
            {t("Thông báo", "Alerts")}
          </span>
        </button>

        <button
          type="button"
          className={styles.navItem}
          onClick={onChatPress}
        >
          <span
            style={{
              pointerEvents: "none",
              display: "inline-flex",
              transform: "scale(0.86)",
            }}
          >
            {chatPanelComponent}
          </span>
          <span className={styles.label}>{t("Trò chuyện", "Chat")}</span>
        </button>

        <button
          type="button"
          className={`${styles.navItem} ${showMenu ? styles.active : ""}`}
          onClick={() => setShowMenu(!showMenu)}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>{t("Tài khoản", "Account")}</span>
        </button>
      </nav>

      {showMenu && (
        <>
          <div className={styles.menuBackdrop} onClick={() => setShowMenu(false)} />
          <div className={styles.menuDropdown}>
            <div className={styles.menuUserHeader}>
              <span className={styles.menuUserLabel}>
                {t("Đang đăng nhập", "Signed in as")}
              </span>
              <strong className={styles.menuUserName}>{userName}</strong>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className={styles.menuOptionItem}
            >
              <span>
                {theme === "light"
                  ? t("Giao diện: Sáng", "Theme: Light")
                  : t("Giao diện: Tối", "Theme: Dark")}
              </span>
              <span style={{ color: "var(--tms-primary-text)", fontSize: 12 }}>
                {theme === "light" ? t("Đổi Tối", "Dark") : t("Đổi Sáng", "Light")}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              className={styles.menuOptionItem}
            >
              <span>
                {locale === "vi"
                  ? t("Ngôn ngữ: Tiếng Việt", "Language: Vietnamese")
                  : t("Ngôn ngữ: English", "Language: English")}
              </span>
              <span
                style={{
                  fontFamily: "var(--tms-font-mono)",
                  color: "var(--tms-primary-text)",
                  fontSize: 12,
                }}
              >
                {locale === "vi" ? "EN" : "VI"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onLogout();
              }}
              disabled={isLoggingOut}
              className={styles.menuItem}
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
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>
                {isLoggingOut
                  ? t("Đang đăng xuất...", "Signing out...")
                  : t("Đăng xuất", "Sign out")}
              </span>
            </button>
          </div>
        </>
      )}
    </>
  );
}
