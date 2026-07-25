import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '../../../../../lib/proxyUtils';
import { buildUpstreamHeaders } from '@/lib/api-utils';

const TMS_TASK_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * POST /api/tasks/hierarchy/individual-tasks/:id/submit
 * Staff submits individual task for approval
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
    const response = await fetchWithTimeout(
      `${TMS_TASK_URL}/tasks/hierarchy/individual-tasks/${params.id}/submit`,
      {
        method: 'POST',
        headers: buildUpstreamHeaders(req),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error submitting task for approval:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}