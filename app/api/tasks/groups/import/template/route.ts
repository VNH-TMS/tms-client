import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie } from "../../../../lib/proxyUtils";

const TASK_API = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * GET /api/tasks/groups/import/template
 * Proxy → tms-task GET /tasks/groups/import/template
 * Returns Excel template file (.xlsx) for bulk import
 */
export async function GET(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const token = request.cookies.get("tms_access_token")?.value;
    const res = await fetch(`${TASK_API}/tasks/groups/import/template`, {
      headers: {
        "x-user-id": userId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        { error: text || "Failed to download template" },
        { status: res.status }
      );
    }

    // Stream the Excel file back to client
    const blob = await res.blob();
    return new NextResponse(blob, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="import-tasks-template.xlsx"',
      },
    });
  } catch (err) {
    console.error("[ImportProxy] GET template error:", err);
    return NextResponse.json(
      { error: "Không thể kết nối tới Task Service" },
      { status: 502 }
    );
  }
}
