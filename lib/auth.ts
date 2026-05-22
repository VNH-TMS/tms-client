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
 * Logout: clear auth cookies
 */
export async function logout(): Promise<void> {
  // Clear cookies by setting maxAge to 0
  document.cookie = "tms_access_token=; max-age=0; path=/";
  document.cookie = "tms_refresh_token=; max-age=0; path=/";
  document.cookie = "tms_id_token=; max-age=0; path=/";

  // Redirect to home
  window.location.href = "/";
}
