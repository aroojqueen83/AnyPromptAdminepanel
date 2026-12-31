import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronsUp,
  Film,
  GripVertical,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type { PostItem } from '../types';
import type { FeaturedPostUpdate } from '../services/dataService';
import { MediaThumb } from './MediaThumb';
import { inputClassName } from './ui';

type TypeFilter = 'all' | 'video' | 'image';

function isVideoPost(post: PostItem): boolean {
  return post.type === 'video';
}

function getPostDisplayTitle(post: PostItem): string {
  const title = post.title?.trim();
  if (title) return title;
  const prompt = post.prompt?.trim();
  if (prompt) return prompt.length > 58 ? `${prompt.slice(0, 58)}…` : prompt;
  const cat = post.categoryName?.trim();
  if (cat) return `${cat} (${isVideoPost(post) ? 'Video' : 'Image'})`;
  return post.id;
}

function getPostThumb(post: PostItem): string {
  return (
    post.thumbnailUrl ||
    post.thumbUrl ||
    post.imageUrl ||
    post.referenceThumbnailUrl ||
    post.referenceVideoThumbnail ||
    post.referenceImageUrl ||
    ''
  );
}

function getPostCategoryLabels(post: PostItem): string[] {
  const fromArray = Array.isArray(post.categoryNames)
    ? post.categoryNames.map((n) => String(n ?? '').trim()).filter(Boolean)
    : [];
  if (fromArray.length > 0) {
    return Array.from(new Set(fromArray));
  }
  const single = post.categoryName?.trim();
  return single ? [single] : [];
}

function sortFeaturedPosts(posts: PostItem[]): PostItem[] {
  return [...posts]
    .filter((p) => p.isFeatured)
    .sort((a, b) => {
      const aOrder =
        a.featuredOrder !== undefined && Number.isFinite(a.featuredOrder)
          ? a.featuredOrder
          : Number.MAX_SAFE_INTEGER;
      const bOrder =
        b.featuredOrder !== undefined && Number.isFinite(b.featuredOrder)
          ? b.featuredOrder
          : Number.MAX_SAFE_INTEGER;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const sortDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      if (sortDiff !== 0) return sortDiff;
      return a.id.localeCompare(b.id);
    });
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function FeaturedPostsView({
  posts,
  onSaveFeaturedChanges,
}: {
  posts: PostItem[];
  onSaveFeaturedChanges: (
    updates: FeaturedPostUpdate[],
    successMessage: string
  ) => Promise<void>;
}) {
  const postMap = useMemo(() => {
    const map = new Map<string, PostItem>();
    posts.forEach((p) => map.set(p.id, p));
    return map;
  }, [posts]);

  const savedFeaturedIds = useMemo(
    () => sortFeaturedPosts(posts).map((p) => p.id),
    [posts]
  );

  const [orderedIds, setOrderedIds] = useState<string[]>(savedFeaturedIds);
  const [saving, setSaving] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);

  useEffect(() => {
    setOrderedIds(savedFeaturedIds);
  }, [savedFeaturedIds]);

  const isDirty = useMemo(
    () => !arraysEqual(orderedIds, savedFeaturedIds),
    [orderedIds, savedFeaturedIds]
  );

  const featuredPosts = useMemo(
    () =>
      orderedIds
        .map((id) => postMap.get(id))
        .filter((p): p is PostItem => Boolean(p)),
    [orderedIds, postMap]
  );

  const featuredIdSet = useMemo(() => new Set(orderedIds), [orderedIds]);

  const candidatePosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts
      .filter((p) => !featuredIdSet.has(p.id))
      .filter((p) => {
        if (typeFilter === 'video') return isVideoPost(p);
        if (typeFilter === 'image') return !isVideoPost(p);
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const cats = getPostCategoryLabels(p).join(' ').toLowerCase();
        return (
          (p.title || '').toLowerCase().includes(q) ||
          (p.prompt || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          cats.includes(q) ||
          p.id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.sortOrder ?? 0) - (a.sortOrder ?? 0));
  }, [posts, featuredIdSet, typeFilter, search]);

  useEffect(() => {
    setSelectedToAdd((prev) => prev.filter((id) => !featuredIdSet.has(id) && postMap.has(id)));
  }, [featuredIdSet, postMap]);

  const featuredVideoCount = featuredPosts.filter((p) => isVideoPost(p)).length;
  const featuredImageCount = featuredPosts.length - featuredVideoCount;

  const moveItem = (index: number, nextIndex: number) => {
    if (
      nextIndex < 0 ||
      nextIndex >= orderedIds.length ||
      nextIndex === index
    ) {
      return;
    }
    setOrderedIds((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(nextIndex, 0, moved);
      return next;
    });
  };

  const handleDropOn = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIndex = orderedIds.indexOf(draggedId);
    const toIndex = orderedIds.indexOf(targetId);
    if (fromIndex !== -1 && toIndex !== -1) {
      moveItem(fromIndex, toIndex);
    }
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleSaveOrder = async () => {
    if (saving || featuredPosts.length === 0) return;
    setSaving(true);
    try {
      const updates: FeaturedPostUpdate[] = orderedIds.map((id, idx) => ({
        id,
        isFeatured: true,
        featuredOrder: idx + 1,
      }));
      await onSaveFeaturedChanges(updates, 'Featured posts order saved');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveFeatured = async (id: string) => {
    if (saving) return;
    const remainingIds = orderedIds.filter((itemId) => itemId !== id);
    const updates: FeaturedPostUpdate[] = [
      { id, isFeatured: false },
      ...remainingIds.map((itemId, idx) => ({
        id: itemId,
        isFeatured: true,
        featuredOrder: idx + 1,
      })),
    ];
    setSaving(true);
    try {
      await onSaveFeaturedChanges(updates, 'Post removed from Featured');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFeatured = async (idsToAdd: string[]) => {
    if (saving || idsToAdd.length === 0) return;
    const uniqueNew = idsToAdd.filter(
      (id) => !featuredIdSet.has(id) && postMap.has(id)
    );
    if (uniqueNew.length === 0) return;

    const combinedIds = [...orderedIds, ...uniqueNew];
    const updates: FeaturedPostUpdate[] = combinedIds.map((id, idx) => ({
      id,
      isFeatured: true,
      featuredOrder: idx + 1,
    }));

    setSaving(true);
    try {
      await onSaveFeaturedChanges(
        updates,
        uniqueNew.length === 1
          ? 'Added 1 post to Featured'
          : `Added ${uniqueNew.length} posts to Featured`
      );
      setSelectedToAdd([]);
    } finally {
      setSaving(false);
    }
  };

  const toggleSelectCandidate = (id: string) => {
    setSelectedToAdd((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Featured Posts
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Select which video or image posts appear in Featured and set their
            exact display order. Saved directly to{' '}
            <span className="font-mono text-zinc-300">isFeatured</span> and{' '}
            <span className="font-mono text-zinc-300">featuredOrder</span>.
          </p>
        </div>

        {isDirty && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setOrderedIds(savedFeaturedIds)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveOrder}
              className="orange-gradient orange-gradient-hover inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-[#ff4d00]/25 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Order'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#222229] bg-[#111114] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Total Featured</span>
            <Star className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {featuredPosts.length}
          </div>
        </div>
        <div className="rounded-xl border border-[#222229] bg-[#111114] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Video Featured</span>
            <Film className="h-4 w-4 text-[#ff7a18]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {featuredVideoCount}
          </div>
        </div>
        <div className="rounded-xl border border-[#222229] bg-[#111114] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Image Featured</span>
            <ImageIcon className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {featuredImageCount}
          </div>
        </div>
      </div>

      {/* Unsaved reorder banner */}
      {isDirty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>
            Order has changed. Click <strong>Save Order</strong> so the app shows
            these posts in the new sequence.
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveOrder}
            className="orange-gradient orange-gradient-hover rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Order Now'}
          </button>
        </div>
      )}

      {/* Featured list */}
      <section className="rounded-xl border border-[#222229] bg-[#111114]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f1f26] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Featured Order ({featuredPosts.length})
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Drag rows or use arrow buttons to decide which post appears first
              (#1), second (#2), and so on.
            </p>
          </div>
        </div>

        {featuredPosts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#26262e] bg-[#16161b] text-amber-400">
              <Star className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-white">
              No featured posts selected yet
            </h3>
            <p className="mt-1 max-w-sm text-xs text-zinc-400">
              Choose any Video or Image posts from the list below to add them to
              Featured and arrange their display order.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#1c1c22]">
            {featuredPosts.map((post, index) => {
              const video = isVideoPost(post);
              const cats = getPostCategoryLabels(post);
              const isDragged = draggedId === post.id;
              const isDragOver = dragOverId === post.id && draggedId !== post.id;

              return (
                <li
                  key={post.id}
                  draggable={!saving}
                  onDragStart={(e) => {
                    setDraggedId(post.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', post.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverId !== post.id) {
                      setDragOverId(post.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverId === post.id) {
                      setDragOverId(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOn(post.id);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`flex flex-wrap items-center gap-3 px-4 py-3 transition-colors sm:flex-nowrap sm:px-5 ${
                    isDragged
                      ? 'bg-[#1a1a22] opacity-60'
                      : isDragOver
                        ? 'bg-[#ff7a18]/10 ring-1 ring-inset ring-[#ff7a18]/50'
                        : 'hover:bg-[#15151a]'
                  }`}
                >
                  {/* Drag handle & Position */}
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className="hidden cursor-grab text-zinc-500 hover:text-zinc-300 active:cursor-grabbing sm:inline-flex"
                      title="Drag to reorder"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <span className="inline-flex h-7 w-9 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                      #{index + 1}
                    </span>
                  </div>

                  {/* Thumbnail */}
                  <MediaThumb
                    src={getPostThumb(post)}
                    alt={getPostDisplayTitle(post)}
                    type={video ? 'video' : 'image'}
                    className="h-12 w-16"
                  />

                  {/* Post Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {getPostDisplayTitle(post)}
                      </span>
                      {!post.isActive && (
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                          Inactive
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${
                          video
                            ? 'bg-[#ff7a18]/15 text-[#ff9a4d]'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {video ? (
                          <Film className="h-3 w-3" />
                        ) : (
                          <ImageIcon className="h-3 w-3" />
                        )}
                        {video ? 'Video' : 'Image'}
                      </span>
                      {cats.length > 0 ? (
                        cats.map((cat) => (
                          <span
                            key={cat}
                            className="rounded border border-[#282832] bg-[#17171d] px-1.5 py-0.5 text-zinc-300"
                          >
                            {cat}
                          </span>
                        ))
                      ) : (
                        <span className="text-zinc-500">Uncategorized</span>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="ml-auto flex shrink-0 items-center gap-1.5">
                    {index > 1 && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => moveItem(index, 0)}
                        title="Move to #1"
                        aria-label={`Move ${getPostDisplayTitle(post)} to first position`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#272730] bg-[#141418] text-zinc-300 transition-colors hover:border-[#ff7a18]/50 hover:text-white disabled:opacity-35"
                      >
                        <ChevronsUp className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving || index === 0}
                      onClick={() => moveItem(index, index - 1)}
                      title="Move up"
                      aria-label={`Move ${getPostDisplayTitle(post)} up`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#272730] bg-[#141418] text-zinc-300 transition-colors hover:border-[#3b3b48] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={saving || index === featuredPosts.length - 1}
                      onClick={() => moveItem(index, index + 1)}
                      title="Move down"
                      aria-label={`Move ${getPostDisplayTitle(post)} down`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#272730] bg-[#141418] text-zinc-300 transition-colors hover:border-[#3b3b48] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleRemoveFeatured(post.id)}
                      title="Remove from Featured"
                      aria-label={`Remove ${getPostDisplayTitle(post)} from featured`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 text-xs font-medium text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">Remove</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Add Posts Picker */}
      <section className="rounded-xl border border-[#222229] bg-[#111114]">
        <div className="flex flex-col gap-3 border-b border-[#1f1f26] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">
              Add Posts to Featured
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Select posts below to add them at the end of your Featured list.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedToAdd.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleAddFeatured(selectedToAdd)}
                className="orange-gradient orange-gradient-hover inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Selected ({selectedToAdd.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Type filter */}
        <div className="flex flex-col gap-3 border-b border-[#1c1c22] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posts by title, prompt, or category..."
              className={`${inputClassName} pl-9`}
            />
          </div>

          <div className="inline-flex shrink-0 items-center rounded-lg border border-[#25252b] bg-[#0c0c0f] p-0.5">
            {(['all', 'video', 'image'] as TypeFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  typeFilter === tab
                    ? 'orange-gradient text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {tab === 'all' ? 'All' : tab === 'video' ? 'Video' : 'Image'}
              </button>
            ))}
          </div>
        </div>

        {candidatePosts.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-zinc-400">
            {posts.length === 0
              ? 'No posts exist yet. Create Video or Image posts first.'
              : search.trim() || typeFilter !== 'all'
                ? 'No matching non-featured posts found.'
                : 'All posts are already featured.'}
          </div>
        ) : (
          <ul className="max-h-[460px] divide-y divide-[#1c1c22] overflow-y-auto">
            {candidatePosts.map((post) => {
              const video = isVideoPost(post);
              const cats = getPostCategoryLabels(post);
              const isSelected = selectedToAdd.includes(post.id);

              return (
                <li
                  key={post.id}
                  className={`flex items-center gap-3 px-4 py-3 transition-colors sm:px-5 ${
                    isSelected ? 'bg-[#ff7a18]/8' : 'hover:bg-[#15151a]'
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    aria-label={`Select ${getPostDisplayTitle(post)}`}
                    onClick={() => toggleSelectCandidate(post.id)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      isSelected
                        ? 'border-[#ff7a18] bg-[#ff7a18] text-white'
                        : 'border-[#33333d] bg-[#0d0d10] hover:border-zinc-500'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <MediaThumb
                    src={getPostThumb(post)}
                    alt={getPostDisplayTitle(post)}
                    type={video ? 'video' : 'image'}
                    className="h-11 w-14"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {getPostDisplayTitle(post)}
                      </span>
                      {!post.isActive && (
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                          Inactive
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${
                          video
                            ? 'bg-[#ff7a18]/15 text-[#ff9a4d]'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {video ? (
                          <Film className="h-3 w-3" />
                        ) : (
                          <ImageIcon className="h-3 w-3" />
                        )}
                        {video ? 'Video' : 'Image'}
                      </span>
                      {cats.length > 0 ? (
                        cats.map((cat) => (
                          <span
                            key={cat}
                            className="rounded border border-[#282832] bg-[#17171d] px-1.5 py-0.5 text-zinc-300"
                          >
                            {cat}
                          </span>
                        ))
                      ) : (
                        <span className="text-zinc-500">Uncategorized</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleAddFeatured([post.id])}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#2c2c36] bg-[#16161c] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#ff7a18]/60 hover:bg-[#ff7a18]/15 hover:text-white disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
