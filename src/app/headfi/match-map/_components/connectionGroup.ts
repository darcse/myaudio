import type { HeadfiCombo } from '@/app/headfi/types';

export type ConnectionGroup = 'USB' | 'XLR' | 'LP·CD·광';

const LP_CD_MEDIA = new Set(['LP', 'CD', 'Cassette']);
const LP_CD_SOURCE_LINKS = new Set(['광(옵티컬)', '동축', '포노 아웃']);

export function getComboConnectionGroup(
  combo: Pick<HeadfiCombo, 'source_media' | 'source_link' | 'device_link'>,
): ConnectionGroup {
  const deviceLink = combo.device_link?.trim();
  if (deviceLink === 'XLR') return 'XLR';

  const media = combo.source_media?.trim();
  const sourceLink = combo.source_link?.trim();
  if ((media && LP_CD_MEDIA.has(media)) || (sourceLink && LP_CD_SOURCE_LINKS.has(sourceLink))) {
    return 'LP·CD·광';
  }

  return 'USB';
}
