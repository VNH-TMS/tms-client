import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, getUsernameFromCookie } from "../../lib/proxyUtils";

export async function GET(request: NextRequest) {
  try {
    const userId = getUserIdFromCookie(request);
    const username = getUsernameFromCookie(request);

    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    return NextResponse.json({
      id: userId,
      username: username || "User",
    });
  } catch (error: any) {
    console.error("[Auth] Error getting current user:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}