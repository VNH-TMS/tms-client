import { NextRequest, NextResponse } from 'next/server';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function GET(
  request: NextRequest,
  { params }: { params: { groupId: string } },
) {
  const { groupId } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const res = await fetch(
      `${TASK_SERVICE_URL}/tasks/hierarchy/group-tasks/${groupId}/subtasks`,
      {
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
      },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to fetch subtasks', details: String(err) },
      { status: 500 },
    );
  }
}