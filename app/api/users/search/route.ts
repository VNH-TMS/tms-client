import { NextRequest, NextResponse } from 'next/server';

const USER_SERVICE_URL =
  process.env.USER_SERVICE_URL || 'http://localhost:3030';

export async function GET(request: NextRequest) {
  const userId = request.headers.get('x-user-id') || '';
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q') || searchParams.get('query') || '';
  try {
    const res = await fetch(
      `${USER_SERVICE_URL}/users/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
      },
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to search users', details: String(err) },
      { status: 500 },
    );
  }
}