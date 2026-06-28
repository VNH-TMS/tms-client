import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie, fetchWithTimeout } from "../../../lib/proxyUtils";

const GROUP_API = process.env.NEXT_PUBLIC_GROUP_API_URL || "http://localhost:3020";

// POST /api/groups/:id/join → proxy to tms-group POST /groups/:id/join (self-join)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const response = await fetchWithTimeout(`${GROUP_API}/groups/${id}/join`, {
      method: "POST",
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[GroupProxy] JOIN error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Timeout" : "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
