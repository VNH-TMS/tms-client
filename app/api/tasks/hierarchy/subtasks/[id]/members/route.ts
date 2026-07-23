import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '../../../../../lib/proxyUtils';

const TMS_TASK_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

/**
 * GET /api/tasks/hierarchy/subtasks/:id/members
 * Get all staff members for a subtask
 */
export async function GET(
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
      `${TMS_TASK_URL}/tasks/hierarchy/subtasks/${params.id}/members`,
      {
        method: 'GET',
        headers: {
          'x-user-id': userId,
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
    console.error('Error fetching subtask members:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/tasks/hierarchy/subtasks/:id/members
 * Add staff to subtask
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
    const body = await req.json();

    const response = await fetchWithTimeout(
      `${TMS_TASK_URL}/tasks/hierarchy/subtasks/${params.id}/members`,
      {
        method: 'POST',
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
    console.error('Error adding staff to subtask:', error);
    return NextResponse.json(
      { message: 'Internal server error' },
      { status: 500 }
    );
  }
}