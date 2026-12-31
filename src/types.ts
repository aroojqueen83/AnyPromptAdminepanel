export type NavSection =
  | 'dashboard'
  | 'video-posts'
  | 'image-posts'
  | 'featured-posts'
  | 'categories'
  | 'ads'
  | 'pagination'
  | 'notifications'
  | 'settings'
  | 'studio'
  | 'firebase';

export type MediaType = 'video' | 'image' | 'photo';
export type CategoryMediaType = 'video' | 'image' | 'both';
export type PromptTool = 'Flow' | 'Gemini' | 'ChatGPT' | 'Nano Banana' | 'other';
export type AiToolType = 'chatgpt' | 'gemini' | 'nano_banana' | 'flow' | 'other';
export type WorkflowType = 'single' | '2-step';

export type NotificationType =
  | 'manual'
  | 'new_post'
  | 'promo'
  | 'announcement'
  | 'update'
  | 'custom';
export type NotificationTargetScreen =
  | 'home'
  | 'video'
  | 'image'
  | 'post'
  | 'category'
  | 'url'
  | 'none';
export type NotificationPriority = 'normal' | 'high';

export interface PostItem {
  id: string;
  type: MediaType;
  title: string;
  description: string;
  prompt: string;
  categoryId: string;
  categoryName: string;
  categoryIds?: string[];
  categoryNames?: string[];
  tool: PromptTool;
  aiToolType: AiToolType;
  toolName: string;
  toolUrl: string;
  workflowType: WorkflowType;

  // Media URLs
  thumbnailUrl: string;
  imageUrl: string;
  videoUrl: string;
  referenceImageUrl: string;
  referenceVideoUrl: string;
  referenceThumbnailUrl: string;

  // Video & Thumbnail metadata
  videoFileName: string;
  videoSize: string;
  videoDuration: string;
  videoResolution: string;
  videoMimeType: string;
  videoBitrate: string;
  thumbnailFileName: string;
  thumbnailSize: string;
  thumbnailMimeType: string;

  // Counters
  views: number;
  likes: number;
  shares: number;
  favorites: number;
  copies: number;
  generations: number;
  downloads: number;

  // 2-step workflow fields
  step1Title: string;
  step1Description: string;
  step1Prompt: string;
  step1ButtonText: string;
  step1Tool: AiToolType;
  step1ToolName: string;
  step1ToolUrl: string;
  step1RequiresImage: boolean;
  step1ImageUrl: string;
  step2Title: string;
  step2Description: string;
  step2Prompt: string;
  step2ButtonText: string;
  step2Tool: AiToolType;
  step2ToolName: string;
  step2ToolUrl: string;
  step2RequiresImage: boolean;
  step2ImageUrl: string;
  completionTitle: string;
  completionMessage: string;

  // Visibility & dates
  isFeatured: boolean;
  featuredOrder?: number;
  isTrending: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;

  // Schema aliases matching active form fields
  thumbUrl?: string;
  referenceVideoThumbnail?: string;
  adminPanelSource?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  type: CategoryMediaType;
  iconUrl: string;
  colorHex: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdsSettings {
  adsEnabled: boolean;
  admobAppId: string;
  nativeEnabled: boolean;
  nativeAdUnitId: string;
  nativeVideoAfterPosts: number;
  nativeImageAfterPosts: number;
  interstitialEnabled: boolean;
  interstitialAdUnitId: string;
  interstitialAfterClicks: number;
  rewardedEnabled: boolean;
  rewardedPermissionEnabled: boolean;
  rewardedAdUnitId: string;
  rewardedAfterClicks: number;
  appOpenEnabled: boolean;
  appOpenAdUnitId: string;
}

export interface PaginationSettings {
  showVideoLoadMore: boolean;
  videoInitialCount: number;
  videoLoadMoreCount: number;
  showImageLoadMore: boolean;
  imageInitialCount: number;
  imageLoadMoreCount: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  notificationType: NotificationType;
  targetScreen: NotificationTargetScreen;
  targetId: string;
  actionUrl: string;
  priority: NotificationPriority;
  isScheduled: boolean;
  scheduledAt: string;
  isActive: boolean;
  source?: 'manual' | 'auto';
  createdAt: string;
  sentAt: string;
  status: 'pending' | 'queued' | 'scheduled' | 'sent';
  postType?: string;
  fcmStatus?: 'sent' | 'failed';
  fcmMessageId?: string;
  fcmError?: string;
}

export interface AutoNotifyRecentPost {
  id: string;
  title: string;
  promptSnippet: string;
  imageUrl?: string;
}

export interface AutoNotifySettings {
  autoNotifyEnabled: boolean;
  autoNotifyEveryPosts: number;
  autoNotifyTitleTemplate: string;
  autoNotifyBodyTemplate: string;
  autoNotifyCounter: number;
  lastAutoNotifyAt: string;
  recentAutoPosts?: AutoNotifyRecentPost[];
}

export interface PolicyDocument {
  title: string;
  content: string;
  url: string;
  lastUpdated: string;
  isActive: boolean;
}

export interface AppUpdateSettings {
  updateEnabled: boolean;
  forceUpdate: boolean;
  latestVersion: string;
  latestVersionCode: number;
  title: string;
  message: string;
  link: string;
}

export interface AppSettings {
  appName: string;
  appVersion: string;
  minAppVersion: string;
  updateUrl: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  forceUpdate: boolean;

  logoUrl: string;
  splashLogoUrl: string;
  splashTagline: string;
  splashPrefix: string;
  splashStudioName: string;
  madeByText: string;
  themePrimaryColor: string;
  themeSecondaryColor: string;
  themeBackgroundColor: string;

  shareAppText: string;
  shareAppUrl: string;
  rateAppUrl: string;
  supportEmail: string;

  websiteUrl: string;
  youtubeUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  twitterUrl: string;
  telegramUrl: string;
  whatsappUrl: string;

  privacyPolicy: PolicyDocument;
  terms: PolicyDocument;
  refundPolicy: PolicyDocument;
}

export interface StudioSocialLink {
  id: string;
  platform: string;
  subtitle: string;
  url: string;
  iconUrl: string;
  isActive: boolean;
}

export type StudioContactType = 'whatsapp' | 'email' | 'phone' | 'url';

export interface StudioInfoSettings {
  screenTitle: string;
  studioName: string;
  studioSubtitle: string;
  badgeText: string;
  isVerified: boolean;
  logoUrl: string;
  aboutTitle: string;
  aboutDescription: string;
  socialSectionTitle: string;
  socialSectionSubtitle: string;
  socialLinks: StudioSocialLink[];
  contactSectionTitle: string;
  contactTitle: string;
  contactDescription: string;
  contactButtonText: string;
  contactType: StudioContactType;
  contactEmail: string;
  contactEmailSubject: string;
  contactPhone: string;
  contactWhatsappMessage: string;
  contactUrl: string;
}

export interface FirebaseConfigState {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
}

export interface DriveStorageSettings {
  folderName: string;
  rootFolderId: string;
  imagesFolderId: string;
  videosFolderId: string;
  updatedAt: string;
}

export type ConnectionMode = 'demo' | 'connected' | 'error';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
