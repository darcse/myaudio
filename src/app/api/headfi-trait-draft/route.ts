import { NextRequest, NextResponse } from 'next/server';
import { draftHeadfiTraits } from '@/lib/geminiHeadfiMatchScore';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

const TRAIT_DRAFT_CATEGORIES = new Set(['DAC', 'AMP', 'DAC/AMP', 'DAP', 'Source']);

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

    let brand = typeof body.brand === 'string' ? body.brand.trim() : '';
    let model = typeof body.model === 'string' ? body.model.trim() : '';
    let category = typeof body.category === 'string' ? body.category.trim() : '';
    let chipset =
      typeof body.chipset === 'string' ? body.chipset.trim() : body.chipset == null ? '' : '';
    let ampType =
      typeof body.amp_type === 'string' ? body.amp_type.trim() : body.amp_type == null ? '' : '';

    if (Number.isFinite(headfiId)) {
      const supabase = await createClient();
      const { data: row, error } = await supabase
        .from('headfi')
        .select('id, brand, model, category, chipset, amp_type')
        .eq('id', headfiId)
        .single();
      if (error || !row) {
        return NextResponse.json({ error: '기기를 찾을 수 없습니다.' }, { status: 404 });
      }
      brand = brand || (row.brand ?? '').trim();
      model = model || (row.model ?? '').trim();
      category = category || (row.category ?? '').trim();
      chipset = chipset || (typeof row.chipset === 'string' ? row.chipset.trim() : '');
      ampType = ampType || (typeof row.amp_type === 'string' ? row.amp_type.trim() : '');
    }

    if (!brand || !model) {
      return NextResponse.json({ error: '브랜드와 모델명이 필요합니다.' }, { status: 400 });
    }
    if (!TRAIT_DRAFT_CATEGORIES.has(category)) {
      return NextResponse.json(
        { error: 'DAC·AMP·DAC/AMP·DAP·Source만 성향 초안을 만들 수 있습니다.' },
        { status: 400 },
      );
    }

    const draft = await draftHeadfiTraits({
      brand,
      model,
      category,
      chipset,
      amp_type: ampType,
    });
    if (!draft) {
      return NextResponse.json(
        { error: '성향 초안 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.' },
        { status: 500 },
      );
    }

    return NextResponse.json(draft);
  } catch (error) {
    console.error('headfi-trait-draft error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal error' },
      { status: 500 },
    );
  }
}
