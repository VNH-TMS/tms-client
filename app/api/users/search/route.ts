import { NextRequest, NextResponse } from 'next/server';
import { getUserId, ApiLogger } from '@/lib/api-utils';

const USER_SERVICE_URL =
  process.env.USER_SERVICE_URL || 'http://localhost:3030';

export async function GET(request: NextRequest) {
  const userId = getUserId(request);
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q') || searchParams.get('query') || '';
  const apiPath = `/api/users/search?q=${query}`;
  const startTime = ApiLogger.request('GET', apiPath, userId);
  try {
    const url = `${USER_SERVICE_URL}/users/search?q=${encodeURIComponent(query)}`;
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
      { error: 'Failed to search users', details: String(err) },
      { status: 500 },
    );
  }
}