import { Suspense } from 'react';
import { AlbumsPageSkeleton } from '@/components/RouteSkeleton';
import { AlbumsLibraryContent } from './_components/AlbumsLibraryContent';

export default function AlbumsPage() {
  return (
    <Suspense fallback={<AlbumsPageSkeleton />}>
      <AlbumsLibraryContent catalogScope="popular" />
    </Suspense>
  );
}
