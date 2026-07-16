import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '../../../../lib/proxyUtils';

const TASK_API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3010';

/**
 * DELETE /api/tasks/hierarchy/subtasks/:id
 * Delete a subtask (project)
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
      `${TASK_API}/tasks/hierarchy/subtasks/${params.id}`,
      {
        method: 'DELETE',
        headers: { 'x-user-id': userId },
      }
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return NextResponse.json(error, { status: response.status });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting subtask:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/tasks/hierarchy/subtasks/:id
 * Update a subtask (project) title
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
      `${TASK_API}/tasks/hierarchy/subtasks/${params.id}`,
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
      const error = await response.json().catch(() => ({}));
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error updating subtask:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}