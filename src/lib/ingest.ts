import { createHash, randomBytes } from "node:crypto";

/**
 * Device ingest keys: the plaintext key (shown once at creation) is
 * `aur_<48 hex chars>`; only its sha256 hex digest is stored.
 */
export function generateIngestKey(): { plaintext: string; hash: string } {
  const plaintext = `aur_${randomBytes(24).toString("hex")}`;
  return { plaintext, hash: hashIngestKey(plaintext) };
}

export function hashIngestKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}
