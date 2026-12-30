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
import type { DriveStorageSettings } from '../types';
import {
  MAX_IMAGE_UPLOAD_BYTES,
  compressImageUnder100KB,
} from '../utils/imageCompression';

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
];

export const GOOGLE_MESSAGING_SCOPES = [
  'https://www.googleapis.com/auth/firebase.messaging',
];

export const GOOGLE_AUTH_SCOPES = [
  ...GOOGLE_DRIVE_SCOPES,
  ...GOOGLE_MESSAGING_SCOPES,
];

const DRIVE_AUTH_APP_NAME = 'anyprompt-drive-auth';
const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const LAST_GOOGLE_EMAIL_KEY = 'anyprompt_last_google_email';

const appletConfigModules = import.meta.glob<FirebaseOptions>(
  '/firebase-applet-config.json',
  { eager: true, import: 'default' }
);

function resolveDriveFirebaseConfig(): FirebaseOptions {
  const loaded = appletConfigModules['/firebase-applet-config.json'];
  if (loaded && typeof loaded === 'object' && loaded.apiKey && loaded.projectId) {
    return loaded;
  }
  return LIVE_FIREBASE_CONFIG;
}

let driveAuthApp: FirebaseApp | null = null;
let driveAuthInstance: Auth | null = null;

// In-memory only — NEVER stored in localStorage or sessionStorage
let cachedAccessToken: string | null = null;
let cachedMessagingScopeGranted = false;
let isSigningIn = false;

export function getLastKnownGoogleEmail(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const val = window.localStorage.getItem(LAST_GOOGLE_EMAIL_KEY)?.trim();
    return val || undefined;
  } catch {
    return undefined;
  }
}

function saveLastKnownGoogleEmail(email?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = (email ?? '').trim();
    if (trimmed) {
      window.localStorage.setItem(LAST_GOOGLE_EMAIL_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function clearLastKnownGoogleEmail(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LAST_GOOGLE_EMAIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getDriveAuth(): Auth {
  if (driveAuthInstance) return driveAuthInstance;
  const existing = getApps().find((a) => a.name === DRIVE_AUTH_APP_NAME);
  driveAuthApp =
    existing ?? initializeApp(resolveDriveFirebaseConfig(), DRIVE_AUTH_APP_NAME);
  driveAuthInstance = getAuth(driveAuthApp);
  return driveAuthInstance;
}

function createDriveProvider(
  loginHintEmail?: string,
  forceConsent = false
): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_AUTH_SCOPES) {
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

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
  onUserWithoutToken?: (user: User) => void
): () => void {
  const auth = getDriveAuth();
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      saveLastKnownGoogleEmail(user.email);
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedMessagingScopeGranted = false;
        if (onUserWithoutToken) {
          onUserWithoutToken(user);
        } else {
          onAuthFailure?.();
        }
      }
    } else {
      cachedAccessToken = null;
      cachedMessagingScopeGranted = false;
      onAuthFailure?.();
    }
  });
}

export async function signInToGoogleDrive(
  loginHintEmail?: string,
  forceConsent = false
): Promise<{
  user: User;
  accessToken: string;
}> {
  const auth = getDriveAuth();
  const hint =
    loginHintEmail ||
    auth.currentUser?.email ||
    getLastKnownGoogleEmail() ||
    undefined;
  const provider = createDriveProvider(hint, forceConsent);
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not get Google OAuth access token.');
    }
    cachedAccessToken = credential.accessToken;
    cachedMessagingScopeGranted = true;
    saveLastKnownGoogleEmail(result.user.email);
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function hasMessagingScopeToken(): boolean {
  return Boolean(cachedAccessToken && cachedMessagingScopeGranted);
}

export function clearCachedDriveAccessToken(): void {
  cachedAccessToken = null;
  cachedMessagingScopeGranted = false;
}

export async function signOutFromGoogleDrive(): Promise<void> {
  const auth = getDriveAuth();
  await auth.signOut();
  cachedAccessToken = null;
  cachedMessagingScopeGranted = false;
  clearLastKnownGoogleEmail();
}

export class DriveAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'DriveAuthError';
    this.status = status;
  }
}

export interface DriveMediaFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdTime: string;
  webViewLink: string;
  directUrl: string;
  thumbnailLink?: string;
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function buildDriveFolderUrl(folderId: string): string {
  if (!folderId) return '';
  return `https://drive.google.com/drive/folders/${folderId}`;
}

export function buildDriveDirectUrl(
  fileId: string,
  kind: 'image' | 'video'
): string {
  if (kind === 'image') {
    return `https://lh3.googleusercontent.com/d/${fileId}=s1280`;
  }
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}

async function driveJsonFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers ?? {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError(
      'Google Drive session expired. Please sign in again.',
      401
    );
  }

  if (!res.ok) {
    let message = `Google Drive request failed (${res.status})`;
    try {
      const body = (await res.json()) as {
        error?: { message?: string };
      };
      if (body?.error?.message) {
        message = body.error.message;
      }
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

async function findFolderByName(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<string | null> {
  const clauses = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${escapeDriveQuery(name)}'`,
    `trashed = false`,
  ];
  if (parentId) {
    clauses.push(`'${escapeDriveQuery(parentId)}' in parents`);
  }
  const q = encodeURIComponent(clauses.join(' and '));
  const data = await driveJsonFetch<{ files?: Array<{ id: string }> }>(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name)&pageSize=5&spaces=drive`,
    accessToken
  );
  return data.files?.[0]?.id ?? null;
}

async function createFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  const created = await driveJsonFetch<{ id: string }>(
    `${DRIVE_API_BASE}/files?fields=id,name`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata),
    }
  );
  return created.id;
}

export async function verifyFolderExists(
  accessToken: string,
  folderId: string
): Promise<boolean> {
  if (!folderId) return false;
  try {
    const info = await driveJsonFetch<{ id: string; trashed?: boolean }>(
      `${DRIVE_API_BASE}/files/${encodeURIComponent(folderId)}?fields=id,trashed`,
      accessToken
    );
    return Boolean(info.id && !info.trashed);
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    return false;
  }
}

export async function ensureDriveStorageFolders(
  accessToken: string,
  current: DriveStorageSettings
): Promise<DriveStorageSettings> {
  const folderName = (current.folderName || 'AnyPrompt Media').trim() || 'AnyPrompt Media';

  let rootFolderId = current.rootFolderId;
  const rootExists = await verifyFolderExists(accessToken, rootFolderId);
  if (!rootExists) {
    const foundRoot = await findFolderByName(accessToken, folderName);
    rootFolderId = foundRoot ?? (await createFolder(accessToken, folderName));
  }

  let imagesFolderId = current.imagesFolderId;
  const imagesExists = await verifyFolderExists(accessToken, imagesFolderId);
  if (!imagesExists) {
    const foundImages = await findFolderByName(
      accessToken,
      'Images',
      rootFolderId
    );
    imagesFolderId =
      foundImages ?? (await createFolder(accessToken, 'Images', rootFolderId));
  }

  let videosFolderId = current.videosFolderId;
  const videosExists = await verifyFolderExists(accessToken, videosFolderId);
  if (!videosExists) {
    const foundVideos = await findFolderByName(
      accessToken,
      'Videos',
      rootFolderId
    );
    videosFolderId =
      foundVideos ?? (await createFolder(accessToken, 'Videos', rootFolderId));
  }

  return {
    folderName,
    rootFolderId,
    imagesFolderId,
    videosFolderId,
    updatedAt: new Date().toISOString(),
  };
}

export async function makeDriveFilePublic(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveJsonFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/permissions`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    }
  );
}

export async function uploadBlobToDrive(
  accessToken: string,
  blob: Blob,
  fileName: string,
  folderId: string,
  kind: 'image' | 'video',
  onProgress?: (percent: number) => void
): Promise<DriveMediaFile> {
  let finalBlob = blob;
  let finalFileName = fileName;
  if (kind === 'image' && finalBlob.size > MAX_IMAGE_UPLOAD_BYTES) {
    const compressed = await compressImageUnder100KB(finalBlob, {
      fileName: finalFileName,
      maxBytes: MAX_IMAGE_UPLOAD_BYTES,
    });
    finalBlob = compressed.blob;
    finalFileName = compressed.fileName;
  }

  const mimeType =
    finalBlob.type || (kind === 'video' ? 'video/mp4' : 'image/webp');

  const initRes = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id,name,mimeType,size,createdTime,webViewLink,thumbnailLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(finalBlob.size),
      },
      body: JSON.stringify({
        name: finalFileName,
        parents: [folderId],
      }),
    }
  );

  if (initRes.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError(
      'Google Drive session expired. Please sign in again.',
      401
    );
  }
  if (!initRes.ok) {
    throw new Error(`Could not start Google Drive upload (${initRes.status}).`);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return an upload session URL.');
  }

  const uploaded = await new Promise<{
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    createdTime?: string;
    webViewLink?: string;
    thumbnailLink?: string;
  }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        cachedAccessToken = null;
        reject(
          new DriveAuthError(
            'Google Drive session expired. Please sign in again.',
            401
          )
        );
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error('Invalid response received from Google Drive.'));
        }
      } else {
        reject(new Error(`Google Drive upload failed (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Google Drive.'));
    };

    xhr.send(finalBlob);
  });

  // Make the uploaded media publicly viewable so the app can display HTTPS links
  try {
    await makeDriveFilePublic(accessToken, uploaded.id);
  } catch (err) {
    if (err instanceof DriveAuthError) throw err;
    // Continue even if permission already exists or domain restricts public sharing
  }

  onProgress?.(100);

  return {
    id: uploaded.id,
    name: uploaded.name,
    mimeType: uploaded.mimeType || mimeType,
    sizeBytes: Number(uploaded.size ?? finalBlob.size) || 0,
    createdTime: uploaded.createdTime || new Date().toISOString(),
    webViewLink:
      uploaded.webViewLink ||
      `https://drive.google.com/file/d/${uploaded.id}/view`,
    directUrl: buildDriveDirectUrl(uploaded.id, kind),
    thumbnailLink: uploaded.thumbnailLink,
  };
}

export async function listDriveFolderFiles(
  accessToken: string,
  folderId: string,
  kind: 'image' | 'video'
): Promise<DriveMediaFile[]> {
  if (!folderId) return [];
  const q = encodeURIComponent(
    `'${escapeDriveQuery(folderId)}' in parents and mimeType != 'application/vnd.google-apps.folder' and trashed = false`
  );
  const data = await driveJsonFetch<{
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      createdTime?: string;
      webViewLink?: string;
      thumbnailLink?: string;
    }>;
  }>(
    `${DRIVE_API_BASE}/files?q=${q}&orderBy=createdTime desc&pageSize=100&fields=files(id,name,mimeType,size,createdTime,webViewLink,thumbnailLink)`,
    accessToken
  );

  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    sizeBytes: Number(f.size ?? 0) || 0,
    createdTime: f.createdTime || '',
    webViewLink:
      f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
    directUrl: buildDriveDirectUrl(f.id, kind),
    thumbnailLink: f.thumbnailLink,
  }));
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveJsonFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
