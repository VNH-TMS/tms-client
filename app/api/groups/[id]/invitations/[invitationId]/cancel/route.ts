import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders, getUserId, ApiLogger } from '@/lib/api-utils';

const GROUP_SERVICE_URL = process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

/**
 * DELETE /api/groups/[id]/invitations/[invitationId]/cancel - Cancel a sent invitation
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; invitationId: string } }
) {
  const userId = getUserId(request);
  const startTime = ApiLogger.request('DELETE', `/api/groups/${params.id}/invitations/${params.invitationId}/cancel`, userId);

  try {
    const url = `${GROUP_SERVICE_URL}/api/v1/invitations/${params.invitationId}`;
    const upstreamStart = Date.now();

    const response = await fetch(url, {
      method: 'DELETE',
      headers: buildUpstreamHeaders(request),
    });

    ApiLogger.upstream('DELETE', url, response.status, Date.now() - upstreamStart);

    const data = await response.json();

    if (!response.ok) {
      ApiLogger.error('DELETE', `/api/groups/${params.id}/invitations/${params.invitationId}/cancel`, data, startTime);
      return NextResponse.json(data, { status: response.status });
    }

    ApiLogger.response('DELETE', `/api/groups/${params.id}/invitations/${params.invitationId}/cancel`, response.status, startTime);
    return NextResponse.json(data);
  } catch (error) {
    ApiLogger.error('DELETE', `/api/groups/${params.id}/invitations/${params.invitationId}/cancel`, error, startTime);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}