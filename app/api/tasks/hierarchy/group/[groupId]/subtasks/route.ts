import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger } from '@/lib/api-utils';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function GET(
  request: NextRequest,
  { params }: { params: { groupId: string } },
) {
  const { groupId } = params;
  const userId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/group/${groupId}/subtasks`;
  const startTime = ApiLogger.request('GET', apiPath, userId);
  try {
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/group-tasks/${groupId}/subtasks`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
    });
    ApiLogger.upstream('GET', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('GET', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('GET', apiPath, err, startTime);
    return NextResponse.json({ error: 'Failed to fetch subtasks' }, { status: 500 });
  }
}