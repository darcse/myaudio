import { Suspense } from 'react';
import { ArtistsPageSkeleton } from '@/components/RouteSkeleton';
import { ArtistsLibraryContent } from '@/app/artists/_components/ArtistsLibraryContent';

export default function ClassicArtistsPage() {
  return (
    <Suspense fallback={<ArtistsPageSkeleton />}>
      <ArtistsLibraryContent catalogScope="classic" />
    </Suspense>
  );
}
