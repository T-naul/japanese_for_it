'use client';

import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import { contentApi } from '@/lib/api';
import {
  Grammar,
  Tag,
  ContentStatus,
  STATUS_LABELS,
  GrammarPayload,
} from '@/types';
import FileImportModal from '@/components/admin/FileImportModal';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  FileText,
  ChevronLeft,
  ChevronRight,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { useToast } from '@/components/common/ToastContext';
import GrammarDetailModal from '@/components/grammar/GrammarDetailModal';
import { useDragScroll } from '@/hooks/useDragScroll';

interface ExampleForm {
  japanese: string;
  japanese_with_furigana?: string;
  vietnamese: string;
}

const emptyExample = (): ExampleForm => ({ japanese: '', vietnamese: '' });


export default function GrammarsPage() {
  const { showSuccess, showError } = useToast();
  const [grammars, setGrammars] = useState<Grammar[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Filters
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);

  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingItem, setEditingItem] = useState<Grammar | null>(null);
  const [viewingItem, setViewingItem] = useState<Grammar | null>(null);

  // Form fields
  const [pattern, setPattern] = useState('');
  const [patternWithFurigana, setPatternWithFurigana] = useState('');
  const [meaning, setMeaning] = useState('');
  const [explanation, setExplanation] = useState('');
  const [structure, setStructure] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedSynonyms, setSelectedSynonyms] = useState<string[]>([]);
  const [synonymSearch, setSynonymSearch] = useState('');
  const [synonymOptions, setSynonymOptions] = useState<Grammar[]>([]);
  const [synonymOptionsStatus, setSynonymOptionsStatus] = useState<
    'idle' | 'loading' | 'loaded' | 'error'
  >('idle');
  const [synonymOptionsError, setSynonymOptionsError] = useState<string | null>(null);
  const [examples, setExamples] = useState<ExampleForm[]>([emptyExample()]);
  const [status, setStatus] = useState<ContentStatus>('upload');
  const [formError, setFormError] = useState<string | null>(null);

  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const tagGroups = allTags.reduce((groups, tag) => {
    const categoryTags = groups.get(tag.category.id) ?? [];
    categoryTags.push(tag);
    groups.set(tag.category.id, categoryTags);
    return groups;
  }, new Map<string, Tag[]>());

  const scrollRef = useDragScroll<HTMLDivElement>();

  useEffect(() => {
    let ignore = false;

    contentApi.getTags()
      .then((tags) => {
        if (!ignore) setAllTags(tags);
      })
      .catch((err: unknown) => {
        console.error('Error loading tags:', err);
        if (!ignore) {
          setTagsError(err instanceof Error ? err.message : 'Không thể tải danh sách thẻ.');
        }
      })
      .finally(() => {
        if (!ignore) setTagsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  // Debounce search input to avoid redundant requests while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== search) {
          setPage(1);
          return search;
        }
        return prev;
      });
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(async () => {
    try {
      const gData = await contentApi.getGrammars({
        page,
        page_size: pageSize,
        search: debouncedSearch,
        level: levelFilter,
        status: statusFilter,
      });
      setGrammars(gData.results);
      setTotalItems(gData.count);
    } catch (err) {
      console.error('Error loading grammars:', err);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, levelFilter, statusFilter]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  const loadSynonymOptions = async () => {
    if (synonymOptionsStatus === 'loading' || synonymOptionsStatus === 'loaded') return;

    setSynonymOptionsStatus('loading');
    setSynonymOptionsError(null);
    try {
      setSynonymOptions(await contentApi.getAllGrammars());
      setSynonymOptionsStatus('loaded');
    } catch (err: unknown) {
      console.error('Error loading grammar synonyms:', err);
      setSynonymOptionsError(
        err instanceof Error ? err.message : 'Không thể tải danh sách ngữ pháp.',
      );
      setSynonymOptionsStatus('error');
    }
  };

  const fillForm = (g: Grammar) => {
    setPattern(g.pattern);
    setPatternWithFurigana(g.pattern_with_furigana || '');
    setMeaning(g.meaning);
    setExplanation(g.explanation || '');
    setStructure(g.structure || '');
    setStatus(g.status);
    setSelectedTagIds(g.tags?.map((tag) => tag.id) ?? []);
    setSelectedSynonyms(g.synonyms ?? []);
    setSynonymSearch('');
    setExamples(
      g.examples?.length
        ? [...g.examples]
          .sort((a, b) => a.order - b.order)
          .map((e) => ({
            japanese: e.japanese,
            japanese_with_furigana: e.japanese_with_furigana,
            vietnamese: e.vietnamese,
          }))
        : [emptyExample()]
    );
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setPattern('');
    setMeaning('');
    setExplanation('');
    setStructure('');
    setStatus('upload');
    setSelectedTagIds([]);
    setSelectedSynonyms([]);
    setSynonymSearch('');
    setExamples([emptyExample()]);
    setIsModalOpen(true);
    setFormError(null);
    void loadSynonymOptions();
  };

  const openEditModal = async (item: Grammar) => {
    setEditingItem(item);
    setFormError(null);
    void loadSynonymOptions();
    try {
      fillForm(await contentApi.getGrammarById(item.id));
    } catch {
      fillForm(item);
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!pattern.trim() || !meaning.trim()) {
      setFormError('Vui lòng nhập Mẫu ngữ pháp và Ý nghĩa.');
      return;
    }

    const payload : GrammarPayload = {
      pattern,
      pattern_with_furigana: patternWithFurigana,
      meaning,
      structure,
      explanation,
      status,
      tag_ids: selectedTagIds,
      synonyms: selectedSynonyms,
      examples: examples
        .filter((ex) => ex.japanese.trim())
        .map((ex, i) => ({
          japanese: ex.japanese,
          japanese_with_furigana: ex.japanese_with_furigana ?? '',
          vietnamese: ex.vietnamese,
          order: i + 1,
        })),
    };

    try {
      setIsSubmitting(true);
      if (editingItem) {
        await contentApi.updateGrammar(editingItem.id, payload);
        showSuccess('Cập nhật ngữ pháp thành công!');
      } else {
        await contentApi.createGrammar(payload);
        showSuccess('Thêm ngữ pháp thành công!');
      }
      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      const msg = err.message || 'Đã xảy ra lỗi khi lưu ngữ pháp.';
      setFormError(msg);
      showError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Bạn có chắc muốn xóa mẫu ngữ pháp này?')) {
      try {
        await contentApi.deleteGrammar(id);
        showSuccess('Xóa ngữ pháp thành công!');
        await loadData();
      } catch (err: any) {
        showError(err.message || 'Lỗi khi xóa ngữ pháp.');
      }
    }
  };

  const handleViewDetail = async (item: Grammar) => {
    try {
      const detail = await contentApi.getGrammarById(item.id);
      setViewingItem(detail);
    } catch (err) {
      setViewingItem(item);
    }
  };


  // Pagination Math
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalItems);
  const handleTagChange = (tag: Tag, checked: boolean) => {
    setSelectedTagIds((current) => {
      if (!checked) {
        return current.filter((id) => id !== tag.id);
      }
      if (current.includes(tag.id)) {
        return current;
      }

      const selectedInCategory = tag.category.is_single_select
        ? current.filter((id) => (
            allTags.find((selectedTag) => selectedTag.id === id)?.category.id !== tag.category.id
          ))
        : current;

      return [...selectedInCategory, tag.id];
    });
  };
  const toggleSynonym = (id: string) => {
    setSelectedSynonyms((current) => (
      current.includes(id)
        ? current.filter((synonymId) => synonymId !== id)
        : [...current, id]
    ));
  };
  const normalizedSynonymSearch = synonymSearch.trim().toLowerCase();
  const matchingSynonyms = normalizedSynonymSearch
    ? synonymOptions
      .filter((grammar) => (
        grammar.id !== editingItem?.id
        && (
          grammar.pattern.toLowerCase().includes(normalizedSynonymSearch)
          || grammar.meaning.toLowerCase().includes(normalizedSynonymSearch)
        )
      ))
      .slice(0, 10)
    : [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
              <FileText className="w-6 h-6 text-violet-400" />
              Quản Lý Ngữ Pháp
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Quản lý các cấu trúc mẫu câu ngữ pháp Tiếng Nhật.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-violet-300 font-semibold text-sm border border-slate-700 shadow-md transition hover:-translate-y-0.5"
            >
              <Upload className="w-4 h-4" />
              Import Từ File
            </button>
            <button
              onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm shadow-lg shadow-violet-600/30 transition hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              Thêm Ngữ Pháp Mới
            </button>
          </div>
        </div>


        {/* Search & Filters Bar */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3 md:space-y-0 md:flex md:items-center md:gap-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm kiếm mẫu ngữ pháp hoặc ý nghĩa..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm placeholder-slate-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:border-violet-500"
            >
              <option value="ALL">Tất cả Level</option>
              <option value="N5">Level N5</option>
              <option value="N4">Level N4</option>
              <option value="N3">Level N3</option>
              <option value="N2">Level N2</option>
              <option value="N1">Level N1</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 text-sm focus:outline-none focus:border-violet-500"
            >
              <option value="ALL">Tất cả Trạng thái</option>
              <option value="upload">Upload</option>
              <option value="review">Review</option>
              <option value="accepted">Accepted</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-xl">
          <div ref={scrollRef} className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/80 text-xs uppercase font-semibold text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-6 py-4 whitespace-nowrap">Mẫu Ngữ Pháp</th>
                  <th className="px-6 py-4 whitespace-nowrap">Ý Nghĩa</th>
                  <th className="px-6 py-4 whitespace-nowrap">Trình Độ</th>
                  <th className="px-6 py-4 whitespace-nowrap">Trạng Thái</th>
                  <th className="px-6 py-4 text-right whitespace-nowrap">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      Đang tải danh sách ngữ pháp...
                    </td>
                  </tr>
                ) : grammars.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      Không có mẫu ngữ pháp nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  grammars.map((item) => {
                    const levelTag = item.tags?.find((t) => t.category.slug === "level");
                    return (
                      <tr key={item.id} className="hover:bg-slate-800/40 transition">
                        <td
                          className="px-6 py-4 whitespace-nowrap cursor-pointer hover:text-violet-400"
                          onClick={() => handleViewDetail(item)}
                        >
                          <div className="font-extrabold text-white text-base text-violet-300">
                            {item.pattern}
                          </div>
                        </td>

                        <td className="px-6 py-4 max-w-md">
                          <div className="font-semibold text-slate-200">{item.meaning}</div>
                          {item.examples.length > 0 && (
                            <p className="text-xs text-slate-400 italic mt-1 truncate">
                              Ex: {item.examples[0].japanese}
                            </p>
                          )}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          {levelTag ? (
                            <span className="inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-md bg-violet-500/10 text-violet-400 border border-violet-500/20 whitespace-nowrap">
                              {levelTag.name}
                            </span>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${STATUS_LABELS[item.status]?.color || 'bg-slate-800 text-slate-300'
                              }`}
                          >
                            {STATUS_LABELS[item.status]?.label || item.status}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEditModal(item)}
                              className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-violet-400 hover:bg-slate-700 transition"
                              title="Chỉnh sửa"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-rose-400 hover:bg-slate-700 transition"
                              title="Xóa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls Bar */}
          {totalItems > 0 && (
            <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
              <div>
                Hiển thị <span className="font-bold text-slate-200">{startItem}</span> -{' '}
                <span className="font-bold text-slate-200">{endItem}</span> trong tổng số{' '}
                <span className="font-bold text-violet-400">{totalItems}</span> mẫu ngữ pháp
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span>Hiển thị:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-violet-500"
                  >
                    <option value={10}>10 dòng</option>
                    <option value={20}>20 dòng</option>
                    <option value={50}>50 dòng</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                    disabled={page <= 1}
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:text-white hover:bg-slate-800 transition flex items-center"
                    title="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2 font-medium text-slate-200">
                    Trang {page} / {totalPages}
                  </span>
                  <button
                    onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={page >= totalPages}
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:text-white hover:bg-slate-800 transition flex items-center"
                    title="Trang sau"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Create/Edit */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-900/40 p-4 backdrop-blur-sm scrollbar-hide">
            <div className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-xl space-y-6 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
              <div className="sticky top-0 z-10 -mx-6 -mt-6 flex items-center justify-between border-b border-slate-800 bg-slate-900 px-6 pb-4 pt-6">
                <h3 className="text-lg font-bold text-white">
                  {editingItem ? 'Chỉnh Sửa Ngữ Pháp' : 'Thêm Ngữ Pháp Mới'}
                </h3>
                <button
                  onClick={() => !isSubmitting && setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Mẫu Ngữ Pháp (Pattern) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: ～に沿って"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Cấu trúc</label>
                  <textarea
                    required
                    rows={2}
                    placeholder="VD: Vる／Vない"
                    value={structure}
                    onChange={(e) => setStructure(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Ý nghĩa *
                  </label>
                  <textarea
                    required
                    rows={2}
                    placeholder="VD: Tuân theo / Dựa theo tài liệu thiết kế"
                    value={meaning}
                    onChange={(e) => setMeaning(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Giải thích</label>
                  <textarea
                    rows={3}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      Trạng thái
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ContentStatus)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                    >
                      <option value="upload">Upload</option>
                      <option value="review">Review</option>
                      <option value="accepted">Accepted</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-400">
                      Thẻ (Tags)
                    </label>
                    <span className="text-xs text-slate-500">
                      {selectedTagIds.length} đã chọn
                    </span>
                  </div>

                  {tagsLoading ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                      Đang tải danh sách thẻ...
                    </p>
                  ) : tagsError ? (
                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                      Không thể tải danh sách thẻ: {tagsError}
                    </p>
                  ) : allTags.length === 0 ? (
                    <p className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                      Chưa có thẻ nào. Hãy tạo thẻ trước khi gán vào ngữ pháp.
                    </p>
                  ) : (
                    <div className="max-h-44 space-y-3 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3">
                      {Array.from(tagGroups.entries()).map(([categoryId, tags]) => (
                        <div key={categoryId}>
                          <p className="mb-2 text-xs font-semibold text-slate-400">
                            {tags[0].category.name}
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {tags.map((tag) => (
                              <label
                                key={tag.id}
                                className="flex cursor-pointer items-center gap-2 text-xs text-slate-300"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedTagIds.includes(tag.id)}
                                  onChange={(e) => handleTagChange(tag, e.target.checked)}
                                  className="rounded border-slate-700 bg-slate-900 text-violet-600"
                                />
                                <span className="truncate">{tag.name}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-400">
                      Ngữ pháp đồng nghĩa
                    </label>
                    <span className="text-xs text-slate-500">
                      {selectedSynonyms.length} đã chọn
                    </span>
                  </div>

                  {selectedSynonyms.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selectedSynonyms.map((id) => {
                        const synonym = synonymOptions.find((grammar) => grammar.id === id)
                          ?? editingItem?.synonyms_detail?.find((grammar) => grammar.id === id);
                        return (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-xs text-violet-200"
                          >
                            {synonym?.pattern ?? id}
                            <button
                              type="button"
                              onClick={() => toggleSynonym(id)}
                              className="text-violet-300 hover:text-white"
                              aria-label={`Bỏ chọn ${synonym?.pattern ?? id}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <input
                    type="search"
                    value={synonymSearch}
                    onChange={(e) => setSynonymSearch(e.target.value)}
                    placeholder="Tìm theo mẫu ngữ pháp hoặc ý nghĩa..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-violet-500 focus:outline-none"
                  />

                  {synonymOptionsStatus === 'loading' && (
                    <p className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                      Đang tải danh sách ngữ pháp...
                    </p>
                  )}
                  {synonymOptionsStatus === 'error' && (
                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                      Không thể tải danh sách ngữ pháp: {synonymOptionsError}
                    </p>
                  )}
                  {normalizedSynonymSearch && synonymOptionsStatus === 'loaded' && (
                    matchingSynonyms.length > 0 ? (
                      <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-2">
                        {matchingSynonyms.map((grammar) => {
                          const isSelected = selectedSynonyms.includes(grammar.id);
                          return (
                            <button
                              key={grammar.id}
                              type="button"
                              onClick={() => toggleSynonym(grammar.id)}
                              aria-pressed={isSelected}
                              className={`flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs ${
                                isSelected
                                  ? 'bg-violet-500/15 text-violet-200'
                                  : 'text-slate-300 hover:bg-slate-900'
                              }`}
                            >
                              <span>
                                <span className="block font-medium">{grammar.pattern}</span>
                                <span className="mt-0.5 block text-slate-500">{grammar.meaning}</span>
                              </span>
                              <span className="shrink-0 text-violet-300">
                                {isSelected ? 'Đã chọn' : 'Chọn'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                        Không tìm thấy ngữ pháp phù hợp.
                      </p>
                    )
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      Ví dụ ({examples.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => setExamples((prev) => [...prev, emptyExample()])}
                      className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm ví dụ
                    </button>
                  </div>

                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                    {examples.map((ex, i) => (
                      <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>Ví dụ {i + 1}</span>
                          {examples.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setExamples((prev) => prev.filter((_, idx) => idx !== i))}
                              className="text-rose-400 hover:text-rose-300"
                              title="Xóa ví dụ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Câu tiếng Nhật"
                          value={ex.japanese}
                          onChange={(e) =>
                            setExamples((prev) => prev.map((x, idx) => (idx === i ? { ...x, japanese: e.target.value } : x)))
                          }
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                        />
                        <input
                          type="text"
                          placeholder="Nghĩa tiếng Việt"
                          value={ex.vietnamese}
                          onChange={(e) =>
                            setExamples((prev) => prev.map((x, idx) => (idx === i ? { ...x, vietnamese: e.target.value } : x)))
                          }
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-100 text-sm focus:outline-none focus:border-violet-500"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-sm font-medium hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold shadow-lg shadow-violet-600/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {isSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                      {isSubmitting ? 'Đang Lưu...' : 'Lưu Ngữ Pháp'}
                    </button>
                  </div>
              </form>
            </div>
          </div>
        )}

        {/* Quick Detail View Drawer/Modal */}
        <GrammarDetailModal item={viewingItem} onClose={() => setViewingItem(null)} />

        {/* File Import Modal */}
        <FileImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          title="Import Ngữ Pháp Từ File"
          description="Tải lên file định dạng .json, .csv, hoặc .xlsx để thêm mẫu ngữ pháp mới hàng loạt."
          onUpload={(file) => contentApi.importGrammars(file)}
          onSuccess={() => loadData()}
          sampleInfo={{
            filenamePrefix: 'grammars',
            headers: ['pattern', 'meaning', 'level', 'status', 'example'],
            exampleJson: [
              {
                pattern: '～に沿って',
                meaning: 'Tuân theo / Dựa theo tài liệu thiết kế',
                level: 'N3',
                status: 'upload',
                example: '設計書に沿ってコードを作成してください。',
              },
            ],
            exampleCsv:
              'pattern,meaning,level,status,example\n～に沿って,Tuân theo / Dựa theo tài liệu thiết kế,N3,upload,設計書に沿ってコードを作成してください。\n～に基づいて,Dựa trên cơ sở,N2,upload,要件定義書に基づいてデータベースを設計します。',
          }}
        />
      </div>
    </AdminLayout>
  );
}
