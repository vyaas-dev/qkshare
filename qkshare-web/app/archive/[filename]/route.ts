import { NextResponse } from "next/server";

import { sanitizeFilename } from "@/lib/qkshare";

const apiUrl = process.env.QKSHARE_API_URL ?? "http://127.0.0.1:8000";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  const safeName = sanitizeFilename(filename);

  if (!safeName) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const infoResponse = await fetch(
    `${apiUrl}/public/${encodeURIComponent(safeName)}`,
    { cache: "no-store" }
  );

  if (!infoResponse.ok) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const info = await infoResponse.json();
  if (!info.is_archive) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const response = await fetch(
    `${apiUrl}/download/${encodeURIComponent(safeName)}?archive=true`,
    { cache: "no-store" }
  );

  if (!response.ok || !response.body) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const headers = new Headers();
  const contentType = response.headers.get("Content-Type");
  const contentDisposition = response.headers.get("Content-Disposition");

  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  headers.set(
    "Content-Disposition",
    contentDisposition ?? `attachment; filename="${safeName}"`
  );

  return new NextResponse(response.body, { headers });
}
