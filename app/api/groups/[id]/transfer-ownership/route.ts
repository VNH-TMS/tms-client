import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const GROUP_API = process.env.GROUP_SERVICE_URL || "http://localhost:3020";

// POST /api/groups/:id/transfer-ownership → proxy to tms-group POST /groups/:id/transfer-ownership
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const currentUserId = getUserIdFromCookie(request);
  if (!currentUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const response = await fetchWithTimeout(
      `${GROUP_API}/groups/${id}/transfer-ownership`,
      {
        method: "POST",
        headers: {
          "x-user-id": currentUserId,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );

    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] POST transfer-ownership error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 },
    );
  }
}
