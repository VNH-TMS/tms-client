import { NextRequest, NextResponse } from 'next/server';
import { buildUpstreamHeaders } from '@/lib/api-utils';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const groupId = params.id;
    const GROUP_SERVICE_URL = process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

    const response = await fetch(`${GROUP_SERVICE_URL}/groups/${groupId}/invite`, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
    });

    if (!response.ok) {
      const error = await response.text();
      return NextResponse.json(
        { error: 'Failed to generate invite link', details: error },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error generating invite link:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}