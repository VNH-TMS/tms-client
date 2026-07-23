import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '../../../../../../lib/proxyUtils';

const TMS_TASK_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * DELETE /api/tasks/hierarchy/subtasks/:id/members/:userId
 * Remove staff from subtask
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; userId: string } }
) {
  const currentUserId = getUserIdFromCookie(req);
  if (!currentUserId) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Vui lòng đăng nhập lại' },
      { status: 401 }
    );
  }

  try {
    const response = await fetchWithTimeout(
      `${TMS_TASK_URL}/tasks/hierarchy/subtasks/${params.id}/members/${params.userId}`,
      {
        method: 'DELETE',
        headers: {
          'x-user-id': currentUserId,
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error removing staff from subtask:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}