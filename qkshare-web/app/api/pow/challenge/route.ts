import { NextResponse } from "next/server";

import { createChallenge } from "@/lib/pow";
import { sanitizeFilename } from "@/lib/qkshare";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const safeName = sanitizeFilename(searchParams.get("filename") ?? "");

  if (!safeName) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  return NextResponse.json(createChallenge(safeName));
}
