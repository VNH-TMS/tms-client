import { NextRequest, NextResponse } from 'next/server';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const res = await fetch(
      `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks/${id}`,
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
      { error: 'Failed to fetch individual task', details: String(err) },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const body = await request.json();
    const res = await fetch(
      `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks/${id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify(body),
      },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to update individual task', details: String(err) },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const res = await fetch(
      `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks/${id}`,
      {
        method: 'DELETE',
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
      { error: 'Failed to delete individual task', details: String(err) },
      { status: 500 },
    );
  }
}