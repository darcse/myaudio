import { NextRequest, NextResponse } from 'next/server';
import {
  comboMatchesTargetCategory,
  formatComboConnectionParts,
  formatComboPromptChainLabel,
  isMatchExcludedCombo,
  isOwnedHeadfi,
} from '@/app/headfi/headfiComboUtils';
import type { Headfi, HeadfiCombo } from '@/app/headfi/types';
import { recommendHeadfiAlbumMatch } from '@/lib/gemini';
import {
  parseFrInterpretationSummary,
  selectAlbumsForHeadfiMatch,
} from '@/lib/headfiAlbumMatch';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { fetchAllRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';

const WIRED_CATEGORIES = new Set(['헤드폰', '이어폰']);

type ComboGearRow = Pick<
  Headfi,
  'id' | 'brand' | 'model' | 'category' | 'amp_type' | 'output_impedance' | 'status2'
>;

function deviceName(brand: string | null, model: string | null): string {
  return `${brand ?? ''} ${model ?? ''}`.trim() || '-';
}

function formatOutputImpedance(value: number | null | undefined): string {
  if (value != null && Number.isFinite(Number(value))) {
    return `${value} Ω`;
  }
  return '-';
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const comboId = typeof body.comboId === 'string' ? body.comboId.trim() : '';
    const headphoneId =
      typeof body.headphoneId === 'number'
        ? body.headphoneId
        : parseInt(String(body.headphoneId ?? ''), 10);

    if (!comboId || !Number.isFinite(headphoneId)) {
      return NextResponse.json({ error: 'comboId and headphoneId required' }, { status: 400 });
    }

    const supabase = await createClient();

    const [comboRes, hpRes, albumsRes] = await Promise.all([
      supabase
        .from('headfi_combos')
        .select(
          'id, source_id, select1_id, select2_id, source_media, source_link, device_link, is_matching, is_matching_earphone, deleted_at',
        )
        .eq('id', comboId)
        .is('deleted_at', null)
        .maybeSingle(),
      supabase
        .from('headfi')
        .select(
          'id, brand, model, category, fr_interpretation, recommended_genres, status2, trait_warmth, trait_brightness',
        )
        .eq('id', headphoneId)
        .single(),
      fetchAllRows<{
        id: number;
        artist: string | null;
        genre1: string | null;
        genre2: string | null;
        audio_tags: string[] | null;
      }>(({ countExact }) =>
        supabase
          .from('album')
          .select('id, artist, genre1, genre2, audio_tags', selectCountOptions(countExact)),
      ),
    ]);

    if (comboRes.error) {
      return NextResponse.json({ error: comboRes.error.message }, { status: 500 });
    }
    if (!comboRes.data) {
      return NextResponse.json({ error: 'Combo not found' }, { status: 404 });
    }
    if (hpRes.error || !hpRes.data) {
      return NextResponse.json({ error: 'Headphone not found' }, { status: 404 });
    }
    if (albumsRes.error) {
      return NextResponse.json({ error: albumsRes.error.message }, { status: 500 });
    }

    const combo = comboRes.data as HeadfiCombo;
    const gearIds = [combo.source_id, combo.select1_id, combo.select2_id].filter(
      (id): id is number => id != null,
    );

    let gearRows: ComboGearRow[] = [];
    if (gearIds.length > 0) {
      const gearRes = await supabase
        .from('headfi')
        .select('id, brand, model, category, amp_type, output_impedance, status2')
        .in('id', gearIds);
      if (gearRes.error) {
        return NextResponse.json({ error: gearRes.error.message }, { status: 500 });
      }
      gearRows = (gearRes.data ?? []) as ComboGearRow[];
    }

    const gearById = new Map<number, Headfi>(
      gearRows.map((row) => [row.id, row as Headfi]),
    );

    if (isMatchExcludedCombo(combo, gearById)) {
      return NextResponse.json(
        { error: '소스 단독·스피커 조합은 추천할 수 없습니다.' },
        { status: 400 },
      );
    }

    const missingOwned = gearIds.some((id) => {
      const gear = gearById.get(id);
      return !gear || !isOwnedHeadfi(gear);
    });
    if (missingOwned) {
      return NextResponse.json({ error: '보유중인 기기만 추천할 수 있습니다.' }, { status: 400 });
    }

    if (!WIRED_CATEGORIES.has(hpRes.data.category)) {
      return NextResponse.json({ error: '유선 헤드폰·이어폰을 선택해 주세요.' }, { status: 400 });
    }
    if (!comboMatchesTargetCategory(combo, hpRes.data.category)) {
      return NextResponse.json(
        { error: '선택한 기기 종류에 맞는 매칭 조합이 아닙니다.' },
        { status: 400 },
      );
    }
    if (hpRes.data.status2 !== '보유중') {
      return NextResponse.json({ error: '보유중인 기기만 추천할 수 있습니다.' }, { status: 400 });
    }

    const albums = albumsRes.data;
    if (albums.length === 0) {
      return NextResponse.json({ error: '보유 앨범이 없습니다.' }, { status: 404 });
    }

    const lastStageId = combo.select2_id ?? combo.select1_id;
    const lastStage = lastStageId != null ? gearById.get(lastStageId) : undefined;
    const connectionParts = formatComboConnectionParts(combo);
    const connection = connectionParts.length > 0 ? connectionParts.join(' · ') : '-';

    const candidates = selectAlbumsForHeadfiMatch(
      albums,
      Array.isArray(hpRes.data.recommended_genres) ? hpRes.data.recommended_genres : [],
      50,
    );

    const recommendations = await recommendHeadfiAlbumMatch(
      {
        chain: formatComboPromptChainLabel(combo, gearById),
        connection,
        amp_type: lastStage?.amp_type?.trim() || '-',
        output_impedance: formatOutputImpedance(lastStage?.output_impedance),
      },
      {
        name: deviceName(hpRes.data.brand, hpRes.data.model),
        trait_warmth: hpRes.data.trait_warmth,
        trait_brightness: hpRes.data.trait_brightness,
        fr_summary: parseFrInterpretationSummary(hpRes.data.fr_interpretation),
        recommended_genres: Array.isArray(hpRes.data.recommended_genres)
          ? hpRes.data.recommended_genres.join(', ') || '-'
          : '-',
      },
      candidates,
    );

    if (!recommendations || recommendations.length === 0) {
      return NextResponse.json({ error: '추천 생성에 실패했습니다.' }, { status: 500 });
    }

    const albumIds = recommendations.map((r) => r.album_id);
    const { data: albumRows, error: albumDetailError } = await supabase
      .from('album')
      .select('*')
      .in('id', albumIds);

    if (albumDetailError) {
      return NextResponse.json({ error: albumDetailError.message }, { status: 500 });
    }

    const albumById = new Map((albumRows ?? []).map((a) => [a.id, a]));
    const results = recommendations
      .map((rec) => {
        const album = albumById.get(rec.album_id);
        if (!album) return null;
        return {
          album_id: rec.album_id,
          reason: rec.reason,
          album,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r != null);

    if (results.length === 0) {
      return NextResponse.json({ error: '추천 앨범 정보를 불러오지 못했습니다.' }, { status: 500 });
    }

    return NextResponse.json({ recommendations: results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
