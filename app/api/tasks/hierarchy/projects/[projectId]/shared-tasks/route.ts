import { NextRequest, NextResponse } from 'next/server';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function GET(
  request: NextRequest,
  { params }: { params: { projectId: string } },
) {
  const { projectId } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const res = await fetch(
      `${TASK_SERVICE_URL}/tasks/hierarchy/group-tasks/${projectId}/subtasks`,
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
      { error: 'Failed to fetch shared tasks', details: String(err) },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { projectId: string } },
) {
  const { projectId } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const body = await request.json();
    const res = await fetch(`${TASK_SERVICE_URL}/tasks/hierarchy/subtasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify({ ...body, groupTaskId: projectId }),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to create shared task', details: String(err) },
      { status: 500 },
    );
  }
}