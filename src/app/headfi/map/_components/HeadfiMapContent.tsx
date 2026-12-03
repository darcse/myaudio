'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Map } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { fetchSmallTableRows, selectCountOptions } from '@/lib/supabase/fetchAllRows';
import { useAuthState } from '@/hooks/useAuthState';
import { HeadfiPageHeader, HeadfiSubHeader } from '../../_components/HeadfiPageHeader';
import type { Headfi } from '../../types';
import { PositionMapTab } from './PositionMapTab';

export function HeadfiMapContent() {
  const isAuthenticated = useAuthState();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectToMatchMap = searchParams.get('tab') === 'match';
  const [library, setLibrary] = useState<Headfi[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (redirectToMatchMap) {
      router.replace('/headfi/match-map');
    }
  }, [redirectToMatchMap, router]);

  const fetchData = useCallback(async (options?: { background?: boolean }) => {
    if (!options?.background) setIsLoading(true);
    try {
      const client = createClient();
      const { data: headfiData } = await fetchSmallTableRows<Headfi>(({ countExact }) =>
        client
          .from('headfi')
          .select('*', selectCountOptions(countExact))
          .order('brand')
          .order('model'),
      );

      setLibrary(headfiData);
    } finally {
      if (!options?.background) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (redirectToMatchMap) return;
    void fetchData();
  }, [fetchData, redirectToMatchMap]);

  if (redirectToMatchMap) {
    return (
      <div className="p-8 text-center opacity-70" style={{ color: 'var(--foreground)' }}>
        로딩 중...
      </div>
    );
  }

  return (
    <div className="relative mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6" style={{ color: 'var(--foreground)' }}>
      <HeadfiPageHeader activeNav="position" isAuthenticated={isAuthenticated} showDivider />
      <HeadfiSubHeader icon={Map} title="포지션맵" />

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <div
            className="h-8 w-8 animate-spin rounded-full border-2"
            style={{ borderColor: 'var(--border)', borderTopColor: 'var(--foreground)' }}
          />
        </div>
      ) : (
        <PositionMapTab
          library={library}
          isAuthenticated={isAuthenticated}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
}
