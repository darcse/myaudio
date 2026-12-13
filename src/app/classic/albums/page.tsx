import { Suspense } from 'react';
import { AlbumsPageSkeleton } from '@/components/RouteSkeleton';
import { AlbumsLibraryContent } from '@/app/albums/_components/AlbumsLibraryContent';

export default function ClassicAlbumsPage() {
  return (
    <Suspense fallback={<AlbumsPageSkeleton />}>
      <AlbumsLibraryContent catalogScope="classic" />
    </Suspense>
  );
}
