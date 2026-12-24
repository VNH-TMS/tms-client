import { NextRequest, NextResponse } from "next/server";
import { buildUpstreamHeaders, getUserId, ApiLogger } from "@/lib/api-utils";

const GROUP_API = process.env.GROUP_SERVICE_URL || "http://localhost:3020";

// POST /api/groups/:id/join → proxy to tms-group POST /groups/:id/join (join via invite link token)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  const userId = getUserId(request);
  const { id } = await params;
  const startTime = ApiLogger.request("POST", `/api/groups/${id}/join`, userId);

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const token =
      (typeof body?.token === "string" ? body.token : "") ||
      request.nextUrl.searchParams.get("token") ||
      "";

    const upstreamUrl = `${GROUP_API}/groups/${id}/join`;
    const upstreamStart = Date.now();
    const response = await fetch(upstreamUrl, {
      method: "POST",
      headers: buildUpstreamHeaders(request),
      body: JSON.stringify({ token }),
      cache: "no-store",
    });

    ApiLogger.upstream("POST", upstreamUrl, response.status, Date.now() - upstreamStart);
    const data = await response.json().catch(() => ({}));
    ApiLogger.response("POST", `/api/groups/${id}/join`, response.status, startTime);
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    ApiLogger.error("POST", `/api/groups/${id}/join`, err, startTime);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
