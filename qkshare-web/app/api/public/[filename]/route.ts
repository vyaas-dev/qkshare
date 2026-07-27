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
    `${apiUrl}/public/${encodeURIComponent(safeName)}`,
    { cache: "no-store" }
  );

  if (!response.ok) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const data = await response.json();
  return NextResponse.json(data);
}
