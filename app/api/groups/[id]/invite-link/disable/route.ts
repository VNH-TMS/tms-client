import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders, getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL = process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * POST /api/groups/[id]/invite-link/disable - Disable invite link for group
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('POST', `/api/groups/${params.id}/invite-link/disable`, userId);

  try {
    const groupId = params.id;
    const url = `${GROUP_SERVICE_URL}/groups/${groupId}/invite-link/disable`;
    const upstreamStart = Date.now();
    
    const response = await fetch(url, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
    });

    ApiLogger.upstream('POST', url, response.status, Date.now() - upstreamStart);

    const data = await response.json();
    
    if (!response.ok) {
      ApiLogger.error('POST', `/api/groups/${groupId}/invite-link/disable`, data, startTime);
      return NextResponse.json(data, { status: response.status });
    }

    ApiLogger.response('POST', `/api/groups/${groupId}/invite-link/disable`, response.status, startTime);
    return NextResponse.json(data);
  } catch (error) {
    ApiLogger.error('POST', `/api/groups/${params.id}/invite-link/disable`, error, startTime);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}