import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  deleteField,
  writeBatch,
  serverTimestamp,
  onSnapshot,
  type Firestore,
} from 'firebase/firestore';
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
import {
  DEFAULT_ADS_SETTINGS,
  DEFAULT_APP_SETTINGS,
  DEFAULT_APP_UPDATE_SETTINGS,
  DEFAULT_AUTO_NOTIFY_SETTINGS,
  DEFAULT_DRIVE_STORAGE_SETTINGS,
  DEFAULT_PAGINATION_SETTINGS,
  DEFAULT_STUDIO_INFO,
  LIVE_FIREBASE_CONFIG,
  formatAutoNotifyBodyWithBatch,
  formatAutoNotifyText,
  getDefaultToolName,
  getDefaultToolUrl,
} from '../data/defaults';

const STORAGE_KEYS = {
  firebaseConfig: 'prompt_app_firebase_config',
  posts: 'prompt_app_demo_posts',
  categories: 'prompt_app_demo_categories',
  ads: 'prompt_app_demo_ads',
  pagination: 'prompt_app_demo_pagination',
  appSettings: 'prompt_app_demo_app_settings',
  appUpdate: 'prompt_app_demo_app_update',
  studio: 'prompt_app_demo_studio',
  notifications: 'prompt_app_demo_notifications',
  autoNotify: 'prompt_app_demo_auto_notify',
  driveStorage: 'prompt_app_demo_drive_storage',
};

let firebaseAppInstance: FirebaseApp | null = null;
let firestoreInstance: Firestore | null = null;
let activeConfigKey = '';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function isConfigPlaceholder(config: Partial<FirebaseConfigState>): boolean {
  const values = [
    config.apiKey,
    config.authDomain,
    config.projectId,
    config.storageBucket,
    config.messagingSenderId,
    config.appId,
  ];
  return values.some(
    (v) => !v || !v.trim() || v.trim().toUpperCase().includes('YOUR_')
  );
}

export function loadFirebaseConfig(): FirebaseConfigState {
  const stored = readJson<Partial<FirebaseConfigState>>(
    STORAGE_KEYS.firebaseConfig,
    LIVE_FIREBASE_CONFIG
  );
  // Upgrade any previous placeholder config automatically to live AnyPrompt config
  if (isConfigPlaceholder(stored)) {
    writeJson(STORAGE_KEYS.firebaseConfig, LIVE_FIREBASE_CONFIG);
    return { ...LIVE_FIREBASE_CONFIG };
  }
  return {
    ...LIVE_FIREBASE_CONFIG,
    ...stored,
  };
}

export function saveFirebaseConfigToStorage(config: FirebaseConfigState): void {
  writeJson(STORAGE_KEYS.firebaseConfig, config);
}

export async function disconnectFirebase(): Promise<void> {
  firestoreInstance = null;
  activeConfigKey = '';
  if (firebaseAppInstance) {
    try {
      await deleteApp(firebaseAppInstance);
    } catch {
      // Ignore cleanup errors
    }
    firebaseAppInstance = null;
  }
}

export async function getFirestoreDb(
  config: FirebaseConfigState
): Promise<Firestore> {
  if (isConfigPlaceholder(config)) {
    throw new Error('Firebase config is incomplete.');
  }

  const serialized = JSON.stringify(config);
  if (firestoreInstance && activeConfigKey === serialized) {
    return firestoreInstance;
  }

  await disconnectFirebase();
  const app = initializeApp(config, 'anyprompt-admin');
  const db = getFirestore(app);
  firebaseAppInstance = app;
  firestoreInstance = db;
  activeConfigKey = serialized;
  return db;
}

export async function testFirestoreConnection(
  config: FirebaseConfigState
): Promise<void> {
  const db = await getFirestoreDb(config);
  await getDoc(doc(db, 'settings', 'app'));
}

export interface LoadedAdminData {
  posts: PostItem[];
  categories: CategoryItem[];
  ads: AdsSettings;
  pagination: PaginationSettings;
  appSettings: AppSettings;
  appUpdate: AppUpdateSettings;
  studio: StudioInfoSettings;
  notifications: NotificationItem[];
  autoNotify: AutoNotifySettings;
  driveStorage: DriveStorageSettings;
  mode: 'connected' | 'error';
  seededDocsCount: number;
}

function toBaseCategoryId(id: string): string {
  return String(id ?? '')
    .trim()
    .replace(/_(video|photo)$/i, '');
}

function normalizePostCategories(raw: {
  categoryId?: string;
  categoryName?: string;
  categoryIds?: unknown;
  categoryNames?: unknown;
}): {
  categoryId: string;
  categoryName: string;
  categoryIds: string[];
  categoryNames: string[];
} {
  const rawIds = Array.isArray(raw.categoryIds)
    ? raw.categoryIds.map((id) => toBaseCategoryId(String(id)))
    : [];
  const rawNames = Array.isArray(raw.categoryNames)
    ? raw.categoryNames.map((n) => String(n ?? '').trim())
    : [];

  const paired: Array<{ id: string; name: string }> = [];
  const seen = new Set<string>();

  if (rawIds.length > 0) {
    rawIds.forEach((id, idx) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      const matchedName =
        rawNames[idx] ||
        (idx === 0 && raw.categoryName ? String(raw.categoryName).trim() : '');
      paired.push({ id, name: matchedName });
    });
  } else if (raw.categoryId) {
    const legacyId = toBaseCategoryId(String(raw.categoryId));
    if (legacyId) {
      paired.push({
        id: legacyId,
        name: raw.categoryName ? String(raw.categoryName).trim() : '',
      });
    }
  }

  const categoryIds = paired.map((p) => p.id);
  const categoryNames = paired.map((p) => p.name);

  return {
    categoryId: categoryIds[0] || '',
    categoryName: categoryNames[0] || '',
    categoryIds,
    categoryNames,
  };
}

function normalizePost(raw: Partial<PostItem>, index = 0): PostItem {
  const now = new Date().toISOString();
  const normalizedType =
    raw.type === 'video' ? 'video' : raw.type === 'photo' ? 'image' : 'image';
  const toolLower = (raw.tool ?? 'other').toString().toLowerCase();
  const derivedAiTool =
    raw.aiToolType ??
    (toolLower === 'chatgpt'
      ? 'chatgpt'
      : toolLower === 'gemini'
        ? 'gemini'
        : toolLower === 'nano banana' || toolLower === 'nano_banana'
          ? 'nano_banana'
          : toolLower === 'flow'
            ? 'flow'
            : 'other');

  const resolvedTool = raw.tool ?? 'Flow';
  const resolvedStep1Tool = raw.step1Tool ?? 'gemini';
  const resolvedStep2Tool = raw.step2Tool ?? 'flow';

  const normalizedCats = normalizePostCategories(raw);

  return {
    id: raw.id || `post-${Date.now()}-${index}`,
    type: normalizedType,
    title: raw.title ?? '',
    description: raw.description ?? '',
    prompt: raw.prompt ?? '',
    categoryId: normalizedCats.categoryId,
    categoryName: normalizedCats.categoryName,
    categoryIds: normalizedCats.categoryIds,
    categoryNames: normalizedCats.categoryNames,
    tool: resolvedTool,
    aiToolType: derivedAiTool,
    toolName:
      raw.toolName !== undefined
        ? raw.toolName
        : getDefaultToolName(resolvedTool || derivedAiTool),
    toolUrl:
      raw.toolUrl !== undefined
        ? raw.toolUrl
        : getDefaultToolUrl(resolvedTool || derivedAiTool),
    workflowType: raw.workflowType === '2-step' ? '2-step' : 'single',
    thumbnailUrl: raw.thumbnailUrl || raw.thumbUrl || '',
    imageUrl: raw.imageUrl || (normalizedType === 'image' ? raw.thumbUrl || '' : ''),
    videoUrl: raw.videoUrl ?? '',
    referenceImageUrl: raw.referenceImageUrl ?? '',
    referenceVideoUrl: raw.referenceVideoUrl ?? '',
    referenceThumbnailUrl:
      raw.referenceThumbnailUrl || raw.referenceVideoThumbnail || '',
    thumbUrl: raw.thumbUrl || raw.thumbnailUrl || raw.imageUrl || '',
    referenceVideoThumbnail:
      raw.referenceVideoThumbnail || raw.referenceThumbnailUrl || '',
    adminPanelSource: raw.adminPanelSource || 'anyprompt_admin_panel_v2',
    videoFileName: raw.videoFileName ?? '',
    videoSize: raw.videoSize ?? '',
    videoDuration: raw.videoDuration ?? '',
    videoResolution: raw.videoResolution ?? '',
    videoMimeType: raw.videoMimeType ?? '',
    videoBitrate: raw.videoBitrate ?? '',
    thumbnailFileName: raw.thumbnailFileName ?? '',
    thumbnailSize: raw.thumbnailSize ?? '',
    thumbnailMimeType: raw.thumbnailMimeType ?? '',
    views: Number(raw.views ?? 0),
    likes: Number(raw.likes ?? 0),
    shares: Number(raw.shares ?? 0),
    favorites: Number(raw.favorites ?? 0),
    copies: Number(raw.copies ?? 0),
    generations: Number(raw.generations ?? 0),
    downloads: Number(raw.downloads ?? 0),
    step1Title: raw.step1Title ?? '',
    step1Description: raw.step1Description ?? '',
    step1Prompt: raw.step1Prompt ?? '',
    step1ButtonText: raw.step1ButtonText ?? '',
    step1Tool: resolvedStep1Tool,
    step1ToolName:
      raw.step1ToolName !== undefined
        ? raw.step1ToolName
        : getDefaultToolName(resolvedStep1Tool),
    step1ToolUrl:
      raw.step1ToolUrl !== undefined
        ? raw.step1ToolUrl
        : getDefaultToolUrl(resolvedStep1Tool),
    step1RequiresImage: Boolean(raw.step1RequiresImage),
    step1ImageUrl: raw.step1ImageUrl ?? '',
    step2Title: raw.step2Title ?? '',
    step2Description: raw.step2Description ?? '',
    step2Prompt: raw.step2Prompt ?? '',
    step2ButtonText: raw.step2ButtonText ?? '',
    step2Tool: resolvedStep2Tool,
    step2ToolName:
      raw.step2ToolName !== undefined
        ? raw.step2ToolName
        : getDefaultToolName(resolvedStep2Tool),
    step2ToolUrl:
      raw.step2ToolUrl !== undefined
        ? raw.step2ToolUrl
        : getDefaultToolUrl(resolvedStep2Tool),
    step2RequiresImage: Boolean(raw.step2RequiresImage),
    step2ImageUrl: raw.step2ImageUrl ?? '',
    completionTitle: raw.completionTitle ?? '',
    completionMessage: raw.completionMessage ?? '',
    isFeatured: Boolean(raw.isFeatured),
    ...(raw.featuredOrder !== undefined &&
    raw.featuredOrder !== null &&
    String(raw.featuredOrder) !== '' &&
    Number.isFinite(Number(raw.featuredOrder))
      ? { featuredOrder: Number(raw.featuredOrder) }
      : {}),
    isTrending: Boolean(raw.isTrending),
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    sortOrder: Number(raw.sortOrder ?? index + 1),
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  };
}

function normalizeCategory(raw: Partial<CategoryItem>, index = 0): CategoryItem {
  const now = new Date().toISOString();
  const rawType = raw.type as string | undefined;
  const normalizedType =
    rawType === 'video'
      ? 'video'
      : rawType === 'photo' || rawType === 'image'
        ? 'image'
        : 'both';
  return {
    id: raw.id || `cat-${Date.now()}-${index}`,
    name: raw.name ?? '',
    type: normalizedType,
    iconUrl: raw.iconUrl ?? '',
    colorHex: raw.colorHex || '#FF7A18',
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    sortOrder: Number(raw.sortOrder ?? index + 1),
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  };
}

function toIsoString(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val instanceof Date) return val.toISOString();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'seconds' in val &&
    typeof (val as { seconds: number }).seconds === 'number'
  ) {
    return new Date(
      (val as { seconds: number }).seconds * 1000
    ).toISOString();
  }
  return '';
}

function normalizeNotification(
  raw: Partial<
    Omit<NotificationItem, 'createdAt' | 'sentAt'> & {
      type?: NotificationItem['notificationType'];
      targetType?: string;
      createdAt?: unknown;
      sentAt?: unknown;
    }
  >,
  index = 0
): NotificationItem {
  const rawTarget = raw.targetScreen || raw.targetType || 'home';
  const validScreen =
    rawTarget === 'home' ||
    rawTarget === 'video' ||
    rawTarget === 'image' ||
    rawTarget === 'post' ||
    rawTarget === 'category' ||
    rawTarget === 'url' ||
    rawTarget === 'none'
      ? rawTarget
      : 'home';

  const nowIso = new Date().toISOString();
  const resolvedSentAt = toIsoString(raw.sentAt) || toIsoString(raw.createdAt) || nowIso;
  const resolvedCreatedAt = toIsoString(raw.createdAt) || resolvedSentAt;

  return {
    id: raw.id || `notif-${Date.now()}-${index}`,
    title: raw.title ?? '',
    body: raw.body ?? '',
    imageUrl: raw.imageUrl ?? '',
    notificationType: raw.type ?? raw.notificationType ?? 'announcement',
    targetScreen: validScreen,
    targetId: raw.targetId ?? '',
    actionUrl: raw.actionUrl ?? '',
    priority: raw.priority === 'high' ? 'high' : 'normal',
    isScheduled: Boolean(raw.isScheduled),
    scheduledAt: raw.scheduledAt ?? '',
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    source: raw.source === 'auto' ? 'auto' : 'manual',
    createdAt: resolvedCreatedAt,
    sentAt: resolvedSentAt,
    status:
      raw.status === 'sent' ||
      raw.status === 'scheduled' ||
      raw.status === 'queued' ||
      raw.status === 'pending'
        ? raw.status
        : 'queued',
    postType: raw.postType ? String(raw.postType) : '',
    fcmStatus:
      raw.fcmStatus === 'sent' || raw.fcmStatus === 'failed'
        ? raw.fcmStatus
        : undefined,
    fcmMessageId: raw.fcmMessageId ? String(raw.fcmMessageId) : undefined,
    fcmError: raw.fcmError ? String(raw.fcmError) : undefined,
  };
}

function buildNotificationFirestorePayload(notification: NotificationItem) {
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    imageUrl: notification.imageUrl,
    type: notification.notificationType,
    source: notification.source ?? 'manual',
    targetScreen: notification.targetScreen,
    targetId: notification.targetId,
    actionUrl: notification.actionUrl,
    priority: notification.priority,
    isScheduled: notification.isScheduled,
    scheduledAt: notification.scheduledAt,
    isActive: notification.isActive,
    status: notification.status,
    ...(notification.postType ? { postType: notification.postType } : {}),
    createdAt: serverTimestamp(),
    sentAt: serverTimestamp(),
  };
}

function normalizeAppSettings(
  raw?: (Partial<AppSettings> & {
    privacyPolicyUrl?: string;
    termsUrl?: string;
    shareText?: string;
    shareUrl?: string;
  }) | null
): AppSettings {
  const r = raw ?? {};
  const hasPrivacyUrlField =
    r.privacyPolicy?.url !== undefined || r.privacyPolicyUrl !== undefined;
  const resolvedPrivacyUrl = hasPrivacyUrlField
    ? String(r.privacyPolicy?.url || r.privacyPolicyUrl || '')
    : DEFAULT_APP_SETTINGS.privacyPolicy.url;

  return {
    ...DEFAULT_APP_SETTINGS,
    ...r,
    appName:
      r.appName !== undefined
        ? String(r.appName)
        : DEFAULT_APP_SETTINGS.appName,
    splashLogoUrl:
      r.splashLogoUrl !== undefined
        ? String(r.splashLogoUrl)
        : DEFAULT_APP_SETTINGS.splashLogoUrl,
    splashTagline:
      r.splashTagline !== undefined
        ? String(r.splashTagline)
        : DEFAULT_APP_SETTINGS.splashTagline,
    madeByText: r.madeByText ?? DEFAULT_APP_SETTINGS.madeByText,
    rateAppUrl:
      r.rateAppUrl !== undefined
        ? String(r.rateAppUrl)
        : DEFAULT_APP_SETTINGS.rateAppUrl,
    shareAppText:
      r.shareAppText !== undefined
        ? String(r.shareAppText)
        : r.shareText !== undefined
          ? String(r.shareText)
          : DEFAULT_APP_SETTINGS.shareAppText,
    shareAppUrl:
      r.shareAppUrl !== undefined
        ? String(r.shareAppUrl)
        : r.shareUrl !== undefined
          ? String(r.shareUrl)
          : DEFAULT_APP_SETTINGS.shareAppUrl,
    privacyPolicy: {
      title:
        r.privacyPolicy?.title !== undefined
          ? String(r.privacyPolicy.title)
          : DEFAULT_APP_SETTINGS.privacyPolicy.title,
      content:
        r.privacyPolicy?.content !== undefined
          ? String(r.privacyPolicy.content)
          : DEFAULT_APP_SETTINGS.privacyPolicy.content,
      url: resolvedPrivacyUrl,
      lastUpdated:
        r.privacyPolicy?.lastUpdated !== undefined
          ? String(r.privacyPolicy.lastUpdated)
          : DEFAULT_APP_SETTINGS.privacyPolicy.lastUpdated,
      isActive:
        r.privacyPolicy?.isActive !== undefined
          ? Boolean(r.privacyPolicy.isActive)
          : DEFAULT_APP_SETTINGS.privacyPolicy.isActive,
    },
    terms: {
      ...DEFAULT_APP_SETTINGS.terms,
      ...(r.terms ?? {}),
      url: r.terms?.url ?? r.termsUrl ?? DEFAULT_APP_SETTINGS.terms.url,
    },
    refundPolicy: {
      ...DEFAULT_APP_SETTINGS.refundPolicy,
      ...(r.refundPolicy ?? {}),
    },
  };
}

function normalizeAppUpdateSettings(
  raw?:
    | (Partial<AppUpdateSettings> & {
        updateTitle?: string;
        updateMessage?: string;
        updateLink?: string;
      })
    | null
): AppUpdateSettings {
  const r = raw ?? {};
  const rawTitle = r.title !== undefined ? r.title : r.updateTitle;
  const rawMessage = r.message !== undefined ? r.message : r.updateMessage;
  const rawLink = r.link !== undefined ? r.link : r.updateLink;
  const parsedCode = Math.trunc(
    Number(
      r.latestVersionCode ?? DEFAULT_APP_UPDATE_SETTINGS.latestVersionCode
    )
  );
  return {
    updateEnabled:
      r.updateEnabled !== undefined
        ? Boolean(r.updateEnabled)
        : DEFAULT_APP_UPDATE_SETTINGS.updateEnabled,
    forceUpdate:
      r.forceUpdate !== undefined
        ? Boolean(r.forceUpdate)
        : DEFAULT_APP_UPDATE_SETTINGS.forceUpdate,
    latestVersion:
      r.latestVersion !== undefined
        ? String(r.latestVersion)
        : DEFAULT_APP_UPDATE_SETTINGS.latestVersion,
    latestVersionCode:
      Number.isFinite(parsedCode) && parsedCode >= 1
        ? parsedCode
        : DEFAULT_APP_UPDATE_SETTINGS.latestVersionCode,
    title:
      rawTitle !== undefined
        ? String(rawTitle)
        : DEFAULT_APP_UPDATE_SETTINGS.title,
    message:
      rawMessage !== undefined
        ? String(rawMessage)
        : DEFAULT_APP_UPDATE_SETTINGS.message,
    link:
      rawLink !== undefined
        ? String(rawLink)
        : DEFAULT_APP_UPDATE_SETTINGS.link,
  };
}

function normalizeStudioSettings(
  raw?: Partial<StudioInfoSettings> | null
): StudioInfoSettings {
  const r = raw ?? {};
  return {
    ...DEFAULT_STUDIO_INFO,
    ...r,
    socialLinks: Array.isArray(r.socialLinks)
      ? r.socialLinks
      : DEFAULT_STUDIO_INFO.socialLinks,
  };
}

function buildAppSettingsPayload(settings: AppSettings) {
  return {
    ...settings,
    privacyPolicyUrl: settings.privacyPolicy.url,
    termsUrl: settings.terms.url,
    shareText: settings.shareAppText,
    shareUrl: settings.shareAppUrl,
  };
}

function normalizeAdsSettings(
  raw?: (Partial<AdsSettings> & {
    interstitialFrequency?: number;
    rewardedFrequency?: number;
  }) | null
): AdsSettings {
  const r = raw ?? {};
  return {
    adsEnabled:
      r.adsEnabled !== undefined
        ? Boolean(r.adsEnabled)
        : DEFAULT_ADS_SETTINGS.adsEnabled,
    admobAppId: r.admobAppId || DEFAULT_ADS_SETTINGS.admobAppId,
    nativeEnabled:
      r.nativeEnabled !== undefined
        ? Boolean(r.nativeEnabled)
        : DEFAULT_ADS_SETTINGS.nativeEnabled,
    nativeAdUnitId: r.nativeAdUnitId || DEFAULT_ADS_SETTINGS.nativeAdUnitId,
    nativeVideoAfterPosts: Math.max(
      1,
      Number(
        r.nativeVideoAfterPosts ?? DEFAULT_ADS_SETTINGS.nativeVideoAfterPosts
      ) || DEFAULT_ADS_SETTINGS.nativeVideoAfterPosts
    ),
    nativeImageAfterPosts: Math.max(
      1,
      Number(
        r.nativeImageAfterPosts ?? DEFAULT_ADS_SETTINGS.nativeImageAfterPosts
      ) || DEFAULT_ADS_SETTINGS.nativeImageAfterPosts
    ),
    interstitialEnabled:
      r.interstitialEnabled !== undefined
        ? Boolean(r.interstitialEnabled)
        : DEFAULT_ADS_SETTINGS.interstitialEnabled,
    interstitialAdUnitId:
      r.interstitialAdUnitId || DEFAULT_ADS_SETTINGS.interstitialAdUnitId,
    interstitialAfterClicks: Math.max(
      1,
      Number(
        r.interstitialAfterClicks ??
          r.interstitialFrequency ??
          DEFAULT_ADS_SETTINGS.interstitialAfterClicks
      ) || DEFAULT_ADS_SETTINGS.interstitialAfterClicks
    ),
    rewardedEnabled:
      r.rewardedEnabled !== undefined
        ? Boolean(r.rewardedEnabled)
        : DEFAULT_ADS_SETTINGS.rewardedEnabled,
    rewardedPermissionEnabled:
      r.rewardedPermissionEnabled !== undefined
        ? Boolean(r.rewardedPermissionEnabled)
        : DEFAULT_ADS_SETTINGS.rewardedPermissionEnabled,
    rewardedAdUnitId:
      r.rewardedAdUnitId || DEFAULT_ADS_SETTINGS.rewardedAdUnitId,
    rewardedAfterClicks: Math.max(
      1,
      Number(
        r.rewardedAfterClicks ??
          r.rewardedFrequency ??
          DEFAULT_ADS_SETTINGS.rewardedAfterClicks
      ) || DEFAULT_ADS_SETTINGS.rewardedAfterClicks
    ),
    appOpenEnabled:
      r.appOpenEnabled !== undefined
        ? Boolean(r.appOpenEnabled)
        : DEFAULT_ADS_SETTINGS.appOpenEnabled,
    appOpenAdUnitId:
      r.appOpenAdUnitId || DEFAULT_ADS_SETTINGS.appOpenAdUnitId,
  };
}

function normalizePaginationSettings(
  raw?: Partial<PaginationSettings> | null
): PaginationSettings {
  const r = raw ?? {};
  return {
    showVideoLoadMore:
      r.showVideoLoadMore !== undefined
        ? Boolean(r.showVideoLoadMore)
        : DEFAULT_PAGINATION_SETTINGS.showVideoLoadMore,
    videoInitialCount: Math.max(
      1,
      Number(
        r.videoInitialCount ?? DEFAULT_PAGINATION_SETTINGS.videoInitialCount
      ) || DEFAULT_PAGINATION_SETTINGS.videoInitialCount
    ),
    videoLoadMoreCount: Math.max(
      1,
      Number(
        r.videoLoadMoreCount ?? DEFAULT_PAGINATION_SETTINGS.videoLoadMoreCount
      ) || DEFAULT_PAGINATION_SETTINGS.videoLoadMoreCount
    ),
    showImageLoadMore:
      r.showImageLoadMore !== undefined
        ? Boolean(r.showImageLoadMore)
        : DEFAULT_PAGINATION_SETTINGS.showImageLoadMore,
    imageInitialCount: Math.max(
      1,
      Number(
        r.imageInitialCount ?? DEFAULT_PAGINATION_SETTINGS.imageInitialCount
      ) || DEFAULT_PAGINATION_SETTINGS.imageInitialCount
    ),
    imageLoadMoreCount: Math.max(
      1,
      Number(
        r.imageLoadMoreCount ?? DEFAULT_PAGINATION_SETTINGS.imageLoadMoreCount
      ) || DEFAULT_PAGINATION_SETTINGS.imageLoadMoreCount
    ),
  };
}

function normalizeAutoNotifySettings(
  raw?: Partial<
    Omit<AutoNotifySettings, 'lastAutoNotifyAt'> & {
      lastAutoNotifyAt?: unknown;
    }
  > | null
): AutoNotifySettings {
  const r = raw ?? {};
  const recentRaw = Array.isArray(r.recentAutoPosts) ? r.recentAutoPosts : [];
  const recentAutoPosts: AutoNotifyRecentPost[] = recentRaw
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      id: String(item.id ?? ''),
      title: String(item.title ?? ''),
      promptSnippet: String(item.promptSnippet ?? ''),
      imageUrl: item.imageUrl ? String(item.imageUrl) : '',
    }))
    .filter((item) => item.id || item.title);

  return {
    autoNotifyEnabled:
      r.autoNotifyEnabled !== undefined
        ? Boolean(r.autoNotifyEnabled)
        : DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyEnabled,
    autoNotifyEveryPosts: Math.max(
      1,
      Number(
        r.autoNotifyEveryPosts ??
          DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyEveryPosts
      ) || DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyEveryPosts
    ),
    autoNotifyTitleTemplate:
      r.autoNotifyTitleTemplate !== undefined
        ? String(r.autoNotifyTitleTemplate)
        : DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyTitleTemplate,
    autoNotifyBodyTemplate:
      r.autoNotifyBodyTemplate !== undefined
        ? String(r.autoNotifyBodyTemplate)
        : DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyBodyTemplate,
    autoNotifyCounter: Math.max(0, Number(r.autoNotifyCounter ?? 0) || 0),
    lastAutoNotifyAt: toIsoString(r.lastAutoNotifyAt),
    recentAutoPosts,
  };
}

function normalizeDriveStorageSettings(
  raw?: Partial<DriveStorageSettings>
): DriveStorageSettings {
  const folderName =
    raw?.folderName !== undefined && String(raw.folderName).trim()
      ? String(raw.folderName).trim()
      : DEFAULT_DRIVE_STORAGE_SETTINGS.folderName;
  return {
    folderName,
    rootFolderId: raw?.rootFolderId ? String(raw.rootFolderId).trim() : '',
    imagesFolderId: raw?.imagesFolderId
      ? String(raw.imagesFolderId).trim()
      : '',
    videosFolderId: raw?.videosFolderId
      ? String(raw.videosFolderId).trim()
      : '',
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : '',
  };
}

function clearStaleDemoLocalCache(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.posts);
    window.localStorage.removeItem(STORAGE_KEYS.categories);
    window.localStorage.removeItem(STORAGE_KEYS.notifications);
  } catch {
    // Ignore storage access errors
  }
}

export function readLocalFallbackBundle(): LoadedAdminData {
  clearStaleDemoLocalCache();
  return {
    posts: [],
    categories: [],
    ads: normalizeAdsSettings(
      readJson<Partial<AdsSettings>>(STORAGE_KEYS.ads, {})
    ),
    pagination: normalizePaginationSettings(
      readJson<Partial<PaginationSettings>>(STORAGE_KEYS.pagination, {})
    ),
    appSettings: normalizeAppSettings(
      readJson<Partial<AppSettings>>(STORAGE_KEYS.appSettings, {})
    ),
    appUpdate: normalizeAppUpdateSettings(
      readJson<Partial<AppUpdateSettings>>(STORAGE_KEYS.appUpdate, {})
    ),
    studio: normalizeStudioSettings(
      readJson<Partial<StudioInfoSettings>>(STORAGE_KEYS.studio, {})
    ),
    notifications: [],
    autoNotify: normalizeAutoNotifySettings(
      readJson<Partial<AutoNotifySettings>>(STORAGE_KEYS.autoNotify, {})
    ),
    driveStorage: normalizeDriveStorageSettings(
      readJson<Partial<DriveStorageSettings>>(STORAGE_KEYS.driveStorage, {})
    ),
    mode: 'error',
    seededDocsCount: 0,
  };
}

export async function loadAllData(
  config: FirebaseConfigState
): Promise<LoadedAdminData> {
  const db = await getFirestoreDb(config);

  const [
    postsSnap,
    catsSnap,
    notifSnap,
    adsSnap,
    paginationSnap,
    appSnap,
    updateSnap,
    studioSnap,
    autoNotifySnap,
    storageSnap,
  ] = await Promise.all([
    getDocs(collection(db, 'posts')),
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'notifications')),
    getDoc(doc(db, 'settings', 'ads')),
    getDoc(doc(db, 'settings', 'pagination')),
    getDoc(doc(db, 'settings', 'app')),
    getDoc(doc(db, 'settings', 'update')),
    getDoc(doc(db, 'settings', 'studio')),
    getDoc(doc(db, 'settings', 'notifications')),
    getDoc(doc(db, 'settings', 'storage')),
  ]);

  const seedWrites: Promise<void>[] = [];
  let seededDocsCount = 0;

  // Never auto-seed sample posts, categories, or notifications on load/refresh.
  // If the user deletes them from Firestore, they must stay deleted.
  const posts: PostItem[] = postsSnap.empty
    ? []
    : postsSnap.docs
        .map((d, i) =>
          normalizePost({ ...(d.data() as Partial<PostItem>), id: d.id }, i)
        )
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const categories: CategoryItem[] = catsSnap.empty
    ? []
    : catsSnap.docs
        .map((d, i) =>
          normalizeCategory(
            { ...(d.data() as Partial<CategoryItem>), id: d.id },
            i
          )
        )
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const notifications: NotificationItem[] = notifSnap.empty
    ? []
    : notifSnap.docs
        .map((d, i) =>
          normalizeNotification(
            { ...(d.data() as Record<string, unknown>), id: d.id },
            i
          )
        )
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt));

  let ads: AdsSettings;
  if (!adsSnap.exists()) {
    ads = normalizeAdsSettings(DEFAULT_ADS_SETTINGS);
    seedWrites.push(setDoc(doc(db, 'settings', 'ads'), ads, { merge: true }));
    seededDocsCount += 1;
  } else {
    ads = normalizeAdsSettings(adsSnap.data() as Partial<AdsSettings>);
  }

  let pagination: PaginationSettings;
  if (!paginationSnap.exists()) {
    pagination = normalizePaginationSettings(DEFAULT_PAGINATION_SETTINGS);
    seedWrites.push(
      setDoc(doc(db, 'settings', 'pagination'), pagination, { merge: true })
    );
    seededDocsCount += 1;
  } else {
    pagination = normalizePaginationSettings(
      paginationSnap.data() as Partial<PaginationSettings>
    );
  }

  let appSettings: AppSettings;
  if (!appSnap.exists()) {
    appSettings = normalizeAppSettings(DEFAULT_APP_SETTINGS);
    seedWrites.push(
      setDoc(doc(db, 'settings', 'app'), buildAppSettingsPayload(appSettings))
    );
    seededDocsCount += 1;
  } else {
    appSettings = normalizeAppSettings(appSnap.data() as Partial<AppSettings>);
  }

  let appUpdate: AppUpdateSettings;
  if (!updateSnap.exists()) {
    appUpdate = normalizeAppUpdateSettings(DEFAULT_APP_UPDATE_SETTINGS);
    seedWrites.push(
      setDoc(doc(db, 'settings', 'update'), appUpdate, { merge: true })
    );
    seededDocsCount += 1;
  } else {
    appUpdate = normalizeAppUpdateSettings(
      updateSnap.data() as Partial<AppUpdateSettings>
    );
  }

  let studio: StudioInfoSettings;
  if (!studioSnap.exists()) {
    studio = normalizeStudioSettings(DEFAULT_STUDIO_INFO);
    seedWrites.push(setDoc(doc(db, 'settings', 'studio'), studio));
    seededDocsCount += 1;
  } else {
    studio = normalizeStudioSettings(
      studioSnap.data() as Partial<StudioInfoSettings>
    );
  }

  let autoNotify: AutoNotifySettings;
  if (!autoNotifySnap.exists()) {
    autoNotify = normalizeAutoNotifySettings(DEFAULT_AUTO_NOTIFY_SETTINGS);
    seedWrites.push(
      setDoc(
        doc(db, 'settings', 'notifications'),
        {
          autoNotifyEnabled: autoNotify.autoNotifyEnabled,
          autoNotifyEveryPosts: autoNotify.autoNotifyEveryPosts,
          autoNotifyTitleTemplate: autoNotify.autoNotifyTitleTemplate,
          autoNotifyBodyTemplate: autoNotify.autoNotifyBodyTemplate,
          autoNotifyCounter: autoNotify.autoNotifyCounter,
          recentAutoPosts: [],
          lastAutoNotifyAt: '',
        },
        { merge: true }
      )
    );
    seededDocsCount += 1;
  } else {
    autoNotify = normalizeAutoNotifySettings(
      autoNotifySnap.data() as Record<string, unknown>
    );
  }

  const driveStorage: DriveStorageSettings = storageSnap.exists()
    ? normalizeDriveStorageSettings(
        storageSnap.data() as Partial<DriveStorageSettings>
      )
    : normalizeDriveStorageSettings(DEFAULT_DRIVE_STORAGE_SETTINGS);

  if (seedWrites.length > 0) {
    await Promise.all(seedWrites);
  }

  clearStaleDemoLocalCache();

  return {
    posts,
    categories,
    ads,
    pagination,
    appSettings,
    appUpdate,
    studio,
    notifications,
    autoNotify,
    driveStorage,
    mode: 'connected',
    seededDocsCount,
  };
}

export async function seedMissingDefaultsToFirestore(
  config: FirebaseConfigState
): Promise<number> {
  const result = await loadAllData(config);
  return result.seededDocsCount;
}

export async function savePostRecord(
  post: PostItem,
  allPosts: PostItem[],
  useFirestore: boolean
): Promise<PostItem[]> {
  const thumb = post.thumbUrl || post.thumbnailUrl || post.imageUrl || '';
  const refThumb =
    post.referenceVideoThumbnail || post.referenceThumbnailUrl || '';
  const normalizedCats = normalizePostCategories(post);
  const enriched: PostItem = {
    ...post,
    categoryId: normalizedCats.categoryId,
    categoryName: normalizedCats.categoryName,
    categoryIds: normalizedCats.categoryIds,
    categoryNames: normalizedCats.categoryNames,
    thumbUrl: thumb,
    thumbnailUrl: post.thumbnailUrl || thumb,
    imageUrl: post.type === 'image' ? post.imageUrl || thumb : post.imageUrl,
    referenceVideoThumbnail: refThumb,
    referenceThumbnailUrl: post.referenceThumbnailUrl || refThumb,
    adminPanelSource: post.adminPanelSource || 'anyprompt_admin_panel_v2',
  };
  if (enriched.featuredOrder === undefined) {
    delete enriched.featuredOrder;
  }
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'posts', enriched.id), enriched, {
      merge: true,
    });
  }
  const exists = allPosts.some((p) => p.id === enriched.id);
  const next = exists
    ? allPosts.map((p) => (p.id === enriched.id ? enriched : p))
    : [enriched, ...allPosts];
  const sorted = [...next].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  if (!useFirestore) writeJson(STORAGE_KEYS.posts, sorted);
  return sorted;
}

export interface FeaturedPostUpdate {
  id: string;
  isFeatured: boolean;
  featuredOrder?: number;
}

export async function saveFeaturedPostsBatch(
  updates: FeaturedPostUpdate[],
  allPosts: PostItem[],
  useFirestore: boolean
): Promise<PostItem[]> {
  if (updates.length === 0) return allPosts;
  const nowIso = new Date().toISOString();

  if (useFirestore) {
    if (!firestoreInstance) {
      throw new Error('Firestore is not connected. Please reconnect and try again.');
    }
    const CHUNK_SIZE = 450;
    for (let i = 0; i < updates.length; i += CHUNK_SIZE) {
      const chunk = updates.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(firestoreInstance);
      for (const item of chunk) {
        const hasValidOrder =
          item.isFeatured &&
          item.featuredOrder !== undefined &&
          Number.isFinite(item.featuredOrder);
        batch.set(
          doc(firestoreInstance, 'posts', item.id),
          {
            isFeatured: item.isFeatured,
            featuredOrder: hasValidOrder ? item.featuredOrder : deleteField(),
            updatedAt: nowIso,
          },
          { merge: true }
        );
      }
      await batch.commit();
    }
  }

  const updateMap = new Map<string, FeaturedPostUpdate>();
  updates.forEach((u) => updateMap.set(u.id, u));

  const next = allPosts.map((post) => {
    const upd = updateMap.get(post.id);
    if (!upd) return post;
    const updatedPost: PostItem = {
      ...post,
      isFeatured: upd.isFeatured,
      updatedAt: nowIso,
    };
    if (
      upd.isFeatured &&
      upd.featuredOrder !== undefined &&
      Number.isFinite(upd.featuredOrder)
    ) {
      updatedPost.featuredOrder = upd.featuredOrder;
    } else {
      delete updatedPost.featuredOrder;
    }
    return updatedPost;
  });

  if (!useFirestore) {
    writeJson(STORAGE_KEYS.posts, next);
  }
  return next;
}

export async function deletePostRecord(
  id: string,
  allPosts: PostItem[],
  useFirestore: boolean
): Promise<PostItem[]> {
  if (useFirestore) {
    if (!firestoreInstance) {
      throw new Error('Firestore is not connected. Please reconnect and try again.');
    }
    await deleteDoc(doc(firestoreInstance, 'posts', id));
  }
  const next = allPosts.filter((p) => p.id !== id);
  if (!useFirestore) writeJson(STORAGE_KEYS.posts, next);
  return next;
}

export async function saveCategoryRecord(
  category: CategoryItem,
  allCategories: CategoryItem[],
  useFirestore: boolean
): Promise<CategoryItem[]> {
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'categories', category.id), category);
  }
  const exists = allCategories.some((c) => c.id === category.id);
  const next = exists
    ? allCategories.map((c) => (c.id === category.id ? category : c))
    : [...allCategories, category];
  const sorted = [...next].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  if (!useFirestore) writeJson(STORAGE_KEYS.categories, sorted);
  return sorted;
}

export async function deleteCategoryRecord(
  id: string,
  allCategories: CategoryItem[],
  useFirestore: boolean
): Promise<CategoryItem[]> {
  if (useFirestore) {
    if (!firestoreInstance) {
      throw new Error('Firestore is not connected. Please reconnect and try again.');
    }
    await deleteDoc(doc(firestoreInstance, 'categories', id));
  }
  const next = allCategories.filter((c) => c.id !== id);
  if (!useFirestore) writeJson(STORAGE_KEYS.categories, next);
  return next;
}

export async function reloadAdsSettingsFromFirestore(
  config: FirebaseConfigState
): Promise<AdsSettings> {
  const db = await getFirestoreDb(config);
  const snap = await getDoc(doc(db, 'settings', 'ads'));
  if (!snap.exists()) {
    const defaults = normalizeAdsSettings(DEFAULT_ADS_SETTINGS);
    await setDoc(doc(db, 'settings', 'ads'), defaults, { merge: true });
    return defaults;
  }
  return normalizeAdsSettings(snap.data() as Partial<AdsSettings>);
}

export async function saveAdsSettingsRecord(
  ads: AdsSettings,
  useFirestore: boolean
): Promise<AdsSettings> {
  const clean = normalizeAdsSettings(ads);
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'ads'), clean, {
      merge: true,
    });
  } else {
    writeJson(STORAGE_KEYS.ads, clean);
  }
  return clean;
}

export async function reloadPaginationSettingsFromFirestore(
  config: FirebaseConfigState
): Promise<PaginationSettings> {
  const db = await getFirestoreDb(config);
  const snap = await getDoc(doc(db, 'settings', 'pagination'));
  if (!snap.exists()) {
    const defaults = normalizePaginationSettings(DEFAULT_PAGINATION_SETTINGS);
    await setDoc(doc(db, 'settings', 'pagination'), defaults, { merge: true });
    return defaults;
  }
  return normalizePaginationSettings(
    snap.data() as Partial<PaginationSettings>
  );
}

export async function savePaginationSettingsRecord(
  pagination: PaginationSettings,
  useFirestore: boolean
): Promise<PaginationSettings> {
  const clean = normalizePaginationSettings(pagination);
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'pagination'), clean, {
      merge: true,
    });
  } else {
    writeJson(STORAGE_KEYS.pagination, clean);
  }
  return clean;
}

export function subscribeToAppSettings(
  onUpdate: (settings: AppSettings) => void,
  onError?: (error: Error) => void
): () => void {
  if (!firestoreInstance) {
    return () => {};
  }
  return onSnapshot(
    doc(firestoreInstance, 'settings', 'app'),
    (snap) => {
      if (snap.exists()) {
        onUpdate(normalizeAppSettings(snap.data() as Record<string, unknown>));
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveAppSettingsRecord(
  settings: AppSettings,
  useFirestore: boolean
): Promise<AppSettings> {
  const clean = normalizeAppSettings(settings);
  const payload = buildAppSettingsPayload(clean);
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'app'), payload, {
      merge: true,
    });
  } else {
    writeJson(STORAGE_KEYS.appSettings, payload);
  }
  return clean;
}

export interface BrandingAndAttributionInput {
  appName: string;
  splashLogoUrl: string;
  splashTagline: string;
  madeByText: string;
  creatorLogoUrl: string;
}

export async function saveBrandingAndAttributionRecord(
  input: BrandingAndAttributionInput,
  currentSettings: AppSettings,
  currentStudio: StudioInfoSettings,
  useFirestore: boolean
): Promise<{ appSettings: AppSettings; studio: StudioInfoSettings }> {
  const appPayload = {
    appName: input.appName.trim() || DEFAULT_APP_SETTINGS.appName,
    splashLogoUrl: input.splashLogoUrl.trim(),
    splashTagline: input.splashTagline.trim(),
    madeByText: input.madeByText.trim() || DEFAULT_APP_SETTINGS.madeByText,
  };
  const studioPayload = {
    logoUrl: input.creatorLogoUrl.trim(),
  };

  if (useFirestore && firestoreInstance) {
    await Promise.all([
      setDoc(doc(firestoreInstance, 'settings', 'app'), appPayload, {
        merge: true,
      }),
      setDoc(doc(firestoreInstance, 'settings', 'studio'), studioPayload, {
        merge: true,
      }),
    ]);
  } else {
    writeJson(
      STORAGE_KEYS.appSettings,
      buildAppSettingsPayload({
        ...currentSettings,
        ...appPayload,
      })
    );
    writeJson(STORAGE_KEYS.studio, {
      ...currentStudio,
      ...studioPayload,
    });
  }

  return {
    appSettings: normalizeAppSettings({
      ...currentSettings,
      ...appPayload,
    }),
    studio: normalizeStudioSettings({
      ...currentStudio,
      ...studioPayload,
    }),
  };
}

export interface AppLinksAndPolicyInput {
  privacyPolicy: {
    title: string;
    content: string;
    url: string;
    lastUpdated: string;
    isActive: boolean;
  };
  termsUrl?: string;
  rateAppUrl: string;
  shareAppText: string;
  shareAppUrl: string;
}

export async function saveAppLinksAndPolicyRecord(
  input: AppLinksAndPolicyInput,
  currentSettings: AppSettings,
  useFirestore: boolean
): Promise<AppSettings> {
  const privacyPolicyUrl = input.privacyPolicy.url.trim();
  const termsUrl =
    input.termsUrl !== undefined
      ? input.termsUrl.trim()
      : currentSettings.terms.url;
  const payload = {
    privacyPolicyUrl,
    privacyPolicy: {
      title:
        input.privacyPolicy.title.trim() ||
        DEFAULT_APP_SETTINGS.privacyPolicy.title,
      content: input.privacyPolicy.content,
      url: privacyPolicyUrl,
      lastUpdated: input.privacyPolicy.lastUpdated.trim(),
      isActive: Boolean(input.privacyPolicy.isActive),
    },
    termsUrl,
    terms: {
      ...currentSettings.terms,
      url: termsUrl,
    },
    rateAppUrl: input.rateAppUrl.trim(),
    shareAppText: input.shareAppText.trim(),
    shareAppUrl: input.shareAppUrl.trim(),
  };

  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'app'), payload, {
      merge: true,
    });
  } else {
    const merged = buildAppSettingsPayload({
      ...currentSettings,
      privacyPolicy: payload.privacyPolicy,
      terms: payload.terms,
      rateAppUrl: payload.rateAppUrl,
      shareAppText: payload.shareAppText,
      shareAppUrl: payload.shareAppUrl,
    });
    writeJson(STORAGE_KEYS.appSettings, merged);
  }

  return normalizeAppSettings({
    ...currentSettings,
    ...payload,
  });
}

export function subscribeToAppUpdateSettings(
  onUpdate: (settings: AppUpdateSettings) => void,
  onError?: (error: Error) => void
): () => void {
  if (!firestoreInstance) {
    return () => {};
  }
  return onSnapshot(
    doc(firestoreInstance, 'settings', 'update'),
    (snap) => {
      if (snap.exists()) {
        onUpdate(
          normalizeAppUpdateSettings(snap.data() as Record<string, unknown>)
        );
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveAppUpdateSettingsRecord(
  updateSettings: AppUpdateSettings,
  useFirestore: boolean
): Promise<AppUpdateSettings> {
  const normalized = normalizeAppUpdateSettings(updateSettings);
  const payload: AppUpdateSettings = {
    updateEnabled: normalized.updateEnabled,
    forceUpdate: normalized.forceUpdate,
    latestVersion: normalized.latestVersion,
    latestVersionCode: Math.max(1, Math.trunc(normalized.latestVersionCode)),
    title: normalized.title,
    message: normalized.message,
    link: normalized.link,
  };
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'update'), payload, {
      merge: true,
    });
  } else {
    writeJson(STORAGE_KEYS.appUpdate, payload);
  }
  return payload;
}

export function subscribeToStudioInfo(
  onUpdate: (studio: StudioInfoSettings) => void,
  onError?: (error: Error) => void
): () => void {
  if (!firestoreInstance) {
    return () => {};
  }
  return onSnapshot(
    doc(firestoreInstance, 'settings', 'studio'),
    (snap) => {
      if (snap.exists()) {
        onUpdate(
          normalizeStudioSettings(snap.data() as Partial<StudioInfoSettings>)
        );
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveStudioInfoRecord(
  studio: StudioInfoSettings,
  useFirestore: boolean
): Promise<StudioInfoSettings> {
  const payload: StudioInfoSettings = {
    ...studio,
    logoUrl: studio.logoUrl.trim(),
  };
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'studio'), payload, {
      merge: true,
    });
  } else {
    writeJson(STORAGE_KEYS.studio, payload);
  }
  return payload;
}

export function subscribeToDriveStorageSettings(
  onUpdate: (settings: DriveStorageSettings) => void,
  onError?: (error: Error) => void
): () => void {
  if (!firestoreInstance) {
    return () => {};
  }
  return onSnapshot(
    doc(firestoreInstance, 'settings', 'storage'),
    (snap) => {
      if (snap.exists()) {
        onUpdate(
          normalizeDriveStorageSettings(
            snap.data() as Partial<DriveStorageSettings>
          )
        );
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveDriveStorageSettingsRecord(
  settings: DriveStorageSettings,
  useFirestore: boolean
): Promise<DriveStorageSettings> {
  const clean = normalizeDriveStorageSettings(settings);
  const payload: DriveStorageSettings = {
    folderName: clean.folderName,
    rootFolderId: clean.rootFolderId,
    imagesFolderId: clean.imagesFolderId,
    videosFolderId: clean.videosFolderId,
    updatedAt: clean.updatedAt || new Date().toISOString(),
  };
  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'settings', 'storage'), payload, {
      merge: true,
    });
  } else {
    writeJson(STORAGE_KEYS.driveStorage, payload);
  }
  return payload;
}

export async function createNotificationRecord(
  notification: NotificationItem,
  allNotifications: NotificationItem[],
  useFirestore: boolean
): Promise<NotificationItem[]> {
  if (useFirestore && firestoreInstance) {
    await setDoc(
      doc(firestoreInstance, 'notifications', notification.id),
      buildNotificationFirestorePayload(notification)
    );
  }
  const next = [notification, ...allNotifications];
  if (!useFirestore) writeJson(STORAGE_KEYS.notifications, next);
  return next;
}

export async function updateNotificationFcmResult(
  id: string,
  result: {
    fcmStatus: 'sent' | 'failed';
    fcmMessageId?: string;
    fcmError?: string;
  },
  allNotifications: NotificationItem[],
  useFirestore: boolean
): Promise<NotificationItem[]> {
  const fcmUpdate = {
    fcmStatus: result.fcmStatus,
    fcmMessageId: result.fcmMessageId ?? '',
    fcmError: result.fcmError ?? '',
  };

  if (useFirestore && firestoreInstance) {
    await setDoc(doc(firestoreInstance, 'notifications', id), fcmUpdate, {
      merge: true,
    });
  }

  const next = allNotifications.map((n) =>
    n.id === id ? { ...n, ...fcmUpdate } : n
  );
  if (!useFirestore) writeJson(STORAGE_KEYS.notifications, next);
  return next;
}

export async function deleteNotificationRecord(
  id: string,
  allNotifications: NotificationItem[],
  useFirestore: boolean
): Promise<NotificationItem[]> {
  if (useFirestore) {
    if (!firestoreInstance) {
      throw new Error('Firestore is not connected. Please reconnect and try again.');
    }
    await deleteDoc(doc(firestoreInstance, 'notifications', id));
  }
  const next = allNotifications.filter((n) => n.id !== id);
  if (!useFirestore) writeJson(STORAGE_KEYS.notifications, next);
  return next;
}

export async function saveAutoNotifySettingsRecord(
  settings: AutoNotifySettings,
  useFirestore: boolean
): Promise<AutoNotifySettings> {
  const clean = normalizeAutoNotifySettings(settings);
  if (useFirestore && firestoreInstance) {
    await setDoc(
      doc(firestoreInstance, 'settings', 'notifications'),
      {
        autoNotifyEnabled: clean.autoNotifyEnabled,
        autoNotifyEveryPosts: clean.autoNotifyEveryPosts,
        autoNotifyTitleTemplate: clean.autoNotifyTitleTemplate,
        autoNotifyBodyTemplate: clean.autoNotifyBodyTemplate,
      },
      { merge: true }
    );
  } else {
    writeJson(STORAGE_KEYS.autoNotify, clean);
  }
  return clean;
}

export interface AutoNotifyTriggerResult {
  settings: AutoNotifySettings;
  notifications: NotificationItem[];
  outcome: 'disabled' | 'incremented' | 'sent';
  createdNotification?: NotificationItem;
}

export async function triggerAutoNotificationOnNewPost(
  post: PostItem,
  currentSettings: AutoNotifySettings,
  allNotifications: NotificationItem[],
  useFirestore: boolean
): Promise<AutoNotifyTriggerResult> {
  let latest = normalizeAutoNotifySettings(currentSettings);

  if (useFirestore && firestoreInstance) {
    const snap = await getDoc(
      doc(firestoreInstance, 'settings', 'notifications')
    );
    if (snap.exists()) {
      latest = normalizeAutoNotifySettings(
        snap.data() as Record<string, unknown>
      );
    }
  }

  if (!latest.autoNotifyEnabled) {
    return {
      settings: latest,
      notifications: allNotifications,
      outcome: 'disabled',
    };
  }

  const threshold = Math.max(1, Number(latest.autoNotifyEveryPosts) || 1);
  const nextCounter = Math.max(0, Number(latest.autoNotifyCounter) || 0) + 1;
  const displayTitle =
    post.title.trim() || post.categoryName.trim() || 'New Prompt';
  const newEntry: AutoNotifyRecentPost = {
    id: post.id,
    title: displayTitle,
    promptSnippet: (post.prompt || post.description || '').trim().slice(0, 100),
    imageUrl:
      post.thumbnailUrl ||
      post.imageUrl ||
      post.referenceThumbnailUrl ||
      post.referenceImageUrl ||
      '',
  };
  const updatedBatch = [...(latest.recentAutoPosts ?? []), newEntry].slice(-10);

  if (nextCounter >= threshold) {
    const titleTemplate =
      latest.autoNotifyTitleTemplate ||
      DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyTitleTemplate;
    const bodyTemplate =
      latest.autoNotifyBodyTemplate ||
      DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyBodyTemplate;

    const resolvedPostType = post.type === 'video' ? 'video' : 'image';
    const nowIso = new Date().toISOString();
    const autoNotif: NotificationItem = {
      id: `notif-auto-${Date.now()}`,
      title: formatAutoNotifyText(titleTemplate, nextCounter, displayTitle),
      body: formatAutoNotifyBodyWithBatch(
        bodyTemplate,
        nextCounter,
        updatedBatch,
        displayTitle,
        newEntry.promptSnippet
      ),
      imageUrl: newEntry.imageUrl ?? '',
      notificationType: 'new_post',
      source: 'auto',
      targetScreen: 'post',
      targetId: post.id,
      postType: resolvedPostType,
      actionUrl: '',
      priority: 'high',
      isScheduled: false,
      scheduledAt: '',
      isActive: true,
      createdAt: nowIso,
      sentAt: nowIso,
      status: 'pending',
    };

    const updatedNotifications = await createNotificationRecord(
      autoNotif,
      allNotifications,
      useFirestore
    );

    const nextSettings: AutoNotifySettings = {
      ...latest,
      autoNotifyCounter: 0,
      recentAutoPosts: [],
      lastAutoNotifyAt: nowIso,
    };

    if (useFirestore && firestoreInstance) {
      await setDoc(
        doc(firestoreInstance, 'settings', 'notifications'),
        {
          autoNotifyEnabled: latest.autoNotifyEnabled,
          autoNotifyEveryPosts: threshold,
          autoNotifyTitleTemplate: titleTemplate,
          autoNotifyBodyTemplate: bodyTemplate,
          autoNotifyCounter: 0,
          recentAutoPosts: [],
          lastAutoNotifyAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      writeJson(STORAGE_KEYS.autoNotify, nextSettings);
    }

    return {
      settings: nextSettings,
      notifications: updatedNotifications,
      outcome: 'sent',
      createdNotification: autoNotif,
    };
  }

  const nextSettings: AutoNotifySettings = {
    ...latest,
    autoNotifyCounter: nextCounter,
    recentAutoPosts: updatedBatch,
  };

  if (useFirestore && firestoreInstance) {
    await setDoc(
      doc(firestoreInstance, 'settings', 'notifications'),
      {
        autoNotifyCounter: nextCounter,
        recentAutoPosts: updatedBatch,
      },
      { merge: true }
    );
  } else {
    writeJson(STORAGE_KEYS.autoNotify, nextSettings);
  }

  return {
    settings: nextSettings,
    notifications: allNotifications,
    outcome: 'incremented',
  };
}

export async function resetAutoNotifyCounterRecord(
  currentSettings: AutoNotifySettings,
  useFirestore: boolean
): Promise<AutoNotifySettings> {
  const next: AutoNotifySettings = {
    ...normalizeAutoNotifySettings(currentSettings),
    autoNotifyCounter: 0,
    recentAutoPosts: [],
  };
  if (useFirestore && firestoreInstance) {
    await setDoc(
      doc(firestoreInstance, 'settings', 'notifications'),
      {
        autoNotifyCounter: 0,
        recentAutoPosts: [],
      },
      { merge: true }
    );
  } else {
    writeJson(STORAGE_KEYS.autoNotify, next);
  }
  return next;
}

export async function sendAutoNotificationNow(
  currentSettings: AutoNotifySettings,
  posts: PostItem[],
  allNotifications: NotificationItem[],
  useFirestore: boolean
): Promise<{
  settings: AutoNotifySettings;
  notifications: NotificationItem[];
  createdNotification: NotificationItem;
}> {
  const clean = normalizeAutoNotifySettings(currentSettings);
  const storedBatch = clean.recentAutoPosts ?? [];
  const fallbackPosts = posts.slice(0, Math.min(3, posts.length));
  const batchPosts: AutoNotifyRecentPost[] =
    storedBatch.length > 0
      ? storedBatch
      : fallbackPosts.map((p) => ({
          id: p.id,
          title: p.title,
          promptSnippet: (p.prompt || p.description || '').trim().slice(0, 100),
          imageUrl:
            p.thumbnailUrl ||
            p.imageUrl ||
            p.referenceThumbnailUrl ||
            p.referenceImageUrl ||
            '',
        }));

  const countToUse =
    clean.autoNotifyCounter > 0
      ? clean.autoNotifyCounter
      : Math.max(1, batchPosts.length);
  const latestPost = batchPosts[batchPosts.length - 1];
  const latestTitle = latestPost?.title || 'New Prompt';
  const latestSnippet = latestPost?.promptSnippet || '';
  const latestImage = latestPost?.imageUrl || '';
  const latestId = latestPost?.id || '';
  const matchedPost = posts.find((p) => p.id === latestId);
  const resolvedPostType = matchedPost
    ? matchedPost.type === 'video'
      ? 'video'
      : 'image'
    : '';

  const titleTemplate =
    clean.autoNotifyTitleTemplate ||
    DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyTitleTemplate;
  const bodyTemplate =
    clean.autoNotifyBodyTemplate ||
    DEFAULT_AUTO_NOTIFY_SETTINGS.autoNotifyBodyTemplate;

  const nowIso = new Date().toISOString();
  const autoNotif: NotificationItem = {
    id: `notif-auto-${Date.now()}`,
    title: formatAutoNotifyText(titleTemplate, countToUse, latestTitle),
    body: formatAutoNotifyBodyWithBatch(
      bodyTemplate,
      countToUse,
      batchPosts,
      latestTitle,
      latestSnippet
    ),
    imageUrl: latestImage,
    notificationType: 'new_post',
    source: 'auto',
    targetScreen: latestId ? 'post' : 'home',
    targetId: latestId,
    postType: resolvedPostType,
    actionUrl: '',
    priority: 'high',
    isScheduled: false,
    scheduledAt: '',
    isActive: true,
    createdAt: nowIso,
    sentAt: nowIso,
    status: 'pending',
  };

  const updatedNotifications = await createNotificationRecord(
    autoNotif,
    allNotifications,
    useFirestore
  );

  const nextSettings: AutoNotifySettings = {
    ...clean,
    autoNotifyCounter: 0,
    recentAutoPosts: [],
    lastAutoNotifyAt: nowIso,
  };

  if (useFirestore && firestoreInstance) {
    await setDoc(
      doc(firestoreInstance, 'settings', 'notifications'),
      {
        autoNotifyEnabled: clean.autoNotifyEnabled,
        autoNotifyEveryPosts: clean.autoNotifyEveryPosts,
        autoNotifyTitleTemplate: titleTemplate,
        autoNotifyBodyTemplate: bodyTemplate,
        autoNotifyCounter: 0,
        recentAutoPosts: [],
        lastAutoNotifyAt: serverTimestamp(),
      },
      { merge: true }
    );
  } else {
    writeJson(STORAGE_KEYS.autoNotify, nextSettings);
  }

  return {
    settings: nextSettings,
    notifications: updatedNotifications,
    createdNotification: autoNotif,
  };
}
