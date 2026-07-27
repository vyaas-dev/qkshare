import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

export const POW_COOKIE_NAME = "qkshare-pow";
export const POW_DIFFICULTY = 18;
export const CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const TOKEN_TTL_MS = 60 * 60 * 1000;

function getSecret(): string {
  return process.env.POW_SECRET ?? "dev-pow-secret-change-me";
}

export function createChallenge(filename: string) {
  const issuedAt = Date.now();
  const salt = randomBytes(16).toString("hex");
  const challenge = `${filename}:${issuedAt}:${salt}`;

  return {
    challenge,
    difficulty: POW_DIFFICULTY,
    expiresAt: issuedAt + CHALLENGE_TTL_MS,
  };
}

export function parseChallenge(
  challenge: string
): { filename: string; issuedAt: number } | null {
  const parts = challenge.split(":");
  if (parts.length < 3) {
    return null;
  }

  const issuedAt = Number(parts[parts.length - 2]);
  if (!Number.isFinite(issuedAt)) {
    return null;
  }

  return {
    filename: parts.slice(0, -2).join(":"),
    issuedAt,
  };
}

export function hasLeadingZeroBits(hex: string, bits: number): boolean {
  const fullNibbles = Math.floor(bits / 4);
  const remainder = bits % 4;

  for (let i = 0; i < fullNibbles; i++) {
    if (parseInt(hex[i], 16) !== 0) {
      return false;
    }
  }

  if (remainder === 0) {
    return true;
  }

  const nibble = parseInt(hex[fullNibbles], 16);
  return nibble < 1 << (4 - remainder);
}

export function verifySolution(
  challenge: string,
  nonce: string,
  difficulty: number
): boolean {
  const parsed = parseChallenge(challenge);
  if (!parsed) {
    return false;
  }

  if (Date.now() > parsed.issuedAt + CHALLENGE_TTL_MS) {
    return false;
  }

  if (difficulty !== POW_DIFFICULTY) {
    return false;
  }

  const hash = createHash("sha256")
    .update(challenge + nonce)
    .digest("hex");

  return hasLeadingZeroBits(hash, difficulty);
}

export function createPowToken(filename: string): string {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `${filename}:${exp}`;
  const sig = createHmac("sha256", getSecret()).update(payload).digest("hex");
  return `${payload}:${sig}`;
}

export function verifyPowToken(token: string, filename: string): boolean {
  const lastColon = token.lastIndexOf(":");
  if (lastColon === -1) {
    return false;
  }

  const sig = token.slice(lastColon + 1);
  const payload = token.slice(0, lastColon);
  const secondColon = payload.lastIndexOf(":");

  if (secondColon === -1) {
    return false;
  }

  const tokenFilename = payload.slice(0, secondColon);
  const exp = Number(payload.slice(secondColon + 1));

  if (tokenFilename !== filename || !Number.isFinite(exp) || Date.now() > exp) {
    return false;
  }

  const expected = createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");

  try {
    return timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

export function hasValidPowCookie(
  cookieHeader: string | null,
  filename: string
): boolean {
  if (!cookieHeader) {
    return false;
  }

  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${POW_COOKIE_NAME}=([^;]+)`)
  );

  if (!match) {
    return false;
  }

  return verifyPowToken(decodeURIComponent(match[1]), filename);
}
