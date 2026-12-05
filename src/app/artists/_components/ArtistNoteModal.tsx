'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import {
  cleanArtistNoteMarkdown,
  parseArtistNote,
  type ParsedArtistNote,
} from '@/lib/artistNotes';

type ArtistNoteModalProps = {
  content: string;
  onClose: () => void;
};

export function ArtistNoteModal({ content, onClose }: ArtistNoteModalProps) {
  const [mounted, setMounted] = useState(false);
  const [parsed, setParsed] = useState<ParsedArtistNote | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setParsed(parseArtistNote(content));
  }, [content]);

  if (!mounted || !parsed || typeof document === 'undefined') return null;

  const displayName =
    parsed.nameEn && parsed.nameKo
      ? `${parsed.nameEn} (${parsed.nameKo})`
      : parsed.nameEn || parsed.nameKo || '아티스트 노트';

  const modal = (
    <div
      className="modal-overlay-apple fixed inset-0 z-[60] flex items-center justify-center p-4"
      onClick={(event) => {
        event.stopPropagation();
        onClose();
      }}
    >
      <div
        className="modal-panel-apple relative flex max-h-[min(48rem,calc(100dvh-2rem))] w-full max-w-2xl flex-col overflow-hidden"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="아티스트 노트"
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          className="absolute top-3 right-4 z-20 flex size-8 items-center justify-center rounded-full text-lg font-semibold opacity-70 transition-opacity hover:opacity-100"
          aria-label="닫기"
        >
          &times;
        </button>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
          <header className="pr-8">
            <h2 className="text-xl font-bold tracking-tight">{displayName}</h2>
            <p className="mt-1 text-xs font-medium opacity-60">직접 정리한 노트</p>
          </header>

          {parsed.summary ? (
            <p className="text-sm leading-relaxed opacity-85">{parsed.summary}</p>
          ) : null}

          {parsed.sections.map((section) => (
            <section key={section.title} className="space-y-2">
              <h3 className="text-sm font-semibold opacity-90">{section.title}</h3>
              <div
                className="max-w-none text-sm leading-relaxed opacity-85 [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-sm [&_h3]:font-semibold [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_em]:italic [&_li]:mb-1"
              >
                <ReactMarkdown>{cleanArtistNoteMarkdown(section.body)}</ReactMarkdown>
              </div>
            </section>
          ))}

          {parsed.sources.length > 0 ? (
            <section className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
              <h3 className="text-sm font-semibold opacity-90">출처</h3>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                {parsed.sources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-apple break-words"
                    >
                      {source.title}
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
