import {
  ArrowRight,
  Plus,
  Send,
  Database,
  Megaphone,
  Settings,
  ListOrdered,
  Building2,
  Film,
} from 'lucide-react';
import type {
  AdsSettings,
  AppSettings,
  AppUpdateSettings,
  CategoryItem,
  ConnectionMode,
  NavSection,
  NotificationItem,
  PaginationSettings,
  PostItem,
  StudioInfoSettings,
} from '../types';
import { MediaThumb } from './MediaThumb';
import { formatShortDate } from './ui';

export function DashboardView({
  posts,
  categories,
  notifications,
  ads,
  pagination,
  appSettings,
  updateSettings,
  studio,
  mode,
  projectId,
  onNavigate,
  onAddPost,
}: {
  posts: PostItem[];
  categories: CategoryItem[];
  notifications: NotificationItem[];
  ads: AdsSettings;
  pagination: PaginationSettings;
  appSettings: AppSettings;
  updateSettings: AppUpdateSettings;
  studio: StudioInfoSettings;
  mode: ConnectionMode;
  projectId: string;
  onNavigate: (section: NavSection) => void;
  onAddPost: (type: 'video' | 'image') => void;
}) {
  const videoPosts = posts.filter((p) => p.type === 'video');
  const imagePosts = posts.filter(
    (p) => p.type === 'image' || p.type === 'photo'
  );
  const activeCategories = categories.filter((c) => c.isActive).length;
  const totalViews = posts.reduce((sum, p) => sum + Number(p.views || 0), 0);
  const totalLikes = posts.reduce((sum, p) => sum + Number(p.likes || 0), 0);
  const recentPosts = [...posts].slice(0, 5);
  const recentNotifications = notifications.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Overview of content, monetization, and app config for{' '}
            {appSettings.appName || 'AnyPrompt'}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAddPost('image')}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-[#1e1e26] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5 text-[#ff9a24]" />
            <span>New Image Post</span>
          </button>
          <button
            type="button"
            onClick={() => onAddPost('video')}
            className="orange-gradient orange-gradient-hover inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 transition-all"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Video Post</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('video-posts')}
          className="rounded-xl border border-[#222229] bg-[#111114] p-5 text-left transition-colors hover:border-[#34343e]"
        >
          <div className="text-xs font-medium text-zinc-400">Video Posts</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">
            {videoPosts.length}
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            <span className="tabular-nums">
              {videoPosts.filter((p) => p.isActive).length}
            </span>{' '}
            active ·{' '}
            <span className="tabular-nums">
              {videoPosts.filter((p) => p.workflowType === '2-step').length}
            </span>{' '}
            2-step
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('image-posts')}
          className="rounded-xl border border-[#222229] bg-[#111114] p-5 text-left transition-colors hover:border-[#34343e]"
        >
          <div className="text-xs font-medium text-zinc-400">Image Posts</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">
            {imagePosts.length}
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            <span className="tabular-nums">
              {imagePosts.filter((p) => p.isActive).length}
            </span>{' '}
            active ·{' '}
            <span className="tabular-nums">
              {imagePosts.filter((p) => p.isFeatured).length}
            </span>{' '}
            featured
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('categories')}
          className="rounded-xl border border-[#222229] bg-[#111114] p-5 text-left transition-colors hover:border-[#34343e]"
        >
          <div className="text-xs font-medium text-zinc-400">Categories</div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">
            {categories.length}
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            <span className="tabular-nums">{activeCategories}</span> active in
            feed
          </div>
        </button>

        <div className="rounded-xl border border-[#222229] bg-[#111114] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Total Engagement
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">
            {totalViews.toLocaleString()}
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            views ·{' '}
            <span className="tabular-nums">{totalLikes.toLocaleString()}</span>{' '}
            likes
          </div>
        </div>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recent posts table */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-[#1f1f25] px-5 py-4">
            <h2 className="text-sm font-semibold text-white">Recent Posts</h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('video-posts')}
                className="text-xs font-medium text-[#ff9a24] hover:text-[#ffb14d]"
              >
                Videos
              </button>
              <span className="text-zinc-700">/</span>
              <button
                type="button"
                onClick={() => onNavigate('image-posts')}
                className="text-xs font-medium text-[#ff9a24] hover:text-[#ffb14d]"
              >
                Images
              </button>
            </div>
          </div>
          {recentPosts.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-zinc-500">
              No posts yet. Create your first prompt post to populate the feed.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1c1c22] text-xs font-medium text-zinc-500">
                    <th className="px-5 py-3">Post</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Tool</th>
                    <th className="px-3 py-3">State</th>
                    <th className="px-5 py-3 text-right">Views</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a1a20]">
                  {recentPosts.map((post) => (
                    <tr
                      key={post.id}
                      onClick={() =>
                        onNavigate(
                          post.type === 'video' ? 'video-posts' : 'image-posts'
                        )
                      }
                      className="cursor-pointer transition-colors hover:bg-[#16161b]"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <MediaThumb
                            src={post.thumbnailUrl || post.imageUrl}
                            alt={post.title || post.categoryName || 'Image Post'}
                            type={post.type}
                            className="h-10 w-14"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="max-w-[200px] truncate text-[13px] font-medium text-zinc-100">
                                {post.title || post.prompt || post.categoryName || 'Image Post'}
                              </span>
                              {Boolean(post.referenceVideoUrl?.trim()) && (
                                <span
                                  title="Has Reference Video"
                                  className="orange-gradient inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none tracking-wide text-white shadow-sm shadow-[#ff4d00]/25"
                                >
                                  <Film className="h-2.5 w-2.5" />
                                  REF
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs capitalize text-zinc-500">
                              {post.type === 'photo' ? 'image' : post.type} ·{' '}
                              {post.workflowType}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-300">
                        {(post.categoryNames && post.categoryNames.length > 0
                          ? post.categoryNames.join(' · ')
                          : post.categoryName) || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs text-zinc-300">
                        {post.tool}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <span
                          className={
                            post.isActive ? 'text-emerald-400' : 'text-zinc-500'
                          }
                        >
                          {post.isActive ? 'Active' : 'Draft'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-zinc-400">
                        {post.views.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right column: App status & quick actions */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[#222229] bg-[#111114] p-5">
            <h2 className="text-sm font-semibold text-white">App Snapshot</h2>
            <dl className="mt-4 divide-y divide-[#1c1c22] text-[13px]">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Data Backend</dt>
                <dd
                  className={
                    mode === 'connected'
                      ? 'font-mono text-xs font-medium text-emerald-400'
                      : 'font-medium text-red-400'
                  }
                >
                  {mode === 'connected'
                    ? `Live (${projectId})`
                    : 'Offline Fallback'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Ads Mode</dt>
                <dd
                  className={
                    !ads.adsEnabled
                      ? 'text-zinc-500'
                      : ads.admobAppId.startsWith('ca-app-pub-3940256099942544')
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }
                >
                  {!ads.adsEnabled
                    ? 'Disabled'
                    : ads.admobAppId.startsWith('ca-app-pub-3940256099942544')
                      ? 'Test IDs'
                      : 'Production'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Pagination</dt>
                <dd className="font-mono text-xs tabular-nums text-zinc-200">
                  {pagination.showVideoLoadMore || pagination.showImageLoadMore
                    ? `V:${pagination.showVideoLoadMore ? `${pagination.videoInitialCount}+${pagination.videoLoadMoreCount}` : 'All'} · I:${pagination.showImageLoadMore ? `${pagination.imageInitialCount}+${pagination.imageLoadMoreCount}` : 'All'}`
                    : 'Load All'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">Studio</dt>
                <dd className="max-w-[140px] truncate text-zinc-200">
                  {studio.studioName}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-zinc-400">App Update</dt>
                <dd className="font-mono text-xs tabular-nums text-zinc-200">
                  v{updateSettings.latestVersion} (code{' '}
                  {updateSettings.latestVersionCode})
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-[#222229] bg-[#111114] p-5">
            <h2 className="text-sm font-semibold text-white">Quick Actions</h2>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => onNavigate('ads')}
                className="flex w-full items-center justify-between rounded-lg border border-[#23232a] bg-[#15151a] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#34343f] hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Megaphone className="h-3.5 w-3.5 text-[#ff9a24]" />
                  Manage AdMob Units
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pagination')}
                className="flex w-full items-center justify-between rounded-lg border border-[#23232a] bg-[#15151a] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#34343f] hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <ListOrdered className="h-3.5 w-3.5 text-[#ff9a24]" />
                  Load More Pagination
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="flex w-full items-center justify-between rounded-lg border border-[#23232a] bg-[#15151a] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#34343f] hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Send className="h-3.5 w-3.5 text-[#ff9a24]" />
                  Send Push Notification
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="flex w-full items-center justify-between rounded-lg border border-[#23232a] bg-[#15151a] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#34343f] hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="h-3.5 w-3.5 text-[#ff9a24]" />
                  App Links & Policies
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="flex w-full items-center justify-between rounded-lg border border-[#23232a] bg-[#15151a] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#34343f] hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Building2 className="h-3.5 w-3.5 text-[#ff9a24]" />
                  Studio Info
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('firebase')}
                className="flex w-full items-center justify-between rounded-lg border border-[#23232a] bg-[#15151a] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-[#34343f] hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <Database className="h-3.5 w-3.5 text-[#ff9a24]" />
                  Firebase Connection
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
              </button>
            </div>
          </section>

          {recentNotifications.length > 0 && (
            <section className="rounded-xl border border-[#222229] bg-[#111114] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  Latest Notifications
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('notifications')}
                  className="text-xs font-medium text-[#ff9a24] hover:text-[#ffb14d]"
                >
                  View all
                </button>
              </div>
              <div className="mt-3 divide-y divide-[#1c1c22]">
                {recentNotifications.map((item) => (
                  <div key={item.id} className="py-2.5">
                    <div className="truncate text-[13px] font-medium text-zinc-200">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {item.notificationType} · {item.targetScreen} ·{' '}
                      {formatShortDate(item.sentAt)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
