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

// GET /api/groups/:id → proxy to tms-group GET /groups/:id
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const response = await fetch(`${GROUP_API}/groups/${id}`, {
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[GroupProxy] GET/:id error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}

// PATCH /api/groups/:id → proxy to tms-group PATCH /groups/:id
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await request.json();
    const response = await fetch(`${GROUP_API}/groups/${id}`, {
      method: "PATCH",
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[GroupProxy] PATCH/:id error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}

// DELETE /api/groups/:id → proxy to tms-group DELETE /groups/:id
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const response = await fetch(`${GROUP_API}/groups/${id}`, {
      method: "DELETE",
      headers: {
        "x-user-id": userId,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (err) {
    console.error("[GroupProxy] DELETE/:id error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Group Service" },
      { status: 502 }
    );
  }
}
