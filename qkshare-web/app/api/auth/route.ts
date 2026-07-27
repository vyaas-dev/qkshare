import { NextResponse } from "next/server";

import { applyAuthDelay } from "@/lib/auth-delay";
import { authWithPassword } from "@/lib/qkshare";

export async function POST(request: Request) {
  await applyAuthDelay();

  const { password } = await request.json();

  if (!password || typeof password !== "string") {
    return NextResponse.json({ error: "Password is required" }, { status: 400 });
  }

  try {
    const files = await authWithPassword(password);
    return NextResponse.json(files);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Authentication failed";

    if (message === "Invalid password") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    return NextResponse.json({ error: message }, { status: 502 });
  }
}
