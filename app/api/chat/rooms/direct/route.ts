import { NextRequest, NextResponse } from 'next/server';
import {
  ApiLogger,
  buildUpstreamHeaders,
  getUserId,
} from '@/lib/api-utils';

const CHAT_SERVICE_URL =
  process.env.CHAT_SERVICE_URL || 'http://tms-chat:3050';

/**
 * POST /api/chat/rooms/direct
 * Create or reuse the 1-1 direct room with `targetUserId`.
 * Body: { targetUserId: string, targetUserName?: string }
 */
export async function POST(request: NextRequest) {
  const userId = getUserId(request);
  const route = '/api/chat/rooms/direct';

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const startTime = ApiLogger.request('POST', route, userId);
  const url = `${CHAT_SERVICE_URL}/api/chat/rooms/direct`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: buildUpstreamHeaders(request),
      body: await request.text(),
      cache: 'no-store',
    });

    ApiLogger.upstream('POST', url, response.status, Date.now() - startTime);
    const payload = await response.text();
    ApiLogger.response('POST', route, response.status, startTime);

    return new NextResponse(payload, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'application/json',
      },
    });
  } catch (error) {
    ApiLogger.error('POST', route, error, startTime);
    return NextResponse.json(
      { error: 'Chat service is unavailable' },
      { status: 503 },
    );
  }
}
