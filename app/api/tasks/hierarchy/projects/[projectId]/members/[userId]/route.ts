import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger } from '@/lib/api-utils';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { projectId: string; userId: string } },
) {
  const { projectId, userId: targetUserId } = params;
  const currentUserId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/projects/${projectId}/members/${targetUserId}`;
  const startTime = ApiLogger.request('DELETE', apiPath, currentUserId);
  try {
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/group-tasks/${projectId}/members/${targetUserId}`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'x-user-id': currentUserId },
    });
    ApiLogger.upstream('DELETE', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('DELETE', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('DELETE', apiPath, err, startTime);
    return NextResponse.json({ error: 'Failed to remove project member' }, { status: 500 });
  }
}