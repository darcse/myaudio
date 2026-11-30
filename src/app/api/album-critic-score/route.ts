import { NextRequest, NextResponse } from 'next/server';
import { runAlbumCriticScore } from '@/lib/albumEnrichment';
import { getCurrentUser } from '@/lib/supabase/server';

export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const albumId = body?.albumId;
    if (!albumId) {
      return NextResponse.json({ error: 'albumId required' }, { status: 400 });
    }

    const idNum =
      typeof albumId === 'number' && Number.isFinite(albumId)
        ? Math.trunc(albumId)
        : parseInt(String(albumId), 10);
    if (!Number.isInteger(idNum)) {
      return NextResponse.json({ error: 'Invalid albumId' }, { status: 400 });
    }

    const result = await runAlbumCriticScore(idNum);
    if (!result.ok) {
      const status = result.error === 'Album not found' ? 404 : 500;
      return NextResponse.json({ error: result.error }, { status });
    }
    if (result.skipped) {
      return NextResponse.json({ skipped: true });
    }

    return NextResponse.json({
      score_critic: result.score_critic,
      score_critic_sources: result.score_critic_sources,
      score_critic_at: result.score_critic_at,
      score_critic_model: result.score_critic_model,
    });
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
