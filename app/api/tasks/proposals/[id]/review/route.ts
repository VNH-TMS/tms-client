import { NextRequest, NextResponse } from 'next/server';

const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3003';

// POST /api/tasks/proposals/:id/review - Review (approve/reject) a proposal
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const response = await fetch(`${TASK_SERVICE_URL}/tasks/proposals/${id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error reviewing proposal:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}