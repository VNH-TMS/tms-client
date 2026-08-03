import { NextRequest, NextResponse } from 'next/server';
import { getUserId, buildUpstreamHeaders, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * POST /api/invitations/send - Send group invitation
 * Body: { groupId, inviteeId, inviteeName, message? }
 */
export async function POST(request: NextRequest) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('POST', '/api/invitations/send', userId);

  try {
    const body = await request.json();
    const { groupId, inviteeId, inviteeName, message } = body;

    if (!groupId || !inviteeId || !inviteeName) {
      return NextResponse.json(
        { error: 'Missing required fields: groupId, inviteeId, inviteeName' },
        { status: 400 },
      );
    }

    const url = `${GROUP_SERVICE_URL}/api/v1/groups/${groupId}/invitations`;
    const upstreamStart = Date.now();
    const res = await fetch(url, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
      body: JSON.stringify({ inviteeId, inviteeName, message }),
    });
    ApiLogger.upstream(
      'POST',
      url,
      res.status,
      Date.now() - upstreamStart,
    );

    const data = await res.json();
    ApiLogger.response('POST', '/api/invitations/send', res.status, startTime);
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    ApiLogger.error('POST', '/api/invitations/send', err, startTime);
    return NextResponse.json(
      { error: 'Failed to send invitation' },
      { status: 500 },
    );
  }
}