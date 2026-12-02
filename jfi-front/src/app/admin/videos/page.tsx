'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import axios from 'axios';
import AdminLayout from '@/components/admin/AdminLayout';
import { shadowingApi } from '@/lib/api';
import { ShadowingVideo, ProcessingJobStatus } from '@/types';
import {
  Plus,
  Search,
  RefreshCw,
  Video,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  Activity,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/common/ToastContext';
import { VideoUploadModal } from '@/components/admin/VideoUploadModal';
import { JobStatusModal } from '@/components/admin/JobStatusModal';

const JLPT_LEVEL_FILTERS = [
  { value: 'ALL', label: 'Tất cả trình độ' },
  { value: 'N5', label: 'JLPT N5' },
  { value: 'N4', label: 'JLPT N4' },
  { value: 'N3', label: 'JLPT N3' },
  { value: 'N2', label: 'JLPT N2' },
  { value: 'N1', label: 'JLPT N1' },
];

const STATUS_FILTERS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'ready', label: 'Sẵn sàng' },
  { value: 'processing', label: 'Đang xử lý' },
  { value: 'upload', label: 'Mới tải lên' },
  { value: 'failed', label: 'Thất bại' },
];

export default function AdminVideosPage() {
  const { showSuccess, showError } = useToast();

  const [videos, setVideos] = useState<ShadowingVideo[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [jobModalItem, setJobModalItem] = useState<{
    isOpen: boolean;
    title: string;
    job: ProcessingJobStatus | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    title: '',
    job: null,
    isLoading: false,
  });

  // Delete modal
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<ShadowingVideo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  const loadData = useCallback(
    async (showLoadingState = true) => {
      try {
        if (showLoadingState) setIsLoading(true);
        setIsRefreshing(true);

        const data = await shadowingApi.getVideosPaginated({
          page,
          page_size: pageSize,
          search: search.trim() || undefined,
          level: selectedLevel !== 'ALL' ? selectedLevel : undefined,
          status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
        });

        setVideos(data.results);
        setTotalCount(data.count);
      } catch (err: unknown) {
        console.error('Error fetching shadowing videos:', err);
        showError('Không thể tải danh sách video Shadowing.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, search, selectedLevel, selectedStatus, showError]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Polling mechanism when any video is processing or uploaded
  useEffect(() => {
    const hasActiveJob = videos.some(
      (v) => v.status === 'processing' || v.status === 'upload'
    );

    if (hasActiveJob) {
      pollTimerRef.current = setTimeout(() => {
        loadData(false);
      }, 5000);
    }

    return () => {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
      }
    };
  }, [videos, loadData]);

  const handleOpenJobModal = async (video: ShadowingVideo) => {
    setJobModalItem({
      isOpen: true,
      title: video.title,
      job: null,
      isLoading: true,
    });

    try {
      const job = await shadowingApi.getVideoProcessing(video.id);
      setJobModalItem({
        isOpen: true,
        title: video.title,
        job,
        isLoading: false,
      });
    } catch {
      setJobModalItem({
        isOpen: true,
        title: video.title,
        job: null,
        isLoading: false,
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirmItem) return;
    try {
      setIsDeleting(true);
      await shadowingApi.deleteVideo(deleteConfirmItem.id);
      showSuccess(`Đã xóa video "${deleteConfirmItem.title}".`, 'Xóa thành công');
      setDeleteConfirmItem(null);
      loadData();
    } catch (err: unknown) {
      console.error('Error deleting video:', err);
      let msg = 'Không thể xóa video lúc này.';
      if (axios.isAxiosError(err) && err.response?.data) {
        const d = err.response.data as Record<string, unknown>;
        if (d.error) msg = String(d.error);
        else if (d.detail) msg = String(d.detail);
      }
      showError(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '—';
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds && seconds !== 0) return '—';
    const totalSecs = Math.round(seconds);
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'ready':
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50 font-medium">
            <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
            Sẵn sàng
          </Badge>
        );
      case 'processing':
        return (
          <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50 font-medium animate-pulse">
            <Loader2 className="w-3 h-3 mr-1 text-blue-600 animate-spin" />
            Đang xử lý
          </Badge>
        );
      case 'upload':
      case 'uploaded':
        return (
          <Badge className="bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-100 font-medium">
            <Clock className="w-3 h-3 mr-1 text-stone-500" />
            Mới tải lên
          </Badge>
        );
      case 'failed':
        return (
          <Badge className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50 font-medium">
            <AlertTriangle className="w-3 h-3 mr-1 text-rose-600" />
            Thất bại
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-stone-600 font-medium">
            {status}
          </Badge>
        );
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);

  // Compute stat counts from current state
  const readyCount = videos.filter((v) => v.status === 'ready').length;
  const processingCount = videos.filter(
    (v) => v.status === 'processing' || v.status === 'upload'
  ).length;
  const failedCount = videos.filter((v) => v.status === 'failed').length;

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
              Quản lý Video Shadowing
            </h1>
            <p className="text-sm text-stone-500 mt-0.5">
              Tải lên video luyện nói Shadowing, trích xuất âm thanh và bóc tách câu thoại phụ đề tự động
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadData()}
              disabled={isRefreshing}
              className="text-xs gap-1.5 bg-white border-stone-200 shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setIsUploadModalOpen(true)}
              className="text-xs gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Tải lên Video mới</span>
            </Button>
          </div>
        </div>

        {/* Quick Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
            <span className="text-xs font-medium text-stone-500">Tổng video</span>
            <div className="text-2xl font-bold text-stone-900">{totalCount}</div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
            <span className="text-xs font-medium text-emerald-600">Đã sẵn sàng</span>
            <div className="text-2xl font-bold text-emerald-700">{readyCount}</div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
            <span className="text-xs font-medium text-blue-600">Đang xử lý</span>
            <div className="text-2xl font-bold text-blue-700">{processingCount}</div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-stone-200/90 shadow-sm space-y-1">
            <span className="text-xs font-medium text-rose-600">Thất bại</span>
            <div className="text-2xl font-bold text-rose-700">{failedCount}</div>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="p-3.5 rounded-2xl bg-white border border-stone-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm kiếm theo tiêu đề video..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-stone-50/50"
            />
          </div>

          {/* Dropdown Filters */}
          <div className="flex items-center gap-2.5">
            <select
              value={selectedLevel}
              onChange={(e) => {
                setSelectedLevel(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
            >
              {JLPT_LEVEL_FILTERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 text-xs rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
            >
              {STATUS_FILTERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table / List */}
        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-3 text-stone-500">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
              <p className="text-sm">Đang tải danh sách video Shadowing...</p>
            </div>
          ) : videos.length === 0 ? (
            <div className="p-12 text-center text-stone-500 space-y-3">
              <Video className="w-12 h-12 mx-auto text-stone-300" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-stone-800">
                  Chưa có video Shadowing nào phù hợp
                </p>
                <p className="text-xs text-stone-500">
                  Hãy nhấn &ldquo;Tải lên Video mới&rdquo; để bắt đầu khởi tạo bài luyện tập đầu tiên.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setIsUploadModalOpen(true)}
                className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 mt-2"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tải lên ngay</span>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-stone-600">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-700 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-5 py-3.5">Tiêu đề video</th>
                    <th className="px-4 py-3.5">Trình độ</th>
                    <th className="px-4 py-3.5">Thời lượng</th>
                    <th className="px-4 py-3.5">Dung lượng</th>
                    <th className="px-4 py-3.5">Trạng thái</th>
                    <th className="px-4 py-3.5">Ngày tạo</th>
                    <th className="px-5 py-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {videos.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-stone-50/70 transition-colors group"
                    >
                      {/* Title & Description */}
                      <td className="px-5 py-3.5 min-w-[220px]">
                        <div className="font-semibold text-stone-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                          {item.title}
                        </div>
                        {item.description ? (
                          <div className="text-[11px] text-stone-500 line-clamp-1 mt-0.5">
                            {item.description}
                          </div>
                        ) : null}
                      </td>

                      {/* Level */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="font-medium text-stone-800">
                          {item.level || 'Chung'}
                        </span>
                      </td>

                      {/* Duration */}
                      <td className="px-4 py-3.5 whitespace-nowrap font-medium text-stone-700">
                        {formatDuration(item.duration_seconds)}
                      </td>

                      {/* File Size */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-stone-700">
                        {formatFileSize(item.file_size)}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {renderStatusBadge(item.status)}
                      </td>

                      {/* Created At */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-stone-500">
                        {formatDate(item.created_at)}
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.video_url && (
                            <a
                              href={item.video_url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                              title="Mở video nguồn"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            onClick={() => handleOpenJobModal(item)}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            title="Xem chi tiết tiến trình nền"
                          >
                            <Activity className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmItem(item)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Xóa video"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-stone-200/80 bg-stone-50/50 flex items-center justify-between text-xs text-stone-500">
              <span>
                Hiển thị {videos.length} / {totalCount} video
              </span>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-7 px-2 text-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
                  Trước
                </Button>
                <span className="px-2 font-medium text-stone-700">
                  Trang {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="h-7 px-2 text-xs"
                >
                  Sau
                  <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upload Modal */}
      <VideoUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => loadData()}
      />

      {/* Job Status Modal */}
      <JobStatusModal
        isOpen={jobModalItem.isOpen}
        onClose={() =>
          setJobModalItem({ isOpen: false, title: '', job: null, isLoading: false })
        }
        title={jobModalItem.title}
        job={jobModalItem.job}
        isLoading={jobModalItem.isLoading}
      />

      {/* Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-stone-200 max-w-sm w-full p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-stone-900">
                Xác nhận xóa video?
              </h3>
              <p className="text-xs text-stone-500 leading-relaxed">
                Bạn có chắc chắn muốn xóa video &ldquo;
                <span className="font-semibold text-stone-800">{deleteConfirmItem.title}</span>
                &rdquo;? Thao tác này không thể hoàn tác.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteConfirmItem(null)}
                disabled={isDeleting}
                className="text-xs"
              >
                Hủy
              </Button>
              <Button
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xác nhận xóa</span>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
