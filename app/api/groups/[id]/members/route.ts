import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const apiPath = `/api/groups/${id}/members`;
  const startTime = ApiLogger.request('GET', apiPath, userId);
  try {
    const url = `${GROUP_SERVICE_URL}/groups/${id}/members`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
    });
    ApiLogger.upstream('GET', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('GET', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('GET', apiPath, err, startTime);
    return NextResponse.json(
      { error: 'Failed to fetch group members' },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const apiPath = `/api/groups/${id}/members`;
  const startTime = ApiLogger.request('POST', apiPath, userId);
  try {
    const body = await request.json();
    const url = `${GROUP_SERVICE_URL}/groups/${id}/members`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify(body),
    });
    ApiLogger.upstream('POST', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('POST', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('POST', apiPath, err, startTime);
    return NextResponse.json(
      { error: 'Failed to add group member' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = getUserId(request);
  const searchParams = request.nextUrl.searchParams;
  const targetUserId = searchParams.get('userId') || '';
  const apiPath = `/api/groups/${id}/members`;
  const startTime = ApiLogger.request('DELETE', apiPath, userId);
  try {
    const url = `${GROUP_SERVICE_URL}/groups/${id}/members/${targetUserId}`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
    });
    ApiLogger.upstream('DELETE', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('DELETE', apiPath, res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('DELETE', apiPath, err, startTime);
    return NextResponse.json(
      { error: 'Failed to remove group member' },
      { status: 500 },
    );
  }
}