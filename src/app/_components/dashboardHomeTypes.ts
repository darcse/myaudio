import type { WeeklyHotSnapshot } from '@/lib/weeklyHot';

export type DashboardCounts = {
  totalAlbums: number;
  totalHeadfi: number;
  monthlyListens: number;
};

export type DashboardWeekly = {
  weeklyHot: WeeklyHotSnapshot;
  weeklyHotArtistProfileUrl: string | null;
};
