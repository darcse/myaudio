import { Suspense } from 'react';
import { HeadfiPageSkeleton } from '@/components/RouteSkeleton';
import { HeadfiLibraryContent } from './_components/HeadfiLibraryContent';

export default function HeadfiPage() {
  return (
    <Suspense fallback={<HeadfiPageSkeleton />}>
      <HeadfiLibraryContent />
    </Suspense>
  );
}
