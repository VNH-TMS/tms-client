import { NextRequest, NextResponse } from 'next/server';

const GROUP_SERVICE_URL =
  process.env.GROUP_SERVICE_URL || 'http://localhost:3020';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const res = await fetch(`${GROUP_SERVICE_URL}/groups/${id}/members`, {
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: 'Failed to fetch group members', details: String(err) },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = request.headers.get('x-user-id') || '';
  try {
    const body = await request.json();
    const res = await fetch(`${GROUP_SERVICE_URL}/groups/${id}/members`, {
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
      { error: 'Failed to add group member', details: String(err) },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const { id } = params;
  const userId = request.headers.get('x-user-id') || '';
  const searchParams = request.nextUrl.searchParams;
  const targetUserId = searchParams.get('userId') || '';
  try {
    const res = await fetch(
      `${GROUP_SERVICE_URL}/groups/${id}/members/${targetUserId}`,
      {
        method: 'DELETE',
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
      { error: 'Failed to remove group member', details: String(err) },
      { status: 500 },
    );
  }
}