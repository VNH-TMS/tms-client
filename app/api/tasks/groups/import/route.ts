import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromCookie } from "../../../lib/proxyUtils";

const TASK_API = process.env.TASK_SERVICE_URL || 'http://localhost:3010';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

/**
 * POST /api/tasks/groups/import?currentGroupId=...
 * Proxy → tms-task POST /tasks/groups/import?currentGroupId=...
 * Upload Excel file to actually create tasks (after preview)
 */
export async function POST(request: NextRequest) {
  const userId = getUserIdFromCookie(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Parse multipart form data
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: "File is required" },
        { status: 400 }
      );
    }

    // Check file size at proxy level (before forwarding to backend)
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File quá lớn (${(file.size / 1024 / 1024).toFixed(1)}MB). Tối đa 5MB.` },
        { status: 400 }
      );
    }

    // Forward multipart to backend
    const upstreamForm = new FormData();
    const fileName = (file as File).name || "import.xlsx";
    upstreamForm.append("file", file, fileName);

    // Pass currentGroupId & allowCrossGroup query params to backend
    const params = new URLSearchParams();
    const currentGroupId = request.nextUrl.searchParams.get("currentGroupId");
    const allowCrossGroup = request.nextUrl.searchParams.get("allowCrossGroup");
    if (currentGroupId) params.set("currentGroupId", currentGroupId);
    if (allowCrossGroup) params.set("allowCrossGroup", allowCrossGroup);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const token = request.cookies.get("tms_access_token")?.value;

    const res = await fetch(`${TASK_API}/tasks/groups/import${qs}`, {
      method: "POST",
      headers: {
        "x-user-id": userId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: upstreamForm,
      signal: AbortSignal.timeout(30_000), // 30s timeout for file upload
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    const isTimeout = err instanceof DOMException && err.name === "AbortError";
    console.error("[ImportProxy] POST import error:", isTimeout ? "TIMEOUT" : err);
    return NextResponse.json(
      { error: isTimeout ? "Timeout — file quá lớn hoặc server bận" : "Không thể kết nối tới Task Service" },
      { status: 502 }
    );
  }
}
