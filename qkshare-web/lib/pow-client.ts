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

async function sha256Hex(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const hash = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function solvePow(
  challenge: string,
  difficulty: number
): Promise<string> {
  let nonce = 0;

  while (true) {
    const hash = await sha256Hex(challenge + nonce.toString());

    if (hasLeadingZeroBits(hash, difficulty)) {
      return nonce.toString();
    }

    nonce += 1;

    if (nonce % 5000 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
}
