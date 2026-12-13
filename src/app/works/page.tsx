import { Suspense } from 'react';
import { WorksPageSkeleton } from '@/components/RouteSkeleton';
import { LyricsLibraryContent } from './_components/LyricsLibraryContent';

export default function WorksPage() {
  return (
    <Suspense fallback={<WorksPageSkeleton />}>
      <LyricsLibraryContent />
    </Suspense>
  );
}
