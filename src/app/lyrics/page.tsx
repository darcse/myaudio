import { Suspense } from 'react';
import { LyricsPageSkeleton } from '@/components/RouteSkeleton';
import { LyricsTranslateLibraryContent } from './_components/LyricsTranslateLibraryContent';

export default function LyricsPage() {
  return (
    <Suspense fallback={<LyricsPageSkeleton />}>
      <LyricsTranslateLibraryContent />
    </Suspense>
  );
}
