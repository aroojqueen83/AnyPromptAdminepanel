import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  X,
  Film,
  Image as ImageIcon,
  Link2,
  Upload,
  Star,
  Flame,
  HardDrive,
  Check,
} from 'lucide-react';
import type {
  AiToolType,
  CategoryItem,
  PostItem,
  PromptTool,
} from '../types';
import { formatBytes, type DriveMediaFile } from '../services/driveService';
import { compressImageUnder100KB } from '../utils/imageCompression';
import { MediaThumb } from './MediaThumb';
import {
  ConfirmDialog,
  FieldLabel,
  inputClassName,
  monoInputClassName,
} from './ui';

type SortOption =
  | 'newest'
  | 'oldest'
  | 'title-az'
  | 'most-views'
  | 'most-likes'
  | 'featured-first'
  | 'trending-first';

type InputMode = 'url' | 'upload';

interface QuickToolOption {
  label: string;
  url: string;
  tool: PromptTool;
  aiToolType: AiToolType;
}

const VIDEO_QUICK_TOOLS: QuickToolOption[] = [
  {
    label: 'Try in ChatGPT',
    url: 'https://chatgpt.com/app',
    tool: 'ChatGPT',
    aiToolType: 'chatgpt',
  },
  {
    label: 'Try in Flow',
    url: 'https://labs.google/flow',
    tool: 'Flow',
    aiToolType: 'flow',
  },
  {
    label: 'Try in Gemini',
    url: 'https://gemini.google.com',
    tool: 'Gemini',
    aiToolType: 'gemini',
  },
];

function createEmptyPost(
  mediaMode: 'video' | 'image',
  categories: CategoryItem[],
  nextOrder: number
): PostItem {
  const matchingCat = categories.find((c) =>
    categoryMatchesMode(c, mediaMode)
  );
  const baseCatId = matchingCat ? toBaseCategoryId(matchingCat.id) : '';
  const now = new Date().toISOString();

  return {
    id: `post-${Date.now()}`,
    type: mediaMode,
    title: '',
    description: '',
    prompt: '',
    categoryId: baseCatId,
    categoryName: matchingCat?.name ?? '',
    categoryIds: baseCatId ? [baseCatId] : [],
    categoryNames: matchingCat ? [matchingCat.name] : [],
    tool: mediaMode === 'video' ? 'ChatGPT' : 'Gemini',
    aiToolType: mediaMode === 'video' ? 'chatgpt' : 'gemini',
    toolName: mediaMode === 'video' ? 'Try in ChatGPT' : 'Try in Gemini',
    toolUrl:
      mediaMode === 'video'
        ? 'https://chatgpt.com/app'
        : 'https://gemini.google.com',
    workflowType: 'single',
    thumbnailUrl: '',
    imageUrl: '',
    videoUrl: '',
    referenceImageUrl: '',
    referenceVideoUrl: '',
    referenceThumbnailUrl: '',
    thumbUrl: '',
    referenceVideoThumbnail: '',
    adminPanelSource: 'anyprompt_admin_panel_v2',
    videoFileName: '',
    videoSize: '',
    videoDuration: '',
    videoResolution: '',
    videoMimeType: mediaMode === 'video' ? 'video/mp4' : '',
    videoBitrate: '',
    thumbnailFileName: '',
    thumbnailSize: '',
    thumbnailMimeType: '',
    views: 0,
    likes: 0,
    shares: 0,
    favorites: 0,
    copies: 0,
    generations: 0,
    downloads: 0,
    step1Title: '',
    step1Description: '',
    step1Prompt: '',
    step1ButtonText: 'Copy Step 1 Prompt',
    step1Tool: 'chatgpt',
    step1ToolName: 'Try in ChatGPT',
    step1ToolUrl: 'https://chatgpt.com/app',
    step1RequiresImage: false,
    step1ImageUrl: '',
    step2Title: '',
    step2Description: '',
    step2Prompt: '',
    step2ButtonText: 'Copy Step 2 Prompt',
    step2Tool: 'flow',
    step2ToolName: 'Try in Flow',
    step2ToolUrl: 'https://labs.google/flow',
    step2RequiresImage: false,
    step2ImageUrl: '',
    completionTitle: 'Generation Complete',
    completionMessage: '',
    isFeatured: false,
    isTrending: false,
    isActive: true,
    sortOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
  };
}

function isPostOfMode(post: PostItem, mediaMode: 'video' | 'image'): boolean {
  if (mediaMode === 'video') return post.type === 'video';
  return post.type === 'image' || post.type === 'photo';
}

function toBaseCategoryId(id: string): string {
  return String(id ?? '')
    .trim()
    .replace(/_(video|photo)$/i, '');
}

function categoryMatchesMode(
  category: CategoryItem,
  mediaMode: 'video' | 'image'
): boolean {
  const catType = String(category.type ?? '');
  if (mediaMode === 'video') {
    return catType === 'video' || catType === 'both';
  }
  return catType === 'photo' || catType === 'image' || catType === 'both';
}

function getPostCategoryIds(post: PostItem): string[] {
  const list =
    post.categoryIds && post.categoryIds.length > 0
      ? post.categoryIds
      : post.categoryId
        ? [post.categoryId]
        : [];
  return Array.from(
    new Set(list.map((id) => toBaseCategoryId(id)).filter(Boolean))
  );
}

function getPostCategoryNames(post: PostItem): string[] {
  const ids =
    post.categoryIds && post.categoryIds.length > 0
      ? post.categoryIds.map((id) => toBaseCategoryId(id))
      : post.categoryId
        ? [toBaseCategoryId(post.categoryId)]
        : [];
  const rawNames =
    post.categoryNames && post.categoryNames.length > 0
      ? post.categoryNames
      : post.categoryName
        ? [post.categoryName]
        : [];
  if (ids.length === 0) {
    return Array.from(new Set(rawNames.map((n) => n.trim()).filter(Boolean)));
  }
  const seen = new Set<string>();
  const aligned: string[] = [];
  ids.forEach((id, idx) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    const name = (
      rawNames[idx] ??
      (idx === 0 ? post.categoryName ?? '' : '')
    ).trim();
    if (name) aligned.push(name);
  });
  return aligned;
}

function ModeToggle({
  mode,
  onChange,
  uploadLabel = 'Upload',
}: {
  mode: InputMode;
  onChange: (next: InputMode) => void;
  uploadLabel?: string;
}) {
  return (
    <div className="inline-flex shrink-0 items-center rounded-lg border border-[#26262e] bg-[#0b0b0e] p-0.5">
      <button
        type="button"
        onClick={() => onChange('url')}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
          mode === 'url'
            ? 'orange-gradient text-white shadow-sm shadow-[#ff4d00]/25'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <Link2 className="h-3 w-3" />
        <span>Paste URL</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('upload')}
        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
          mode === 'upload'
            ? 'orange-gradient text-white shadow-sm shadow-[#ff4d00]/25'
            : 'text-zinc-400 hover:text-zinc-200'
        }`}
      >
        <Upload className="h-3 w-3" />
        <span>{uploadLabel}</span>
      </button>
    </div>
  );
}

export function PostsView({
  mediaMode,
  posts,
  categories,
  openNewSignal,
  onClearNewSignal,
  onSavePost,
  onDeletePost,
  onInfoToast,
  driveConnected,
  driveFolderName,
  driveSigningIn,
  onDriveSignIn,
  onOpenDriveSettings,
  onUploadMediaToDrive,
}: {
  mediaMode: 'video' | 'image';
  posts: PostItem[];
  categories: CategoryItem[];
  openNewSignal: boolean;
  onClearNewSignal: () => void;
  onSavePost: (post: PostItem, isNew: boolean) => Promise<void>;
  onDeletePost: (post: PostItem) => Promise<void>;
  onInfoToast: (msg: string) => void;
  driveConnected: boolean;
  driveFolderName: string;
  driveSigningIn: boolean;
  onDriveSignIn: () => Promise<unknown>;
  onOpenDriveSettings: () => void;
  onUploadMediaToDrive: (
    blob: Blob,
    fileName: string,
    kind: 'image' | 'video',
    onProgress?: (percent: number) => void
  ) => Promise<DriveMediaFile>;
}) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'featured' | 'trending' | 'active' | 'inactive'
  >('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [isNewPost, setIsNewPost] = useState(true);
  const [formState, setFormState] = useState<PostItem>(() =>
    createEmptyPost(mediaMode, categories, posts.length + 1)
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Upload/Paste modes for exact screenshot controls
  const [thumbMode, setThumbMode] = useState<InputMode>('url');
  const [refVideoMode, setRefVideoMode] = useState<InputMode>('url');
  const [refThumbMode, setRefThumbMode] = useState<InputMode>('url');
  const [uploadNote, setUploadNote] = useState<
    Record<string, { kind: 'ok' | 'warn'; text: string }>
  >({});
  const [uploadingSlot, setUploadingSlot] = useState<
    'thumb' | 'refVideo' | 'refThumb' | null
  >(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const thumbFileRef = useRef<HTMLInputElement | null>(null);
  const refVideoFileRef = useRef<HTMLInputElement | null>(null);
  const refThumbFileRef = useRef<HTMLInputElement | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<PostItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const modePosts = useMemo(
    () => posts.filter((p) => isPostOfMode(p, mediaMode)),
    [posts, mediaMode]
  );

  const selectableCategories = useMemo(
    () => categories.filter((c) => categoryMatchesMode(c, mediaMode)),
    [categories, mediaMode]
  );

  const stats = useMemo(() => {
    return modePosts.reduce(
      (acc, p) => {
        acc.total += 1;
        if (p.isFeatured) acc.featured += 1;
        if (p.isTrending) acc.trending += 1;
        acc.views += Number(p.views || 0);
        acc.likes += Number(p.likes || 0);
        return acc;
      },
      { total: 0, featured: 0, trending: 0, views: 0, likes: 0 }
    );
  }, [modePosts]);

  const openCreateModal = () => {
    const maxOrder = posts.reduce((m, p) => Math.max(m, p.sortOrder ?? 0), 0);
    setFormState(createEmptyPost(mediaMode, categories, maxOrder + 1));
    setThumbMode('url');
    setRefVideoMode('url');
    setRefThumbMode('url');
    setUploadNote({});
    setIsNewPost(true);
    setFormError('');
    setEditorOpen(true);
  };

  useEffect(() => {
    if (openNewSignal) {
      openCreateModal();
      onClearNewSignal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewSignal]);

  const openEditModal = (post: PostItem) => {
    const resolvedThumb =
      post.thumbUrl || post.thumbnailUrl || post.imageUrl || '';
    const resolvedRefThumb =
      post.referenceVideoThumbnail || post.referenceThumbnailUrl || '';
    const resolvedTitle = post.title || post.step1Title || '';
    const resolvedDescription = post.description || post.step1Description || '';
    const resolvedPrompt = post.prompt || post.step1Prompt || '';
    const resolvedToolName = post.toolName || post.step1ToolName || '';
    const resolvedToolUrl = post.toolUrl || post.step1ToolUrl || '';
    const existingCatIds = getPostCategoryIds(post);
    const rawNames = getPostCategoryNames(post);
    const existingCatNames = existingCatIds.map((id, idx) => {
      const matched = categories.find((c) => toBaseCategoryId(c.id) === id);
      return matched?.name || rawNames[idx] || '';
    });
    setFormState({
      ...post,
      categoryId: existingCatIds[0] || '',
      categoryName: existingCatNames[0] || post.categoryName || '',
      categoryIds: existingCatIds,
      categoryNames: existingCatNames,
      title: resolvedTitle,
      description: resolvedDescription,
      prompt: resolvedPrompt,
      thumbUrl: resolvedThumb,
      thumbnailUrl: resolvedThumb,
      referenceVideoThumbnail: resolvedRefThumb,
      referenceThumbnailUrl: resolvedRefThumb,
      toolName: resolvedToolName,
      toolUrl: resolvedToolUrl,
      step1Title: resolvedTitle,
      step1Description: resolvedDescription,
      step1Prompt: resolvedPrompt,
      step1ToolName: resolvedToolName || (mediaMode === 'video' ? 'Try in ChatGPT' : ''),
      step1ToolUrl:
        resolvedToolUrl ||
        (mediaMode === 'video' ? 'https://chatgpt.com/app' : ''),
      adminPanelSource: 'anyprompt_admin_panel_v2',
    });
    setThumbMode('url');
    setRefVideoMode('url');
    setRefThumbMode('url');
    setUploadNote({});
    setIsNewPost(false);
    setFormError('');
    setEditorOpen(true);
  };

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = modePosts.filter((post) => {
      if (
        categoryFilter !== 'all' &&
        !getPostCategoryIds(post).includes(toBaseCategoryId(categoryFilter))
      ) {
        return false;
      }
      if (statusFilter === 'featured' && !post.isFeatured) return false;
      if (statusFilter === 'trending' && !post.isTrending) return false;
      if (statusFilter === 'active' && !post.isActive) return false;
      if (statusFilter === 'inactive' && post.isActive) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.description.toLowerCase().includes(q) ||
        post.prompt.toLowerCase().includes(q) ||
        post.step1Prompt.toLowerCase().includes(q) ||
        post.categoryName.toLowerCase().includes(q) ||
        getPostCategoryNames(post).some((name) =>
          name.toLowerCase().includes(q)
        ) ||
        post.tool.toLowerCase().includes(q) ||
        post.toolName.toLowerCase().includes(q) ||
        post.step1ToolName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return a.createdAt.localeCompare(b.createdAt);
        case 'title-az':
          return a.title.localeCompare(b.title);
        case 'most-views':
          return (b.views ?? 0) - (a.views ?? 0);
        case 'most-likes':
          return (b.likes ?? 0) - (a.likes ?? 0);
        case 'featured-first':
          return (
            Number(b.isFeatured) - Number(a.isFeatured) ||
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
          );
        case 'trending-first':
          return (
            Number(b.isTrending) - Number(a.isTrending) ||
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
          );
        case 'newest':
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
  }, [modePosts, search, categoryFilter, statusFilter, sortBy]);

  const handleQuickToggleFlag = async (
    post: PostItem,
    field: 'isFeatured' | 'isTrending'
  ) => {
    setTogglingId(`${post.id}:${field}`);
    try {
      await onSavePost(
        {
          ...post,
          [field]: !post[field],
          updatedAt: new Date().toISOString(),
        },
        false
      );
    } finally {
      setTogglingId(null);
    }
  };

  const selectedCategoryIds = useMemo(
    () => getPostCategoryIds(formState),
    [formState]
  );

  const handleToggleCategory = (categoryId: string) => {
    const baseId = toBaseCategoryId(categoryId);
    setFormState((prev) => {
      const currentIds = getPostCategoryIds(prev);
      const exists = currentIds.includes(baseId);
      const nextIds = exists
        ? currentIds.filter((id) => id !== baseId)
        : [...currentIds, baseId];
      const nextNames = nextIds.map((id) => {
        const matched = categories.find((c) => toBaseCategoryId(c.id) === id);
        if (matched?.name) return matched.name;
        const prevIdx = currentIds.indexOf(id);
        return (prev.categoryNames?.[prevIdx] ?? '').trim();
      });
      return {
        ...prev,
        categoryId: nextIds[0] ?? '',
        categoryName: nextNames[0] ?? '',
        categoryIds: nextIds,
        categoryNames: nextNames,
      };
    });
  };

  const handleImageFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'thumb' | 'refThumb'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!driveConnected) {
      setUploadNote((prev) => ({
        ...prev,
        [target]: {
          kind: 'warn',
          text: 'Connect Google Drive first to upload images and auto-fill the HTTPS link.',
        },
      }));
      onInfoToast('Connect Google Drive to upload images');
      return;
    }

    setUploadingSlot(target);
    setUploadProgress(0);
    setUploadNote((prev) => {
      const next = { ...prev };
      delete next[target];
      return next;
    });

    try {
      const compressed = await compressImageUnder100KB(file, {
        maxDimension: 1280,
        initialQualityPct: 82,
      });
      const uploaded = await onUploadMediaToDrive(
        compressed.blob,
        compressed.fileName,
        'image',
        (pct) => setUploadProgress(pct)
      );

      if (target === 'thumb') {
        setFormState((p) => ({
          ...p,
          thumbUrl: uploaded.directUrl,
          thumbnailUrl: uploaded.directUrl,
          imageUrl: mediaMode === 'image' ? uploaded.directUrl : p.imageUrl,
          thumbnailFileName: uploaded.name,
          thumbnailSize: formatBytes(uploaded.sizeBytes),
          thumbnailMimeType: uploaded.mimeType,
        }));
      } else {
        setFormState((p) => ({
          ...p,
          referenceVideoThumbnail: uploaded.directUrl,
          referenceThumbnailUrl: uploaded.directUrl,
        }));
      }

      setUploadNote((prev) => ({
        ...prev,
        [target]: {
          kind: 'ok',
          text: `Uploaded to Google Drive (${driveFolderName}/Images, ~${compressed.kb} KB). Link auto-filled!`,
        },
      }));
      onInfoToast('Image uploaded to Google Drive — link auto-filled');
    } catch (err) {
      setUploadNote((prev) => ({
        ...prev,
        [target]: {
          kind: 'warn',
          text:
            err instanceof Error
              ? err.message
              : 'Could not upload image to Google Drive.',
        },
      }));
    } finally {
      setUploadingSlot(null);
      setUploadProgress(0);
    }
  };

  const handleVideoFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!driveConnected) {
      setUploadNote((prev) => ({
        ...prev,
        refVideo: {
          kind: 'warn',
          text: 'Connect Google Drive first to upload videos and auto-fill the HTTPS link.',
        },
      }));
      onInfoToast('Connect Google Drive to upload videos');
      return;
    }

    setUploadingSlot('refVideo');
    setUploadProgress(0);
    setUploadNote((prev) => {
      const next = { ...prev };
      delete next.refVideo;
      return next;
    });

    try {
      const uploaded = await onUploadMediaToDrive(
        file,
        file.name,
        'video',
        (pct) => setUploadProgress(pct)
      );

      setFormState((p) => ({
        ...p,
        referenceVideoUrl: uploaded.directUrl,
        videoFileName: uploaded.name,
        videoSize: formatBytes(uploaded.sizeBytes),
        videoMimeType: uploaded.mimeType,
      }));

      setUploadNote((prev) => ({
        ...prev,
        refVideo: {
          kind: 'ok',
          text: `Uploaded "${uploaded.name}" to Google Drive (${driveFolderName}/Videos). Link auto-filled!`,
        },
      }));
      onInfoToast('Video uploaded to Google Drive — link auto-filled');
    } catch (err) {
      setUploadNote((prev) => ({
        ...prev,
        refVideo: {
          kind: 'warn',
          text:
            err instanceof Error
              ? err.message
              : 'Could not upload video to Google Drive.',
        },
      }));
    } finally {
      setUploadingSlot(null);
      setUploadProgress(0);
    }
  };

  const renderDriveUploadBox = (
    slot: 'thumb' | 'refVideo' | 'refThumb',
    fileRef: React.RefObject<HTMLInputElement | null>,
    accept: string,
    buttonLabel: string,
    helperText: string,
    currentUrl: string,
    onChangeFile: (e: React.ChangeEvent<HTMLInputElement>) => void
  ) => {
    const isUploadingThis = uploadingSlot === slot;
    const isBusy = uploadingSlot !== null;
    const note = uploadNote[slot];

    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#2f2f38] bg-[#0b0b0e] px-3 py-2.5">
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            onChange={onChangeFile}
            className="hidden"
          />
          {driveConnected ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#ff7a18]/40 bg-[#ff7a18]/15 px-3 py-1.5 text-xs font-medium text-[#ffb14d] transition-colors hover:bg-[#ff7a18]/25 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{isUploadingThis ? `Uploading ${uploadProgress}%` : buttonLabel}</span>
              </button>
              <span className="text-[11px] text-zinc-400">{helperText}</span>
            </div>
          ) : (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <HardDrive className="h-3.5 w-3.5 shrink-0 text-[#ff9a24]" />
                <span>
                  Connect Google Drive to upload media and auto-fill links.
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={driveSigningIn}
                  onClick={onDriveSignIn}
                  className="orange-gradient orange-gradient-hover rounded-md px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-60"
                >
                  {driveSigningIn ? 'Connecting...' : 'Continue with Google'}
                </button>
                <button
                  type="button"
                  onClick={onOpenDriveSettings}
                  className="rounded-md border border-[#2c2c35] bg-[#16161b] px-2.5 py-1 text-[11px] font-medium text-zinc-300 hover:bg-[#1f1f27]"
                >
                  Settings
                </button>
              </div>
            </div>
          )}
        </div>

        {isUploadingThis && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="orange-gradient h-full transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}

        {currentUrl && (
          <div className="truncate rounded-md border border-[#22222a] bg-[#0d0d11] px-2.5 py-1.5 font-mono text-[10px] text-zinc-400">
            {currentUrl}
          </div>
        )}

        {note && (
          <p
            className={`text-[11px] ${
              note.kind === 'ok' ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {note.text}
          </p>
        )}
      </div>
    );
  };

  const applyQuickTool = (option: QuickToolOption) => {
    setFormState((p) => ({
      ...p,
      tool: option.tool,
      aiToolType: option.aiToolType,
      toolName: option.label,
      toolUrl: option.url,
      ...(mediaMode === 'video'
        ? {
            step1Tool: option.aiToolType,
            step1ToolName: option.label,
            step1ToolUrl: option.url,
          }
        : {}),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = formState.title.trim();
    const trimmedThumb = (
      formState.thumbUrl ||
      formState.thumbnailUrl ||
      formState.imageUrl ||
      ''
    ).trim();

    if (mediaMode === 'video' && !trimmedTitle) {
      setFormError('Title is required.');
      return;
    }

    if (selectedCategoryIds.length === 0) {
      setFormError('Please select at least 1 category.');
      return;
    }

    if (!trimmedThumb) {
      setFormError(
        mediaMode === 'video'
          ? 'Thumbnail (16:9) URL is required.'
          : 'Feed Thumbnail (4:5) URL is required.'
      );
      return;
    }

    const trimmedPrompt = (
      mediaMode === 'video'
        ? formState.prompt || formState.step1Prompt
        : formState.prompt
    ).trim();

    if (mediaMode === 'video') {
      if (!trimmedPrompt) {
        setFormError('Prompt is required.');
        return;
      }
    } else {
      if (!trimmedPrompt) {
        setFormError('Image Prompt is required.');
        return;
      }
    }

    setSaving(true);
    setFormError('');
    try {
      const finalCategoryIds = selectedCategoryIds
        .map((id) => toBaseCategoryId(id))
        .filter(Boolean);
      const finalCategoryNames = finalCategoryIds.map((id, idx) => {
        const matched = categories.find((c) => toBaseCategoryId(c.id) === id);
        return (
          matched?.name?.trim() ||
          formState.categoryNames?.[idx]?.trim() ||
          (idx === 0 ? formState.categoryName.trim() : '')
        );
      });
      const primaryCategoryId = finalCategoryIds[0] || '';
      const primaryCategoryName = finalCategoryNames[0] || '';
      const now = new Date().toISOString();
      const trimmedRefVideo = formState.referenceVideoUrl.trim();
      const trimmedRefThumb = (
        formState.referenceVideoThumbnail ||
        formState.referenceThumbnailUrl ||
        ''
      ).trim();
      const trimmedDescription = (
        formState.description ||
        formState.step1Description ||
        ''
      ).trim();
      const trimmedToolName = (
        formState.toolName ||
        formState.step1ToolName ||
        ''
      ).trim();
      const trimmedToolUrl = (
        formState.toolUrl ||
        formState.step1ToolUrl ||
        ''
      ).trim();

      const payload: PostItem =
        mediaMode === 'video'
          ? {
              ...formState,
              type: 'video',
              title: trimmedTitle,
              categoryId: primaryCategoryId,
              categoryName: primaryCategoryName,
              categoryIds: finalCategoryIds,
              categoryNames: finalCategoryNames,
              description: trimmedDescription,
              prompt: trimmedPrompt,
              thumbUrl: trimmedThumb,
              thumbnailUrl: trimmedThumb,
              referenceVideoUrl: trimmedRefVideo,
              referenceVideoThumbnail: trimmedRefThumb,
              referenceThumbnailUrl: trimmedRefThumb,
              toolName: trimmedToolName,
              toolUrl: trimmedToolUrl,
              step1Title: trimmedTitle,
              step1Description: trimmedDescription,
              step1Prompt: trimmedPrompt,
              step1ToolName: trimmedToolName,
              step1ToolUrl: trimmedToolUrl,
              adminPanelSource: 'anyprompt_admin_panel_v2',
              createdAt: formState.createdAt || now,
              updatedAt: now,
            }
          : {
              ...formState,
              type: 'image',
              title: formState.title.trim(),
              categoryId: primaryCategoryId,
              categoryName: primaryCategoryName,
              categoryIds: finalCategoryIds,
              categoryNames: finalCategoryNames,
              prompt: trimmedPrompt,
              thumbUrl: trimmedThumb,
              thumbnailUrl: trimmedThumb,
              imageUrl: trimmedThumb,
              tool: formState.tool || 'Gemini',
              aiToolType: formState.aiToolType || 'gemini',
              toolName: formState.toolName.trim() || 'Try in Gemini',
              toolUrl: formState.toolUrl.trim() || 'https://gemini.google.com',
              adminPanelSource: 'anyprompt_admin_panel_v2',
              createdAt: formState.createdAt || now,
              updatedAt: now,
            };

      await onSavePost(payload, isNewPost);
      setEditorOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save post.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeletePost(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const renderBadges = (post: PostItem) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {post.workflowType === '2-step' && (
        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-medium text-sky-300">
          2-Step
        </span>
      )}
      {post.isFeatured && (
        <span className="rounded bg-[#ff7a18]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#ffab52]">
          Featured
        </span>
      )}
      {post.isTrending && (
        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
          Trending
        </span>
      )}
      <span
        className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
          post.isActive
            ? 'bg-emerald-500/15 text-emerald-300'
            : 'bg-zinc-800 text-zinc-400'
        }`}
      >
        {post.isActive ? 'Active' : 'Inactive'}
      </span>
    </div>
  );

  const headingLabel = mediaMode === 'video' ? 'Video Posts' : 'Image Posts';
  const currentThumbValue =
    formState.thumbUrl || formState.thumbnailUrl || formState.imageUrl || '';
  const currentRefThumbValue =
    formState.referenceVideoThumbnail || formState.referenceThumbnailUrl || '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {headingLabel}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Filtered from unified{' '}
            <span className="font-mono text-xs text-zinc-300">posts</span>{' '}
            collection where{' '}
            <span className="font-mono text-xs text-zinc-300">
              type = {mediaMode}
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="orange-gradient orange-gradient-hover inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#ff4d00]/20 transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Add {mediaMode === 'video' ? 'Video' : 'Image'} Post</span>
        </button>
      </div>

      {/* Stats Header */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-[#222229] bg-[#111114] px-4 py-3">
          <div className="text-[11px] font-medium text-zinc-400">Total</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl border border-[#222229] bg-[#111114] px-4 py-3">
          <div className="text-[11px] font-medium text-zinc-400">Featured</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#ffab52]">
            {stats.featured}
          </div>
        </div>
        <div className="rounded-xl border border-[#222229] bg-[#111114] px-4 py-3">
          <div className="text-[11px] font-medium text-zinc-400">Trending</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-300">
            {stats.trending}
          </div>
        </div>
        <div className="rounded-xl border border-[#222229] bg-[#111114] px-4 py-3">
          <div className="text-[11px] font-medium text-zinc-400">Views</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {stats.views.toLocaleString()}
          </div>
        </div>
        <div className="col-span-2 rounded-xl border border-[#222229] bg-[#111114] px-4 py-3 sm:col-span-1">
          <div className="text-[11px] font-medium text-zinc-400">Likes</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
            {stats.likes.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#222229] bg-[#111114] p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative flex-1 sm:min-w-[220px] sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, prompt, tool..."
              className="w-full rounded-lg border border-[#25252b] bg-[#0b0b0e] py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#ff7a18] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-[#25252b] bg-[#0b0b0e] px-3 py-2 text-xs font-medium text-zinc-200 focus:border-[#ff7a18] focus:outline-none"
          >
            <option value="all">All categories</option>
            {selectableCategories.map((cat) => (
              <option key={cat.id} value={toBaseCategoryId(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as
                  | 'all'
                  | 'featured'
                  | 'trending'
                  | 'active'
                  | 'inactive'
              )
            }
            aria-label="Filter by status"
            className="rounded-lg border border-[#25252b] bg-[#0b0b0e] px-3 py-2 text-xs font-medium text-zinc-200 focus:border-[#ff7a18] focus:outline-none"
          >
            <option value="all">All status</option>
            <option value="featured">Featured only</option>
            <option value="trending">Trending only</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort posts"
            className="rounded-lg border border-[#25252b] bg-[#0b0b0e] px-3 py-2 text-xs font-medium text-zinc-200 focus:border-[#ff7a18] focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
            <option value="title-az">Sort: Title A-Z</option>
            <option value="most-views">Sort: Most Views</option>
            <option value="most-likes">Sort: Most Likes</option>
            <option value="featured-first">Sort: Featured First</option>
            <option value="trending-first">Sort: Trending First</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <span className="font-mono text-xs tabular-nums text-zinc-500">
            {filteredPosts.length} / {modePosts.length}
          </span>
          <div className="inline-flex rounded-lg border border-[#25252b] bg-[#0b0b0e] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#222229] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#222229] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty state */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-xl border border-[#222229] bg-[#111114] px-6 py-16 text-center">
          <p className="text-sm font-medium text-zinc-200">
            {modePosts.length === 0
              ? `No ${mediaMode} posts yet.`
              : 'No posts match your current search or filters.'}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {modePosts.length === 0
              ? `Click Add ${mediaMode === 'video' ? 'Video' : 'Image'} Post to create one.`
              : 'Try adjusting your search or category filter.'}
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-xl border border-[#222229] bg-[#111114]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#1f1f25] text-xs font-medium text-zinc-500">
                  <th className="px-5 py-3.5">Post</th>
                  <th className="px-3 py-3.5">Category</th>
                  {mediaMode === 'video' && (
                    <th className="px-3 py-3.5">Tool</th>
                  )}
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-3 py-3.5 text-right">Views</th>
                  <th className="px-3 py-3.5 text-right">Likes</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a1a20]">
                {filteredPosts.map((post) => {
                  const categoryNames = getPostCategoryNames(post);
                  const categoryLabel = categoryNames.join(' · ');
                  const displayTitle =
                    post.title ||
                    categoryLabel ||
                    (post.type === 'image' ? 'Image Post' : 'Video Post');
                  return (
                  <tr
                    key={post.id}
                    className="transition-colors hover:bg-[#16161b]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3.5">
                        <MediaThumb
                          src={post.thumbUrl || post.thumbnailUrl || post.imageUrl}
                          alt={displayTitle}
                          type={post.type}
                          className={
                            mediaMode === 'video' ? 'h-11 w-[78px]' : 'h-14 w-11'
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="max-w-[240px] truncate text-[13px] font-medium text-zinc-100">
                              {post.type === 'image' && !post.title
                                ? (post.prompt || displayTitle)
                                : displayTitle}
                            </span>
                            {Boolean(post.referenceVideoUrl?.trim()) && (
                              <span
                                title="Has Reference Video"
                                className="orange-gradient inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none tracking-wide text-white shadow-sm shadow-[#ff4d00]/25"
                              >
                                <Film className="h-2.5 w-2.5" />
                                REF
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
                            {post.type === 'video' ? (
                              <Film className="h-3 w-3 shrink-0 text-[#ff9a24]" />
                            ) : (
                              <ImageIcon className="h-3 w-3 shrink-0 text-zinc-400" />
                            )}
                            <span className="max-w-[230px] truncate">
                              {post.type === 'image' && !post.title
                                ? (categoryLabel || 'Image Post')
                                : (post.description || post.prompt || post.step1Prompt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs text-zinc-300">
                      {categoryNames.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {categoryNames.map((name) => (
                            <span
                              key={name}
                              className="rounded border border-[#272730] bg-[#16161b] px-2 py-0.5 text-[11px] text-zinc-200"
                            >
                              {name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    {mediaMode === 'video' && (
                      <td className="px-3 py-3.5 text-xs text-zinc-300">
                        {post.toolName || post.step1ToolName || post.tool}
                      </td>
                    )}
                    <td className="px-3 py-3.5">{renderBadges(post)}</td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-300">
                      {post.views.toLocaleString()}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-300">
                      {post.likes.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={togglingId === `${post.id}:isFeatured`}
                          onClick={() => handleQuickToggleFlag(post, 'isFeatured')}
                          title={
                            post.isFeatured
                              ? 'Remove from Featured'
                              : 'Mark as Featured'
                          }
                          aria-label={
                            post.isFeatured
                              ? `Unfeature ${post.title}`
                              : `Feature ${post.title}`
                          }
                          className={`rounded-md p-2 transition-colors disabled:opacity-50 ${
                            post.isFeatured
                              ? 'bg-[#ff7a18]/15 text-[#ffab52] hover:bg-[#ff7a18]/25'
                              : 'text-zinc-500 hover:bg-[#23232b] hover:text-[#ffab52]'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${post.isFeatured ? 'fill-current' : ''}`}
                          />
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === `${post.id}:isTrending`}
                          onClick={() => handleQuickToggleFlag(post, 'isTrending')}
                          title={
                            post.isTrending
                              ? 'Remove from Trending'
                              : 'Mark as Trending'
                          }
                          aria-label={
                            post.isTrending
                              ? `Untrend ${post.title}`
                              : `Mark ${post.title} trending`
                          }
                          className={`rounded-md p-2 transition-colors disabled:opacity-50 ${
                            post.isTrending
                              ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                              : 'text-zinc-500 hover:bg-[#23232b] hover:text-amber-300'
                          }`}
                        >
                          <Flame
                            className={`h-3.5 w-3.5 ${post.isTrending ? 'fill-current' : ''}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(post)}
                          aria-label={`Edit ${post.title}`}
                          className="rounded-md p-2 text-zinc-400 transition-colors hover:bg-[#23232b] hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(post)}
                          aria-label={`Delete ${post.title}`}
                          className="rounded-md p-2 text-zinc-400 transition-colors hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 ${
            mediaMode === 'video'
              ? 'sm:grid-cols-2 xl:grid-cols-3'
              : 'sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
          }`}
        >
          {filteredPosts.map((post) => {
            const categoryNames = getPostCategoryNames(post);
            const categoryLabel = categoryNames.join(' · ');
            const displayTitle =
              post.title ||
              categoryLabel ||
              (post.type === 'image' ? 'Image Post' : 'Video Post');
            return (
            <article
              key={post.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#222229] bg-[#111114] transition-colors hover:border-[#32323c]"
            >
              <div
                className={`relative w-full overflow-hidden bg-[#0c0c0f] ${
                  mediaMode === 'video' ? 'aspect-video' : 'aspect-[4/5]'
                }`}
              >
                <MediaThumb
                  src={post.thumbUrl || post.thumbnailUrl || post.imageUrl}
                  alt={displayTitle}
                  type={post.type}
                  className="h-full w-full rounded-none border-0"
                />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                <div className="absolute bottom-2.5 left-3 flex items-center gap-2 text-[11px] font-medium text-white">
                  {mediaMode === 'video' && (
                    <>
                      <span>{post.toolName || post.step1ToolName || post.tool}</span>
                      <span className="text-white/40">·</span>
                    </>
                  )}
                  <span className="font-mono tabular-nums">
                    {post.views.toLocaleString()} views
                  </span>
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                  {categoryNames.length > 0 ? (
                    categoryNames.map((name) => (
                      <span
                        key={name}
                        className="rounded border border-[#262630] bg-[#16161c] px-1.5 py-0.5 text-[11px] text-zinc-300"
                      >
                        {name}
                      </span>
                    ))
                  ) : (
                    <span>Uncategorized</span>
                  )}
                </div>
                {mediaMode === 'video' || post.title ? (
                  <div className="mt-1 flex items-center gap-2">
                    <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-white">
                      {displayTitle}
                    </h3>
                    {Boolean(post.referenceVideoUrl?.trim()) && (
                      <span
                        title="Has Reference Video"
                        className="orange-gradient inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none tracking-wide text-white shadow-sm shadow-[#ff4d00]/25"
                      >
                        <Film className="h-2.5 w-2.5" />
                        REF
                      </span>
                    )}
                  </div>
                ) : null}
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                  {post.description || post.prompt || post.step1Prompt}
                </p>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#1e1e24] pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={togglingId === `${post.id}:isFeatured`}
                      onClick={() => handleQuickToggleFlag(post, 'isFeatured')}
                      title={
                        post.isFeatured
                          ? 'Remove from Featured'
                          : 'Mark as Featured'
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                        post.isFeatured
                          ? 'border-[#ff7a18]/50 bg-[#ff7a18]/15 text-[#ffab52]'
                          : 'border-[#2a2a33] text-zinc-400 hover:text-[#ffab52]'
                      }`}
                    >
                      <Star
                        className={`h-3 w-3 ${post.isFeatured ? 'fill-current' : ''}`}
                      />
                      <span>Featured</span>
                    </button>
                    <button
                      type="button"
                      disabled={togglingId === `${post.id}:isTrending`}
                      onClick={() => handleQuickToggleFlag(post, 'isTrending')}
                      title={
                        post.isTrending
                          ? 'Remove from Trending'
                          : 'Mark as Trending'
                      }
                      className={`rounded-md border p-1.5 transition-colors disabled:opacity-50 ${
                        post.isTrending
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                          : 'border-[#2a2a33] text-zinc-400 hover:text-amber-300'
                      }`}
                      aria-label={
                        post.isTrending
                          ? `Untrend ${post.title}`
                          : `Mark ${post.title} trending`
                      }
                    >
                      <Flame
                        className={`h-3 w-3 ${post.isTrending ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(post)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#2a2a33] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1c1c23] hover:text-white"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(post)}
                      className="rounded-md border border-[#2a2a33] p-1.5 text-zinc-400 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                      aria-label={`Delete ${displayTitle}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
            );
          })}
        </div>
      )}

      {/* Exact Modal matching reference screenshots */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-[2px] sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="post-modal-title"
        >
          <div
            className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-xl border border-[#27272e] bg-[#111114] shadow-2xl ${
              mediaMode === 'video' ? 'max-w-2xl' : 'max-w-xl'
            }`}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#1f1f25] px-6 py-4">
              <div>
                <h2
                  id="post-modal-title"
                  className="text-base font-semibold text-white"
                >
                  {isNewPost
                    ? `Add ${mediaMode === 'video' ? 'Video' : 'Image'} Post`
                    : `Edit ${mediaMode === 'video' ? 'Video' : 'Image'} Post`}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                  {mediaMode === 'video'
                    ? 'Post · active fields only · adminPanelSource: anyprompt_admin_panel_v2'
                    : 'imagepost · active fields only · adminPanelSource: anyprompt_admin_panel_v2'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close modal"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-[#1f1f26] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {formError && (
                  <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                    {formError}
                  </div>
                )}

                {mediaMode === 'video' ? (
                  <>
                    {/* Video Title + Multi-Category Buttons (up to 2) */}
                    <div>
                      <FieldLabel htmlFor="video-title" required>
                        Title
                      </FieldLabel>
                      <input
                        id="video-title"
                        type="text"
                        value={formState.title}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            title: e.target.value,
                            step1Title: e.target.value,
                          }))
                        }
                        placeholder="e.g. Viral 3D Cartoon Story"
                        className={inputClassName}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <FieldLabel required>Categories</FieldLabel>
                        <span className="rounded bg-[#1a1a22] px-2 py-0.5 font-mono text-[11px] text-[#ffab52]">
                          {selectedCategoryIds.length} selected
                        </span>
                      </div>
                      {selectableCategories.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#2c2c35] bg-[#0e0e12] px-3 py-2.5 text-xs text-zinc-500">
                          No video or &ldquo;both&rdquo; categories found. Add one in the Categories tab first.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {selectableCategories.map((cat) => {
                            const selected = selectedCategoryIds.includes(
                              toBaseCategoryId(cat.id)
                            );
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => handleToggleCategory(cat.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
                                  selected
                                    ? 'orange-gradient border-[#ff9a24] text-white shadow-sm shadow-[#ff4d00]/25'
                                    : 'border-[#272730] bg-[#141418] text-zinc-300 hover:border-[#3c3c49] hover:text-white'
                                }`}
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor: selected
                                      ? '#ffffff'
                                      : cat.colorHex || '#FF7A18',
                                  }}
                                />
                                <span>{cat.name}</span>
                                {selected && <Check className="h-3.5 w-3.5" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <p className="text-[11px] text-zinc-500">
                        Select one or more categories — clicking a selected category deselects it.
                      </p>
                    </div>

                    {/* Description */}
                    <div>
                      <FieldLabel htmlFor="video-description">
                        Description
                      </FieldLabel>
                      <textarea
                        id="video-description"
                        rows={2}
                        value={formState.description}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            description: e.target.value,
                            step1Description: e.target.value,
                          }))
                        }
                        placeholder="Short video description (optional)"
                        className={`${inputClassName} resize-y leading-relaxed`}
                      />
                    </div>

                    {/* Thumbnail (16:9) * */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="video-thumb-url"
                          className="text-xs font-medium text-zinc-200"
                        >
                          Thumbnail (16:9) <span className="text-red-400">*</span>
                        </label>
                        <ModeToggle mode={thumbMode} onChange={setThumbMode} />
                      </div>

                      {thumbMode === 'url' ? (
                        <input
                          id="video-thumb-url"
                          type="text"
                          value={currentThumbValue}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              thumbUrl: e.target.value,
                              thumbnailUrl: e.target.value,
                            }))
                          }
                          placeholder="https://..."
                          className={monoInputClassName}
                        />
                      ) : (
                        renderDriveUploadBox(
                          'thumb',
                          thumbFileRef,
                          'image/*',
                          'Upload Image to Drive',
                          `Saves WebP to ${driveFolderName}/Images`,
                          currentThumbValue,
                          (e) => handleImageFileSelect(e, 'thumb')
                        )
                      )}

                      <p className="text-[11px] text-zinc-500">
                        Field: thumbUrl
                      </p>

                      {/* 16:9 Preview */}
                      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#222229] bg-[#09090c]">
                        {currentThumbValue ? (
                          <img
                            src={currentThumbValue}
                            alt="Thumbnail 16:9 preview"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-zinc-500">
                            <ImageIcon className="h-5 w-5" />
                            <span className="text-xs">16:9 preview</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Reference Video (Optional) */}
                    <div className="space-y-4 border-t border-[#1f1f25] pt-5">
                      <div className="flex items-center gap-2">
                        <Film className="h-4 w-4 text-[#ff9a24]" />
                        <span className="text-sm font-semibold text-white">
                          Reference Video
                        </span>
                        <span className="text-xs text-zinc-500">(Optional)</span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="video-ref-url"
                            className="text-xs font-medium text-zinc-200"
                          >
                            Reference Video URL
                          </label>
                          <ModeToggle
                            mode={refVideoMode}
                            onChange={setRefVideoMode}
                            uploadLabel="Upload Video"
                          />
                        </div>

                        {refVideoMode === 'url' ? (
                          <input
                            id="video-ref-url"
                            type="text"
                            value={formState.referenceVideoUrl}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                referenceVideoUrl: e.target.value,
                              }))
                            }
                            placeholder="Direct MP4, Google Drive, or Dropbox HTTPS URL"
                            className={monoInputClassName}
                          />
                        ) : (
                          renderDriveUploadBox(
                            'refVideo',
                            refVideoFileRef,
                            'video/*',
                            'Upload Video to Drive',
                            `Saves video to ${driveFolderName}/Videos`,
                            formState.referenceVideoUrl,
                            handleVideoFileSelect
                          )
                        )}

                        <p className="text-[11px] text-zinc-500">
                          Field: referenceVideoUrl
                        </p>
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="video-ref-thumb"
                            className="text-xs font-medium text-zinc-200"
                          >
                            Reference Video Thumbnail (optional)
                          </label>
                          <ModeToggle
                            mode={refThumbMode}
                            onChange={setRefThumbMode}
                          />
                        </div>

                        {refThumbMode === 'url' ? (
                          <input
                            id="video-ref-thumb"
                            type="text"
                            value={currentRefThumbValue}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                referenceVideoThumbnail: e.target.value,
                                referenceThumbnailUrl: e.target.value,
                              }))
                            }
                            placeholder="https://..."
                            className={monoInputClassName}
                          />
                        ) : (
                          renderDriveUploadBox(
                            'refThumb',
                            refThumbFileRef,
                            'image/*',
                            'Upload Image to Drive',
                            `Saves WebP to ${driveFolderName}/Images`,
                            currentRefThumbValue,
                            (e) => handleImageFileSelect(e, 'refThumb')
                          )
                        )}

                        <p className="text-[11px] text-zinc-500">
                          Falls back to the post&apos;s main thumbnail when empty.
                          Field: referenceVideoThumbnail
                        </p>

                        <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#222229] bg-[#09090c]">
                          {currentRefThumbValue ? (
                            <img
                              src={currentRefThumbValue}
                              alt="Reference video thumbnail 16:9 preview"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-zinc-500">
                              <ImageIcon className="h-5 w-5" />
                              <span className="text-xs">16:9 preview</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Prompt & Tool Details */}
                    <div className="space-y-4 border-t border-[#1f1f25] pt-5">
                      <div>
                        <FieldLabel htmlFor="video-prompt" required>
                          Prompt
                        </FieldLabel>
                        <textarea
                          id="video-prompt"
                          rows={5}
                          value={formState.prompt}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              prompt: e.target.value,
                              step1Prompt: e.target.value,
                            }))
                          }
                          placeholder="Write the full video prompt..."
                          className={`${inputClassName} resize-y leading-relaxed`}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <FieldLabel htmlFor="video-tool-name">
                            Tool Name
                          </FieldLabel>
                          <input
                            id="video-tool-name"
                            type="text"
                            value={formState.toolName}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                toolName: e.target.value,
                                step1ToolName: e.target.value,
                              }))
                            }
                            placeholder="Try in ChatGPT"
                            className={inputClassName}
                          />
                        </div>
                        <div>
                          <FieldLabel htmlFor="video-tool-url">
                            Tool Link
                          </FieldLabel>
                          <input
                            id="video-tool-url"
                            type="text"
                            value={formState.toolUrl}
                            onChange={(e) =>
                              setFormState((p) => ({
                                ...p,
                                toolUrl: e.target.value,
                                step1ToolUrl: e.target.value,
                              }))
                            }
                            placeholder="https://chatgpt.com/app"
                            className={monoInputClassName}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-zinc-400">
                          Quick select:
                        </span>
                        {VIDEO_QUICK_TOOLS.map((option) => {
                          const isSelected =
                            formState.toolName.trim().toLowerCase() ===
                            option.label.toLowerCase();
                          return (
                            <button
                              key={option.label}
                              type="button"
                              onClick={() => applyQuickTool(option)}
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                isSelected
                                  ? 'border-[#ff7a18]/70 bg-[#ff7a18]/15 text-[#ffab52]'
                                  : 'border-[#272730] bg-[#16161b] text-zinc-300 hover:border-[#353541] hover:text-white'
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Image Post fields (title optional so legacy image posts remain editable without error; tool link kept non-editable) */}
                    <div>
                      <FieldLabel
                        htmlFor="image-title"
                        hint="optional"
                      >
                        Title
                      </FieldLabel>
                      <input
                        id="image-title"
                        type="text"
                        value={formState.title}
                        onChange={(e) =>
                          setFormState((p) => ({
                            ...p,
                            title: e.target.value,
                          }))
                        }
                        placeholder="e.g. Cyberpunk Neon Portrait"
                        className={inputClassName}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <FieldLabel required>Categories</FieldLabel>
                        <span className="rounded bg-[#1a1a22] px-2 py-0.5 font-mono text-[11px] text-[#ffab52]">
                          {selectedCategoryIds.length} selected
                        </span>
                      </div>
                      {selectableCategories.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#2c2c35] bg-[#0e0e12] px-3 py-2.5 text-xs text-zinc-500">
                          No photo or &ldquo;both&rdquo; categories found. Add one in the Categories tab first.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {selectableCategories.map((cat) => {
                            const selected = selectedCategoryIds.includes(
                              toBaseCategoryId(cat.id)
                            );
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => handleToggleCategory(cat.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-all ${
                                  selected
                                    ? 'orange-gradient border-[#ff9a24] text-white shadow-sm shadow-[#ff4d00]/25'
                                    : 'border-[#272730] bg-[#141418] text-zinc-300 hover:border-[#3c3c49] hover:text-white'
                                }`}
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor: selected
                                      ? '#ffffff'
                                      : cat.colorHex || '#FF7A18',
                                  }}
                                />
                                <span>{cat.name}</span>
                                {selected && <Check className="h-3.5 w-3.5" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <p className="text-[11px] text-zinc-500">
                        Select one or more categories — clicking a selected category deselects it.
                      </p>
                    </div>

                    <div>
                      <FieldLabel htmlFor="image-prompt" required>
                        Image Prompt
                      </FieldLabel>
                      <textarea
                        id="image-prompt"
                        rows={5}
                        value={formState.prompt}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, prompt: e.target.value }))
                        }
                        placeholder="Write the full image generation prompt..."
                        className={`${inputClassName} resize-y leading-relaxed`}
                      />
                    </div>

                    <div className="space-y-2.5">
                      <label
                        htmlFor="image-thumb-url"
                        className="block text-xs font-medium text-zinc-200"
                      >
                        Feed Thumbnail (4:5){' '}
                        <span className="text-red-400">*</span>
                      </label>

                      <div>
                        <ModeToggle mode={thumbMode} onChange={setThumbMode} />
                      </div>

                      {thumbMode === 'url' ? (
                        <input
                          id="image-thumb-url"
                          type="text"
                          value={currentThumbValue}
                          onChange={(e) =>
                            setFormState((p) => ({
                              ...p,
                              thumbUrl: e.target.value,
                              thumbnailUrl: e.target.value,
                              imageUrl: e.target.value,
                            }))
                          }
                          placeholder="https://..."
                          className={monoInputClassName}
                        />
                      ) : (
                        renderDriveUploadBox(
                          'thumb',
                          thumbFileRef,
                          'image/*',
                          'Upload Image to Drive',
                          `Saves WebP to ${driveFolderName}/Images`,
                          currentThumbValue,
                          (e) => handleImageFileSelect(e, 'thumb')
                        )
                      )}

                      <p className="text-[11px] text-zinc-500">
                        Field: thumbUrl
                      </p>

                      {/* 4:5 Preview */}
                      <div className="relative aspect-[4/5] w-44 overflow-hidden rounded-lg border border-[#222229] bg-[#09090c]">
                        {currentThumbValue ? (
                          <img
                            src={currentThumbValue}
                            alt="Feed thumbnail 4:5 preview"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-zinc-500">
                            <ImageIcon className="h-5 w-5" />
                            <span className="text-xs">4:5 preview</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {/* Visibility & Featured Management (Video + Image) */}
                <div className="space-y-4 border-t border-[#1f1f25] pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                      Visibility &amp; Featured
                    </h3>
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="post-sort-order"
                        className="text-[11px] font-medium text-zinc-400"
                      >
                        Sort Order
                      </label>
                      <input
                        id="post-sort-order"
                        type="number"
                        min={0}
                        step={1}
                        value={formState.sortOrder}
                        onChange={(e) => {
                          const parsed = parseInt(e.target.value, 10);
                          setFormState((p) => ({
                            ...p,
                            sortOrder:
                              Number.isFinite(parsed) && parsed >= 0
                                ? parsed
                                : 0,
                          }));
                        }}
                        className="w-20 rounded-lg border border-[#25252b] bg-[#0d0d10] px-2.5 py-1.5 text-center font-mono text-xs tabular-nums text-zinc-100 focus:border-[#ff7a18] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        label: 'Featured',
                        sub: 'Show in Featured',
                        checked: Boolean(formState.isFeatured),
                        onToggle: () =>
                          setFormState((p) => ({
                            ...p,
                            isFeatured: !p.isFeatured,
                          })),
                      },
                      {
                        label: 'Trending',
                        sub: 'Mark as Trending',
                        checked: Boolean(formState.isTrending),
                        onToggle: () =>
                          setFormState((p) => ({
                            ...p,
                            isTrending: !p.isTrending,
                          })),
                      },
                      {
                        label: 'Active',
                        sub: 'Visible in app',
                        checked: Boolean(formState.isActive),
                        onToggle: () =>
                          setFormState((p) => ({
                            ...p,
                            isActive: !p.isActive,
                          })),
                      },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="switch"
                        aria-checked={item.checked}
                        onClick={item.onToggle}
                        className={`flex items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          item.checked
                            ? 'border-[#ff7a18]/50 bg-[#ff7a18]/10'
                            : 'border-[#25252b] bg-[#141418] hover:border-[#34343d]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-100">
                            {item.label}
                          </div>
                          <div className="truncate text-[10px] text-zinc-400">
                            {item.sub}
                          </div>
                        </div>
                        <span
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 ${
                            item.checked ? 'orange-gradient' : 'bg-[#2a2a32]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-150 ${
                              item.checked ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#1f1f25] bg-[#0e0e11] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  disabled={saving}
                  className="rounded-lg border border-[#2a2a32] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1b1b21] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="orange-gradient orange-gradient-hover rounded-lg px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-[#ff4d00]/25 disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : isNewPost
                      ? `Publish ${mediaMode === 'video' ? 'Video' : 'Image'} Post`
                      : `Save ${mediaMode === 'video' ? 'Video' : 'Image'} Post`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'video' ? 'Video' : 'Image'} Post`}
        message={`Are you sure you want to permanently delete "${deleteTarget?.title ?? ''}" from the posts collection?`}
        confirmLabel="Delete Post"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
