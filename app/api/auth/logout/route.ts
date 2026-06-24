import { NextResponse, NextRequest } from "next/server";
import { getSessionCookiePrefix } from "../../../../lib/keycloak";

const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL || "https://auth.clound.io.vn/auth";
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "tms";
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "tms-client";

export async function POST(request: NextRequest) {
  const cookiePrefix = getSessionCookiePrefix();
  const idToken = request.cookies.get(`${cookiePrefix}id_token`)?.value;
  const response = NextResponse.json({ message: "Logged out." });

  response.cookies.set(`${cookiePrefix}access_token`, "", { path: "/", maxAge: 0 });
  response.cookies.set(`${cookiePrefix}refresh_token`, "", { path: "/", maxAge: 0 });
  response.cookies.set(`${cookiePrefix}id_token`, "", { path: "/", maxAge: 0 });
  response.cookies.set(`${cookiePrefix}user_name`, "", { path: "/", maxAge: 0 });
  response.cookies.set(`${cookiePrefix}token_exp`, "", { path: "/", maxAge: 0 });

  const params = new URLSearchParams();
  params.append("client_id", KEYCLOAK_CLIENT_ID);
  params.append("post_logout_redirect_uri", request.nextUrl.origin);
  if (idToken) {
    params.append("id_token_hint", idToken);
  }

  const logoutUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/logout?${params.toString()}`;
  response.headers.set("x-logout-url", logoutUrl);

  return response;
}
