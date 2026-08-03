import { NextRequest, NextResponse } from 'next/server';
import { getUserId, buildUpstreamHeaders, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * GET /api/invitations - Get all invitations for current user
 */
export async function GET(request: NextRequest) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('GET', '/api/invitations', userId);
  const searchParams = request.nextUrl.searchParams;

  try {
    const includePast = searchParams.get('includePast');
    const url = new URL(
      `${GROUP_SERVICE_URL}/api/v1/users/${userId}/invitations`,
    );
    if (includePast) {
      url.searchParams.set('includePast', includePast);
    }

    const upstreamStart = Date.now();
    const res = await fetch(url.toString(), {
      headers: buildUpstreamHeaders(request),
    });
    ApiLogger.upstream(
      'GET',
      url.toString(),
      res.status,
      Date.now() - upstreamStart,
    );

    const data = await res.json();
    ApiLogger.response('GET', '/api/invitations', res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('GET', '/api/invitations', err, startTime);
    return NextResponse.json(
      { error: 'Failed to fetch invitations' },
      { status: 500 },
    );
  }
}