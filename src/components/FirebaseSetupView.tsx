import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import type { ConnectionMode, FirebaseConfigState } from '../types';
import { LIVE_FIREBASE_CONFIG } from '../data/defaults';
import { FieldLabel, monoInputClassName } from './ui';

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /posts/{postId} {
      allow read, write: if true;
    }
    match /categories/{categoryId} {
      allow read, write: if true;
    }
    match /settings/{docId} {
      allow read, write: if true;
    }
    match /notifications/{notificationId} {
      allow read, write: if true;
    }
  }
}`;

const COLLECTION_SCHEMA = [
  {
    name: 'posts',
    kind: 'Collection',
    fields:
      'type (video|image), title, description, prompt, categoryId, categoryName, tool, aiToolType (chatgpt|gemini|nano_banana|flow|other), toolName, toolUrl, workflowType (single|2-step), thumbnailUrl, imageUrl, videoUrl, referenceImageUrl, referenceVideoUrl, referenceThumbnailUrl, videoFileName, videoSize, videoDuration, videoResolution, videoMimeType, videoBitrate, thumbnailFileName, thumbnailSize, thumbnailMimeType, views, likes, shares, favorites, copies, generations, downloads, step1Title, step1Description, step1Prompt, step1ButtonText, step1Tool, step1ToolName, step1ToolUrl, step1RequiresImage, step1ImageUrl, step2Title, step2Description, step2Prompt, step2ButtonText, step2Tool, step2ToolName, step2ToolUrl, step2RequiresImage, step2ImageUrl, completionTitle, completionMessage, isFeatured, isTrending, isActive, sortOrder, createdAt, updatedAt',
  },
  {
    name: 'categories',
    kind: 'Collection',
    fields:
      'name, type (video|image|both), iconUrl, colorHex, isActive (bool), sortOrder (number), createdAt, updatedAt',
  },
  {
    name: 'settings/ads',
    kind: 'Document',
    fields:
      'adsEnabled (bool), admobAppId, nativeEnabled (bool), nativeAdUnitId, nativeVideoAfterPosts (number), nativeImageAfterPosts (number), interstitialEnabled (bool), interstitialAdUnitId, interstitialAfterClicks (number), rewardedEnabled (bool), rewardedPermissionEnabled (bool), rewardedAdUnitId, rewardedAfterClicks (number), appOpenEnabled (bool), appOpenAdUnitId',
  },
  {
    name: 'settings/pagination',
    kind: 'Document',
    fields:
      'showVideoLoadMore (bool), videoInitialCount (number), videoLoadMoreCount (number), showImageLoadMore (bool), imageInitialCount (number), imageLoadMoreCount (number)',
  },
  {
    name: 'settings/app',
    kind: 'Document',
    fields:
      'appName, maintenanceMode (bool), maintenanceMessage, logoUrl, splashLogoUrl, splashPrefix, splashStudioName, madeByText, themePrimaryColor, themeSecondaryColor, themeBackgroundColor, shareAppText, shareAppUrl, rateAppUrl, supportEmail, websiteUrl, youtubeUrl, instagramUrl, tiktokUrl, facebookUrl, twitterUrl, telegramUrl, whatsappUrl, privacyPolicyUrl, privacyPolicy {title, content, url, lastUpdated, isActive}, terms {title, content, url, lastUpdated, isActive}, refundPolicy {title, content, url, lastUpdated, isActive}',
  },
  {
    name: 'settings/update',
    kind: 'Document',
    fields:
      'updateEnabled (bool), forceUpdate (bool), latestVersion, latestVersionCode (int), title, message, link',
  },
  {
    name: 'settings/studio',
    kind: 'Document',
    fields:
      'screenTitle, studioName, studioSubtitle, badgeText, isVerified (bool), logoUrl, aboutTitle, aboutDescription, socialSectionTitle, socialSectionSubtitle, socialLinks [{platform, subtitle, url, iconUrl, isActive}], contactSectionTitle, contactTitle, contactDescription, contactButtonText, contactType (whatsapp|email|phone|url), contactEmail, contactEmailSubject, contactPhone, contactWhatsappMessage, contactUrl',
  },
  {
    name: 'settings/notifications',
    kind: 'Document',
    fields:
      'autoNotifyEnabled (bool), autoNotifyEveryPosts (number), autoNotifyTitleTemplate, autoNotifyBodyTemplate, autoNotifyCounter (number), recentAutoPosts, lastAutoNotifyAt (serverTimestamp)',
  },
  {
    name: 'settings/storage',
    kind: 'Document',
    fields:
      'folderName, rootFolderId, imagesFolderId, videosFolderId, updatedAt',
  },
  {
    name: 'notifications',
    kind: 'Collection',
    fields:
      'title, body, imageUrl, type (manual|new_post|promo|announcement|update|custom), source (manual|auto), targetScreen (home|video|image|post|category|url|none), targetId, actionUrl, priority (normal|high), isScheduled (bool), scheduledAt, isActive (bool), createdAt (serverTimestamp), sentAt (serverTimestamp), status (queued|pending|scheduled|sent)',
  },
];

export function FirebaseSetupView({
  config,
  mode,
  connectionError,
  onSaveAndConnect,
  onResetToLiveDefault,
  onSeedFirestore,
}: {
  config: FirebaseConfigState;
  mode: ConnectionMode;
  connectionError?: string;
  onSaveAndConnect: (nextConfig: FirebaseConfigState) => Promise<void>;
  onResetToLiveDefault: () => Promise<void>;
  onSeedFirestore: () => Promise<void>;
}) {
  const [form, setForm] = useState<FirebaseConfigState>(config);
  const [connecting, setConnecting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  useEffect(() => {
    setForm(config);
  }, [config]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnecting(true);
    try {
      await onSaveAndConnect(form);
    } finally {
      setConnecting(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedFirestore();
    } finally {
      setSeeding(false);
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const updateField = (key: keyof FirebaseConfigState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Firebase Setup
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Live Firestore connection for{' '}
            <span className="font-mono text-xs text-zinc-200">
              {form.projectId || 'anyprompt-ee80d'}
            </span>
            .
          </p>
        </div>

        {/* Connection indicator */}
        <div
          className={`inline-flex shrink-0 items-center gap-2 self-start rounded-lg border px-3 py-2 text-xs font-medium sm:self-auto ${
            mode === 'connected'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/35 bg-red-500/10 text-red-300'
          }`}
        >
          {mode === 'connected' ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Connected / Live · {form.projectId}</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4" />
              <span>Firestore Error (Local Fallback)</span>
            </>
          )}
        </div>
      </div>

      {connectionError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {connectionError}
        </div>
      )}

      {/* Config form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#222229] bg-[#111114] p-6"
      >
        <div>
          <h2 className="text-sm font-semibold text-white">
            Firebase Web App Config (AnyPrompt Admin)
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Bound directly to Cloud Firestore in{' '}
            <span className="font-mono text-zinc-400">anyprompt-ee80d</span>.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <FieldLabel htmlFor="fb-api-key">apiKey</FieldLabel>
            <input
              id="fb-api-key"
              type="text"
              value={form.apiKey}
              onChange={(e) => updateField('apiKey', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.apiKey}
              className={monoInputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fb-auth-domain">authDomain</FieldLabel>
            <input
              id="fb-auth-domain"
              type="text"
              value={form.authDomain}
              onChange={(e) => updateField('authDomain', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.authDomain}
              className={monoInputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fb-project-id">projectId</FieldLabel>
            <input
              id="fb-project-id"
              type="text"
              value={form.projectId}
              onChange={(e) => updateField('projectId', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.projectId}
              className={monoInputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fb-storage-bucket">storageBucket</FieldLabel>
            <input
              id="fb-storage-bucket"
              type="text"
              value={form.storageBucket}
              onChange={(e) => updateField('storageBucket', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.storageBucket}
              className={monoInputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fb-sender-id">messagingSenderId</FieldLabel>
            <input
              id="fb-sender-id"
              type="text"
              value={form.messagingSenderId}
              onChange={(e) => updateField('messagingSenderId', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.messagingSenderId}
              className={monoInputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="fb-app-id">appId</FieldLabel>
            <input
              id="fb-app-id"
              type="text"
              value={form.appId}
              onChange={(e) => updateField('appId', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.appId}
              className={monoInputClassName}
            />
          </div>
          <div className="md:col-span-2">
            <FieldLabel htmlFor="fb-measurement-id">measurementId</FieldLabel>
            <input
              id="fb-measurement-id"
              type="text"
              value={form.measurementId}
              onChange={(e) => updateField('measurementId', e.target.value)}
              placeholder={LIVE_FIREBASE_CONFIG.measurementId}
              className={monoInputClassName}
            />
          </div>
        </div>

        {/* Project summary */}
        <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg border border-[#22222a] bg-[#0c0c0f] p-4 text-xs sm:grid-cols-3">
          <div>
            <div className="text-zinc-500">Android Package</div>
            <div className="mt-0.5 font-mono text-zinc-200">
              com.arslanaziz.anyprompt
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Firestore Database</div>
            <div className="mt-0.5 font-mono text-zinc-200">
              (default) · nam5 · live
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Media Storage</div>
            <div className="mt-0.5 text-zinc-300">
              Google Drive (images &amp; videos only) · Firestore stores all data
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#1f1f25] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetToLiveDefault}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1c1c23] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to AnyPrompt Config</span>
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#1c1c23] hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${seeding ? 'animate-spin' : ''}`}
              />
              <span>
                {seeding ? 'Checking...' : 'Sync Missing Settings Docs'}
              </span>
            </button>
          </div>

          <button
            type="submit"
            disabled={connecting}
            className="orange-gradient orange-gradient-hover rounded-lg px-5 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            {connecting ? 'Connecting...' : 'Save & Reconnect Firestore'}
          </button>
        </div>
      </form>

      {/* Firestore Rules Snippet */}
      <section className="rounded-xl border border-[#222229] bg-[#111114] p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Firestore Security Rules
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Collections enabled: posts, categories, settings, notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyRules}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#202028]"
          >
            {copiedRules ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Rules</span>
              </>
            )}
          </button>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-lg border border-[#222229] bg-[#0a0a0d] p-4 font-mono text-xs leading-relaxed text-zinc-300">
          {FIRESTORE_RULES_SNIPPET}
        </pre>
      </section>

      {/* Collection Schema */}
      <section className="overflow-hidden rounded-xl border border-[#222229] bg-[#111114]">
        <div className="border-b border-[#1f1f25] px-6 py-4">
          <h2 className="text-sm font-semibold text-white">
            Firestore Collection Structure
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#1c1c22] text-xs font-medium text-zinc-500">
                <th className="px-6 py-3">Path</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-6 py-3">Fields</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a1a20]">
              {COLLECTION_SCHEMA.map((item) => (
                <tr key={item.name} className="align-top hover:bg-[#15151a]">
                  <td className="px-6 py-3.5 font-mono text-xs font-medium text-[#ffab52] whitespace-nowrap">
                    {item.name}
                  </td>
                  <td className="px-3 py-3.5 text-xs text-zinc-400 whitespace-nowrap">
                    {item.kind}
                  </td>
                  <td className="px-6 py-3.5 font-mono text-xs leading-relaxed text-zinc-300">
                    {item.fields}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
