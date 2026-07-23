import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger } from '@/lib/api-utils';

const TASK_SERVICE_URL =
  process.env.TASK_SERVICE_URL || 'http://localhost:3010';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/subtasks/${id}/individual-tasks`;
  const startTime = ApiLogger.request('GET', apiPath, userId);
  try {
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/subtasks/${id}/individual-tasks`;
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
    return NextResponse.json({ error: 'Failed to fetch individual tasks' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/subtasks/${id}/individual-tasks`;
  const startTime = ApiLogger.request('POST', apiPath, userId);
  try {
    const body = await request.json();
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify({ ...body, subtaskId: id }),
    });
    ApiLogger.upstream('POST', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('POST', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('POST', apiPath, err, startTime);
    return NextResponse.json({ error: 'Failed to create individual task' }, { status: 500 });
  }
}