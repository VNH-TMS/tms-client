import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '@/lib/proxyUtils';
import { buildUpstreamHeaders } from '@/lib/api-utils';

const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

// POST /api/tasks/proposals - Create a proposal
export async function POST(request: NextRequest) {
  try {
    const userId = getUserIdFromCookie(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const response = await fetchWithTimeout(`${TASK_SERVICE_URL}/tasks/proposals`, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error creating proposal:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}