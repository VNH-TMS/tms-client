import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders, getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL = process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * POST /api/groups/[id]/invite - Send group invitation
 * This is a convenience endpoint that proxies to the invitation service
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('POST', `/api/groups/${params.id}/invite`, userId);

  try {
    const groupId = params.id;
    const body = await request.json();
    const { inviteeId, inviteeName, message } = body;

    if (!inviteeId || !inviteeName) {
      return NextResponse.json(
        { error: 'Missing required fields: inviteeId, inviteeName' },
        { status: 400 }
      );
    }

    const url = `${GROUP_SERVICE_URL}/api/v1/groups/${groupId}/invitations`;
    const upstreamStart = Date.now();
    
    const response = await fetch(url, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
      body: JSON.stringify({ inviteeId, inviteeName, message }),
    });

    ApiLogger.upstream('POST', url, response.status, Date.now() - upstreamStart);

    const data = await response.json();
    
    if (!response.ok) {
      ApiLogger.error('POST', `/api/groups/${groupId}/invite`, data, startTime);
      return NextResponse.json(data, { status: response.status });
    }

    ApiLogger.response('POST', `/api/groups/${groupId}/invite`, response.status, startTime);
    return NextResponse.json(data);
  } catch (error) {
    ApiLogger.error('POST', `/api/groups/${params.id}/invite`, error, startTime);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
