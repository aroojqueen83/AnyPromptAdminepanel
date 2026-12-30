import React, { useEffect, useState } from 'react';
import {
  Send,
  Trash2,
  Sparkles,
  Save,
  RotateCcw,
  Zap,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  BellRing,
  LogOut,
} from 'lucide-react';
import type {
  AutoNotifySettings,
  NotificationItem,
  PostItem,
} from '../types';
import type { NotificationDeliveryReport } from '../App';
import {
  FCM_ANDROID_CHANNEL_ID,
  FCM_PROJECT_ID,
  FCM_TOPIC,
} from '../services/fcmService';
import {
  DEFAULT_AUTO_NOTIFY_SETTINGS,
  formatAutoNotifyBodyWithBatch,
  formatAutoNotifyText,
} from '../data/defaults';
import { MediaThumb } from './MediaThumb';
import {
  ConfirmDialog,
  FieldLabel,
  ToggleSwitch,
  formatDateTime,
  inputClassName,
  monoInputClassName,
} from './ui';

function getPostThumbnail(post?: PostItem): string {
  if (!post) return '';
  return (
    post.thumbUrl ||
    post.thumbnailUrl ||
    post.imageUrl ||
    post.referenceVideoThumbnail ||
    post.referenceThumbnailUrl ||
    ''
  ).trim();
}

export function NotificationsView({
  notifications,
  autoNotify,
  posts,
  onSaveAutoNotify,
  onResetAutoCounter,
  onSendAutoNow,
  onSendNotification,
  onDeleteNotification,
  pushConnected,
  pushUserEmail,
  pushSigningIn,
  pushAuthNotice,
  lastPushDelivery,
  retryingPush,
  onRetryPush,
  onDismissPushStatus,
  onPushSignIn,
  onPushSignOut,
}: {
  notifications: NotificationItem[];
  autoNotify: AutoNotifySettings;
  posts: PostItem[];
  onSaveAutoNotify: (next: AutoNotifySettings) => Promise<void>;
  onResetAutoCounter: () => Promise<void>;
  onSendAutoNow: () => Promise<void>;
  onSendNotification: (item: NotificationItem) => Promise<void>;
  onDeleteNotification: (item: NotificationItem) => Promise<void>;
  pushConnected: boolean;
  pushUserEmail: string;
  pushSigningIn: boolean;
  pushAuthNotice?: string;
  lastPushDelivery: NotificationDeliveryReport | null;
  retryingPush: boolean;
  onRetryPush: (item: NotificationItem) => Promise<void>;
  onDismissPushStatus: () => void;
  onPushSignIn: () => Promise<unknown>;
  onPushSignOut: () => Promise<void>;
}) {
  // Send a notification form state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [linkedPostId, setLinkedPostId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // Auto notification card state
  const [autoForm, setAutoForm] = useState<AutoNotifySettings>(autoNotify);
  const [savingAuto, setSavingAuto] = useState(false);
  const [resettingAuto, setResettingAuto] = useState(false);
  const [sendingAutoNow, setSendingAutoNow] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<NotificationItem | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setAutoForm(autoNotify);
  }, [autoNotify]);

  const linkedPost = posts.find((p) => p.id === linkedPostId);
  const linkedPostThumb = getPostThumbnail(linkedPost);
  const hasLinkedPost = Boolean(linkedPost);

  const handleLinkedPostChange = (nextId: string) => {
    setLinkedPostId(nextId);
    if (nextId.trim()) {
      setImageUrl('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const nowIso = new Date().toISOString();
      const activeLinkedPost = posts.find((p) => p.id === linkedPostId.trim());
      const effectiveImageUrl = activeLinkedPost
        ? getPostThumbnail(activeLinkedPost)
        : imageUrl.trim();

      const payload: NotificationItem = {
        id: `notif-${Date.now()}`,
        title: title.trim(),
        body: message.trim(),
        imageUrl: effectiveImageUrl,
        notificationType: activeLinkedPost ? 'new_post' : 'manual',
        source: 'manual',
        targetScreen: activeLinkedPost ? 'post' : 'home',
        targetId: activeLinkedPost ? activeLinkedPost.id : '',
        postType: activeLinkedPost
          ? activeLinkedPost.type === 'video'
            ? 'video'
            : 'image'
          : '',
        actionUrl: '',
        priority: 'normal',
        isScheduled: false,
        scheduledAt: '',
        isActive: true,
        createdAt: nowIso,
        sentAt: nowIso,
        status: 'queued',
      };
      await onSendNotification(payload);
      setTitle('');
      setMessage('');
      setImageUrl('');
      setLinkedPostId('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to send notification.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSaveAutoSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAuto(true);
    try {
      await onSaveAutoNotify({
        ...autoForm,
        autoNotifyEveryPosts: Math.max(
          1,
          Number(autoForm.autoNotifyEveryPosts) || 10
        ),
        autoNotifyTitleTemplate:
          autoForm.autoNotifyTitleTemplate.trim() ||
          DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyTitleTemplate,
        autoNotifyBodyTemplate:
          autoForm.autoNotifyBodyTemplate.trim() ||
          DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyBodyTemplate,
      });
    } finally {
      setSavingAuto(false);
    }
  };

  const handleResetCounter = async () => {
    setResettingAuto(true);
    try {
      await onResetAutoCounter();
    } finally {
      setResettingAuto(false);
    }
  };

  const handleSendNow = async () => {
    setSendingAutoNow(true);
    try {
      await onSendAutoNow();
    } finally {
      setSendingAutoNow(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteNotification(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const sampleBatch =
    (autoNotify.recentAutoPosts ?? []).length > 0
      ? autoNotify.recentAutoPosts ?? []
      : posts.slice(0, 2).map((p) => ({
          id: p.id,
          title: p.title,
          promptSnippet: (p.prompt || p.description || '').slice(0, 90),
          imageUrl: getPostThumbnail(p),
        }));
  const previewCount = Math.max(
    1,
    Number(autoForm.autoNotifyEveryPosts) || 10
  );
  const sampleTitle =
    sampleBatch[sampleBatch.length - 1]?.title ||
    'Rain-Soaked Tokyo Alley Tracking Shot';
  const previewAutoTitle = formatAutoNotifyText(
    autoForm.autoNotifyTitleTemplate ||
      DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyTitleTemplate,
    previewCount,
    sampleTitle
  );
  const previewAutoBody = formatAutoNotifyBodyWithBatch(
    autoForm.autoNotifyBodyTemplate ||
      DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyBodyTemplate,
    previewCount,
    sampleBatch,
    sampleTitle
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Notifications
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Notifications are stored in{' '}
          <span className="font-mono text-xs text-zinc-300">
            Firebase Firestore (notifications)
          </span>{' '}
          and pushed directly via{' '}
          <span className="font-mono text-xs text-zinc-300">
            Firebase Cloud Messaging ({FCM_PROJECT_ID})
          </span>{' '}
          · auto settings in{' '}
          <span className="font-mono text-xs text-zinc-300">
            settings/notifications
          </span>
          .
        </p>
      </div>

      {/* Persistent Firebase Push Readiness Banner */}
      {pushConnected ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <div className="font-semibold text-emerald-200">
                Push ready (Firebase){pushUserEmail ? ` — ${pushUserEmail}` : ''}
              </div>
              <div className="text-[11px] text-emerald-300/80">
                Saved in Firestore · FCM topic{' '}
                <span className="font-mono">{FCM_TOPIC}</span> · Channel{' '}
                <span className="font-mono">{FCM_ANDROID_CHANNEL_ID}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onPushSignOut}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20"
          >
            <LogOut className="h-3 w-3" />
            <span>Sign out</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3.5 text-xs text-amber-100">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="min-w-0 space-y-1">
              <div className="font-semibold text-amber-200">
                Push ke liye Google sign-in karo (Firebase)
              </div>
              <div className="text-[11px] leading-relaxed text-amber-200/85">
                {pushUserEmail
                  ? `Session for ${pushUserEmail} has no active Firebase Messaging token in this browser yet. Sign in with Firebase Push (requests firebase.messaging scope only) so closed phones receive notifications.`
                  : 'Sign in with Firebase Push (requests firebase.messaging scope only) so closed phones receive tray notifications on topic ' +
                    FCM_TOPIC +
                    '.'}
              </div>
              {pushAuthNotice && (
                <div className="mt-1.5 rounded-lg border border-red-500/35 bg-red-950/50 px-3 py-2 font-mono text-[11px] leading-relaxed text-red-200 break-words">
                  {pushAuthNotice}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={pushSigningIn}
            onClick={onPushSignIn}
            className="orange-gradient orange-gradient-hover inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <BellRing className="h-3.5 w-3.5" />
            <span>
              {pushSigningIn
                ? 'Signing in...'
                : 'Continue with Google (Firebase Push)'}
            </span>
          </button>
        </div>
      )}

      {/* Top Card: Send a notification */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-[#222229] bg-[#111114] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Send a notification
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
              Firestore: notifications · FCM topic: {FCM_TOPIC} · channel:{' '}
              {FCM_ANDROID_CHANNEL_ID}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pushConnected ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Push ready (Firebase)
              </span>
            ) : (
              <button
                type="button"
                disabled={pushSigningIn}
                onClick={onPushSignIn}
                className="orange-gradient orange-gradient-hover inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-60"
              >
                <BellRing className="h-3 w-3" />
                <span>
                  {pushSigningIn
                    ? 'Signing in...'
                    : 'Continue with Google (Firebase Push)'}
                </span>
              </button>
            )}
            <span className="rounded bg-[#1a1a22] px-2 py-0.5 font-mono text-[11px] text-zinc-400">
              source: manual
            </span>
          </div>
        </div>

        {lastPushDelivery && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              lastPushDelivery.pushState === 'sent'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-white">
                  {lastPushDelivery.pushState === 'sent' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <span className="truncate">
                    {lastPushDelivery.notification.title}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                  <span className="text-emerald-300">
                    {lastPushDelivery.firestoreSaved
                      ? 'Saved to Firestore ✓'
                      : 'Saved locally ✓'}
                  </span>
                  <span
                    className={
                      lastPushDelivery.pushState === 'sent'
                        ? 'text-emerald-300'
                        : 'text-amber-200 break-words'
                    }
                  >
                    {lastPushDelivery.pushState === 'sent'
                      ? 'Push sent to closed phones ✓'
                      : `Push failed: ${lastPushDelivery.pushMessage}`}
                  </span>
                </div>
                {lastPushDelivery.messageId && (
                  <div className="truncate font-mono text-[10px] text-emerald-300/80">
                    FCM ID: {lastPushDelivery.messageId}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {lastPushDelivery.pushState === 'failed' && (
                  <button
                    type="button"
                    disabled={retryingPush || pushSigningIn}
                    onClick={() => onRetryPush(lastPushDelivery.notification)}
                    className="orange-gradient orange-gradient-hover inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${retryingPush ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {retryingPush
                        ? 'Retrying...'
                        : pushConnected
                          ? 'Retry Push'
                          : 'Continue with Google (Firebase Push) & Retry'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDismissPushStatus}
                  className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <div>
          <FieldLabel htmlFor="notif-title" required>
            Title
          </FieldLabel>
          <input
            id="notif-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. New Cinematic Prompts Available"
            className={inputClassName}
          />
        </div>

        <div>
          <FieldLabel
            htmlFor="notif-message"
            hint={`${message.length} chars`}
          >
            Message
          </FieldLabel>
          <textarea
            id="notif-message"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Notification message shown on user devices..."
            className={`${inputClassName} resize-y`}
          />
        </div>

        {/* Linked prompt (optional) with small thumbnail preview */}
        <div>
          <FieldLabel htmlFor="notif-linked-prompt">
            Linked prompt (optional)
          </FieldLabel>
          <div className="flex items-center gap-3">
            <select
              id="notif-linked-prompt"
              value={linkedPostId}
              onChange={(e) => handleLinkedPostChange(e.target.value)}
              className={inputClassName}
            >
              <option value="">None (general notification)</option>
              {posts.map((post) => (
                <option key={post.id} value={post.id}>
                  {(post.title || post.prompt.slice(0, 42) || post.categoryName || 'Image Post')} ({post.type === 'video' ? 'video' : 'image'})
                </option>
              ))}
            </select>

            {linkedPost && (
              <div className="flex shrink-0 items-center gap-2 rounded-lg border border-[#2a2a33] bg-[#0d0d11] p-1 pr-2.5">
                <MediaThumb
                  src={linkedPostThumb}
                  alt={linkedPost.title || linkedPost.categoryName || 'Image Post'}
                  type={linkedPost.type}
                  className="h-9 w-12 shrink-0 rounded"
                />
                <div className="hidden sm:block">
                  <div className="text-[10px] font-medium text-zinc-300">
                    Post thumbnail
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500">
                    {linkedPostThumb ? 'Used automatically' : 'No thumb'}
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">
            {linkedPost
              ? `Using linked prompt thumbnail automatically · type="new_post", targetScreen="post", targetId="${linkedPost.id}"`
              : 'Writes type="manual", targetScreen="home"'}
          </p>
        </div>

        {/* Image URL (optional) — Direct HTTPS URL only (no Drive dependency) */}
        {!hasLinkedPost && (
          <div className="space-y-2.5 rounded-xl border border-[#22222a] bg-[#0d0d11] p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="notif-image-url"
                className="text-xs font-medium text-zinc-300"
              >
                Image HTTPS URL (optional)
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-[11px] text-zinc-400 hover:text-red-300"
                >
                  Clear image
                </button>
              )}
            </div>
            <input
              id="notif-image-url"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://example.com/banner.jpg"
              className={monoInputClassName}
            />
            <p className="text-[11px] text-zinc-500">
              Optional direct HTTPS image URL for the tray notification banner,
              or select a Linked prompt above to attach its thumbnail automatically.
            </p>

            {imageUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-[#23232b] bg-[#141418] p-2.5">
                <MediaThumb
                  src={imageUrl}
                  alt="Notification image preview"
                  type="image"
                  className="h-12 w-16"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-zinc-300">
                    Image attached
                  </div>
                  <div className="truncate font-mono text-[10px] text-zinc-500">
                    {imageUrl}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end pt-2">
          <button
            type="submit"
            disabled={sending}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{sending ? 'Sending...' : 'Send notification'}</span>
          </button>
        </div>
      </form>

      {/* Previously sent list */}
      <section className="overflow-hidden rounded-xl border border-[#222229] bg-[#111114]">
        <div className="border-b border-[#1f1f25] px-5 py-4">
          <h2 className="text-sm font-semibold text-white">
            Previously sent in Firestore ({notifications.length})
          </h2>
        </div>

        {notifications.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-zinc-500">
            No notifications sent yet.
          </div>
        ) : (
          <div className="divide-y divide-[#1a1a20]">
            {notifications.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#16161b] sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  {item.imageUrl ? (
                    <MediaThumb
                      src={item.imageUrl}
                      alt={item.title}
                      type="image"
                      className="h-12 w-16 shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-white">
                        {item.title}
                      </span>
                      <span className="rounded bg-[#1e1e26] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-300">
                        {item.source || 'manual'}
                      </span>
                      <span className="rounded bg-[#ff7a18]/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#ffab52]">
                        {item.status}
                      </span>
                      {item.fcmStatus === 'sent' && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                          FCM Push ✓
                        </span>
                      )}
                      {item.fcmStatus === 'failed' && (
                        <span
                          title={item.fcmError || 'FCM push failed'}
                          className="rounded bg-red-500/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-red-300"
                        >
                          FCM Failed
                        </span>
                      )}
                      {item.targetId && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                          prompt: {item.targetId}
                        </span>
                      )}
                    </div>
                    {item.body && (
                      <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-400">
                        {item.body}
                      </p>
                    )}
                    {item.fcmStatus === 'failed' && item.fcmError && (
                      <p className="break-words font-mono text-[11px] text-amber-300/95">
                        Push error: {item.fcmError}
                      </p>
                    )}
                    <div className="font-mono text-[11px] text-zinc-500">
                      {formatDateTime(item.sentAt || item.createdAt)} · type:{' '}
                      {item.notificationType}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-1.5">
                  {item.fcmStatus === 'failed' && (
                    <button
                      type="button"
                      disabled={retryingPush || pushSigningIn}
                      onClick={() => onRetryPush(item)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#ff7a18]/40 bg-[#ff7a18]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#ffb14d] transition-colors hover:bg-[#ff7a18]/25 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${retryingPush ? 'animate-spin' : ''}`}
                      />
                      <span>Retry Push</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete notification ${item.title}`}
                    className="rounded-md p-2 text-zinc-400 transition-colors hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Auto Notification Settings Card */}
      <form
        onSubmit={handleSaveAutoSettings}
        className="space-y-4 rounded-xl border border-[#222229] bg-[#111114] p-6"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#ff9a24]" />
              <h2 className="text-sm font-semibold text-white">
                Auto Notification Settings
              </h2>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  autoForm.autoNotifyEnabled
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {autoForm.autoNotifyEnabled ? 'ON' : 'OFF'}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Accumulates new Video/Image posts and saves + pushes a notification
              after every N new posts via Firebase Firestore and FCM topic{' '}
              <span className="font-mono text-zinc-400">{FCM_TOPIC}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
            <span className="rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1 tabular-nums">
              Counter: {autoNotify.autoNotifyCounter} / {previewCount}
            </span>
            <span className="rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1">
              Last sent:{' '}
              {autoNotify.lastAutoNotifyAt
                ? formatDateTime(autoNotify.lastAutoNotifyAt)
                : 'Never'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ToggleSwitch
            checked={autoForm.autoNotifyEnabled}
            onChange={(val) =>
              setAutoForm((p) => ({ ...p, autoNotifyEnabled: val }))
            }
            label="autoNotifyEnabled"
            description="Automatically send a pending notification when new posts reach threshold"
          />

          <div>
            <FieldLabel
              htmlFor="auto-notify-every"
              hint="default 10 (1 = every post)"
            >
              autoNotifyEveryPosts
            </FieldLabel>
            <input
              id="auto-notify-every"
              type="number"
              min={1}
              max={100}
              value={autoForm.autoNotifyEveryPosts}
              onChange={(e) =>
                setAutoForm((p) => ({
                  ...p,
                  autoNotifyEveryPosts: Math.max(
                    1,
                    Number(e.target.value) || 1
                  ),
                }))
              }
              className={`${monoInputClassName} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <FieldLabel htmlFor="auto-notify-title">
              autoNotifyTitleTemplate
            </FieldLabel>
            <input
              id="auto-notify-title"
              type="text"
              value={autoForm.autoNotifyTitleTemplate}
              onChange={(e) =>
                setAutoForm((p) => ({
                  ...p,
                  autoNotifyTitleTemplate: e.target.value,
                }))
              }
              placeholder="{count} New Prompt Added!"
              className={inputClassName}
            />
          </div>

          <div>
            <FieldLabel htmlFor="auto-notify-body">
              autoNotifyBodyTemplate
            </FieldLabel>
            <input
              id="auto-notify-body"
              type="text"
              value={autoForm.autoNotifyBodyTemplate}
              onChange={(e) =>
                setAutoForm((p) => ({
                  ...p,
                  autoNotifyBodyTemplate: e.target.value,
                }))
              }
              placeholder="{title} is now live on AnyPrompt. Tap to view."
              className={inputClassName}
            />
          </div>
        </div>

        <div className="rounded-lg border border-[#24242d] bg-[#0c0c0f] px-4 py-3">
          <div className="text-[11px] font-medium text-zinc-400">
            Template Preview (sample replacement with count = {previewCount})
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-white">
            {previewAutoTitle}
          </div>
          <div className="mt-0.5 whitespace-pre-line text-xs text-zinc-300">
            {previewAutoBody}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleResetCounter}
            disabled={resettingAuto}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{resettingAuto ? 'Resetting...' : 'Reset Counter'}</span>
          </button>
          <button
            type="button"
            onClick={handleSendNow}
            disabled={sendingAutoNow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff7a18]/40 bg-[#ff7a18]/15 px-3.5 py-2 text-xs font-medium text-[#ffb14d] transition-colors hover:bg-[#ff7a18]/25 disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{sendingAutoNow ? 'Sending...' : 'Send Now'}</span>
          </button>
          <button
            type="submit"
            disabled={savingAuto}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingAuto ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Notification"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.title}" from Firestore notification history?`
            : ''
        }
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
