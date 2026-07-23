import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '../../../../../lib/proxyUtils';

const TMS_TASK_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * PATCH /api/tasks/hierarchy/individual-tasks/:id/status
 * Staff updates individual task status (todo ↔ processing only)
 */
export async function PATCH(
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
    const body = await req.json();

    const response = await fetchWithTimeout(
      `${TMS_TASK_URL}/tasks/hierarchy/individual-tasks/${params.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating task status:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}