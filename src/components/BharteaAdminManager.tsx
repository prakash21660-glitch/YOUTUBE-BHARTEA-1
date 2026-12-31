import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Film,
  ImagePlus,
  Link2,
  Newspaper,
  Pencil,
  Plus,
  Radio,
  Send,
  Tag,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  ALL_SUBCATEGORY_ID,
  captureImageThumbnail,
  capturePdfThumbnail,
  captureVideoThumbnail,
  createBharteaId,
  defaultTitleForFile,
  detectKindFromFile,
  detectKindFromUrl,
  extractYouTubeId,
  formatPublishCountdown,
  formatPublishSchedule,
  getBharteaDropdownBlob,
  getYouTubeThumbUrls,
  isBharteaItemPublished,
  matchesBharteaSubCategory,
  parseLocalDateAndTime,
  parseVideoLink,
  sanitizeSafeUrl,
  toLocalDateInputValue,
  toLocalTimeInputValue,
  type BharteaCategory,
  type BharteaDropdownContent,
  type BharteaItem,
  type BharteaSourceType,
  type BharteaSubCategoryMap,
} from '../utils/bharteaStore';
import {
  downloadAndCacheThumbnail,
  getCachedThumbnailUrl,
  getMemoryCachedThumbnail,
  isCacheableExternalThumbUrl,
} from '../utils/thumbnailCache';
import { formatBytes } from '../utils/format';
import { getDefaultCategoryThumb } from '../utils/bharteaDefaults';
import {
  isUnsafeText,
  isUnsafeUrl,
  SAFETY_BLOCK_MESSAGE,
} from '../utils/contentSafety';
import { BharteaThumbImage } from './BharteaThumbImage';

export interface BharteaEditorBarState {
  isOpen: boolean;
  isEditing: boolean;
  isSaving: boolean;
  isPreparing: boolean;
  isScheduled: boolean;
  isSchedulePanelOpen: boolean;
  category: BharteaCategory;
  publishMode: 'now' | 'schedule';
}

export interface BharteaEditorBarActions {
  publish: () => void;
  toggleSchedule: () => void;
  close: () => void;
}

interface BharteaAdminManagerProps {
  items: BharteaItem[];
  subCategoriesMap?: BharteaSubCategoryMap;
  onUpdateSubCategories?: (category: BharteaCategory, nextList: string[]) => void;
  onRenameSubCategory?: (
    category: BharteaCategory,
    oldName: string,
    newName: string
  ) => Promise<void>;
  onDeleteSubCategory?: (category: BharteaCategory, targetName: string) => Promise<void>;
  isOnline?: boolean;
  focusedCategory?: BharteaCategory | null;
  onSaveItem: (item: BharteaItem, blob?: Blob, dropdownBlob?: Blob | null) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onReorderItems: (nextOrdered: BharteaItem[]) => Promise<void>;
  onClearCategory: (category: BharteaCategory) => Promise<void>;
  onEditorPageChange?: (isOpen: boolean) => void;
  onEditorBarStateChange?: (state: BharteaEditorBarState | null) => void;
  editorActionsRef?: React.MutableRefObject<BharteaEditorBarActions | null>;
}

type EditorPart = 'content' | 'dropdown' | 'thumbnail' | 'preview';

type StatusFilter = 'all' | 'live' | 'scheduled' | 'hidden';
type WorkspaceTab = 'items' | 'categories';

const UNCATEGORIZED_FILTER_ID = '__uncategorized__';

const CATEGORIES: ReadonlyArray<{
  id: BharteaCategory;
  label: string;
  addLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  hint: string;
  linkLabel: string;
  linkPlaceholder: string;
  activeCard: string;
  iconBox: string;
  ctaClass: string;
  focusClass: string;
  accentText: string;
  borderAccent: string;
}> = [
  {
    id: 'post',
    label: 'POST',
    addLabel: '+ ADD POST',
    icon: Newspaper,
    hint: 'Paste a PDF/image link or upload directly from your device.',
    linkLabel: 'Post Link (PDF, Image, or Web URL)',
    linkPlaceholder: 'https://example.com/notes.pdf or image link...',
    activeCard: 'border-sky-500/70 bg-sky-500/12 ring-1 ring-sky-400/25',
    iconBox: 'bg-sky-500/18 text-sky-400 ring-1 ring-sky-400/30',
    ctaClass: 'bg-sky-600 hover:bg-sky-500',
    focusClass: 'focus:border-sky-400',
    accentText: 'text-sky-400',
    borderAccent: 'border-sky-500/45',
  },
  {
    id: 'animation',
    label: 'ANIMATION',
    addLabel: '+ ADD ANIMATION',
    icon: Film,
    hint: 'Paste a video, GIF, image, or YouTube link — or upload directly.',
    linkLabel: 'Animation Link (Video, GIF, Image, or YouTube)',
    linkPlaceholder: 'https://example.com/animation.mp4 or YouTube link...',
    activeCard: 'border-violet-500/70 bg-violet-500/12 ring-1 ring-violet-400/25',
    iconBox: 'bg-violet-500/18 text-violet-400 ring-1 ring-violet-400/30',
    ctaClass: 'bg-violet-600 hover:bg-violet-500',
    focusClass: 'focus:border-violet-400',
    accentText: 'text-violet-400',
    borderAccent: 'border-violet-500/45',
  },
  {
    id: 'video',
    label: 'VIDEO',
    addLabel: '+ ADD VIDEO',
    icon: Video,
    hint: 'Paste any YouTube video, Live stream, Shorts, channel live, playlist, or direct video link.',
    linkLabel: 'Video or Live Stream Link',
    linkPlaceholder: 'https://www.youtube.com/live/... or https://www.youtube.com/watch?v=...',
    activeCard: 'border-rose-500/70 bg-rose-500/12 ring-1 ring-rose-400/25',
    iconBox: 'bg-rose-500/18 text-rose-400 ring-1 ring-rose-400/30',
    ctaClass: 'bg-rose-600 hover:bg-rose-500',
    focusClass: 'focus:border-rose-400',
    accentText: 'text-rose-400',
    borderAccent: 'border-rose-500/45',
  },
];

export const BharteaAdminManager: React.FC<BharteaAdminManagerProps> = ({
  items,
  subCategoriesMap,
  onUpdateSubCategories,
  onRenameSubCategory,
  onDeleteSubCategory,
  isOnline = typeof navigator === 'undefined' ? true : navigator.onLine,
  focusedCategory = null,
  onSaveItem,
  onDeleteItem,
  onReorderItems,
  onClearCategory,
  onEditorPageChange,
  onEditorBarStateChange,
  editorActionsRef,
}) => {
  const [activeCat, setActiveCat] = useState<BharteaCategory>(focusedCategory ?? 'post');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('items');
  const [selectedSubCatFilter, setSelectedSubCatFilter] = useState<string>(ALL_SUBCATEGORY_ID);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editorPart, setEditorPart] = useState<EditorPart>('content');
  const [isSchedulePanelOpen, setIsSchedulePanelOpen] = useState(false);

  useEffect(() => {
    if (focusedCategory) {
      setActiveCat(focusedCategory);
      setWorkspaceTab('items');
      setSelectedSubCatFilter(ALL_SUBCATEGORY_ID);
      setStatusFilter('all');
      setConfirmClear(false);
      setConfirmDeleteId(null);
      setIsEditorOpen(false);
      setEditingCategoryName(null);
      setEditingCategoryDraft('');
      setNewCategoryInput('');
    }
  }, [focusedCategory]);

  const [sourceType, setSourceType] = useState<BharteaSourceType>('url');
  const [title, setTitle] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [thumbPreview, setThumbPreview] = useState<string | undefined>(undefined);
  const [customThumbUrl, setCustomThumbUrl] = useState('');
  const [bodyNotes, setBodyNotes] = useState('');
  const [dropdownSourceType, setDropdownSourceType] = useState<BharteaSourceType>('url');
  const [dropdownKind, setDropdownKind] = useState<'pdf' | 'image'>('pdf');
  const [dropdownUrl, setDropdownUrl] = useState('');
  const [dropdownFile, setDropdownFile] = useState<File | null>(null);
  const [dropdownCleared, setDropdownCleared] = useState(false);
  const [previewDropdownOpen, setPreviewDropdownOpen] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const dropdownFileInputRef = useRef<HTMLInputElement>(null);
  const [publishMode, setPublishMode] = useState<'now' | 'schedule'>('now');
  const [publishDate, setPublishDate] = useState(() =>
    toLocalDateInputValue(Date.now() + 10 * 24 * 60 * 60 * 1000)
  );
  const [publishTime, setPublishTime] = useState(() => toLocalTimeInputValue(Date.now()));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [inlineCategoryInput, setInlineCategoryInput] = useState('');
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null);
  const [editingCategoryDraft, setEditingCategoryDraft] = useState('');
  const [categoryFeedback, setCategoryFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const sectionCategories = useMemo(
    () => subCategoriesMap?.[activeCat] ?? [],
    [subCategoriesMap, activeCat]
  );

  useEffect(() => {
    if (
      selectedSubCatFilter !== ALL_SUBCATEGORY_ID &&
      selectedSubCatFilter !== UNCATEGORIZED_FILTER_ID &&
      !sectionCategories.some(
        (c) => c.trim().toLowerCase() === selectedSubCatFilter.trim().toLowerCase()
      )
    ) {
      setSelectedSubCatFilter(ALL_SUBCATEGORY_ID);
    }
  }, [sectionCategories, selectedSubCatFilter]);

  const flashCat = (type: 'ok' | 'err', text: string) => {
    setCategoryFeedback({ type, text });
    window.setTimeout(() => {
      setCategoryFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3000);
  };

  const countItemsInSubCat = (catName: string) => {
    const key = catName.trim().toLowerCase();
    return items.filter(
      (it) => it.category === activeCat && it.subCategory?.trim().toLowerCase() === key
    ).length;
  };

  const handleAddSubCategory = (rawName: string, assignToForm = false) => {
    const cleaned = rawName.trim().replace(/\s+/g, ' ');
    if (!cleaned) {
      flashCat('err', 'Please enter a category name.');
      return false;
    }
    if (cleaned.toLowerCase() === 'all') {
      flashCat('err', '"All" is reserved. Please use a different name.');
      return false;
    }
    const exists = sectionCategories.some(
      (c) => c.trim().toLowerCase() === cleaned.toLowerCase()
    );
    if (exists) {
      flashCat('err', `"${cleaned}" already exists.`);
      return false;
    }
    onUpdateSubCategories?.(activeCat, [...sectionCategories, cleaned]);
    if (assignToForm) {
      setSubCategory(cleaned);
      setInlineCategoryInput('');
    } else {
      setNewCategoryInput('');
    }
    flashCat('ok', `Added category "${cleaned}".`);
    return true;
  };

  const handleCommitRenameSubCategory = async (oldName: string) => {
    const cleaned = editingCategoryDraft.trim().replace(/\s+/g, ' ');
    if (!cleaned) {
      flashCat('err', 'Category name cannot be empty.');
      return;
    }
    if (cleaned.toLowerCase() === 'all') {
      flashCat('err', '"All" is reserved. Please use a different name.');
      return;
    }
    const duplicate = sectionCategories.some(
      (c) =>
        c.trim().toLowerCase() !== oldName.trim().toLowerCase() &&
        c.trim().toLowerCase() === cleaned.toLowerCase()
    );
    if (duplicate) {
      flashCat('err', `"${cleaned}" already exists.`);
      return;
    }
    if (cleaned === oldName) {
      setEditingCategoryName(null);
      setEditingCategoryDraft('');
      return;
    }
    try {
      await onRenameSubCategory?.(activeCat, oldName, cleaned);
      if (subCategory.trim().toLowerCase() === oldName.trim().toLowerCase()) {
        setSubCategory(cleaned);
      }
      if (selectedSubCatFilter.trim().toLowerCase() === oldName.trim().toLowerCase()) {
        setSelectedSubCatFilter(cleaned);
      }
      setEditingCategoryName(null);
      setEditingCategoryDraft('');
      flashCat('ok', `Renamed "${oldName}" to "${cleaned}".`);
    } catch {
      flashCat('err', 'Could not rename category.');
    }
  };

  const handleRemoveSubCategory = async (targetName: string) => {
    try {
      await onDeleteSubCategory?.(activeCat, targetName);
      if (subCategory.trim().toLowerCase() === targetName.trim().toLowerCase()) {
        setSubCategory('');
      }
      if (selectedSubCatFilter.trim().toLowerCase() === targetName.trim().toLowerCase()) {
        setSelectedSubCatFilter(ALL_SUBCATEGORY_ID);
      }
      if (editingCategoryName === targetName) {
        setEditingCategoryName(null);
        setEditingCategoryDraft('');
      }
      flashCat('ok', `Removed category "${targetName}".`);
    } catch {
      flashCat('err', 'Could not remove category.');
    }
  };

  const handleMoveSubCategory = (catName: string, direction: -1 | 1) => {
    const idx = sectionCategories.indexOf(catName);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= sectionCategories.length) return;
    const next = sectionCategories.slice();
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onUpdateSubCategories?.(activeCat, next);
  };

  useEffect(() => {
    onEditorPageChange?.(isEditorOpen);
    if (!isEditorOpen) {
      setIsSchedulePanelOpen(false);
    }
    return () => {
      onEditorPageChange?.(false);
    };
  }, [isEditorOpen, onEditorPageChange]);

  useEffect(() => {
    if (!isEditorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeEditorRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditorOpen]);

  useEffect(() => {
    const sync = () => setNowMs(Date.now());
    const id = window.setInterval(sync, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3400);
  };

  const countsByCategory = useMemo(() => {
    const map: Record<BharteaCategory, number> = { post: 0, animation: 0, video: 0 };
    for (const it of items) map[it.category] += 1;
    return map;
  }, [items]);

  const categoryItems = useMemo(
    () =>
      items
        .filter((it) => it.category === activeCat)
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt),
    [items, activeCat]
  );

  const uncategorizedCount = useMemo(
    () => categoryItems.filter((it) => !it.subCategory?.trim()).length,
    [categoryItems]
  );

  const categoryScopedItems = useMemo(() => {
    if (selectedSubCatFilter === ALL_SUBCATEGORY_ID) return categoryItems;
    if (selectedSubCatFilter === UNCATEGORIZED_FILTER_ID) {
      return categoryItems.filter((it) => !it.subCategory?.trim());
    }
    return categoryItems.filter((it) => matchesBharteaSubCategory(it, selectedSubCatFilter));
  }, [categoryItems, selectedSubCatFilter]);

  const statusCounts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let hidden = 0;
    for (const it of categoryScopedItems) {
      if (it.hidden) hidden += 1;
      else if (!isBharteaItemPublished(it, nowMs)) scheduled += 1;
      else live += 1;
    }
    return { all: categoryScopedItems.length, live, scheduled, hidden };
  }, [categoryScopedItems, nowMs]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return categoryScopedItems;
    return categoryScopedItems.filter((it) => {
      const isScheduled = !isBharteaItemPublished(it, nowMs);
      if (statusFilter === 'hidden') return it.hidden;
      if (statusFilter === 'scheduled') return !it.hidden && isScheduled;
      return !it.hidden && !isScheduled;
    });
  }, [categoryScopedItems, statusFilter, nowMs]);

  const parsedVideoPreview = useMemo(
    () => (activeCat === 'video' || sourceType === 'url' ? parseVideoLink(urlInput) : null),
    [activeCat, sourceType, urlInput]
  );
  const liveYoutubeId =
    parsedVideoPreview?.type === 'youtube-video' ? parsedVideoPreview.videoId : null;
  const detectedIsLive =
    parsedVideoPreview?.type === 'youtube-video' || parsedVideoPreview?.type === 'direct-video'
      ? parsedVideoPreview.isLive
      : parsedVideoPreview?.type === 'youtube-live-channel';

  const resetForm = () => {
    const now = Date.now();
    setTitle('');
    setSubCategory('');
    setInlineCategoryInput('');
    setUrlInput('');
    setSelectedFile(null);
    setThumbPreview(undefined);
    setCustomThumbUrl('');
    setBodyNotes('');
    setDropdownSourceType('url');
    setDropdownKind('pdf');
    setDropdownUrl('');
    setDropdownFile(null);
    setDropdownCleared(false);
    setPreviewDropdownOpen(false);
    setEditingId(null);
    setPublishMode('now');
    setPublishDate(toLocalDateInputValue(now + 10 * 24 * 60 * 60 * 1000));
    setPublishTime(toLocalTimeInputValue(now));
    setFeedback(null);
    setEditorPart('content');
    setIsSchedulePanelOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (thumbInputRef.current) thumbInputRef.current.value = '';
    if (dropdownFileInputRef.current) dropdownFileInputRef.current.value = '';
  };

  const openAddPage = (cat: BharteaCategory) => {
    setActiveCat(cat);
    resetForm();
    if (
      cat === activeCat &&
      selectedSubCatFilter !== ALL_SUBCATEGORY_ID &&
      selectedSubCatFilter !== UNCATEGORIZED_FILTER_ID
    ) {
      setSubCategory(selectedSubCatFilter);
    }
    // Default to Via Link so pasting links is instant on opening the dedicated Add page
    setSourceType('url');
    setEditorPart('content');
    setIsSchedulePanelOpen(false);
    setIsEditorOpen(true);
    window.setTimeout(() => linkInputRef.current?.focus(), 60);
  };

  const closeEditor = () => {
    setIsEditorOpen(false);
    setIsSchedulePanelOpen(false);
    resetForm();
  };
  const closeEditorRef = useRef(closeEditor);
  closeEditorRef.current = closeEditor;

  const switchCategory = (cat: BharteaCategory) => {
    setActiveCat(cat);
    setWorkspaceTab('items');
    setSelectedSubCatFilter(ALL_SUBCATEGORY_ID);
    setStatusFilter('all');
    setConfirmClear(false);
    setConfirmDeleteId(null);
    setEditingCategoryName(null);
    setEditingCategoryDraft('');
    setNewCategoryInput('');
    setFeedback(null);
  };

  const applySchedulePreset = (preset: { hours?: number; days?: number }) => {
    const now = new Date();
    setPublishMode('schedule');
    if (preset.hours) {
      const target = now.getTime() + preset.hours * 60 * 60 * 1000;
      setPublishDate(toLocalDateInputValue(target));
      setPublishTime(toLocalTimeInputValue(target));
      return;
    }
    const days = preset.days ?? 1;
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    setPublishDate(toLocalDateInputValue(target.getTime()));
    if (!/^\d{2}:\d{2}$/.test(publishTime)) {
      setPublishTime(toLocalTimeInputValue(now.getTime()));
    }
  };

  const resolvedScheduleTs = useMemo(
    () => (publishMode === 'schedule' ? parseLocalDateAndTime(publishDate, publishTime) : undefined),
    [publishMode, publishDate, publishTime]
  );

  const handleFilePicked = async (file: File) => {
    setSelectedFile(file);
    setFeedback(null);
    if (!title.trim()) setTitle(defaultTitleForFile(file));
    setIsPreparing(true);
    try {
      const kind = detectKindFromFile(file, activeCat);
      let generated: string | undefined;
      if (kind === 'pdf') {
        generated = await capturePdfThumbnail(file);
      } else if (kind === 'video') {
        generated = await captureVideoThumbnail(file);
      } else if (kind === 'image') {
        generated = await captureImageThumbnail(file);
      }
      setThumbPreview(generated);
      if (!generated) {
        flash('ok', 'File ready. You can optionally attach a custom thumbnail below.');
      }
    } finally {
      setIsPreparing(false);
    }
  };

  const handleThumbPicked = async (file: File) => {
    setIsPreparing(true);
    try {
      const generated = await captureImageThumbnail(file);
      if (generated) {
        setThumbPreview(generated);
        setCustomThumbUrl('');
      }
    } finally {
      setIsPreparing(false);
    }
  };

  // Expose live state & actions to the Top Navigation Bar (Publish + Schedule icons)
  const isFutureScheduled = Boolean(
    publishMode === 'schedule' && resolvedScheduleTs && resolvedScheduleTs > nowMs
  );

  useEffect(() => {
    if (!onEditorBarStateChange) return;
    if (!isEditorOpen) {
      onEditorBarStateChange(null);
      return;
    }
    onEditorBarStateChange({
      isOpen: true,
      isEditing: Boolean(editingId),
      isSaving,
      isPreparing,
      isScheduled: isFutureScheduled,
      isSchedulePanelOpen,
      category: activeCat,
      publishMode,
    });
  }, [
    onEditorBarStateChange,
    isEditorOpen,
    editingId,
    isSaving,
    isPreparing,
    isFutureScheduled,
    isSchedulePanelOpen,
    activeCat,
    publishMode,
  ]);

  useEffect(() => {
    return () => {
      onEditorBarStateChange?.(null);
    };
  }, [onEditorBarStateChange]);

  useEffect(() => {
    if (!editorActionsRef) return;
    if (!isEditorOpen) {
      editorActionsRef.current = null;
      return;
    }
    editorActionsRef.current = {
      publish: () => {
        if (formRef.current) {
          formRef.current.requestSubmit();
        }
      },
      toggleSchedule: () => {
        setIsSchedulePanelOpen((prev) => !prev);
      },
      close: () => {
        closeEditorRef.current();
      },
    };
    return () => {
      editorActionsRef.current = null;
    };
  }, [editorActionsRef, isEditorOpen]);

  // Manage local object URL when previewing an uploaded file in the Preview tab
  const [selectedFileObjectUrl, setSelectedFileObjectUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedFile) {
      setSelectedFileObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setSelectedFileObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  // Manage local object URL for Dropdown Content (newly picked file or existing stored blob)
  const [dropdownFileObjectUrl, setDropdownFileObjectUrl] = useState<string | null>(null);
  useEffect(() => {
    if (dropdownFile) {
      const url = URL.createObjectURL(dropdownFile);
      setDropdownFileObjectUrl(url);
      return () => {
        URL.revokeObjectURL(url);
      };
    }

    const existing = editingId ? items.find((i) => i.id === editingId) : undefined;
    const dd = existing?.dropdownContent;
    if (
      !isEditorOpen ||
      dropdownCleared ||
      !existing ||
      !dd ||
      dd.sourceType !== 'upload' ||
      !dd.hasBlob
    ) {
      setDropdownFileObjectUrl(null);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    void getBharteaDropdownBlob(existing.id).then((blob) => {
      if (!active) return;
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setDropdownFileObjectUrl(createdUrl);
      } else {
        setDropdownFileObjectUrl(null);
      }
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [dropdownFile, dropdownCleared, editingId, items, isEditorOpen]);

  const detectDropdownKindFromUrl = (raw: string): 'pdf' | 'image' => {
    const clean = raw.split(/[?#]/)[0].toLowerCase();
    if (/\.pdf$/.test(clean)) return 'pdf';
    if (/\.(png|jpe?g|gif|webp|avif|svg|bmp)$/.test(clean)) return 'image';
    return dropdownKind;
  };

  const detectDropdownKindFromFile = (file: File): 'pdf' | 'image' => {
    const mime = (file.type || '').toLowerCase();
    const name = (file.name || '').toLowerCase();
    if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
    return 'image';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isPreparing) return;

    const existing = editingId ? items.find((i) => i.id === editingId) : undefined;
    const effectiveSource: BharteaSourceType = activeCat === 'video' ? 'url' : sourceType;

    if (
      isUnsafeText(title) ||
      isUnsafeText(bodyNotes) ||
      isUnsafeUrl(urlInput) ||
      isUnsafeUrl(dropdownUrl) ||
      isUnsafeUrl(customThumbUrl)
    ) {
      flash('err', SAFETY_BLOCK_MESSAGE);
      return;
    }

    let nextPublishAt: number | undefined;
    if (publishMode === 'schedule') {
      const parsed = parseLocalDateAndTime(publishDate, publishTime);
      if (!parsed) {
        setIsSchedulePanelOpen(true);
        flash('err', 'Please choose a valid publish date and time.');
        return;
      }
      nextPublishAt = parsed;
    }

    const scheduleFeedback = (base: string) => {
      if (nextPublishAt && nextPublishAt > Date.now()) {
        return `${base} Scheduled for ${formatPublishSchedule(nextPublishAt)} (${formatPublishCountdown(nextPublishAt)}).`;
      }
      return base;
    };

    const trimmedCustomThumb = activeCat === 'video' ? '' : customThumbUrl.trim();
    const customSafeThumb = trimmedCustomThumb ? sanitizeSafeUrl(trimmedCustomThumb) : null;
    if (trimmedCustomThumb && !customSafeThumb) {
      setEditorPart('thumbnail');
      flash('err', 'Please enter a valid thumbnail https:// or http:// link.');
      return;
    }

    // Resolve optional Dropdown Content (PDF or Image)
    let nextDropdownContent: BharteaDropdownContent | undefined;
    let nextDropdownBlob: Blob | null | undefined;
    const existingDd = existing?.dropdownContent;
    if (dropdownCleared) {
      nextDropdownContent = undefined;
      nextDropdownBlob = existingDd?.hasBlob ? null : undefined;
    } else if (dropdownSourceType === 'upload') {
      if (dropdownFile) {
        const ddKind = detectDropdownKindFromFile(dropdownFile);
        nextDropdownContent = {
          kind: ddKind,
          sourceType: 'upload',
          fileName: dropdownFile.name,
          mimeType: dropdownFile.type,
          fileSize: dropdownFile.size,
          hasBlob: true,
        };
        nextDropdownBlob = dropdownFile;
      } else if (existingDd?.sourceType === 'upload' && existingDd.hasBlob) {
        nextDropdownContent = existingDd;
        nextDropdownBlob = undefined;
      }
    } else {
      const trimmedDdUrl = dropdownUrl.trim();
      if (trimmedDdUrl) {
        const safeDdUrl = sanitizeSafeUrl(trimmedDdUrl);
        if (!safeDdUrl) {
          setEditorPart('dropdown');
          flash('err', 'Please enter a valid https:// or http:// link for Dropdown PDF/Image.');
          return;
        }
        nextDropdownContent = {
          kind: detectDropdownKindFromUrl(safeDdUrl),
          sourceType: 'url',
          url: safeDdUrl,
          hasBlob: false,
        };
        nextDropdownBlob = existingDd?.hasBlob ? null : undefined;
      }
    }

    const trimmedMainUrl = urlInput.trim();
    const hasCustomThumb = Boolean(customSafeThumb || thumbPreview || existing?.thumbnailUrl);
    const hasTitleText = Boolean(title.trim());
    const hasNotesText = Boolean(activeCat === 'animation' && bodyNotes.trim());

    const saveMinimalOrPartialItem = async () => {
      if (!nextDropdownContent && !hasCustomThumb && !hasTitleText && !hasNotesText && !existing) {
        flash('err', 'Please add content before publishing.');
        return;
      }
      const now = Date.now();
      const chosenSubCat = subCategory.trim() || undefined;
      const fallbackThumb =
        activeCat === 'video'
          ? undefined
          : customSafeThumb ||
            thumbPreview ||
            (nextDropdownContent?.kind === 'image' && nextDropdownContent.url
              ? nextDropdownContent.url
              : undefined) ||
            existing?.thumbnailUrl ||
            getDefaultCategoryThumb(activeCat);

      const nextItem: BharteaItem = {
        ...existing,
        id: existing?.id ?? createBharteaId(),
        category: activeCat,
        ...(chosenSubCat ? { subCategory: chosenSubCat } : { subCategory: undefined }),
        kind: existing?.hasBlob ? existing.kind : 'link',
        sourceType: existing?.hasBlob ? existing.sourceType : 'url',
        title:
          title.trim() ||
          existing?.title ||
          nextDropdownContent?.fileName ||
          (activeCat === 'video' ? 'Video' : activeCat === 'animation' ? 'Animation' : 'Post'),
        ...(existing?.hasBlob
          ? {}
          : { url: undefined, youtubeId: undefined, isLive: undefined }),
        ...(activeCat === 'animation' ? { body: bodyNotes.trim() || undefined } : {}),
        ...(fallbackThumb ? { thumbnailUrl: fallbackThumb } : { thumbnailUrl: undefined }),
        dropdownContent: nextDropdownContent,
        hidden: existing?.hidden ?? false,
        publishAt: nextPublishAt,
        createdAt: existing?.createdAt ?? now,
        order: existing?.order ?? 0,
        hasBlob: Boolean(existing?.hasBlob),
      };

      setIsSaving(true);
      try {
        await onSaveItem(nextItem, undefined, nextDropdownBlob);
        setIsEditorOpen(false);
        resetForm();
        flash(
          'ok',
          scheduleFeedback(existing ? 'Item updated.' : `Added to ${activeCat.toUpperCase()}.`)
        );
      } catch {
        flash('err', 'Could not save item.');
      } finally {
        setIsSaving(false);
      }
    };

    // Video category: YouTube video, Live, channel live, playlist, or direct video link
    if (activeCat === 'video') {
      if (!trimmedMainUrl) {
        await saveMinimalOrPartialItem();
        return;
      }
      const parsed = parseVideoLink(urlInput);
      if (!parsed) {
        setEditorPart('content');
        flash('err', 'Please paste a valid YouTube, Live, playlist, or video link.');
        return;
      }
      const now = Date.now();
      const chosenSubCat = subCategory.trim() || undefined;
      let nextItem: BharteaItem;
      if (parsed.type === 'youtube-video') {
        nextItem = {
          id: existing?.id ?? createBharteaId(),
          category: 'video',
          ...(chosenSubCat ? { subCategory: chosenSubCat } : {}),
          kind: 'youtube',
          sourceType: 'url',
          title:
            title.trim() ||
            (parsed.isLive
              ? `YouTube Live (${parsed.videoId})`
              : `YouTube Video (${parsed.videoId})`),
          url: parsed.canonicalUrl,
          youtubeId: parsed.videoId,
          isLive: parsed.isLive,
          thumbnailUrl: parsed.thumbUrl,
          hidden: existing?.hidden ?? false,
          ...(nextPublishAt !== undefined ? { publishAt: nextPublishAt } : {}),
          createdAt: existing?.createdAt ?? now,
          order: existing?.order ?? 0,
          hasBlob: false,
        };
      } else if (parsed.type === 'youtube-live-channel') {
        nextItem = {
          id: existing?.id ?? createBharteaId(),
          category: 'video',
          ...(chosenSubCat ? { subCategory: chosenSubCat } : {}),
          kind: 'link',
          sourceType: 'url',
          title: title.trim() || 'YouTube Live Stream',
          url: parsed.embedUrl,
          isLive: true,
          hidden: existing?.hidden ?? false,
          ...(nextPublishAt !== undefined ? { publishAt: nextPublishAt } : {}),
          createdAt: existing?.createdAt ?? now,
          order: existing?.order ?? 0,
          hasBlob: false,
        };
      } else if (parsed.type === 'youtube-playlist') {
        nextItem = {
          id: existing?.id ?? createBharteaId(),
          category: 'video',
          ...(chosenSubCat ? { subCategory: chosenSubCat } : {}),
          kind: 'link',
          sourceType: 'url',
          title: title.trim() || 'YouTube Playlist',
          url: parsed.embedUrl,
          hidden: existing?.hidden ?? false,
          ...(nextPublishAt !== undefined ? { publishAt: nextPublishAt } : {}),
          createdAt: existing?.createdAt ?? now,
          order: existing?.order ?? 0,
          hasBlob: false,
        };
      } else if (parsed.type === 'external-embed') {
        nextItem = {
          id: existing?.id ?? createBharteaId(),
          category: 'video',
          ...(chosenSubCat ? { subCategory: chosenSubCat } : {}),
          kind: 'link',
          sourceType: 'url',
          title: title.trim() || parsed.provider || 'Video Link',
          url: parsed.embedUrl,
          isLive: parsed.isLive,
          hidden: existing?.hidden ?? false,
          ...(nextPublishAt !== undefined ? { publishAt: nextPublishAt } : {}),
          createdAt: existing?.createdAt ?? now,
          order: existing?.order ?? 0,
          hasBlob: false,
        };
      } else {
        nextItem = {
          id: existing?.id ?? createBharteaId(),
          category: 'video',
          ...(chosenSubCat ? { subCategory: chosenSubCat } : {}),
          kind: 'video',
          sourceType: 'url',
          title: title.trim() || (parsed.isLive ? 'Live Video Stream' : 'Online Video'),
          url: parsed.url,
          isLive: parsed.isLive,
          hidden: existing?.hidden ?? false,
          ...(nextPublishAt !== undefined ? { publishAt: nextPublishAt } : {}),
          createdAt: existing?.createdAt ?? now,
          order: existing?.order ?? 0,
          hasBlob: false,
        };
      }

      nextItem = {
        ...nextItem,
        dropdownContent: nextDropdownContent,
      };

      setIsSaving(true);
      try {
        await onSaveItem(nextItem, undefined, nextDropdownBlob);
        setIsEditorOpen(false);
        resetForm();
        flash('ok', scheduleFeedback(existing ? 'Video updated.' : 'Video added to VIDEO section.'));
      } catch {
        flash('err', 'Could not save video.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Via Link mode for POST or ANIMATION
    if (effectiveSource === 'url') {
      if (!trimmedMainUrl) {
        await saveMinimalOrPartialItem();
        return;
      }
      const safeUrl = sanitizeSafeUrl(urlInput);
      if (!safeUrl) {
        setEditorPart('content');
        flash('err', 'Please paste a valid https:// or http:// link.');
        return;
      }
      const ytId = extractYouTubeId(safeUrl);
      const parsedYt = ytId ? parseVideoLink(safeUrl) : null;
      const isLive = parsedYt?.type === 'youtube-video' ? parsedYt.isLive : false;
      const kind = ytId ? 'youtube' : detectKindFromUrl(safeUrl, activeCat);

      let resolvedThumb = customSafeThumb || thumbPreview;
      if (!resolvedThumb && ytId) {
        resolvedThumb = getYouTubeThumbUrls(ytId).primary;
      } else if (!resolvedThumb && kind === 'image') {
        resolvedThumb = safeUrl;
      } else if (!resolvedThumb && kind === 'video' && isOnline) {
        setIsPreparing(true);
        resolvedThumb = await captureVideoThumbnail(safeUrl);
        setIsPreparing(false);
      }
      if (!resolvedThumb) {
        resolvedThumb = getDefaultCategoryThumb(activeCat);
      }

      const nextItem: BharteaItem = {
        ...existing,
        id: existing?.id ?? createBharteaId(),
        category: activeCat,
        subCategory: subCategory.trim() || undefined,
        kind,
        sourceType: 'url',
        title: title.trim() || (activeCat === 'animation' ? 'Animation' : 'Post'),
        url: safeUrl,
        ...(activeCat === 'animation' ? { body: bodyNotes.trim() || undefined } : {}),
        ...(ytId ? { youtubeId: ytId, isLive } : {}),
        ...(resolvedThumb ? { thumbnailUrl: resolvedThumb } : {}),
        dropdownContent: nextDropdownContent,
        hidden: existing?.hidden ?? false,
        publishAt: nextPublishAt,
        createdAt: existing?.createdAt ?? Date.now(),
        order: existing?.order ?? 0,
        hasBlob: false,
      };

      setIsSaving(true);
      try {
        await onSaveItem(nextItem, undefined, nextDropdownBlob);
        setIsEditorOpen(false);
        resetForm();
        flash(
          'ok',
          scheduleFeedback(existing ? 'Item updated.' : `Added to ${activeCat.toUpperCase()}.`)
        );
      } catch {
        flash('err', 'Could not save item.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Editing built-in article without re-upload
    if (existing?.kind === 'article' && !selectedFile) {
      const nextItem: BharteaItem = {
        ...existing,
        subCategory: subCategory.trim() || undefined,
        title: title.trim() || existing.title,
        thumbnailUrl:
          customSafeThumb ||
          thumbPreview ||
          existing.thumbnailUrl ||
          getDefaultCategoryThumb(activeCat),
        ...(activeCat === 'animation' ? { body: bodyNotes.trim() || undefined } : {}),
        dropdownContent: nextDropdownContent,
        publishAt: nextPublishAt,
      };
      setIsSaving(true);
      try {
        await onSaveItem(nextItem, undefined, nextDropdownBlob);
        setIsEditorOpen(false);
        resetForm();
        flash('ok', scheduleFeedback('Item updated.'));
      } catch {
        flash('err', 'Could not save changes.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Direct Upload mode for POST or ANIMATION
    if (!selectedFile && !existing) {
      await saveMinimalOrPartialItem();
      return;
    }

    const kind = selectedFile ? detectKindFromFile(selectedFile, activeCat) : existing!.kind;
    const nextItem: BharteaItem = {
      ...existing,
      id: existing?.id ?? createBharteaId(),
      category: activeCat,
      subCategory: subCategory.trim() || undefined,
      kind,
      sourceType: 'upload',
      title:
        title.trim() ||
        (selectedFile ? defaultTitleForFile(selectedFile) : existing!.title),
      fileName: selectedFile?.name ?? existing?.fileName,
      mimeType: selectedFile?.type ?? existing?.mimeType,
      fileSize: selectedFile?.size ?? existing?.fileSize,
      thumbnailUrl:
        customSafeThumb ||
        thumbPreview ||
        existing?.thumbnailUrl ||
        getDefaultCategoryThumb(activeCat),
      ...(activeCat === 'animation' ? { body: bodyNotes.trim() || undefined } : {}),
      dropdownContent: nextDropdownContent,
      hidden: existing?.hidden ?? false,
      publishAt: nextPublishAt,
      createdAt: existing?.createdAt ?? Date.now(),
      order: existing?.order ?? 0,
      hasBlob: Boolean(selectedFile || existing?.hasBlob),
    };

    setIsSaving(true);
    try {
      await onSaveItem(nextItem, selectedFile ?? undefined, nextDropdownBlob);
      setIsEditorOpen(false);
      resetForm();
      flash(
        'ok',
        scheduleFeedback(existing ? 'Item updated.' : `Uploaded to ${activeCat.toUpperCase()}.`)
      );
    } catch {
      flash('err', 'Could not save uploaded file.');
    } finally {
      setIsSaving(false);
    }
  };

  const startEdit = (item: BharteaItem) => {
    const now = Date.now();
    setEditingId(item.id);
    setActiveCat(item.category);
    setSubCategory(item.subCategory ?? '');
    setSourceType(item.category === 'video' ? 'url' : item.sourceType);
    setTitle(item.title ?? '');
    setUrlInput(item.url ?? '');
    setSelectedFile(null);
    setThumbPreview(item.thumbnailUrl);
    setCustomThumbUrl('');
    setBodyNotes(item.body ?? '');
    if (item.dropdownContent) {
      setDropdownSourceType(item.dropdownContent.sourceType);
      setDropdownKind(item.dropdownContent.kind);
      setDropdownUrl(item.dropdownContent.url ?? '');
      setDropdownFile(null);
      setDropdownCleared(false);
    } else {
      setDropdownSourceType('url');
      setDropdownKind('pdf');
      setDropdownUrl('');
      setDropdownFile(null);
      setDropdownCleared(false);
    }
    setPreviewDropdownOpen(false);
    if (typeof item.publishAt === 'number' && item.publishAt > now) {
      setPublishMode('schedule');
      setPublishDate(toLocalDateInputValue(item.publishAt));
      setPublishTime(toLocalTimeInputValue(item.publishAt));
    } else {
      setPublishMode('now');
      setPublishDate(toLocalDateInputValue(now + 10 * 24 * 60 * 60 * 1000));
      setPublishTime(toLocalTimeInputValue(now));
    }
    setFeedback(null);
    setEditorPart('content');
    setIsSchedulePanelOpen(false);
    setIsEditorOpen(true);
  };

  const handlePublishNow = async (item: BharteaItem) => {
    const { publishAt: _removed, ...rest } = item;
    try {
      await onSaveItem({ ...rest, hidden: false });
      flash('ok', `"${item.title}" is now live.`);
    } catch {
      flash('err', 'Could not publish item.');
    }
  };

  const handleToggleHide = async (item: BharteaItem) => {
    try {
      await onSaveItem({ ...item, hidden: !item.hidden });
    } catch {
      flash('err', 'Could not update visibility.');
    }
  };

  const handleMove = async (itemId: string, direction: -1 | 1) => {
    const index = categoryItems.findIndex((it) => it.id === itemId);
    const target = index + direction;
    if (index === -1 || target < 0 || target >= categoryItems.length) return;
    const reordered = categoryItems.slice();
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const updated = reordered.map((it, idx) => ({ ...it, order: idx }));
    try {
      await onReorderItems(updated);
    } catch {
      flash('err', 'Could not reorder items.');
    }
  };

  const activeMeta = CATEGORIES.find((c) => c.id === activeCat)!;
  const ActiveCatIcon = activeMeta.icon;
  const acceptTypes = activeCat === 'animation' ? 'video/*,image/*' : 'application/pdf,image/*';

  const previewThumbSrc =
    activeCat === 'video'
      ? liveYoutubeId
        ? getYouTubeThumbUrls(liveYoutubeId).primary
        : undefined
      : (customThumbUrl.trim() && sanitizeSafeUrl(customThumbUrl)) ||
        thumbPreview ||
        (liveYoutubeId ? getYouTubeThumbUrls(liveYoutubeId).primary : undefined) ||
        (sourceType === 'url' &&
        sanitizeSafeUrl(urlInput) &&
        detectKindFromUrl(urlInput, activeCat) === 'image'
          ? sanitizeSafeUrl(urlInput)!
          : undefined) ||
        getDefaultCategoryThumb(activeCat);

  const [resolvedPreviewSrc, setResolvedPreviewSrc] = useState<string | undefined>(() => {
    if (!previewThumbSrc) return undefined;
    if (!isCacheableExternalThumbUrl(previewThumbSrc)) return previewThumbSrc;
    return getMemoryCachedThumbnail(previewThumbSrc) ?? (isOnline ? previewThumbSrc : undefined);
  });
  const [previewLoadFailed, setPreviewLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPreviewLoadFailed(false);

    if (!previewThumbSrc) {
      setResolvedPreviewSrc(undefined);
      return;
    }

    if (!isCacheableExternalThumbUrl(previewThumbSrc)) {
      setResolvedPreviewSrc(previewThumbSrc);
      return;
    }

    const memHit = getMemoryCachedThumbnail(previewThumbSrc);
    if (memHit) {
      setResolvedPreviewSrc(memHit);
      return;
    }

    const fallbackYt =
      liveYoutubeId && previewThumbSrc.includes('maxresdefault.jpg')
        ? getYouTubeThumbUrls(liveYoutubeId).fallback
        : undefined;

    if (isOnline) {
      setResolvedPreviewSrc(previewThumbSrc);
    } else {
      setResolvedPreviewSrc(undefined);
    }

    void (async () => {
      const cached = await getCachedThumbnailUrl(previewThumbSrc);
      if (cancelled) return;
      if (cached) {
        setResolvedPreviewSrc(cached);
        setPreviewLoadFailed(false);
        return;
      }
      if (fallbackYt) {
        const cachedFb = await getCachedThumbnailUrl(fallbackYt);
        if (cancelled) return;
        if (cachedFb) {
          setResolvedPreviewSrc(cachedFb);
          setPreviewLoadFailed(false);
          return;
        }
      }
      if (isOnline) {
        void downloadAndCacheThumbnail(previewThumbSrc).then((dl) => {
          if (!cancelled && dl) {
            setResolvedPreviewSrc(dl);
            setPreviewLoadFailed(false);
          }
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [previewThumbSrc, liveYoutubeId, isOnline]);

  // DEDICATED FULL-PAGE ADD / EDIT SCREEN (Divided into 3 clear parts: Content, Thumbnail, Preview)
  if (isEditorOpen) {
    const existingItem = editingId ? items.find((i) => i.id === editingId) : undefined;
    const safeLinkUrl = sanitizeSafeUrl(urlInput);
    const hasContentReady =
      activeCat === 'video'
        ? Boolean(parsedVideoPreview)
        : sourceType === 'url'
          ? Boolean(safeLinkUrl)
          : Boolean(selectedFile || existingItem);
    const hasThumbReady = Boolean(previewThumbSrc);

    const previewKind =
      activeCat === 'video'
        ? parsedVideoPreview?.type === 'youtube-video'
          ? 'youtube'
          : parsedVideoPreview?.type === 'direct-video'
            ? 'video'
            : 'link'
        : sourceType === 'upload'
          ? selectedFile
            ? detectKindFromFile(selectedFile, activeCat)
            : (existingItem?.kind ?? (activeCat === 'animation' ? 'video' : 'pdf'))
          : safeLinkUrl
            ? detectKindFromUrl(safeLinkUrl, activeCat)
            : (existingItem?.kind ?? 'link');

    const previewTitle =
      title.trim() ||
      (selectedFile ? defaultTitleForFile(selectedFile) : existingItem?.title) ||
      `Untitled ${activeMeta.label.toLowerCase()}`;

    const previewEmbedUrl =
      liveYoutubeId
        ? `https://www.youtube.com/embed/${liveYoutubeId}?autoplay=0&rel=0&playsinline=1&fs=1&controls=1&vq=medium`
        : parsedVideoPreview?.type === 'youtube-live-channel' ||
            parsedVideoPreview?.type === 'youtube-playlist'
          ? parsedVideoPreview.embedUrl
          : null;

    const previewDirectVideoUrl =
      sourceType === 'upload' && selectedFile && previewKind === 'video'
        ? selectedFileObjectUrl
        : parsedVideoPreview?.type === 'direct-video'
          ? parsedVideoPreview.url
          : sourceType === 'url' && safeLinkUrl && previewKind === 'video'
            ? safeLinkUrl
            : null;

    const previewDirectImageUrl =
      sourceType === 'upload' && selectedFile && previewKind === 'image'
        ? selectedFileObjectUrl
        : sourceType === 'url' && safeLinkUrl && previewKind === 'image'
          ? safeLinkUrl
          : null;

    const existingDd = !dropdownCleared ? existingItem?.dropdownContent : undefined;
    const safeDropdownUrl = sanitizeSafeUrl(dropdownUrl);
    const hasDropdownReady =
      dropdownSourceType === 'upload'
        ? Boolean(dropdownFile || (existingDd?.sourceType === 'upload' && existingDd.hasBlob))
        : Boolean(safeDropdownUrl);
    const effectiveDropdownKind: 'pdf' | 'image' =
      dropdownSourceType === 'upload'
        ? dropdownFile
          ? detectDropdownKindFromFile(dropdownFile)
          : (existingDd?.kind ?? dropdownKind)
        : safeDropdownUrl
          ? detectDropdownKindFromUrl(safeDropdownUrl)
          : dropdownKind;
    const effectiveDropdownSrc =
      dropdownSourceType === 'upload' ? dropdownFileObjectUrl : safeDropdownUrl;
    const effectiveDropdownName =
      dropdownSourceType === 'upload'
        ? (dropdownFile?.name ?? existingDd?.fileName ?? `${effectiveDropdownKind.toUpperCase()} File`)
        : (safeDropdownUrl ?? `${effectiveDropdownKind.toUpperCase()} Link`);

    const EDITOR_PARTS: ReadonlyArray<{
      id: EditorPart;
      step: string;
      label: string;
      hint: string;
      done: boolean;
      icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    }> = [
      {
        id: 'content',
        step: '1',
        label: 'Content',
        hint: 'Opens on click',
        done: hasContentReady,
        icon: ActiveCatIcon,
      },
      {
        id: 'dropdown',
        step: '2',
        label: 'Dropdown',
        hint: 'PDF or image inside icon',
        done: hasDropdownReady,
        icon: ChevronDown,
      },
      ...(activeCat === 'video'
        ? []
        : [
            {
              id: 'thumbnail' as const,
              step: '3',
              label: 'Thumbnail',
              hint: 'Card cover image',
              done: hasThumbReady,
              icon: ImagePlus,
            },
          ]),
      {
        id: 'preview',
        step: activeCat === 'video' ? '3' : '4',
        label: 'Preview',
        hint: 'Card & dropdown view',
        done: hasContentReady || hasDropdownReady || hasThumbReady || Boolean(title.trim()) || Boolean(bodyNotes.trim()),
        icon: Eye,
      },
    ];

    return (
      <section
        aria-label={editingId ? `Edit ${activeMeta.label}` : activeMeta.addLabel}
        className="flex flex-col gap-4 pb-8"
      >
        <form
          id="bhartea-content-form"
          ref={formRef}
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          {/* Toggleable Schedule Panel (opened from Top Bar Schedule icon) */}
          {isSchedulePanelOpen && (
            <div className="rounded-2xl border border-amber-400/40 bg-[#181612] p-3.5 shadow-lg sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                  <CalendarClock className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>Schedule Publishing</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-white/12 bg-black/45 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPublishMode('now')}
                      className={`min-h-[30px] rounded-md px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                        publishMode === 'now'
                          ? 'bg-emerald-600 text-white'
                          : 'text-neutral-300 hover:text-white'
                      }`}
                    >
                      Publish Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishMode('schedule')}
                      className={`min-h-[30px] rounded-md px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                        publishMode === 'schedule'
                          ? 'bg-amber-500 text-neutral-950'
                          : 'text-neutral-300 hover:text-white'
                      }`}
                    >
                      Schedule
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsSchedulePanelOpen(false)}
                    aria-label="Close schedule panel"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {publishMode === 'now' ? (
                <p className="mt-2.5 text-[11px] text-neutral-300">
                  Click the Publish icon in the top bar to make this {activeMeta.label.toLowerCase()} live immediately.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: '+1 Hour', hours: 1 },
                      { label: '+1 Day', days: 1 },
                      { label: '+3 Days', days: 3 },
                      { label: '+7 Days', days: 7 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applySchedulePreset(preset)}
                        className="rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10px] font-bold text-neutral-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="date"
                      value={publishDate}
                      onChange={(e) => setPublishDate(e.target.value)}
                      className="bhartea-fill-outer-spectrum min-h-[38px] w-full rounded-lg px-3 text-xs font-medium text-white focus:outline-none"
                    />
                    <input
                      type="time"
                      value={publishTime}
                      onChange={(e) => setPublishTime(e.target.value)}
                      className="bhartea-fill-outer-spectrum min-h-[38px] w-full rounded-lg px-3 text-xs font-medium text-white focus:outline-none"
                    />
                  </div>

                  {resolvedScheduleTs ? (
                    <p
                      className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                        resolvedScheduleTs > nowMs ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {resolvedScheduleTs > nowMs
                        ? `Scheduled for ${formatPublishSchedule(resolvedScheduleTs)} (${formatPublishCountdown(resolvedScheduleTs, nowMs)}) — tap top bar Publish/Schedule icon to save.`
                        : 'Selected time has passed — will publish immediately.'}
                    </p>
                  ) : (
                    <p className="text-[11px] font-medium text-red-400">
                      Choose both a valid date and time.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Main 4-Part Workspace Card (form#bhartea-content-form > div:nth-of-type(2)) */}
          <div className="rounded-2xl border border-white/10 bg-[#151517] p-4 sm:p-6">
            {/* 4-Part Step Tabs: 1. Content | 2. Dropdown | 3. Thumbnail | 4. Preview */}
            <div
              role="tablist"
              aria-label="Editor parts"
              className={`grid gap-1.5 rounded-2xl border border-white/10 bg-black/45 p-1.5 sm:gap-2 ${
                activeCat === 'video' ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {EDITOR_PARTS.map((part) => {
                const PartIcon = part.icon;
                const isActive = editorPart === part.id;
                return (
                  <button
                    key={part.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setEditorPart(part.id)}
                    className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-center transition-all sm:flex-row sm:gap-2.5 sm:px-3.5 sm:text-left cursor-pointer ${
                      isActive
                        ? `${activeMeta.ctaClass} text-white shadow-sm`
                        : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                        isActive
                          ? 'bg-black/25 text-white'
                          : part.done
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/[0.08] text-neutral-300'
                      }`}
                    >
                      {part.done && !isActive ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <PartIcon className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-extrabold tracking-wide sm:text-xs">
                        {part.step}. {part.label}
                      </div>
                      <div
                        className={`hidden truncate text-[10px] md:block ${
                          isActive ? 'text-white/80' : 'text-neutral-500'
                        }`}
                      >
                        {part.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* PART 1: CONTENT (Opens after clicking the thumbnail) */}
            {editorPart === 'content' && (
              <div role="tabpanel" aria-label="Part 1: Content" className="mt-5 space-y-5">
                {/* Source Toggle (POST & ANIMATION) */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeMeta.iconBox}`}
                    >
                      <ActiveCatIcon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        Part 1 · {activeMeta.label} Content
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        This content opens when someone taps the thumbnail card.
                      </div>
                    </div>
                  </div>

                  {activeCat !== 'video' && (
                    <div className="inline-flex rounded-xl border border-white/12 bg-black/40 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSourceType('url');
                          setFeedback(null);
                        }}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                          sourceType === 'url'
                            ? 'bg-white text-black shadow-xs'
                            : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Via Link
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSourceType('upload');
                          setFeedback(null);
                        }}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                          sourceType === 'upload'
                            ? 'bg-white text-black shadow-xs'
                            : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Upload File
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Primary Link Paste or File Picker */}
                  {activeCat === 'video' || sourceType === 'url' ? (
                    <div>
                      <label
                        htmlFor="bhartea-link-input"
                        className="flex items-center gap-1.5 text-xs font-bold text-neutral-100"
                      >
                        <Link2 className={`h-3.5 w-3.5 ${activeMeta.accentText}`} aria-hidden="true" />
                        <span>{activeMeta.linkLabel}</span>
                      </label>
                      <input
                        id="bhartea-link-input"
                        ref={linkInputRef}
                        type="text"
                        inputMode="url"
                        autoComplete="off"
                        spellCheck={false}
                        value={urlInput}
                        onChange={(e) => {
                          setUrlInput(e.target.value);
                          if (activeCat === 'video') setThumbPreview(undefined);
                          setFeedback(null);
                        }}
                        placeholder={activeMeta.linkPlaceholder}
                        className="bhartea-fill-outer-spectrum mt-1.5 min-h-[46px] w-full rounded-xl px-3.5 text-sm font-medium text-white placeholder:text-neutral-500 focus:outline-none"
                      />
                      {liveYoutubeId && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {detectedIsLive
                              ? `YouTube Live detected (${liveYoutubeId})`
                              : `YouTube video detected (${liveYoutubeId})`}
                          </span>
                        </p>
                      )}
                      {!liveYoutubeId && parsedVideoPreview?.type === 'youtube-live-channel' && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-rose-400">
                          <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>YouTube channel live stream detected</span>
                        </p>
                      )}
                      {!liveYoutubeId && parsedVideoPreview?.type === 'youtube-playlist' && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>YouTube playlist detected</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-neutral-100">
                        {activeCat === 'animation'
                          ? 'Upload Video, GIF, or Image'
                          : 'Upload PDF or Image'}
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={acceptTypes}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleFilePicked(f);
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="bhartea-fill-outer-spectrum mt-1.5 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-neutral-100 transition-colors hover:text-white cursor-pointer"
                      >
                        <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {selectedFile
                            ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                            : editingId
                              ? 'Replace file (optional)'
                              : activeCat === 'animation'
                                ? 'Choose video / GIF / image'
                                : 'Choose PDF / image'}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Title */}
                  <div>
                    <label
                      htmlFor="bhartea-title-input"
                      className="block text-xs font-bold text-neutral-100"
                    >
                      Title <span className="font-normal text-neutral-500">(optional)</span>
                    </label>
                    <input
                      id="bhartea-title-input"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={`Enter ${activeMeta.label.toLowerCase()} title...`}
                      className="bhartea-fill-outer-spectrum mt-1.5 min-h-[42px] w-full rounded-xl px-3.5 text-xs font-medium text-white placeholder:text-neutral-500 focus:outline-none"
                    />
                  </div>

                  {/* Dynamic Sub-Category Picker + Inline Add */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-100">
                      Category <span className="font-normal text-neutral-500">(optional)</span>
                    </label>
                    {sectionCategories.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {sectionCategories.map((catName) => {
                          const active = subCategory === catName;
                          return (
                            <button
                              key={catName}
                              type="button"
                              onClick={() => setSubCategory(active ? '' : catName)}
                              aria-pressed={active}
                              className={`min-h-[32px] rounded-lg border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                                active
                                  ? `${activeMeta.ctaClass} border-transparent text-white`
                                  : 'border-white/12 bg-black/45 text-neutral-300 hover:border-white/30 hover:text-white'
                              }`}
                            >
                              {catName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={inlineCategoryInput}
                        onChange={(e) => setInlineCategoryInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSubCategory(inlineCategoryInput, true);
                          }
                        }}
                        placeholder="Add new category name..."
                        className="bhartea-fill-outer-spectrum min-h-[36px] min-w-0 flex-1 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSubCategory(inlineCategoryInput, true)}
                        className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold text-white cursor-pointer ${activeMeta.ctaClass}`}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                    {categoryFeedback && (
                      <p
                        className={`mt-1.5 text-[11px] font-semibold ${
                          categoryFeedback.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {categoryFeedback.text}
                      </p>
                    )}
                  </div>

                  {/* Notes (ANIMATION only) */}
                  {activeCat === 'animation' && (
                    <div>
                      <label className="block text-xs font-bold text-neutral-100">
                        Notes <span className="font-normal text-neutral-500">(optional)</span>
                      </label>
                      <textarea
                        rows={3}
                        value={bodyNotes}
                        onChange={(e) => setBodyNotes(e.target.value)}
                        placeholder="Write details about this animation..."
                        className="bhartea-fill-outer-spectrum mt-1.5 w-full resize-y rounded-xl px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder:text-neutral-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorPart('dropdown')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-colors cursor-pointer ${activeMeta.ctaClass}`}
                  >
                    <span>Next: Dropdown Content</span>
                  </button>
                </div>
              </div>
            )}

            {/* PART 2: DROPDOWN CONTENT (PDF or Image revealed when user clicks dropdown icon) */}
            {editorPart === 'dropdown' && (
              <div role="tabpanel" aria-label="Part 2: Dropdown Content" className="mt-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeMeta.iconBox}`}
                    >
                      <ChevronDown className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        Part 2 · Dropdown Content (PDF / Image)
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        Opens inside the dropdown icon after clicking the content. Optional.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {hasDropdownReady && (
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownUrl('');
                          setDropdownFile(null);
                          setDropdownCleared(true);
                          if (dropdownFileInputRef.current) dropdownFileInputRef.current.value = '';
                        }}
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-500/10 px-3 text-[11px] font-bold text-red-300 hover:bg-red-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Clear
                      </button>
                    )}

                    <div className="inline-flex rounded-xl border border-white/12 bg-black/40 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownSourceType('url');
                          setDropdownCleared(false);
                        }}
                        className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          dropdownSourceType === 'url'
                            ? 'bg-white text-black shadow-xs'
                            : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Via Link
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownSourceType('upload');
                          setDropdownCleared(false);
                        }}
                        className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          dropdownSourceType === 'upload'
                            ? 'bg-white text-black shadow-xs'
                            : 'text-neutral-300 hover:text-white'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Upload
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-6">
                    {dropdownSourceType === 'url' ? (
                      <>
                        <div>
                          <label
                            htmlFor="bhartea-dropdown-url-input"
                            className="block text-xs font-bold text-neutral-100"
                          >
                            PDF or Image Link{' '}
                            <span className="font-normal text-neutral-500">(optional)</span>
                          </label>
                          <input
                            id="bhartea-dropdown-url-input"
                            type="url"
                            value={dropdownUrl}
                            onChange={(e) => {
                              const next = e.target.value;
                              setDropdownUrl(next);
                              setDropdownCleared(false);
                              const clean = next.split(/[?#]/)[0].toLowerCase();
                              if (/\.pdf$/.test(clean)) setDropdownKind('pdf');
                              else if (/\.(png|jpe?g|gif|webp|avif|svg|bmp)$/.test(clean)) {
                                setDropdownKind('image');
                              }
                            }}
                            placeholder="https://example.com/notes.pdf or image URL..."
                            className="bhartea-fill-outer-spectrum mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-xs font-medium text-white placeholder:text-neutral-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <span className="block text-xs font-bold text-neutral-100">
                            Content Type
                          </span>
                          <div className="mt-1.5 inline-flex rounded-xl border border-white/12 bg-black/45 p-1">
                            <button
                              type="button"
                              onClick={() => setDropdownKind('pdf')}
                              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                                dropdownKind === 'pdf'
                                  ? `${activeMeta.ctaClass} text-white`
                                  : 'text-neutral-300 hover:text-white'
                              }`}
                            >
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => setDropdownKind('image')}
                              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                                dropdownKind === 'image'
                                  ? `${activeMeta.ctaClass} text-white`
                                  : 'text-neutral-300 hover:text-white'
                              }`}
                            >
                              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                              Image
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div>
                        <span className="block text-xs font-bold text-neutral-100">
                          Upload PDF or Image
                        </span>
                        <input
                          ref={dropdownFileInputRef}
                          type="file"
                          accept="application/pdf,image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setDropdownFile(f);
                              setDropdownKind(detectDropdownKindFromFile(f));
                              setDropdownCleared(false);
                            }
                          }}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => dropdownFileInputRef.current?.click()}
                          className="bhartea-fill-outer-spectrum mt-1.5 flex min-h-[88px] w-full flex-col items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-neutral-100 transition-colors hover:text-white cursor-pointer"
                        >
                          <Upload className="h-5 w-5 text-neutral-300" aria-hidden="true" />
                          <span className="truncate max-w-full">
                            {dropdownFile
                              ? `${dropdownFile.name} (${formatBytes(dropdownFile.size)})`
                              : existingDd?.sourceType === 'upload' && existingDd.fileName
                                ? `Replace: ${existingDd.fileName}`
                                : 'Choose PDF or Image from Device'}
                          </span>
                          <span className="text-[10px] font-normal text-neutral-500">
                            Supports PDF, JPG, PNG, WebP, GIF
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 lg:col-span-6">
                    <span className="text-xs font-bold text-neutral-100">
                      Dropdown Attachment Preview
                    </span>
                    <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-white/12 bg-black/60">
                      {hasDropdownReady && effectiveDropdownKind === 'image' && effectiveDropdownSrc ? (
                        <img
                          src={effectiveDropdownSrc}
                          alt="Dropdown image preview"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : hasDropdownReady && effectiveDropdownKind === 'pdf' ? (
                        <div className="flex flex-col items-center gap-2 px-4 text-center">
                          <FileText className={`h-8 w-8 ${activeMeta.accentText}`} aria-hidden="true" />
                          <span className="max-w-xs truncate text-xs font-bold text-white">
                            {effectiveDropdownName}
                          </span>
                          <span className="text-[11px] text-neutral-400">
                            PDF opens inside the dropdown icon
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2 px-4 text-center text-neutral-500">
                          <ChevronDown className="h-6 w-6 opacity-60" aria-hidden="true" />
                          <span className="text-[11px]">
                            Attach a PDF or image to show when users tap the dropdown icon
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorPart('content')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-4 text-xs font-bold text-white hover:bg-white/12 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Content</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorPart(activeCat === 'video' ? 'preview' : 'thumbnail')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-colors cursor-pointer ${activeMeta.ctaClass}`}
                  >
                    <span>{activeCat === 'video' ? 'Next: Preview' : 'Next: Thumbnail'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* PART 3: THUMBNAIL (POST & ANIMATION only; VIDEO uses YouTube thumbnail by default) */}
            {activeCat !== 'video' && editorPart === 'thumbnail' && (
              <div role="tabpanel" aria-label="Part 3: Thumbnail" className="mt-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeMeta.iconBox}`}
                    >
                      <ImagePlus className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        Part 3 · Thumbnail Cover
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        Set the image shown on the feed card before clicking.
                      </div>
                    </div>
                  </div>

                  {(customThumbUrl.trim() || thumbPreview) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomThumbUrl('');
                        setThumbPreview(undefined);
                        if (thumbInputRef.current) thumbInputRef.current.value = '';
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-500/10 px-3 text-[11px] font-bold text-red-300 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-6">
                    <div>
                      <label
                        htmlFor="bhartea-thumb-url-input"
                        className="block text-xs font-bold text-neutral-100"
                      >
                        Thumbnail Image URL{' '}
                        <span className="font-normal text-neutral-500">(optional)</span>
                      </label>
                      <input
                        id="bhartea-thumb-url-input"
                        type="url"
                        value={customThumbUrl}
                        onChange={(e) => setCustomThumbUrl(e.target.value)}
                        placeholder="https://example.com/thumbnail.jpg"
                        className="bhartea-fill-outer-spectrum mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-xs font-medium text-white placeholder:text-neutral-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-bold text-neutral-100">
                        Upload Thumbnail Image
                      </span>
                      <input
                        ref={thumbInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleThumbPicked(f);
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => thumbInputRef.current?.click()}
                        className="bhartea-fill-outer-spectrum mt-1.5 flex min-h-[76px] w-full flex-col items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-neutral-100 transition-colors hover:text-white cursor-pointer"
                      >
                        <ImagePlus className="h-5 w-5 text-neutral-300" aria-hidden="true" />
                        <span>Choose Thumbnail Image from Device</span>
                        <span className="text-[10px] font-normal text-neutral-500">
                          JPG, PNG, WebP or GIF · Recommended 16:9
                        </span>
                      </button>
                    </div>

                    {liveYoutubeId && !customThumbUrl.trim() && !thumbPreview && (
                      <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-300">
                        YouTube thumbnail auto-detected. Upload or paste a URL above only if you want a custom cover.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 lg:col-span-6">
                    <span className="text-xs font-bold text-neutral-100">Selected Thumbnail</span>
                    <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-white/12 bg-black/60">
                      {isPreparing ? (
                        <span className="text-xs font-medium text-neutral-300">
                          Generating thumbnail...
                        </span>
                      ) : resolvedPreviewSrc && !previewLoadFailed ? (
                        <img
                          src={resolvedPreviewSrc}
                          alt="Selected thumbnail"
                          className="h-full w-full object-cover"
                          onLoad={(e) => {
                            if (
                              liveYoutubeId &&
                              previewThumbSrc?.includes('maxresdefault.jpg') &&
                              e.currentTarget.naturalWidth <= 120
                            ) {
                              setThumbPreview(getYouTubeThumbUrls(liveYoutubeId).fallback);
                            } else if (
                              isOnline &&
                              previewThumbSrc &&
                              isCacheableExternalThumbUrl(previewThumbSrc)
                            ) {
                              void downloadAndCacheThumbnail(previewThumbSrc);
                            }
                          }}
                          onError={() => {
                            if (
                              liveYoutubeId &&
                              previewThumbSrc &&
                              !previewThumbSrc.includes('hqdefault.jpg')
                            ) {
                              setThumbPreview(getYouTubeThumbUrls(liveYoutubeId).fallback);
                            } else {
                              setPreviewLoadFailed(true);
                            }
                          }}
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 px-4 text-center text-neutral-500">
                          <ImagePlus className="h-7 w-7 opacity-60" aria-hidden="true" />
                          <span className="text-[11px]">
                            {previewThumbSrc && !isOnline
                              ? 'Saved offline — preview loads when online'
                              : 'No thumbnail selected yet'}
                          </span>
                        </div>
                      )}

                      {detectedIsLive && (
                        <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                          LIVE
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorPart('dropdown')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-4 text-xs font-bold text-white hover:bg-white/12 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dropdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorPart('preview')}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-colors cursor-pointer ${activeMeta.ctaClass}`}
                  >
                    <span>Next: Preview</span>
                  </button>
                </div>
              </div>
            )}

            {/* PART 4: PREVIEW (Thumbnail Card + Opened Content + Interactive Dropdown Icon Preview) */}
            {editorPart === 'preview' && (
              <div role="tabpanel" aria-label="Part 4: Preview" className="mt-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeMeta.iconBox}`}
                    >
                      <Eye className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        Part {activeCat === 'video' ? '3' : '4'} · Live Preview
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        Check the card, opened content, and tap the dropdown icon below to preview PDF/image.
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                      isFutureScheduled
                        ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                        : 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                    }`}
                  >
                    {isFutureScheduled ? (
                      <>
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Scheduled{' '}
                          {resolvedScheduleTs
                            ? formatPublishCountdown(resolvedScheduleTs, nowMs)
                            : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ready to Publish Now</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Feed Card Preview */}
                  <div className="flex flex-col gap-2 lg:col-span-5">
                    <span className="text-xs font-bold text-neutral-200">Thumbnail Card</span>
                    <div className="overflow-hidden rounded-2xl border border-white/12 bg-black/55">
                      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black/70">
                        {isPreparing ? (
                          <span className="text-xs font-medium text-neutral-300">
                            Generating preview...
                          </span>
                        ) : resolvedPreviewSrc && !previewLoadFailed ? (
                          <img
                            src={resolvedPreviewSrc}
                            alt="Card preview"
                            onError={() => setPreviewLoadFailed(true)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1.5 text-neutral-500">
                            <ActiveCatIcon className="h-7 w-7 opacity-60" aria-hidden="true" />
                            <span className="text-[11px]">No thumbnail set</span>
                          </div>
                        )}
                        {detectedIsLive && (
                          <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                            LIVE
                          </span>
                        )}
                        {isFutureScheduled && (
                          <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-neutral-950 shadow">
                            <CalendarClock className="h-3 w-3" aria-hidden="true" />
                            SCHEDULED
                          </span>
                        )}
                      </div>
                      <div className="space-y-1.5 p-3">
                        <div className="line-clamp-2 font-display text-sm font-bold text-white">
                          {previewTitle}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-bold uppercase text-neutral-200">
                            {previewKind}
                          </span>
                          {subCategory.trim() && (
                            <span className="rounded bg-white/[0.1] px-1.5 py-0.5 font-semibold text-neutral-100">
                              {subCategory.trim()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Opened Content Preview */}
                  <div className="flex flex-col gap-2 lg:col-span-7">
                    <span className="text-xs font-bold text-neutral-200">
                      After Clicking Thumbnail
                    </span>
                    <div className="overflow-hidden rounded-2xl border border-white/12 bg-black/60">
                      {previewEmbedUrl ? (
                        <div className="aspect-video w-full bg-black">
                          <iframe
                            src={previewEmbedUrl}
                            title={`Preview of ${previewTitle}`}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        </div>
                      ) : previewDirectVideoUrl ? (
                        <div className="aspect-video w-full bg-black">
                          <video
                            src={previewDirectVideoUrl}
                            poster={resolvedPreviewSrc}
                            controls
                            playsInline
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ) : previewDirectImageUrl ? (
                        <div className="flex aspect-video w-full items-center justify-center bg-black">
                          <img
                            src={previewDirectImageUrl}
                            alt={`Preview of ${previewTitle}`}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      ) : hasContentReady ? (
                        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-5 text-center">
                          <ActiveCatIcon
                            className={`h-8 w-8 ${activeMeta.accentText}`}
                            aria-hidden="true"
                          />
                          <div className="max-w-sm truncate text-xs font-bold text-white">
                            {selectedFile ? selectedFile.name : safeLinkUrl ?? existingItem?.url ?? previewTitle}
                          </div>
                          <span className="text-[11px] text-neutral-400">
                            {previewKind === 'pdf'
                              ? 'Opens inside the built-in PDF viewer'
                              : `Opens as ${previewKind.toUpperCase()} content`}
                          </span>
                        </div>
                      ) : (
                        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-5 text-center text-neutral-500">
                          <ActiveCatIcon className="h-8 w-8 opacity-50" aria-hidden="true" />
                          <span className="text-xs">
                            Add content in Part 1 to preview what opens on click.
                          </span>
                        </div>
                      )}

                      {activeCat === 'animation' && bodyNotes.trim() && (
                        <div className="border-t border-white/10 p-3 text-xs leading-relaxed text-neutral-300">
                          {bodyNotes.trim()}
                        </div>
                      )}

                      {/* Interactive Dropdown Icon Preview */}
                      <div className="border-t border-white/10 bg-black/40">
                        <button
                          type="button"
                          onClick={() => setPreviewDropdownOpen((prev) => !prev)}
                          aria-expanded={previewDropdownOpen}
                          aria-label={previewDropdownOpen ? 'Hide dropdown content preview' : 'Show dropdown content preview'}
                          className="flex w-full items-center justify-center gap-1.5 py-2 text-[11px] font-bold text-neutral-300 transition-colors hover:bg-white/[0.05] hover:text-white cursor-pointer"
                        >
                          {previewDropdownOpen ? (
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>
                            {hasDropdownReady
                              ? `${previewDropdownOpen ? 'Hide' : 'Open'} Dropdown ${effectiveDropdownKind.toUpperCase()}`
                              : 'Dropdown Content (empty)'}
                          </span>
                        </button>

                        {previewDropdownOpen && (
                          <div className="border-t border-white/10 bg-[#18181b] p-3">
                            {hasDropdownReady && effectiveDropdownKind === 'image' && effectiveDropdownSrc ? (
                              <img
                                src={effectiveDropdownSrc}
                                alt="Dropdown preview"
                                className="mx-auto max-h-64 w-full rounded-lg bg-black object-contain"
                              />
                            ) : hasDropdownReady && effectiveDropdownKind === 'pdf' ? (
                              <div className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-4 py-6 text-center">
                                <FileText className={`h-7 w-7 ${activeMeta.accentText}`} aria-hidden="true" />
                                <span className="max-w-xs truncate text-xs font-bold text-white">
                                  {effectiveDropdownName}
                                </span>
                                <span className="text-[11px] text-neutral-400">
                                  Opens inside built-in PDF viewer when user taps the dropdown icon
                                </span>
                              </div>
                            ) : (
                              <p className="py-3 text-center text-[11px] text-neutral-400">
                                No PDF or image attached yet. Add one in Part 2 · Dropdown.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setEditorPart(activeCat === 'video' ? 'dropdown' : 'thumbnail')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-4 text-xs font-bold text-white hover:bg-white/12 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{activeCat === 'video' ? 'Dropdown' : 'Thumbnail'}</span>
                  </button>

                  <p className="text-[11px] font-medium text-neutral-400">
                    Tap the{' '}
                    <span className="font-bold text-white">
                      {isFutureScheduled ? 'Schedule' : 'Publish'}
                    </span>{' '}
                    icon in the top bar to finish.
                  </p>
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`mt-4 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-500/18 text-emerald-300'
                    : 'bg-red-500/18 text-red-300'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>
        </form>
      </section>
    );
  }

  // MAIN PROFESSIONAL SECTION VIEW (POST / ANIMATION / VIDEO separate workspaces)
  return (
    <section aria-label={`${activeMeta.label} Admin Section`} className="flex flex-col gap-4">
      {/* 3 Separate Category Workspace Cards — hidden when focused on a single section page */}
      {!focusedCategory && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {CATEGORIES.map((cat) => {
            const CatIcon = cat.icon;
            const isActive = activeCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => switchCategory(cat.id)}
                aria-pressed={isActive}
                className={`flex flex-col items-start justify-between gap-2 rounded-2xl border p-3 text-left transition-all duration-150 sm:flex-row sm:items-center sm:p-4 cursor-pointer ${
                  isActive
                    ? cat.activeCard
                    : 'border-white/10 bg-[#151517] hover:border-white/25 hover:bg-[#1a1a1d]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.iconBox}`}
                  >
                    <CatIcon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-display text-xs font-extrabold tracking-wide text-white sm:text-sm">
                      {cat.label}
                    </div>
                    <div className="hidden text-[11px] text-neutral-400 sm:block">
                      Section
                    </div>
                  </div>
                </div>
                <span
                  className={`font-mono-nums text-lg font-extrabold leading-none sm:text-xl ${
                    isActive ? cat.accentText : 'text-neutral-300'
                  }`}
                >
                  {countsByCategory[cat.id]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Dedicated Two-Screen Switcher: Content Screen vs Category Management Screen */}
      <div
        role="tablist"
        aria-label={`${activeMeta.label} workspace views`}
        className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-[#151517] p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={workspaceTab === 'items'}
          onClick={() => setWorkspaceTab('items')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold tracking-wide whitespace-nowrap transition-all sm:text-sm cursor-pointer ${
            workspaceTab === 'items'
              ? `${activeMeta.ctaClass} text-white shadow-sm`
              : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          <ActiveCatIcon className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{activeMeta.label}</span>
          <span
            className={`rounded-md px-1.5 py-0.5 font-mono-nums text-[10px] font-bold ${
              workspaceTab === 'items'
                ? 'bg-black/25 text-white'
                : 'bg-white/[0.08] text-neutral-300'
            }`}
          >
            {categoryItems.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={workspaceTab === 'categories'}
          onClick={() => setWorkspaceTab('categories')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold tracking-wide whitespace-nowrap transition-all sm:text-sm cursor-pointer ${
            workspaceTab === 'categories'
              ? `${activeMeta.ctaClass} text-white shadow-sm`
              : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          <Tag className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{activeMeta.label} CATEGORY</span>
          <span
            className={`rounded-md px-1.5 py-0.5 font-mono-nums text-[10px] font-bold ${
              workspaceTab === 'categories'
                ? 'bg-black/25 text-white'
                : 'bg-white/[0.08] text-neutral-300'
            }`}
          >
            {sectionCategories.length}
          </span>
        </button>
      </div>

      {workspaceTab === 'categories' ? (
        /* SEPARATE SCREEN 2: DEDICATED CATEGORY MANAGEMENT SCREEN */
        <div
          role="tabpanel"
          aria-label={`${activeMeta.label} Category Manager`}
          className="rounded-2xl border border-white/10 bg-[#151517] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${activeMeta.iconBox}`}
              >
                <Tag className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-extrabold tracking-tight text-white sm:text-base">
                    {activeMeta.label} CATEGORY
                  </h2>
                  <span className="rounded-md bg-white/[0.08] px-2 py-0.5 font-mono-nums text-[11px] font-bold text-neutral-200">
                    {sectionCategories.length}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400">
                  Add, rename, reorder, or remove categories shown above {activeMeta.label}.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3.5 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddSubCategory(newCategoryInput, false);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                placeholder={`Type a new ${activeMeta.label.toLowerCase()} category name...`}
                className="bhartea-fill-outer-spectrum min-h-[40px] min-w-0 flex-1 rounded-xl px-3.5 text-xs font-medium text-white placeholder:text-neutral-500 focus:outline-none"
              />
              <button
                type="submit"
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white cursor-pointer ${activeMeta.ctaClass}`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add</span>
              </button>
            </form>

            {categoryFeedback && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  categoryFeedback.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-red-500/30 bg-red-500/15 text-red-300'
                }`}
              >
                {categoryFeedback.text}
              </div>
            )}

            {sectionCategories.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-black/30 px-3.5 py-6 text-center text-xs text-neutral-400">
                No categories left. Add a category above anytime.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {sectionCategories.map((catName, idx) => {
                  const isEditingThis = editingCategoryName === catName;
                  const itemCount = countItemsInSubCat(catName);

                  return (
                    <div
                      key={catName}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2"
                    >
                      {isEditingThis ? (
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingCategoryDraft}
                            onChange={(e) => setEditingCategoryDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleCommitRenameSubCategory(catName);
                              } else if (e.key === 'Escape') {
                                setEditingCategoryName(null);
                                setEditingCategoryDraft('');
                              }
                            }}
                            className="bhartea-fill-outer-spectrum min-h-[34px] min-w-0 flex-1 rounded-lg px-2.5 text-xs font-medium text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleCommitRenameSubCategory(catName)}
                            aria-label="Save category name"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategoryName(null);
                              setEditingCategoryDraft('');
                            }}
                            aria-label="Cancel rename"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-neutral-200 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-xs font-bold text-white sm:text-sm">
                              {catName}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSubCatFilter(catName);
                                setStatusFilter('all');
                                setWorkspaceTab('items');
                              }}
                              title={`Open ${catName} in ${activeMeta.label}`}
                              className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono-nums text-[10px] font-semibold text-neutral-200 transition-colors hover:bg-white/18 hover:text-white cursor-pointer"
                            >
                              {itemCount} {itemCount === 1 ? 'item' : 'items'}
                            </button>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={idx <= 0}
                              onClick={() => handleMoveSubCategory(catName, -1)}
                              aria-label={`Move ${catName} up`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-200 hover:bg-white/12 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx >= sectionCategories.length - 1}
                              onClick={() => handleMoveSubCategory(catName, 1)}
                              aria-label={`Move ${catName} down`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-200 hover:bg-white/12 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategoryName(catName);
                                setEditingCategoryDraft(catName);
                              }}
                              aria-label={`Rename ${catName}`}
                              title="Rename category"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white hover:bg-white/12 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemoveSubCategory(catName)}
                              aria-label={`Remove ${catName}`}
                              title="Remove category"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-400/25 bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SEPARATE SCREEN 1: CATEGORY-BASED SECTION CONTENT SCREEN */
        <div role="tabpanel" aria-label={`${activeMeta.label} Content`} className="flex flex-col gap-4">
          {/* Dedicated Single-Section Stats Line Series (reflects selected category) */}
          {focusedCategory && (
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {(
                [
                  { label: 'TOTAL', value: statusCounts.all, color: activeMeta.accentText },
                  { label: 'LIVE', value: statusCounts.live, color: 'text-emerald-400' },
                  { label: 'SCHEDULED', value: statusCounts.scheduled, color: 'text-amber-400' },
                  { label: 'HIDDEN', value: statusCounts.hidden, color: 'text-red-400' },
                ] as const
              ).map((stat) => (
                <div
                  key={stat.label}
                  className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#151517] px-2 py-3 text-center sm:py-3.5"
                >
                  <span className={`font-mono-nums text-xl font-extrabold leading-none sm:text-2xl ${stat.color}`}>
                    {stat.value}
                  </span>
                  <span className="mt-1 text-[9px] font-bold tracking-wider text-neutral-400 sm:text-[10px]">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                feedback.type === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-red-500/30 bg-red-500/15 text-red-300'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Active Category Workspace Card */}
          <div className="rounded-2xl border border-white/10 bg-[#151517] p-4 sm:p-5">
            {/* Action Bar: Section Title + "+ ADD POST / + ADD ANIMATION / + ADD VIDEO" */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-extrabold tracking-tight text-white sm:text-lg">
                    {activeMeta.label}
                  </h2>
                  <span className="rounded-md bg-white/[0.08] px-2 py-0.5 font-mono-nums text-xs font-bold text-neutral-200">
                    {categoryScopedItems.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-neutral-400">{activeMeta.hint}</p>
              </div>

              <button
                type="button"
                onClick={() => openAddPage(activeCat)}
                className={`inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl px-5 text-xs font-extrabold tracking-wider text-white shadow-sm transition-colors whitespace-nowrap cursor-pointer ${activeMeta.ctaClass}`}
              >
                {activeMeta.addLabel}
              </button>
            </div>

            {/* Category Picker Strip — select a category to view its items directly below */}
            {(sectionCategories.length > 0 || uncategorizedCount > 0) && (
              <div className="mt-3.5 border-b border-white/10 pb-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Select Category
                  </span>
                  {selectedSubCatFilter !== ALL_SUBCATEGORY_ID && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubCatFilter(ALL_SUBCATEGORY_ID);
                        setStatusFilter('all');
                      }}
                      className="text-[11px] font-bold text-neutral-300 hover:text-white cursor-pointer"
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSubCatFilter(ALL_SUBCATEGORY_ID);
                      setStatusFilter('all');
                    }}
                    aria-pressed={selectedSubCatFilter === ALL_SUBCATEGORY_ID}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                      selectedSubCatFilter === ALL_SUBCATEGORY_ID
                        ? `${activeMeta.ctaClass} border-transparent text-white shadow-xs`
                        : 'border-white/15 bg-black/40 text-neutral-300 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    <span>All</span>
                    <span className="font-mono-nums text-[10px] opacity-80">
                      {categoryItems.length}
                    </span>
                  </button>

                  {sectionCategories.map((catName) => {
                    const isSelected =
                      selectedSubCatFilter.trim().toLowerCase() === catName.trim().toLowerCase();
                    const count = countItemsInSubCat(catName);
                    return (
                      <button
                        key={catName}
                        type="button"
                        onClick={() => {
                          setSelectedSubCatFilter(catName);
                          setStatusFilter('all');
                        }}
                        aria-pressed={isSelected}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? `${activeMeta.ctaClass} border-transparent text-white shadow-xs`
                            : 'border-white/15 bg-black/40 text-neutral-300 hover:border-white/35 hover:text-white'
                        }`}
                      >
                        <span>{catName}</span>
                        <span className="font-mono-nums text-[10px] opacity-80">{count}</span>
                      </button>
                    );
                  })}

                  {uncategorizedCount > 0 && sectionCategories.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubCatFilter(UNCATEGORIZED_FILTER_ID);
                        setStatusFilter('all');
                      }}
                      aria-pressed={selectedSubCatFilter === UNCATEGORIZED_FILTER_ID}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                        selectedSubCatFilter === UNCATEGORIZED_FILTER_ID
                          ? `${activeMeta.ctaClass} border-transparent text-white shadow-xs`
                          : 'border-white/15 bg-black/40 text-neutral-300 hover:border-white/35 hover:text-white'
                      }`}
                    >
                      <span>Uncategorized</span>
                      <span className="font-mono-nums text-[10px] opacity-80">
                        {uncategorizedCount}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Status Filter Strip + Clear Action */}
            {categoryScopedItems.length > 0 && (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All', count: statusCounts.all },
                      { id: 'live', label: 'Live', count: statusCounts.live },
                      { id: 'scheduled', label: 'Scheduled', count: statusCounts.scheduled },
                      { id: 'hidden', label: 'Hidden', count: statusCounts.hidden },
                    ] as const
                  ).map((chip) => {
                    const active = statusFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setStatusFilter(chip.id)}
                        className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-white/25 bg-white text-black'
                            : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span>{chip.label}</span>
                        <span className={`font-mono-nums ${active ? 'text-black/70' : 'text-neutral-500'}`}>
                          {chip.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedSubCatFilter === ALL_SUBCATEGORY_ID &&
                  (!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-red-400/25 bg-red-500/10 px-2.5 text-[11px] font-semibold text-red-400 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      Clear {activeMeta.label}
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-red-400">Delete all?</span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onClearCategory(activeCat);
                            setConfirmClear(false);
                            flash('ok', `Cleared all ${activeMeta.label} items.`);
                          } catch {
                            flash('err', 'Could not clear section items.');
                          }
                        }}
                        className="min-h-[28px] rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="min-h-[28px] rounded-lg border border-white/15 bg-white/[0.05] px-2.5 text-[11px] text-neutral-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {/* Item List directly below the selected category */}
            {filteredItems.length === 0 ? (
              <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/30 px-4 py-12 text-center">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${activeMeta.iconBox}`}
                >
                  <ActiveCatIcon className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-white">
                  {categoryItems.length === 0
                    ? `No ${activeMeta.label} items yet`
                    : selectedSubCatFilter !== ALL_SUBCATEGORY_ID && categoryScopedItems.length === 0
                      ? `No ${activeMeta.label} items in "${
                          selectedSubCatFilter === UNCATEGORIZED_FILTER_ID
                            ? 'Uncategorized'
                            : selectedSubCatFilter
                        }" yet`
                      : `No ${statusFilter} items`}
                </p>
                <p className="mt-1 max-w-xs text-xs text-neutral-400">
                  {categoryScopedItems.length === 0
                    ? selectedSubCatFilter !== ALL_SUBCATEGORY_ID &&
                      selectedSubCatFilter !== UNCATEGORIZED_FILTER_ID
                      ? `Tap ${activeMeta.addLabel} to add directly into "${selectedSubCatFilter}".`
                      : `Click ${activeMeta.addLabel} to open a dedicated page and paste your link.`
                    : 'Switch status filter above to view other items.'}
                </p>
                {categoryScopedItems.length === 0 && (
                  <button
                    type="button"
                    onClick={() => openAddPage(activeCat)}
                    className={`mt-4 inline-flex min-h-[38px] items-center rounded-xl px-4 text-xs font-extrabold tracking-wider text-white cursor-pointer ${activeMeta.ctaClass}`}
                  >
                    {activeMeta.addLabel}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2.5">
            {filteredItems.map((item) => {
              const globalIdx = categoryItems.findIndex((it) => it.id === item.id);
              const isScheduled = !isBharteaItemPublished(item, nowMs);
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center gap-3 rounded-xl border bg-black/35 p-2.5 transition-colors hover:bg-black/50 sm:p-3 ${
                    item.hidden
                      ? 'border-red-400/35 opacity-80'
                      : isScheduled
                        ? 'border-amber-400/40'
                        : 'border-white/10'
                  }`}
                >
                  <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-black/60">
                    <BharteaThumbImage item={item} />
                    {item.isLive && (
                      <span className="absolute left-1 top-1 rounded bg-red-600 px-1 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-white">
                        LIVE
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-sm font-bold text-white">
                      {item.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                      <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold uppercase text-neutral-200">
                        {item.kind}
                      </span>
                      {item.subCategory && (
                        <span className="rounded bg-white/[0.1] px-1.5 py-0.5 text-[10px] font-semibold text-neutral-100">
                          {item.subCategory}
                        </span>
                      )}
                      <span>{item.sourceType === 'upload' ? 'Uploaded' : 'Link'}</span>
                      {item.fileSize ? (
                        <>
                          <span>·</span>
                          <span className="font-mono-nums">{formatBytes(item.fileSize)}</span>
                        </>
                      ) : null}
                      {item.hidden ? (
                        <span className="font-semibold text-red-400">· Hidden</span>
                      ) : isScheduled && item.publishAt ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                          <span>·</span>
                          <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {formatPublishSchedule(item.publishAt)} (
                            {formatPublishCountdown(item.publishAt, nowMs)})
                          </span>
                        </span>
                      ) : (
                        <span className="font-semibold text-emerald-400">· Live</span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {isScheduled && (
                      <button
                        type="button"
                        onClick={() => void handlePublishNow(item)}
                        title="Publish now"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/22 cursor-pointer"
                      >
                        <Send className="h-3 w-3" aria-hidden="true" />
                        <span className="hidden sm:inline">Live Now</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={globalIdx <= 0}
                      onClick={() => void handleMove(item.id, -1)}
                      aria-label="Move up"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-200 hover:bg-white/12 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={globalIdx === -1 || globalIdx >= categoryItems.length - 1}
                      onClick={() => void handleMove(item.id, 1)}
                      aria-label="Move down"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-200 hover:bg-white/12 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleHide(item)}
                      aria-label={item.hidden ? 'Show item' : 'Hide item'}
                      title={item.hidden ? 'Show' : 'Hide'}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white hover:bg-white/12 cursor-pointer"
                    >
                      {item.hidden ? (
                        <EyeOff className="h-3.5 w-3.5 text-red-400" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label="Edit item"
                      title="Edit"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white hover:bg-white/12 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1 pl-1">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await onDeleteItem(item.id);
                              setConfirmDeleteId(null);
                              flash('ok', 'Item deleted.');
                            } catch {
                              flash('err', 'Could not delete item.');
                            }
                          }}
                          className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Cancel delete"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-neutral-200 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="Delete item"
                        title="Delete"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-400/25 bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
