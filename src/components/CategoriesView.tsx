import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X, Search } from 'lucide-react';
import type { CategoryItem, CategoryMediaType, PostItem } from '../types';
import { MediaThumb } from './MediaThumb';
import {
  ColorPickerField,
  ConfirmDialog,
  FieldLabel,
  ToggleSwitch,
  formatShortDate,
  fromDatetimeLocalValue,
  inputClassName,
  monoInputClassName,
  toDatetimeLocalValue,
} from './ui';

function createEmptyCategory(
  defaultType: CategoryMediaType,
  nextOrder: number
): CategoryItem {
  const now = new Date().toISOString();
  return {
    id: `cat-${Date.now()}`,
    name: '',
    type: defaultType,
    iconUrl: '',
    colorHex: '#FF7A18',
    isActive: true,
    sortOrder: nextOrder,
    createdAt: now,
    updatedAt: now,
  };
}

export function CategoriesView({
  categories,
  posts,
  onSaveCategory,
  onDeleteCategory,
}: {
  categories: CategoryItem[];
  posts: PostItem[];
  onSaveCategory: (category: CategoryItem, isNew: boolean) => Promise<void>;
  onDeleteCategory: (category: CategoryItem) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [formState, setFormState] = useState<CategoryItem>(() =>
    createEmptyCategory('both', categories.length + 1)
  );
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = (defaultType: CategoryMediaType = 'both') => {
    const maxOrder = categories.reduce((m, c) => Math.max(m, c.sortOrder ?? 0), 0);
    setFormState(createEmptyCategory(defaultType, maxOrder + 1));
    setIsNew(true);
    setFormError('');
    setEditorOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setFormState({ ...cat });
    setIsNew(false);
    setFormError('');
    setEditorOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q)
    );
  }, [categories, search]);

  const videoCategories = useMemo(
    () => filtered.filter((c) => c.type === 'video' || c.type === 'both'),
    [filtered]
  );

  const imageCategories = useMemo(
    () => filtered.filter((c) => c.type === 'image' || c.type === 'both'),
    [filtered]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      setFormError('Category name is required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const now = new Date().toISOString();
      await onSaveCategory(
        {
          ...formState,
          name: formState.name.trim(),
          colorHex: formState.colorHex.trim() || '#FF7A18',
          sortOrder: Number.isFinite(Number(formState.sortOrder))
            ? Number(formState.sortOrder)
            : 0,
          createdAt: formState.createdAt || now,
          updatedAt: formState.updatedAt || now,
        },
        isNew
      );
      setEditorOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save category.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteCategory(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const countPostsForCategory = (catId: string) => {
    const baseId = catId.trim().replace(/_(video|photo)$/i, '');
    return posts.filter((p) => {
      const ids =
        Array.isArray(p.categoryIds) && p.categoryIds.length > 0
          ? p.categoryIds
          : p.categoryId
            ? [p.categoryId]
            : [];
      return ids.some(
        (id) => String(id).trim().replace(/_(video|photo)$/i, '') === baseId
      );
    }).length;
  };

  const renderCategorySection = (
    title: string,
    subtitle: string,
    list: CategoryItem[],
    defaultType: CategoryMediaType
  ) => (
    <section className="overflow-hidden rounded-xl border border-[#222229] bg-[#111114]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f1f25] px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-white">
            {title}{' '}
            <span className="ml-1 font-mono text-xs tabular-nums text-zinc-500">
              ({list.length})
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => openCreate(defaultType)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#ff7a18]/50 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5 text-[#ff9a24]" />
          <span>Add {defaultType === 'video' ? 'Video' : 'Image'} Category</span>
        </button>
      </div>

      {list.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-zinc-500">
          No categories in this section.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#1c1c22] text-xs font-medium text-zinc-500">
                <th className="px-5 py-3">Category</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Color</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Posts</th>
                <th className="px-3 py-3 text-right">Order</th>
                <th className="px-3 py-3">Updated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1a20]">
              {list.map((cat) => {
                const postCount = countPostsForCategory(cat.id);
                return (
                  <tr
                    key={cat.id}
                    className="transition-colors hover:bg-[#16161b]"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <MediaThumb
                          src={cat.iconUrl}
                          alt={cat.name}
                          type={cat.type}
                          className="h-9 w-9"
                        />
                        <div>
                          <div className="text-[13px] font-medium text-zinc-100">
                            {cat.name}
                          </div>
                          <div className="font-mono text-[11px] text-zinc-500">
                            {cat.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs capitalize text-zinc-300">
                      {cat.type}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2 font-mono text-xs text-zinc-300">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded border border-white/15"
                          style={{ backgroundColor: cat.colorHex || '#FF7A18' }}
                        />
                        <span>{cat.colorHex || '#FF7A18'}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          cat.isActive
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-zinc-300">
                      {postCount}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-zinc-400">
                      {cat.sortOrder}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs tabular-nums text-zinc-500">
                      {formatShortDate(cat.updatedAt)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          aria-label={`Edit ${cat.name}`}
                          className="rounded-md p-2 text-zinc-400 transition-colors hover:bg-[#23232b] hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          aria-label={`Delete ${cat.name}`}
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
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Categories
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage video and image categories in the{' '}
            <span className="font-mono text-xs text-zinc-300">categories</span>{' '}
            collection.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreate('both')}
          className="orange-gradient orange-gradient-hover inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#ff4d00]/20 transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Search bar */}
      <div className="flex items-center justify-between gap-4 rounded-xl border border-[#222229] bg-[#111114] p-3.5">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories by name, ID, or type..."
            className="w-full rounded-lg border border-[#25252b] bg-[#0b0b0e] py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#ff7a18] focus:outline-none"
          />
        </div>
        <span className="shrink-0 font-mono text-xs tabular-nums text-zinc-500">
          {filtered.length} total
        </span>
      </div>

      {/* Separate Video & Image Category Lists */}
      <div className="space-y-6">
        {renderCategorySection(
          'Video Categories',
          'Categories with type = video or both',
          videoCategories,
          'video'
        )}
        {renderCategorySection(
          'Image Categories',
          'Categories with type = image or both',
          imageCategories,
          'image'
        )}
      </div>

      {/* Add / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#27272e] bg-[#111114] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#1f1f25] px-6 py-4">
              <h2
                id="category-modal-title"
                className="text-base font-semibold text-white"
              >
                {isNew ? 'Add Category' : 'Edit Category'}
              </h2>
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
              className="flex-1 space-y-4 overflow-y-auto p-6"
            >
              {formError && (
                <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                  {formError}
                </div>
              )}

              <div>
                <FieldLabel htmlFor="cat-name" required>
                  name
                </FieldLabel>
                <input
                  id="cat-name"
                  type="text"
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g. Cinematic"
                  className={inputClassName}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="cat-type" required>
                    type
                  </FieldLabel>
                  <select
                    id="cat-type"
                    value={formState.type}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        type: e.target.value as CategoryMediaType,
                      }))
                    }
                    className={inputClassName}
                  >
                    <option value="both">both (video & image)</option>
                    <option value="video">video</option>
                    <option value="image">image</option>
                  </select>
                </div>

                <div>
                  <FieldLabel htmlFor="cat-order">sortOrder</FieldLabel>
                  <input
                    id="cat-order"
                    type="number"
                    value={formState.sortOrder}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        sortOrder: Number(e.target.value),
                      }))
                    }
                    className={`${monoInputClassName} tabular-nums`}
                  />
                </div>
              </div>

              <ColorPickerField
                id="cat-color"
                label="colorHex"
                value={formState.colorHex}
                onChange={(hex) =>
                  setFormState((p) => ({ ...p, colorHex: hex }))
                }
              />

              <div>
                <FieldLabel htmlFor="cat-icon">iconUrl (Optional)</FieldLabel>
                <div className="flex items-center gap-3">
                  <input
                    id="cat-icon"
                    type="text"
                    value={formState.iconUrl}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, iconUrl: e.target.value }))
                    }
                    placeholder="https://.../icon.png"
                    className={monoInputClassName}
                  />
                  <MediaThumb
                    src={formState.iconUrl}
                    alt="Category icon preview"
                    type={formState.type}
                    className="h-10 w-10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ToggleSwitch
                  checked={formState.isActive}
                  onChange={(val) =>
                    setFormState((p) => ({ ...p, isActive: val }))
                  }
                  label="isActive"
                  description="Show in Android app"
                />
                <div className="space-y-3">
                  <div>
                    <FieldLabel htmlFor="cat-created">createdAt</FieldLabel>
                    <input
                      id="cat-created"
                      type="datetime-local"
                      value={toDatetimeLocalValue(formState.createdAt)}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          createdAt: fromDatetimeLocalValue(e.target.value),
                        }))
                      }
                      className={monoInputClassName}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="cat-updated">updatedAt</FieldLabel>
                    <input
                      id="cat-updated"
                      type="datetime-local"
                      value={toDatetimeLocalValue(formState.updatedAt)}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          updatedAt: fromDatetimeLocalValue(e.target.value),
                        }))
                      }
                      className={monoInputClassName}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  disabled={saving}
                  className="rounded-lg border border-[#2c2c35] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1c1c23] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="orange-gradient orange-gradient-hover rounded-lg px-5 py-2 text-xs font-medium text-white"
                >
                  {saving ? 'Saving...' : isNew ? 'Add Category' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category"
        message={
          deleteTarget
            ? (() => {
                const count = countPostsForCategory(deleteTarget.id);
                return count > 0
                  ? `"${deleteTarget.name}" is currently assigned to ${count} post${count === 1 ? '' : 's'}. Deleting it will remove the category from the list. Continue?`
                  : `Are you sure you want to delete "${deleteTarget.name}"?`;
              })()
            : ''
        }
        confirmLabel="Delete Category"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
