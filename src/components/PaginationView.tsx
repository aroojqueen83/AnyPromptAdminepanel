import React, { useEffect, useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';
import type { PaginationSettings } from '../types';
import { FieldLabel, ToggleSwitch, monoInputClassName } from './ui';

export function PaginationView({
  pagination,
  onSave,
  onReload,
}: {
  pagination: PaginationSettings;
  onSave: (next: PaginationSettings) => Promise<void>;
  onReload: () => Promise<void>;
}) {
  const [form, setForm] = useState<PaginationSettings>(pagination);
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    setForm(pagination);
  }, [pagination]);

  const toCount = (val: unknown, fallback: number) => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 1 ? Math.floor(num) : fallback;
  };

  const handleNumber = (
    key:
      | 'videoInitialCount'
      | 'videoLoadMoreCount'
      | 'imageInitialCount'
      | 'imageLoadMoreCount',
    val: string
  ) => {
    const parsed = Math.max(0, Number(val) || 0);
    setForm((prev) => ({ ...prev, [key]: parsed }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...form,
        videoInitialCount: toCount(form.videoInitialCount, 1000),
        videoLoadMoreCount: toCount(form.videoLoadMoreCount, 3),
        imageInitialCount: toCount(form.imageInitialCount, 1000),
        imageLoadMoreCount: toCount(form.imageLoadMoreCount, 4),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReload = async () => {
    setReloading(true);
    try {
      await onReload();
    } finally {
      setReloading(false);
    }
  };

  const videoSummary = form.showVideoLoadMore
    ? `Video Load More is ON — Shows ${form.videoInitialCount} initial video posts, then adds ${form.videoLoadMoreCount} per Load More click.`
    : 'Video Load More is OFF — Load More button is hidden and ALL video posts load automatically.';

  const imageSummary = form.showImageLoadMore
    ? `Image Load More is ON — Shows ${form.imageInitialCount} initial image posts, then adds ${form.imageLoadMoreCount} per Load More click.`
    : 'Image Load More is OFF — Load More button is hidden and ALL image posts load automatically.';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Load More Pagination
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Control Load More button visibility and batch sizes in{' '}
            <span className="font-mono text-xs text-zinc-300">
              settings/pagination
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={handleReload}
          disabled={reloading}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${reloading ? 'animate-spin' : ''}`}
          />
          <span>{reloading ? 'Reloading...' : 'Reload'}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Video / Home Section Card */}
          <section className="space-y-4 rounded-xl border border-[#222229] bg-[#111114] p-6">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Video / Home Section
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                When OFF, the Load More button is hidden and ALL video posts
                load automatically. Saved counts are preserved while disabled.
              </p>
            </div>

            <ToggleSwitch
              checked={form.showVideoLoadMore}
              onChange={(val) =>
                setForm((p) => ({ ...p, showVideoLoadMore: val }))
              }
              label="Show Load More Button (Video / Home Section)"
              description={
                form.showVideoLoadMore
                  ? 'Load More button is visible in Video / Home feed'
                  : 'Button hidden — all video posts load automatically'
              }
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="pg-video-initial">
                  Initial Video Posts Shown
                </FieldLabel>
                <input
                  id="pg-video-initial"
                  type="number"
                  min={1}
                  max={10000}
                  disabled={!form.showVideoLoadMore}
                  value={form.videoInitialCount}
                  onChange={(e) =>
                    handleNumber('videoInitialCount', e.target.value)
                  }
                  className={`${monoInputClassName} tabular-nums disabled:cursor-not-allowed disabled:opacity-50`}
                />
              </div>

              <div>
                <FieldLabel htmlFor="pg-video-more">
                  Video Posts Added Per Load More Click
                </FieldLabel>
                <input
                  id="pg-video-more"
                  type="number"
                  min={1}
                  max={1000}
                  disabled={!form.showVideoLoadMore}
                  value={form.videoLoadMoreCount}
                  onChange={(e) =>
                    handleNumber('videoLoadMoreCount', e.target.value)
                  }
                  className={`${monoInputClassName} tabular-nums disabled:cursor-not-allowed disabled:opacity-50`}
                />
              </div>
            </div>
          </section>

          {/* Image Section Card */}
          <section className="space-y-4 rounded-xl border border-[#222229] bg-[#111114] p-6">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Image Section
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                When OFF, the Load More button is hidden and ALL image posts
                load automatically. Saved counts are preserved while disabled.
              </p>
            </div>

            <ToggleSwitch
              checked={form.showImageLoadMore}
              onChange={(val) =>
                setForm((p) => ({ ...p, showImageLoadMore: val }))
              }
              label="Show Load More Button (Image Section)"
              description={
                form.showImageLoadMore
                  ? 'Load More button is visible in Image feed'
                  : 'Button hidden — all image posts load automatically'
              }
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="pg-image-initial">
                  Initial Image Posts Shown
                </FieldLabel>
                <input
                  id="pg-image-initial"
                  type="number"
                  min={1}
                  max={10000}
                  disabled={!form.showImageLoadMore}
                  value={form.imageInitialCount}
                  onChange={(e) =>
                    handleNumber('imageInitialCount', e.target.value)
                  }
                  className={`${monoInputClassName} tabular-nums disabled:cursor-not-allowed disabled:opacity-50`}
                />
              </div>

              <div>
                <FieldLabel htmlFor="pg-image-more">
                  Image Posts Added Per Load More Click
                </FieldLabel>
                <input
                  id="pg-image-more"
                  type="number"
                  min={1}
                  max={1000}
                  disabled={!form.showImageLoadMore}
                  value={form.imageLoadMoreCount}
                  onChange={(e) =>
                    handleNumber('imageLoadMoreCount', e.target.value)
                  }
                  className={`${monoInputClassName} tabular-nums disabled:cursor-not-allowed disabled:opacity-50`}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Live Preview Summary */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Live Preview Summary
          </h2>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex items-start gap-2.5 rounded-lg border border-[#202028] bg-[#141418] px-3.5 py-2.5 text-zinc-200">
              <span
                className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                  form.showVideoLoadMore ? 'bg-[#ff9a24]' : 'bg-zinc-500'
                }`}
              />
              <span>{videoSummary}</span>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-[#202028] bg-[#141418] px-3.5 py-2.5 text-zinc-200">
              <span
                className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                  form.showImageLoadMore ? 'bg-[#ff9a24]' : 'bg-zinc-500'
                }`}
              />
              <span>{imageSummary}</span>
            </div>
          </div>
        </section>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleReload}
            disabled={reloading || saving}
            className="inline-flex items-center gap-2 rounded-lg border border-[#2c2c35] bg-[#141418] px-4 py-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${reloading ? 'animate-spin' : ''}`}
            />
            <span>Reload</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Pagination'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
