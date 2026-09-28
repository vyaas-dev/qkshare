import { NextResponse } from "next/server";

import { applyAuthDelay } from "@/lib/auth-delay";
import { MAX_UPLOAD_BYTES, uploadFile, validateUploadSize } from "@/lib/qkshare";

const formOverheadBytes = 1024 * 1024;

export async function POST(request: Request) {
  await applyAuthDelay();

  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const totalBytes = Number(contentLength);
    if (Number.isFinite(totalBytes) && totalBytes > MAX_UPLOAD_BYTES + formOverheadBytes) {
      return NextResponse.json({ error: "File exceeds the 5 GB limit" }, { status: 413 });
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload request" }, { status: 400 });
  }

  const password = formData.get("password");
  const file = formData.get("file");
  const archiveValue = formData.get("archive");
  const archive =
    archiveValue === true ||
    archiveValue === "true" ||
    archiveValue === "1" ||
    archiveValue === "on";

  if (!password || typeof password !== "string") {
    return NextResponse.json({ error: "Password is required" }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  const sizeError = validateUploadSize(file.size);
  if (sizeError) {
    return NextResponse.json({ error: sizeError }, { status: 413 });
  }

  try {
    await uploadFile(password, file, archive);
    return NextResponse.json({ message: "File uploaded successfully" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";

    if (message === "Invalid password") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "Not enough storage space" || message === "File exceeds the 5 GB limit") {
      return NextResponse.json({ error: message }, { status: 413 });
    }

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
