'use client';

import React, { useRef, useEffect, useState, useMemo } from 'react';
import { ShadowingSegment, UserShadowingSegment } from '@/types';
import { CheckCircle2, Search, Play } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ShadowingSegmentListProps {
  segments: ShadowingSegment[];
  currentSegment?: ShadowingSegment | null;
  userSegments?: UserShadowingSegment[];
  onSelectSegment: (segment: ShadowingSegment) => void;
  className?: string;
}

function formatSecs(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function ShadowingSegmentList({
  segments,
  currentSegment,
  userSegments = [],
  onSelectSegment,
  className,
}: ShadowingSegmentListProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterMode, setFilterMode] = useState<'all' | 'uncompleted' | 'completed'>('all');

  // Container có thanh cuộn của danh sách + ref tới câu đang phát
  const listRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const completedMap = useMemo(() => {
    const map = new Map<number, boolean>();
    userSegments.forEach((us) => {
      map.set(us.sequence, us.is_completed);
    });
    return map;
  }, [userSegments]);

  const sorted = useMemo(() => {
    return [...segments].sort((a, b) => a.sequence - b.sequence);
  }, [segments]);

  // Filtered segments
  const filtered = useMemo(() => {
    return sorted.filter((seg) => {
      const isCompleted = completedMap.get(seg.sequence) === true;
      if (filterMode === 'completed' && !isCompleted) return false;
      if (filterMode === 'uncompleted' && isCompleted) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const inText = (seg.text || '').toLowerCase().includes(q);
      const inReading = (seg.reading || '').toLowerCase().includes(q);
      const inTrans = ((seg.metadata?.translation as string) || '').toLowerCase().includes(q);
      const inSeq = String(seg.sequence) === q.trim();
      return inText || inReading || inTrans || inSeq;
    });
  }, [sorted, completedMap, filterMode, searchQuery]);

  // Tự cuộn câu đang phát vào giữa danh sách.
  // Chỉ cuộn BÊN TRONG container (không dùng scrollIntoView để tránh kéo cả trang theo).
  useEffect(() => {
    const container = listRef.current;
    const item = activeItemRef.current;
    if (!container || !item) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();

    const targetTop =
      container.scrollTop +
      (itemRect.top - containerRect.top) -
      container.clientHeight / 2 +
      itemRect.height / 2;

    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [currentSegment?.id]);

  if (sorted.length === 0) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-stone-200 text-stone-400 text-sm">
        Video này chưa có dữ liệu câu thoại.
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden',
        className
      )}
    >
      {/* Search and Filters Header */}
      <div className="p-3 border-b border-stone-100 space-y-2 bg-stone-50/60">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo từ, số câu..."
            className="w-full h-8 pl-8 pr-7 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-600"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 text-[11px] font-semibold">
          {(
            [
              { key: 'all', label: `Tất cả (${sorted.length})` },
              { key: 'uncompleted', label: 'Chưa học' },
              { key: 'completed', label: 'Đã xong' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterMode(f.key)}
              className={cn(
                'px-2 py-0.5 rounded-md transition-colors cursor-pointer',
                filterMode === f.key
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'text-stone-500 hover:text-stone-900'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Subtitle List */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto overscroll-contain p-1.5 space-y-1 max-h-[520px] sm:max-h-[580px] lg:max-h-[640px]"
      >
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-stone-400">
            Không tìm thấy câu thoại nào phù hợp.
          </div>
        ) : (
          filtered.map((seg) => {
            const isCurrent = currentSegment?.id === seg.id;
            const isCompleted = completedMap.get(seg.sequence) === true;
            const translation = seg.metadata?.translation as string | undefined;

            return (
              <button
                key={seg.id}
                ref={isCurrent ? activeItemRef : null}
                type="button"
                onClick={() => onSelectSegment(seg)}
                className={cn(
                  'w-full text-left p-2.5 sm:p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 cursor-pointer group text-xs',
                  isCurrent
                    ? 'border-indigo-400 bg-indigo-50/70 shadow-xs ring-1 ring-indigo-300'
                    : 'border-transparent hover:border-stone-200 hover:bg-stone-50/80'
                )}
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {/* Sequence Number / Checkmark Badge */}
                  <div
                    className={cn(
                      'w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 transition-colors',
                      isCurrent
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : isCompleted
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-stone-100 text-stone-600'
                    )}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <span>{seg.sequence}</span>
                    )}
                  </div>

                  {/* Sentence Details */}
                  <div className="min-w-0 space-y-0.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-stone-400">
                        {formatSecs(seg.start_time)} - {formatSecs(seg.end_time)}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] font-bold text-indigo-700 bg-indigo-100 px-1.5 py-0.5 rounded font-sans flex items-center gap-0.5">
                          <Play className="w-2.5 h-2.5 fill-current" />
                          <span>Đang phát</span>
                        </span>
                      )}
                    </div>

                    {/* Japanese Text */}
                    <p
                      className={cn(
                        'text-xs sm:text-sm font-bold line-clamp-2 transition-colors',
                        isCurrent ? 'text-indigo-900' : 'text-stone-800 group-hover:text-indigo-600'
                      )}
                    >
                      {seg.text || '(Chưa có nội dung văn bản)'}
                    </p>

                    {/* Vietnamese Translation preview */}
                    {translation && (
                      <p className="text-[11px] text-stone-500 line-clamp-1 italic">
                        {translation}
                      </p>
                    )}

                    {/* Romaji fallback if no translation */}
                    {!translation && seg.reading && seg.reading !== seg.text && (
                      <p className="text-[10px] text-stone-400 line-clamp-1 font-mono">
                        {seg.reading}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}