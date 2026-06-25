const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL || "https://auth.clound.io.vn/auth";
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "tms";
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "tms-client";
const KEYCLOAK_CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET || "";
const KEYCLOAK_ADMIN_USERNAME = process.env.KEYCLOAK_ADMIN_USERNAME || "";
const KEYCLOAK_ADMIN_PASSWORD = process.env.KEYCLOAK_ADMIN_PASSWORD || "";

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
 * Get admin access token from Keycloak master realm
 */
async function getAdminAccessToken(): Promise<string | null> {
  try {
    const tokenEndpoint = `${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`;

    const params = new URLSearchParams();
    params.append("grant_type", "password");
    params.append("client_id", "admin-cli");
    params.append("username", KEYCLOAK_ADMIN_USERNAME);
    params.append("password", KEYCLOAK_ADMIN_PASSWORD);

    const response = await fetch(tokenEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      console.error("[Keycloak] Failed to get admin token:", response.status);
      return null;
    }

    const tokens = await response.json();
    return tokens.access_token;
  } catch (error) {
    console.error("[Keycloak] Error getting admin token:", error);
    return null;
  }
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

    const [firstName = "", ...lastNameParts] = fullName.split(" ");
    const lastName = lastNameParts.join(" ");

    const userData = {
      username,
      email,
      firstName,
      lastName,
      enabled: true,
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
