import { Suspense } from 'react';
import { HeadfiMatchMapContent } from './_components/HeadfiMatchMapContent';

export default function HeadfiMatchMapPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center opacity-70">로딩 중...</div>}>
      <HeadfiMatchMapContent />
    </Suspense>
  );
}
