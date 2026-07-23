import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

export async function GET(request: NextRequest) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('GET', '/api/groups', userId);
  const searchParams = request.nextUrl.searchParams;
  const queryString = searchParams.toString();
  try {
    const url = `${GROUP_SERVICE_URL}/groups${queryString ? '?' + queryString : ''}`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
    });
    ApiLogger.upstream('GET', url, res.status, Date.now() - upstreamStart);
    const data = await res.json();
    ApiLogger.response('GET', '/api/groups', res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('GET', '/api/groups', err, startTime);
    return NextResponse.json(
      { error: 'Failed to fetch groups' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('POST', '/api/groups', userId);
  try {
    const body = await request.json();
    const url = `${GROUP_SERVICE_URL}/groups`;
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
    ApiLogger.response('POST', '/api/groups', res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('POST', '/api/groups', err, startTime);
    return NextResponse.json(
      { error: 'Failed to create group' },
      { status: 500 },
    );
  }
}