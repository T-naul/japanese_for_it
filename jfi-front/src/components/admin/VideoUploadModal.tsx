'use client';

import React, { useState, useRef } from 'react';
import axios from 'axios';
import {
  X,
  Upload,
  Video,
  AlertTriangle,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { shadowingApi } from '@/lib/api';
import { useToast } from '@/components/common/ToastContext';

interface VideoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const JLPT_LEVELS = [
  { value: '', label: 'Chung / Không phân cấp' },
  { value: 'N5', label: 'JLPT N5 (Sơ cấp 1)' },
  { value: 'N4', label: 'JLPT N4 (Sơ cấp 2)' },
  { value: 'N3', label: 'JLPT N3 (Trung cấp)' },
  { value: 'N2', label: 'JLPT N2 (Thượng cấp 1)' },
  { value: 'N1', label: 'JLPT N1 (Thượng cấp 2)' },
];

const SUPPORTED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.mkv'];
const MAX_VIDEO_SIZE_MB = 500;
const MAX_VIDEO_SIZE_BYTES = MAX_VIDEO_SIZE_MB * 1024 * 1024;

export function VideoUploadModal({
  isOpen,
  onClose,
  onSuccess,
}: VideoUploadModalProps) {
  const { showSuccess, showError } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      validateAndSetFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      validateAndSetFile(file);
    }
  };

  const validateAndSetFile = (file: File) => {
    setErrorMessage(null);
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!SUPPORTED_VIDEO_EXTENSIONS.includes(ext)) {
      setErrorMessage(
        `Định dạng video không được hỗ trợ. Vui lòng chọn một trong các định dạng: ${SUPPORTED_VIDEO_EXTENSIONS.join(', ')}.`
      );
      setSelectedFile(null);
      return;
    }
    if (file.size <= 0) {
      setErrorMessage('Tệp video được chọn rỗng (0 bytes).');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setErrorMessage(
        `Kích thước tệp vượt quá giới hạn tối đa cho phép là ${MAX_VIDEO_SIZE_MB}MB.`
      );
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMessage('Vui lòng nhập tiêu đề cho video luyện Shadowing.');
      return;
    }

    if (!selectedFile) {
      setErrorMessage('Vui lòng đính kèm một tệp video.');
      return;
    }

    try {
      setIsSubmitting(true);

      const formData = new FormData();
      formData.append('title', trimmedTitle);
      if (description.trim()) {
        formData.append('description', description.trim());
      }
      if (level) {
        formData.append('level', level);
      }
      formData.append('language', 'ja');
      formData.append('video_file', selectedFile);

      const res = await shadowingApi.uploadVideo(formData);

      showSuccess(
        `Đã tải lên "${res.video.title}". Tiến trình bóc tách câu thoại phụ đề đã bắt đầu.`,
        'Tải lên thành công'
      );
      onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error('Failed to upload shadowing video:', err);
      let msg = 'Không thể tải lên tệp video. Vui lòng thử lại.';
      if (axios.isAxiosError(err) && err.response?.data) {
        const d = err.response.data;
        if (typeof d === 'string') {
          msg = d;
        } else if (typeof d === 'object' && d !== null) {
          const fieldErrors = Object.entries(d as Record<string, unknown>).map(([k, v]) => {
            const valStr = Array.isArray(v) ? v.join(', ') : String(v);
            return `${k}: ${valStr}`;
          });
          if (fieldErrors.length > 0) {
            msg = fieldErrors.join(' | ');
          }
        }
      }
      setErrorMessage(msg);
      showError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 max-w-lg w-full overflow-hidden transition-all">
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-stone-900 leading-snug">
                Tải lên Video Shadowing
              </h3>
              <p className="text-xs text-stone-500">
                Tải video hội thoại IT và khởi chạy bóc tách âm thanh, câu thoại tự động
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="text-stone-400 hover:text-stone-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors disabled:opacity-50"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-0.5">
                <span className="font-semibold block text-rose-900">Lỗi xác thực:</span>
                <p>{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5 text-stone-700">
            <label className="text-xs font-semibold block">
              Tiêu đề video <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Họp Daily Scrum bằng tiếng Nhật - Kỹ sư cầu nối..."
              maxLength={300}
              required
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white transition-all disabled:bg-stone-50"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5 text-stone-700">
            <label className="text-xs font-semibold block">
              Mô tả nội dung (Tùy chọn)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả bối cảnh giao tiếp, tình huống trao đổi dự án phần mềm..."
              rows={2}
              disabled={isSubmitting}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white transition-all resize-none disabled:bg-stone-50"
            />
          </div>

          {/* Level */}
          <div className="space-y-1.5 text-stone-700">
            <label className="text-xs font-semibold block">Trình độ JLPT</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white transition-all disabled:bg-stone-50"
            >
              {JLPT_LEVELS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {/* Video File Picker */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700 block">
              Tệp video Shadowing <span className="text-rose-500">*</span>
            </label>

            <input
              type="file"
              ref={fileInputRef}
              accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.webm,.mov,.mkv"
              onChange={handleFileChange}
              className="hidden"
            />

            {!selectedFile ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="p-6 border-2 border-dashed border-stone-200 rounded-2xl hover:border-indigo-400 bg-stone-50/50 hover:bg-indigo-50/20 cursor-pointer flex flex-col items-center justify-center gap-2 transition-all text-center group"
              >
                <div className="w-10 h-10 rounded-xl bg-stone-100 group-hover:bg-indigo-100 text-stone-400 group-hover:text-indigo-600 flex items-center justify-center transition-colors">
                  <Video className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-stone-700">
                    Nhấn để chọn tệp video hoặc kéo thả vào đây
                  </p>
                  <p className="text-[11px] text-stone-400">
                    Hỗ trợ .mp4, .webm, .mov, .mkv (tối đa {MAX_VIDEO_SIZE_MB}MB)
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-stone-900 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="px-2 py-1 text-[11px] font-medium text-indigo-700 hover:text-indigo-900 bg-white border border-indigo-200 rounded-lg shadow-sm hover:bg-indigo-50 transition-colors"
                  >
                    Thay tệp
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    disabled={isSubmitting}
                    className="p-1 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                    title="Xóa tệp"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs"
            >
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !title.trim() || !selectedFile}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang tải lên...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Bắt đầu tải lên & Xử lý</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
