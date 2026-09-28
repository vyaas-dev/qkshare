"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  formatFileSize,
  getPublicAccessUrl,
  MAX_UPLOAD_BYTES,
  PASSWORD_STORAGE_KEY,
  validateUploadSize,
  type QkFile,
} from "@/lib/qkshare";

export function RootLoginForm() {
  const [password, setPassword] = useState<string | null>(null);
  const [files, setFiles] = useState<QkFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removingPath, setRemovingPath] = useState<string | null>(null);
  const [confirmRemovePath, setConfirmRemovePath] = useState<string | null>(null);
  const [fileSearch, setFileSearch] = useState("");
  const [restoring, setRestoring] = useState(true);

  const authenticate = useCallback(async (nextPassword: string) => {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nextPassword }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error ?? "Authentication failed");
    }

    sessionStorage.setItem(PASSWORD_STORAGE_KEY, nextPassword);
    setPassword(nextPassword);
    setFiles(data);
    setError(null);
  }, []);

  useEffect(() => {
    const cachedPassword = sessionStorage.getItem(PASSWORD_STORAGE_KEY);

    if (!cachedPassword) {
      setRestoring(false);
      return;
    }

    authenticate(cachedPassword)
      .catch(() => {
        sessionStorage.removeItem(PASSWORD_STORAGE_KEY);
        setPassword(null);
        setFiles(null);
      })
      .finally(() => {
        setRestoring(false);
      });
  }, [authenticate]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const nextPassword = formData.get("password");

    if (typeof nextPassword !== "string" || !nextPassword) {
      setError("Password is required");
      setLoading(false);
      return;
    }

    try {
      await authenticate(nextPassword);
    } catch (err) {
      setPassword(null);
      setFiles(null);
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(PASSWORD_STORAGE_KEY);
    setPassword(null);
    setFiles(null);
    setError(null);
    setUploadError(null);
    setRemoveError(null);
    setFileSearch("");
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password) return;

    const form = event.currentTarget;

    setUploading(true);
    setUploadError(null);

    const formData = new FormData(form);
    const file = formData.get("file");

    if (!(file instanceof File) || !file.name) {
      setUploadError("Choose a file to upload");
      setUploading(false);
      return;
    }

    const sizeError = validateUploadSize(file.size);
    if (sizeError) {
      setUploadError(sizeError);
      setUploading(false);
      return;
    }

    const archive = formData.get("archive") === "on";

    const uploadData = new FormData();
    uploadData.append("password", password);
    uploadData.append("file", file);
    if (archive) {
      uploadData.append("archive", "true");
    }

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: uploadData,
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          handleLogout();
          setError(data.error ?? "Session expired. Sign in again.");
          return;
        }

        setUploadError(data.error ?? "Upload failed");
        return;
      }

      form.reset();
      await authenticate(password);
    } catch {
      setUploadError("Failed to reach Quick Share backend");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove(filePath: string) {
    if (!password) return;

    setRemovingPath(filePath);
    setRemoveError(null);

    try {
      const response = await fetch("/api/remove", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, file_path: filePath }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          handleLogout();
          setError(data.error ?? "Session expired. Sign in again.");
          return;
        }

        setRemoveError(data.error ?? "Remove failed");
        return;
      }

      setConfirmRemovePath(null);
      await authenticate(password);
    } catch {
      setRemoveError("Failed to reach Quick Share backend");
    } finally {
      setRemovingPath(null);
    }
  }

  const isAuthenticated = password !== null && files !== null;
  const filteredFiles =
    files?.filter((file) =>
      file.file_path.toLowerCase().includes(fileSearch.trim().toLowerCase())
    ) ?? [];

  if (restoring) {
    return (
      <p className="w-full text-center text-sm text-zinc-500">Restoring session...</p>
    );
  }

  return (
    <div className="flex w-full max-w-2xl min-h-0 flex-1 flex-col gap-8">
      {!isAuthenticated ? (
        <form className="mx-auto flex w-full max-w-sm flex-col gap-3" onSubmit={handleLogin}>
          <label
            htmlFor="root-password"
            className="font-[family-name:var(--font-orbitron)] text-sm font-bold tracking-wider text-zinc-700 dark:text-zinc-300"
          >
            Root Login
          </label>
          <input
            id="root-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            disabled={loading}
            className="w-full border border-zinc-300 bg-transparent px-4 py-3 text-base outline-none placeholder:text-zinc-400 focus:border-zinc-900 disabled:opacity-60 dark:border-zinc-700 dark:focus:border-zinc-100"
          />
          <button
            type="submit"
            disabled={loading}
            className="font-[family-name:var(--font-orbitron)] mt-1 border border-zinc-900 px-4 py-3 text-sm font-bold tracking-wider transition-colors hover:bg-zinc-900 hover:text-white disabled:opacity-60 dark:border-zinc-100 dark:hover:bg-zinc-100 dark:hover:text-black"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="flex min-h-0 w-full flex-1 flex-col gap-8">
          <div className="flex w-full shrink-0 items-center justify-between gap-4">
            <p className="font-[family-name:var(--font-orbitron)] text-sm font-bold tracking-wider text-zinc-700 dark:text-zinc-300">
              Signed in as root
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="font-[family-name:var(--font-orbitron)] border border-zinc-300 px-4 py-2 text-xs font-bold tracking-wider transition-colors hover:border-zinc-900 dark:border-zinc-700 dark:hover:border-zinc-100"
            >
              Log out
            </button>
          </div>

          <form className="flex w-full shrink-0 flex-col gap-3" onSubmit={handleUpload}>
            <label
              htmlFor="file-upload"
              className="font-[family-name:var(--font-orbitron)] text-sm font-bold tracking-wider text-zinc-700 dark:text-zinc-300"
            >
              Upload File
            </label>
            <input
              id="file-upload"
              name="file"
              type="file"
              disabled={uploading}
              className="w-full border border-zinc-300 bg-transparent px-4 py-3 text-sm file:mr-4 file:border-0 file:bg-zinc-900 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white disabled:opacity-60 dark:border-zinc-700 dark:file:bg-zinc-100 dark:file:text-black"
            />
            <label
              htmlFor="file-archive"
              className="flex cursor-pointer items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400"
            >
              <input
                id="file-archive"
                name="archive"
                type="checkbox"
                disabled={uploading}
                className="size-4 accent-zinc-900 disabled:opacity-60 dark:accent-zinc-100"
              />
              Archive (no auto-delete, curlable at /archive)
            </label>
            <p className="text-xs text-zinc-500">
              Max size: {formatFileSize(MAX_UPLOAD_BYTES)}
            </p>
            <button
              type="submit"
              disabled={uploading}
              className="font-[family-name:var(--font-orbitron)] w-full max-w-sm border border-zinc-900 px-4 py-3 text-sm font-bold tracking-wider transition-colors hover:bg-zinc-900 hover:text-white disabled:opacity-60 dark:border-zinc-100 dark:hover:bg-zinc-100 dark:hover:text-black"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
            {uploadError && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {uploadError}
              </p>
            )}
          </form>

          <section className="flex min-h-0 w-full flex-1 flex-col">
            <h2 className="font-[family-name:var(--font-orbitron)] mb-4 shrink-0 text-sm font-bold tracking-wider text-zinc-700 dark:text-zinc-300">
              Files
            </h2>
            {removeError && (
              <p className="mb-4 shrink-0 text-sm text-red-600 dark:text-red-400" role="alert">
                {removeError}
              </p>
            )}
            <div className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-row">
              <div className="order-2 min-h-0 flex-1 overflow-y-auto border border-zinc-200 sm:order-1 dark:border-zinc-800">
                {files.length === 0 ? (
                  <p className="p-4 text-sm text-zinc-500">No files in storage.</p>
                ) : filteredFiles.length === 0 ? (
                  <p className="p-4 text-sm text-zinc-500">No matching files.</p>
                ) : (
                  <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {filteredFiles.map((file) => (
                      <li
                        key={file.file_path}
                        className="flex flex-col gap-3 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="truncate font-medium">
                            {file.file_path}
                            {file.is_archive ? (
                              <span className="ml-2 text-xs font-normal text-zinc-500">
                                archive
                              </span>
                            ) : null}
                          </span>
                          <span className="text-zinc-500">
                            {formatFileSize(file.file_size)}
                            {file.is_archive
                              ? " · no expiry"
                              : file.expiry
                                ? ` · expires ${new Date(file.expiry).toLocaleString()}`
                                : ""}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {file.is_archive ? (
                            <a
                              href={getPublicAccessUrl(file.file_path, true)}
                              aria-label={`Download ${file.file_path}`}
                              className="border border-zinc-300 p-2 text-zinc-700 transition-colors hover:border-zinc-900 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-100 dark:hover:text-zinc-100"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                              </svg>
                            </a>
                          ) : (
                            <Link
                              href={getPublicAccessUrl(file.file_path)}
                              aria-label={`Open ${file.file_path}`}
                              className="border border-zinc-300 p-2 text-zinc-700 transition-colors hover:border-zinc-900 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-100 dark:hover:text-zinc-100"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                              </svg>
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmRemovePath(file.file_path)}
                            disabled={removingPath !== null}
                            className="font-[family-name:var(--font-orbitron)] border border-red-300 px-3 py-2 text-xs font-bold tracking-wider text-red-700 transition-colors hover:border-red-700 hover:bg-red-700 hover:text-white disabled:opacity-60 dark:border-red-900 dark:text-red-400 dark:hover:border-red-400 dark:hover:bg-red-400 dark:hover:text-black"
                          >
                            {removingPath === file.file_path ? "Removing..." : "Remove"}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="order-1 flex w-full shrink-0 flex-col gap-2 sm:order-2 sm:w-44">
                <label
                  htmlFor="file-search"
                  className="font-[family-name:var(--font-orbitron)] hidden text-sm font-bold tracking-wider text-zinc-700 sm:block dark:text-zinc-300"
                >
                  Search
                </label>
                <input
                  id="file-search"
                  type="search"
                  value={fileSearch}
                  onChange={(event) => setFileSearch(event.target.value)}
                  placeholder="Filter files"
                  aria-label="Search files"
                  className="w-full border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none placeholder:text-zinc-400 focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100"
                />
              </div>
            </div>
          </section>

          <ConfirmDialog
            open={confirmRemovePath !== null}
            title="Remove file"
            message={
              confirmRemovePath
                ? `Are you sure you want to remove "${confirmRemovePath}"?`
                : ""
            }
            confirmLabel="Remove"
            loading={removingPath !== null}
            onConfirm={() => {
              if (confirmRemovePath) {
                void handleRemove(confirmRemovePath);
              }
            }}
            onCancel={() => {
              if (!removingPath) {
                setConfirmRemovePath(null);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
