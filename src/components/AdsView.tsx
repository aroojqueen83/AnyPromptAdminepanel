import React, { useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, Save } from 'lucide-react';
import type { AdsSettings } from '../types';
import { GOOGLE_TEST_AD_UNITS } from '../data/defaults';
import {
  FieldLabel,
  ToggleSwitch,
  monoInputClassName,
} from './ui';

export function AdsView({
  ads,
  onSave,
  onReload,
}: {
  ads: AdsSettings;
  onSave: (next: AdsSettings) => Promise<void>;
  onReload: () => Promise<void>;
}) {
  const [form, setForm] = useState<AdsSettings>(ads);
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    setForm(ads);
  }, [ads]);

  const toPositiveInt = (val: unknown, fallback: number) => {
    const num = Number(val);
    return Number.isFinite(num) && num >= 1 ? Math.floor(num) : fallback;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        ...form,
        admobAppId: form.admobAppId.trim(),
        nativeAdUnitId: form.nativeAdUnitId.trim(),
        interstitialAdUnitId: form.interstitialAdUnitId.trim(),
        rewardedAdUnitId: form.rewardedAdUnitId.trim(),
        appOpenAdUnitId: form.appOpenAdUnitId.trim(),
        nativeVideoAfterPosts: toPositiveInt(form.nativeVideoAfterPosts, 2),
        nativeImageAfterPosts: toPositiveInt(form.nativeImageAfterPosts, 4),
        interstitialAfterClicks: toPositiveInt(
          form.interstitialAfterClicks,
          1
        ),
        rewardedPermissionEnabled: Boolean(form.rewardedPermissionEnabled),
        rewardedAfterClicks: toPositiveInt(form.rewardedAfterClicks, 1),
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

  const resetToTestIds = () => {
    setForm((prev) => ({
      ...prev,
      admobAppId: GOOGLE_TEST_AD_UNITS.admobAppId,
      nativeAdUnitId: GOOGLE_TEST_AD_UNITS.nativeAdUnitId,
      interstitialAdUnitId: GOOGLE_TEST_AD_UNITS.interstitialAdUnitId,
      rewardedAdUnitId: GOOGLE_TEST_AD_UNITS.rewardedAdUnitId,
      appOpenAdUnitId: GOOGLE_TEST_AD_UNITS.appOpenAdUnitId,
    }));
  };

  const isTestId = (value: string) =>
    value.trim().startsWith('ca-app-pub-3940256099942544');

  const renderUnitBadge = (value: string) =>
    isTestId(value) ? (
      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
        TEST
      </span>
    ) : (
      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
        LIVE
      </span>
    );

  const renderCardSwitch = (
    checked: boolean,
    onToggle: () => void,
    label: string
  ) => (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={!form.adsEnabled}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
        checked && form.adsEnabled ? 'orange-gradient' : 'bg-[#2a2a32]'
      } ${!form.adsEnabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            AdMob Settings
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Configure Google AdMob units and placement intervals in{' '}
            <span className="font-mono text-xs text-zinc-300">settings/ads</span>
            . Google TEST IDs are prefilled until release.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={resetToTestIds}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#2c2c35] bg-[#141418] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1d1d24] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Use Test IDs</span>
          </button>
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
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Master Switch & AdMob App ID */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] p-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-center">
            <ToggleSwitch
              checked={form.adsEnabled}
              onChange={(val) => setForm((p) => ({ ...p, adsEnabled: val }))}
              label="Enable Ads"
              description="Master switch — turns all ad formats on or off across the app"
            />

            <div>
              <FieldLabel
                htmlFor="admob-app-id"
                hint={renderUnitBadge(form.admobAppId)}
              >
                admobAppId
              </FieldLabel>
              <input
                id="admob-app-id"
                type="text"
                value={form.admobAppId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, admobAppId: e.target.value }))
                }
                placeholder={GOOGLE_TEST_AD_UNITS.admobAppId}
                className={monoInputClassName}
              />
            </div>
          </div>
        </section>

        {/* Ad Format Cards */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Native Ads Card */}
          <section
            className={`space-y-4 rounded-xl border p-6 transition-colors ${
              form.adsEnabled && form.nativeEnabled
                ? 'border-[#25252e] bg-[#111114]'
                : 'border-[#1d1d24] bg-[#0e0e12] opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Native Ads</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Inline native ads inside Video and Image feeds.
                </p>
              </div>
              {renderCardSwitch(
                form.nativeEnabled,
                () =>
                  setForm((p) => ({ ...p, nativeEnabled: !p.nativeEnabled })),
                'Enable Native Ads'
              )}
            </div>

            <div>
              <FieldLabel
                htmlFor="ad-native-unit"
                hint={renderUnitBadge(form.nativeAdUnitId)}
              >
                nativeAdUnitId
              </FieldLabel>
              <input
                id="ad-native-unit"
                type="text"
                value={form.nativeAdUnitId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, nativeAdUnitId: e.target.value }))
                }
                placeholder={GOOGLE_TEST_AD_UNITS.nativeAdUnitId}
                className={monoInputClassName}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="native-video-after">
                  Show Native Ad After Every X Video Posts
                </FieldLabel>
                <input
                  id="native-video-after"
                  type="number"
                  min={1}
                  max={100}
                  value={form.nativeVideoAfterPosts}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      nativeVideoAfterPosts: Number(e.target.value),
                    }))
                  }
                  className={`${monoInputClassName} tabular-nums`}
                />
              </div>

              <div>
                <FieldLabel htmlFor="native-image-after">
                  Show Native Ad After Every X Image Posts
                </FieldLabel>
                <input
                  id="native-image-after"
                  type="number"
                  min={1}
                  max={100}
                  value={form.nativeImageAfterPosts}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      nativeImageAfterPosts: Number(e.target.value),
                    }))
                  }
                  className={`${monoInputClassName} tabular-nums`}
                />
              </div>
            </div>
          </section>

          {/* Interstitial Ads Card */}
          <section
            className={`space-y-4 rounded-xl border p-6 transition-colors ${
              form.adsEnabled && form.interstitialEnabled
                ? 'border-[#25252e] bg-[#111114]'
                : 'border-[#1d1d24] bg-[#0e0e12] opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Interstitial Ads
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Full-screen ad shown on post click cadence.
                </p>
              </div>
              {renderCardSwitch(
                form.interstitialEnabled,
                () =>
                  setForm((p) => ({
                    ...p,
                    interstitialEnabled: !p.interstitialEnabled,
                  })),
                'Enable Interstitial Ads'
              )}
            </div>

            <div>
              <FieldLabel
                htmlFor="ad-interstitial-unit"
                hint={renderUnitBadge(form.interstitialAdUnitId)}
              >
                interstitialAdUnitId
              </FieldLabel>
              <input
                id="ad-interstitial-unit"
                type="text"
                value={form.interstitialAdUnitId}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    interstitialAdUnitId: e.target.value,
                  }))
                }
                placeholder={GOOGLE_TEST_AD_UNITS.interstitialAdUnitId}
                className={monoInputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="interstitial-after-clicks">
                Show Interstitial Ad After X Clicks
              </FieldLabel>
              <input
                id="interstitial-after-clicks"
                type="number"
                min={1}
                max={100}
                value={form.interstitialAfterClicks}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    interstitialAfterClicks: Number(e.target.value),
                  }))
                }
                className={`${monoInputClassName} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Which click it shows on (e.g. 1 = first click, 2 = second
                click).
              </p>
            </div>
          </section>

          {/* Rewarded Ads Card */}
          <section
            className={`space-y-4 rounded-xl border p-6 transition-colors ${
              form.adsEnabled && form.rewardedEnabled
                ? 'border-[#25252e] bg-[#111114]'
                : 'border-[#1d1d24] bg-[#0e0e12] opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Rewarded Ads
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Single rewarded ad unit triggered after X clicks.
                </p>
              </div>
              {renderCardSwitch(
                form.rewardedEnabled,
                () =>
                  setForm((p) => ({
                    ...p,
                    rewardedEnabled: !p.rewardedEnabled,
                  })),
                'Enable Rewarded Ads'
              )}
            </div>

            <div>
              <FieldLabel
                htmlFor="ad-rewarded-unit"
                hint={renderUnitBadge(form.rewardedAdUnitId)}
              >
                rewardedAdUnitId
              </FieldLabel>
              <input
                id="ad-rewarded-unit"
                type="text"
                value={form.rewardedAdUnitId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, rewardedAdUnitId: e.target.value }))
                }
                placeholder={GOOGLE_TEST_AD_UNITS.rewardedAdUnitId}
                className={monoInputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="rewarded-after-clicks">
                Show Rewarded Ad After X Clicks
              </FieldLabel>
              <input
                id="rewarded-after-clicks"
                type="number"
                min={1}
                max={100}
                value={form.rewardedAfterClicks}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    rewardedAfterClicks: Number(e.target.value),
                  }))
                }
                className={`${monoInputClassName} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Which click it shows on (e.g. 1 = first click, 2 = second
                click).
              </p>
            </div>

            <ToggleSwitch
              checked={Boolean(form.rewardedPermissionEnabled)}
              onChange={(val) =>
                setForm((p) => ({ ...p, rewardedPermissionEnabled: val }))
              }
              disabled={!form.adsEnabled}
              label="Ask Watch Ad / Not Now Permission"
              description="Show a Watch Ad / Not Now dialog before playing a rewarded ad."
            />
          </section>

          {/* App Open Ads Card */}
          <section
            className={`space-y-4 rounded-xl border p-6 transition-colors ${
              form.adsEnabled && form.appOpenEnabled
                ? 'border-[#25252e] bg-[#111114]'
                : 'border-[#1d1d24] bg-[#0e0e12] opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  App Open Ads
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Displayed on app launch and foreground resume.
                </p>
              </div>
              {renderCardSwitch(
                form.appOpenEnabled,
                () =>
                  setForm((p) => ({
                    ...p,
                    appOpenEnabled: !p.appOpenEnabled,
                  })),
                'Enable App Open Ads'
              )}
            </div>

            <div>
              <FieldLabel
                htmlFor="ad-appopen-unit"
                hint={renderUnitBadge(form.appOpenAdUnitId)}
              >
                appOpenAdUnitId
              </FieldLabel>
              <input
                id="ad-appopen-unit"
                type="text"
                value={form.appOpenAdUnitId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, appOpenAdUnitId: e.target.value }))
                }
                placeholder={GOOGLE_TEST_AD_UNITS.appOpenAdUnitId}
                className={monoInputClassName}
              />
            </div>
          </section>
        </div>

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
            <span>{saving ? 'Saving...' : 'Save Ads'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
