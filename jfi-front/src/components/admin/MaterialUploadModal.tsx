'use client';

import React, { useState, useRef } from 'react';
import axios from 'axios';
import {
  X,
  Upload,
  FileText,
  AlertTriangle,
  Loader2,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { materialsApi } from '@/lib/api';
import { useToast } from '@/components/common/ToastContext';

interface MaterialUploadModalProps {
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

const MATERIAL_TYPES = [
  { value: 'pdf', label: 'Tài liệu PDF' },
  { value: 'book', label: 'Sách / Giáo trình' },
  { value: 'document', label: 'Tài liệu hướng dẫn' },
  { value: 'other', label: 'Khác' },
];

export function MaterialUploadModal({
  isOpen,
  onClose,
  onSuccess,
}: MaterialUploadModalProps) {
  const { showSuccess, showError } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('');
  const [materialType, setMaterialType] = useState('pdf');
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
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Định dạng tệp không hợp lệ. Vui lòng chọn tệp có định dạng .pdf.');
      setSelectedFile(null);
      return;
    }
    if (file.size <= 0) {
      setErrorMessage('Tệp được chọn không có nội dung (0 bytes).');
      setSelectedFile(null);
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setErrorMessage('Kích thước tệp vượt quá giới hạn cho phép (tối đa 100MB).');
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
      setErrorMessage('Vui lòng nhập tiêu đề cho tài liệu giáo trình.');
      return;
    }

    if (!selectedFile) {
      setErrorMessage('Vui lòng đính kèm một tệp PDF giáo trình.');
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
      formData.append('material_type', materialType);
      formData.append('language', 'ja');
      formData.append('file', selectedFile);

      const res = await materialsApi.uploadMaterial(formData);

      showSuccess(
        `Đã tải lên "${res.material.title}". Tiến trình xử lý PDF nền đã bắt đầu tự động.`,
        'Tải lên thành công'
      );
      onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error('Failed to upload material:', err);
      let msg = 'Không thể tải lên tệp giáo trình PDF. Vui lòng thử lại.';
      if (axios.isAxiosError(err) && err.response?.data) {
        const d = err.response.data as Record<string, unknown>;
        if (typeof d === 'string') {
          msg = d;
        } else if (d.file) {
          msg = Array.isArray(d.file) ? d.file.join(', ') : String(d.file);
        } else if (d.title) {
          msg = Array.isArray(d.title) ? d.title.join(', ') : String(d.title);
        } else if (d.detail) {
          msg = String(d.detail);
        } else if (d.error) {
          msg = String(d.error);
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
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-stone-900 leading-snug">
                Tải lên Giáo trình PDF
              </h3>
              <p className="text-xs text-stone-500">
                Thêm tài liệu mới và khởi động pipeline bóc tách bài học tự động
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
            <label className="text-xs font-semibold  block">
              Tiêu đề giáo trình <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: IT 日本語 - IT Nihongo Chap 01..."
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
              placeholder="Mô tả tóm tắt chủ đề, kiến thức công nghệ thông tin có trong tài liệu..."
              rows={2}
              disabled={isSubmitting}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white transition-all resize-none disabled:bg-stone-50"
            />
          </div>

          {/* Level & Material Type */}
          <div className="grid grid-cols-2 gap-3 text-stone-700">
            <div className="space-y-1.5">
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

            <div className="space-y-1.5 text-stone-700">
              <label className="text-xs font-semibold block">Loại tài liệu</label>
              <select
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white transition-all disabled:bg-stone-50"
              >
                {MATERIAL_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* PDF File Picker */}
          <div className="space-y-1.5 text-stone-700">
            <label className="text-xs font-semibold  block">
              Tệp PDF giáo trình <span className="text-rose-500">*</span>
            </label>

            <input
              type="file"
              ref={fileInputRef}
              accept=".pdf,application/pdf"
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
                  <FileText className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-stone-700">
                    Nhấn để chọn tệp PDF hoặc kéo thả vào đây
                  </p>
                  <p className="text-[11px] text-stone-400">Hỗ trợ định dạng .pdf tiêu chuẩn</p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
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
