import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders, getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL = process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * POST /api/invitations/[id]/reject-by-leader - Reject a pending invitation (for leaders)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('POST', `/api/invitations/${params.id}/reject-by-leader`, userId);

  try {
    const invitationId = params.id;
    const url = `${GROUP_SERVICE_URL}/api/v1/invitations/${invitationId}/reject-by-leader`;
    const upstreamStart = Date.now();
    
    const response = await fetch(url, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
    });

    ApiLogger.upstream('POST', url, response.status, Date.now() - upstreamStart);

    const data = await response.json();
    
    if (!response.ok) {
      ApiLogger.error('POST', `/api/invitations/${invitationId}/reject-by-leader`, data, startTime);
      return NextResponse.json(data, { status: response.status });
    }

    ApiLogger.response('POST', `/api/invitations/${invitationId}/reject-by-leader`, response.status, startTime);
    return NextResponse.json(data);
  } catch (error) {
    ApiLogger.error('POST', `/api/invitations/${params.id}/reject-by-leader`, error, startTime);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}