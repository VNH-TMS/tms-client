import { NextRequest, NextResponse } from 'next/server';
import { getUserIdFromCookie, fetchWithTimeout } from '@/lib/proxyUtils';
import { buildUpstreamHeaders } from '@/lib/api-utils';

const TASK_SERVICE_URL = process.env.TASK_SERVICE_URL || 'http://localhost:3010';

// POST /api/tasks/proposals/:id/review - Review (approve/reject) a proposal
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = getUserIdFromCookie(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const response = await fetchWithTimeout(`${TASK_SERVICE_URL}/tasks/proposals/${id}/review`, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error reviewing proposal:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}