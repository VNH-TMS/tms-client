type KeycloakConfig = {
  baseUrl: string;
  realm: string;
  clientId: string;
  clientSecret?: string;
  adminClientId?: string;
  adminClientSecret?: string;
};

type LoginRequest = {
  username: string;
  password: string;
  rememberMe?: boolean;
};

type RegisterRequest = {
  fullName: string;
  username: string;
  email: string;
  password: string;
};

const COOKIE_PREFIX = "tms_client_";

function readRequiredEnv(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/+$/, "");
}

function getKeycloakConfig(): KeycloakConfig {
  return {
    baseUrl: normalizeBaseUrl(readRequiredEnv("NEXT_PUBLIC_KEYCLOAK_URL")),
    realm: readRequiredEnv("NEXT_PUBLIC_KEYCLOAK_REALM"),
    clientId: readRequiredEnv("NEXT_PUBLIC_KEYCLOAK_CLIENT_ID"),
    clientSecret: process.env.KEYCLOAK_CLIENT_SECRET?.trim(),
    adminClientId: process.env.KEYCLOAK_ADMIN_CLIENT_ID?.trim(),
    adminClientSecret: process.env.KEYCLOAK_ADMIN_CLIENT_SECRET?.trim(),
  };
}

function getTokenEndpoint(config: KeycloakConfig) {
  return `${config.baseUrl}/realms/${config.realm}/protocol/openid-connect/token`;
}

function getUsersEndpoint(config: KeycloakConfig) {
  return `${config.baseUrl}/admin/realms/${config.realm}/users`;
}

async function readResponseBody(response: Response) {
  const text = await response.text();

  if (!text) {
    return {} as Record<string, unknown>;
  }

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { raw: text };
  }
}

function toMessage(payload: Record<string, unknown>, fallback: string) {
  const message = payload.error_description ?? payload.error ?? payload.message ?? payload.raw;

  return typeof message === "string" && message.trim() ? message : fallback;
}

export async function loginWithPassword(request: LoginRequest) {
  const config = getKeycloakConfig();
  const body = new URLSearchParams({
    grant_type: "password",
    client_id: config.clientId,
    username: request.username,
    password: request.password,
  });

  if (config.clientSecret) {
    body.set("client_secret", config.clientSecret);
  }

  const response = await fetch(getTokenEndpoint(config), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const payload = (await readResponseBody(response)) as Record<string, unknown>;

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message: toMessage(payload, "Unable to sign in."),
    };
  }

  return {
    ok: true,
    tokens: payload,
    cookiePrefix: COOKIE_PREFIX,
  };
}

async function getAdminAccessToken(config: KeycloakConfig) {
  if (!config.adminClientId || !config.adminClientSecret) {
    throw new Error(
      "Missing admin client credentials. Set KEYCLOAK_ADMIN_CLIENT_ID and KEYCLOAK_ADMIN_CLIENT_SECRET.",
    );
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.adminClientId,
    client_secret: config.adminClientSecret,
  });

  const response = await fetch(getTokenEndpoint(config), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const payload = (await readResponseBody(response)) as Record<string, unknown>;

  if (!response.ok || typeof payload.access_token !== "string") {
    throw new Error(toMessage(payload, "Unable to obtain admin access token."));
  }

  return payload.access_token;
}

export async function registerKeycloakUser(request: RegisterRequest) {
  const config = getKeycloakConfig();
  const adminAccessToken = await getAdminAccessToken(config);

  const response = await fetch(getUsersEndpoint(config), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminAccessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      enabled: true,
      emailVerified: true,
      username: request.username,
      email: request.email,
      firstName: request.fullName,
      credentials: [
        {
          type: "password",
          value: request.password,
          temporary: false,
        },
      ],
    }),
  });

  if (!response.ok) {
    const payload = (await readResponseBody(response)) as Record<string, unknown>;

    return {
      ok: false,
      status: response.status,
      message: toMessage(payload, "Unable to register account."),
    };
  }

  return {
    ok: true,
  };
}

export function getSessionCookiePrefix() {
  return COOKIE_PREFIX;
}
