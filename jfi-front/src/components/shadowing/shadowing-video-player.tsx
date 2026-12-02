'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ShadowingSegment } from '@/types';
import { cn } from '@/lib/utils';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Repeat,
  Volume2,
  VolumeX,
  PauseCircle,
  Maximize,
  Minimize,
} from 'lucide-react';

interface ShadowingVideoPlayerProps {
  videoUrl?: string | null;
  segments: ShadowingSegment[];
  currentSegment?: ShadowingSegment | null;
  onSelectSegment: (segment: ShadowingSegment) => void;
  onTimeUpdate?: (currentTime: number) => void;
  className?: string;
}

const SPEEDS = [0.75, 1.0, 1.25];
const HIDE_CONTROLS_DELAY = 2500;

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/** Nút icon dùng chung trong thanh điều khiển overlay */
function ControlButton({
  active,
  activeClassName,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  activeClassName?: string;
}) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1 h-8 min-w-8 px-1.5 rounded-md text-white/90 text-xs font-medium transition-colors cursor-pointer',
        'hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
        active && (activeClassName || 'bg-white/25 text-white'),
        className
      )}
    >
      {children}
    </button>
  );
}

export function ShadowingVideoPlayer({
  videoUrl,
  segments,
  currentSegment,
  onSelectSegment,
  onTimeUpdate,
  className,
}: ShadowingVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [autoPause, setAutoPause] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);

  // Controls luôn hiện khi đang tạm dừng; khi đang phát thì tự ẩn sau vài giây
  const controlsVisible = showControls || !isPlaying;

  // Hiện controls và hẹn giờ ẩn lại
  const wakeControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setShowControls(false), HIDE_CONTROLS_DELAY);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Play / Pause toggle
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => { });
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, []);

  // Click vào video: trên cảm ứng, lần chạm đầu chỉ hiện controls (giống YouTube mobile)
  const handleVideoClick = () => {
    if (lastPointerTypeRef.current === 'touch' && !controlsVisible) {
      wakeControls();
      return;
    }
    togglePlay();
    wakeControls();
  };

  // Seek time
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;
    const newTime = parseFloat(e.target.value);
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  // Replay current segment
  const replayCurrentSegment = useCallback(() => {
    if (!videoRef.current || !currentSegment) return;
    videoRef.current.currentTime = currentSegment.start_time;
    videoRef.current.play().catch(() => { });
    setIsPlaying(true);
  }, [currentSegment]);

  // Jump to Previous segment
  const handlePrevSegment = useCallback(() => {
    if (!segments || segments.length === 0) return;
    const currentIndex = currentSegment
      ? segments.findIndex((s) => s.id === currentSegment.id)
      : -1;
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : 0;
    const target = segments[prevIndex];
    onSelectSegment(target);
    if (videoRef.current) {
      videoRef.current.currentTime = target.start_time;
      videoRef.current.play().catch(() => { });
      setIsPlaying(true);
    }
  }, [currentSegment, onSelectSegment, segments]);

  // Jump to Next segment
  const handleNextSegment = useCallback(() => {
    if (!segments || segments.length === 0) return;
    const currentIndex = currentSegment
      ? segments.findIndex((s) => s.id === currentSegment.id)
      : -1;
    const nextIndex =
      currentIndex !== -1 && currentIndex < segments.length - 1
        ? currentIndex + 1
        : segments.length - 1;
    const target = segments[nextIndex];
    onSelectSegment(target);
    if (videoRef.current) {
      videoRef.current.currentTime = target.start_time;
      videoRef.current.play().catch(() => { });
      setIsPlaying(true);
    }
  }, [currentSegment, onSelectSegment, segments]);

  // Speed: bấm để chuyển vòng 0.75x → 1x → 1.25x
  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackSpeed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setPlaybackSpeed(next);
    if (videoRef.current) {
      videoRef.current.playbackRate = next;
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  // Fullscreen trên cả khung (để controls overlay vẫn hiển thị)
  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { });
    } else {
      el.requestFullscreen?.().catch(() => { });
    }
  };

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Synchronize timeupdate and segment boundary checks
  const handleVideoTimeUpdate = () => {
    if (!videoRef.current) return;
    const curr = videoRef.current.currentTime;
    setCurrentTime(curr);
    if (onTimeUpdate) onTimeUpdate(curr);

    // Loop logic: if looping enabled and reached end of current segment
    if (isLooping && currentSegment) {
      if (curr >= currentSegment.end_time) {
        videoRef.current.currentTime = currentSegment.start_time;
        videoRef.current.play().catch(() => { });
        return;
      }
    }

    // Auto-pause logic: if autoPause enabled and reached end of segment
    if (autoPause && currentSegment && !isLooping) {
      if (curr >= currentSegment.end_time) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  // Seek to segment when currentSegment changes externally (e.g. clicked in list)
  useEffect(() => {
    if (currentSegment && videoRef.current) {
      const diff = Math.abs(videoRef.current.currentTime - currentSegment.start_time);
      if (diff > 1.0) {
        videoRef.current.currentTime = currentSegment.start_time;
      }
    }
  }, [currentSegment]);

  // Keyboard shortcut listeners (Space, R, Alt+←, Alt+→, F)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
        wakeControls();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        replayCurrentSegment();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'ArrowLeft' && e.altKey) {
        e.preventDefault();
        handlePrevSegment();
      } else if (e.code === 'ArrowRight' && e.altKey) {
        e.preventDefault();
        handleNextSegment();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, wakeControls, replayCurrentSegment, handlePrevSegment, handleNextSegment]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className={cn('w-full', className)}>
      {/* Khung video + controls overlay */}
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          lastPointerTypeRef.current = e.pointerType;
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') wakeControls();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse' && isPlaying) setShowControls(false);
        }}
        className={cn(
          'relative bg-black overflow-hidden flex items-center justify-center select-none',
          isFullscreen
            ? 'w-screen h-screen'
            : 'w-full aspect-video max-h-[360px] sm:max-h-[380px] rounded-2xl shadow-md border border-stone-800',
          isPlaying && !controlsVisible && 'cursor-none'
        )}
      >
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            onTimeUpdate={handleVideoTimeUpdate}
            onLoadedMetadata={() => {
              if (videoRef.current) {
                setDuration(videoRef.current.duration || 0);
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onClick={handleVideoClick}
            playsInline
            className="w-full h-full object-contain cursor-pointer"
          />
        ) : (
          <div className="text-stone-400 text-sm text-center p-6">
            Đang tải dữ liệu video...
          </div>
        )}

        {/* Nút Play lớn ở giữa khi đang tạm dừng */}
        {videoUrl && !isPlaying && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-black/55 backdrop-blur-sm text-white">
              <Play className="w-6 h-6 ml-0.5 fill-white" />
            </div>
          </div>
        )}

        {/* Controls overlay (nằm trong khung video) */}
        {videoUrl && (
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 px-2.5 sm:px-3 pt-12 pb-2 bg-gradient-to-t from-black/85 via-black/45 to-transparent transition-opacity duration-200',
              controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
            )}
          >
            {/* Progress bar */}
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              aria-label="Thanh thời gian video"
              style={{
                background: `linear-gradient(to right, #6366f1 ${progressPercent}%, rgba(255,255,255,0.3) ${progressPercent}%)`,
              }}
              className="block w-full h-1 rounded-full appearance-none cursor-pointer accent-indigo-500 hover:h-1.5 transition-all"
            />

            {/* Buttons row */}
            <div className="mt-1.5 flex items-center justify-between gap-1">
              {/* Left: prev, replay, play/pause, next, time */}
              <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                <ControlButton
                  onClick={handlePrevSegment}
                  title="Câu trước (Alt + Trái)"
                  aria-label="Câu trước"
                >
                  <SkipBack className="w-4 h-4" />
                </ControlButton>

                <ControlButton
                  onClick={replayCurrentSegment}
                  title="Nghe lại câu này (Phím R)"
                  aria-label="Nghe lại câu này"
                >
                  <RotateCcw className="w-4 h-4" />
                </ControlButton>

                <ControlButton
                  onClick={togglePlay}
                  title={isPlaying ? 'Tạm dừng (Phím Space)' : 'Phát (Phím Space)'}
                  aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                  className="h-9 min-w-9"
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-white" />
                  ) : (
                    <Play className="w-5 h-5 fill-white" />
                  )}
                </ControlButton>

                <ControlButton
                  onClick={handleNextSegment}
                  title="Câu tiếp theo (Alt + Phải)"
                  aria-label="Câu tiếp theo"
                >
                  <SkipForward className="w-4 h-4" />
                </ControlButton>

                <span className="ml-1 text-[11px] sm:text-xs text-white/90 font-mono whitespace-nowrap">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              {/* Right: auto-pause, loop, speed, mute, fullscreen */}
              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                <ControlButton
                  onClick={() => setAutoPause(!autoPause)}
                  active={autoPause}
                  activeClassName="bg-sky-600 text-white hover:bg-sky-500"
                  title="Tự động dừng sau mỗi câu để luyện nói"
                  aria-label="Tự động dừng sau mỗi câu"
                  aria-pressed={autoPause}
                >
                  <PauseCircle className="w-4 h-4" />
                  <span className="hidden md:inline">Tự dừng</span>
                </ControlButton>

                <ControlButton
                  onClick={() => setIsLooping(!isLooping)}
                  active={isLooping}
                  activeClassName="bg-indigo-600 text-white hover:bg-indigo-500"
                  title="Lặp lại câu này liên tục"
                  aria-label="Lặp lại câu này"
                  aria-pressed={isLooping}
                >
                  <Repeat className="w-4 h-4" />
                  <span className="hidden md:inline">Lặp lại</span>
                </ControlButton>

                <ControlButton
                  onClick={cycleSpeed}
                  title="Tốc độ phát (bấm để đổi)"
                  aria-label="Đổi tốc độ phát"
                  className="font-mono font-semibold min-w-11"
                >
                  {playbackSpeed}x
                </ControlButton>

                <ControlButton
                  onClick={toggleMute}
                  title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </ControlButton>

                <ControlButton
                  onClick={toggleFullscreen}
                  title={isFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
                  aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </ControlButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}