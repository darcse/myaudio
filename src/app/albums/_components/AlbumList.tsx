/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, LayoutList, List, Music, X } from 'lucide-react';
import { usedCountryNames } from '@/components/CountryComboSelect';
import type { LibraryViewMode } from './albumBoardShared';
import { PhysicalOwnedBadges, PhysicalOwnedCoverIcons } from './albumBoardShared';
import {
  CLASSIC_FORM_OPTIONS,
  formatClassicFormLabel,
  CLASSIC_INSTRUMENT_OPTIONS,
  countryOptions,
  genre2OptionsForGenre1,
  genreOptions,
  isClassicFormOption,
} from '../constants';
import type { Album } from '../types';
import {
  TASTE_SCORE_ALL_TIME_TIER_OPTIONS,
  TASTE_SCORE_FILTER_RANGES,
  type AlbumAllTimeTier,
} from '@/lib/albumTasteScore';
import { isIndividualYearFilter, LIBRARY_TAGS, type AlbumTagFilterOption } from '../utils';
import { AlbumLotteryModal } from './AlbumLotteryModal';
import { AlbumTagFilterPopover } from './AlbumTagFilterPopover';
import type { AlbumLibraryTag, AlbumMediaFilter } from '../_hooks/useAlbumFilters';

const GENRE1_CHIP_STYLE = {
  background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
  color: 'var(--accent)',
} as const;

interface AlbumListProps {
  yearOptions: string[];
  lotteryPool: Album[];
  paginatedLibrary: Album[];
  listSearchQuery: string;
  setListSearchQuery: (v: string) => void;
  listYearFilter: string;
  setListYearFilter: (v: string) => void;
  defaultYearFilter?: string;
  listLibraryTag?: AlbumLibraryTag;
  setListLibraryTag?: (v: AlbumLibraryTag) => void;
  listAllTimeTiers?: AlbumAllTimeTier[];
  setListAllTimeTiers?: (v: AlbumAllTimeTier[]) => void;
  listGenreFilter: string;
  setListGenreFilter: (v: string) => void;
  listInstrumentFilter?: string;
  setListInstrumentFilter?: (v: string) => void;
  listFormFilter?: string;
  setListFormFilter?: (v: string) => void;
  listCountryFilter: string;
  setListCountryFilter: (v: string) => void;
  listTagFilter?: string;
  setListTagFilter?: (v: string) => void;
  tagFilterOptions?: AlbumTagFilterOption[];
  enableTagFilter?: boolean;
  listSortOrder: string;
  setListSortOrder: (v: string) => void;
  listCurrentPage: number;
  setListCurrentPage: (v: number) => void;
  totalFilteredCount: number;
  listTotalPages: number;
  onItemClick: (item: Album) => void;
  onGenreLabelClick?: (genre: string) => void;
  onSubGenreLabelClick?: (subGenre: string) => void;
  libraryViewMode?: LibraryViewMode;
  onLibraryViewModeChange?: (mode: LibraryViewMode) => void;
  variant?: 'albums' | 'recordshelf';
  listMediaFilter?: AlbumMediaFilter;
  setListMediaFilter?: (v: AlbumMediaFilter) => void;
  listScoreFilter?: string;
  setListScoreFilter?: (v: string) => void;
  scoreFilterPending?: boolean;
  hideClassicGenreOption?: boolean;
  classicCardTags?: boolean;
  countryFilterSource?: Album[];
}

export function AlbumList({
  yearOptions,
  lotteryPool,
  paginatedLibrary,
  listSearchQuery,
  setListSearchQuery,
  listYearFilter,
  setListYearFilter,
  defaultYearFilter: defaultYearFilterProp,
  listLibraryTag = '전체',
  setListLibraryTag,
  listAllTimeTiers = [1, 2, 3],
  setListAllTimeTiers,
  listGenreFilter,
  setListGenreFilter,
  listInstrumentFilter = '전체',
  setListInstrumentFilter,
  listFormFilter = '전체',
  setListFormFilter,
  listCountryFilter,
  setListCountryFilter,
  listTagFilter = '전체',
  setListTagFilter,
  tagFilterOptions = [],
  enableTagFilter = false,
  listSortOrder,
  setListSortOrder,
  listCurrentPage,
  setListCurrentPage,
  totalFilteredCount,
  listTotalPages,
  onItemClick,
  onGenreLabelClick,
  onSubGenreLabelClick,
  libraryViewMode = 'list',
  onLibraryViewModeChange,
  variant = 'albums',
  listMediaFilter = 'all',
  setListMediaFilter,
  listScoreFilter = '전체',
  setListScoreFilter,
  scoreFilterPending = false,
  hideClassicGenreOption = false,
  classicCardTags = false,
  countryFilterSource,
}: AlbumListProps) {
  const isRecordshelf = variant === 'recordshelf';
  const [filtersOpen, setFiltersOpen] = useState(false);
  const countryFilterOptions = useMemo(() => {
    const source = countryFilterSource ?? lotteryPool;
    const names = usedCountryNames(source.map((album) => album.country));
    if (listCountryFilter !== '전체' && !names.includes(listCountryFilter)) {
      return [...names, listCountryFilter].sort((a, b) => a.localeCompare(b, 'ko'));
    }
    return names;
  }, [countryFilterSource, listCountryFilter, lotteryPool]);
  const tagSelectOptions = useMemo(() => {
    if (
      listTagFilter !== '전체' &&
      !tagFilterOptions.some((option) => option.label === listTagFilter)
    ) {
      return [...tagFilterOptions, { label: listTagFilter, count: 0 }];
    }
    return tagFilterOptions;
  }, [listTagFilter, tagFilterOptions]);
  const [lotteryOpen, setLotteryOpen] = useState(false);
  const showTagFilter = enableTagFilter && !isRecordshelf && tagSelectOptions.length > 0;
  const yearSelectDisabled = yearOptions.length === 0 || listLibraryTag === 'All Time';
  const defaultYearFilter = defaultYearFilterProp ?? yearOptions[0] ?? '';
  const hideYearTagOnCard = !isRecordshelf && isIndividualYearFilter(listYearFilter);
  const genreSelectOptions = hideClassicGenreOption
    ? genreOptions.filter((genre) => genre !== 'Classic')
    : genreOptions;
  const showScoreFilter = !isRecordshelf && !classicCardTags && !!setListScoreFilter;
  const showPopGenre2Filter = !isRecordshelf && !classicCardTags;
  const popGenre2Options = showPopGenre2Filter
    ? genre2OptionsForGenre1(listGenreFilter)
    : null;

  const toggleInstrumentFilter = (value: string) => {
    if (!setListInstrumentFilter) return;
    setListInstrumentFilter(listInstrumentFilter === value ? '전체' : value);
  };
  const toggleFormFilter = (value: string) => {
    if (!setListFormFilter) return;
    setListFormFilter(listFormFilter === value ? '전체' : value);
  };

  const activeFilters = [
    !isRecordshelf && defaultYearFilter && listYearFilter !== defaultYearFilter && {
      key: 'year',
      label: `연도: ${listYearFilter}`,
      reset: () => setListYearFilter(defaultYearFilter),
    },
    !isRecordshelf && !classicCardTags && listGenreFilter !== '전체' && {
      key: 'genre',
      label: `장르: ${listGenreFilter}`,
      reset: () => {
        setListGenreFilter('전체');
        setListFormFilter?.('전체');
      },
    },
    showPopGenre2Filter && listFormFilter !== '전체' && {
      key: 'genre2',
      label: `하위 장르: ${listFormFilter}`,
      reset: () => setListFormFilter?.('전체'),
    },
    classicCardTags && listInstrumentFilter !== '전체' && {
      key: 'instrument',
      label: `악기: ${listInstrumentFilter}`,
      reset: () => setListInstrumentFilter?.('전체'),
    },
    classicCardTags && listFormFilter !== '전체' && {
      key: 'form',
      label: `형식: ${listFormFilter}`,
      reset: () => setListFormFilter?.('전체'),
    },
    !isRecordshelf && listCountryFilter !== '전체' && {
      key: 'country',
      label: `국가: ${listCountryFilter}`,
      reset: () => setListCountryFilter('전체'),
    },
    showTagFilter && listTagFilter !== '전체' && {
      key: 'tag',
      label: `태그: ${listTagFilter}`,
      reset: () => setListTagFilter?.('전체'),
    },
    showScoreFilter && listScoreFilter !== '전체' && {
      key: 'score',
      label: `점수: ${listScoreFilter}${scoreFilterPending ? ' …' : ''}`,
      reset: () => setListScoreFilter?.('전체'),
    },
  ].filter(Boolean) as { key: string; label: string; reset: () => void }[];

  const hasActiveFilters = activeFilters.length > 0;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [listCurrentPage]);

  const chipAlign = isRecordshelf ? 'justify-start' : 'justify-start lg:justify-end';
  const activeFilterChips = hasActiveFilters ? (
    <div className={`flex flex-wrap gap-1 ${chipAlign}`}>
      {activeFilters.map((f) => (
        <button
          key={f.key}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            f.reset();
          }}
          className="group inline-flex items-center gap-1.5 h-[34px] px-3 text-[13px] font-medium rounded-lg hover:opacity-90 transition-opacity"
          style={{ background: 'var(--badge-bg)', border: '1px solid var(--border)' }}
        >
          <span className="truncate max-w-[120px]">{f.label}</span>
          <X className="size-3 opacity-45 group-hover:opacity-80 transition-opacity" strokeWidth={2} />
        </button>
      ))}
    </div>
  ) : null;

  const filterSelects = (
    <>
      {classicCardTags ? (
        <>
          <select
            className="select-apple px-3 py-2 text-sm h-[38px]"
            value={listInstrumentFilter}
            onChange={(e) => setListInstrumentFilter?.(e.target.value)}
            aria-label="대표 악기 필터"
          >
            <option value="전체">악기: 전체</option>
            {CLASSIC_INSTRUMENT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <select
            className="select-apple px-3 py-2 text-sm h-[38px]"
            value={listFormFilter}
            onChange={(e) => setListFormFilter?.(e.target.value)}
            aria-label="형식 필터"
          >
            <option value="전체">형식: 전체</option>
            {CLASSIC_FORM_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {formatClassicFormLabel(option)}
              </option>
            ))}
          </select>
        </>
      ) : (
        <>
          <select
            className="select-apple px-3 py-2 text-sm h-[38px]"
            value={listGenreFilter}
            onChange={(e) => {
              setListGenreFilter(e.target.value);
              setListFormFilter?.('전체');
            }}
            aria-label="장르 필터"
          >
            <option value="전체">장르: 전체</option>
            {genreSelectOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          {showPopGenre2Filter ? (
            <select
              className="select-apple px-3 py-2 text-sm h-[38px] disabled:opacity-50"
              value={listFormFilter}
              onChange={(e) => setListFormFilter?.(e.target.value)}
              disabled={popGenre2Options == null}
              aria-label="하위 장르 필터"
            >
              <option value="전체">하위 장르: 전체</option>
              {listFormFilter !== '전체' &&
              !(popGenre2Options ?? []).includes(listFormFilter) ? (
                <option value={listFormFilter}>{listFormFilter}</option>
              ) : null}
              {(popGenre2Options ?? []).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : null}
        </>
      )}
      <select
        className="select-apple px-3 py-2 text-sm h-[38px]"
        value={listCountryFilter}
        onChange={(e) => setListCountryFilter(e.target.value)}
      >
        <option value="전체">국가: 전체</option>
        {countryFilterOptions.map((name) => (
          <option key={name} value={name}>
            {countryOptions.find((c) => c.name === name)?.flag ?? ''} {name}
          </option>
        ))}
      </select>
      {showTagFilter && setListTagFilter ? (
        <AlbumTagFilterPopover
          value={listTagFilter}
          options={tagSelectOptions}
          onChange={setListTagFilter}
        />
      ) : null}
      {showScoreFilter ? (
        <select
          className="select-apple px-3 py-2 text-sm h-[38px]"
          value={listScoreFilter}
          onChange={(e) => setListScoreFilter?.(e.target.value)}
          aria-label="취향 점수 필터"
        >
          <option value="전체">점수: 전체</option>
          {TASTE_SCORE_FILTER_RANGES.map((range) => (
            <option key={range.label} value={range.label}>
              {range.label}
            </option>
          ))}
        </select>
      ) : null}
      <select
        className="select-apple px-3 py-2 text-sm h-[38px]"
        value={listSortOrder}
        onChange={(e) => setListSortOrder(e.target.value)}
      >
        <option value="latest">최신 등록순</option>
        <option value="release_desc">발매일 최신순</option>
        <option value="release_asc">발매일 과거순</option>
      </select>
    </>
  );

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-start mb-2 gap-4 lg:gap-6">
        {!isRecordshelf && (
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <h2 className="list-section-title flex items-center gap-2">
            <List className="size-5 opacity-80 shrink-0" strokeWidth={1.5} /> Album Library
          </h2>
          <select
            className="select-apple px-3 py-2 text-sm h-[38px] min-w-[8.5rem] disabled:opacity-50"
            value={listYearFilter}
            disabled={yearSelectDisabled}
            onChange={(e) => {
              setListYearFilter(e.target.value);
              setListCurrentPage(1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="연도 필터"
          >
            {yearOptions.length === 0 ? (
              <option value="">등록된 앨범 없음</option>
            ) : (
              yearOptions.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))
            )}
          </select>
          {setListLibraryTag ? (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="라이브러리 태그">
              {LIBRARY_TAGS.map((tag) => {
                const active = listLibraryTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setListLibraryTag(tag);
                      setListCurrentPage(1);
                    }}
                    className="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors"
                    style={{
                      background: active ? 'var(--foreground)' : 'var(--badge-bg)',
                      color: active ? 'var(--background)' : 'var(--foreground)',
                      border: '1px solid var(--border)',
                    }}
                    aria-pressed={active}
                  >
                    {tag}
                  </button>
                );
              })}
              {listLibraryTag === 'All Time' && setListAllTimeTiers
                ? TASTE_SCORE_ALL_TIME_TIER_OPTIONS.map((option) => (
                    <label
                      key={option.tier}
                      className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="rounded border shrink-0"
                        style={{ accentColor: 'var(--link)' }}
                        checked={listAllTimeTiers.includes(option.tier)}
                        onChange={() => {
                          const checked = listAllTimeTiers.includes(option.tier);
                          setListAllTimeTiers(
                            checked
                              ? listAllTimeTiers.filter((tier) => tier !== option.tier)
                              : [...listAllTimeTiers, option.tier],
                          );
                          setListCurrentPage(1);
                        }}
                        aria-label={`All Time ${option.label}`}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))
                : null}
            </div>
          ) : null}
        </div>
        )}
        <div className={`flex items-center gap-2 ${isRecordshelf ? 'w-full flex-wrap' : 'w-full lg:w-auto lg:ml-auto lg:min-w-0'}`}>
          {onLibraryViewModeChange && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="목록 뷰"
                aria-label="목록 뷰"
                onClick={() => onLibraryViewModeChange('list')}
                className="h-[38px] w-[38px] flex items-center justify-center rounded-lg shrink-0 transition-opacity hover:opacity-90"
                style={
                  libraryViewMode === 'list'
                    ? { background: 'var(--foreground)', color: 'var(--background)' }
                    : { background: 'var(--card-bg)', border: '1px solid var(--border)' }
                }
              >
                <LayoutList className="size-[18px]" strokeWidth={1.75} />
              </button>
              {!isRecordshelf && (
              <button
                type="button"
                title="무드보드 뷰"
                aria-label="무드보드 뷰"
                onClick={() => onLibraryViewModeChange('moodboard')}
                className="h-[38px] w-[38px] flex items-center justify-center rounded-lg shrink-0 transition-opacity hover:opacity-90"
                style={
                  libraryViewMode === 'moodboard'
                    ? { background: 'var(--foreground)', color: 'var(--background)' }
                    : { background: 'var(--card-bg)', border: '1px solid var(--border)' }
                }
              >
                <LayoutGrid className="size-[18px]" strokeWidth={1.75} />
              </button>
              )}
              <button
                type="button"
                title="장르보드 뷰"
                aria-label="장르보드 뷰"
                onClick={() => onLibraryViewModeChange('genreboard')}
                className="h-[38px] w-[38px] flex items-center justify-center rounded-lg shrink-0 transition-opacity hover:opacity-90"
                style={
                  libraryViewMode === 'genreboard'
                    ? { background: 'var(--foreground)', color: 'var(--background)' }
                    : { background: 'var(--card-bg)', border: '1px solid var(--border)' }
                }
              >
                <Music className="size-[18px]" strokeWidth={1.75} />
              </button>
            </div>
          )}
          <div className={`relative min-w-0 ${isRecordshelf ? 'w-[320px] max-w-full' : 'flex-1 lg:w-[320px]'}`}>
            <input
              className="input-apple px-3 py-2 text-sm w-full h-[38px] pr-8"
              placeholder="앨범명, 아티스트, 작곡가 검색..."
              value={listSearchQuery}
              onChange={(e) => setListSearchQuery(e.target.value)}
            />
            {listSearchQuery && (
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 transition-opacity p-0.5 rounded-full hover:bg-black/5 dark:hover:bg-white/5"
                onClick={() => setListSearchQuery('')}
                title="검색어 지우기"
              >
                <X className="size-4" strokeWidth={2} />
              </button>
            )}
          </div>
          {isRecordshelf && setListMediaFilter && (
            <div className="flex items-center gap-1 shrink-0">
              {([
                { value: 'all' as const, label: '전체' },
                { value: 'cd' as const, label: 'CD' },
                { value: 'lp' as const, label: 'LP' },
                { value: 'cassette' as const, label: '카세트' },
              ]).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setListMediaFilter(opt.value)}
                  className="h-[38px] px-3 text-[13px] font-medium rounded-lg shrink-0 transition-opacity hover:opacity-90"
                  style={
                    listMediaFilter === opt.value
                      ? { background: 'var(--foreground)', color: 'var(--background)' }
                      : { background: 'var(--card-bg)', border: '1px solid var(--border)' }
                  }
                  aria-pressed={listMediaFilter === opt.value}
                  aria-label={`매체 ${opt.label}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          {isRecordshelf && (
            <>
              <select
                className="select-apple px-3 py-2 text-sm h-[38px]"
                value={listGenreFilter}
                onChange={(e) => setListGenreFilter(e.target.value)}
                aria-label="장르 필터"
              >
                <option value="전체">장르: 전체</option>
                {genreOptions.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <select
                className="select-apple px-3 py-2 text-sm h-[38px]"
                value={listSortOrder}
                onChange={(e) => setListSortOrder(e.target.value)}
                aria-label="발매일 정렬"
              >
                <option value="latest">최신 등록순</option>
                <option value="release_desc">발매일 최신순</option>
                <option value="release_asc">발매일 과거순</option>
              </select>
            </>
          )}
          {!isRecordshelf && (
          <button
            type="button"
            className="h-[34px] px-4 text-[13px] font-medium inline-flex items-center gap-2 rounded-lg hover:opacity-90 transition-opacity shrink-0"
            style={{ background: 'var(--card-bg)', border: '1px solid var(--border)' }}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <span>필터</span>
            {hasActiveFilters && (
              <span
                className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[11px] font-semibold leading-none rounded-full tabular-nums"
                style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
                aria-label={`활성 필터 ${activeFilters.length}개`}
              >
                {activeFilters.length}
              </span>
            )}
          </button>
          )}
        </div>
      </div>
      <div
        className={`flex flex-wrap items-start gap-x-4 gap-y-2 mb-3 ${
          (filtersOpen || hasActiveFilters) && !isRecordshelf ? 'justify-between' : ''
        }`}
      >
        <p className="text-sm font-semibold opacity-80 shrink-0 pt-1.5">
          총 <span className="link-apple font-semibold">{totalFilteredCount}</span>개
        </p>
        {!isRecordshelf && (filtersOpen || hasActiveFilters) && (
          <div className="flex w-full flex-col items-stretch gap-2 lg:ml-auto lg:w-auto lg:items-end">
            {filtersOpen && (
              <div className="flex flex-wrap gap-2 justify-start lg:justify-end">
                {filterSelects}
              </div>
            )}
            {activeFilterChips}
          </div>
        )}
      </div>

      {!isRecordshelf && (
        <AlbumLotteryModal
          open={lotteryOpen}
          onClose={() => setLotteryOpen(false)}
          lotteryPool={lotteryPool}
          yearLabel={listYearFilter}
          onAlbumClick={onItemClick}
        />
      )}

      {totalFilteredCount === 0 ? (
        <div className="empty-state-apple text-center py-12">
          <p>조건에 맞는 앨범이 없습니다.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-6 gap-y-8">
            {paginatedLibrary.map((item) => (
              <div
                key={item.id}
                className="group cursor-pointer"
                onClick={() => onItemClick(item)}
              >
                <div
                  className="relative aspect-square mb-3 rounded-xl overflow-hidden transition-transform duration-300 group-hover:scale-[1.02]"
                  style={{ boxShadow: 'var(--shadow)' }}
                >
                  {item.cover_image_url ? (
                    <img
                      src={item.cover_image_url}
                      alt="앨범 커버"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        (e.currentTarget.nextElementSibling as HTMLElement | null)?.classList.remove('hidden');
                      }}
                    />
                  ) : null}
                  <div
                    className={`w-full h-full flex items-center justify-center text-xs opacity-50 ${item.cover_image_url ? 'hidden' : ''}`}
                    style={{ background: 'var(--badge-bg)' }}
                  >
                    No Cover
                  </div>
                  {!isRecordshelf ? <PhysicalOwnedCoverIcons album={item} /> : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-bold text-sm leading-tight truncate flex-1">
                      {item.album_name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs opacity-60 truncate">
                    {item.country && (
                      <span>
                        {countryOptions.find((c) => c.name === item.country)?.flag || ''}
                      </span>
                    )}
                    <span className="truncate">{item.artist}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {classicCardTags ? (
                      <>
                        {item.classic_instrument?.trim() ? (
                          <button
                            type="button"
                            className="text-[12px] font-bold tracking-wide px-2 py-0.5 rounded-full cursor-pointer hover:opacity-90"
                            style={
                              listInstrumentFilter === item.classic_instrument.trim()
                                ? { background: 'var(--foreground)', color: 'var(--background)' }
                                : GENRE1_CHIP_STYLE
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleInstrumentFilter(item.classic_instrument!.trim());
                            }}
                            aria-pressed={listInstrumentFilter === item.classic_instrument.trim()}
                          >
                            {item.classic_instrument.trim()}
                          </button>
                        ) : null}
                        {item.genre2?.trim() && isClassicFormOption(item.genre2) ? (
                          <button
                            type="button"
                            className={
                              listFormFilter === item.genre2.trim()
                                ? 'text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full cursor-pointer hover:opacity-90'
                                : 'text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full cursor-pointer hover:opacity-90 badge-apple'
                            }
                            style={
                              listFormFilter === item.genre2.trim()
                                ? { background: 'var(--foreground)', color: 'var(--background)' }
                                : undefined
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFormFilter(item.genre2!.trim());
                            }}
                            aria-pressed={listFormFilter === item.genre2.trim()}
                          >
                            {item.genre2}
                          </button>
                        ) : null}
                        {isRecordshelf ? <PhysicalOwnedBadges album={item} /> : null}
                      </>
                    ) : (
                      <>
                        {isRecordshelf ? <PhysicalOwnedBadges album={item} /> : null}
                        {item.release_date && !hideYearTagOnCard && (
                          <span className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full badge-apple">
                            {item.release_date.substring(0, 4)}
                          </span>
                        )}

                        {item.genre1 && (
                          onGenreLabelClick ? (
                            <button
                              type="button"
                              className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full cursor-pointer hover:opacity-90"
                              style={GENRE1_CHIP_STYLE}
                              onClick={(e) => {
                                e.stopPropagation();
                                onGenreLabelClick(item.genre1!);
                              }}
                            >
                              {item.genre1.toUpperCase()}
                            </button>
                          ) : (
                            <span
                              className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full"
                              style={GENRE1_CHIP_STYLE}
                            >
                              {item.genre1.toUpperCase()}
                            </span>
                          )
                        )}

                        {!isRecordshelf && item.genre2 && (
                          onSubGenreLabelClick ? (
                            <button
                              type="button"
                              className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full cursor-pointer hover:opacity-90 badge-apple"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSubGenreLabelClick(item.genre2!);
                              }}
                            >
                              {item.genre2}
                            </button>
                          ) : (
                            <span className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded-full badge-apple">
                              {item.genre2}
                            </span>
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {listTotalPages > 1 && (
            <div className="flex justify-center items-center gap-4 mt-8">
              <button
                type="button"
                disabled={listCurrentPage === 1}
                onClick={() => setListCurrentPage(listCurrentPage - 1)}
                className="btn-apple btn-apple-secondary px-4 py-2 text-sm disabled:opacity-50"
              >
                &larr; 이전
              </button>
              <span className="text-sm font-semibold opacity-80">
                {listCurrentPage} / {listTotalPages} 페이지
              </span>
              <button
                type="button"
                disabled={listCurrentPage === listTotalPages}
                onClick={() => setListCurrentPage(listCurrentPage + 1)}
                className="btn-apple btn-apple-secondary px-4 py-2 text-sm disabled:opacity-50"
              >
                다음 &rarr;
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
