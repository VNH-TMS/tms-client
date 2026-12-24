import { NextResponse, NextRequest } from "next/server";
import { registerKeycloakUser, loginWithPassword } from "../../../../lib/keycloak";

type RegisterBody = {
  fullName?: string;
  username?: string;
  email?: string;
  password?: string;
  passwordConfirm?: string;
};

/**
 * Register a new user
 * POST /api/auth/register
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RegisterBody;

    const fullName = body.fullName?.trim();
    const username = body.username?.trim();
    const email = body.email?.trim();
    const password = body.password ?? "";
    const passwordConfirm = body.passwordConfirm ?? "";

    // Validate input
    if (!fullName) {
      return NextResponse.json({ ok: false, message: "Full name is required" }, { status: 400 });
    }

    if (!username) {
      return NextResponse.json({ ok: false, message: "Username is required" }, { status: 400 });
    }

    if (!email) {
      return NextResponse.json({ ok: false, message: "Email is required" }, { status: 400 });
    }

    if (!password || password.length < 8) {
      return NextResponse.json(
        { ok: false, message: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    if (password !== passwordConfirm) {
      return NextResponse.json({ ok: false, message: "Passwords do not match" }, { status: 400 });
    }

    // Email validation (basic)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ ok: false, message: "Invalid email format" }, { status: 400 });
    }

    // Register user via Keycloak Admin API
    const result = await registerKeycloakUser({
      fullName,
      username,
      email,
      password,
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    }

    // After successful registration, attempt automatic login
    const loginResult = await loginWithPassword({
      username,
      password,
    });

    const rawRedirect = request.cookies.get("tms_post_login_redirect")?.value || "";
    const safeRedirect =
      rawRedirect.startsWith("/dashboard") ||
      rawRedirect.startsWith("/chat") ||
      rawRedirect.startsWith("/notifications")
        ? rawRedirect
        : "/dashboard";

    if (loginResult.ok && loginResult.tokens) {
      // Create response with tokens
      const response = NextResponse.json(
        {
          ok: true,
          message: "Registration and login successful",
          autoLogin: true,
          redirectTo: safeRedirect,
        },
        { status: 201 }
      );

      if (rawRedirect) {
        response.cookies.set("tms_post_login_redirect", "", { path: "/", maxAge: 0 });
      }

      // Set session cookies
      const cookiePrefix = "tms_";
      const secure = process.env.NODE_ENV === "production";

      response.cookies.set(`${cookiePrefix}access_token`, loginResult.tokens.access_token, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: loginResult.tokens.expires_in,
      });

      response.cookies.set(`${cookiePrefix}refresh_token`, loginResult.tokens.refresh_token, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: loginResult.tokens.refresh_expires_in,
      });

      response.cookies.set(`${cookiePrefix}id_token`, loginResult.tokens.id_token, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: loginResult.tokens.expires_in,
      });

      return response;
    }

    // Registration successful but auto-login failed
    return NextResponse.json(
      {
        ok: true,
        message: "Registration successful. Please log in with your new credentials.",
        autoLogin: false,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[Register API] Error:", error);
    const message = error instanceof Error ? error.message : "Registration failed";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
