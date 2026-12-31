import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  AdsSettings,
  AppSettings,
  AppUpdateSettings,
  AutoNotifySettings,
  CategoryItem,
  ConnectionMode,
  DriveStorageSettings,
  FirebaseConfigState,
  NavSection,
  NotificationItem,
  PaginationSettings,
  PostItem,
  StudioInfoSettings,
  ToastMessage,
} from './types';
import {
  DEFAULT_ADS_SETTINGS,
  DEFAULT_APP_SETTINGS,
  DEFAULT_APP_UPDATE_SETTINGS,
  DEFAULT_AUTO_NOTIFY_SETTINGS,
  DEFAULT_DRIVE_STORAGE_SETTINGS,
  DEFAULT_PAGINATION_SETTINGS,
  DEFAULT_STUDIO_INFO,
  LIVE_FIREBASE_CONFIG,
} from './data/defaults';
import {
  createNotificationRecord,
  deleteCategoryRecord,
  deleteNotificationRecord,
  deletePostRecord,
  loadAllData,
  loadFirebaseConfig,
  readLocalFallbackBundle,
  reloadAdsSettingsFromFirestore,
  reloadPaginationSettingsFromFirestore,
  resetAutoNotifyCounterRecord,
  saveAdsSettingsRecord,
  saveAppLinksAndPolicyRecord,
  saveAppUpdateSettingsRecord,
  saveAutoNotifySettingsRecord,
  saveBrandingAndAttributionRecord,
  saveCategoryRecord,
  saveDriveStorageSettingsRecord,
  saveFeaturedPostsBatch,
  saveFirebaseConfigToStorage,
  savePaginationSettingsRecord,
  savePostRecord,
  saveStudioInfoRecord,
  seedMissingDefaultsToFirestore,
  sendAutoNotificationNow,
  subscribeToAppSettings,
  subscribeToAppUpdateSettings,
  subscribeToDriveStorageSettings,
  subscribeToStudioInfo,
  testFirestoreConnection,
  triggerAutoNotificationOnNewPost,
  updateNotificationFcmResult,
  type AppLinksAndPolicyInput,
  type BrandingAndAttributionInput,
  type FeaturedPostUpdate,
} from './services/dataService';
import {
  DriveAuthError,
  clearCachedDriveAccessToken,
  ensureDriveStorageFolders,
  getLastKnownDriveEmail,
  initDriveAuth,
  signInToGoogleDrive,
  signOutFromGoogleDrive,
  uploadBlobToDrive,
  type DriveMediaFile,
} from './services/driveService';
import {
  formatFirebaseAuthDiagnostic,
  getCachedPushAccessToken,
  getLastKnownPushEmail,
  initPushAuth,
  sendFcmTopicNotification,
  signInForFirebasePush,
  signOutFromFirebasePush,
  type FreshTokenResult,
} from './services/fcmService';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ToastContainer } from './components/ToastContainer';
import { DashboardView } from './components/DashboardView';
import { PostsView } from './components/PostsView';
import { FeaturedPostsView } from './components/FeaturedPostsView';
import { CategoriesView } from './components/CategoriesView';
import { AdsView } from './components/AdsView';
import { PaginationView } from './components/PaginationView';
import { NotificationsView } from './components/NotificationsView';
import { SettingsView } from './components/SettingsView';
import { StudioInfoView } from './components/StudioInfoView';
import { FirebaseSetupView } from './components/FirebaseSetupView';

export interface NotificationDeliveryReport {
  notification: NotificationItem;
  postType: string;
  firestoreSaved: boolean;
  pushState: 'sent' | 'failed';
  pushMessage: string;
  messageId?: string;
  updatedAt: string;
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openNewPostSignal, setOpenNewPostSignal] = useState(false);

  const [firebaseConfig, setFirebaseConfig] = useState<FirebaseConfigState>(
    () => loadFirebaseConfig()
  );
  const [connectionMode, setConnectionMode] =
    useState<ConnectionMode>('connected');
  const [connectionError, setConnectionError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [ads, setAds] = useState<AdsSettings>(DEFAULT_ADS_SETTINGS);
  const [pagination, setPagination] = useState<PaginationSettings>(
    DEFAULT_PAGINATION_SETTINGS
  );
  const [appSettings, setAppSettings] =
    useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [appUpdate, setAppUpdate] = useState<AppUpdateSettings>(
    DEFAULT_APP_UPDATE_SETTINGS
  );
  const [studio, setStudio] = useState<StudioInfoSettings>(DEFAULT_STUDIO_INFO);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [autoNotify, setAutoNotify] = useState<AutoNotifySettings>(
    DEFAULT_AUTO_NOTIFY_SETTINGS
  );
  const [driveStorage, setDriveStorage] = useState<DriveStorageSettings>(
    DEFAULT_DRIVE_STORAGE_SETTINGS
  );

  // Google Drive auth state (ONLY used for photo/thumbnail/video binary uploads)
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveAuthChecking, setDriveAuthChecking] = useState(true);
  const [driveSigningIn, setDriveSigningIn] = useState(false);
  const [driveAuthNotice, setDriveAuthNotice] = useState<string | undefined>();

  // Separate Firebase Push auth state (ONLY firebase.messaging scope — never Drive)
  const [pushUser, setPushUser] = useState<User | null>(null);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [pushSigningIn, setPushSigningIn] = useState(false);
  const [pushAuthNotice, setPushAuthNotice] = useState<string | undefined>();

  const [lastPushDelivery, setLastPushDelivery] =
    useState<NotificationDeliveryReport | null>(null);
  const [retryingPush, setRetryingPush] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const hydrateData = useCallback(
    async (config: FirebaseConfigState, notifyOnSeed = false) => {
      setLoading(true);
      setConnectionError(undefined);
      try {
        const result = await loadAllData(config);
        setPosts(result.posts);
        setCategories(result.categories);
        setAds(result.ads);
        setPagination(result.pagination);
        setAppSettings(result.appSettings);
        setAppUpdate(result.appUpdate);
        setStudio(result.studio);
        setNotifications(result.notifications);
        setAutoNotify(result.autoNotify);
        setDriveStorage(result.driveStorage);
        setConnectionMode(result.mode);
        if (notifyOnSeed && result.seededDocsCount > 0) {
          pushToast(
            `Seeded ${result.seededDocsCount} initial documents to Firestore`,
            'info'
          );
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Could not connect to Firestore.';
        setConnectionError(message);
        setConnectionMode('error');
        const fallback = readLocalFallbackBundle();
        setPosts(fallback.posts);
        setCategories(fallback.categories);
        setAds(fallback.ads);
        setPagination(fallback.pagination);
        setAppSettings(fallback.appSettings);
        setAppUpdate(fallback.appUpdate);
        setStudio(fallback.studio);
        setNotifications(fallback.notifications);
        setAutoNotify(fallback.autoNotify);
        setDriveStorage(fallback.driveStorage);
      } finally {
        setLoading(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    hydrateData(firebaseConfig, true);
    // Initial boot load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useFirestore = connectionMode === 'connected';

  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      unsub = initDriveAuth(
        (user, token) => {
          setDriveUser(user);
          setDriveToken(token);
          setDriveAuthNotice(undefined);
          setDriveAuthChecking(false);
        },
        () => {
          setDriveUser(null);
          setDriveToken(null);
          setDriveAuthChecking(false);
        },
        (rememberedUser) => {
          setDriveUser(rememberedUser);
          setDriveToken(null);
          setDriveAuthChecking(false);
        }
      );
    } catch (err) {
      setDriveAuthChecking(false);
      setDriveAuthNotice(
        err instanceof Error
          ? err.message
          : 'Google Drive sign-in is not configured yet.'
      );
    }
    return () => {
      unsub?.();
    };
  }, []);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      unsub = initPushAuth(
        (user, token) => {
          setPushUser(user);
          setPushToken(token);
          setPushAuthNotice(undefined);
        },
        () => {
          setPushUser(null);
          setPushToken(null);
        },
        (rememberedUser) => {
          setPushUser(rememberedUser);
          setPushToken(null);
        }
      );
    } catch (err) {
      setPushAuthNotice(formatFirebaseAuthDiagnostic(err).formatted);
    }
    return () => {
      unsub?.();
    };
  }, []);

  useEffect(() => {
    if (!useFirestore || loading) return;
    const unsubscribeUpdate = subscribeToAppUpdateSettings((nextUpdate) => {
      setAppUpdate(nextUpdate);
    });
    const unsubscribeApp = subscribeToAppSettings((nextApp) => {
      setAppSettings(nextApp);
    });
    const unsubscribeStudio = subscribeToStudioInfo((nextStudio) => {
      setStudio(nextStudio);
    });
    const unsubscribeStorage = subscribeToDriveStorageSettings(
      (nextStorage) => {
        setDriveStorage(nextStorage);
      }
    );
    return () => {
      unsubscribeUpdate();
      unsubscribeApp();
      unsubscribeStudio();
      unsubscribeStorage();
    };
  }, [useFirestore, loading]);

  useEffect(() => {
    if (activeNav !== 'ads' || !useFirestore || loading) return;
    let active = true;
    reloadAdsSettingsFromFirestore(firebaseConfig)
      .then((fresh) => {
        if (active) setAds(fresh);
      })
      .catch(() => {
        // Keep current loaded state on transient read error
      });
    return () => {
      active = false;
    };
  }, [activeNav, useFirestore, loading, firebaseConfig]);

  const handleSavePost = async (post: PostItem, isNew: boolean) => {
    // If this new post will hit the auto-notify threshold and we have no messaging token
    // in memory yet, prompt Google sign-in immediately inside the submit gesture so
    // browsers don't block the popup and push sends automatically right after saving.
    const autoThreshold = Math.max(
      1,
      Number(autoNotify.autoNotifyEveryPosts) || 10
    );
    const willTriggerAuto =
      isNew &&
      autoNotify.autoNotifyEnabled &&
      autoNotify.autoNotifyCounter + 1 >= autoThreshold;
    let preAuthResult: FreshTokenResult | null = null;
    if (willTriggerAuto && !getCachedPushAccessToken()) {
      preAuthResult = await requestPushAuthToken(true);
    }

    let postToSave = post;
    if (
      post.isFeatured &&
      (post.featuredOrder === undefined || !Number.isFinite(post.featuredOrder))
    ) {
      const maxFeaturedOrder = posts
        .filter((p) => p.isFeatured && p.id !== post.id)
        .reduce(
          (max, p) =>
            p.featuredOrder !== undefined && Number.isFinite(p.featuredOrder)
              ? Math.max(max, p.featuredOrder)
              : max,
          0
        );
      postToSave = { ...post, featuredOrder: maxFeaturedOrder + 1 };
    } else if (!post.isFeatured && post.featuredOrder !== undefined) {
      const copy = { ...post };
      delete copy.featuredOrder;
      postToSave = copy;
    }

    const next = await savePostRecord(postToSave, posts, useFirestore);
    setPosts(next);
    pushToast(isNew ? 'Post created' : 'Post updated', 'success');

    if (isNew) {
      try {
        const autoResult = await triggerAutoNotificationOnNewPost(
          post,
          autoNotify,
          notifications,
          useFirestore
        );
        setAutoNotify(autoResult.settings);
        setNotifications(autoResult.notifications);
        if (autoResult.outcome === 'sent' && autoResult.createdNotification) {
          const postType = post.type === 'video' ? 'video' : 'image';
          if (preAuthResult && !preAuthResult.accessToken) {
            await recordPushFailureOnly(
              autoResult.createdNotification,
              postType,
              autoResult.notifications,
              preAuthResult.errorMessage ||
                'Firebase Push sign-in was cancelled — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.'
            );
          } else {
            await deliverNotificationFcmPush(
              autoResult.createdNotification,
              postType,
              autoResult.notifications
            );
          }
        } else if (autoResult.outcome === 'incremented') {
          pushToast(
            `Auto notification counter: ${autoResult.settings.autoNotifyCounter} / ${autoResult.settings.autoNotifyEveryPosts}`,
            'info'
          );
        }
      } catch (err) {
        pushToast(
          err instanceof Error
            ? `Post saved, but auto notification failed: ${err.message}`
            : 'Post saved, but auto notification failed',
          'error'
        );
      }
    }
  };

  const handleDeletePost = async (post: PostItem) => {
    try {
      const next = await deletePostRecord(post.id, posts, useFirestore);
      setPosts(next);
      pushToast('Post deleted', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to delete post',
        'error'
      );
    }
  };

  const handleSaveFeaturedChanges = async (
    updates: FeaturedPostUpdate[],
    successMessage: string
  ) => {
    try {
      const next = await saveFeaturedPostsBatch(updates, posts, useFirestore);
      setPosts(next);
      pushToast(successMessage, 'success');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to update featured posts',
        'error'
      );
      throw err;
    }
  };

  const handleSaveCategory = async (category: CategoryItem, isNew: boolean) => {
    const next = await saveCategoryRecord(category, categories, useFirestore);
    setCategories(next);
    pushToast(isNew ? 'Category added' : 'Category updated', 'success');
  };

  const handleDeleteCategory = async (category: CategoryItem) => {
    try {
      const next = await deleteCategoryRecord(
        category.id,
        categories,
        useFirestore
      );
      setCategories(next);
      pushToast('Category deleted', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to delete category',
        'error'
      );
    }
  };

  const handleSaveAds = async (nextAds: AdsSettings) => {
    try {
      const saved = await saveAdsSettingsRecord(nextAds, useFirestore);
      setAds(saved);
      pushToast('Ads settings saved', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to save ads settings',
        'error'
      );
    }
  };

  const handleReloadAds = async () => {
    try {
      const fresh = await reloadAdsSettingsFromFirestore(firebaseConfig);
      setAds(fresh);
      pushToast('Reloaded ads settings from Firestore', 'info');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to reload ads settings',
        'error'
      );
    }
  };

  const handleSavePagination = async (nextPagination: PaginationSettings) => {
    try {
      const saved = await savePaginationSettingsRecord(
        nextPagination,
        useFirestore
      );
      setPagination(saved);
      pushToast('Pagination settings saved', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to save pagination settings',
        'error'
      );
    }
  };

  const handleReloadPagination = async () => {
    try {
      const fresh = await reloadPaginationSettingsFromFirestore(firebaseConfig);
      setPagination(fresh);
      pushToast('Reloaded pagination settings from Firestore', 'info');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to reload pagination settings',
        'error'
      );
    }
  };

  const handleSaveBranding = async (input: BrandingAndAttributionInput) => {
    try {
      const saved = await saveBrandingAndAttributionRecord(
        input,
        appSettings,
        studio,
        useFirestore
      );
      setAppSettings(saved.appSettings);
      setStudio(saved.studio);
      pushToast(
        useFirestore
          ? 'Branding & splash screen saved to Firestore'
          : 'Branding & splash screen saved locally',
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to save branding & splash settings',
        'error'
      );
    }
  };

  const handleSaveLinksAndPolicy = async (input: AppLinksAndPolicyInput) => {
    try {
      const saved = await saveAppLinksAndPolicyRecord(
        input,
        appSettings,
        useFirestore
      );
      setAppSettings(saved);
      pushToast(
        useFirestore
          ? 'App links & privacy policy saved to Firestore'
          : 'App links & privacy policy saved locally',
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to save app links & privacy policy',
        'error'
      );
    }
  };

  const handleSaveAppUpdate = async (nextUpdate: AppUpdateSettings) => {
    try {
      const saved = await saveAppUpdateSettingsRecord(nextUpdate, useFirestore);
      setAppUpdate(saved);
      pushToast(
        useFirestore
          ? 'Update settings saved to Firestore'
          : 'Update settings saved locally',
        'success'
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to save update settings',
        'error'
      );
    }
  };

  const handleSaveStudio = async (nextStudio: StudioInfoSettings) => {
    try {
      const saved = await saveStudioInfoRecord(nextStudio, useFirestore);
      setStudio(saved);
      pushToast('Studio info saved', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to save studio info',
        'error'
      );
    }
  };

  const handleSaveDriveStorage = useCallback(
    async (nextStorage: DriveStorageSettings) => {
      try {
        const saved = await saveDriveStorageSettingsRecord(
          nextStorage,
          useFirestore
        );
        setDriveStorage(saved);
      } catch (err) {
        pushToast(
          err instanceof Error
            ? err.message
            : 'Failed to save Drive folder IDs to Firestore',
          'error'
        );
      }
    },
    [useFirestore, pushToast]
  );

  const handleDriveAuthExpired = useCallback(() => {
    clearCachedDriveAccessToken();
    setDriveToken(null);
    setDriveAuthNotice(
      'Your Google Drive session expired. Please click Continue with Google in Storage Settings to upload media.'
    );
    pushToast('Google Drive session expired — please reconnect', 'error');
  }, [pushToast]);

  const handleDriveSignIn = useCallback(async (): Promise<string | null> => {
    setDriveSigningIn(true);
    setDriveAuthNotice(undefined);
    try {
      const hint = driveUser?.email ?? getLastKnownDriveEmail();
      const { user, accessToken } = await signInToGoogleDrive(hint, false);
      setDriveUser(user);
      setDriveToken(accessToken);

      try {
        const synced = await ensureDriveStorageFolders(
          accessToken,
          driveStorage
        );
        await handleSaveDriveStorage(synced);
        pushToast(`Connected Google Drive (${synced.folderName})`, 'success');
      } catch (folderErr) {
        if (folderErr instanceof DriveAuthError) {
          handleDriveAuthExpired();
          return null;
        }
        pushToast(
          folderErr instanceof Error
            ? `Google Drive connected, folder setup failed: ${folderErr.message}`
            : 'Google Drive connected, but folder setup failed.',
          'info'
        );
      }
      return accessToken;
    } catch (err) {
      const diag = formatFirebaseAuthDiagnostic(err);
      setDriveAuthNotice(diag.formatted);
      if (diag.cancelReason !== 'cancelled') {
        pushToast(diag.formatted, 'error');
      }
      return null;
    } finally {
      setDriveSigningIn(false);
    }
  }, [
    driveUser?.email,
    driveStorage,
    handleSaveDriveStorage,
    handleDriveAuthExpired,
    pushToast,
  ]);

  const handleDriveSignOut = useCallback(async () => {
    try {
      await signOutFromGoogleDrive();
      setDriveUser(null);
      setDriveToken(null);
      setDriveAuthNotice(undefined);
      pushToast('Disconnected from Google Drive', 'info');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to disconnect Google Drive',
        'error'
      );
    }
  }, [pushToast]);

  // Completely independent Firebase Push sign-in (messaging scope only — NEVER touches Drive)
  const requestPushAuthToken = useCallback(
    async (forceConsent = true): Promise<FreshTokenResult> => {
      setPushSigningIn(true);
      setPushAuthNotice(undefined);
      try {
        const hint = pushUser?.email ?? getLastKnownPushEmail();
        const { user, accessToken } = await signInForFirebasePush(
          hint,
          forceConsent
        );
        setPushUser(user);
        setPushToken(accessToken);
        pushToast(
          `Push ready (Firebase)${user.email ? ` — ${user.email}` : ''}`,
          'success'
        );
        return { accessToken };
      } catch (err) {
        const diag = formatFirebaseAuthDiagnostic(err);
        setPushAuthNotice(diag.formatted);
        if (diag.cancelReason !== 'cancelled') {
          pushToast(diag.formatted, 'error');
        }
        return {
          accessToken: null,
          cancelReason: diag.cancelReason,
          errorCode: diag.code,
          errorMessage: diag.formatted,
        };
      } finally {
        setPushSigningIn(false);
      }
    },
    [pushUser?.email, pushToast]
  );

  const handlePushSignIn = useCallback(async (): Promise<string | null> => {
    const res = await requestPushAuthToken(true);
    return res.accessToken;
  }, [requestPushAuthToken]);

  const handlePushSignOut = useCallback(async () => {
    try {
      await signOutFromFirebasePush();
      setPushUser(null);
      setPushToken(null);
      setPushAuthNotice(undefined);
      pushToast('Signed out from Firebase Push', 'info');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to sign out from Firebase Push',
        'error'
      );
    }
  }, [pushToast]);

  const handleUploadMediaToDrive = useCallback(
    async (
      blob: Blob,
      fileName: string,
      kind: 'image' | 'video',
      onProgress?: (percent: number) => void
    ): Promise<DriveMediaFile> => {
      let activeToken = driveToken;
      if (!activeToken) {
        activeToken = await handleDriveSignIn();
      }
      if (!activeToken) {
        throw new Error(
          'Google Drive connection cancelled. Please click Continue with Google to upload.'
        );
      }
      try {
        let current = driveStorage;
        if (!current.imagesFolderId || !current.videosFolderId) {
          current = await ensureDriveStorageFolders(activeToken, current);
          await handleSaveDriveStorage(current);
        }
        const targetFolderId =
          kind === 'image' ? current.imagesFolderId : current.videosFolderId;
        return await uploadBlobToDrive(
          activeToken,
          blob,
          fileName,
          targetFolderId,
          kind,
          onProgress
        );
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleDriveAuthExpired();
        }
        throw err;
      }
    },
    [
      driveToken,
      driveStorage,
      handleDriveSignIn,
      handleSaveDriveStorage,
      handleDriveAuthExpired,
    ]
  );

  const handleSaveAutoNotify = async (nextAuto: AutoNotifySettings) => {
    try {
      const saved = await saveAutoNotifySettingsRecord(nextAuto, useFirestore);
      setAutoNotify(saved);
      pushToast('Auto notification settings saved', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to save auto notification settings',
        'error'
      );
    }
  };

  const handleResetAutoCounter = async () => {
    try {
      const next = await resetAutoNotifyCounterRecord(
        autoNotify,
        useFirestore
      );
      setAutoNotify(next);
      pushToast('Auto notification counter reset to 0', 'info');
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to reset auto notification counter',
        'error'
      );
    }
  };

  const recordPushFailureOnly = useCallback(
    async (
      item: NotificationItem,
      postType: string,
      currentList: NotificationItem[],
      pushMessage: string
    ): Promise<NotificationDeliveryReport> => {
      try {
        const updatedList = await updateNotificationFcmResult(
          item.id,
          {
            fcmStatus: 'failed',
            fcmMessageId: '',
            fcmError: pushMessage,
          },
          currentList,
          useFirestore
        );
        setNotifications(updatedList);
      } catch {
        // Keep UI responsive even if merge write fails
      }

      const report: NotificationDeliveryReport = {
        notification: {
          ...item,
          fcmStatus: 'failed',
          fcmMessageId: '',
          fcmError: pushMessage,
          postType,
        },
        postType,
        firestoreSaved: useFirestore,
        pushState: 'failed',
        pushMessage,
        updatedAt: new Date().toISOString(),
      };
      setLastPushDelivery(report);

      const queueLabel = useFirestore
        ? 'Saved to Firestore ✓'
        : 'Saved locally ✓';
      pushToast(`${queueLabel} / Push failed: ${pushMessage}`, 'error');
      return report;
    },
    [useFirestore, pushToast]
  );

  const deliverNotificationFcmPush = useCallback(
    async (
      item: NotificationItem,
      postType: string,
      currentList: NotificationItem[]
    ): Promise<NotificationDeliveryReport> => {
      const result = await sendFcmTopicNotification({
        notification: item,
        postType,
        getAccessToken: () => getCachedPushAccessToken(),
        requestFreshToken: async (forceConsent = true) =>
          requestPushAuthToken(forceConsent),
        onTokenExpired: (reason) => {
          setPushToken(null);
          setPushAuthNotice(
            reason ||
              'Firebase Push token expired or lacked messaging permission — click Continue with Google (Firebase Push).'
          );
        },
      });

      const pushState: 'sent' | 'failed' = result.ok ? 'sent' : 'failed';
      const pushMessage = result.ok
        ? 'Push sent to closed phones ✓'
        : result.error || 'FCM push failed.';

      try {
        const updatedList = await updateNotificationFcmResult(
          item.id,
          {
            fcmStatus: pushState,
            fcmMessageId: result.messageId,
            fcmError: result.ok ? '' : pushMessage,
          },
          currentList,
          useFirestore
        );
        setNotifications(updatedList);
      } catch {
        // Keep UI responsive even if merge write fails
      }

      const report: NotificationDeliveryReport = {
        notification: {
          ...item,
          fcmStatus: pushState,
          fcmMessageId: result.messageId,
          fcmError: result.ok ? '' : pushMessage,
          postType,
        },
        postType,
        firestoreSaved: useFirestore,
        pushState,
        pushMessage,
        messageId: result.messageId,
        updatedAt: new Date().toISOString(),
      };
      setLastPushDelivery(report);

      const queueLabel = useFirestore
        ? 'Saved to Firestore ✓'
        : 'Saved locally ✓';
      if (result.ok) {
        pushToast(`${queueLabel} / Push sent to closed phones ✓`, 'success');
      } else {
        pushToast(`${queueLabel} / Push failed: ${pushMessage}`, 'error');
      }
      return report;
    },
    [requestPushAuthToken, useFirestore, pushToast]
  );

  const handleRetryNotificationPush = useCallback(
    async (item: NotificationItem) => {
      setRetryingPush(true);
      try {
        const matched = item.targetId
          ? posts.find((p) => p.id === item.targetId)
          : undefined;
        const resolvedType =
          item.postType ||
          (matched ? (matched.type === 'video' ? 'video' : 'image') : '');

        if (!getCachedPushAccessToken()) {
          const authResult = await requestPushAuthToken(true);
          if (!authResult.accessToken) {
            await recordPushFailureOnly(
              item,
              resolvedType,
              notifications,
              authResult.errorMessage ||
                'Firebase Push sign-in was cancelled — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.'
            );
            return;
          }
        }

        await deliverNotificationFcmPush(item, resolvedType, notifications);
      } finally {
        setRetryingPush(false);
      }
    },
    [
      deliverNotificationFcmPush,
      notifications,
      posts,
      recordPushFailureOnly,
      requestPushAuthToken,
    ]
  );

  const handleSendAutoNow = async () => {
    try {
      let preAuthResult: FreshTokenResult | null = null;
      if (!getCachedPushAccessToken()) {
        preAuthResult = await requestPushAuthToken(true);
      }
      const res = await sendAutoNotificationNow(
        autoNotify,
        posts,
        notifications,
        useFirestore
      );
      setAutoNotify(res.settings);
      setNotifications(res.notifications);

      if (preAuthResult && !preAuthResult.accessToken) {
        await recordPushFailureOnly(
          res.createdNotification,
          res.createdNotification.postType || '',
          res.notifications,
          preAuthResult.errorMessage ||
            'Firebase Push sign-in was cancelled — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.'
        );
        return;
      }

      await deliverNotificationFcmPush(
        res.createdNotification,
        res.createdNotification.postType || '',
        res.notifications
      );
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : 'Failed to send auto notification',
        'error'
      );
    }
  };

  const handleSendNotification = async (item: NotificationItem) => {
    let preAuthResult: FreshTokenResult | null = null;
    if (!getCachedPushAccessToken()) {
      preAuthResult = await requestPushAuthToken(true);
    }

    const next = await createNotificationRecord(
      item,
      notifications,
      useFirestore
    );
    setNotifications(next);

    if (preAuthResult && !preAuthResult.accessToken) {
      await recordPushFailureOnly(
        item,
        item.postType || '',
        next,
        preAuthResult.errorMessage ||
          'Firebase Push sign-in was cancelled — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.'
      );
      return;
    }

    await deliverNotificationFcmPush(item, item.postType || '', next);
  };

  const handleDeleteNotification = async (item: NotificationItem) => {
    try {
      const next = await deleteNotificationRecord(
        item.id,
        notifications,
        useFirestore
      );
      setNotifications(next);
      pushToast('Notification deleted', 'success');
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to delete notification',
        'error'
      );
    }
  };

  const handleSaveAndConnectFirebase = async (
    nextConfig: FirebaseConfigState
  ) => {
    saveFirebaseConfigToStorage(nextConfig);
    setFirebaseConfig(nextConfig);

    try {
      await testFirestoreConnection(nextConfig);
      await hydrateData(nextConfig, true);
      pushToast(`Connected to Firestore (${nextConfig.projectId})`, 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to connect to Firebase.';
      setConnectionError(message);
      setConnectionMode('error');
      pushToast(message, 'error');
    }
  };

  const handleResetToLiveDefault = async () => {
    saveFirebaseConfigToStorage(LIVE_FIREBASE_CONFIG);
    setFirebaseConfig(LIVE_FIREBASE_CONFIG);
    await hydrateData(LIVE_FIREBASE_CONFIG, true);
    pushToast('Restored AnyPrompt live Firebase config', 'success');
  };

  const handleSeedFirestore = async () => {
    try {
      const seeded = await seedMissingDefaultsToFirestore(firebaseConfig);
      await hydrateData(firebaseConfig, false);
      pushToast(
        seeded > 0
          ? `Created ${seeded} missing settings documents in Firestore`
          : 'All settings documents already exist in Firestore',
        'info'
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Failed to seed Firestore',
        'error'
      );
    }
  };

  const handleQuickAddPost = (type: 'video' | 'image') => {
    setActiveNav(type === 'video' ? 'video-posts' : 'image-posts');
    setOpenNewPostSignal(true);
  };

  const videoPostCount = posts.filter((p) => p.type === 'video').length;
  const imagePostCount = posts.filter(
    (p) => p.type === 'image' || p.type === 'photo'
  ).length;
  const featuredPostCount = posts.filter((p) => p.isFeatured).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b] text-zinc-100">
      <TopBar
        mode={connectionMode}
        projectId={firebaseConfig.projectId}
        appName={appSettings.appName}
        onOpenMenu={() => setMobileMenuOpen(true)}
        onOpenFirebase={() => setActiveNav('firebase')}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          active={activeNav}
          onSelect={setActiveNav}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          videoPostCount={videoPostCount}
          imagePostCount={imagePostCount}
          featuredPostCount={featuredPostCount}
          categoryCount={categories.length}
          mode={connectionMode}
          projectId={firebaseConfig.projectId}
          appName={appSettings.appName}
        />

        <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">
            {lastPushDelivery &&
              lastPushDelivery.pushState === 'failed' &&
              activeNav !== 'notifications' && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-semibold text-white">
                      Saved to Firestore ✓ · Background push failed
                    </div>
                    <div className="break-words text-amber-200/90">
                      {lastPushDelivery.pushMessage}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={retryingPush || pushSigningIn}
                      onClick={() =>
                        handleRetryNotificationPush(
                          lastPushDelivery.notification
                        )
                      }
                      className="orange-gradient orange-gradient-hover rounded-lg px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                    >
                      {retryingPush
                        ? 'Retrying...'
                        : pushToken
                          ? 'Retry Push'
                          : 'Continue with Google (Firebase Push) & Retry'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLastPushDelivery(null)}
                      className="rounded-lg border border-amber-500/30 px-2.5 py-1.5 text-xs text-amber-200 hover:bg-amber-500/20"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            {loading ? (
              <div className="space-y-4">
                <div className="h-8 w-48 animate-pulse rounded-lg bg-[#16161b]" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-28 animate-pulse rounded-xl border border-[#222229] bg-[#111114]"
                    />
                  ))}
                </div>
                <div className="h-72 animate-pulse rounded-xl border border-[#222229] bg-[#111114]" />
              </div>
            ) : activeNav === 'dashboard' ? (
              <DashboardView
                posts={posts}
                categories={categories}
                notifications={notifications}
                ads={ads}
                pagination={pagination}
                appSettings={appSettings}
                updateSettings={appUpdate}
                studio={studio}
                mode={connectionMode}
                projectId={firebaseConfig.projectId}
                onNavigate={setActiveNav}
                onAddPost={handleQuickAddPost}
              />
            ) : activeNav === 'video-posts' ? (
              <PostsView
                key="video-posts"
                mediaMode="video"
                posts={posts}
                categories={categories}
                openNewSignal={openNewPostSignal}
                onClearNewSignal={() => setOpenNewPostSignal(false)}
                onSavePost={handleSavePost}
                onDeletePost={handleDeletePost}
                onInfoToast={(msg) => pushToast(msg, 'info')}
                driveConnected={Boolean(driveUser && driveToken)}
                driveFolderName={driveStorage.folderName || 'AnyPrompt Media'}
                driveSigningIn={driveSigningIn}
                onDriveSignIn={handleDriveSignIn}
                onOpenDriveSettings={() => setActiveNav('settings')}
                onUploadMediaToDrive={handleUploadMediaToDrive}
              />
            ) : activeNav === 'image-posts' ? (
              <PostsView
                key="image-posts"
                mediaMode="image"
                posts={posts}
                categories={categories}
                openNewSignal={openNewPostSignal}
                onClearNewSignal={() => setOpenNewPostSignal(false)}
                onSavePost={handleSavePost}
                onDeletePost={handleDeletePost}
                onInfoToast={(msg) => pushToast(msg, 'info')}
                driveConnected={Boolean(driveUser && driveToken)}
                driveFolderName={driveStorage.folderName || 'AnyPrompt Media'}
                driveSigningIn={driveSigningIn}
                onDriveSignIn={handleDriveSignIn}
                onOpenDriveSettings={() => setActiveNav('settings')}
                onUploadMediaToDrive={handleUploadMediaToDrive}
              />
            ) : activeNav === 'featured-posts' ? (
              <FeaturedPostsView
                posts={posts}
                onSaveFeaturedChanges={handleSaveFeaturedChanges}
              />
            ) : activeNav === 'categories' ? (
              <CategoriesView
                categories={categories}
                posts={posts}
                onSaveCategory={handleSaveCategory}
                onDeleteCategory={handleDeleteCategory}
              />
            ) : activeNav === 'ads' ? (
              <AdsView
                ads={ads}
                onSave={handleSaveAds}
                onReload={handleReloadAds}
              />
            ) : activeNav === 'pagination' ? (
              <PaginationView
                pagination={pagination}
                onSave={handleSavePagination}
                onReload={handleReloadPagination}
              />
            ) : activeNav === 'notifications' ? (
              <NotificationsView
                notifications={notifications}
                autoNotify={autoNotify}
                posts={posts}
                onSaveAutoNotify={handleSaveAutoNotify}
                onResetAutoCounter={handleResetAutoCounter}
                onSendAutoNow={handleSendAutoNow}
                onSendNotification={handleSendNotification}
                onDeleteNotification={handleDeleteNotification}
                pushConnected={Boolean(pushUser && pushToken)}
                pushUserEmail={
                  pushUser?.email ?? getLastKnownPushEmail() ?? ''
                }
                pushSigningIn={pushSigningIn}
                pushAuthNotice={pushAuthNotice}
                lastPushDelivery={lastPushDelivery}
                retryingPush={retryingPush}
                onRetryPush={handleRetryNotificationPush}
                onDismissPushStatus={() => setLastPushDelivery(null)}
                onPushSignIn={handlePushSignIn}
                onPushSignOut={handlePushSignOut}
              />
            ) : activeNav === 'settings' ? (
              <SettingsView
                settings={appSettings}
                studio={studio}
                updateSettings={appUpdate}
                autoNotify={autoNotify}
                driveStorage={driveStorage}
                driveUser={driveUser}
                driveToken={driveToken}
                driveAuthChecking={driveAuthChecking}
                driveSigningIn={driveSigningIn}
                driveAuthNotice={driveAuthNotice}
                posts={posts}
                onSaveBranding={handleSaveBranding}
                onSaveLinksAndPolicy={handleSaveLinksAndPolicy}
                onSaveUpdateSettings={handleSaveAppUpdate}
                onSaveAutoNotify={handleSaveAutoNotify}
                onResetAutoCounter={handleResetAutoCounter}
                onSendAutoNow={handleSendAutoNow}
                onDriveSignIn={handleDriveSignIn}
                onDriveSignOut={handleDriveSignOut}
                onDriveAuthExpired={handleDriveAuthExpired}
                onSaveDriveStorage={handleSaveDriveStorage}
                onOpenStudio={() => setActiveNav('studio')}
                onToast={pushToast}
              />
            ) : activeNav === 'studio' ? (
              <StudioInfoView
                studio={studio}
                madeByText={appSettings.madeByText}
                onSave={handleSaveStudio}
              />
            ) : (
              <FirebaseSetupView
                config={firebaseConfig}
                mode={connectionMode}
                connectionError={connectionError}
                onSaveAndConnect={handleSaveAndConnectFirebase}
                onResetToLiveDefault={handleResetToLiveDefault}
                onSeedFirestore={handleSeedFirestore}
              />
            )}
          </div>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
