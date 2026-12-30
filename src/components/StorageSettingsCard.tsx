import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  ExternalLink,
  Film,
  Folder,
  FolderCheck,
  FolderSync,
  HardDrive,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { DriveStorageSettings } from '../types';
import {
  DriveAuthError,
  buildDriveFolderUrl,
  deleteDriveFile,
  ensureDriveStorageFolders,
  formatBytes,
  listDriveFolderFiles,
  uploadBlobToDrive,
  type DriveMediaFile,
} from '../services/driveService';
import { compressImageUnder100KB } from '../utils/imageCompression';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmDialog, FieldLabel, formatDateTime, inputClassName } from './ui';

export function StorageSettingsCard({
  storage,
  driveUser,
  driveToken,
  driveAuthChecking,
  driveSigningIn,
  driveAuthNotice,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onSaveStorage,
  onToast,
}: {
  storage: DriveStorageSettings;
  driveUser: User | null;
  driveToken: string | null;
  driveAuthChecking: boolean;
  driveSigningIn: boolean;
  driveAuthNotice?: string;
  onSignIn: () => Promise<unknown>;
  onSignOut: () => Promise<void>;
  onAuthExpired: () => void;
  onSaveStorage: (next: DriveStorageSettings) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const [folderNameInput, setFolderNameInput] = useState(
    storage.folderName || 'AnyPrompt Media'
  );
  const [syncingFolders, setSyncingFolders] = useState(false);

  const [activeTab, setActiveTab] = useState<'image' | 'video'>('image');
  const [files, setFiles] = useState<DriveMediaFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [filesError, setFilesError] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileName, setUploadFileName] = useState('');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DriveMediaFile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFolderNameInput(storage.folderName || 'AnyPrompt Media');
  }, [storage.folderName]);

  const activeFolderId =
    activeTab === 'image' ? storage.imagesFolderId : storage.videosFolderId;
  const foldersReady = Boolean(
    storage.rootFolderId && storage.imagesFolderId && storage.videosFolderId
  );

  const fetchFiles = useCallback(async () => {
    if (!driveToken || !activeFolderId) {
      setFiles([]);
      setFilesError('');
      return;
    }
    setLoadingFiles(true);
    setFilesError('');
    try {
      const list = await listDriveFolderFiles(
        driveToken,
        activeFolderId,
        activeTab
      );
      setFiles(list);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      setFilesError(
        err instanceof Error
          ? err.message
          : 'Could not load files from Google Drive.'
      );
    } finally {
      setLoadingFiles(false);
    }
  }, [driveToken, activeFolderId, activeTab, onAuthExpired]);

  useEffect(() => {
    if (driveToken && activeFolderId) {
      fetchFiles();
    } else {
      setFiles([]);
      setFilesError('');
    }
  }, [driveToken, activeFolderId, activeTab, fetchFiles]);

  const handleSyncFolders = async () => {
    if (!driveToken) return;
    setSyncingFolders(true);
    try {
      const cleanedName = folderNameInput.trim() || 'AnyPrompt Media';
      const synced = await ensureDriveStorageFolders(driveToken, {
        ...storage,
        folderName: cleanedName,
      });
      await onSaveStorage(synced);
      onToast(
        `Google Drive folders ready: ${synced.folderName} (Images & Videos)`,
        'success'
      );
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      onToast(
        err instanceof Error
          ? err.message
          : 'Failed to set up Google Drive folders.',
        'error'
      );
    } finally {
      setSyncingFolders(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !driveToken) return;

    setUploading(true);
    setUploadProgress(0);
    setUploadFileName(file.name);
    try {
      let current = storage;
      if (!current.imagesFolderId || !current.videosFolderId) {
        current = await ensureDriveStorageFolders(driveToken, {
          ...storage,
          folderName: folderNameInput.trim() || 'AnyPrompt Media',
        });
        await onSaveStorage(current);
      }

      let uploadPayload: Blob = file;
      let uploadName = file.name;
      let compressedNote = '';
      if (activeTab === 'image') {
        const compressed = await compressImageUnder100KB(file);
        uploadPayload = compressed.blob;
        uploadName = compressed.fileName;
        setUploadFileName(uploadName);
        compressedNote = ` (~${compressed.kb} KB)`;
      }

      const targetFolderId =
        activeTab === 'image' ? current.imagesFolderId : current.videosFolderId;
      await uploadBlobToDrive(
        driveToken,
        uploadPayload,
        uploadName,
        targetFolderId,
        activeTab,
        (pct) => setUploadProgress(pct)
      );
      onToast(
        `Uploaded "${uploadName}"${compressedNote} to ${current.folderName}/${activeTab === 'image' ? 'Images' : 'Videos'}`,
        'success'
      );
      await fetchFiles();
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
        return;
      }
      onToast(
        err instanceof Error ? err.message : 'Google Drive upload failed.',
        'error'
      );
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadFileName('');
    }
  };

  const handleCopyUrl = async (file: DriveMediaFile) => {
    try {
      await navigator.clipboard.writeText(file.directUrl);
      setCopiedId(file.id);
      onToast('Direct HTTPS link copied', 'info');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === file.id ? null : prev));
      }, 2000);
    } catch {
      onToast('Could not copy link to clipboard', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !driveToken) return;
    setDeleting(true);
    try {
      await deleteDriveFile(driveToken, deleteTarget.id);
      setFiles((prev) => prev.filter((f) => f.id !== deleteTarget.id));
      onToast(`Deleted "${deleteTarget.name}" from Google Drive`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDeleteTarget(null);
        onAuthExpired();
        return;
      }
      onToast(
        err instanceof Error
          ? err.message
          : 'Failed to delete file from Google Drive.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const userInitial = (
    driveUser?.displayName ||
    driveUser?.email ||
    'G'
  )
    .charAt(0)
    .toUpperCase();

  return (
    <section className="space-y-5 rounded-xl border border-[#222229] bg-[#111114] p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-[#ff9a24]" />
            <h2 className="text-sm font-semibold text-white">
              Google Drive Storage
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                driveToken && driveUser
                  ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                  : driveUser
                  ? 'border border-amber-500/35 bg-amber-500/15 text-amber-300'
                  : 'border border-zinc-700 bg-zinc-800/80 text-zinc-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  driveToken && driveUser
                    ? 'bg-emerald-400'
                    : driveUser
                    ? 'bg-amber-400'
                    : 'bg-zinc-500'
                }`}
              />
              {driveToken && driveUser
                ? 'Connected'
                : driveUser
                ? 'Session Paused'
                : 'Not Connected'}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Images, thumbnails, and media files only — all post fields,
            categories, notifications, and settings stay in Firebase Firestore.
            Only folder IDs sync to{' '}
            <span className="font-mono text-zinc-400">settings/storage</span>.
          </p>
        </div>
        <span className="rounded-md border border-[#24242d] bg-[#16161b] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
          settings/storage
        </span>
      </div>

      {driveAuthChecking ? (
        <div className="h-24 animate-pulse rounded-xl border border-[#1f1f27] bg-[#0c0c10]" />
      ) : !driveToken || !driveUser ? (
        <div className="space-y-4 rounded-xl border border-[#24242d] bg-[#0c0c10] p-5">
          {driveUser ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                {driveUser.photoURL ? (
                  <img
                    src={driveUser.photoURL}
                    alt={driveUser.displayName || 'Google account'}
                    className="h-10 w-10 shrink-0 rounded-full border border-[#2c2c35] object-cover"
                  />
                ) : (
                  <div className="orange-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white">
                    {userInitial}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-white">
                    {driveUser.displayName || 'Google Drive Account'}
                  </div>
                  <div className="truncate text-xs text-zinc-400">
                    {driveUser.email} · Tap resume to continue uploading
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <GoogleSignInButton
                  onClick={onSignIn}
                  loading={driveSigningIn}
                  label="Resume Drive"
                />
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#15151a] px-3 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1f1f27] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Switch</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-white">
                  Connect your Google Drive
                </div>
                <p className="max-w-xl text-xs leading-relaxed text-zinc-400">
                  Continue with Google to create and manage your dedicated{' '}
                  <span className="font-medium text-zinc-200">
                    {storage.folderName || 'AnyPrompt Media'}
                  </span>{' '}
                  folder with{' '}
                  <span className="font-medium text-zinc-200">Images</span> and{' '}
                  <span className="font-medium text-zinc-200">Videos</span>{' '}
                  subfolders and enable background push notifications (
                  <span className="font-mono text-[11px]">drive.file</span> &amp;{' '}
                  <span className="font-mono text-[11px]">
                    firebase.messaging
                  </span>{' '}
                  scopes).
                </p>
              </div>
              <div className="shrink-0">
                <GoogleSignInButton
                  onClick={onSignIn}
                  loading={driveSigningIn}
                  label="Continue with Google"
                />
              </div>
            </div>
          )}

          {foldersReady && (
            <div className="grid grid-cols-1 gap-3 border-t border-[#1e1e26] pt-4 sm:grid-cols-3">
              {[
                {
                  label: storage.folderName || 'AnyPrompt Media',
                  role: 'Root Folder',
                  id: storage.rootFolderId,
                  icon: FolderCheck,
                },
                {
                  label: 'Images',
                  role: 'Thumbnails & banners',
                  id: storage.imagesFolderId,
                  icon: ImageIcon,
                },
                {
                  label: 'Videos',
                  role: 'Reference videos',
                  id: storage.videosFolderId,
                  icon: Film,
                },
              ].map((folder) => {
                const Icon = folder.icon;
                return (
                  <a
                    key={folder.role}
                    href={buildDriveFolderUrl(folder.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-2 rounded-lg border border-[#24242d] bg-[#131318] px-3.5 py-2.5 transition-colors hover:border-[#ff7a18]/50 hover:bg-[#191920]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-[#ff9a24]" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-white">
                          {folder.label}
                        </div>
                        <div className="truncate text-[10px] text-zinc-500">
                          {folder.role}
                        </div>
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition-colors group-hover:text-[#ffab52]" />
                  </a>
                );
              })}
            </div>
          )}

          {driveAuthNotice && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              {driveAuthNotice}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Connected account bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
            <div className="flex min-w-0 items-center gap-3">
              {driveUser.photoURL ? (
                <img
                  src={driveUser.photoURL}
                  alt={driveUser.displayName || 'Google account'}
                  className="h-9 w-9 shrink-0 rounded-full border border-[#2c2c35] object-cover"
                />
              ) : (
                <div className="orange-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white">
                  {userInitial}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-white">
                  {driveUser.displayName || 'Google Drive Account'}
                </div>
                <div className="truncate text-xs text-zinc-400">
                  {driveUser.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#15151a] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1f1f27] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>

          {/* Folder configuration */}
          <div className="space-y-4 rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <FieldLabel htmlFor="drive-root-folder-name">
                  Root Folder Name
                </FieldLabel>
                <input
                  id="drive-root-folder-name"
                  type="text"
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  placeholder="AnyPrompt Media"
                  className={inputClassName}
                />
              </div>
              <button
                type="button"
                onClick={handleSyncFolders}
                disabled={syncingFolders}
                className="orange-gradient orange-gradient-hover inline-flex h-[38px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-medium text-white shadow-sm shadow-[#ff4d00]/20 disabled:opacity-60"
              >
                <FolderSync className="h-3.5 w-3.5" />
                <span>
                  {syncingFolders
                    ? 'Setting up...'
                    : foldersReady
                      ? 'Sync / Verify Folders'
                      : 'Setup Drive Folders'}
                </span>
              </button>
            </div>

            {foldersReady ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    label: storage.folderName || 'AnyPrompt Media',
                    role: 'Root Folder',
                    id: storage.rootFolderId,
                    icon: FolderCheck,
                  },
                  {
                    label: 'Images',
                    role: 'Thumbnails & banners',
                    id: storage.imagesFolderId,
                    icon: ImageIcon,
                  },
                  {
                    label: 'Videos',
                    role: 'Reference videos',
                    id: storage.videosFolderId,
                    icon: Film,
                  },
                ].map((folder) => {
                  const Icon = folder.icon;
                  return (
                    <a
                      key={folder.role}
                      href={buildDriveFolderUrl(folder.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-2 rounded-lg border border-[#24242d] bg-[#131318] px-3.5 py-2.5 transition-colors hover:border-[#ff7a18]/50 hover:bg-[#191920]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0 text-[#ff9a24]" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">
                            {folder.label}
                          </div>
                          <div className="truncate text-[10px] text-zinc-500">
                            {folder.role}
                          </div>
                        </div>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition-colors group-hover:text-[#ffab52]" />
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-dashed border-[#2d2d37] bg-[#121216] px-3.5 py-2.5 text-xs text-zinc-400">
                <Folder className="h-4 w-4 shrink-0 text-[#ff9a24]" />
                <span>
                  Click <strong className="text-zinc-200">Setup Drive Folders</strong>{' '}
                  to create <strong className="text-zinc-200">{folderNameInput.trim() || 'AnyPrompt Media'}</strong>{' '}
                  with <strong className="text-zinc-200">Images</strong> and{' '}
                  <strong className="text-zinc-200">Videos</strong> subfolders in
                  your Google Drive.
                </span>
              </div>
            )}

            {storage.updatedAt && (
              <p className="text-[11px] text-zinc-500">
                Last synced: {formatDateTime(storage.updatedAt)}
              </p>
            )}
          </div>

          {/* Media file browser */}
          {foldersReady && (
            <div className="space-y-4 rounded-xl border border-[#1f1f27] bg-[#0c0c10] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center rounded-lg border border-[#26262e] bg-[#141418] p-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('image')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'image'
                        ? 'orange-gradient text-white shadow-sm shadow-[#ff4d00]/25'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Images</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('video')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeTab === 'video'
                        ? 'orange-gradient text-white shadow-sm shadow-[#ff4d00]/25'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Videos</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fetchFiles}
                    disabled={loadingFiles}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c2c35] bg-[#15151a] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-[#1e1e26] hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={activeTab === 'image' ? 'image/*' : 'video/*'}
                    onChange={handleUploadFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff7a18]/40 bg-[#ff7a18]/15 px-3 py-1.5 text-xs font-medium text-[#ffb14d] transition-colors hover:bg-[#ff7a18]/25 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploading
                        ? 'Uploading...'
                        : activeTab === 'image'
                          ? 'Upload Image'
                          : 'Upload Video'}
                    </span>
                  </button>
                </div>
              </div>

              {uploading && (
                <div className="space-y-1.5 rounded-lg border border-[#24242d] bg-[#131318] px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate text-zinc-200">
                      Uploading {uploadFileName}
                    </span>
                    <span className="font-mono tabular-nums text-[#ffab52]">
                      {uploadProgress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="orange-gradient h-full transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {filesError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                  {filesError}
                </div>
              )}

              {loadingFiles ? (
                <div className="space-y-2">
                  {[0, 1].map((i) => (
                    <div
                      key={i}
                      className="h-14 animate-pulse rounded-lg border border-[#1f1f27] bg-[#131318]"
                    />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#26262f] px-4 py-8 text-center text-xs text-zinc-500">
                  No {activeTab === 'image' ? 'images' : 'videos'} uploaded to{' '}
                  <span className="font-mono text-zinc-400">
                    {storage.folderName || 'AnyPrompt Media'}/
                    {activeTab === 'image' ? 'Images' : 'Videos'}
                  </span>{' '}
                  yet.
                </div>
              ) : (
                <div className="divide-y divide-[#1c1c23] overflow-hidden rounded-lg border border-[#222229] bg-[#111115]">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {activeTab === 'image' ? (
                          <img
                            src={file.directUrl}
                            alt={file.name}
                            loading="lazy"
                            className="h-10 w-10 shrink-0 rounded-md border border-[#26262f] bg-[#0a0a0d] object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#26262f] bg-[#18181f] text-[#ff9a24]">
                            <Film className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-zinc-100">
                            {file.name}
                          </div>
                          <div className="font-mono text-[10px] text-zinc-500">
                            {formatBytes(file.sizeBytes)}
                            {file.createdTime
                              ? ` · ${formatDateTime(file.createdTime)}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(file)}
                          title="Copy direct HTTPS link"
                          className="inline-flex items-center gap-1 rounded-md border border-[#2a2a33] bg-[#16161c] px-2 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-[#22222b] hover:text-white"
                        >
                          {copiedId === file.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span className="hidden sm:inline">Copy Link</span>
                        </button>
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in Google Drive"
                          className="rounded-md border border-[#2a2a33] bg-[#16161c] p-1.5 text-zinc-400 transition-colors hover:bg-[#22222b] hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(file)}
                          title={`Delete ${file.name}`}
                          aria-label={`Delete ${file.name}`}
                          className="rounded-md border border-[#2a2a33] bg-[#16161c] p-1.5 text-zinc-400 transition-colors hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete file from Google Drive?"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.name}" from Google Drive? Any posts or notifications still referencing this link will stop loading it.`
            : ''
        }
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </section>
  );
}
