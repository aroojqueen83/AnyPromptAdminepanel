import type {
  AdsSettings,
  AppSettings,
  AppUpdateSettings,
  AutoNotifyRecentPost,
  AutoNotifySettings,
  CategoryItem,
  DriveStorageSettings,
  FirebaseConfigState,
  NotificationItem,
  PaginationSettings,
  PostItem,
  StudioInfoSettings,
} from '../types';

export const DEFAULT_DRIVE_STORAGE_SETTINGS: DriveStorageSettings = {
  folderName: 'AnyPrompt Media',
  rootFolderId: '',
  imagesFolderId: '',
  videosFolderId: '',
  updatedAt: '',
};

export const LIVE_FIREBASE_CONFIG: FirebaseConfigState = {
  apiKey: 'AIzaSyDb_4hqfeZ-Spwiwt7iHskDnSvpccDoxAg',
  authDomain: 'anyprompt-ee80d.firebaseapp.com',
  projectId: 'anyprompt-ee80d',
  storageBucket: 'anyprompt-ee80d.firebasestorage.app',
  messagingSenderId: '216579264399',
  appId: '1:216579264399:web:06a0e9d7225974b17105fa',
  measurementId: 'G-HSY808DRDE',
};

export function getDefaultToolName(toolOrAiType: string): string {
  const key = toolOrAiType.trim().toLowerCase();
  if (key === 'flow') return 'Try in Flow';
  if (key === 'gemini') return 'Try in Gemini';
  if (key === 'chatgpt') return 'Try in ChatGPT';
  if (key === 'nano_banana' || key === 'nano banana') return 'Try in Nano Banana';
  return '';
}

export function getDefaultToolUrl(toolOrAiType: string): string {
  const key = toolOrAiType.trim().toLowerCase();
  if (key === 'flow') return 'https://labs.google/flow';
  if (key === 'gemini') return 'https://gemini.google.com';
  if (key === 'chatgpt') return 'https://chatgpt.com';
  if (key === 'nano_banana' || key === 'nano banana') return 'https://gemini.google.com';
  return '';
}

export const GOOGLE_TEST_AD_UNITS = {
  admobAppId: 'ca-app-pub-3940256099942544~3347511713',
  nativeAdUnitId: 'ca-app-pub-3940256099942544/2247696110',
  interstitialAdUnitId: 'ca-app-pub-3940256099942544/1033173712',
  rewardedAdUnitId: 'ca-app-pub-3940256099942544/5224354917',
  appOpenAdUnitId: 'ca-app-pub-3940256099942544/9257395921',
};

export const DEFAULT_ADS_SETTINGS: AdsSettings = {
  adsEnabled: true,
  admobAppId: GOOGLE_TEST_AD_UNITS.admobAppId,
  nativeEnabled: true,
  nativeAdUnitId: GOOGLE_TEST_AD_UNITS.nativeAdUnitId,
  nativeVideoAfterPosts: 2,
  nativeImageAfterPosts: 4,
  interstitialEnabled: true,
  interstitialAdUnitId: GOOGLE_TEST_AD_UNITS.interstitialAdUnitId,
  interstitialAfterClicks: 1,
  rewardedEnabled: true,
  rewardedPermissionEnabled: false,
  rewardedAdUnitId: GOOGLE_TEST_AD_UNITS.rewardedAdUnitId,
  rewardedAfterClicks: 1,
  appOpenEnabled: true,
  appOpenAdUnitId: GOOGLE_TEST_AD_UNITS.appOpenAdUnitId,
};

export const DEFAULT_PAGINATION_SETTINGS: PaginationSettings = {
  showVideoLoadMore: false,
  videoInitialCount: 1000,
  videoLoadMoreCount: 3,
  showImageLoadMore: false,
  imageInitialCount: 1000,
  imageLoadMoreCount: 4,
};

export const DEFAULT_APP_UPDATE_SETTINGS: AppUpdateSettings = {
  updateEnabled: true,
  forceUpdate: false,
  latestVersion: '1.0.0',
  latestVersionCode: 1,
  title: 'Please Update Your App',
  message:
    'A new version of AnyPrompt is available. Please update to continue.',
  link: 'https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  appName: 'AnyPrompt',
  appVersion: '1.0.0',
  minAppVersion: '1.0.0',
  updateUrl: 'https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt',
  maintenanceMode: false,
  maintenanceMessage:
    'We are performing scheduled maintenance. Please check back shortly.',
  forceUpdate: false,

  logoUrl: '',
  splashLogoUrl: '',
  splashTagline: 'Curated AI Video & Image Prompts',
  splashPrefix: 'By',
  splashStudioName: 'AnyPrompt Studio',
  madeByText: 'Made by Arslan Aziz',
  themePrimaryColor: '#FF9A24',
  themeSecondaryColor: '#FF4D00',
  themeBackgroundColor: '#09090B',

  shareAppText: 'Discover curated AI video & image prompts with AnyPrompt!',
  shareAppUrl: 'https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt',
  rateAppUrl: 'https://play.google.com/store/apps/details?id=com.arslanaziz.anyprompt',
  supportEmail: 'support@example.com',

  websiteUrl: 'https://example.com',
  youtubeUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  facebookUrl: '',
  twitterUrl: '',
  telegramUrl: '',
  whatsappUrl: '',

  privacyPolicy: {
    title: 'Privacy Policy',
    content:
      'AnyPrompt respects your privacy. This placeholder policy explains how minimal analytics and preferences are handled locally and via Firebase.',
    url: 'https://example.com/privacy-policy',
    lastUpdated: '2026-12-01',
    isActive: true,
  },
  terms: {
    title: 'Terms & Conditions',
    content:
      'By using AnyPrompt, you agree to use the provided AI prompts responsibly and comply with the terms of the respective AI generation platforms.',
    url: 'https://example.com/terms',
    lastUpdated: '2026-12-01',
    isActive: true,
  },
  refundPolicy: {
    title: 'Refund Policy',
    content:
      'In-app purchases and subscriptions are handled directly through Google Play Store refund policies.',
    url: 'https://example.com/refund-policy',
    lastUpdated: '2026-12-01',
    isActive: true,
  },
};

export const DEFAULT_STUDIO_INFO: StudioInfoSettings = {
  screenTitle: 'Studio Info',
  studioName: 'AnyPrompt Studio',
  studioSubtitle: 'Curated AI Video & Image Prompt Engineering',
  badgeText: 'Official Studio',
  isVerified: true,
  logoUrl: '',
  aboutTitle: 'About Our Studio',
  aboutDescription:
    'We craft, test, and refine cinematic video and editorial image prompts so creators can generate reliable, studio-grade results in seconds.',
  socialSectionTitle: 'Follow Us',
  socialSectionSubtitle: 'Connect with our creator community',
  socialLinks: [
    {
      id: 'soc-youtube',
      platform: 'YouTube',
      subtitle: 'Prompt tutorials & breakdowns',
      url: 'https://youtube.com/@example',
      iconUrl: '',
      isActive: true,
    },
    {
      id: 'soc-instagram',
      platform: 'Instagram',
      subtitle: 'Daily visual prompt drops',
      url: 'https://instagram.com/example',
      iconUrl: '',
      isActive: true,
    },
  ],
  contactSectionTitle: 'Get in Touch',
  contactTitle: 'Need Custom Prompts or Support?',
  contactDescription:
    'Reach out directly for app support, partnerships, or prompt requests.',
  contactButtonText: 'Contact Studio',
  contactType: 'email',
  contactEmail: 'support@example.com',
  contactEmailSubject: 'AnyPrompt Inquiry',
  contactPhone: '',
  contactWhatsappMessage: 'Hi! I have a question about AnyPrompt.',
  contactUrl: 'https://example.com/contact',
};

export const DEFAULT_CATEGORIES: CategoryItem[] = [];

export const DEFAULT_POSTS: PostItem[] = [];

export const DEFAULT_NOTIFICATIONS: NotificationItem[] = [];

export const DEFAULT_AUTO_NOTIFY_SETTINGS: AutoNotifySettings = {
  autoNotifyEnabled: true,
  autoNotifyEveryPosts: 10,
  autoNotifyTitleTemplate: '{count} New Prompt Added!',
  autoNotifyBodyTemplate: '{title} is now live on AnyPrompt. Tap to view.',
  autoNotifyCounter: 0,
  lastAutoNotifyAt: '',
  recentAutoPosts: [],
};

export function formatAutoNotifyText(
  template: string,
  count: number,
  title: string
): string {
  return template
    .replace(/\{count\}/g, String(count))
    .replace(/\{title\}/g, title);
}

export function formatAutoNotifyBodyWithBatch(
  template: string,
  count: number,
  batchPosts: AutoNotifyRecentPost[],
  fallbackTitle: string,
  fallbackSnippet = ''
): string {
  const titles = batchPosts.map((p) => p.title.trim()).filter(Boolean);
  const titleSummary =
    titles.length > 0
      ? titles.slice(0, 3).join(', ') +
        (titles.length > 3 ? ` +${titles.length - 3} more` : '')
      : fallbackTitle;

  const base = formatAutoNotifyText(template, count, titleSummary).trim();
  const snippet =
    (batchPosts[batchPosts.length - 1]?.promptSnippet || fallbackSnippet).trim();

  if (!snippet) {
    return base;
  }
  const truncated =
    snippet.length > 90 ? `${snippet.slice(0, 90).trimEnd()}...` : snippet;
  return `${base}\n"${truncated}"`;
}
