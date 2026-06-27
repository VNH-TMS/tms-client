import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../../lib/proxyUtils";

const GROUP_API = process.env.NEXT_PUBLIC_GROUP_API_URL || "http://localhost:3020";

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
    const response = await fetchWithTimeout(
      `${GROUP_API}/groups/${id}/members/${targetUserId}`,
      {
        method: "DELETE",
        headers: {
          "x-user-id": currentUserId,
          "Content-Type": "application/json",
        },
      }
    );

    if (response.status === 204) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] DELETE member error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
