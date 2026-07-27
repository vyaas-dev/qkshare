import { NextResponse } from "next/server";

import { applyAuthDelay } from "@/lib/auth-delay";
import { removeFile } from "@/lib/qkshare";

export async function DELETE(request: Request) {
  await applyAuthDelay();

  const { password, file_path: filePath } = await request.json();

  if (!password || typeof password !== "string") {
    return NextResponse.json({ error: "Password is required" }, { status: 400 });
  }

  if (!filePath || typeof filePath !== "string") {
    return NextResponse.json({ error: "File path is required" }, { status: 400 });
  }

  try {
    await removeFile(password, filePath);
    return NextResponse.json({ message: "File removed successfully" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Remove failed";

    if (message === "Invalid password") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "File not found") {
      return NextResponse.json({ error: message }, { status: 404 });
    }

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
