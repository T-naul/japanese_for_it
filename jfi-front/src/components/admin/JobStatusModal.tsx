'use client';

import React from 'react';
import { ProcessingJobStatus } from '@/types';
import {
  X,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Activity,
  Calendar,
  Layers,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface JobStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  job: ProcessingJobStatus | null;
  isLoading?: boolean;
}

export function JobStatusModal({
  isOpen,
  onClose,
  title,
  job,
  isLoading = false,
}: JobStatusModalProps) {
  if (!isOpen) return null;

  const renderStatusBadge = (status?: string) => {
    const s = (status || '').toUpperCase();
    if (s === 'COMPLETED') {
      return (
        <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50">
          <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
          Đã hoàn thành
        </Badge>
      );
    }
    if (s === 'RUNNING') {
      return (
        <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50">
          <Loader2 className="w-3.5 h-3.5 mr-1 text-blue-600 animate-spin" />
          Đang xử lý
        </Badge>
      );
    }
    if (s === 'PENDING') {
      return (
        <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50">
          <Clock className="w-3.5 h-3.5 mr-1 text-amber-600" />
          Đang chờ xử lý
        </Badge>
      );
    }
    if (s === 'FAILED') {
      return (
        <Badge className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50">
          <AlertTriangle className="w-3.5 h-3.5 mr-1 text-rose-600" />
          Thất bại
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-stone-600">
        {status || 'Chưa có thông tin'}
      </Badge>
    );
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 max-w-lg w-full overflow-hidden transition-all">
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-stone-900 leading-snug">
                Chi tiết tiến trình xử lý
              </h3>
              <p className="text-xs text-stone-500 truncate max-w-xs">{title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {isLoading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-3 text-stone-500">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
              <p className="text-sm">Đang tải thông tin tiến trình...</p>
            </div>
          ) : !job ? (
            <div className="py-8 text-center text-stone-500 space-y-2">
              <Layers className="w-10 h-10 mx-auto text-stone-300" />
              <p className="text-sm font-medium text-stone-700">Chưa tìm thấy tiến trình xử lý</p>
              <p className="text-xs text-stone-500">
                Tài liệu hoặc video này có thể chưa bắt đầu tác vụ nền hoặc đã lưu ở trạng thái ban đầu.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Status and Job ID */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
                <div>
                  <span className="text-xs text-stone-500 block mb-0.5">Trạng thái tác vụ</span>
                  {renderStatusBadge(job.status)}
                </div>
                <div className="text-right">
                  <span className="text-xs text-stone-500 block mb-0.5">Mã tiến trình (Job ID)</span>
                  <span className="font-mono text-xs text-stone-700 font-medium select-all">
                    {job.job_id.substring(0, 13)}...
                  </span>
                </div>
              </div>

              {/* Current Step */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-600">Bước thực hiện hiện tại</span>
                  {typeof job.progress === 'number' && (
                    <span className="font-semibold text-indigo-600">{job.progress}%</span>
                  )}
                </div>
                <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-100 text-sm font-medium text-stone-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  <span className="truncate">{job.current_step || 'Đang chờ điều phối'}</span>
                </div>
                {/* Only display progress bar if backend returns a real numeric progress */}
                {typeof job.progress === 'number' && (
                  <Progress value={job.progress} className="h-2 bg-stone-100" />
                )}
              </div>

              {/* Error Message if Failed */}
              {job.error_message && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5 text-rose-700">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Lý do gián đoạn:</span>
                  </div>
                  <p className="text-rose-700/90 leading-relaxed font-sans">{job.error_message}</p>
                </div>
              )}

              {/* Timestamps */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100 text-xs">
                <div className="space-y-1">
                  <span className="text-stone-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Thời gian tạo:
                  </span>
                  <span className="text-stone-700 font-medium block">
                    {formatDate(job.created_at)}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-stone-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Bắt đầu chạy:
                  </span>
                  <span className="text-stone-700 font-medium block">
                    {formatDate(job.started_at)}
                  </span>
                </div>
                {job.completed_at && (
                  <div className="space-y-1 col-span-2">
                    <span className="text-stone-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Hoàn thành lúc:
                    </span>
                    <span className="text-stone-700 font-medium block">
                      {formatDate(job.completed_at)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-stone-50/80 border-t border-stone-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-stone-700 hover:text-stone-900 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 shadow-sm transition-all"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
