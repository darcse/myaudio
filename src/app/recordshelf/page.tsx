import { Suspense } from 'react';
import { RecordShelfPageSkeleton } from '@/components/RouteSkeleton';
import { AlbumsLibraryContent } from '@/app/albums/_components/AlbumsLibraryContent';

export default function RecordShelfPage() {
  return (
    <Suspense fallback={<RecordShelfPageSkeleton />}>
      <AlbumsLibraryContent physicalOwnedOnly />
    </Suspense>
  );
}
