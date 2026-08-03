import { NextRequest, NextResponse } from 'next/server';
import { getUserId, buildUpstreamHeaders, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * POST /api/invitations/[id]/reject - Reject group invitation
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const userId = getUserId(request);
  const invitationId = params.id;
  const startTime = ApiLogger.request(
    'POST',
    `/api/invitations/${invitationId}/reject`,
    userId,
  );

  try {
    const url = `${GROUP_SERVICE_URL}/api/v1/invitations/${invitationId}/reject`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
    });
    ApiLogger.upstream(
      'POST',
      url,
      res.status,
      Date.now() - upstreamStart,
    );

    const data = await res.json();
    ApiLogger.response(
      'POST',
      `/api/invitations/${invitationId}/reject`,
      res.status,
      startTime,
    );
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error(
      'POST',
      `/api/invitations/${invitationId}/reject`,
      err,
      startTime,
    );
    return NextResponse.json(
      { error: 'Failed to reject invitation' },
      { status: 500 },
    );
  }
}