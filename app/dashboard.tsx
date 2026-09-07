"use client";

import { useEffect, useState } from "react";
import { logout } from "../lib/auth";
import styles from "./page.module.css";

interface Division {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
}

const DIVISIONS: Division[] = [
  {
    id: "gateway",
    name: "Gateway & Routing",
    description: "API gateway, request routing, load balancing",
    icon: "🛣️",
    color: "#990ffa",
  },
  {
    id: "user",
    name: "User Management",
    description: "User accounts, authentication, permissions",
    icon: "👥",
    color: "#e60076",
  },
  {
    id: "task",
    name: "Task Management",
    description: "Task creation, assignment, tracking",
    icon: "✓",
    color: "#00d9ff",
  },
  {
    id: "notification",
    name: "Notifications",
    description: "Push notifications, alerts, messages",
    icon: "🔔",
    color: "#ffd700",
  },
  {
    id: "group",
    name: "Group Management",
    description: "Team groups, organizational units",
    icon: "👫",
    color: "#00ff88",
  },
  {
    id: "chat",
    name: "Chat & Communication",
    description: "Real-time messaging, conversations",
    icon: "💬",
    color: "#ff6b9d",
  },
];

export default function Dashboard() {
  const [isLoading, setIsLoading] = useState(true);
  const [userName, setUserName] = useState("User");
  const [isMobile, setIsMobile] = useState(false);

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

    // Detect mobile on mount
    setIsMobile(window.innerWidth < 768);

    setIsLoading(false);
  }, []);

  return (
    <main className={styles.shell}>
      <div className={styles.ambientOne} aria-hidden="true" />
      <div className={styles.ambientTwo} aria-hidden="true" />

      <section className={styles.heroPanel}>
        <div className={styles.brandRow}>
          <div className={styles.brandMark}>TMS</div>
          <div>
            <p className={styles.eyebrow}>Welcome</p>
            <h1 className={styles.heroTitle}>
              Hello, <span style={{ color: "#e60076" }}>{userName}</span>
            </h1>
          </div>
        </div>

        <p className={styles.heroCopy}>
          You&apos;re successfully authenticated. Choose a module below to access TMS services and
          manage your tasks, teams, and communications.
        </p>

        <div className={styles.formHint} style={{ marginTop: "1rem" }}>
          <strong>Status:</strong> ✅ Authenticated
        </div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.formShell}>
          <div className={styles.formHeader}>
            <p className={styles.formKicker}>Available Modules</p>
            <h2>Choose a service</h2>
            <p>Select a module to begin working with TMS</p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "1rem",
              margin: "2rem 0",
            }}
          >
            {DIVISIONS.map((div) => (
              <button
                key={div.id}
                onClick={() => {
                  if (div.id === "task") {
                    window.location.href = "/dashboard";
                  } else {
                    alert(`Module "${div.name}" chưa sẵn sàng.`);
                  }
                }}
                style={{
                  border: `1px solid ${div.color}33`,
                  borderRadius: "1rem",
                  padding: "1.5rem",
                  minHeight: isMobile ? 44 : "auto",
                  background: `${div.color}11`,
                  color: "#ffffff",
                  cursor: "pointer",
                  transition: "all 200ms ease",
                  textAlign: "left",
                }}
                onMouseOver={(e) => {
                  if (!isMobile) {
                    (e.currentTarget as HTMLElement).style.background = `${div.color}22`;
                    (e.currentTarget as HTMLElement).style.borderColor = `${div.color}88`;
                    (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
                  }
                }}
                onMouseOut={(e) => {
                  if (!isMobile) {
                    (e.currentTarget as HTMLElement).style.background = `${div.color}11`;
                    (e.currentTarget as HTMLElement).style.borderColor = `${div.color}33`;
                    (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                  }
                }}
              >
                <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>{div.icon}</div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: "0 0 0.5rem 0" }}>
                  {div.name}
                </h3>
                <p style={{ fontSize: "0.85rem", color: "#a0aec0", margin: 0 }}>
                  {div.description}
                </p>
              </button>
            ))}
          </div>

          <div
            style={{
              marginTop: "2rem",
              paddingTop: "2rem",
              borderTop: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <button
              onClick={() => {
                logout();
              }}
              className={styles.primaryButton}
              style={{
                width: "100%",
                background: "linear-gradient(135deg, #e60076, #990ffa)",
              }}
            >
              Sign Out
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
