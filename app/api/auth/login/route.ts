import { NextResponse } from "next/server";
import { getSessionCookiePrefix, loginWithPassword } from "../../../../lib/keycloak";

type LoginBody = {
  username?: string;
  password?: string;
  rememberMe?: boolean;
};

export async function POST(request: Request) {
  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }
  const username = body.username?.trim();
  const password = body.password ?? "";
  if (!username || !password) {
    return NextResponse.json({ message: "Username and password are required." }, { status: 400 });
  }
  const result = await loginWithPassword({
    username,
    password,
    rememberMe: body.rememberMe,
  });

  if (!result.ok) {
    return NextResponse.json({ message: result.message }, { status: result.status });
  }

  const response = NextResponse.json({
    message: "Login successful.",
  });

  const tokens = result.tokens as Record<string, unknown>;
  const cookiePrefix = getSessionCookiePrefix();
  const secure = process.env.NODE_ENV === "production";
  const accessToken = typeof tokens.access_token === "string" ? tokens.access_token : undefined;
  const refreshToken = typeof tokens.refresh_token === "string" ? tokens.refresh_token : undefined;
  const idToken = typeof tokens.id_token === "string" ? tokens.id_token : undefined;
  const expiresIn = typeof tokens.expires_in === "number" ? tokens.expires_in : undefined;
  const refreshExpiresIn =
    typeof tokens.refresh_expires_in === "number" ? tokens.refresh_expires_in : undefined;

  if (accessToken) {
    response.cookies.set(`${cookiePrefix}access_token`, accessToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn,
    });
  }

  if (refreshToken) {
    response.cookies.set(`${cookiePrefix}refresh_token`, refreshToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: refreshExpiresIn,
    });
  }

  if (idToken) {
    response.cookies.set(`${cookiePrefix}id_token`, idToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn,
    });
  }

  return response;
}
