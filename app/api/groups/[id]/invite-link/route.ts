import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders, getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL = process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * GET /api/groups/[id]/invite-link - Get invite link info for group
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('GET', `/api/groups/${params.id}/invite-link`, userId);

  try {
    const groupId = params.id;
    const url = `${GROUP_SERVICE_URL}/groups/${groupId}/invite-link`;
    const upstreamStart = Date.now();
    
    const response = await fetch(url, {
      method: 'GET',
      headers: buildUpstreamHeaders(request),
    });

    ApiLogger.upstream('GET', url, response.status, Date.now() - upstreamStart);

    const data = await response.json();
    
    if (!response.ok) {
      ApiLogger.error('GET', `/api/groups/${groupId}/invite-link`, data, startTime);
      return NextResponse.json(data, { status: response.status });
    }

    ApiLogger.response('GET', `/api/groups/${groupId}/invite-link`, response.status, startTime);
    return NextResponse.json(data);
  } catch (error) {
    ApiLogger.error('GET', `/api/groups/${params.id}/invite-link`, error, startTime);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}