import { NextRequest, NextResponse } from 'next/server';
import { getUserId, buildUpstreamHeaders } from '@/lib/api-utils';

const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

// POST /api/tasks/hierarchy/:id/cascade-complete
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = getUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const response = await fetch(`${TASK_SERVICE_URL}/tasks/hierarchy/${id}/cascade-complete`, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error cascade completing task:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}