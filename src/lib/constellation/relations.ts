export type RelationType = 'produce' | 'solo' | 'member' | 'lineage' | 'credit';

export interface ArtistRelation {
  from: string;
  to: string;
  type: RelationType;
  label: string;
}

export const ARTIST_RELATIONS: readonly ArtistRelation[] = [
  { from: '大森靖子', to: 'ZOCX', type: 'produce', label: '프로듀스' },
  { from: '大森靖子', to: 'THE PINK MINDS', type: 'produce', label: '프로듀스' },
  { from: 'Ado', to: 'ファントムシータ', type: 'produce', label: '프로듀스' },
  { from: '印象派', to: 'AQ', type: 'produce', label: '프로듀스' },
  { from: 'Queen', to: 'Freddie Mercury', type: 'solo', label: '솔로 · 밴드' },
  { from: 'Queen', to: 'Brian May', type: 'solo', label: '솔로 · 밴드' },
  { from: 'Queen', to: 'Roger Taylor', type: 'solo', label: '솔로 · 밴드' },
  { from: '椎名林檎', to: '東京事変', type: 'solo', label: '솔로 · 밴드' },
  { from: '자우림', to: '김윤아', type: 'solo', label: '솔로 · 밴드' },
  { from: '코요태', to: '신지', type: 'solo', label: '솔로 · 그룹' },
  { from: 'BiSH', to: 'アイナ・ジ・エンド', type: 'solo', label: '솔로 · 그룹' },
  { from: 'BiSH', to: 'PEDRO', type: 'member', label: '멤버 밴드 · 아유니D' },
  { from: 'iVy', to: 'cephalo', type: 'member', label: '멤버 · fuki' },
  { from: 'REIRIE', to: 'LADYBABY', type: 'member', label: '멤버 · 레이/리에' },
  { from: 'REIRIE', to: 'The Idol Formerly Known As LADYBABY', type: 'member', label: '멤버 · 레이/리에' },
  { from: 'LADYBABY', to: 'The Idol Formerly Known As LADYBABY', type: 'lineage', label: '전신 · 개명' },
  { from: 'REIRIE', to: 'BRATS', type: 'member', label: '멤버 · 쿠로미야 레이' },
  { from: 'DREAMCATCHER', to: 'ChRocktikal', type: 'member', label: '멤버 밴드 · 시연' },
  { from: 'DREAMCATCHER', to: 'UAU', type: 'member', label: '유닛 · 지유/수아/유현' },
  { from: '여자친구', to: 'VIVIZ', type: 'member', label: '멤버 파생 그룹' },
  { from: '이브', to: '츄', type: 'member', label: '전 같은 그룹 · 이달소' },
  { from: '℃‐ute', to: '鈴木愛理', type: 'solo', label: '솔로 · 그룹' },
  { from: 'Buono!', to: '鈴木愛理', type: 'solo', label: '솔로 · 유닛' },
  { from: '℃‐ute', to: 'Buono!', type: 'member', label: '하로프로 유닛' },
  { from: 'For Tracy Hyde', to: 'AprilBlue', type: 'member', label: '멤버 · 管梓' },
  { from: 'For Tracy Hyde', to: 'ラブリーサマーちゃん', type: 'member', label: '전 보컬' },
  { from: 'For Tracy Hyde', to: 'Ferri-Chrome', type: 'member', label: '멤버 · eureka' },
  { from: '・・・・・・・・・', to: 'RAY', type: 'lineage', label: '전신 · 멤버 우치야마 유아' },
  { from: 'Metallica', to: 'Megadeth', type: 'member', label: '전 멤버 · 데이브 머스테인' },
  { from: 'Metallica', to: 'Exodus', type: 'member', label: '전 멤버 · 커크 해밋' },
  { from: 'Exodus', to: 'Slayer', type: 'member', label: '멤버 · Gary Holt' },
  { from: 'The Agonist', to: 'Arch Enemy', type: 'member', label: '전 보컬 · 알리사' },
  { from: 'AKB48', to: '乃木坂46', type: 'lineage', label: '아키모토 프로듀스 · 공식 라이벌' },
  { from: '乃木坂46', to: '櫻坂46', type: 'lineage', label: '사카미치 자매그룹' },
  { from: 'BiS', to: 'BiSH', type: 'lineage', label: 'WACK 계보' },
  { from: 'Slowdive', to: 'cephalo', type: 'credit', label: '마스터링 · Simon Scott' },
];
