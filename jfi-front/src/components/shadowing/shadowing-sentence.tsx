'use client';

import React, { useState } from 'react';
import { ShadowingSegment, ShadowingSegmentWord } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Volume2,
  User,
  X,
  BookOpen,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ShadowingSentenceProps {
  segment?: ShadowingSegment | null;
  totalSegments?: number;
  onReplay?: () => void;
  className?: string;
}

// Built-in quick dictionary dictionary for common words and grammar particles
const QUICK_DICT: Record<string, { reading: string; romaji: string; type: string; meaning: string }> = {
  'ある': { reading: 'ある', romaji: 'aru', type: 'Động từ', meaning: 'Có, tồn tại (vật vô tri), ở lại' },
  'いる': { reading: 'いる', romaji: 'iru', type: 'Động từ', meaning: 'Có, ở (người, động vật)' },
  'する': { reading: 'する', romaji: 'suru', type: 'Động từ', meaning: 'Làm, thực hiện' },
  'できる': { reading: 'できる', romaji: 'dekiru', type: 'Động từ', meaning: 'Có thể làm, hoàn thành' },
  '言う': { reading: 'いう', romaji: 'iu', type: 'Động từ', meaning: 'Nói, bảo' },
  '行く': { reading: 'いく', romaji: 'iku', type: 'Động từ', meaning: 'Đi tới' },
  '来る': { reading: 'くる', romaji: 'kuru', type: 'Động từ', meaning: 'Đến, tới' },
  '見る': { reading: 'みる', romaji: 'miru', type: 'Động từ', meaning: 'Nhìn, xem' },
  '思う': { reading: 'おもう', romaji: 'omou', type: 'Động từ', meaning: 'Nghĩ, cảm thấy' },
  '持つ': { reading: 'もつ', romaji: 'motsu', type: 'Động từ', meaning: 'Cầm, nắm, sở hữu' },
  '知る': { reading: 'しる', romaji: 'shiru', type: 'Động từ', meaning: 'Biết, nhận biết' },
  '分かる': { reading: 'わかる', romaji: 'wakaru', type: 'Động từ', meaning: 'Hiểu, rõ ràng' },
  '卵': { reading: 'たまご', romaji: 'tamago', type: 'Danh từ', meaning: 'Quả trứng' },
  '個': { reading: 'こ', romaji: 'ko', type: 'Lượng từ', meaning: 'Cái, quả, chiếc (đếm vật nhỏ)' },
  '人': { reading: 'ひと / にん', romaji: 'hito / nin', type: 'Danh từ', meaning: 'Người' },
  '本': { reading: 'ほん', romaji: 'hon', type: 'Danh từ', meaning: 'Quyển sách, cuốn' },
  '日本': { reading: 'にほん', romaji: 'nihon', type: 'Danh từ', meaning: 'Nhật Bản' },
  '日本語': { reading: 'にほんご', romaji: 'nihongo', type: 'Danh từ', meaning: 'Tiếng Nhật' },
  '今日': { reading: 'きょう', romaji: 'kyou', type: 'Danh từ', meaning: 'Hôm nay' },
  '明日': { reading: 'あした', romaji: 'ashita', type: 'Danh từ', meaning: 'Ngày mai' },
  '会社': { reading: 'かいしゃ', romaji: 'kaisha', type: 'Danh từ', meaning: 'Công ty' },
  '仕事': { reading: 'しごと', romaji: 'shigoto', type: 'Danh từ', meaning: 'Công việc' },
  '先生': { reading: 'せんせい', romaji: 'sensei', type: 'Danh từ', meaning: 'Thầy cô giáo, giáo viên' },
  '学生': { reading: 'がくせい', romaji: 'gakusei', type: 'Danh từ', meaning: 'Học sinh, sinh viên' },
  '開発': { reading: 'かいはつ', romaji: 'kaihatsu', type: 'Danh từ / Động từ', meaning: 'Phát triển (phần mềm, ứng dụng)' },
  '設計': { reading: 'せっけい', romaji: 'sekkei', type: 'Danh từ / Động từ', meaning: 'Thiết kế hệ thống, kiến trúc' },
  'テスト': { reading: 'てすと', romaji: 'tesuto', type: 'Danh từ', meaning: 'Kiểm thử, thử nghiệm' },
  '機能': { reading: 'きのう', romaji: 'kinou', type: 'Danh từ', meaning: 'Chức năng, tính năng' },
  '仕様': { reading: 'しよう', romaji: 'shiyou', type: 'Danh từ', meaning: 'Đặc tả, quy cách yêu cầu' },
  'データ': { reading: 'でーた', romaji: 'deeta', type: 'Danh từ', meaning: 'Dữ liệu (data)' },
  'システム': { reading: 'しすてむ', romaji: 'shisutemu', type: 'Danh từ', meaning: 'Hệ thống (system)' },
  'サーバー': { reading: 'さーばー', romaji: 'saabaa', type: 'Danh từ', meaning: 'Máy chủ (server)' },
  'バグ': { reading: 'ばぐ', romaji: 'bagu', type: 'Danh từ', meaning: 'Lỗi phần mềm (bug)' },
  'エラー': { reading: 'えらー', romaji: 'eraa', type: 'Danh từ', meaning: 'Lỗi phát sinh (error)' },
  'コード': { reading: 'こーど', romaji: 'koodo', type: 'Danh từ', meaning: 'Mã nguồn (code)' },
  'プロジェクト': { reading: 'ぷろじぇくと', romaji: 'purojekuto', type: 'Danh từ', meaning: 'Dự án (project)' },
  'タスク': { reading: 'たすく', romaji: 'tasuku', type: 'Danh từ', meaning: 'Nhiệm vụ, đầu việc (task)' },
  '確認': { reading: 'かくにん', romaji: 'kakunin', type: 'Danh từ / Động từ', meaning: 'Kiểm tra, xác nhận' },
  '修正': { reading: 'しゅうせい', romaji: 'shuusei', type: 'Danh từ / Động từ', meaning: 'Chỉnh sửa, fix lỗi' },
  '対応': { reading: 'たいおう', romaji: 'taiou', type: 'Danh từ / Động từ', meaning: 'Xử lý, ứng phó, hỗ trợ' },
  '実装': { reading: 'じっそう', romaji: 'jissou', type: 'Danh từ / Động từ', meaning: 'Hiện thực hóa, implement tính năng' },
  '問題': { reading: 'もんだい', romaji: 'mondai', type: 'Danh từ', meaning: 'Vấn đề, câu hỏi' },
  '質問': { reading: 'しつもん', romaji: 'shitsumon', type: 'Danh từ', meaning: 'Câu hỏi thắc mắc' },
  '回答': { reading: 'かいとう', romaji: 'kaitou', type: 'Danh từ', meaning: 'Câu trả lời, hồi đáp' },
  '連絡': { reading: 'れんらく', romaji: 'renraku', type: 'Danh từ / Động từ', meaning: 'Liên lạc, thông báo' },
  '相談': { reading: 'そうだん', romaji: 'soudan', type: 'Danh từ / Động từ', meaning: 'Thảo luận, xin ý kiến' },
  '報告': { reading: 'ほうこく', romaji: 'houkoku', type: 'Danh từ / Động từ', meaning: 'Báo cáo tiến độ' },
  '共有': { reading: 'きょうゆう', romaji: 'kyouyuu', type: 'Danh từ / Động từ', meaning: 'Chia sẻ thông tin, share' },
  '完了': { reading: 'かんりょう', romaji: 'kanryou', type: 'Danh từ', meaning: 'Hoàn thành, hoàn tất' },
  '進捗': { reading: 'しんちょく', romaji: 'shinchoku', type: 'Danh từ', meaning: 'Tiến độ dự án' },
  'は': { reading: 'は', romaji: 'wa', type: 'Trợ từ', meaning: 'Trợ từ chỉ chủ đề (Topic marker)' },
  'が': { reading: 'が', romaji: 'ga', type: 'Trợ từ', meaning: 'Trợ từ chỉ chủ ngữ hoặc đối tượng' },
  'を': { reading: 'を', romaji: 'wo', type: 'Trợ từ', meaning: 'Trợ từ chỉ tân ngữ trực tiếp' },
  'に': { reading: 'に', romaji: 'ni', type: 'Trợ từ', meaning: 'Trợ từ chỉ nơi chốn, thời gian, hướng đến' },
  'へ': { reading: 'へ', romaji: 'e', type: 'Trợ từ', meaning: 'Trợ từ chỉ phương hướng di chuyển' },
  'で': { reading: 'で', romaji: 'de', type: 'Trợ từ', meaning: 'Trợ từ chỉ phương tiện, địa điểm hành động' },
  'と': { reading: 'と', romaji: 'to', type: 'Trợ từ', meaning: 'Và, cùng với, nội dung trích dẫn' },
  'から': { reading: 'から', romaji: 'kara', type: 'Trợ từ', meaning: 'Từ, bởi vì, sau khi' },
  'まで': { reading: 'まで', romaji: 'made', type: 'Trợ từ', meaning: 'Đến, cho tới khi' },
  'も': { reading: 'も', romaji: 'mo', type: 'Trợ từ', meaning: 'Cũng, cả, đến tận' },
  'ね': { reading: 'ね', romaji: 'ne', type: 'Trợ từ cuối câu', meaning: 'Nhỉ, nhé (tìm kiếm sự đồng tình)' },
  'よ': { reading: 'よ', romaji: 'yo', type: 'Trợ từ cuối câu', meaning: 'Đấy, nhé (cung cấp thông tin mới)' },
  'さ': { reading: 'さ', romaji: 'sa', type: 'Trợ từ cuối câu', meaning: 'Này, đấy mà (thân mật đời thường)' },
};

function formatSecs(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function ShadowingSentence({
  segment,
  totalSegments = 0,
  onReplay,
  className,
}: ShadowingSentenceProps) {
  const [selectedWord, setSelectedWord] = useState<ShadowingSegmentWord | null>(null);

  if (!segment) {
    return (
      <div className={cn('p-6 text-center bg-stone-900/90 text-stone-400 rounded-2xl border border-stone-800 text-sm', className)}>
        Chọn một câu thoại trong danh sách bên cạnh để bắt đầu luyện tập.
      </div>
    );
  }

  // Speak word using Web Speech API
  const handlePronounce = (textToSpeak: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = 'ja-JP';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Extract tokens
  const words: ShadowingSegmentWord[] =
    segment.metadata?.words && Array.isArray(segment.metadata.words) && segment.metadata.words.length > 0
      ? segment.metadata.words
      : (segment.text || '')
          .split(/([\u4e00-\u9faf]+|[\u3040-\u309f]+|[\u30a0-\u30ff]+|[a-zA-Z0-9]+|[、。！？\s]+)/)
          .filter(Boolean)
          .map((w) => ({
            surface: w,
            reading: w,
            romaji: '',
          }));

  const romajiText = segment.metadata?.romaji || segment.reading || '';
  const translationText = segment.metadata?.translation || '';

  // Get dictionary definition for the selected word
  const dictEntry = selectedWord ? QUICK_DICT[selectedWord.surface] : null;

  return (
    <div
      className={cn(
        'relative p-4 sm:p-5 rounded-2xl bg-stone-900 border border-stone-800 text-white shadow-xl flex flex-col justify-between gap-3 overflow-hidden',
        className
      )}
    >
      {/* Top Header: Badge, Speaker, Timing, Replay button */}
      <div className="flex items-center justify-between gap-2 border-b border-stone-800/80 pb-2.5 text-xs text-stone-400">
        <div className="flex items-center gap-2">
          <Badge
            variant="subtle"
            className="font-bold text-[11px] text-sky-400 bg-sky-950/80 border border-sky-800/60 px-2 py-0.5 rounded-md"
          >
            Câu {segment.sequence} {totalSegments > 0 ? `/ ${totalSegments}` : ''}
          </Badge>

          <span className="font-mono text-stone-400 text-[11px]">
            {formatSecs(segment.start_time)} - {formatSecs(segment.end_time)}
          </span>

          {segment.speaker && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-stone-400">
              <User className="w-3 h-3 text-stone-500" />
              <span>{segment.speaker}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onReplay && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReplay}
              title="Nghe lại câu này"
              className="h-7 px-2 text-stone-300 hover:text-white hover:bg-stone-800 text-xs gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
              <span>Nghe lại</span>
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handlePronounce(segment.text)}
            title="Phát âm tiếng Nhật chuẩn"
            className="h-7 w-7 p-0 text-stone-400 hover:text-white hover:bg-stone-800"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Interactive Subtitle Center Box (Language Reactor Style) */}
      <div className="py-1 space-y-1.5 text-center sm:text-left relative">
        {/* Tier 1: Romaji Reading */}
        {romajiText && (
          <p className="text-xs sm:text-sm font-mono text-stone-400 tracking-wider select-text">
            {romajiText}
          </p>
        )}

        {/* Tier 2: Japanese Text with Interactive Clickable Words */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1 py-1">
          {words.map((w, idx) => {
            const isPunctuation = /^[、。！？\s.,!?]+$/.test(w.surface);
            if (isPunctuation) {
              return (
                <span key={idx} className="text-stone-400 text-xl sm:text-2xl font-bold">
                  {w.surface}
                </span>
              );
            }

            const isSelected = selectedWord?.surface === w.surface;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSelectedWord(isSelected ? null : w);
                  handlePronounce(w.surface);
                }}
                className={cn(
                  'group relative text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight transition-all rounded-md px-1 py-0.5 cursor-pointer select-none leading-none inline-flex flex-col items-center',
                  isSelected
                    ? 'bg-sky-600 text-white shadow-md ring-2 ring-sky-400'
                    : 'text-stone-100 hover:bg-stone-800 hover:text-sky-300'
                )}
                title={`Tra từ: ${w.surface} (${w.reading || ''})`}
              >
                {/* Micro furigana preview if exists */}
                {w.reading && w.reading !== w.surface && (
                  <span className="text-[10px] font-normal text-stone-400 group-hover:text-sky-200 block mb-0.5 font-mono">
                    {w.reading}
                  </span>
                )}
                <span>{w.surface}</span>
              </button>
            );
          })}
        </div>

        {/* Tier 3: Natural Vietnamese Translation */}
        {translationText ? (
          <p className="text-sm sm:text-base text-stone-300 font-medium tracking-normal pt-1 select-text">
            {translationText}
          </p>
        ) : (
          <p className="text-xs text-stone-400 italic pt-1">
            (Bấm vào bất kỳ từ nào để tra cứu cách đọc & ý nghĩa)
          </p>
        )}
      </div>

      {/* Interactive Word Dictionary Card (Popup Modal directly inside subtitle box) */}
      {selectedWord && (
        <div className="mt-2 p-3.5 bg-stone-950/95 border border-sky-500/40 rounded-xl shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold text-sky-400">{selectedWord.surface}</span>
                {selectedWord.reading && selectedWord.reading !== selectedWord.surface && (
                  <span className="text-xs font-mono text-stone-300 bg-stone-800 px-1.5 py-0.5 rounded">
                    {selectedWord.reading}
                  </span>
                )}
                {selectedWord.romaji && (
                  <span className="text-xs font-mono text-stone-400">
                    [{selectedWord.romaji}]
                  </span>
                )}
                {dictEntry?.type && (
                  <Badge variant="outline" className="text-[10px] text-stone-400 border-stone-700 bg-stone-900">
                    {dictEntry.type}
                  </Badge>
                )}
              </div>

              {/* Definition */}
              <div className="text-xs text-stone-200 flex items-start gap-1.5 pt-0.5">
                <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  {dictEntry?.meaning ||
                    selectedWord.meaning ||
                    'Từ vựng trong ngữ cảnh bài học. Nhấp biểu tượng loa để nghe phát âm chuẩn.'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handlePronounce(selectedWord.surface)}
                className="p-1 text-stone-400 hover:text-sky-300 hover:bg-stone-800 rounded transition-colors"
                title="Phát âm"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedWord(null)}
                className="p-1 text-stone-400 hover:text-stone-200 hover:bg-stone-800 rounded transition-colors"
                title="Đóng tra từ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
