import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  Save,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  UserCircle2,
  Zap,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AppSettings,
  AppUpdateSettings,
  AutoNotifySettings,
  DriveStorageSettings,
  PostItem,
  StudioInfoSettings,
} from '../types';
import type {
  AppLinksAndPolicyInput,
  BrandingAndAttributionInput,
} from '../services/dataService';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_APP_UPDATE_SETTINGS,
  DEFAULT_AUTO_NOTIFY_SETTINGS,
  formatAutoNotifyBodyWithBatch,
  formatAutoNotifyText,
} from '../data/defaults';
import { MediaThumb } from './MediaThumb';
import { StorageSettingsCard } from './StorageSettingsCard';
import {
  FieldLabel,
  OrangeDiamondLogo,
  ToggleSwitch,
  formatDateTime,
  inputClassName,
  monoInputClassName,
} from './ui';

function SplashLogoPreview({
  src,
  alt,
  className = 'h-12 w-12',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || !src.trim() || failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl border border-[#2a2a33] bg-[#14141a] ${className}`}
        aria-label={alt}
      >
        <OrangeDiamondLogo className="h-7 w-7" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-xl border border-[#2a2a33] bg-[#14141a] object-contain p-1 ${className}`}
    />
  );
}

export function SettingsView({
  settings,
  studio,
  updateSettings,
  autoNotify,
  driveStorage,
  driveUser,
  driveToken,
  driveAuthChecking,
  driveSigningIn,
  driveAuthNotice,
  posts,
  onSaveBranding,
  onSaveLinksAndPolicy,
  onSaveUpdateSettings,
  onSaveAutoNotify,
  onResetAutoCounter,
  onSendAutoNow,
  onDriveSignIn,
  onDriveSignOut,
  onDriveAuthExpired,
  onSaveDriveStorage,
  onOpenStudio,
  onToast,
}: {
  settings: AppSettings;
  studio: StudioInfoSettings;
  updateSettings: AppUpdateSettings;
  autoNotify: AutoNotifySettings;
  driveStorage: DriveStorageSettings;
  driveUser: User | null;
  driveToken: string | null;
  driveAuthChecking: boolean;
  driveSigningIn: boolean;
  driveAuthNotice?: string;
  posts: PostItem[];
  onSaveBranding: (input: BrandingAndAttributionInput) => Promise<void>;
  onSaveLinksAndPolicy: (input: AppLinksAndPolicyInput) => Promise<void>;
  onSaveUpdateSettings: (next: AppUpdateSettings) => Promise<void>;
  onSaveAutoNotify: (next: AutoNotifySettings) => Promise<void>;
  onResetAutoCounter: () => Promise<void>;
  onSendAutoNow: () => Promise<void>;
  onDriveSignIn: () => Promise<unknown>;
  onDriveSignOut: () => Promise<void>;
  onDriveAuthExpired: () => void;
  onSaveDriveStorage: (next: DriveStorageSettings) => Promise<void>;
  onOpenStudio: () => void;
  onToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const [brandingForm, setBrandingForm] =
    useState<BrandingAndAttributionInput>(() => ({
      appName: settings.appName,
      splashLogoUrl: settings.splashLogoUrl,
      splashTagline: settings.splashTagline,
      madeByText: settings.madeByText,
      creatorLogoUrl: studio.logoUrl,
    }));
  const [saving, setSaving] = useState(false);

  const [policyForm, setPolicyForm] = useState<AppLinksAndPolicyInput>(() => ({
    privacyPolicy: { ...settings.privacyPolicy },
    termsUrl: settings.terms.url,
    rateAppUrl: settings.rateAppUrl,
    shareAppText: settings.shareAppText,
    shareAppUrl: settings.shareAppUrl,
  }));
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [updateForm, setUpdateForm] =
    useState<AppUpdateSettings>(updateSettings);
  const [savingUpdate, setSavingUpdate] = useState(false);

  const [autoForm, setAutoForm] = useState<AutoNotifySettings>(autoNotify);
  const [savingAuto, setSavingAuto] = useState(false);
  const [resettingAuto, setResettingAuto] = useState(false);
  const [sendingAutoNow, setSendingAutoNow] = useState(false);

  useEffect(() => {
    setBrandingForm({
      appName: settings.appName,
      splashLogoUrl: settings.splashLogoUrl,
      splashTagline: settings.splashTagline,
      madeByText: settings.madeByText,
      creatorLogoUrl: studio.logoUrl,
    });
  }, [
    settings.appName,
    settings.splashLogoUrl,
    settings.splashTagline,
    settings.madeByText,
    studio.logoUrl,
  ]);

  useEffect(() => {
    setPolicyForm({
      privacyPolicy: { ...settings.privacyPolicy },
      termsUrl: settings.terms.url,
      rateAppUrl: settings.rateAppUrl,
      shareAppText: settings.shareAppText,
      shareAppUrl: settings.shareAppUrl,
    });
  }, [settings]);

  useEffect(() => {
    setUpdateForm(updateSettings);
  }, [updateSettings]);

  useEffect(() => {
    setAutoForm(autoNotify);
  }, [autoNotify]);

  const handleSubmitBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveBranding({
        appName: brandingForm.appName.trim() || DEFAULT_APP_SETTINGS.appName,
        splashLogoUrl: brandingForm.splashLogoUrl.trim(),
        splashTagline: brandingForm.splashTagline.trim(),
        madeByText:
          brandingForm.madeByText.trim() || DEFAULT_APP_SETTINGS.madeByText,
        creatorLogoUrl: brandingForm.creatorLogoUrl.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLinksAndPolicyClick = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      await onSaveLinksAndPolicy({
        privacyPolicy: {
          title:
            policyForm.privacyPolicy.title.trim() ||
            DEFAULT_APP_SETTINGS.privacyPolicy.title,
          content: policyForm.privacyPolicy.content,
          url: policyForm.privacyPolicy.url.trim(),
          lastUpdated: policyForm.privacyPolicy.lastUpdated.trim(),
          isActive: Boolean(policyForm.privacyPolicy.isActive),
        },
        termsUrl: (policyForm.termsUrl ?? '').trim(),
        rateAppUrl: policyForm.rateAppUrl.trim(),
        shareAppText: policyForm.shareAppText.trim(),
        shareAppUrl: policyForm.shareAppUrl.trim(),
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleReset = () => {
    setBrandingForm({
      appName: DEFAULT_APP_SETTINGS.appName,
      splashLogoUrl: DEFAULT_APP_SETTINGS.splashLogoUrl,
      splashTagline: DEFAULT_APP_SETTINGS.splashTagline,
      madeByText: DEFAULT_APP_SETTINGS.madeByText,
      creatorLogoUrl: studio.logoUrl,
    });
  };

  const handleSaveUpdateClick = async () => {
    setSavingUpdate(true);
    try {
      const parsedCode = Math.trunc(Number(updateForm.latestVersionCode));
      await onSaveUpdateSettings({
        updateEnabled: Boolean(updateForm.updateEnabled),
        forceUpdate: Boolean(updateForm.forceUpdate),
        latestVersion:
          updateForm.latestVersion.trim() ||
          DEFAULT_APP_UPDATE_SETTINGS.latestVersion,
        latestVersionCode:
          Number.isFinite(parsedCode) && parsedCode >= 1
            ? parsedCode
            : DEFAULT_APP_UPDATE_SETTINGS.latestVersionCode,
        title: updateForm.title.trim() || DEFAULT_APP_UPDATE_SETTINGS.title,
        message:
          updateForm.message.trim() || DEFAULT_APP_UPDATE_SETTINGS.message,
        link: updateForm.link.trim(),
      });
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleSaveAutoClick = async () => {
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

  const handleResetCounterClick = async () => {
    setResettingAuto(true);
    try {
      await onResetAutoCounter();
    } finally {
      setResettingAuto(false);
    }
  };

  const handleSendNowClick = async () => {
    setSendingAutoNow(true);
    try {
      await onSendAutoNow();
    } finally {
      setSendingAutoNow(false);
    }
  };

  const sampleBatch =
    (autoNotify.recentAutoPosts ?? []).length > 0
      ? autoNotify.recentAutoPosts ?? []
      : posts.slice(0, 2).map((p) => ({
          id: p.id,
          title: p.title,
          promptSnippet: (p.prompt || p.description || '').slice(0, 90),
          imageUrl: p.thumbnailUrl || p.imageUrl,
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

  const liveUpdateStatus = updateSettings.forceUpdate
    ? {
        label: 'Force Update ON',
        className:
          'border border-red-500/40 bg-gradient-to-r from-[#ff4d00]/20 to-red-500/20 text-red-300',
        dotClass: 'bg-red-400',
      }
    : updateSettings.updateEnabled
      ? {
          label: 'Optional Update',
          className:
            'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
          dotClass: 'bg-emerald-400',
        }
      : {
          label: 'Disabled',
          className: 'border border-zinc-700 bg-zinc-800/80 text-zinc-400',
          dotClass: 'bg-zinc-500',
        };

  const hasUnsavedUpdateChanges =
    updateForm.updateEnabled !== updateSettings.updateEnabled ||
    updateForm.forceUpdate !== updateSettings.forceUpdate ||
    updateForm.latestVersion !== updateSettings.latestVersion ||
    updateForm.latestVersionCode !== updateSettings.latestVersionCode ||
    updateForm.title !== updateSettings.title ||
    updateForm.message !== updateSettings.message ||
    updateForm.link !== updateSettings.link;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Settings &amp; Privacy
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Configure{' '}
            <span className="font-mono text-xs text-zinc-300">
              settings/storage
            </span>
            ,{' '}
            <span className="font-mono text-xs text-zinc-300">settings/app</span>
            ,{' '}
            <span className="font-mono text-xs text-zinc-300">
              settings/update
            </span>
            , and{' '}
            <span className="font-mono text-xs text-zinc-300">
              settings/notifications
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Google Drive Media Storage (settings/storage) */}
      <StorageSettingsCard
        storage={driveStorage}
        driveUser={driveUser}
        driveToken={driveToken}
        driveAuthChecking={driveAuthChecking}
        driveSigningIn={driveSigningIn}
        driveAuthNotice={driveAuthNotice}
        onSignIn={onDriveSignIn}
        onSignOut={onDriveSignOut}
        onAuthExpired={onDriveAuthExpired}
        onSaveStorage={onSaveDriveStorage}
        onToast={onToast}
      />

      {/* Branding, Splash Screen & Creator Attribution (settings/app + settings/studio) */}
      <form
        onSubmit={handleSubmitBranding}
        className="space-y-6 rounded-xl border border-[#222229] bg-[#111114] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <UserCircle2 className="h-4 w-4 text-[#ff9a24]" />
              <h2 className="text-sm font-semibold text-white">
                Branding, Splash Screen &amp; Creator Attribution
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Synced live to{' '}
              <span className="font-mono text-zinc-400">settings/app</span> and{' '}
              <span className="font-mono text-zinc-400">settings/studio</span>{' '}
              (merge only — ads, policies, update &amp; other fields are
              preserved).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
              settings/app
            </span>
            <span className="rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
              settings/studio
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Editable fields */}
          <div className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel
                  htmlFor="branding-app-name"
                  required
                  hint="settings/app"
                >
                  App Name (appName)
                </FieldLabel>
                <input
                  id="branding-app-name"
                  type="text"
                  value={brandingForm.appName}
                  onChange={(e) =>
                    setBrandingForm((p) => ({ ...p, appName: e.target.value }))
                  }
                  placeholder="AnyPrompt"
                  className={inputClassName}
                />
              </div>

              <div>
                <FieldLabel
                  htmlFor="branding-made-by"
                  hint="Splash + Settings card"
                >
                  Made by Text (madeByText)
                </FieldLabel>
                <input
                  id="branding-made-by"
                  type="text"
                  value={brandingForm.madeByText}
                  onChange={(e) =>
                    setBrandingForm((p) => ({
                      ...p,
                      madeByText: e.target.value,
                    }))
                  }
                  placeholder="Made by Arslan Aziz"
                  className={inputClassName}
                />
              </div>
            </div>

            <div>
              <FieldLabel
                htmlFor="branding-splash-tagline"
                hint="settings/app · below app name"
              >
                Splash Tagline (splashTagline)
              </FieldLabel>
              <input
                id="branding-splash-tagline"
                type="text"
                value={brandingForm.splashTagline}
                onChange={(e) =>
                  setBrandingForm((p) => ({
                    ...p,
                    splashTagline: e.target.value,
                  }))
                }
                placeholder="Curated AI Video & Image Prompts"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel
                htmlFor="branding-splash-logo"
                hint="optional · empty = default diamond mark"
              >
                Splash Center Logo URL (splashLogoUrl)
              </FieldLabel>
              <div className="flex items-center gap-3">
                <input
                  id="branding-splash-logo"
                  type="url"
                  value={brandingForm.splashLogoUrl}
                  onChange={(e) =>
                    setBrandingForm((p) => ({
                      ...p,
                      splashLogoUrl: e.target.value,
                    }))
                  }
                  placeholder="https://.../splash-logo.png"
                  className={monoInputClassName}
                />
                <SplashLogoPreview
                  src={brandingForm.splashLogoUrl}
                  alt="Splash logo preview"
                  className="h-10 w-10"
                />
              </div>
            </div>

            <div>
              <FieldLabel
                htmlFor="branding-creator-logo"
                hint="settings/studio.logoUrl · Studio + Made-by row"
              >
                Creator Avatar / Logo URL (logoUrl)
              </FieldLabel>
              <div className="flex items-center gap-3">
                <input
                  id="branding-creator-logo"
                  type="url"
                  value={brandingForm.creatorLogoUrl}
                  onChange={(e) =>
                    setBrandingForm((p) => ({
                      ...p,
                      creatorLogoUrl: e.target.value,
                    }))
                  }
                  placeholder="https://.../creator-avatar.png"
                  className={monoInputClassName}
                />
                <MediaThumb
                  src={brandingForm.creatorLogoUrl}
                  alt="Creator avatar preview"
                  type="image"
                  className="h-10 w-10"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Updates both the Studio/Creator hero card and the outside
                Settings &ldquo;Made by&rdquo; icon box automatically.{' '}
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="font-medium text-[#ff9a24] hover:underline"
                >
                  Open full Studio Info editor
                </button>
              </p>
            </div>
          </div>

          {/* Right: Live Previews */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {/* Splash Screen Preview */}
            <div className="flex flex-1 flex-col justify-between rounded-xl border border-[#24242d] bg-[#0b0b0e] p-4">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="font-medium">Splash Screen Preview</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  settings/app
                </span>
              </div>

              <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-xl border border-[#1f1f27] bg-gradient-to-b from-[#131318] to-[#09090b] px-4 py-6 text-center">
                <SplashLogoPreview
                  src={brandingForm.splashLogoUrl}
                  alt="Splash preview mark"
                  className="h-14 w-14"
                />
                <div className="mt-3 text-base font-semibold tracking-tight text-white">
                  {brandingForm.appName.trim() || DEFAULT_APP_SETTINGS.appName}
                </div>
                {brandingForm.splashTagline.trim() && (
                  <div className="mt-1 text-[11px] text-zinc-400">
                    {brandingForm.splashTagline.trim()}
                  </div>
                )}
                <div className="mt-5 rounded-lg border border-[#25252e] bg-[#121217] px-3 py-1.5 text-[11px] font-medium text-zinc-300">
                  {brandingForm.madeByText.trim() ||
                    DEFAULT_APP_SETTINGS.madeByText}
                </div>
              </div>
            </div>

            {/* Settings Made by row preview */}
            <div className="rounded-xl border border-[#24242d] bg-[#0b0b0e] p-4">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="font-medium">
                  Settings &ldquo;Made by&rdquo; Card Preview
                </span>
                <span className="font-mono text-[10px] text-zinc-500">
                  app + studio
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenStudio}
                className="mt-3 flex w-full items-center gap-3 rounded-xl border border-[#25252d] bg-[#121216] px-3.5 py-2.5 text-left transition-colors hover:border-[#383844]"
              >
                <MediaThumb
                  src={brandingForm.creatorLogoUrl}
                  alt="Creator icon preview"
                  type="image"
                  className="h-9 w-9"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-white">
                    {brandingForm.madeByText.trim() ||
                      DEFAULT_APP_SETTINGS.madeByText}
                  </div>
                  <div className="truncate text-[10px] text-zinc-500">
                    Tap opens Studio / Creator Info page
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#1e1e24] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Branding & Splash'}</span>
          </button>
        </div>
      </form>

      {/* Privacy Policy, Rate Us & Share App (settings/app) */}
      <form
        onSubmit={handleSaveLinksAndPolicyClick}
        className="space-y-6 rounded-xl border border-[#222229] bg-[#111114] p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#ff9a24]" />
              <h2 className="text-sm font-semibold text-white">
                Privacy Policy, Rate Us &amp; Share App
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Saved directly to{' '}
              <span className="font-mono text-zinc-400">settings/app</span>{' '}
              (merge). Keeps{' '}
              <span className="font-mono text-zinc-400">privacyPolicyUrl</span>{' '}
              and{' '}
              <span className="font-mono text-zinc-400">privacyPolicy.url</span>{' '}
              in sync.
            </p>
          </div>
          <span className="rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
            settings/app
          </span>
        </div>

        {/* 1. Privacy Policy */}
        <div className="space-y-4 rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
              Privacy Policy
            </h3>
            <span className="text-[11px] text-zinc-500">
              If External URL is set, tapping Privacy Policy opens it directly
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <FieldLabel htmlFor="pp-title">Privacy Policy Title</FieldLabel>
              <input
                id="pp-title"
                type="text"
                value={policyForm.privacyPolicy.title}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    privacyPolicy: {
                      ...p.privacyPolicy,
                      title: e.target.value,
                    },
                  }))
                }
                placeholder="Privacy Policy"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="pp-last-updated">Last Updated</FieldLabel>
              <input
                id="pp-last-updated"
                type="text"
                value={policyForm.privacyPolicy.lastUpdated}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    privacyPolicy: {
                      ...p.privacyPolicy,
                      lastUpdated: e.target.value,
                    },
                  }))
                }
                placeholder="December 2026"
                className={inputClassName}
              />
            </div>

            <div className="md:col-span-2">
              <FieldLabel
                htmlFor="pp-external-url"
                hint="optional · syncs privacyPolicyUrl & privacyPolicy.url"
              >
                External URL
              </FieldLabel>
              <input
                id="pp-external-url"
                type="url"
                value={policyForm.privacyPolicy.url}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    privacyPolicy: {
                      ...p.privacyPolicy,
                      url: e.target.value,
                    },
                  }))
                }
                placeholder="https://example.com/privacy-policy"
                className={monoInputClassName}
              />
            </div>

            <div className="md:col-span-2">
              <FieldLabel htmlFor="pp-content">Policy Content</FieldLabel>
              <textarea
                id="pp-content"
                rows={6}
                value={policyForm.privacyPolicy.content}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    privacyPolicy: {
                      ...p.privacyPolicy,
                      content: e.target.value,
                    },
                  }))
                }
                placeholder="Enter full Privacy Policy text shown inside the app..."
                className={`${inputClassName} resize-y leading-relaxed`}
              />
            </div>

            <div className="md:col-span-2">
              <ToggleSwitch
                checked={policyForm.privacyPolicy.isActive}
                onChange={(val) =>
                  setPolicyForm((p) => ({
                    ...p,
                    privacyPolicy: {
                      ...p.privacyPolicy,
                      isActive: val,
                    },
                  }))
                }
                label="Privacy Policy Active"
                description="Show Privacy Policy inside the app"
              />
            </div>
          </div>
        </div>

        {/* 2. Rate Us & 3. Share App */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
            <div className="flex items-center gap-2">
              <Star className="h-3.5 w-3.5 text-[#ff9a24]" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                Rate Us
              </h3>
            </div>
            <div>
              <FieldLabel htmlFor="rate-app-url">
                Rate Us URL (Play Store link)
              </FieldLabel>
              <input
                id="rate-app-url"
                type="url"
                value={policyForm.rateAppUrl}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, rateAppUrl: e.target.value }))
                }
                placeholder="https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt"
                className={monoInputClassName}
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Opened when users tap &ldquo;Rate Us&rdquo; in the app.
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
            <div className="flex items-center gap-2">
              <Share2 className="h-3.5 w-3.5 text-[#ff9a24]" />
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">
                Share App
              </h3>
            </div>
            <div>
              <FieldLabel htmlFor="share-app-text">
                Share App Message
              </FieldLabel>
              <textarea
                id="share-app-text"
                rows={3}
                value={policyForm.shareAppText}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, shareAppText: e.target.value }))
                }
                placeholder="Discover curated AI video and photo prompts in AnyPrompt!"
                className={`${inputClassName} resize-y`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="share-app-url">Share App Link</FieldLabel>
              <input
                id="share-app-url"
                type="url"
                value={policyForm.shareAppUrl}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, shareAppUrl: e.target.value }))
                }
                placeholder="https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt"
                className={monoInputClassName}
              />
              <p className="mt-1.5 text-[11px] text-zinc-500">
                Appended directly below the share message when shared.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
          <FieldLabel htmlFor="terms-url" hint="optional · syncs terms.url & termsUrl">
            Terms URL
          </FieldLabel>
          <input
            id="terms-url"
            type="url"
            value={policyForm.termsUrl ?? ''}
            onChange={(e) =>
              setPolicyForm((p) => ({ ...p, termsUrl: e.target.value }))
            }
            placeholder="https://example.com/terms"
            className={monoInputClassName}
          />
        </div>

        <div className="flex justify-end border-t border-[#1e1e24] pt-4">
          <button
            type="submit"
            disabled={savingPolicy}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {savingPolicy ? 'Saving...' : 'Save App Links & Policy'}
            </span>
          </button>
        </div>
      </form>

      {/* App Update & Force Update (settings/update) */}
      <section className="space-y-5 rounded-xl border border-[#222229] bg-[#111114] p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <ArrowUpCircle className="h-4 w-4 text-[#ff9a24]" />
              <h2 className="text-sm font-semibold text-white">
                App Update &amp; Force Update
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${liveUpdateStatus.className}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${liveUpdateStatus.dotClass}`}
                />
                {liveUpdateStatus.label}
              </span>
              {hasUnsavedUpdateChanges && (
                <span className="rounded-md border border-[#ff9a24]/30 bg-[#ff9a24]/10 px-2 py-0.5 text-[10px] font-medium text-[#ffb14d]">
                  Unsaved changes
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Synced live with{' '}
              <span className="font-mono text-zinc-400">settings/update</span>{' '}
              (merge). Newer or matching versions continue working normally.
            </p>
          </div>
          <span className="self-start rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1 font-mono text-[11px] tabular-nums text-zinc-400 sm:self-auto">
            v{updateSettings.latestVersion || '1.0'} · Code{' '}
            {updateSettings.latestVersionCode || 1}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Editable fields */}
          <div className="space-y-4 lg:col-span-7">
            <ToggleSwitch
              checked={updateForm.updateEnabled}
              onChange={(val) =>
                setUpdateForm((p) => ({ ...p, updateEnabled: val }))
              }
              label="Update Popup Enabled"
              description="Show the optional update popup when a newer version is available"
            />

            <div
              className={`rounded-xl border p-4 transition-colors ${
                updateForm.forceUpdate
                  ? 'border-[#ff4d00]/60 bg-gradient-to-r from-[#ff4d00]/15 to-red-950/25'
                  : 'border-[#ff4d00]/30 bg-[#1a100c]/70'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      updateForm.forceUpdate
                        ? 'text-[#ff6a26]'
                        : 'text-[#ff9a24]'
                    }`}
                  />
                  <div>
                    <div className="text-[13px] font-semibold text-white">
                      Force Update Old Versions
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">
                      When turned ON, users on older builds cannot use the app
                      until they update.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={updateForm.forceUpdate}
                  aria-label="Force Update Old Versions"
                  onClick={() =>
                    setUpdateForm((p) => ({
                      ...p,
                      forceUpdate: !p.forceUpdate,
                    }))
                  }
                  className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    updateForm.forceUpdate
                      ? 'bg-gradient-to-r from-[#ff9a24] to-[#ff2a00]'
                      : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-150 ${
                      updateForm.forceUpdate ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="update-latest-version">
                  Latest Version Name
                </FieldLabel>
                <input
                  id="update-latest-version"
                  type="text"
                  value={updateForm.latestVersion}
                  onChange={(e) =>
                    setUpdateForm((p) => ({
                      ...p,
                      latestVersion: e.target.value,
                    }))
                  }
                  placeholder="1.1"
                  className={`${monoInputClassName} tabular-nums`}
                />
              </div>
              <div>
                <FieldLabel htmlFor="update-latest-code">
                  Latest Version Code
                </FieldLabel>
                <input
                  id="update-latest-code"
                  type="number"
                  min={1}
                  step={1}
                  value={updateForm.latestVersionCode}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    setUpdateForm((p) => ({
                      ...p,
                      latestVersionCode:
                        Number.isFinite(parsed) && parsed >= 1 ? parsed : 1,
                    }));
                  }}
                  placeholder="2"
                  className={`${monoInputClassName} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="update-title">Title</FieldLabel>
              <input
                id="update-title"
                type="text"
                value={updateForm.title}
                onChange={(e) =>
                  setUpdateForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="Please Update Your App"
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="update-message">Message</FieldLabel>
              <textarea
                id="update-message"
                rows={3}
                value={updateForm.message}
                onChange={(e) =>
                  setUpdateForm((p) => ({
                    ...p,
                    message: e.target.value,
                  }))
                }
                placeholder="A new version of AnyPrompt is available. Please update to continue."
                className={`${inputClassName} resize-y`}
              />
            </div>

            <div>
              <FieldLabel htmlFor="update-link">
                Download/Play Store Link
              </FieldLabel>
              <input
                id="update-link"
                type="url"
                value={updateForm.link}
                onChange={(e) =>
                  setUpdateForm((p) => ({ ...p, link: e.target.value }))
                }
                placeholder="https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt"
                className={monoInputClassName}
              />
            </div>
          </div>

          {/* Preview Dialog Mockup */}
          <div className="flex flex-col justify-between rounded-xl border border-[#24242d] bg-[#0b0b0e] p-4 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-zinc-400">
                  {updateForm.forceUpdate
                    ? 'Full-Screen Lock Preview'
                    : 'In-App Dialog Preview'}
                </span>
                <span
                  className={`font-mono text-[10px] font-medium ${
                    updateForm.forceUpdate
                      ? 'text-red-400'
                      : updateForm.updateEnabled
                        ? 'text-emerald-400'
                        : 'text-zinc-500'
                  }`}
                >
                  {updateForm.forceUpdate
                    ? 'Force Update ON'
                    : updateForm.updateEnabled
                      ? 'Optional Update'
                      : 'Disabled'}
                </span>
              </div>

              <div
                className={`mt-4 rounded-2xl border p-5 shadow-xl transition-all ${
                  updateForm.forceUpdate
                    ? 'border-[#ff4d00]/45 bg-[#150f0d] opacity-100'
                    : updateForm.updateEnabled
                      ? 'border-[#2b2b34] bg-[#141418] opacity-100'
                      : 'border-[#2b2b34] bg-[#141418] opacity-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="orange-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm shadow-[#ff4d00]/30">
                    {updateForm.forceUpdate ? (
                      <ShieldAlert className="h-5 w-5" />
                    ) : (
                      <ArrowUpCircle className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {updateForm.title.trim() || 'Please Update Your App'}
                    </div>
                    <div className="font-mono text-[11px] text-[#ffab52]">
                      v{updateForm.latestVersion.trim() || '1.0'} · Build{' '}
                      {updateForm.latestVersionCode || 1}
                    </div>
                  </div>
                </div>

                <p className="mt-3.5 text-xs leading-relaxed text-zinc-300">
                  {updateForm.message.trim() ||
                    'A new version of AnyPrompt is available. Please update to continue.'}
                </p>

                {updateForm.link.trim() && (
                  <div className="mt-3 flex items-center gap-1.5 truncate rounded-md border border-[#24242d] bg-[#0d0d11] px-2.5 py-1.5 font-mono text-[10px] text-zinc-400">
                    <ExternalLink className="h-3 w-3 shrink-0 text-[#ff9a24]" />
                    <span className="truncate">{updateForm.link}</span>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-end gap-2">
                  {!updateForm.forceUpdate && (
                    <span className="rounded-lg border border-[#2c2c35] bg-[#191920] px-3.5 py-2 text-xs font-medium text-zinc-300">
                      Later
                    </span>
                  )}
                  <span
                    className={`orange-gradient rounded-lg px-4 py-2 text-center text-xs font-semibold text-white shadow-sm shadow-[#ff4d00]/25 ${
                      updateForm.forceUpdate ? 'w-full' : ''
                    }`}
                  >
                    Update Now
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-zinc-500">
              {updateForm.forceUpdate
                ? 'Force Update is ON — older builds are locked until updated.'
                : updateForm.updateEnabled
                  ? 'Optional Update is ON — users can tap "Later" to dismiss.'
                  : 'Update popup is Disabled — users will not be prompted.'}
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#1e1e24] pt-4">
          <button
            type="button"
            onClick={handleSaveUpdateClick}
            disabled={savingUpdate}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {savingUpdate ? 'Saving...' : 'Save Update Settings'}
            </span>
          </button>
        </div>
      </section>

      {/* Automatic Post Notifications */}
      <section className="space-y-4 rounded-xl border border-[#222229] bg-[#111114] p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#ff9a24]" />
              <h2 className="text-sm font-semibold text-white">
                Automatic Post Notifications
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
              Saved to{' '}
              <span className="font-mono text-zinc-400">
                settings/notifications
              </span>
              . Uses <span className="font-mono text-zinc-300">{'{count}'}</span>{' '}
              and <span className="font-mono text-zinc-300">{'{title}'}</span>{' '}
              and appends newly added post titles + prompt snippet.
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ToggleSwitch
            checked={autoForm.autoNotifyEnabled}
            onChange={(val) =>
              setAutoForm((p) => ({ ...p, autoNotifyEnabled: val }))
            }
            label="autoNotifyEnabled"
            description="Enable automatic notification batching on new posts"
          />
          <div>
            <FieldLabel
              htmlFor="settings-auto-every"
              hint="default 10 posts"
            >
              Every N Posts (autoNotifyEveryPosts)
            </FieldLabel>
            <input
              id="settings-auto-every"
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
          <div>
            <FieldLabel htmlFor="settings-auto-title">
              Title Template ({'{count}'}, {'{title}'})
            </FieldLabel>
            <input
              id="settings-auto-title"
              type="text"
              value={autoForm.autoNotifyTitleTemplate}
              onChange={(e) =>
                setAutoForm((p) => ({
                  ...p,
                  autoNotifyTitleTemplate: e.target.value,
                }))
              }
              className={inputClassName}
            />
          </div>
          <div>
            <FieldLabel htmlFor="settings-auto-body">
              Body Template ({'{count}'}, {'{title}'})
            </FieldLabel>
            <input
              id="settings-auto-body"
              type="text"
              value={autoForm.autoNotifyBodyTemplate}
              onChange={(e) =>
                setAutoForm((p) => ({
                  ...p,
                  autoNotifyBodyTemplate: e.target.value,
                }))
              }
              className={inputClassName}
            />
          </div>
        </div>

        <div className="rounded-lg border border-[#24242d] bg-[#0c0c0f] px-4 py-3">
          <div className="text-[11px] font-medium text-zinc-400">
            Preview (with recent post titles + prompt snippet)
          </div>
          <div className="mt-1 text-[13px] font-semibold text-white">
            {previewAutoTitle}
          </div>
          <div className="mt-0.5 whitespace-pre-line text-xs text-zinc-300">
            {previewAutoBody}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#1e1e24] pt-4">
          <button
            type="button"
            onClick={handleResetCounterClick}
            disabled={resettingAuto}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{resettingAuto ? 'Resetting...' : 'Reset Counter'}</span>
          </button>
          <button
            type="button"
            onClick={handleSendNowClick}
            disabled={sendingAutoNow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff7a18]/40 bg-[#ff7a18]/15 px-3.5 py-2 text-xs font-medium text-[#ffb14d] transition-colors hover:bg-[#ff7a18]/25 disabled:opacity-50"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{sendingAutoNow ? 'Sending...' : 'Send Now'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveAutoClick}
            disabled={savingAuto}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>
              {savingAuto ? 'Saving...' : 'Save Auto Notification'}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
