import { NextRequest, NextResponse } from "next/server";

const GROUP_API = process.env.NEXT_PUBLIC_GROUP_API_URL || "http://localhost:3020";

function getUserIdFromCookie(request: NextRequest): string | null {
  const tokenNames = ["tms_id_token", "tms_access_token"];

  for (const name of tokenNames) {
    const token = request.cookies.get(name)?.value;
    if (!token) continue;

    try {
      const parts = token.split(".");
      if (parts.length >= 2) {
        const base64 = parts[1]!.replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(Buffer.from(base64, "base64").toString());
        const userId = payload.sub || payload.user_id;
        if (userId) return userId;
      }
    } catch (err) {
      console.warn(`[GroupProxy] Failed to parse token:`, err);
    }
  }

  return null;
}

// DELETE /api/groups/:id/members/:userId → proxy to tms-group DELETE /groups/:id/members/:userId
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const currentUserId = getUserIdFromCookie(request);
  if (!currentUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, userId: targetUserId } = await params;

  try {
    const response = await fetch(
      `${GROUP_API}/groups/${id}/members/${targetUserId}`,
      {
        method: "DELETE",
        headers: {
          "x-user-id": currentUserId,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[GroupProxy] DELETE member error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
