/**
 * Check if user is authenticated (has session cookies)
 */
export function isAuthenticated(): boolean {
  if (typeof document === "undefined") return false;

  // Check if any session cookie exists
  const cookies = document.cookie.split("; ");
  const hasAccessToken = cookies.some((cookie) => cookie.startsWith("tms_access_token="));
  const hasIdToken = cookies.some((cookie) => cookie.startsWith("tms_id_token="));

  return hasAccessToken && hasIdToken;
}

/**
 * Get access token from cookies
 */
export function getAccessToken(): string | null {
  if (typeof document === "undefined") return null;

  const cookies = document.cookie.split("; ");
  const tokenCookie = cookies.find((cookie) => cookie.startsWith("tms_access_token="));

  const token = tokenCookie ? tokenCookie.split("=")[1] : undefined;
  return token || null;
}

/**
 * Logout: detach Web Push subscription for this browser, then clear auth cookies
 */
export async function logout(): Promise<void> {
  try {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      const reg = await navigator.serviceWorker.getRegistration("/").catch(() => undefined);
      const sub = await reg?.pushManager.getSubscription().catch(() => null);
      if (sub) {
        await fetch("/api/notifications/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => undefined);
        await sub.unsubscribe().catch(() => undefined);
      }
    }
    const response = await fetch("/api/auth/logout", { method: "POST" });
    const logoutUrl = response.headers.get("x-logout-url");
    if (logoutUrl) {
      window.location.href = logoutUrl;
      return;
    }
  } finally {
    // Redirect to home regardless of API result
    window.location.href = "/";
  }
}
