import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  ChevronRight,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  StudioContactType,
  StudioInfoSettings,
  StudioSocialLink,
} from '../types';
import { DEFAULT_STUDIO_INFO } from '../data/defaults';
import { MediaThumb } from './MediaThumb';
import {
  FieldLabel,
  ToggleSwitch,
  inputClassName,
  monoInputClassName,
} from './ui';

export function StudioInfoView({
  studio,
  madeByText = 'Made by Arslan Aziz',
  onSave,
}: {
  studio: StudioInfoSettings;
  madeByText?: string;
  onSave: (next: StudioInfoSettings) => Promise<void>;
}) {
  const [form, setForm] = useState<StudioInfoSettings>(studio);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(studio);
  }, [studio]);

  const addSocialLink = () => {
    const newItem: StudioSocialLink = {
      id: `soc-${Date.now()}`,
      platform: 'New Platform',
      subtitle: '',
      url: 'https://',
      iconUrl: '',
      isActive: true,
    };
    setForm((prev) => ({
      ...prev,
      socialLinks: [...prev.socialLinks, newItem],
    }));
  };

  const updateSocialLink = (
    index: number,
    patch: Partial<StudioSocialLink>
  ) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((item, idx) =>
        idx === index ? { ...item, ...patch } : item
      ),
    }));
  };

  const moveSocialLink = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= form.socialLinks.length) return;
    setForm((prev) => {
      const next = [...prev.socialLinks];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, socialLinks: next };
    });
  };

  const removeSocialLink = (index: number) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, idx) => idx !== index),
    }));
  };

  const handleReset = () => {
    setForm({
      ...DEFAULT_STUDIO_INFO,
      socialLinks: DEFAULT_STUDIO_INFO.socialLinks.map((s) => ({ ...s })),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Studio Info
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Configure the Studio &amp; Creator page stored in{' '}
            <span className="font-mono text-xs text-zinc-300">
              settings/studio
            </span>{' '}
            (merge). <span className="font-mono text-xs text-zinc-300">logoUrl</span>{' '}
            also updates the Settings &ldquo;Made by&rdquo; card automatically.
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

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identity */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] p-6">
          <h2 className="text-sm font-semibold text-white">
            Studio Header & Identity
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <FieldLabel htmlFor="studio-screen-title">screenTitle</FieldLabel>
              <input
                id="studio-screen-title"
                type="text"
                value={form.screenTitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, screenTitle: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="studio-name">studioName</FieldLabel>
              <input
                id="studio-name"
                type="text"
                value={form.studioName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, studioName: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="studio-subtitle">studioSubtitle</FieldLabel>
              <input
                id="studio-subtitle"
                type="text"
                value={form.studioSubtitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, studioSubtitle: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="studio-badge">badgeText</FieldLabel>
              <input
                id="studio-badge"
                type="text"
                value={form.badgeText}
                onChange={(e) =>
                  setForm((p) => ({ ...p, badgeText: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="studio-logo">logoUrl</FieldLabel>
              <div className="flex items-center gap-3">
                <input
                  id="studio-logo"
                  type="text"
                  value={form.logoUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, logoUrl: e.target.value }))
                  }
                  placeholder="https://.../studio-logo.png"
                  className={monoInputClassName}
                />
                <MediaThumb
                  src={form.logoUrl}
                  alt="Studio logo preview"
                  type="image"
                  className="h-10 w-10"
                />
              </div>
            </div>

            <div className="flex items-end">
              <ToggleSwitch
                checked={form.isVerified}
                onChange={(val) =>
                  setForm((p) => ({ ...p, isVerified: val }))
                }
                label="isVerified"
                description="Show verified badge beside studioName"
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex items-center gap-3 rounded-lg border border-[#23232b] bg-[#0e0e12] px-4 py-3">
              <MediaThumb
                src={form.logoUrl}
                alt={form.studioName || 'Studio'}
                type="image"
                className="h-11 w-11"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <span className="truncate">
                    {form.studioName || 'Studio Name'}
                  </span>
                  {form.isVerified && (
                    <BadgeCheck className="h-4 w-4 shrink-0 text-[#ff9a24]" />
                  )}
                </div>
                <div className="truncate text-xs text-zinc-400">
                  {form.studioSubtitle || 'Studio subtitle'}
                  {form.badgeText ? ` · ${form.badgeText}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-lg border border-[#23232b] bg-[#0e0e12] px-4 py-3">
              <MediaThumb
                src={form.logoUrl}
                alt="Settings Made by icon preview"
                type="image"
                className="h-10 w-10"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Settings &ldquo;Made by&rdquo; Card
                </div>
                <div className="truncate text-xs font-semibold text-white">
                  {madeByText || 'Made by Arslan Aziz'}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
            </div>
          </div>
        </section>

        {/* About */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] p-6">
          <h2 className="text-sm font-semibold text-white">About Section</h2>
          <div className="mt-4 space-y-4">
            <div>
              <FieldLabel htmlFor="studio-about-title">aboutTitle</FieldLabel>
              <input
                id="studio-about-title"
                type="text"
                value={form.aboutTitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, aboutTitle: e.target.value }))
                }
                className={inputClassName}
              />
            </div>
            <div>
              <FieldLabel htmlFor="studio-about-desc">
                aboutDescription
              </FieldLabel>
              <textarea
                id="studio-about-desc"
                rows={3}
                value={form.aboutDescription}
                onChange={(e) =>
                  setForm((p) => ({ ...p, aboutDescription: e.target.value }))
                }
                className={`${inputClassName} resize-y`}
              />
            </div>
          </div>
        </section>

        {/* Social Links */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Social Links ({form.socialLinks.length})
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Ordered list of social cards shown inside the Studio Info screen.
              </p>
            </div>
            <button
              type="button"
              onClick={addSocialLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff7a18]/40 bg-[#ff7a18]/10 px-3 py-1.5 text-xs font-medium text-[#ffab52] hover:bg-[#ff7a18]/20"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Social Link
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="soc-sec-title">
                socialSectionTitle
              </FieldLabel>
              <input
                id="soc-sec-title"
                type="text"
                value={form.socialSectionTitle}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    socialSectionTitle: e.target.value,
                  }))
                }
                className={inputClassName}
              />
            </div>
            <div>
              <FieldLabel htmlFor="soc-sec-sub">
                socialSectionSubtitle
              </FieldLabel>
              <input
                id="soc-sec-sub"
                type="text"
                value={form.socialSectionSubtitle}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    socialSectionSubtitle: e.target.value,
                  }))
                }
                className={inputClassName}
              />
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {form.socialLinks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#2b2b34] bg-[#0c0c0f] py-6 text-center text-xs text-zinc-500">
                No social links configured. Click Add Social Link to create one.
              </div>
            ) : (
              form.socialLinks.map((link, index) => (
                <div
                  key={link.id}
                  className="space-y-3 rounded-lg border border-[#25252c] bg-[#15151a] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-zinc-400">
                      #{index + 1} · {link.platform || 'Untitled'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateSocialLink(index, { isActive: !link.isActive })
                        }
                        className={`rounded px-2 py-1 text-[11px] font-medium ${
                          link.isActive
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {link.isActive ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveSocialLink(index, -1)}
                        aria-label="Move social link up"
                        className="rounded border border-[#2a2a33] bg-[#0e0e12] p-1.5 text-zinc-300 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === form.socialLinks.length - 1}
                        onClick={() => moveSocialLink(index, 1)}
                        aria-label="Move social link down"
                        className="rounded border border-[#2a2a33] bg-[#0e0e12] p-1.5 text-zinc-300 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSocialLink(index)}
                        aria-label="Delete social link"
                        className="rounded border border-[#2a2a33] bg-[#0e0e12] p-1.5 text-zinc-400 hover:border-red-500/40 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <FieldLabel htmlFor={`soc-plat-${link.id}`}>
                        platform
                      </FieldLabel>
                      <input
                        id={`soc-plat-${link.id}`}
                        type="text"
                        value={link.platform}
                        onChange={(e) =>
                          updateSocialLink(index, { platform: e.target.value })
                        }
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`soc-sub-${link.id}`}>
                        subtitle
                      </FieldLabel>
                      <input
                        id={`soc-sub-${link.id}`}
                        type="text"
                        value={link.subtitle}
                        onChange={(e) =>
                          updateSocialLink(index, { subtitle: e.target.value })
                        }
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`soc-url-${link.id}`}>
                        url
                      </FieldLabel>
                      <input
                        id={`soc-url-${link.id}`}
                        type="text"
                        value={link.url}
                        onChange={(e) =>
                          updateSocialLink(index, { url: e.target.value })
                        }
                        className={monoInputClassName}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`soc-icon-${link.id}`}>
                        iconUrl
                      </FieldLabel>
                      <input
                        id={`soc-icon-${link.id}`}
                        type="text"
                        value={link.iconUrl}
                        onChange={(e) =>
                          updateSocialLink(index, { iconUrl: e.target.value })
                        }
                        placeholder="https://.../icon.png"
                        className={monoInputClassName}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Contact Section */}
        <section className="rounded-xl border border-[#222229] bg-[#111114] p-6">
          <h2 className="text-sm font-semibold text-white">Contact Section</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <FieldLabel htmlFor="contact-sec-title">
                contactSectionTitle
              </FieldLabel>
              <input
                id="contact-sec-title"
                type="text"
                value={form.contactSectionTitle}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    contactSectionTitle: e.target.value,
                  }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="contact-title">contactTitle</FieldLabel>
              <input
                id="contact-title"
                type="text"
                value={form.contactTitle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactTitle: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div className="md:col-span-2">
              <FieldLabel htmlFor="contact-desc">contactDescription</FieldLabel>
              <textarea
                id="contact-desc"
                rows={2}
                value={form.contactDescription}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    contactDescription: e.target.value,
                  }))
                }
                className={`${inputClassName} resize-y`}
              />
            </div>

            <div>
              <FieldLabel htmlFor="contact-btn">contactButtonText</FieldLabel>
              <input
                id="contact-btn"
                type="text"
                value={form.contactButtonText}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactButtonText: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="contact-type">contactType</FieldLabel>
              <select
                id="contact-type"
                value={form.contactType}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    contactType: e.target.value as StudioContactType,
                  }))
                }
                className={inputClassName}
              >
                <option value="whatsapp">whatsapp</option>
                <option value="email">email</option>
                <option value="phone">phone</option>
                <option value="url">url</option>
              </select>
            </div>

            <div>
              <FieldLabel htmlFor="contact-email">contactEmail</FieldLabel>
              <input
                id="contact-email"
                type="email"
                value={form.contactEmail}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactEmail: e.target.value }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="contact-email-sub">
                contactEmailSubject
              </FieldLabel>
              <input
                id="contact-email-sub"
                type="text"
                value={form.contactEmailSubject}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    contactEmailSubject: e.target.value,
                  }))
                }
                className={inputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="contact-phone">contactPhone</FieldLabel>
              <input
                id="contact-phone"
                type="text"
                value={form.contactPhone}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactPhone: e.target.value }))
                }
                placeholder="+1 555 0100"
                className={monoInputClassName}
              />
            </div>

            <div>
              <FieldLabel htmlFor="contact-url">contactUrl</FieldLabel>
              <input
                id="contact-url"
                type="text"
                value={form.contactUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, contactUrl: e.target.value }))
                }
                className={monoInputClassName}
              />
            </div>

            <div className="md:col-span-2">
              <FieldLabel htmlFor="contact-wa-msg">
                contactWhatsappMessage
              </FieldLabel>
              <input
                id="contact-wa-msg"
                type="text"
                value={form.contactWhatsappMessage}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    contactWhatsappMessage: e.target.value,
                  }))
                }
                className={inputClassName}
              />
            </div>
          </div>
        </section>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg border border-[#2c2c35] px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-[#1c1c23] hover:text-white"
          >
            Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving}
            className="orange-gradient orange-gradient-hover inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Studio Info'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
