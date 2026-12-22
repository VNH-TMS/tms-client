import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders, getUserId } from '@/lib/api-utils';

const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

// GET /api/tasks/proposals/group/:groupId - Get proposals for a group
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const userId = getUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { groupId } = await params;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    let url = `${TASK_SERVICE_URL}/tasks/proposals/group/${groupId}`;
    if (status) url += `?status=${encodeURIComponent(status)}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: buildUpstreamHeaders(request),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error fetching proposals:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}