import { NextRequest, NextResponse } from 'next/server';
import { analyzeHeadfiSound } from '@/lib/anthropicHeadfi';
import { fetchHeadfiNote } from '@/lib/headfiNotes';
import {
  buildHeadfiSoundAnalysisInput,
  HEADFI_SOUND_ANALYSIS_SELECT,
} from '@/lib/headfiSoundAnalysisInput';
import { headfiHasSoundScores } from '@/lib/headfiSoundScores';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const headfiId =
      typeof body.headfiId === 'number'
        ? body.headfiId
        : parseInt(String(body.headfiId ?? ''), 10);

    if (!Number.isFinite(headfiId)) {
      return NextResponse.json({ error: 'headfiId required' }, { status: 400 });
    }

    const supabase = await createClient();
    const [{ data: row, error: fetchError }, note] = await Promise.all([
      supabase
        .from('headfi')
        .select(HEADFI_SOUND_ANALYSIS_SELECT)
        .eq('id', headfiId)
        .single(),
      fetchHeadfiNote(supabase, headfiId),
    ]);

    if (fetchError || !row) {
      return NextResponse.json({ error: 'Headfi not found' }, { status: 404 });
    }

    if (row.category !== '헤드폰' && row.category !== '이어폰') {
      return NextResponse.json({ error: '헤드폰·이어폰만 분석할 수 있습니다.' }, { status: 400 });
    }

    const scores = buildHeadfiSoundAnalysisInput(row, note?.content ?? null);

    if (!headfiHasSoundScores(scores)) {
      return NextResponse.json({ error: '청음 평가 데이터가 없습니다.' }, { status: 400 });
    }

    const generated = await analyzeHeadfiSound(scores);
    if (!generated.ok) {
      return NextResponse.json({ error: generated.error }, { status: 500 });
    }

    const { error: updateError } = await supabase
      .from('headfi')
      .update({ ai_sound_analysis: generated.analysis })
      .eq('id', headfiId);

    if (updateError) {
      return NextResponse.json({ error: 'Update failed' }, { status: 500 });
    }

    return NextResponse.json({ analysis: generated.analysis });
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
