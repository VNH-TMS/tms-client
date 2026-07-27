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

    // Forward the formData to backend
    // Get headers but REMOVE content-type so fetch can set the correct boundary for multipart/form-data
    const upstreamHeaders = buildUpstreamHeaders(req);
    const headers = new Headers(upstreamHeaders);
    headers.delete('content-type');
    
    // Convert Headers to plain object for fetch API
    const headersObj: Record<string, string> = {};
    headers.forEach((value, key) => {
      headersObj[key] = value;
    });

    const response = await fetchWithTimeout(
      `${TMS_TASK_URL}/tasks/hierarchy/individual-tasks/${params.id}/evidence`,
      {
        method: 'POST',
        headers: headersObj,
        body: formData, // passing the FormData directly
      }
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
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}