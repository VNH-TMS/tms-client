import { NextRequest, NextResponse } from 'next/server';
import {
  ApiLogger,
  buildUpstreamHeaders,
  getUserId,
} from '@/lib/api-utils';

const NOTIFICATION_SERVICE_URL =
  process.env.NOTIFICATION_SERVICE_URL || 'http://tms-notification:3040';

// Allowed notification & Web Push endpoints
const NOTIF_PATH =
  /^\/(?:list|unread-count|mark-read|mark-all-read|push\/vapid-public-key|push\/subscribe|push\/unsubscribe)$/;

function targetPath(path: string[] | undefined): string | null {
  const value = `/${(path || []).join('/')}`;
  return NOTIF_PATH.test(value) ? value : null;
}

async function proxy(request: NextRequest, method: 'GET' | 'POST' | 'PATCH') {
  const userId = getUserId(request);
  const path = targetPath(
    request.nextUrl.pathname
      .replace(/^\/api\/notifications/, '')
      .split('/')
      .filter(Boolean),
  );

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!path) {
    return NextResponse.json({ error: 'Unsupported notification endpoint' }, { status: 404 });
  }

  const route = `/api/notifications${path}`;
  const startTime = ApiLogger.request(method, route, userId);
  const query = request.nextUrl.searchParams.toString();
  const url = `${NOTIFICATION_SERVICE_URL}/notifications${path}${query ? `?${query}` : ''}`;

  try {
    const response = await fetch(url, {
      method,
      headers: buildUpstreamHeaders(request),
      ...(method !== 'GET' ? { body: await request.text() } : {}),
      cache: 'no-store',
    });

    ApiLogger.upstream(method, url, response.status, Date.now() - startTime);
    const payload = await response.text();
    ApiLogger.response(method, route, response.status, startTime);

    return new NextResponse(payload, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') || 'application/json',
      },
    });
  } catch (error) {
    ApiLogger.error(method, route, error, startTime);
    return NextResponse.json(
      { error: 'Notification service is unavailable' },
      { status: 503 },
    );
  }
}

export async function GET(request: NextRequest) {
  return proxy(request, 'GET');
}

export async function POST(request: NextRequest) {
  return proxy(request, 'POST');
}

export async function PATCH(request: NextRequest) {
  return proxy(request, 'PATCH');
}