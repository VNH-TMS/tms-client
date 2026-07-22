import { NextRequest, NextResponse } from 'next/server';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

export async function GET(request: NextRequest) {
  const userId = request.headers.get('x-user-id') || '';
  const searchParams = request.nextUrl.searchParams;
  const queryString = searchParams.toString();
  try {
    const url = `${GROUP_SERVICE_URL}/groups${queryString ? '?' + queryString : ''}`;
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to fetch groups', details: String(err) },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const userId = request.headers.get('x-user-id') || '';
  try {
    const body = await request.json();
    const res = await fetch(`${GROUP_SERVICE_URL}/groups`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to create group', details: String(err) },
      { status: 500 },
    );
  }
}