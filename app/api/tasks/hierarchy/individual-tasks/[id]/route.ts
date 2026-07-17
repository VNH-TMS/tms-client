import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '../../../../lib/proxyUtils';

const TASK_API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3010';

/**
 * DELETE /api/tasks/hierarchy/individual-tasks/:id
 * Delete an individual task
 */
export async function DELETE(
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
      `${TASK_API}/tasks/hierarchy/individual-tasks/${params.id}`,
      {
        method: 'DELETE',
        headers: { 'x-user-id': userId },
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.error('[IndividualTaskProxy] DELETE non-ok response:', response.status, JSON.stringify(error).slice(0, 200));
      return NextResponse.json(error, { status: response.status });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const isTimeout = error instanceof DOMException && error.name === 'AbortError';
    console.error('[IndividualTaskProxy] DELETE error:', isTimeout ? 'TIMEOUT' : error);
    return NextResponse.json(
      { message: isTimeout ? 'Task Service timeout' : 'Không thể kết nối tới Task Service' },
      { status: 502 }
    );
  }
}