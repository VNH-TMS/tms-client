import { NextRequest, NextResponse } from 'next/server';
import {
  ApiLogger,
  buildUpstreamHeaders,
  getUserId,
} from '@/lib/api-utils';

const CHAT_SERVICE_URL =
  process.env.CHAT_SERVICE_URL || 'http://tms-chat:3050';

// Chat proxy paths: rooms, socket-ticket, messages, and read (for read receipts)
const CHAT_PATH = /^\/(?:rooms|socket-ticket)(?:\/[A-Za-z0-9_-]+(?:\/(?:messages|read))?)?$/;
const CHAT_PATH_VERSION = '1.0.1'; // Force rebuild

function targetPath(path: string[] | undefined): string | null {
  const value = `/${(path || []).join('/')}`;
  return CHAT_PATH.test(value) ? value : null;
}

async function proxy(request: NextRequest, method: 'GET' | 'POST') {
  const userId = getUserId(request);
  const path = targetPath(request.nextUrl.pathname
    .replace(/^\/api\/chat/, '')
    .split('/')
    .filter(Boolean));

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!path) {
    return NextResponse.json({ error: 'Unsupported chat endpoint' }, { status: 404 });
  }

  const route = `/api/chat${path}`;
  const startTime = ApiLogger.request(method, route, userId);
  const query = request.nextUrl.searchParams.toString();
  const url = `${CHAT_SERVICE_URL}/api/chat${path}${query ? `?${query}` : ''}`;

  try {
    const response = await fetch(url, {
      method,
      headers: buildUpstreamHeaders(request),
      ...(method === 'POST' ? { body: await request.text() } : {}),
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
      { error: 'Chat service is unavailable' },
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