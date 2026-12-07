import { NextRequest, NextResponse } from 'next/server';
import { deleteById, stripIp, updateProofUrl } from '@/lib/leaderboard';
import { isSpecificVideoUrl, VIDEO_HOSTS_LABEL } from '@/lib/video-host';

export const dynamic = 'force-dynamic';

/**
 * Admin-only leaderboard maintenance. Every request needs the
 * x-admin-token header to match ADMIN_TOKEN; without ADMIN_TOKEN set the
 * route answers 404.
 *
 *   DELETE  { id }            removes a submission from either board
 *   PATCH   { id, proofUrl }  replaces a submission's video link, keeping its
 *                             time, rank and submission date
 */

/** Returns an error response, or null when the request is authorized. */
function checkAdmin(request: NextRequest): NextResponse | null {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  const provided = request.headers.get('x-admin-token');
  if (provided !== expected) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  return null;
}

async function readBody(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function DELETE(request: NextRequest) {
  const denied = checkAdmin(request);
  if (denied) return denied;

  const body = await readBody(request);
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const id = body.id;
  if (typeof id !== 'string' || id.length === 0) {
    return NextResponse.json({ error: 'Missing id.' }, { status: 400 });
  }

  const deleted = await deleteById(id);
  return NextResponse.json({ deleted });
}

export async function PATCH(request: NextRequest) {
  const denied = checkAdmin(request);
  if (denied) return denied;

  const body = await readBody(request);
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const id = body.id;
  if (typeof id !== 'string' || id.length === 0) {
    return NextResponse.json({ error: 'Missing id.' }, { status: 400 });
  }
  // Same rules as a player's submission.
  const proofUrl = typeof body.proofUrl === 'string' ? body.proofUrl.trim() : '';
  if (proofUrl.length < 8 || proofUrl.length > 300) {
    return NextResponse.json({ error: 'proofUrl must be 8–300 characters.' }, { status: 400 });
  }
  if (!isSpecificVideoUrl(proofUrl)) {
    return NextResponse.json(
      { error: `proofUrl must point to a specific video on ${VIDEO_HOSTS_LABEL}.` },
      { status: 400 },
    );
  }

  const result = await updateProofUrl(id, proofUrl);
  if (!result) {
    return NextResponse.json({ updated: false, error: 'No submission with that id.' }, { status: 404 });
  }
  return NextResponse.json({
    updated: true,
    difficulty: result.difficulty,
    previousProofUrl: result.previousProofUrl,
    entry: stripIp(result.entry),
  });
}
