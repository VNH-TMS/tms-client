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
  const apiPath = `/api/tasks/hierarchy/individual-tasks/${id}`;
  const startTime = ApiLogger.request('GET', apiPath, userId);
  try {
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks/${id}`;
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
    return NextResponse.json({ error: 'Failed to fetch individual task' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/individual-tasks/${id}`;
  const startTime = ApiLogger.request('PATCH', apiPath, userId);
  try {
    const body = await request.json();
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks/${id}`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
      body: JSON.stringify(body),
    });
    ApiLogger.upstream('PATCH', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('PATCH', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('PATCH', apiPath, err, startTime);
    return NextResponse.json({ error: 'Failed to update individual task' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const apiPath = `/api/tasks/hierarchy/individual-tasks/${id}`;
  const startTime = ApiLogger.request('DELETE', apiPath, userId);
  try {
    const url = `${TASK_SERVICE_URL}/tasks/hierarchy/individual-tasks/${id}`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', 'x-user-id': userId },
    });
    ApiLogger.upstream('DELETE', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('DELETE', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('DELETE', apiPath, err, startTime);
    return NextResponse.json({ error: 'Failed to delete individual task' }, { status: 500 });
  }
}