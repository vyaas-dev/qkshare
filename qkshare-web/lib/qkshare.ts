export type QkFile = {
  file_path: string;
  file_size: number;
  expiry: string | null;
  is_archive: boolean;
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024;
export const PASSWORD_STORAGE_KEY = "qkshare-root-password";

const apiUrl = process.env.QKSHARE_API_URL ?? "http://127.0.0.1:8000";

export function sanitizeFilename(filename: string): string {
  return filename.split(/[/\\]/).pop() ?? "";
}

export async function getPublicFileInfo(filename: string): Promise<QkFile | null> {
  const safeName = sanitizeFilename(filename);
  if (!safeName) {
    return null;
  }

  const response = await fetch(
    `${apiUrl}/public/${encodeURIComponent(safeName)}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    return null;
  }

  return response.json();
}

export function getPublicAccessUrl(filename: string, isArchive = false): string {
  const safeName = sanitizeFilename(filename);
  const prefix = isArchive ? "/archive" : "/a";
  return `${prefix}/${encodeURIComponent(safeName)}`;
}

export function getPublicDownloadUrl(filename: string): string {
  const safeName = sanitizeFilename(filename);
  return `/api/download/${encodeURIComponent(safeName)}`;
}

export function validateUploadSize(bytes: number): string | null {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "File is empty";
  }

  if (bytes > MAX_UPLOAD_BYTES) {
    return "File exceeds the 5 GB limit";
  }

  return null;
}

export async function authWithPassword(password: string): Promise<QkFile[]> {
  const response = await fetch(`${apiUrl}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Invalid password");
    }

    throw new Error("Failed to reach Quick Share backend");
  }

  return response.json();
}

export async function uploadFile(
  password: string,
  file: File,
  archive = false
): Promise<void> {
  const sizeError = validateUploadSize(file.size);
  if (sizeError) {
    throw new Error(sizeError);
  }

  const formData = new FormData();
  formData.append("password", password);
  formData.append("file", file);
  if (archive) {
    formData.append("archive", "true");
  }

  const response = await fetch(`${apiUrl}/upload`, {
    method: "POST",
    body: formData,
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Invalid password");
    }

    if (response.status === 413) {
      throw new Error("Not enough storage space");
    }

    const data = await response.json().catch(() => null);
    throw new Error(data?.detail ?? "Upload failed");
  }
}

export async function removeFile(password: string, filePath: string): Promise<void> {
  const formData = new FormData();
  formData.append("password", password);
  formData.append("file_path", filePath);

  const response = await fetch(`${apiUrl}/remove`, {
    method: "DELETE",
    body: formData,
    cache: "no-store",
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Invalid password");
    }

    if (response.status === 404) {
      throw new Error("File not found");
    }

    const data = await response.json().catch(() => null);
    throw new Error(data?.detail ?? "Remove failed");
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
