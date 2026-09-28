"use client";

import { useEffect, useState } from "react";

import { QuickShareTitle, VbLogoCorner } from "@/components/site-brand";
import { solvePow } from "@/lib/pow-client";
import {
  formatFileSize,
  getPublicDownloadUrl,
  type QkFile,
} from "@/lib/qkshare";

type FileAccessGateProps = {
  filename: string;
};

export function FileAccessGate({ filename }: FileAccessGateProps) {
  const [file, setFile] = useState<QkFile | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  async function loadFile() {
    const response = await fetch(`/api/public/${encodeURIComponent(filename)}`);

    if (response.status === 403) {
      return false;
    }

    if (!response.ok) {
      setNotFound(true);
      return true;
    }

    setFile(await response.json());
    return true;
  }

  useEffect(() => {
    loadFile().finally(() => {
      setChecking(false);
    });
  }, [filename]);

  async function handleVerify() {
    setVerifying(true);
    setError(null);

    try {
      const challengeResponse = await fetch(
        `/api/pow/challenge?filename=${encodeURIComponent(filename)}`
      );

      if (!challengeResponse.ok) {
        setError("Failed to start verification");
        return;
      }

      const { challenge, difficulty } = await challengeResponse.json();
      const nonce = await solvePow(challenge, difficulty);

      const verifyResponse = await fetch("/api/pow/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge, nonce, filename }),
      });

      if (!verifyResponse.ok) {
        setError("Verification failed. Try again.");
        return;
      }

      const loaded = await loadFile();
      if (!loaded) {
        setError("Verification failed. Try again.");
      }
    } catch {
      setError("Verification failed. Try again.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="relative flex flex-1 flex-col items-center bg-white font-sans dark:bg-black">
      <main className="flex w-full max-w-3xl flex-1 flex-col items-center justify-start gap-12 px-16 py-32">
        <QuickShareTitle />

        {checking ? (
          <p className="text-xl text-zinc-500">Loading...</p>
        ) : notFound ? (
          <section className="flex flex-col items-center text-center">
            <p className="font-[family-name:var(--font-orbitron)] text-4xl font-bold tracking-wide text-red-600 dark:text-red-400 sm:text-5xl">
              File not found or expired
            </p>
          </section>
        ) : file ? (
          <section className="flex w-full max-w-2xl flex-col items-center gap-10 text-center">
            <div className="flex w-full flex-col gap-4 border border-zinc-200 px-10 py-10 dark:border-zinc-800">
              <p className="font-[family-name:var(--font-orbitron)] text-base font-bold tracking-wider text-zinc-500">
                File
              </p>
              <p className="break-all text-3xl font-medium">{file.file_path}</p>
              <p className="text-xl text-zinc-500">
                {formatFileSize(file.file_size)}
                {file.expiry
                  ? ` · expires ${new Date(file.expiry).toLocaleString()}`
                  : file.is_archive
                    ? " · no expiry"
                    : ""}
              </p>
            </div>

            <a
              href={getPublicDownloadUrl(file.file_path)}
              className="font-[family-name:var(--font-orbitron)] w-full border border-zinc-900 px-12 py-7 text-3xl font-bold tracking-wider transition-colors hover:bg-zinc-900 hover:text-white dark:border-zinc-100 dark:hover:bg-zinc-100 dark:hover:text-black"
            >
              Download
            </a>
          </section>
        ) : (
          <section className="flex w-full max-w-2xl flex-col items-center gap-6 text-center">
            <p className="text-xl text-zinc-600 dark:text-zinc-400">
              Complete one-click CAPTCHA verification to access this file
            </p>
            <button
              type="button"
              onClick={handleVerify}
              disabled={verifying}
              className="font-[family-name:var(--font-orbitron)] w-full border border-zinc-900 px-12 py-7 text-3xl font-bold tracking-wider transition-colors hover:bg-zinc-900 hover:text-white disabled:opacity-60 dark:border-zinc-100 dark:hover:bg-zinc-100 dark:hover:text-black"
            >
              {verifying ? "Verifying..." : "Continue"}
            </button>
            {error && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}
          </section>
        )}
      </main>
      <VbLogoCorner />
    </div>
  );
}
