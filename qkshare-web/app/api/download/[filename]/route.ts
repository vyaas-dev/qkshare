import { NextResponse } from "next/server";

import { hasValidPowCookie } from "@/lib/pow";
import { sanitizeFilename } from "@/lib/qkshare";

const apiUrl = process.env.QKSHARE_API_URL ?? "http://127.0.0.1:8000";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  const safeName = sanitizeFilename(filename);

  if (!safeName) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  if (!hasValidPowCookie(request.headers.get("cookie"), safeName)) {
    return NextResponse.json(
      { error: "Proof of work required" },
      { status: 403 }
    );
  }

  const response = await fetch(
    `${apiUrl}/download/${encodeURIComponent(safeName)}`,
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
