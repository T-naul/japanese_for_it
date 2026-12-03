'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  ListTree,
  Volume2,
  X,
} from 'lucide-react';
import { FuriganaText } from '@/components/common/common_fuc';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Grammar } from '@/types';

interface GrammarDetailModalProps {
  item: Grammar | null;
  onClose: () => void;
  onMarkLearned?: (item: Grammar) => void;
  isLearned?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  pagination?: {
    current: number;
    total: number;
  };
}

export default function GrammarDetailModal({
  item,
  onClose,
  onMarkLearned,
  isLearned = false,
  onPrevious,
  onNext,
  pagination,
}: GrammarDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [showFurigana, setShowFurigana] = useState(true);
  const [visibleTranslations, setVisibleTranslations] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    if (!item) return;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [item, onClose]);

  if (!item) return null;

  const meanings = item.meaning
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const examples = [...(item.examples ?? [])].sort((a, b) => a.order - b.order);
  const levelTags = item.tags?.filter((tag) => tag.category.slug === 'level') ?? [];
  const otherTags = item.tags?.filter((tag) => tag.category.slug !== 'level') ?? [];
  const synonyms = item.synonyms_detail ?? [];

  const toggleTranslation = (id: string) => {
    setVisibleTranslations((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const playExample = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-0 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grammar-detail-title"
        tabIndex={-1}
        className="flex h-full max-h-[min(94dvh,900px)] w-full max-w-3xl flex-col overflow-hidden bg-[#faf9f6] text-stone-900 shadow-2xl outline-none sm:rounded-3xl sm:border sm:border-stone-200"
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-indigo-100 bg-indigo-50/80 px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                Chi tiết ngữ pháp
              </p>
              <h2
                id="grammar-detail-title"
                className="truncate text-lg font-extrabold tracking-tight text-stone-900 sm:text-xl"
              >
                {item.pattern}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant={showFurigana ? 'primarySubtle' : 'outline'}
              size="sm"
              aria-pressed={showFurigana}
              onClick={() => setShowFurigana((visible) => !visible)}
              className="hidden sm:inline-flex"
            >
              {showFurigana ? 'Ẩn furigana' : 'Hiện furigana'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="iconSm"
              onClick={onClose}
              aria-label="Đóng chi tiết ngữ pháp"
              className="text-stone-500"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </header>

        <div className="flex shrink-0 justify-end border-b border-stone-200/70 bg-white px-5 py-2 sm:hidden">
          <Button
            type="button"
            variant={showFurigana ? 'primarySubtle' : 'outline'}
            size="sm"
            aria-pressed={showFurigana}
            onClick={() => setShowFurigana((visible) => !visible)}
          >
            {showFurigana ? 'Ẩn furigana' : 'Hiện furigana'}
          </Button>
        </div>

        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
          <div className="space-y-5">
            <Card className="border-indigo-100 bg-indigo-50/50 shadow-none">
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                      Cấu trúc
                    </p>
                    <p className="text-xl font-extrabold leading-relaxed text-stone-900 sm:text-2xl">
                      {showFurigana && item.pattern_with_furigana ? (
                        <FuriganaText text={item.pattern_with_furigana} />
                      ) : (
                        item.pattern
                      )}
                    </p>
                  </div>
                  {levelTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {levelTags.map((tag) => (
                        <Badge key={tag.id} variant="subtle">
                          {tag.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                {item.structure && (
                  <div className="mt-4 border-t border-indigo-100 pt-3">
                    <p className="text-xs font-semibold text-stone-500">Cách chia</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm font-medium leading-relaxed text-stone-700">
                      {item.structure}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {meanings.length > 0 && (
              <SectionCard title="Ý nghĩa" icon={<Lightbulb aria-hidden="true" />}>
                <ul className="space-y-2">
                  {meanings.map((meaning, index) => (
                    <li key={`${index}-${meaning}`} className="flex gap-2.5 text-sm leading-relaxed text-stone-700 sm:text-base">
                      <span className="mt-0.5 font-bold text-indigo-500" aria-hidden="true">•</span>
                      <span>{meaning}</span>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            )}

            {item.explanation && (
              <SectionCard title="Cách dùng" icon={<ListTree aria-hidden="true" />}>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-stone-700 sm:text-base">
                  {item.explanation}
                </p>
              </SectionCard>
            )}

            {otherTags.length > 0 && (
              <div className="flex flex-wrap gap-2" aria-label="Thẻ ngữ pháp">
                {otherTags.map((tag) => (
                  <Badge key={tag.id} variant="secondary">
                    {tag.category.name}: {tag.name}
                  </Badge>
                ))}
              </div>
            )}

            {synonyms.length > 0 && (
              <SectionCard title="Ngữ pháp đồng nghĩa" icon={<BookOpen aria-hidden="true" />}>
                <ul className="space-y-2">
                  {synonyms.map((synonym) => (
                    <li
                      key={synonym.id}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-2.5"
                    >
                      <p className="font-bold text-stone-900">
                        {showFurigana && synonym.pattern_with_furigana ? (
                          <FuriganaText text={synonym.pattern_with_furigana} />
                        ) : (
                          synonym.pattern
                        )}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-stone-600">
                        {synonym.meaning}
                      </p>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            )}

            <section aria-labelledby="grammar-examples-title" className="space-y-3">
              <h3
                id="grammar-examples-title"
                className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-indigo-600"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Ví dụ
              </h3>
              {examples.length > 0 ? (
                <ol className="space-y-3">
                  {examples.map((example, index) => {
                    const translationKey = `${item.id}:${example.id}`;
                    return (
                      <li key={example.id || index}>
                        <Card className="border-stone-200/80 shadow-none">
                          <CardContent className="p-4 sm:p-5">
                            <div className="flex items-start gap-3">
                              <p className="min-w-0 flex-1 text-base font-bold leading-relaxed text-stone-900 sm:text-lg">
                                {showFurigana && example.japanese_with_furigana ? (
                                  <FuriganaText text={example.japanese_with_furigana} />
                                ) : (
                                  example.japanese
                                )}
                              </p>
                              <Button
                                type="button"
                                variant="outline"
                                size="iconSm"
                                aria-label={`Nghe ví dụ ${index + 1}`}
                                onClick={() => playExample(example.japanese)}
                                className="shrink-0 border-indigo-200 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700"
                              >
                                <Volume2 className="h-4 w-4" />
                              </Button>
                            </div>
                            <div className="mt-3 border-t border-stone-100 pt-2.5">
                              <button
                                type="button"
                                aria-expanded={visibleTranslations.has(translationKey)}
                                onClick={() => toggleTranslation(translationKey)}
                                className="text-xs font-semibold text-stone-500 transition-colors hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                              >
                                {visibleTranslations.has(translationKey)
                                  ? example.vietnamese || 'Chưa có bản dịch'
                                  : 'Bấm để xem bản dịch'}
                              </button>
                            </div>
                          </CardContent>
                        </Card>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-6 text-center text-sm text-stone-500">
                  Chưa có ví dụ cho mẫu ngữ pháp này.
                </p>
              )}
            </section>

            {onMarkLearned && (
              <Button
                type="button"
                variant={isLearned ? 'primarySubtle' : 'outline'}
                onClick={() => onMarkLearned(item)}
                className="h-11 w-full border-dashed border-indigo-300 font-bold text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {isLearned ? 'Đã đánh dấu đã học' : 'Đánh dấu đã học'}
              </Button>
            )}
          </div>
        </main>

        {(onPrevious || onNext || pagination) && (
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-indigo-100 bg-indigo-50/80 px-4 py-3 sm:px-7">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPrevious}
              disabled={!onPrevious}
              className="rounded-full border-indigo-100 bg-white text-indigo-700"
            >
              <ChevronLeft className="h-4 w-4" />
              Trước
            </Button>
            {pagination && (
              <span className="text-xs font-bold tabular-nums text-stone-500">
                {pagination.current}/{pagination.total}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onNext}
              disabled={!onNext}
              className="rounded-full border-indigo-100 bg-white text-indigo-700"
            >
              Sau
              <ChevronRight className="h-4 w-4" />
            </Button>
          </footer>
        )}
      </div>
    </div>
  );
}

function SectionCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="border-stone-200/80 shadow-none">
      <CardContent className="p-4 sm:p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-indigo-600">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 [&_svg]:h-4 [&_svg]:w-4">
            {icon}
          </span>
          {title}
        </h3>
        {children}
      </CardContent>
    </Card>
  );
}