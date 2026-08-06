import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '@/lib/proxyUtils';
import { buildUpstreamHeaders } from '@/lib/api-utils';

const TMS_TASK_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * POST /api/tasks/hierarchy/individual-tasks/:id/evidence
 * Upload evidence for a task
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserIdFromCookie(req);
  if (!userId) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Vui lòng đăng nhập lại' },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json(
        { message: 'Không tìm thấy file' },
        { status: 400 }
      );
    }

    // NOTE: Backend TMS-Task does not handle multipart file uploads.
    // It expects a JSON body with { taskId, evidenceUrl }.
    // For now, since we don't have an S3 bucket configured, we will convert the file
    // to a Base64 Data URL, or save it locally. For simplicity in this fix, 
    // we generate a mock URL or base64 to satisfy the backend.
    
    // Let's read the file and convert to base64 data URL
    const buffer = Buffer.from(await (file as Blob).arrayBuffer());
    const mimeType = (file as Blob).type || 'image/jpeg';
    // Create base64 URL - NOTE: in production with large files, use S3/Cloudinary instead
    // But since this is a quick fix to make the flow work, we use base64
    const base64Data = buffer.toString('base64');
    const evidenceUrl = `data:${mimeType};base64,${base64Data}`;

    // Send JSON to backend's actual evidence endpoint
    // Use longer timeout (90s) for large image uploads over slow networks
    const response = await fetchWithTimeout(
      `${TMS_TASK_URL}/tasks/hierarchy/evidence`,
      {
        method: 'POST',
        headers: {
          ...buildUpstreamHeaders(req),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          taskId: params.id,
          evidenceUrl: evidenceUrl,
        }),
      },
      90000 // 90 seconds timeout for large base64 images
    );

    if (!response.ok) {
      let errorMessage = 'Upload failed';
      try {
        const errorData = await response.json();
        errorMessage = errorData.message || JSON.stringify(errorData);
      } catch (e) {
        errorMessage = await response.text() || `Upload failed with status: ${response.status}`;
      }
      return NextResponse.json(
        { message: errorMessage },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error uploading evidence:', error);
    
    // Check if it's a timeout error
    if (error instanceof Error && error.name === 'AbortError') {
      return NextResponse.json(
        { message: 'Upload timeout - vui lòng thử lại với kết nối mạng tốt hơn hoặc ảnh nhỏ hơn' },
        { status: 408 }
      );
    }
    
    return NextResponse.json(
      { message: 'Lỗi khi upload minh chứng - vui lòng thử lại' },
      { status: 500 }
    );
  }
}