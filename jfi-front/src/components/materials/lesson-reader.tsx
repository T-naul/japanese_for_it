'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  MaterialLesson,
  MaterialSection,
  ExtractedGrammarCandidate,
  ExtractedVocabularyCandidate,
} from '@/types';
import { userMaterialsApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  FileText,
  ExternalLink,
  MessageSquare,
  HelpCircle,
  Info,
  Loader2,
  Volume2,
  Sparkles,
  Layers,
  RotateCw,
  Shuffle,
  Check,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Award,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { InteractiveExercise } from '@/types';

interface LessonReaderProps {
  materialId: string;
  lesson: MaterialLesson;
  sections: MaterialSection[];
  prevLessonId?: string | null;
  nextLessonId?: string | null;
  initialCompleted?: boolean;
  onCompletedChange?: (completed: boolean) => void;
}

export function LessonReader({
  materialId,
  lesson,
  sections,
  prevLessonId,
  nextLessonId,
  initialCompleted = false,
  onCompletedChange,
}: LessonReaderProps) {
  const [isCompleted, setIsCompleted] = useState<boolean>(initialCompleted || !!lesson.is_completed);
  const [isCompleting, setIsCompleting] = useState<boolean>(false);

  const handleComplete = async () => {
    setIsCompleting(true);
    try {
      const res = await userMaterialsApi.completeLesson(materialId, lesson.id);
      if (res && res.completed) {
        setIsCompleted(true);
        if (onCompletedChange) onCompletedChange(true);
      }
    } catch (err) {
      console.error('Failed to complete lesson:', err);
    } finally {
      setIsCompleting(false);
    }
  };

  const sortedSections = [...sections].sort((a, b) => a.order - b.order);

  return (
    <article className="space-y-8 max-w-4xl mx-auto">
      {/* Lesson Heading */}
      <header className="border-b border-stone-200/80 pb-6 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-wider text-stone-500 uppercase">
            Bài học số {lesson.lesson_number}
          </span>
          {isCompleted && (
            <Badge variant="success" className="gap-1 text-xs">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã hoàn thành</span>
            </Badge>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          {lesson.title || `Bài học ${lesson.lesson_number}`}
        </h1>

        {lesson.description && (
          <p className="text-sm text-stone-500 leading-relaxed">
            {lesson.description}
          </p>
        )}

        {(lesson.page_start || lesson.page_end) && (
          <div className="flex items-center gap-1.5 text-xs text-stone-400 font-mono">
            <span>Trang trong tài liệu:</span>
            <span className="font-semibold text-stone-600">
              {lesson.page_start || 1} - {lesson.page_end || lesson.page_start || 1}
            </span>
          </div>
        )}
      </header>

      {/* Sections in reading order */}
      <div className="space-y-6">
        {sortedSections.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-stone-200 text-stone-400 text-sm">
            Nội dung bài học này đang được chuẩn bị.
          </div>
        ) : (
          sortedSections.map((sec) => (
            <SectionBlock key={sec.id} section={sec} />
          ))
        )}
      </div>

      {/* Bottom Completion & Navigation Actions */}
      <footer className="pt-8 pb-12 border-t border-stone-200/80 space-y-6">
        {/* Completion Action */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-stone-200 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-0.5 text-center sm:text-left">
            <h4 className="text-sm font-bold text-stone-900">
              {isCompleted ? 'Bài học đã hoàn thành' : 'Đánh dấu hoàn thành bài học?'}
            </h4>
            <p className="text-xs text-stone-500">
              {isCompleted
                ? 'Nội dung bài học này đã được lưu vào tiến độ học tập của bạn.'
                : 'Sau khi đọc và học xong, hãy nhấn nút bên dưới để ghi nhận tiến độ.'}
            </p>
          </div>

          <Button
            onClick={handleComplete}
            disabled={isCompleting}
            variant={isCompleted ? 'outline' : 'default'}
            size="default"
            className="w-full sm:w-auto font-semibold gap-2 shadow-xs shrink-0"
          >
            {isCompleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : isCompleted ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Đã ghi nhận hoàn thành</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Đánh dấu hoàn thành bài học</span>
              </>
            )}
          </Button>
        </div>

        {/* Previous & Next Lesson Navigation */}
        <div className="flex items-center justify-between gap-4 pt-2">
          {prevLessonId ? (
            <Button asChild variant="outline" size="sm" className="gap-1.5 border-stone-200">
              <Link href={`/materials/${materialId}/lessons/${prevLessonId}`}>
                <ArrowLeft className="w-4 h-4" />
                <span>Bài trước</span>
              </Link>
            </Button>
          ) : (
            <div />
          )}

          <Button asChild variant="ghost" size="sm" className="text-xs text-stone-500">
            <Link href={`/materials/${materialId}`}>
              Quay lại danh sách bài học
            </Link>
          </Button>

          {nextLessonId ? (
            <Button asChild size="sm" className="gap-1.5 shadow-xs">
              <Link href={`/materials/${materialId}/lessons/${nextLessonId}`}>
                <span>Bài tiếp theo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          ) : (
            <div />
          )}
        </div>
      </footer>
    </article>
  );
}

function speakJapanese(text: string) {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }
}

function SectionBlock({ section }: { section: MaterialSection }) {
  const type = section.section_type || 'text';
  const grammarCandidates: ExtractedGrammarCandidate[] = section.data?.grammar_candidates || [];
  const vocabCandidates: ExtractedVocabularyCandidate[] = section.data?.vocabulary_candidates || [];

  return (
    <div className="space-y-4">
      {/* 1. Vocabulary Section with Flashcard mode */}
      {type === 'vocabulary' && (
        <VocabularySectionBlock section={section} candidates={vocabCandidates} />
      )}

      {/* 2. Grammar Section */}
      {type === 'grammar' && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-stone-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-violet-50 text-violet-600">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-stone-800 uppercase tracking-wider">
                {section.title || 'Ngữ pháp trọng tâm'}
              </span>
            </div>

            {section.grammar && (
              <Link
                href={`/grammar?search=${encodeURIComponent(section.grammar.pattern)}`}
                className="inline-flex items-center gap-1 text-[11px] text-violet-600 hover:text-violet-800 font-medium"
              >
                <span>Xem trong sổ ngữ pháp</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>

          {section.content && (
            <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line font-sans">
              {section.content}
            </p>
          )}

          {grammarCandidates.length > 0 && (
            <GrammarCandidatesList candidates={grammarCandidates} />
          )}
        </div>
      )}

      {/* 3. Dialogue Section */}
      {type === 'dialogue' && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-stone-200 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
            <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <MessageSquare className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold text-stone-800 uppercase tracking-wider">
              {section.title || 'Hội thoại thực tế'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-stone-50/80 border border-stone-100 text-sm text-stone-900 leading-relaxed whitespace-pre-line font-sans">
            {section.content}
          </div>
        </div>
      )}

      {/* 4. Interactive Exercise Section */}
      {type === 'exercise' && (
        <InteractiveExerciseBlock section={section} />
      )}

      {/* 5. Note or Explanation */}
      {(type === 'note' || type === 'explanation') && (
        <div className="p-5 sm:p-6 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-2">
          <div className="flex items-center gap-2 text-stone-700 border-b border-stone-200 pb-2">
            <Info className="w-4 h-4 text-stone-500" />
            <span className="text-xs font-bold uppercase tracking-wider">
              {section.title || 'Ghi chú & Giải thích'}
            </span>
          </div>
          <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line font-sans">
            {section.content}
          </p>
        </div>
      )}

      {/* 6. Default Text Section (Overview / General) */}
      {type !== 'vocabulary' && type !== 'grammar' && type !== 'dialogue' && type !== 'exercise' && type !== 'note' && type !== 'explanation' && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-stone-200 shadow-2xs space-y-4">
          {section.title && (
            <h3 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight flex items-center gap-2 border-b border-stone-100 pb-2.5">
              <Layers className="w-4 h-4 text-stone-500" />
              <span>{section.title}</span>
            </h3>
          )}
          {section.content && (
            <p className="text-sm sm:text-base text-stone-800 leading-relaxed whitespace-pre-line font-sans">
              {section.content}
            </p>
          )}

          {grammarCandidates.length > 0 && (
            <div className="pt-2 border-t border-stone-100 space-y-3">
              <h4 className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-violet-600" />
                <span>Các mẫu ngữ pháp trong phần này</span>
              </h4>
              <GrammarCandidatesList candidates={grammarCandidates} />
            </div>
          )}

          {vocabCandidates.length > 0 && (
            <div className="pt-2 border-t border-stone-100 space-y-3">
              <h4 className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                <span>Từ vựng & Chữ Hán trong phần này</span>
              </h4>
              <VocabularyCandidatesList candidates={vocabCandidates} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function VocabularySectionBlock({
  section,
  candidates,
}: {
  section: MaterialSection;
  candidates: ExtractedVocabularyCandidate[];
}) {
  const [viewMode, setViewMode] = useState<'list' | 'flashcard'>('list');

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white border border-stone-200 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
            <BookOpen className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-stone-800 uppercase tracking-wider">
            {section.title || 'Từ vựng & Chữ Hán'}
          </span>
          {candidates.length > 0 && (
            <Badge variant="secondary" className="text-[11px] font-medium bg-stone-100 text-stone-700">
              {candidates.length} từ
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Tab Switcher: Danh sách vs Flashcard */}
          {candidates.length > 0 && (
            <div className="inline-flex items-center rounded-lg bg-stone-100 p-0.5 text-xs font-medium text-stone-600">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={cn(
                  'px-2.5 py-1 rounded-md transition-all',
                  viewMode === 'list'
                    ? 'bg-white text-stone-900 shadow-xs font-bold'
                    : 'hover:text-stone-900'
                )}
              >
                Danh sách
              </button>
              <button
                type="button"
                onClick={() => setViewMode('flashcard')}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-all',
                  viewMode === 'flashcard'
                    ? 'bg-white text-indigo-600 shadow-xs font-bold'
                    : 'hover:text-stone-900'
                )}
              >
                <Sparkles className="w-3 h-3 text-indigo-500" />
                <span>Thẻ Flashcard</span>
              </button>
            </div>
          )}

          {section.vocabulary && (
            <Link
              href={`/vocab?search=${encodeURIComponent(section.vocabulary.kanji || section.vocabulary.hiragana)}`}
              className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-medium ml-1"
            >
              <span>Xem sổ từ vựng</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>
      </div>

      {section.content && (
        <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line font-sans">
          {section.content}
        </p>
      )}

      {/* View Mode Content */}
      {candidates.length > 0 && (
        <>
          {viewMode === 'list' ? (
            <VocabularyCandidatesList candidates={candidates} />
          ) : (
            <FlashcardViewer candidates={candidates} />
          )}
        </>
      )}
    </div>
  );
}

function FlashcardViewer({ candidates }: { candidates: ExtractedVocabularyCandidate[] }) {
  const [cards, setCards] = useState<ExtractedVocabularyCandidate[]>(candidates);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [knownStatus, setKnownStatus] = useState<Record<number, boolean>>({});

  const total = cards.length;
  if (total === 0) return null;

  const current = cards[currentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % total);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  };

  const handleShuffle = () => {
    setIsFlipped(false);
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setKnownStatus({});
  };

  const markKnown = (status: boolean) => {
    setKnownStatus((prev) => ({ ...prev, [currentIndex]: status }));
    handleNext();
  };

  const knownCount = Object.values(knownStatus).filter(Boolean).length;

  return (
    <div className="max-w-xl mx-auto space-y-4 pt-2 pb-1">
      {/* Progress & Controls Bar */}
      <div className="flex items-center justify-between text-xs text-stone-600 px-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-stone-800">
            Thẻ {currentIndex + 1} / {total}
          </span>
          {knownCount > 0 && (
            <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">
              Đã thuộc {knownCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleShuffle}
          className="inline-flex items-center gap-1 text-xs text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 px-2 py-1 rounded-md transition-colors"
        >
          <Shuffle className="w-3 h-3" />
          <span>Xáo trộn</span>
        </button>
      </div>

      {/* Progress bar line */}
      <div className="w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
        <div
          className="bg-indigo-600 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
        />
      </div>

      {/* The 3D-styled Flashcard Card */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsFlipped(!isFlipped)}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            setIsFlipped(!isFlipped);
          } else if (e.key === 'ArrowRight') {
            handleNext();
          } else if (e.key === 'ArrowLeft') {
            handlePrev();
          }
        }}
        className={cn(
          'relative w-full min-h-[220px] sm:min-h-[250px] p-6 sm:p-8 rounded-2xl cursor-pointer select-none transition-all duration-300 flex flex-col items-center justify-center text-center shadow-sm border',
          isFlipped
            ? 'bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/60 border-indigo-200/90 shadow-indigo-100/50'
            : 'bg-gradient-to-br from-white via-stone-50/60 to-white border-stone-200 hover:border-indigo-300 hover:shadow-md'
        )}
      >
        <span className="absolute top-3.5 right-4 text-[11px] font-medium text-stone-400 bg-stone-100/80 px-2 py-0.5 rounded-full">
          {isFlipped ? 'Mặt sau (Giải nghĩa)' : 'Mặt trước (Nhấn để lật)'}
        </span>

        {!isFlipped ? (
          /* FRONT SIDE */
          <div className="space-y-4 flex flex-col items-center justify-center">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-stone-900 font-sans tracking-wide">
              {current.surface}
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakJapanese(current.surface);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors"
              >
                <Volume2 className="w-4 h-4" />
                <span>Phát âm</span>
              </button>
            </div>

            <p className="text-xs text-stone-400 pt-2 flex items-center gap-1">
              <RotateCw className="w-3 h-3" />
              <span>Chạm hoặc bấm phím Cách để lật thẻ</span>
            </p>
          </div>
        ) : (
          /* BACK SIDE */
          <div className="space-y-3 flex flex-col items-center justify-center">
            {current.reading && current.reading !== current.surface && (
              <p className="text-xl sm:text-2xl font-bold text-indigo-600 font-mono">
                【{current.reading}】
              </p>
            )}

            <h3 className="text-lg sm:text-xl font-bold text-stone-900">
              {current.surface}
            </h3>

            {current.meaning && (
              <p className="text-sm sm:text-base text-stone-700 max-w-md font-sans pt-1">
                {current.meaning}
              </p>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakJapanese(current.surface);
              }}
              className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-indigo-600 pt-2"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Nghe lại phát âm</span>
            </button>
          </div>
        )}
      </div>

      {/* Card Navigation Controls */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrev}
          className="gap-1 text-xs border-stone-200"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Thẻ trước</span>
        </Button>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => markKnown(false)}
            className="text-xs text-amber-700 hover:text-amber-800 hover:bg-amber-50 border-amber-200 gap-1"
          >
            <X className="w-3.5 h-3.5 text-amber-600" />
            <span>Chưa nhớ</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => markKnown(true)}
            className="text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 border-emerald-200 gap-1 font-semibold"
          >
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>Đã nhớ</span>
          </Button>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleNext}
          className="gap-1 text-xs"
        >
          <span>Thẻ tiếp</span>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

function InteractiveExerciseBlock({ section }: { section: MaterialSection }) {
  const rawExercises: InteractiveExercise[] = section.data?.exercises || [];

  // Fallback parsing if section.data.exercises is not available yet
  const exercises: InteractiveExercise[] = React.useMemo(() => {
    if (rawExercises && rawExercises.length > 0) {
      return rawExercises;
    }
    const text = section.content || '';
    const parsed: InteractiveExercise[] = [];
    const lines = text.split('\n');
    let currentPart = 'Bài tập vận dụng';
    let qId = 1;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.match(/^([I|V|X]+|[A-Z])[\.\:\s]+/i) && !line.match(/^[0-9]+[\.\:]/)) {
        currentPart = line;
        continue;
      }

      const qMatch = line.match(/^([0-9]{1,2})[\.\:\s]+(.*)/);
      if (qMatch) {
        const qText = qMatch[2].trim();
        const choiceMatch = qText.match(/[\[〔【](.*?)[]〕】]/);
        let opts: string[] = [];
        if (choiceMatch) {
          const rawOpts = choiceMatch[1];
          opts = rawOpts.includes('/')
            ? rawOpts.split('/').map((s) => s.trim()).filter(Boolean)
            : rawOpts.split(/\s+/).map((s) => s.trim()).filter(Boolean);
        }

        parsed.push({
          id: qId++,
          part_title: currentPart,
          type: opts.length >= 2 ? 'multiple_choice' : 'fill_blank',
          question: qText,
          options: opts,
          correct_answer: '',
          explanation: '',
        });
      }
    }
    return parsed;
  }, [rawExercises, section.content]);

  const [answers, setAnswers] = useState<Record<string | number, string>>({});
  const [isChecked, setIsChecked] = useState<boolean>(false);
  const [showOriginal, setShowOriginal] = useState<boolean>(false);

  // Group exercises by part_title
  const groupedParts = React.useMemo(() => {
    const groups: Record<string, InteractiveExercise[]> = {};
    for (const ex of exercises) {
      const part = ex.part_title || 'Bài tập vận dụng';
      if (!groups[part]) groups[part] = [];
      groups[part].push(ex);
    }
    return groups;
  }, [exercises]);

  const handleSelectOption = (exId: string | number, option: string) => {
    if (isChecked) return;
    setAnswers((prev) => ({ ...prev, [exId]: option }));
  };

  const handleInputChange = (exId: string | number, val: string) => {
    if (isChecked) return;
    setAnswers((prev) => ({ ...prev, [exId]: val }));
  };

  const handleReset = () => {
    setAnswers({});
    setIsChecked(false);
  };

  // Score calculation
  const totalQuestionsWithAnswers = exercises.filter((ex) => !!ex.correct_answer).length;
  let correctCount = 0;
  if (totalQuestionsWithAnswers > 0) {
    for (const ex of exercises) {
      if (!ex.correct_answer) continue;
      const userAns = (answers[ex.id] || '').trim().toLowerCase();
      const trueAns = ex.correct_answer.trim().toLowerCase();
      if (userAns === trueAns) {
        correctCount += 1;
      }
    }
  }

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-amber-50/40 border border-amber-200/80 shadow-2xs space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wider">
              {section.title || 'Luyện tập & Bài tập vận dụng'}
            </h3>
            <p className="text-[11px] text-amber-700">
              Điền câu trả lời hoặc chọn đáp án đúng rồi bấm &quot;Kiểm tra đáp án&quot;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowOriginal(!showOriginal)}
            className="text-xs text-amber-800 hover:text-amber-950 hover:bg-amber-100/50 gap-1 h-8"
          >
            {showOriginal ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showOriginal ? 'Ẩn văn bản gốc' : 'Xem văn bản gốc'}</span>
          </Button>

          {isChecked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="text-xs border-amber-200 text-amber-900 hover:bg-amber-100/60 gap-1 h-8"
            >
              <RotateCw className="w-3 h-3" />
              <span>Làm lại</span>
            </Button>
          )}
        </div>
      </div>

      {/* Optional Original Text Display */}
      {showOriginal && section.content && (
        <div className="p-4 rounded-xl bg-white/80 border border-amber-100 text-xs sm:text-sm text-stone-800 whitespace-pre-line font-sans">
          {section.content}
        </div>
      )}

      {/* Score Banner when checked */}
      {isChecked && totalQuestionsWithAnswers > 0 && (
        <div className="p-4 rounded-xl bg-white border border-amber-200 shadow-xs flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 text-amber-800">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-stone-900">
                Kết quả bài tập: {correctCount} / {totalQuestionsWithAnswers} câu đúng (
                {Math.round((correctCount / totalQuestionsWithAnswers) * 100)}%)
              </p>
              <p className="text-xs text-stone-500">
                {correctCount === totalQuestionsWithAnswers
                  ? 'Xuất sắc! Bạn đã trả lời đúng toàn bộ câu hỏi.'
                  : 'Hãy xem lại đáp án và lời giải chi tiết cho các câu chưa chính xác.'}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="text-xs"
          >
            Thực hành lại
          </Button>
        </div>
      )}

      {/* Question Groups */}
      {Object.entries(groupedParts).map(([partTitle, partQuestions], pIdx) => (
        <div key={pIdx} className="space-y-3 pt-1">
          <h4 className="text-xs sm:text-sm font-bold text-amber-900 bg-amber-100/60 px-3 py-1.5 rounded-lg border border-amber-200/50">
            {partTitle}
          </h4>

          <div className="space-y-2.5">
            {partQuestions.map((ex, qIdx) => {
              const userVal = (answers[ex.id] || '').trim();
              const hasAnswerKey = !!ex.correct_answer;
              const isCorrect =
                isChecked && hasAnswerKey && userVal.toLowerCase() === (ex.correct_answer || '').trim().toLowerCase();
              const isWrong = isChecked && hasAnswerKey && !isCorrect;

              return (
                <div
                  key={ex.id || qIdx}
                  className={cn(
                    'p-3.5 sm:p-4 rounded-xl bg-white border transition-all text-xs sm:text-sm space-y-2.5',
                    isChecked
                      ? isCorrect
                        ? 'border-emerald-300 bg-emerald-50/30'
                        : isWrong
                        ? 'border-rose-300 bg-rose-50/20'
                        : 'border-stone-200'
                      : 'border-stone-200/90 hover:border-amber-300 shadow-2xs'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-stone-900 font-sans leading-relaxed flex-1">
                      {ex.question}
                    </p>

                    {isChecked && hasAnswerKey && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0',
                          isCorrect
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        )}
                      >
                        {isCorrect ? (
                          <>
                            <Check className="w-3 h-3" /> Đúng
                          </>
                        ) : (
                          <>
                            <X className="w-3 h-3" /> Chưa đúng
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Multiple Choice Options or Fill-in Blank */}
                  {ex.type === 'multiple_choice' && ex.options && ex.options.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {ex.options.map((opt, oIdx) => {
                        const isSelected = userVal === opt;
                        const isOptCorrect = isChecked && ex.correct_answer === opt;

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={isChecked}
                            onClick={() => handleSelectOption(ex.id, opt)}
                            className={cn(
                              'px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-sans transition-all',
                              isSelected
                                ? isChecked
                                  ? isCorrect
                                    ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                                    : 'bg-rose-600 text-white border-rose-600 font-bold'
                                  : 'bg-amber-600 text-white border-amber-600 font-semibold shadow-xs'
                                : isChecked && isOptCorrect
                                ? 'bg-emerald-100 border-emerald-300 text-emerald-900 font-bold'
                                : 'bg-stone-50 hover:bg-amber-50 text-stone-800 border-stone-200'
                            )}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    /* Fill-in the blank input field */
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-xs text-stone-500 font-medium">Điền đáp án:</span>
                      <input
                        type="text"
                        disabled={isChecked}
                        value={answers[ex.id] || ''}
                        onChange={(e) => handleInputChange(ex.id, e.target.value)}
                        placeholder="Nhập trợ từ hoặc từ..."
                        className={cn(
                          'px-3 py-1 text-xs sm:text-sm rounded-lg border focus:outline-hidden font-sans transition-all max-w-[200px]',
                          isChecked
                            ? isCorrect
                              ? 'border-emerald-400 bg-emerald-50/50 font-bold text-emerald-900'
                              : 'border-rose-400 bg-rose-50/50 font-bold text-rose-900'
                            : 'border-stone-300 bg-white focus:border-amber-500 focus:ring-1 focus:ring-amber-400'
                        )}
                      />
                    </div>
                  )}

                  {/* Feedback Explanation when Checked */}
                  {isChecked && (
                    <div className="pt-2 border-t border-stone-100 text-xs space-y-1">
                      {hasAnswerKey && !isCorrect && (
                        <p className="text-emerald-700 font-semibold">
                          Đáp án đúng: <span className="underline font-bold">{ex.correct_answer}</span>
                        </p>
                      )}
                      {ex.explanation && (
                        <p className="text-stone-600 italic">
                          💡 Giải thích: {ex.explanation}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Submit / Check Answer Button */}
      {exercises.length > 0 && !isChecked && (
        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            size="default"
            onClick={() => setIsChecked(true)}
            className="gap-2 bg-amber-600 hover:bg-amber-700 text-white font-bold px-6 shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Kiểm tra đáp án</span>
          </Button>
        </div>
      )}
    </div>
  );
}

function GrammarCandidatesList({ candidates }: { candidates: ExtractedGrammarCandidate[] }) {
  if (!candidates || candidates.length === 0) return null;

  return (
    <div className="space-y-3 pt-1">
      {candidates.map((g, idx) => (
        <div
          key={idx}
          className="p-3.5 sm:p-4 rounded-xl bg-violet-50/40 border border-violet-100/90 hover:border-violet-200 transition-colors space-y-2 text-xs sm:text-sm"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base text-violet-950 font-sans tracking-wide">
                {g.pattern}
              </span>
              <button
                type="button"
                onClick={() => speakJapanese(g.pattern)}
                title="Phát âm mẫu câu"
                className="p-1 rounded text-stone-400 hover:text-violet-600 hover:bg-violet-100/60 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {g.meaning && (
              <span className="text-xs font-semibold text-stone-700 bg-white px-2 py-0.5 rounded-md border border-stone-200">
                {g.meaning}
              </span>
            )}
          </div>

          {g.structure && g.structure !== g.pattern && (
            <div className="text-xs text-stone-600 font-mono bg-white/80 p-2 rounded-lg border border-violet-100">
              <span className="font-bold text-stone-700 mr-1.5">Cấu trúc:</span>
              <span className="text-violet-800">{g.structure}</span>
            </div>
          )}

          {g.example && (
            <div className="pt-1 space-y-0.5 border-t border-violet-100/60 text-xs">
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold text-stone-500">Ví dụ:</span>
                <span className="font-medium text-stone-900 font-sans">{g.example}</span>
                <button
                  type="button"
                  onClick={() => speakJapanese(g.example || '')}
                  title="Phát âm câu ví dụ"
                  className="p-0.5 text-stone-400 hover:text-violet-600"
                >
                  <Volume2 className="w-3 h-3" />
                </button>
              </div>
              {g.example_meaning && (
                <p className="text-stone-500 italic pl-5">
                  ({g.example_meaning})
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function VocabularyCandidatesList({ candidates }: { candidates: ExtractedVocabularyCandidate[] }) {
  if (!candidates || candidates.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
      {candidates.map((v, idx) => (
        <div
          key={idx}
          className="p-3 rounded-xl bg-stone-50/80 border border-stone-200/80 hover:bg-white hover:border-indigo-200 hover:shadow-xs transition-all flex items-start justify-between gap-2"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-sm sm:text-base text-stone-900 font-sans">
                {v.surface}
              </span>
              {v.reading && v.reading !== v.surface && (
                <span className="text-xs text-stone-500 font-mono">
                  【{v.reading}】
                </span>
              )}
            </div>
            {v.meaning && (
              <p className="text-xs text-stone-600 line-clamp-2">
                {v.meaning}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => speakJapanese(v.surface)}
            title="Phát âm từ này"
            className="p-1 rounded text-stone-400 hover:text-indigo-600 hover:bg-stone-100 shrink-0 mt-0.5"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
