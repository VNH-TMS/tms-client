import { NextRequest, NextResponse } from 'next/server';
import {
  ApiLogger,
  buildUpstreamHeaders,
  getUserId,
} from '@/lib/api-utils';

const CHAT_SERVICE_URL =
  process.env.CHAT_SERVICE_URL || 'http://tms-chat:3050';

// Chat proxy paths: rooms, socket-ticket, messages, read, mute, and encrypted attachments
const CHAT_PATH =
  /^\/(?:rooms|socket-ticket|attachments)(?:\/[A-Za-z0-9_-]+(?:\/(?:messages|read|mute|attachments))?)?$/;

function targetPath(path: string[] | undefined): string | null {
  const value = `/${(path || []).join('/')}`;
  return CHAT_PATH.test(value) ? value : null;
}

async function proxy(request: NextRequest, method: 'GET' | 'POST') {
  const userId = getUserId(request);
  const path = targetPath(
    request.nextUrl.pathname
      .replace(/^\/api\/chat/, '')
      .split('/')
      .filter(Boolean),
  );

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

  const isMultipartUpload =
    method === 'POST' && /^\/rooms\/[A-Za-z0-9_-]+\/attachments$/.test(path);
  const isAttachmentDownload =
    method === 'GET' && /^\/attachments\/[A-Za-z0-9_-]+$/.test(path);

  try {
    const upstreamHeaders = buildUpstreamHeaders(request);
    if (isMultipartUpload) {
      const contentType = request.headers.get('content-type');
      const contentLength = request.headers.get('content-length') || 'unknown';
      console.log(`[ChatUploadProxy] contentType="${contentType || ''}" contentLength=${contentLength}`);
      if (contentType) {
        upstreamHeaders['Content-Type'] = contentType;
      } else {
        delete upstreamHeaders['Content-Type'];
      }
    }

    const body =
      method === 'POST'
        ? isMultipartUpload
          ? await request.arrayBuffer()
          : await request.text()
        : undefined;

    const response = await fetch(url, {
      method,
      headers: upstreamHeaders,
      ...(body !== undefined ? { body } : {}),
      cache: 'no-store',
    });

    ApiLogger.upstream(method, url, response.status, Date.now() - startTime);

    if (isAttachmentDownload && response.ok) {
      const bytes = await response.arrayBuffer();
      const headers: Record<string, string> = {
        'Content-Type': response.headers.get('content-type') || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': response.headers.get('cache-control') || 'private, max-age=86400',
      };
      const disp = response.headers.get('content-disposition');
      if (disp) headers['Content-Disposition'] = disp;
      ApiLogger.response(method, route, response.status, startTime);
      return new NextResponse(bytes, { status: response.status, headers });
    }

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
