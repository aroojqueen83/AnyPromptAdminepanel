import type { NotificationItem } from '../types';
import { clearCachedDriveAccessToken } from './driveService';

export const FCM_PROJECT_ID = 'anyprompt-ee80d';
export const FCM_TOPIC = 'anyprompt_all';
export const FCM_ANDROID_CHANNEL_ID = 'anyprompt_notifications';
export const FCM_SEND_ENDPOINT = `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT_ID}/messages:send`;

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

  if (apiMsg) {
    const prefix = apiStatus ? `FCM ${status} (${apiStatus})` : `FCM ${status}`;
    return {
      formatted: `${prefix}: ${apiMsg}`,
      isUnauthenticated,
      isInsufficientScope,
    };
  }

  const fallback = rawText.trim()
    ? `FCM ${status}: ${rawText.trim().slice(0, 220)}`
    : `FCM request failed with HTTP ${status}`;
  return {
    formatted: fallback,
    isUnauthenticated,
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
  let parsed: GoogleApiErrorBody & { name?: string } | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as GoogleApiErrorBody & { name?: string }) : null;
  } catch {
    parsed = null;
  }

  if (res.ok) {
    return {
      ok: true,
      status: res.status,
      messageId: parsed?.name || '',
      isUnauthenticated: false,
      isInsufficientScope: false,
    };
  }

  const errInfo = parseFcmError(res.status, parsed, rawText);
  return {
    ok: false,
    status: res.status,
    errorFormatted: errInfo.formatted,
    isUnauthenticated: errInfo.isUnauthenticated,
    isInsufficientScope: errInfo.isInsufficientScope,
  };
}

export interface FreshTokenResult {
  accessToken: string | null;
  cancelReason?: 'cancelled' | 'popup-blocked' | 'error';
  errorMessage?: string;
}

/**
 * Shared FCM HTTP v1 sender used by BOTH manual notifications and automatic
 * new-post notifications. Automatically opens Continue with Google sign-in
 * (with consent prompt for drive.file + firebase.messaging) if token is missing,
 * expired (401), or lacks messaging scope (403), then retries once automatically.
 */
export async function sendFcmTopicNotification(options: {
  notification: NotificationItem;
  postType?: string;
  getAccessToken: () => string | null;
  requestFreshToken: (forceConsent?: boolean) => Promise<FreshTokenResult>;
  onTokenExpired?: () => void;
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
          'Google sign-in was cancelled — push did NOT go. Notification is saved in app tab; click Retry Push to try again.',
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
      clearCachedDriveAccessToken();
      onTokenExpired?.();

      const refreshed = await requestFreshToken(true);
      if (!refreshed.accessToken) {
        return {
          ok: false,
          httpStatus: firstAttempt.status,
          error:
            refreshed.errorMessage ||
            firstAttempt.errorFormatted ||
            'Google sign-in was cancelled — push did NOT go. Notification is saved in app tab; click Retry Push to try again.',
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

      if (retryAttempt.isUnauthenticated || retryAttempt.isInsufficientScope) {
        clearCachedDriveAccessToken();
        onTokenExpired?.();
      }

      return {
        ok: false,
        httpStatus: retryAttempt.status,
        error: retryAttempt.errorFormatted || 'FCM push retry failed.',
      };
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
          ? `Network error contacting FCM: ${err.message}`
          : 'Network error contacting FCM.',
    };
  }
}
