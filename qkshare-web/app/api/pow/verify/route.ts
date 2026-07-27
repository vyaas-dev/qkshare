import { NextResponse } from "next/server";

import {
  createPowToken,
  parseChallenge,
  POW_COOKIE_NAME,
  POW_DIFFICULTY,
  TOKEN_TTL_MS,
  verifySolution,
} from "@/lib/pow";
import { sanitizeFilename } from "@/lib/qkshare";

export async function POST(request: Request) {
  const { challenge, nonce, filename } = await request.json();
  const safeName = sanitizeFilename(filename ?? "");

  if (!safeName || typeof challenge !== "string" || typeof nonce !== "string") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = parseChallenge(challenge);
  if (!parsed || parsed.filename !== safeName) {
    return NextResponse.json({ error: "Invalid challenge" }, { status: 400 });
  }

  if (!verifySolution(challenge, nonce, POW_DIFFICULTY)) {
    return NextResponse.json({ error: "Invalid solution" }, { status: 400 });
  }

  const token = createPowToken(safeName);
  const response = NextResponse.json({ ok: true });

  response.cookies.set(POW_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TOKEN_TTL_MS / 1000,
    path: "/",
  });

  return response;
}
