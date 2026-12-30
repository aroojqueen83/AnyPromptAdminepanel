import {
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import { LIVE_FIREBASE_CONFIG } from '../data/defaults';
import type { NotificationItem } from '../types';

export const FCM_PROJECT_ID = 'anyprompt-ee80d';
export const FCM_TOPIC = 'anyprompt_all';
export const FCM_ANDROID_CHANNEL_ID = 'anyprompt_notifications';
export const FCM_SEND_ENDPOINT = `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT_ID}/messages:send`;

// PUSH sign-in requests ONLY profile/email + firebase.messaging.
// NEVER add drive.file or any Google Drive scope here.
export const FCM_MESSAGING_SCOPES = [
  'https://www.googleapis.com/auth/firebase.messaging',
];

const PUSH_AUTH_APP_NAME = 'anyprompt-push-auth';
const LAST_PUSH_EMAIL_KEY = 'anyprompt_last_push_email';

const appletConfigModules = import.meta.glob<FirebaseOptions>(
  '/firebase-applet-config.json',
  { eager: true, import: 'default' }
);

function resolvePushFirebaseConfig(): FirebaseOptions {
  const loaded = appletConfigModules['/firebase-applet-config.json'];
  if (loaded && typeof loaded === 'object' && loaded.apiKey && loaded.projectId) {
    return loaded;
  }
  return LIVE_FIREBASE_CONFIG;
}

let pushAuthApp: FirebaseApp | null = null;
let pushAuthInstance: Auth | null = null;

// In-memory only — NEVER stored in localStorage or sessionStorage
let cachedPushAccessToken: string | null = null;
let isPushSigningIn = false;

export function getLastKnownPushEmail(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const val = window.localStorage.getItem(LAST_PUSH_EMAIL_KEY)?.trim();
    return val || undefined;
  } catch {
    return undefined;
  }
}

function saveLastKnownPushEmail(email?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = (email ?? '').trim();
    if (trimmed) {
      window.localStorage.setItem(LAST_PUSH_EMAIL_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function clearLastKnownPushEmail(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LAST_PUSH_EMAIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getPushAuth(): Auth {
  if (pushAuthInstance) return pushAuthInstance;
  const existing = getApps().find((a) => a.name === PUSH_AUTH_APP_NAME);
  pushAuthApp =
    existing ?? initializeApp(resolvePushFirebaseConfig(), PUSH_AUTH_APP_NAME);
  pushAuthInstance = getAuth(pushAuthApp);
  return pushAuthInstance;
}

function createPushProvider(
  loginHintEmail?: string,
  forceConsent = true
): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of FCM_MESSAGING_SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {};
  if (loginHintEmail) {
    params.login_hint = loginHintEmail;
  }
  if (forceConsent) {
    params.prompt = 'consent';
  }
  if (Object.keys(params).length > 0) {
    provider.setCustomParameters(params);
  }
  return provider;
}

export function initPushAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
  onUserWithoutToken?: (user: User) => void
): () => void {
  const auth = getPushAuth();
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      saveLastKnownPushEmail(user.email);
      if (cachedPushAccessToken) {
        onAuthSuccess?.(user, cachedPushAccessToken);
      } else if (!isPushSigningIn) {
        cachedPushAccessToken = null;
        if (onUserWithoutToken) {
          onUserWithoutToken(user);
        } else {
          onAuthFailure?.();
        }
      }
    } else {
      cachedPushAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInForFirebasePush(
  loginHintEmail?: string,
  forceConsent = true
): Promise<{
  user: User;
  accessToken: string;
}> {
  const auth = getPushAuth();
  const hint =
    loginHintEmail ||
    auth.currentUser?.email ||
    getLastKnownPushEmail() ||
    undefined;
  const provider = createPushProvider(hint, forceConsent);
  try {
    isPushSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Firebase Auth sign-in succeeded, but Google OAuth returned no messaging accessToken.'
      );
    }
    cachedPushAccessToken = credential.accessToken;
    saveLastKnownPushEmail(result.user.email);
    return { user: result.user, accessToken: cachedPushAccessToken };
  } finally {
    isPushSigningIn = false;
  }
}

export function getCachedPushAccessToken(): string | null {
  return cachedPushAccessToken;
}

export function clearCachedPushAccessToken(): void {
  cachedPushAccessToken = null;
}

export async function signOutFromFirebasePush(): Promise<void> {
  const auth = getPushAuth();
  await auth.signOut();
  cachedPushAccessToken = null;
  clearLastKnownPushEmail();
}

export function formatFirebaseAuthDiagnostic(err: unknown): {
  code: string;
  rawMessage: string;
  cancelReason: 'cancelled' | 'popup-blocked' | 'error';
  formatted: string;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '').trim()
      : '';
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message ?? '')
        : String(err || 'Unknown Firebase Auth error');
  const currentHost =
    typeof window !== 'undefined' && window.location?.host
      ? window.location.host
      : 'aroojqueen83.github.io';

  if (code === 'auth/popup-blocked') {
    return {
      code,
      rawMessage,
      cancelReason: 'popup-blocked',
      formatted: `${code}: Browser blocked the Google sign-in popup for ${currentHost}. Allow popups for aroojqueen83.github.io (and ${currentHost}) in browser settings, then click Retry Push. (${rawMessage})`,
    };
  }

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/user-cancelled'
  ) {
    return {
      code,
      rawMessage,
      cancelReason: 'cancelled',
      formatted: `${code}: Google sign-in popup was closed/cancelled before finishing — push did NOT go. Notification is saved in Firestore; click Retry Push to sign in and send. (${rawMessage})`,
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      rawMessage,
      cancelReason: 'error',
      formatted: `${code}: "${currentHost}" is not in Firebase Console → Authentication → Settings → Authorized domains for project ${FCM_PROJECT_ID}. (${rawMessage})`,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      rawMessage,
      cancelReason: 'error',
      formatted: `${code}: Google sign-in provider is not enabled in Firebase Console → Authentication → Sign-in method for project ${FCM_PROJECT_ID}. (${rawMessage})`,
    };
  }

  if (
    code.toLowerCase().includes('access_denied') ||
    rawMessage.toLowerCase().includes('access_denied')
  ) {
    return {
      code: code || 'access_denied',
      rawMessage,
      cancelReason: 'error',
      formatted: `${code || 'access_denied'}: Google OAuth consent was denied. Check OAuth Test Users / firebase.messaging consent for ${FCM_PROJECT_ID}. (${rawMessage})`,
    };
  }

  const label = code ? `${code}: ${rawMessage}` : rawMessage;
  return {
    code,
    rawMessage,
    cancelReason: 'error',
    formatted: `${label} — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.`,
  };
}

export interface FcmSendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
  httpStatus?: number;
}

export interface FcmMessagePayload {
  message: {
    topic: string;
    notification: {
      title: string;
      body: string;
      image?: string;
    };
    data: {
      notificationId: string;
      postId: string;
      postType: string;
      type: string;
    };
    android: {
      priority: 'HIGH';
      notification: {
        channel_id: string;
        image?: string;
      };
    };
  };
}

export function getValidHttpsImageUrl(raw?: string): string | undefined {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Relative, data:, or malformed URLs are excluded from FCM notification.image
  }
  return undefined;
}

export function buildFcmTopicMessage(
  notification: NotificationItem,
  postType = ''
): FcmMessagePayload {
  const title = notification.title.trim() || 'AnyPrompt';
  const body = notification.body.trim();
  const validImage = getValidHttpsImageUrl(notification.imageUrl);

  const notificationObj: FcmMessagePayload['message']['notification'] = {
    title,
    body,
  };
  if (validImage) {
    notificationObj.image = validImage;
  }

  const androidNotification: FcmMessagePayload['message']['android']['notification'] =
    {
      channel_id: FCM_ANDROID_CHANNEL_ID,
    };
  if (validImage) {
    androidNotification.image = validImage;
  }

  return {
    message: {
      topic: FCM_TOPIC,
      notification: notificationObj,
      data: {
        notificationId: String(notification.id || ''),
        postId: String(notification.targetId || ''),
        postType: String(postType || notification.postType || ''),
        type: String(notification.notificationType || 'manual'),
      },
      android: {
        priority: 'HIGH',
        notification: androidNotification,
      },
    },
  };
}

interface GoogleApiErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: Array<{
      reason?: string;
      metadata?: Record<string, string>;
    }>;
  };
}

function parseFcmError(
  status: number,
  body: GoogleApiErrorBody | null,
  rawText: string
): {
  formatted: string;
  isUnauthenticated: boolean;
  isForbidden: boolean;
  isInsufficientScope: boolean;
} {
  const apiStatus = body?.error?.status || '';
  const apiMsg = body?.error?.message || '';
  const reasons = (body?.error?.details ?? [])
    .map((d) => d.reason || '')
    .filter(Boolean);

  const isInsufficientScope =
    status === 403 &&
    (reasons.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
      apiMsg.toLowerCase().includes('insufficient authentication scopes') ||
      apiMsg.toLowerCase().includes('insufficient permission'));

  const isUnauthenticated =
    status === 401 || apiStatus === 'UNAUTHENTICATED';
  const isForbidden = status === 403;

  const compactRaw = rawText.replace(/\s+/g, ' ').trim().slice(0, 280);

  if (apiMsg) {
    const prefix = apiStatus ? `FCM HTTP ${status} (${apiStatus})` : `FCM HTTP ${status}`;
    const reasonText = reasons.length ? ` [${reasons.join(', ')}]` : '';
    return {
      formatted: `${prefix}${reasonText}: ${apiMsg}`,
      isUnauthenticated,
      isForbidden,
      isInsufficientScope,
    };
  }

  const fallback = compactRaw
    ? `FCM HTTP ${status}: ${compactRaw}`
    : `FCM HTTP ${status}: Empty error response from FCM`;
  return {
    formatted: fallback,
    isUnauthenticated,
    isForbidden,
    isInsufficientScope,
  };
}

async function postFcmMessage(
  accessToken: string,
  payload: FcmMessagePayload
): Promise<{
  ok: boolean;
  status: number;
  messageId?: string;
  errorFormatted?: string;
  isUnauthenticated: boolean;
  isForbidden: boolean;
  isInsufficientScope: boolean;
}> {
  const res = await fetch(FCM_SEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  let parsed: (GoogleApiErrorBody & { name?: string }) | null = null;
  try {
    parsed = rawText
      ? (JSON.parse(rawText) as GoogleApiErrorBody & { name?: string })
      : null;
  } catch {
    parsed = null;
  }

  if (res.ok) {
    return {
      ok: true,
      status: res.status,
      messageId: parsed?.name || '',
      isUnauthenticated: false,
      isForbidden: false,
      isInsufficientScope: false,
    };
  }

  const errInfo = parseFcmError(res.status, parsed, rawText);
  return {
    ok: false,
    status: res.status,
    errorFormatted: errInfo.formatted,
    isUnauthenticated: errInfo.isUnauthenticated,
    isForbidden: errInfo.isForbidden,
    isInsufficientScope: errInfo.isInsufficientScope,
  };
}

export interface FreshTokenResult {
  accessToken: string | null;
  cancelReason?: 'cancelled' | 'popup-blocked' | 'error';
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Shared FCM HTTP v1 sender used by BOTH manual notifications and automatic
 * new-post notifications. Uses ONLY the dedicated Firebase Push token (messaging
 * scope only, never Drive). Clears stale tokens on 401/403 and prompts Push
 * sign-in with consent before retrying once automatically.
 */
export async function sendFcmTopicNotification(options: {
  notification: NotificationItem;
  postType?: string;
  getAccessToken: () => string | null;
  requestFreshToken: (forceConsent?: boolean) => Promise<FreshTokenResult>;
  onTokenExpired?: (reason?: string) => void;
}): Promise<FcmSendResult> {
  const {
    notification,
    postType = '',
    getAccessToken,
    requestFreshToken,
    onTokenExpired,
  } = options;

  const payload = buildFcmTopicMessage(notification, postType);

  let token = getAccessToken();
  if (!token) {
    const authResult = await requestFreshToken(true);
    if (!authResult.accessToken) {
      return {
        ok: false,
        error:
          authResult.errorMessage ||
          'Firebase Push sign-in was cancelled — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.',
      };
    }
    token = authResult.accessToken;
  }

  try {
    const firstAttempt = await postFcmMessage(token, payload);
    if (firstAttempt.ok) {
      return {
        ok: true,
        messageId: firstAttempt.messageId,
        httpStatus: firstAttempt.status,
      };
    }

    if (firstAttempt.isUnauthenticated || firstAttempt.isInsufficientScope) {
      clearCachedPushAccessToken();
      onTokenExpired?.(firstAttempt.errorFormatted);

      const refreshed = await requestFreshToken(true);
      if (!refreshed.accessToken) {
        return {
          ok: false,
          httpStatus: firstAttempt.status,
          error:
            refreshed.errorMessage ||
            firstAttempt.errorFormatted ||
            'Firebase Push sign-in was cancelled — push did NOT go. Notification is saved in Firestore; click Retry Push to try again.',
        };
      }

      const retryAttempt = await postFcmMessage(refreshed.accessToken, payload);
      if (retryAttempt.ok) {
        return {
          ok: true,
          messageId: retryAttempt.messageId,
          httpStatus: retryAttempt.status,
        };
      }

      if (retryAttempt.isUnauthenticated || retryAttempt.isForbidden) {
        clearCachedPushAccessToken();
        onTokenExpired?.(retryAttempt.errorFormatted);
      }

      return {
        ok: false,
        httpStatus: retryAttempt.status,
        error: retryAttempt.errorFormatted || 'FCM push retry failed.',
      };
    }

    if (firstAttempt.isForbidden) {
      clearCachedPushAccessToken();
      onTokenExpired?.(firstAttempt.errorFormatted);
    }

    return {
      ok: false,
      httpStatus: firstAttempt.status,
      error: firstAttempt.errorFormatted || 'FCM push failed.',
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Network error contacting FCM (${FCM_SEND_ENDPOINT}): ${err.message}`
          : `Network error contacting FCM (${FCM_SEND_ENDPOINT}).`,
    };
  }
}
