import { NextRequest, NextResponse } from 'next/server';
import { getUserId, buildUpstreamHeaders } from '@/lib/api-utils';

const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

// DELETE /api/tasks/hierarchy/:id/soft-delete
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = getUserId(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const response = await fetch(`${TASK_SERVICE_URL}/tasks/hierarchy/${id}/soft-delete`, {
      method: 'DELETE',
      headers: buildUpstreamHeaders(request),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error soft deleting task:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}