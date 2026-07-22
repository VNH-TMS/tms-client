import { NextRequest, NextResponse } from 'next/server';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { projectId: string; userId: string } },
) {
  const { projectId, userId: targetUserId } = params;
  const requesterId = request.headers.get('x-user-id') || '';
  try {
    const res = await fetch(
      `${TASK_SERVICE_URL}/tasks/hierarchy/group-tasks/${projectId}/members/${targetUserId}`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': requesterId,
        },
      },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to remove project member', details: String(err) },
      { status: 500 },
    );
  }
}