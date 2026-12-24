import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger, buildUpstreamHeaders } from '@/lib/api-utils';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function GET(
  request: NextRequest,
  { params }: { params: { projectId: string } },
) {
  const { projectId } = params;
  const userId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/projects/${projectId}/stats`;
  const startTime = ApiLogger.request('GET', apiPath, userId);
  try {
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/group-tasks/${projectId}/stats`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      headers: buildUpstreamHeaders(request),
      cache: 'no-store',
    });
    ApiLogger.upstream('GET', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('GET', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('GET', apiPath, err, startTime);
    return NextResponse.json({ error: 'Failed to fetch project statistics' }, { status: 500 });
  }
}
