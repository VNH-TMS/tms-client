const KEYCLOAK_URL = (
  process.env.KEYCLOAK_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_KEYCLOAK_URL ||
  (process.env.KEYCLOAK_ISSUER
    ? process.env.KEYCLOAK_ISSUER.replace(/\/realms\/[^/]+\/?$/, "")
    : process.env.NODE_ENV === "production"
      ? "https://auth.clound.io.vn/auth"
      : "http://localhost:8080")
).replace(/\/$/, "");
const KEYCLOAK_REALM =
  process.env.KEYCLOAK_REALM || process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "tms";
const KEYCLOAK_CLIENT_ID =
  process.env.KEYCLOAK_CLIENT_ID ||
  process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ||
  "tms-client";
const KEYCLOAK_CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET || "";
const KEYCLOAK_ADMIN_CLIENT_ID =
  process.env.KEYCLOAK_ADMIN_CLIENT_ID || KEYCLOAK_CLIENT_ID;
const KEYCLOAK_ADMIN_CLIENT_SECRET =
  process.env.KEYCLOAK_ADMIN_CLIENT_SECRET || KEYCLOAK_CLIENT_SECRET;
const KEYCLOAK_ADMIN_USERNAME = process.env.KEYCLOAK_ADMIN_USERNAME || "";
const KEYCLOAK_ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "";

let cachedServiceAdminToken: string | null = null;
let cachedServiceAdminTokenExpiresAt = 0;

type TokenExchangeResult = {
  ok: boolean;
  message: string;
  status: number;
  tokens?: {
    access_token: string;
    refresh_token: string;
    id_token: string;
    expires_in: number;
    refresh_expires_in: number;
  };
};

/**
 * Get the session cookie prefix for this app
 */
export function getSessionCookiePrefix(): string {
  return "tms_";
}

/**
 * Exchange authorization code for access tokens
 */
export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string,
  codeVerifier?: string,
): Promise<TokenExchangeResult> {
  try {
    const tokenEndpoint = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;

    const params = new URLSearchParams();
    params.append("grant_type", "authorization_code");
    params.append("client_id", KEYCLOAK_CLIENT_ID);
    params.append("code", code);
    params.append("redirect_uri", redirectUri);

    if (KEYCLOAK_CLIENT_SECRET) {
      params.append("client_secret", KEYCLOAK_CLIENT_SECRET);
    }

    if (codeVerifier) {
      params.append("code_verifier", codeVerifier);
    }

    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error_description: "Token exchange failed" }));
      return {
        ok: false,
        message: error.error_description || error.error || "Token exchange failed",
        status: response.status,
      };
    }

    const tokens = await response.json();

    return {
      ok: true,
      message: "Token exchange successful",
      status: 200,
      tokens: {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        id_token: tokens.id_token,
        expires_in: tokens.expires_in,
        refresh_expires_in: tokens.refresh_expires_in,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    return {
      ok: false,
      message,
      status: 500,
    };
  }
}

/**
 * Refresh access token using refresh_token grant
 */
export async function refreshAccessToken(
  refreshToken: string,
): Promise<TokenExchangeResult> {
  try {
    const tokenEndpoint = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;

    const params = new URLSearchParams();
    params.append("grant_type", "refresh_token");
    params.append("client_id", KEYCLOAK_CLIENT_ID);
    params.append("refresh_token", refreshToken);

    if (KEYCLOAK_CLIENT_SECRET) {
      params.append("client_secret", KEYCLOAK_CLIENT_SECRET);
    }

    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error_description: "Token refresh failed" }));
      return {
        ok: false,
        message: error.error_description || error.error || "Token refresh failed",
        status: response.status,
      };
    }

    const tokens = await response.json();

    return {
      ok: true,
      message: "Token refresh successful",
      status: 200,
      tokens: {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        id_token: tokens.id_token,
        expires_in: tokens.expires_in,
        refresh_expires_in: tokens.refresh_expires_in,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    return {
      ok: false,
      message,
      status: 500,
    };
  }
}

/**
 * Authenticate user with username and password using Keycloak's Token Endpoint
 */
export async function loginWithPassword({
  username,
  password,
  rememberMe,
}: {
  username: string;
  password: string;
  rememberMe?: boolean;
}): Promise<TokenExchangeResult> {
  try {
    const tokenEndpoint = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;

    const params = new URLSearchParams();
    params.append("grant_type", "password");
    params.append("client_id", KEYCLOAK_CLIENT_ID);
    params.append("username", username);
    params.append("password", password);

    // Only add client_secret if it's configured
    if (KEYCLOAK_CLIENT_SECRET) {
      params.append("client_secret", KEYCLOAK_CLIENT_SECRET);
    }

    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error_description: "Authentication failed" }));
      return {
        ok: false,
        message: error.error_description || error.error || "Authentication failed",
        status: response.status,
      };
    }

    const tokens = await response.json();

    return {
      ok: true,
      message: "Login successful",
      status: 200,
      tokens: {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        id_token: tokens.id_token,
        expires_in: tokens.expires_in,
        refresh_expires_in: tokens.refresh_expires_in,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    return {
      ok: false,
      message,
      status: 500,
    };
  }
}

/**
 * Get Keycloak service-account admin token on realm `tms` via client_credentials
 * (falls back to master realm password grant only if explicitly configured).
 */
async function getAdminAccessToken(): Promise<string | null> {
  if (
    cachedServiceAdminToken &&
    Date.now() < cachedServiceAdminTokenExpiresAt - 30_000
  ) {
    return cachedServiceAdminToken;
  }

  if (KEYCLOAK_ADMIN_CLIENT_SECRET) {
    try {
      const tokenEndpoint = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
      const params = new URLSearchParams({
        grant_type: "client_credentials",
        client_id: KEYCLOAK_ADMIN_CLIENT_ID,
        client_secret: KEYCLOAK_ADMIN_CLIENT_SECRET,
      });

      const response = await fetch(tokenEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
        cache: "no-store",
      });

      if (response.ok) {
        const tokens = await response.json();
        if (tokens.access_token) {
          cachedServiceAdminToken = tokens.access_token;
          cachedServiceAdminTokenExpiresAt =
            Date.now() + (Number(tokens.expires_in) || 300) * 1000;
          return cachedServiceAdminToken;
        }
      } else {
        console.error(
          "[Keycloak] Service-account client_credentials failed:",
          response.status,
        );
      }
    } catch (error) {
      console.error("[Keycloak] Service-account token error:", error);
    }
  }

  if (KEYCLOAK_ADMIN_USERNAME && KEYCLOAK_ADMIN_PASSWORD) {
    try {
      const tokenEndpoint = `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`;
      const params = new URLSearchParams({
        grant_type: "password",
        client_id: "admin-cli",
        username: KEYCLOAK_ADMIN_USERNAME,
        password: KEYCLOAK_ADMIN_PASSWORD,
      });

      const response = await fetch(tokenEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
        cache: "no-store",
      });

      if (response.ok) {
        const tokens = await response.json();
        return tokens.access_token || null;
      }
      console.error("[Keycloak] Master admin token failed:", response.status);
    } catch (error) {
      console.error("[Keycloak] Error getting master admin token:", error);
    }
  }

  return null;
}

/**
 * Register a new user via Keycloak Admin API
 */
export async function registerKeycloakUser({
  fullName,
  username,
  email,
  password,
}: {
  fullName: string;
  username: string;
  email: string;
  password: string;
}): Promise<TokenExchangeResult> {
  try {
    // Get admin access token
    const adminToken = await getAdminAccessToken();
    if (!adminToken) {
      return {
        ok: false,
        message: "Failed to authenticate as admin. Check Keycloak admin credentials.",
        status: 401,
      };
    }

    // Create user via Admin API
    const createUserEndpoint = `${KEYCLOAK_URL}/admin/realms/${KEYCLOAK_REALM}/users`;

    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    const firstName = parts[0] || username;
    const lastName = parts.length > 1 ? parts.slice(1).join(" ") : firstName;

    const userData = {
      username,
      email,
      firstName,
      lastName,
      enabled: true,
      emailVerified: true,
      credentials: [
        {
          type: "password",
          value: password,
          temporary: false,
        },
      ],
    };

    const response = await fetch(createUserEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(userData),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({
        errorMessage: "User registration failed",
      }));
      
      // Parse specific error messages from Keycloak
      let errorMsg = error.errorMessage || error.error_description || "User registration failed";
      if (error.error === "invalid_request") {
        errorMsg = error.errorMessage || "Invalid request. User may already exist.";
      }
      
      return {
        ok: false,
        message: errorMsg,
        status: response.status,
      };
    }

    return {
      ok: true,
      message: "User registered successfully",
      status: 201,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    return {
      ok: false,
      message,
      status: 500,
    };
  }
}
